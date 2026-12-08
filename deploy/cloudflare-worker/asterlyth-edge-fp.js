const EDGE_HEADER_PREFIX = 'x-edge-';
const INTERNAL_HEADERS = new Set([
  'cf-connecting-ip',
  'cf-ipcountry',
  'cf-ray',
  'cf-visitor',
  'cf-ew-via',
  'cf-worker',
  'x-forwarded-for',
  'x-forwarded-host',
  'x-forwarded-proto',
  'x-real-ip',
  'cdn-loop',
  'true-client-ip'
]);

function mapHttpProtoCode(httpProtocol = '') {
  const proto = String(httpProtocol || '').toUpperCase();
  if (proto.includes('3')) return '30';
  if (proto.includes('2')) return '20';
  if (proto.includes('1.1')) return '11';
  if (proto.includes('1.0') || proto === 'HTTP/1') return '10';
  return '00';
}

function normalizeAcceptLanguageToken(acceptLanguage = '') {
  const primary = String(acceptLanguage || '').split(',')[0].split(';')[0].trim().toLowerCase();
  const alphaNum = primary.replace(/[^a-z0-9]/g, '');
  if (!alphaNum) return '0000';
  return alphaNum.slice(0, 4).padEnd(4, '0');
}

async function sha256Prefix12(value) {
  if (!value) return '000000000000';
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest).slice(0, 6))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function computeJa4h(request) {
  const cf = request.cf || {};
  const method = String(request.method || 'GET').toLowerCase().slice(0, 2).padEnd(2, 'x');
  const httpVer = mapHttpProtoCode(cf.httpProtocol || '');
  const cookieHeader = request.headers.get('cookie') || '';
  const hasCookie = cookieHeader ? 'c' : 'n';
  const hasReferer = request.headers.has('referer') ? 'r' : 'n';

  const headerNames = [];
  for (const [key] of request.headers.entries()) {
    const lower = key.toLowerCase();
    if (lower === 'cookie' || lower.startsWith(EDGE_HEADER_PREFIX) || INTERNAL_HEADERS.has(lower)) {
      continue;
    }
    headerNames.push(lower);
  }

  const headerCount = String(Math.min(99, headerNames.length)).padStart(2, '0');
  const lang = normalizeAcceptLanguageToken(request.headers.get('accept-language') || '');
  const ja4hA = `${method}${httpVer}${hasCookie}${hasReferer}${headerCount}${lang}`;
  const ja4hB = await sha256Prefix12(headerNames.join(','));

  if (!cookieHeader) {
    return `${ja4hA}_${ja4hB}_000000000000_000000000000`;
  }

  const cookiePairs = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);
  const cookieNames = cookiePairs
    .map((pair) => pair.split('=')[0].trim())
    .filter(Boolean)
    .sort();
  const sortedCookiePairs = [...cookiePairs].sort();
  const [ja4hC, ja4hD] = await Promise.all([
    sha256Prefix12(cookieNames.join(',')),
    sha256Prefix12(sortedCookiePairs.join(','))
  ]);
  return `${ja4hA}_${ja4hB}_${ja4hC}_${ja4hD}`;
}

function stripEdgeHeaders(headers) {
  for (const key of Array.from(headers.keys())) {
    if (key.toLowerCase().startsWith(EDGE_HEADER_PREFIX)) {
      headers.delete(key);
    }
  }
}

function buildTargetUrl(requestUrl, originUrl) {
  if (!originUrl) return requestUrl;
  const incoming = new URL(requestUrl);
  const target = new URL(originUrl);
  target.pathname = incoming.pathname;
  target.search = incoming.search;
  return target.toString();
}

export default {
  async fetch(request, env = {}) {
    const headers = new Headers(request.headers);
    stripEdgeHeaders(headers);

    const secret = String(env.EDGE_FINGERPRINT_SECRET || '').trim();
    if (secret) {
      const cf = request.cf || {};
      const clientIp = headers.get('cf-connecting-ip') || headers.get('x-real-ip') || '';
      const tlsVersion = String(cf.tlsVersion || '').trim();
      const httpProto = String(cf.httpProtocol || '').trim();
      const ja4 = String(
        cf.botManagement?.ja4 ||
        (tlsVersion ? `cf_${tlsVersion}_${cf.tlsCipher || 'unknown'}_${httpProto || 'unknown'}` : '')
      ).trim();
      const ja4h = String(cf.botManagement?.ja4h || (await computeJa4h(request))).trim();
      const asn = cf.asn !== undefined && cf.asn !== null && String(cf.asn).trim() !== ''
        ? `AS${String(cf.asn).trim().replace(/^AS/i, '')}`
        : '';
      const asOrg = String(cf.asOrganization || '').trim();
      const country = String(cf.country || headers.get('cf-ipcountry') || '').trim().toUpperCase();
      const tcpRtt = cf.clientTcpRtt !== undefined && cf.clientTcpRtt !== null && Number.isFinite(Number(cf.clientTcpRtt))
        ? String(Math.round(Number(cf.clientTcpRtt)))
        : '';

      headers.set('x-edge-auth', secret);
      if (clientIp) headers.set('x-edge-client-ip', clientIp);
      if (ja4) headers.set('x-edge-ja4', ja4);
      if (tlsVersion) headers.set('x-edge-tls-version', tlsVersion);
      if (httpProto) headers.set('x-edge-http-proto', httpProto);
      if (asn) headers.set('x-edge-asn', asn);
      if (asOrg) headers.set('x-edge-as-org', asOrg);
      if (country) headers.set('x-edge-country', country);
      if (tcpRtt) headers.set('x-edge-tcp-rtt', tcpRtt);
      if (ja4h) headers.set('x-edge-ja4h', ja4h);
    }

    const targetUrl = buildTargetUrl(request.url, env.ORIGIN_URL);
    const upstreamRequest = new Request(targetUrl, {
      method: request.method,
      headers,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
      redirect: 'manual'
    });

    const fetchImpl = env.FETCH || fetch;
    return fetchImpl(upstreamRequest);
  }
};
