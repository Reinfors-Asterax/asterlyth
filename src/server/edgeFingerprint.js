const { normalizeIp } = require('../shared/ipUtils');
const crypto = require('node:crypto');
const net = require('node:net');

const UNVERIFIED_EDGE_FINGERPRINT = Object.freeze({
  edgeVerified: false,
  ja4: null,
  tlsVersion: null,
  httpProto: null,
  edgeClientIp: null,
  asn: null,
  asOrg: null,
  countryCode: null,
  tcpRtt: null,
  ja4h: null
});

function readHeader(headers, name, maxLength = 256) {
  if (!headers || typeof headers !== 'object') return '';
  const lower = name.toLowerCase();
  let raw = headers[name] ?? headers[lower];
  if (raw === undefined) {
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() === lower) {
        raw = value;
        break;
      }
    }
  }
  const value = Array.isArray(raw) ? raw[0] : raw;
  return String(value ?? '').trim().slice(0, maxLength);
}

function timingSafeSecretEqual(provided, expected) {
  const cleanExpected = String(expected || '').trim();
  const cleanProvided = String(provided || '').trim();
  if (!cleanExpected || !cleanProvided) return false;
  const providedBuf = Buffer.from(cleanProvided, 'utf8');
  const expectedBuf = Buffer.from(cleanExpected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

function normalizeEdgeClientIp(rawValue) {
  const candidate = normalizeIp(String(rawValue || '').split(',')[0]);
  if (!candidate || !net.isIP(candidate)) return null;
  return candidate;
}

function normalizeEdgeAsn(rawValue) {
  const candidate = String(rawValue || '').trim().slice(0, 32);
  if (!candidate) return null;
  if (/^\d{1,10}$/.test(candidate)) return `AS${candidate}`;
  if (/^as\d{1,10}$/i.test(candidate)) return `AS${candidate.slice(2)}`;
  return candidate;
}

function normalizeEdgeCountry(rawValue) {
  const candidate = String(rawValue || '').trim().slice(0, 16).toUpperCase();
  return /^[A-Z0-9]{2,16}$/.test(candidate) ? candidate : null;
}

function normalizeEdgeTcpRtt(rawValue) {
  const candidate = String(rawValue || '').trim().slice(0, 32);
  if (!candidate) return null;
  const num = Number(candidate);
  if (!Number.isFinite(num) || num < 0 || num > 600000) return null;
  return Math.round(num);
}

function extractEdgeFingerprint(reqOrHeaders, edgeFingerprintSecret = '') {
  const headers = reqOrHeaders && reqOrHeaders.headers ? reqOrHeaders.headers : reqOrHeaders;
  const authHeader = readHeader(headers, 'x-edge-auth', 512);
  if (!timingSafeSecretEqual(authHeader, edgeFingerprintSecret)) {
    return { ...UNVERIFIED_EDGE_FINGERPRINT };
  }

  return {
    edgeVerified: true,
    ja4: readHeader(headers, 'x-edge-ja4', 200) || null,
    tlsVersion: readHeader(headers, 'x-edge-tls-version', 32) || null,
    httpProto: readHeader(headers, 'x-edge-http-proto', 32) || null,
    edgeClientIp: normalizeEdgeClientIp(readHeader(headers, 'x-edge-client-ip', 64)),
    asn: normalizeEdgeAsn(readHeader(headers, 'x-edge-asn', 32)),
    asOrg: readHeader(headers, 'x-edge-as-org', 200) || null,
    countryCode: normalizeEdgeCountry(readHeader(headers, 'x-edge-country', 16)),
    tcpRtt: normalizeEdgeTcpRtt(readHeader(headers, 'x-edge-tcp-rtt', 32)),
    ja4h: readHeader(headers, 'x-edge-ja4h', 256) || null
  };
}

function createEdgeFingerprintMiddleware(edgeFingerprintSecret = '') {
  const secret = String(edgeFingerprintSecret || '').trim();
  return (req, _res, next) => {
    req.edgeFingerprint = extractEdgeFingerprint(req, secret);
    next();
  };
}

module.exports = {
  UNVERIFIED_EDGE_FINGERPRINT,
  timingSafeSecretEqual,
  extractEdgeFingerprint,
  createEdgeFingerprintMiddleware
};
