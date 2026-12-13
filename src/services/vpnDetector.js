const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const dns = require('node:dns/promises');

const DEFAULT_CACHE_TTL = 6 * 60 * 60 * 1000;
const FAIL_OPEN_CACHE_TTL = 60 * 1000;
const MAX_CACHE_ENTRIES = 5000;
const DEFAULT_PROXYCHECK_CACHE_TTL = 24 * 60 * 60 * 1000;

const { normalizeIp } = require('../shared/ipUtils');
const flag = value => value === true || value === 'yes' || value === 'true' || value === 1;
const normaliseIp = ip => normalizeIp(Array.isArray(ip) ? ip[0] : String(ip || '').split(',')[0]);

function getAsteraxConfig(options = {}) {
  const apiKey = (options.asteraxApiKey ?? process.env.ASTERAX_IP_API_KEY ?? '').trim();
  const apiUrl = String(options.asteraxApiUrl ?? process.env.ASTERAX_IP_API_URL ?? '').trim().replace(/\/+$/, '');
  return { apiKey, apiUrl };
}

let missingAsteraxConfigLogged = false;
let asteraxCooldownUntil = 0;
let mmdbReaderPromise = null;
let mmdbLoadedPath = '';
let mmdbRetryAfter = 0;
let mmdbErrorLogged = false;

async function lookupMmdb(ip, { mmdbPath = process.env.IP_MMDB_PATH, logger = console, retryCooldownMs = 30_000, openImpl = null } = {}) {
  const targetPath = String(mmdbPath || '').trim();
  if (!targetPath) return null;

  const resolvedPath = path.resolve(targetPath);
  if (mmdbReaderPromise && mmdbLoadedPath !== resolvedPath) {
    mmdbReaderPromise = null;
    mmdbRetryAfter = 0;
  }

  if (!mmdbReaderPromise) {
    if (Date.now() < mmdbRetryAfter) return null;
    mmdbLoadedPath = resolvedPath;
    mmdbReaderPromise = (async () => {
      if (typeof openImpl === 'function') {
        return openImpl(resolvedPath);
      }
      if (!fs.existsSync(resolvedPath)) {
        throw new Error(`MMDB file not found at ${resolvedPath}`);
      }
      let maxmind;
      try {
        maxmind = require('maxmind');
      } catch {
        throw new Error('Package "maxmind" is not installed (run: npm install maxmind)');
      }
      return maxmind.open(resolvedPath);
    })().catch(error => {
      if (!mmdbErrorLogged) {
        logger.warn(`[MMDB DISABLED] ${error.message}`);
        mmdbErrorLogged = true;
      }
      mmdbReaderPromise = null;
      mmdbRetryAfter = Date.now() + Math.max(0, Number(retryCooldownMs) || 0);
      return null;
    });
  }

  const reader = await mmdbReaderPromise;
  return reader ? reader.get(ip) || null : null;
}

async function lookupIp(ip, { fetchImpl = globalThis.fetch, logger = console, ...options } = {}) {
  const mmdbRecord = await lookupMmdb(ip, { mmdbPath: options.mmdbPath, logger });
  if (mmdbRecord) return mmdbRecord;

  const { apiKey, apiUrl } = getAsteraxConfig(options);
  if (!apiKey || !apiUrl) {
    if (!missingAsteraxConfigLogged) {
      logger.warn('[ASTERAX IP API DISABLED] ASTERAX_IP_API_URL or ASTERAX_IP_API_KEY is not configured.');
      missingAsteraxConfigLogged = true;
    }
    return null;
  }
  if (Date.now() < asteraxCooldownUntil) return null;
  try {
    const response = await fetchImpl(`${apiUrl}/${encodeURIComponent(ip)}?fields=proxy,asn,threat,provider,risk_score,location,country,is_cgnat`, {
      headers: { 'x-api-key': apiKey },
      signal: AbortSignal.timeout(1200)
    });
    if (response.status === 404) return null;
    if (response.status === 429 || response.status >= 500) {
      asteraxCooldownUntil = Date.now() + 30_000;
    }
    if (!response.ok) {
      logger.warn(`[ASTERAX IP API ERROR] HTTP ${response.status}`);
      return null;
    }
    const payload = await response.json();
    return payload?.data || null;
  } catch (error) {
    logger.warn(`[ASTERAX IP API UNAVAILABLE] ${error.message}`);
    return null;
  }
}

function offlineSummary(record) {
  const proxy = record?.proxy || {};
  const asn = record?.asn || {};
  const threat = record?.threat || {};
  const location = record?.location || {};
  const country = record?.country || {};
  const asnNum = asn.autonomous_system_number ? String(asn.autonomous_system_number).replace(/^AS/i, '') : '';
  const riskScore = Number.isFinite(Number(record?.risk_score)) ? Number(record.risk_score) : null;
  const isBadAsn = flag(asn.is_bad_asn) || flag(threat.is_bad_asn);
  return {
    ok: Boolean(record),
    vpn: flag(proxy.is_vpn), proxy: flag(proxy.is_proxy), tor: flag(proxy.is_tor),
    anonymous: flag(proxy.is_anonymous), hosting: flag(proxy.is_hosting),
    cdn: flag(proxy.is_cdn), school: flag(proxy.is_school),
    abuser: flag(threat.is_abuser), blocklisted: flag(threat.is_blocklisted),
    asn: asnNum ? `AS${asnNum}` : null,
    provider: record?.provider || asn.autonomous_system_organization || null,
    organisation: asn.as_domain || null,
    timezone: location.time_zone || null,
    countryCode: country.iso_code || null,
    isCgnat: Boolean(record?.is_cgnat),
    riskScore,
    isBadAsn
  };
}

function proxycheckSummary(data, ip) {
  const result = data?.[ip] || data?.data?.[ip] || data?.data || {};
  const detections = result.detections || result;
  const network = result.network || {};
  return {
    ok: true,
    vpn: flag(detections.vpn), proxy: flag(detections.proxy), tor: flag(detections.tor),
    anonymous: flag(detections.anonymous), hosting: flag(detections.hosting),
    compromised: flag(detections.compromised),
    risk: Number.isFinite(Number(detections.risk)) ? Number(detections.risk) : null,
    confidence: Number.isFinite(Number(detections.confidence)) ? Number(detections.confidence) : null,
    provider: network.provider || result.provider || result.isp || null,
    organisation: network.organisation || network.organization || result.organisation || result.organization || null,
    asn: network.asn || result.asn || null,
    service: detections.service || result.type || null,
    networkType: network.type || null,
    networkRange: network.range || null
  };
}

function createVpnChecker({
  fetchImpl = globalThis.fetch,
  offlineLookup = null,
  now = Date.now,
  logger = console,
  cacheTtl = DEFAULT_CACHE_TTL,
  apiKey = process.env.PROXYCHECK_API_KEY,
  asteraxApiKey = process.env.ASTERAX_IP_API_KEY,
  asteraxApiUrl = process.env.ASTERAX_IP_API_URL,
  proxycheckCacheTtl = Math.max(60 * 60 * 1000, Number(process.env.PROXYCHECK_CACHE_TTL_HOURS || 0) * 60 * 60 * 1000 || DEFAULT_PROXYCHECK_CACHE_TTL),
  proxycheckCachePath = null
} = {}) {
  const cache = new Map();
  const proxycheckCache = new Map();
  let apiCooldownUntil = 0;
  let missingKeyLogged = false;
  let persistTimer = null;

  const resolveIp = offlineLookup || (ip => lookupIp(ip, { fetchImpl, logger, asteraxApiKey, asteraxApiUrl }));
  const resolveOfflineIp = offlineLookup || (ip => lookupMmdb(ip, { mmdbPath: process.env.IP_MMDB_PATH, logger }));

  if (proxycheckCachePath) {
    fs.promises.readFile(proxycheckCachePath, 'utf8')
      .then(raw => {
        const stored = JSON.parse(raw);
        const currentTime = now();
        for (const [ip, entry] of Object.entries(stored || {})) {
          if (entry?.expiresAt > currentTime && entry.value?.ok && !proxycheckCache.has(ip)) {
            proxycheckCache.set(ip, entry);
          }
        }
      })
      .catch(error => {
        if (error.code !== 'ENOENT') logger.warn(`[PROXYCHECK CACHE LOAD ERROR] ${error.message}`);
      });
  }

  function persistProxycheckCache() {
    if (!proxycheckCachePath || persistTimer) return;
    persistTimer = setTimeout(async () => {
      persistTimer = null;
      const currentTime = now();
      const serialised = {};
      for (const [ip, entry] of proxycheckCache) if (entry.expiresAt > currentTime) serialised[ip] = entry;
      const tempPath = `${proxycheckCachePath}.${process.pid}.tmp`;
      try {
        await fs.promises.mkdir(path.dirname(proxycheckCachePath), { recursive: true });
        await fs.promises.writeFile(tempPath, JSON.stringify(serialised), { encoding: 'utf8', mode: 0o600 });
        await fs.promises.rename(tempPath, proxycheckCachePath);
      } catch (error) {
        logger.warn(`[PROXYCHECK CACHE WRITE ERROR] ${error.message}`);
        await fs.promises.unlink(tempPath).catch(() => {});
      }
    }, 250);
    persistTimer.unref();
  }

  function setCache(cacheKey, value, ttl = cacheTtl) {
    if (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value);
    cache.set(cacheKey, { value, expiresAt: now() + ttl });
  }

  async function queryProxycheck(ip, { cacheOnly = false } = {}) {
    const stored = proxycheckCache.get(ip);
    if (stored?.expiresAt > now()) return { ...stored.value, cached: true };
    if (stored) proxycheckCache.delete(ip);
    if (cacheOnly) return { ok: false, cacheOnly: true, error: 'ProxyCheck result not yet cached or expired.' };
    if (!apiKey) {
      if (!missingKeyLogged) logger.warn('[PROXYCHECK DISABLED] PROXYCHECK_API_KEY is not configured; ambiguous results will fail-open.');
      missingKeyLogged = true;
      return { ok: false, error: 'PROXYCHECK_API_KEY is not configured.' };
    }
    if (now() < apiCooldownUntil) return { ok: false, error: 'ProxyCheck is on cooldown.' };
    try {
      const response = await fetchImpl(`https://proxycheck.io/v3/${encodeURIComponent(ip)}?key=${encodeURIComponent(apiKey)}&vpn=1&asn=1`, {
        signal: AbortSignal.timeout(4000)
      });
      if (response.status === 429) {
        const retryAfter = Number(response.headers?.get?.('retry-after'));
        apiCooldownUntil = now() + (Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 60) * 1000;
      }
      if (!response.ok) return { ok: false, error: `HTTP ${response.status}` };
      const value = proxycheckSummary(await response.json(), ip);
      proxycheckCache.set(ip, { value, expiresAt: now() + proxycheckCacheTtl });
      if (proxycheckCache.size > MAX_CACHE_ENTRIES) proxycheckCache.delete(proxycheckCache.keys().next().value);
      persistProxycheckCache();
      return value;
    } catch (error) {
      return { ok: false, error: error.message || 'ProxyCheck unavailable.' };
    }
  }

  function buildInspectResult(cleanIp, { blocked, reason, offline, proxycheck = null, isSoftProxy = false }) {
    return {
      ip: cleanIp,
      blocked,
      reason,
      isSoftProxy,
      asn: proxycheck?.asn || offline?.asn || null,
      provider: proxycheck?.provider || offline?.provider || null,
      organisation: proxycheck?.organisation || offline?.organisation || null,
      timezone: offline?.timezone || null,
      countryCode: offline?.countryCode || null,
      isCgnat: Boolean(offline?.isCgnat),
      riskScore: offline?.riskScore ?? proxycheck?.risk ?? null,
      isBadAsn: Boolean(offline?.isBadAsn),
      offline,
      proxycheck
    };
  }

  async function inspect(ip, { bypassCache = false, proxycheckMode = 'network', offlineOnly = false } = {}) {
    const cleanIp = normaliseIp(ip);
    if (!cleanIp || !net.isIP(cleanIp)) {
      return buildInspectResult(cleanIp, { blocked: false, reason: 'invalid_ip', offline: { ok: false }, proxycheck: null });
    }
    if (isPrivateIp(cleanIp)) {
      return buildInspectResult(cleanIp, { blocked: false, reason: 'local_address', offline: { ok: false }, proxycheck: null });
    }

    const cacheKey = offlineOnly ? `offline:${cleanIp}` : cleanIp;
    const cached = cache.get(cacheKey);
    if (!bypassCache && cached?.expiresAt > now()) return cached.value;
    if (cached) cache.delete(cacheKey);

    let record = null;
    try {
      record = await (offlineOnly ? resolveOfflineIp(cleanIp) : resolveIp(cleanIp));
    } catch (error) {
      logger.warn(`[ASTERAX LOOKUP ERROR] ${error.message}`);
    }
    const offline = offlineSummary(record);
    const explicitOffline = offline.vpn || offline.tor;
    if (explicitOffline) {
      const value = buildInspectResult(cleanIp, { blocked: true, reason: 'offline_anonymous_network', offline, proxycheck: null });
      logger.warn(`[ASTERAX VPN DETECTED] VPN: ${offline.vpn} | Proxy: ${offline.proxy} | Tor: ${offline.tor} | Anonymous: ${offline.anonymous} | Provider: ${offline.provider || 'N/A'}`);
      setCache(cacheKey, value);
      return value;
    }

    if (offline.ok && !offline.proxy && !offline.anonymous && !offline.hosting && !offline.cdn && !offline.isBadAsn && (offline.riskScore === null || offline.riskScore < 60)) {
      const value = buildInspectResult(cleanIp, { blocked: false, reason: 'offline_clean', offline, proxycheck: null });
      setCache(cacheKey, value);
      return value;
    }

    const cacheOnly = offlineOnly || proxycheckMode === 'cache-only';
    const proxycheck = await queryProxycheck(cleanIp, { cacheOnly });
    if (!proxycheck.ok) {
      const asteraxCfg = getAsteraxConfig({ asteraxApiKey, asteraxApiUrl });
      const asteraxConfigured = Boolean(asteraxCfg.apiKey && asteraxCfg.apiUrl);
      if (!apiKey && asteraxConfigured && offline.ok) {
        if (offline.hosting || offline.isBadAsn || (offline.riskScore !== null && offline.riskScore >= 60)) {
          const value = buildInspectResult(cleanIp, { blocked: true, reason: 'asterax_datacenter_or_high_risk', offline, proxycheck });
          setCache(cacheKey, value);
          return value;
        }
        if (offline.proxy && !offline.hosting && (offline.riskScore === null || offline.riskScore < 60)) {
          const value = buildInspectResult(cleanIp, { blocked: false, isSoftProxy: true, reason: 'asterax_soft_proxy', offline, proxycheck });
          setCache(cacheKey, value);
          return value;
        }
      }
      if (!cacheOnly) logger.warn(`[PROXYCHECK UNAVAILABLE] ${proxycheck.error}`);
      const value = buildInspectResult(cleanIp, { blocked: false, reason: cacheOnly ? 'confirmation_not_cached' : 'confirmation_unavailable', offline, proxycheck });
      if (!cacheOnly) setCache(cacheKey, value, FAIL_OPEN_CACHE_TTL);
      return value;
    }

    const explicitOnline = proxycheck.vpn || proxycheck.proxy || proxycheck.tor || proxycheck.anonymous;
    const identity = `${proxycheck.provider || ''} ${proxycheck.organisation || ''} ${offline.provider || ''} ${offline.organisation || ''}`;
    const cloudflareEgress = /cloudflare/i.test(identity) && (proxycheck.hosting || offline.hosting || offline.cdn);
    const ispLikeNetwork = /^(residential|business|mobile|isp|education|government)$/i.test(String(proxycheck.networkType || '').trim());
    const proxyOnlyOnIsp = ispLikeNetwork && proxycheck.proxy && !proxycheck.vpn && !proxycheck.tor && !proxycheck.hosting && !offline.vpn && !offline.tor && !offline.hosting && !offline.cdn;
    const blocked = !proxyOnlyOnIsp && (explicitOnline || cloudflareEgress);
    const reason = proxyOnlyOnIsp
      ? 'proxy_on_isp_network'
      : explicitOnline ? 'proxycheck_anonymous_network' : cloudflareEgress ? 'cloudflare_egress' : 'hosting_not_confirmed';
    const value = buildInspectResult(cleanIp, { blocked, reason, offline, proxycheck });
    setCache(cacheKey, value);
    return value;
  }

  const checkVpn = async ip => (await inspect(ip)).blocked;
  checkVpn.inspect = inspect;
  return checkVpn;
}

const HOSTNAME_VPN_PATTERNS = [
  /vpn/i, /proxy/i, /tor[-.]/i, /exit/i, /relay/i, /tunnel/i, /hide/i, /anon/i,
  /m247/i, /nord/i, /expressvpn/i, /surfshark/i, /cyberghost/i, /privateinternetaccess/i,
  /digitalocean/i, /linode/i, /vultr/i, /ovh/i, /hetzner/i, /leaseweb/i, /contabo/i,
  /amazonaws/i, /googleusercontent/i, /azure/i, /scaleway/i, /hostinger/i, /kamatera/i,
  /fastly/i, /cdn77/i, /datacamp/i, /choopa/i, /server/i, /datacenter/i, /hosted-by/i,
  /dedicated/i, /vps/i, /compute/i, /cloud/i, /colocrossing/i, /hivelocity/i, /rackspace/i,
  /psychz/i, /frantech/i, /buyvm/i, /ramnode/i, /cogent/i, /clouvider/i
];

const KNOWN_DATACENTER_PREFIXES = [
  '104.28.', '172.64.', '172.65.', '172.66.', '172.67.', '172.68.', '172.69.', '172.70.', '172.71.',
  '8.20.', '8.21.', '8.26.',
  '185.220.', '185.107.', '185.246.',
  '198.98.', '198.251.',
  '192.241.', '167.99.', '159.65.', '165.227.', '142.93.', '138.68.', '134.209.',
  '45.33.', '45.56.', '45.79.', '172.104.', '172.105.',
  '108.61.', '207.148.', '149.28.', '149.248.', '45.76.', '45.77.'
];

const KNOWN_DATACENTER_ASNS = new Set([
  '13335', '14061', '16509', '14618', '16591', '15169', '396982', '8075',
  '24940', '16276', '35540', '63949', '20473', '60068', '212238', '202425',
  '9009', '51167', '49505', '36351', '46562', '206264', '45102', '37963',
  '60729', '39351', '397444', '208323', '43350', '200019', '55286', '46844',
  '197540', '62240'
]);

const PRIVATE_IP_LIST = new net.BlockList();
PRIVATE_IP_LIST.addSubnet('0.0.0.0', 8, 'ipv4');
PRIVATE_IP_LIST.addSubnet('10.0.0.0', 8, 'ipv4');
PRIVATE_IP_LIST.addSubnet('100.64.0.0', 10, 'ipv4');
PRIVATE_IP_LIST.addSubnet('127.0.0.0', 8, 'ipv4');
PRIVATE_IP_LIST.addSubnet('169.254.0.0', 16, 'ipv4');
PRIVATE_IP_LIST.addSubnet('172.16.0.0', 12, 'ipv4');
PRIVATE_IP_LIST.addSubnet('192.168.0.0', 16, 'ipv4');
PRIVATE_IP_LIST.addAddress('::', 'ipv6');
PRIVATE_IP_LIST.addAddress('::1', 'ipv6');
PRIVATE_IP_LIST.addSubnet('fc00::', 7, 'ipv6');
PRIVATE_IP_LIST.addSubnet('fe80::', 10, 'ipv6');
PRIVATE_IP_LIST.addSubnet('fec0::', 10, 'ipv6');

function isPrivateIp(ip) {
  const raw = normaliseIp(ip).toLowerCase().split('%')[0];
  const family = net.isIP(raw);
  if (family === 4) return PRIVATE_IP_LIST.check(raw, 'ipv4');
  if (family === 6) return PRIVATE_IP_LIST.check(raw, 'ipv6');
  return false;
}

function detectWebRtcMismatch(httpIp, webrtcIp) {
  const http = normaliseIp(httpIp);
  const rtc = normaliseIp(webrtcIp);
  const httpFamily = net.isIP(http);
  const rtcFamily = net.isIP(rtc);
  if (!httpFamily || !rtcFamily || isPrivateIp(rtc) || http === rtc) return false;
  return httpFamily === rtcFamily;
}

const OFFLINE_VPN_DNS_CACHE = new Map();
const OFFLINE_VPN_DNS_TTL_MS = 5 * 60 * 1000;
const OFFLINE_VPN_DNS_MAX = 2000;

function withTimeout(promise, ms, msg) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(msg)), ms);
      timer.unref?.();
    })
  ]);
}

async function checkOfflineVpn(ip, clientInfo = {}) {
  const cleanIp = normaliseIp(ip);
  if (!cleanIp || isPrivateIp(cleanIp)) return { isVpn: false, method: 'local_bypass' };
  for (const prefix of KNOWN_DATACENTER_PREFIXES) {
    if (cleanIp.startsWith(prefix)) {
      return { isVpn: true, method: 'Datacenter Subnet Match', details: `IP cocok dengan blok subnet Datacenter/WARP (${prefix}*)` };
    }
  }
  const dnsTimeoutMs = 800;

  const checkRdns = async () => {
    try {
      const hostnames = await withTimeout(dns.reverse(cleanIp), dnsTimeoutMs, 'rDNS Timeout');
      if (Array.isArray(hostnames)) {
        for (const host of hostnames) {
          for (const pattern of HOSTNAME_VPN_PATTERNS) {
            if (pattern.test(host)) {
              return { isVpn: true, method: 'rDNS Datacenter Hostname Signature', details: `Hostname server (${host}) terdeteksi sebagai Datacenter/VPS/VPN node.` };
            }
          }
        }
      }
    } catch (_) {}
    return null;
  };

  const checkAsn = async () => {
    if (cleanIp.includes(':')) return null;
    try {
      const rev = cleanIp.split('.').reverse().join('.');
      const txt = await withTimeout(dns.resolveTxt(`${rev}.origin.asn.cymru.com`), dnsTimeoutMs, 'ASN Timeout');
      if (txt && txt[0] && txt[0][0]) {
        const asn = txt[0][0].split('|')[0].trim();
        if (KNOWN_DATACENTER_ASNS.has(asn)) {
          return { isVpn: true, method: 'Datacenter ASN Signature', details: `AS Number (${asn}) terdaftar sebagai Datacenter/Hosting/VPN provider.` };
        }
      }
    } catch (_) {}
    return null;
  };

  const nowTs = Date.now();
  const cachedDns = OFFLINE_VPN_DNS_CACHE.get(cleanIp);
  let dnsMatch = null;
  if (cachedDns && cachedDns.expiresAt > nowTs) {
    dnsMatch = cachedDns.value;
  } else {
    if (cachedDns) OFFLINE_VPN_DNS_CACHE.delete(cleanIp);
    try {
      const [rdnsResult, asnResult] = await Promise.allSettled([checkRdns(), checkAsn()]);
      dnsMatch = (rdnsResult.status === 'fulfilled' && rdnsResult.value)
        || (asnResult.status === 'fulfilled' && asnResult.value)
        || null;
    } catch (_) {}
    if (OFFLINE_VPN_DNS_CACHE.size >= OFFLINE_VPN_DNS_MAX) {
      OFFLINE_VPN_DNS_CACHE.delete(OFFLINE_VPN_DNS_CACHE.keys().next().value);
    }
    OFFLINE_VPN_DNS_CACHE.set(cleanIp, { value: dnsMatch, expiresAt: nowTs + OFFLINE_VPN_DNS_TTL_MS });
  }
  if (dnsMatch) return dnsMatch;

  const { webrtcIp } = clientInfo;
  if (detectWebRtcMismatch(cleanIp, webrtcIp)) {
    return { isVpn: true, method: 'WebRTC IP Mismatch Leak', details: `IP WebRTC browser (${webrtcIp}) berbeda dengan IP koneksi HTTP (${cleanIp}).` };
  }
  return { isVpn: false };
}

module.exports = {
  createVpnChecker,
  offlineSummary,
  proxycheckSummary,
  checkOfflineVpn,
  detectWebRtcMismatch,
  isPrivateIp,
  lookupIp,
  lookupMmdb
};
