// SSRF guard for developer-configured webhook URLs.
// 1) validateWebhookUrlSyntax() runs when saving a project/webhook.
// 2) assertPublicWebhookDestination() resolves DNS right before fetch() to block DNS rebinding
//    to loopback, RFC1918, CGNAT, or cloud metadata (169.254.169.254) addresses.
const dns = require('node:dns/promises');
const { normalizeIp } = require('../shared/ipUtils');
const net = require('node:net');
const http = require('node:http');
const https = require('node:https');

const BLOCKED_IP_LIST = new net.BlockList();
BLOCKED_IP_LIST.addSubnet('0.0.0.0', 8, 'ipv4');
BLOCKED_IP_LIST.addSubnet('10.0.0.0', 8, 'ipv4');
BLOCKED_IP_LIST.addSubnet('100.64.0.0', 10, 'ipv4');
BLOCKED_IP_LIST.addSubnet('127.0.0.0', 8, 'ipv4');
BLOCKED_IP_LIST.addSubnet('169.254.0.0', 16, 'ipv4');
BLOCKED_IP_LIST.addSubnet('172.16.0.0', 12, 'ipv4');
BLOCKED_IP_LIST.addSubnet('192.168.0.0', 16, 'ipv4');
BLOCKED_IP_LIST.addSubnet('224.0.0.0', 4, 'ipv4');
BLOCKED_IP_LIST.addSubnet('240.0.0.0', 4, 'ipv4');

BLOCKED_IP_LIST.addAddress('::', 'ipv6');
BLOCKED_IP_LIST.addAddress('::1', 'ipv6');
BLOCKED_IP_LIST.addSubnet('64:ff9b::', 96, 'ipv6');
BLOCKED_IP_LIST.addSubnet('64:ff9b:1::', 48, 'ipv6');
BLOCKED_IP_LIST.addSubnet('100::', 64, 'ipv6');
BLOCKED_IP_LIST.addSubnet('fc00::', 7, 'ipv6');
BLOCKED_IP_LIST.addSubnet('fe80::', 10, 'ipv6');
BLOCKED_IP_LIST.addSubnet('fec0::', 10, 'ipv6');
BLOCKED_IP_LIST.addSubnet('ff00::', 8, 'ipv6');

function isBlockedIp(ip) {
  const raw = String(ip || '').trim().toLowerCase().split('%')[0];
  const clean = normalizeIp(raw, { lowercase: true });
  const family = net.isIP(clean);
  if (family === 4) {
    return BLOCKED_IP_LIST.check(clean, 'ipv4');
  }
  const rawFamily = net.isIP(raw);
  if (rawFamily === 6) {
    return BLOCKED_IP_LIST.check(raw, 'ipv6');
  }
  return true;
}

function validateWebhookUrlSyntax(rawUrl, { allowHttp = process.env.NODE_ENV !== 'production' } = {}) {
  const value = String(rawUrl || '').trim();
  if (!value) return { ok: true, url: null };
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return { ok: false, error: 'Webhook URL must be a valid HTTP(S) URL.' };
  }

  const allowedProtocols = allowHttp ? ['http:', 'https:'] : ['https:'];
  if (!allowedProtocols.includes(parsed.protocol)) {
    return {
      ok: false,
      error: allowHttp
        ? 'Webhook URL must start with http:// or https://.'
        : 'Webhook URL must use https:// in production.'
    };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Webhook URL must not contain embedded credentials.' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return { ok: false, error: 'Webhook URL must not target localhost or internal hostnames.' };
  }

  if (net.isIP(host) && isBlockedIp(host)) {
    return { ok: false, error: 'Webhook URL must not target private, loopback, or metadata IP addresses.' };
  }

  return { ok: true, url: parsed.toString() };
}

async function assertPublicWebhookDestination(rawUrl) {
  const syntax = validateWebhookUrlSyntax(rawUrl, { allowHttp: process.env.NODE_ENV !== 'production' });
  if (!syntax.ok || !syntax.url) {
    return { ok: false, error: syntax.error || 'Invalid webhook URL.' };
  }

  const parsed = new URL(syntax.url);
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (net.isIP(host)) {
    return isBlockedIp(host)
      ? { ok: false, error: 'Blocked private or loopback IP.' }
      : { ok: true, url: syntax.url, resolvedIp: host, family: net.isIP(host) };
  }

  let timer;
  try {
    const lookupPromise = dns.lookup(host, { all: true, verbatim: true });
    lookupPromise.catch(() => {});
    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('DNS lookup timed out')), 3000);
      if (typeof timer.unref === 'function') timer.unref();
    });
    const records = await Promise.race([lookupPromise, timeoutPromise]);
    if (!records.length || records.some(r => isBlockedIp(r.address))) {
      return { ok: false, error: 'Webhook hostname resolved to a private or blocked IP address.' };
    }
    const primary = records[0];
    return {
      ok: true,
      url: syntax.url,
      resolvedIp: primary.address,
      family: primary.family || net.isIP(primary.address) || 4
    };
  } catch {
    return { ok: false, error: 'Could not resolve webhook hostname.' };
  } finally {
    clearTimeout(timer);
  }
}

function pinnedFetch(targetUrl, options = {}, { resolvedIp, family } = {}) {
  const parsed = new URL(targetUrl);
  const isHttps = parsed.protocol === 'https:';
  const transport = isHttps ? https : http;
  const ipFamily = family || net.isIP(resolvedIp) || 4;
  const agent = new transport.Agent({
    keepAlive: false,
    lookup: resolvedIp
      ? (_hostname, _opts, cb) => cb(null, resolvedIp, ipFamily)
      : undefined
  });

  return new Promise((resolve, reject) => {
    const req = transport.request(
      parsed,
      {
        method: options.method || 'GET',
        headers: options.headers || {},
        agent,
        servername: isHttps ? parsed.hostname : undefined,
        timeout: 8000
      },
      res => {
        res.resume();
        res.on('end', () => {
          agent.destroy();
          resolve({
            ok: res.statusCode >= 200 && res.statusCode < 300,
            status: res.statusCode || 0
          });
        });
      }
    );

    if (options.signal) {
      if (options.signal.aborted) {
        agent.destroy();
        req.destroy(options.signal.reason || new Error('Aborted'));
        return reject(options.signal.reason || new Error('Aborted'));
      }
      options.signal.addEventListener('abort', () => {
        agent.destroy();
        req.destroy(options.signal.reason || new Error('Aborted'));
      }, { once: true });
    }

    req.on('timeout', () => {
      agent.destroy();
      req.destroy(new Error('Request timed out'));
    });
    req.on('error', err => {
      agent.destroy();
      reject(err);
    });

    if (options.body) req.write(options.body);
    req.end();
  });
}

module.exports = {
  isBlockedIp,
  validateWebhookUrlSyntax,
  assertPublicWebhookDestination,
  pinnedFetch
};
