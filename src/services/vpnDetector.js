const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const crypto = require('node:crypto');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const dns = require('node:dns/promises');
const maxmind = require('maxmind');

const DEFAULT_DATABASE_PATH = path.resolve(process.env.IP_MMDB_PATH || path.join(__dirname, '../../Merged-IP.mmdb'));
const DEFAULT_CACHE_SIZE = 2048;

let reader = null;
let readerPromise = null;
let unavailableLogged = false;
let databaseGeneration = 0;

function openDatabase({ databasePath = DEFAULT_DATABASE_PATH, logger = console } = {}) {
  if (reader) return Promise.resolve(reader);
  if (readerPromise) return readerPromise;
  if (!fs.existsSync(databasePath)) {
    if (!unavailableLogged) logger.warn(`[MMDB DISABLED] Database tidak ditemukan: ${databasePath}`);
    unavailableLogged = true;
    return Promise.resolve(null);
  }

  const startedAt = Date.now();
  readerPromise = maxmind.open(databasePath, {
    cache: { max: Number(process.env.IP_MMDB_CACHE_SIZE) || DEFAULT_CACHE_SIZE },
    watchForUpdates: false
  }).then(openedReader => {
    reader = openedReader;
    logger.log(`[MMDB READY] ${path.basename(databasePath)} dimuat dalam ${Date.now() - startedAt}ms.`);
    return reader;
  }).catch(error => {
    readerPromise = null;
    if (!unavailableLogged) logger.warn(`[MMDB ERROR] ${error.message}`);
    unavailableLogged = true;
    return null;
  });
  return readerPromise;
}

async function lookupIp(ip, options) {
  const database = await openDatabase(options);
  return database?.get(ip) || null;
}

function warmDatabase(options) {
  setImmediate(() => void openDatabase(options));
}

async function installDatabase(tempPath, { databasePath = DEFAULT_DATABASE_PATH, logger = console } = {}) {
  const resolvedTemp = path.resolve(tempPath);
  const resolvedDestination = path.resolve(databasePath);
  if (path.dirname(resolvedTemp) !== path.dirname(resolvedDestination) || resolvedTemp === resolvedDestination) {
    throw new Error('File update MMDB harus berada di direktori yang sama dengan database tujuan.');
  }

  const nextReader = await maxmind.open(resolvedTemp, {
    cache: { max: Number(process.env.IP_MMDB_CACHE_SIZE) || DEFAULT_CACHE_SIZE },
    watchForUpdates: false
  });
  nextReader.get('1.1.1.1');

  const backupPath = `${resolvedDestination}.backup-${Date.now()}`;
  const hadExisting = fs.existsSync(resolvedDestination);
  try {
    if (hadExisting) await fs.promises.rename(resolvedDestination, backupPath);
    await fs.promises.rename(resolvedTemp, resolvedDestination);
    reader = nextReader;
    readerPromise = Promise.resolve(nextReader);
    databaseGeneration += 1;
    unavailableLogged = false;
    if (hadExisting) await fs.promises.unlink(backupPath).catch(error => logger.warn(`[MMDB BACKUP CLEANUP] ${error.message}`));
    logger.log(`[MMDB RELOADED] Database aktif diperbarui tanpa restart: ${path.basename(resolvedDestination)}`);
  } catch (error) {
    if (!fs.existsSync(resolvedDestination) && fs.existsSync(backupPath)) {
      await fs.promises.rename(backupPath, resolvedDestination).catch(() => {});
    }
    throw error;
  }
  return nextReader;
}

function getDatabaseGeneration() {
  return databaseGeneration;
}

const DEFAULT_CACHE_TTL = 6 * 60 * 60 * 1000;
const FAIL_OPEN_CACHE_TTL = 60 * 1000;
const MAX_CACHE_ENTRIES = 5000;
const DEFAULT_PROXYCHECK_CACHE_TTL = 7 * 24 * 60 * 60 * 1000;
const DEFAULT_PROXYCHECK_CACHE_PATH = path.join(__dirname, '../data/proxycheck-cache.json');

const flag = value => value === true || value === 'yes' || value === 'true' || value === 1;
const normaliseIp = ip => (Array.isArray(ip) ? ip[0] : String(ip || '').split(',')[0]).trim().replace(/^::ffff:/i, '');

function offlineSummary(record) {
  const proxy = record?.proxy || {};
  const asn = record?.asn || {};
  return {
    ok: Boolean(record),
    vpn: flag(proxy.is_vpn), proxy: flag(proxy.is_proxy), tor: flag(proxy.is_tor),
    anonymous: flag(proxy.is_anonymous), hosting: flag(proxy.is_hosting),
    cdn: flag(proxy.is_cdn), school: flag(proxy.is_school),
    asn: asn.autonomous_system_number ? `AS${asn.autonomous_system_number}` : null,
    provider: asn.autonomous_system_organization || null,
    organisation: asn.as_domain || null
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
  offlineLookup = lookupIp,
  now = Date.now,
  logger = console,
  cacheTtl = DEFAULT_CACHE_TTL,
  apiKey = process.env.PROXYCHECK_API_KEY,
  databaseGenerationProvider = getDatabaseGeneration,
  proxycheckCacheTtl = Math.max(60 * 60 * 1000, Number(process.env.PROXYCHECK_CACHE_TTL_HOURS || 0) * 60 * 60 * 1000 || DEFAULT_PROXYCHECK_CACHE_TTL),
  proxycheckCachePath = offlineLookup === lookupIp ? DEFAULT_PROXYCHECK_CACHE_PATH : null
} = {}) {
  const cache = new Map();
  const proxycheckCache = new Map();
  let apiCooldownUntil = 0;
  let missingKeyLogged = false;
  let persistTimer = null;

  if (proxycheckCachePath) {
    try {
      const stored = JSON.parse(fs.readFileSync(proxycheckCachePath, 'utf8'));
      const currentTime = now();
      for (const [ip, entry] of Object.entries(stored || {})) {
        if (entry?.expiresAt > currentTime && entry.value?.ok) proxycheckCache.set(ip, entry);
      }
    } catch (error) {
      if (error.code !== 'ENOENT') logger.warn(`[PROXYCHECK CACHE LOAD ERROR] ${error.message}`);
    }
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

  // Warm MMDB in background on long-running servers; load lazily on serverless cold starts
  if (offlineLookup === lookupIp && process.env.VERCEL !== '1') warmDatabase({ logger });

  function setCache(ip, value, ttl = cacheTtl) {
    if (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value);
    cache.set(ip, { value, expiresAt: now() + ttl, databaseGeneration: databaseGenerationProvider() });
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

  async function inspect(ip, { bypassCache = false, proxycheckMode = 'network' } = {}) {
    const cleanIp = normaliseIp(ip);
    if (!cleanIp || cleanIp === '127.0.0.1' || cleanIp === '::1') {
      return { ip: cleanIp, blocked: false, reason: 'local_address', offline: { ok: false }, proxycheck: null };
    }

    const cached = cache.get(cleanIp);
    const databaseUnchanged = cached?.databaseGeneration === databaseGenerationProvider();
    if (!bypassCache && cached?.expiresAt > now() && databaseUnchanged) return cached.value;
    if (cached) cache.delete(cleanIp);

    let record = null;
    try {
      record = await offlineLookup(cleanIp);
    } catch (error) {
      logger.warn(`[MMDB LOOKUP ERROR] IP: ${cleanIp} | ${error.message}`);
    }
    const offline = offlineSummary(record);
    // VPN and Tor are strong standalone signals. Proxy/anonymous flags are
    // confirmed online first because ISP/CGNAT ranges can be mislabeled.
    const explicitOffline = offline.vpn || offline.tor;
    if (explicitOffline) {
      const value = { ip: cleanIp, blocked: true, reason: 'offline_anonymous_network', offline, proxycheck: null };
      logger.warn(`[MMDB VPN DETECTED] IP: ${cleanIp} | VPN: ${offline.vpn} | Proxy: ${offline.proxy} | Tor: ${offline.tor} | Anonymous: ${offline.anonymous} | Provider: ${offline.provider || 'N/A'}`);
      setCache(cleanIp, value);
      return value;
    }

    if (offline.ok && !offline.proxy && !offline.anonymous && !offline.hosting && !offline.cdn) {
      const value = { ip: cleanIp, blocked: false, reason: 'offline_clean', offline, proxycheck: null };
      setCache(cleanIp, value);
      return value;
    }

    // Proxy/anonymous, hosting/CDN, and MMDB misses are ambiguous enough to
    // require an online confirmation before blocking.
    const cacheOnly = proxycheckMode === 'cache-only';
    const proxycheck = await queryProxycheck(cleanIp, { cacheOnly });
    if (!proxycheck.ok) {
      if (!cacheOnly) logger.warn(`[PROXYCHECK UNAVAILABLE] IP: ${cleanIp} | ${proxycheck.error}`);
      const value = { ip: cleanIp, blocked: false, reason: cacheOnly ? 'confirmation_not_cached' : 'confirmation_unavailable', offline, proxycheck };
      // A cache-only dashboard read must never poison the authorization cache.
      // A later real verification still gets its normal online confirmation.
      if (!cacheOnly) setCache(cleanIp, value, FAIL_OPEN_CACHE_TTL);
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
    const value = { ip: cleanIp, blocked, reason, offline, proxycheck };
    if (blocked && !proxycheck.cached) {
      logger.warn(`[PROXYCHECK VPN DETECTED] IP: ${cleanIp} | Reason: ${reason} | VPN: ${proxycheck.vpn} | Proxy: ${proxycheck.proxy} | Tor: ${proxycheck.tor} | Anonymous: ${proxycheck.anonymous} | Hosting: ${proxycheck.hosting} | Provider: ${proxycheck.provider || offline.provider || 'N/A'}`);
    } else if (proxyOnlyOnIsp && !proxycheck.cached) {
      logger.warn(`[PROXYCHECK ISP PROXY ADVISORY] IP: ${cleanIp} | Reason: ${reason} | VPN: false | Tor: false | Hosting: false | Proxy: ${proxycheck.proxy} | Anonymous: ${proxycheck.anonymous} | NetworkType: ${proxycheck.networkType} | Provider: ${proxycheck.provider || offline.provider || 'N/A'} | Allowed: true`);
    } else if ((offline.hosting || offline.cdn || proxycheck.hosting) && !proxycheck.cached) {
      logger.warn(`[PROXYCHECK HOSTING NOT CONFIRMED] IP: ${cleanIp} | Provider: ${proxycheck.provider || offline.provider || 'N/A'} | Allowed: true`);
    }
    setCache(cleanIp, value);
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

function isPrivateIp(ip) {
  const value = normaliseIp(ip).toLowerCase();
  if (net.isIP(value) === 4) {
    const [first, second] = value.split('.').map(Number);
    return first === 10
      || first === 127
      || (first === 169 && second === 254)
      || (first === 172 && second >= 16 && second <= 31)
      || (first === 192 && second === 168);
  }
  return net.isIP(value) === 6
    && (value === '::1' || value.startsWith('fc') || value.startsWith('fd') || value.startsWith('fe8') || value.startsWith('fe9') || value.startsWith('fea') || value.startsWith('feb'));
}

function detectWebRtcMismatch(httpIp, webrtcIp) {
  const http = normaliseIp(httpIp);
  const rtc = normaliseIp(webrtcIp);
  const httpFamily = net.isIP(http);
  const rtcFamily = net.isIP(rtc);
  if (!httpFamily || !rtcFamily || isPrivateIp(rtc) || http === rtc) return false;
  return httpFamily === rtcFamily;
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
  const timeoutReject = msg => new Promise((_, reject) => setTimeout(() => reject(new Error(msg)), dnsTimeoutMs));

  const checkRdns = async () => {
    try {
      const hostnames = await Promise.race([dns.reverse(cleanIp), timeoutReject('rDNS Timeout')]);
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
      const txt = await Promise.race([dns.resolveTxt(`${rev}.origin.asn.cymru.com`), timeoutReject('ASN Timeout')]);
      if (txt && txt[0] && txt[0][0]) {
        const asn = txt[0][0].split('|')[0].trim();
        if (KNOWN_DATACENTER_ASNS.has(asn)) {
          return { isVpn: true, method: 'Datacenter ASN Signature', details: `AS Number (${asn}) terdaftar sebagai Datacenter/Hosting/VPN provider.` };
        }
      }
    } catch (_) {}
    return null;
  };

  try {
    const [rdnsResult, asnResult] = await Promise.allSettled([checkRdns(), checkAsn()]);
    if (rdnsResult.status === 'fulfilled' && rdnsResult.value) return rdnsResult.value;
    if (asnResult.status === 'fulfilled' && asnResult.value) return asnResult.value;
  } catch (_) {}
  const { webrtcIp } = clientInfo;
  if (detectWebRtcMismatch(cleanIp, webrtcIp)) {
    return { isVpn: true, method: 'WebRTC IP Mismatch Leak', details: `IP WebRTC browser (${webrtcIp}) berbeda dengan IP koneksi HTTP (${cleanIp}).` };
  }
  return { isVpn: false };
}

const RELEASE_API = 'https://api.github.com/repos/NetworkCats/Merged-IP-Data/releases/latest';
let hashCache = null;
let updatePromise = null;
let schedulerStarted = false;
let mmdbTimer = null;
let mmdbInitialTimer = null;

async function sha256File(filePath, stat) {
  if (hashCache?.filePath === filePath && hashCache?.size === stat.size && hashCache?.mtimeMs === stat.mtimeMs) return hashCache.digest;
  const hash = crypto.createHash('sha256');
  await new Promise((resolve, reject) => {
    const stream = fs.createReadStream(filePath);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', resolve);
  });
  const digest = hash.digest('hex');
  hashCache = { filePath, size: stat.size, mtimeMs: stat.mtimeMs, digest };
  return digest;
}

async function checkMmdbRelease({ fetchImpl = globalThis.fetch, databasePath = DEFAULT_DATABASE_PATH } = {}) {
  const response = await fetchImpl(RELEASE_API, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'asterax-bot' },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error(`GitHub Releases merespons HTTP ${response.status}.`);
  const release = await response.json();
  const asset = (release.assets || []).find(item => item.name === 'Merged-IP.mmdb');
  if (!asset) throw new Error('Asset Merged-IP.mmdb tidak ditemukan pada release terbaru.');

  const localExists = fs.existsSync(databasePath);
  const stat = localExists ? await fs.promises.stat(databasePath) : null;
  const localDigest = stat ? await sha256File(databasePath, stat) : null;
  const remoteDigest = String(asset.digest || '').replace(/^sha256:/i, '') || null;
  const digestMatches = Boolean(localDigest && remoteDigest && localDigest === remoteDigest);
  const sizeMatches = Boolean(stat && stat.size === Number(asset.size));

  return {
    checkedAt: new Date().toISOString(),
    upToDate: digestMatches || (!remoteDigest && sizeMatches),
    comparison: remoteDigest ? 'sha256' : 'size',
    local: {
      exists: localExists,
      path: databasePath,
      size: stat?.size || null,
      modifiedAt: stat?.mtime?.toISOString() || null,
      sha256: localDigest
    },
    latest: {
      tag: release.tag_name,
      name: release.name || release.tag_name,
      publishedAt: release.published_at,
      releaseUrl: release.html_url,
      downloadUrl: asset.browser_download_url,
      size: asset.size,
      sha256: remoteDigest
    }
  };
}

async function updateMmdbIfNeeded({ fetchImpl = globalThis.fetch, databasePath = DEFAULT_DATABASE_PATH, logger = console } = {}) {
  if (updatePromise) return updatePromise;
  updatePromise = (async () => {
    const status = await checkMmdbRelease({ fetchImpl, databasePath });
    if (status.upToDate) return { ...status, updated: false };

    const tempPath = `${databasePath}.download-${process.pid}-${Date.now()}.tmp`;
    try {
      const response = await fetchImpl(status.latest.downloadUrl, {
        headers: { 'User-Agent': 'asterax-bot' },
        signal: AbortSignal.timeout(120000)
      });
      if (!response.ok || !response.body) throw new Error(`Unduhan MMDB gagal dengan HTTP ${response.status}.`);
      await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(tempPath, { flags: 'wx' }));

      const stat = await fs.promises.stat(tempPath);
      if (stat.size !== Number(status.latest.size)) throw new Error(`Ukuran MMDB tidak cocok (${stat.size} != ${status.latest.size}).`);
      const downloadedDigest = await sha256File(tempPath, stat);
      if (status.latest.sha256 && downloadedDigest !== status.latest.sha256) throw new Error('SHA-256 MMDB hasil unduhan tidak cocok dengan release GitHub.');

      await installDatabase(tempPath, { databasePath, logger });
      hashCache = { filePath: databasePath, size: stat.size, mtimeMs: (await fs.promises.stat(databasePath)).mtimeMs, digest: downloadedDigest };
      logger.log(`[MMDB AUTO UPDATE] Berhasil memasang release ${status.latest.tag}.`);
      return { ...status, updated: true, upToDate: true };
    } finally {
      if (fs.existsSync(tempPath)) await fs.promises.unlink(tempPath).catch(() => {});
    }
  })().finally(() => { updatePromise = null; });
  return updatePromise;
}

function startMmdbAutoUpdater({ logger = console } = {}) {
  if (schedulerStarted || String(process.env.IP_MMDB_AUTO_UPDATE || 'true').toLowerCase() === 'false') return;
  schedulerStarted = true;
  const intervalHours = Math.max(1, Number(process.env.IP_MMDB_UPDATE_INTERVAL_HOURS) || 6);
  const run = () => updateMmdbIfNeeded({ logger }).catch(error => logger.warn(`[MMDB AUTO UPDATE ERROR] ${error.message}`));
  mmdbInitialTimer = setTimeout(run, 60_000);
  mmdbInitialTimer.unref?.();
  mmdbTimer = setInterval(run, intervalHours * 60 * 60 * 1000);
  mmdbTimer.unref?.();
  logger.log(`[MMDB AUTO UPDATE] Aktif; pemeriksaan setiap ${intervalHours} jam.`);
}

function stopMmdbAutoUpdater() {
  if (mmdbInitialTimer) clearTimeout(mmdbInitialTimer);
  if (mmdbTimer) clearInterval(mmdbTimer);
  mmdbInitialTimer = null;
  mmdbTimer = null;
  schedulerStarted = false;
}

module.exports = {
  createVpnChecker,
  offlineSummary,
  proxycheckSummary,
  checkOfflineVpn,
  detectWebRtcMismatch,
  isPrivateIp,
  DEFAULT_DATABASE_PATH,
  lookupIp,
  openDatabase,
  warmDatabase,
  installDatabase,
  getDatabaseGeneration,
  checkMmdbRelease,
  updateMmdbIfNeeded,
  startMmdbAutoUpdater,
  stopMmdbAutoUpdater
};
