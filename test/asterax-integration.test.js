const test = require('node:test');
const assert = require('node:assert/strict');
const { createVpnChecker } = require('../src/services/vpnDetector');
const { createVerificationService } = require('../src/services/verificationService');
const { createDatabase } = require('../src/database/db');
const { expectedIntegrityHash } = require('../src/services/browserSignalValidation');
const { loadConfig } = require('../src/config/runtimeConfig');

test('Asterax API query enrichment, top-level hoisting, and 30s cooldown on 429/5xx', async () => {
  const requestedUrls = [];
  let statusToReturn = 200;
  const checker = createVpnChecker({
    apiKey: '',
    asteraxApiUrl: 'https://ip.asterax.test/v1/ip',
    asteraxApiKey: 'ax-test-key',
    fetchImpl: async (url) => {
      requestedUrls.push(String(url));
      if (statusToReturn !== 200) {
        return { ok: false, status: statusToReturn, json: async () => ({}) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: {
            proxy: { is_vpn: false, is_proxy: false, is_tor: false, is_anonymous: false, is_hosting: false, is_cdn: false },
            asn: { autonomous_system_number: 23693, autonomous_system_organization: 'PT Telekomunikasi Selular', as_domain: 'telkomsel.com' },
            threat: { is_abuser: false, is_blocklisted: false },
            provider: 'Telkomsel',
            risk_score: 12,
            location: { time_zone: 'Asia/Jakarta' },
            country: { iso_code: 'ID' },
            is_cgnat: true
          }
        })
      };
    }
  });

  const res = await checker.inspect('114.10.20.30');
  assert.equal(requestedUrls.length, 1);
  assert.match(requestedUrls[0], /\?fields=proxy,asn,threat,provider,risk_score,location,country,is_cgnat$/);
  assert.equal(res.blocked, false);
  assert.equal(res.asn, 'AS23693');
  assert.equal(res.provider, 'Telkomsel');
  assert.equal(res.organisation, 'telkomsel.com');
  assert.equal(res.timezone, 'Asia/Jakarta');
  assert.equal(res.countryCode, 'ID');
  assert.equal(res.isCgnat, true);
  assert.equal(res.riskScore, 12);
  assert.equal(res.isBadAsn, false);
});

test('AWS/datacenter blocks and WARP soft-proxy scores +25 without ProxyCheck', async () => {
  const checker = createVpnChecker({
    apiKey: '',
    asteraxApiUrl: 'https://ip.asterax.test/v1/ip',
    asteraxApiKey: 'ax-test-key',
    fetchImpl: async (url) => {
      if (String(url).includes('54.1.2.3')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: {
              proxy: { is_vpn: false, is_proxy: false, is_hosting: true },
              asn: { autonomous_system_number: 16509, autonomous_system_organization: 'Amazon.com, Inc.' },
              risk_score: 85
            }
          })
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: {
            proxy: { is_vpn: false, is_proxy: true, is_hosting: false },
            asn: { autonomous_system_number: 13335, autonomous_system_organization: 'Cloudflare, Inc.' },
            risk_score: 35
          }
        })
      };
    }
  });

  const awsRes = await checker.inspect('54.1.2.3');
  assert.equal(awsRes.blocked, true);
  assert.equal(awsRes.reason, 'asterax_datacenter_or_high_risk');

  const warpRes = await checker.inspect('104.28.1.2');
  assert.equal(warpRes.blocked, false);
  assert.equal(warpRes.isSoftProxy, true);
  assert.equal(warpRes.reason, 'asterax_soft_proxy');
});

test('Asterax API 30s cooldown circuit-breaker on 429/5xx', async () => {
  const requestedUrls = [];
  const checker = createVpnChecker({
    apiKey: '',
    asteraxApiUrl: 'https://ip.asterax.test/v1/ip',
    asteraxApiKey: 'ax-test-key',
    fetchImpl: async (url) => {
      requestedUrls.push(String(url));
      return { ok: false, status: 429, json: async () => ({}) };
    }
  });

  await checker.inspect('114.10.20.31', { bypassCache: true });
  const callsAfter429 = requestedUrls.length;
  await checker.inspect('114.10.20.32', { bypassCache: true });
  assert.equal(requestedUrls.length, callsAfter429, 'Subsequent call during 30s cooldown should not hit network');
});

test('VerificationService applies native is_cgnat, timezone_ip_mismatch, and soft_proxy +25', async () => {
  const db = createDatabase(':memory:');
  db.getSubnetAsnVelocity = async () => ({ subnetUsers: 6, asnUsers: 6 });

  const mockVpn = Object.assign(async () => false, {
    inspect: async () => ({
      ip: '104.28.1.2',
      blocked: false,
      isSoftProxy: true,
      asn: 'AS99999',
      provider: 'Unknown Regional ISP',
      organisation: 'regional.net',
      timezone: 'America/New_York',
      countryCode: 'US',
      isCgnat: true,
      riskScore: 30,
      isBadAsn: false
    })
  });

  const service = createVerificationService({
    db,
    checkVpn: mockVpn,
    sessionSecret: 'test-secret-at-least-32-chars-long-12345'
  });

  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36';
  const nonceRes = service.createChallengeContext({
    userAgent: ua,
    apiKeyRecord: { id: 1, settings: { blockVpn: true, powEnabled: false, allowExternalIpLookup: true, reviewThreshold: 40, blockThreshold: 70 } }
  });
  const state = 'ok';
  const params = {
    csrf_nonce: nonceRes.nonce,
    user_id: 'user-1',
    fp: 'hw_' + '1'.repeat(20),
    gpu: 'nvidia geforce rtx 3060',
    gpu_hash: 'gpu_' + '2'.repeat(16),
    cpu_hash: 'cpu_' + '3'.repeat(16),
    screen: '1920x1080',
    cpu: 12,
    plat: 'Win32',
    audio: '124.04347',
    gl: '16384_16384_4096_1024',
    webgl_renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)',
    webgl_extensions: 30,
    canvas_hash: 'a'.repeat(64),
    wasm_state: 'ok',
    font_profile: 'segoe_ui,calibri',
    timing_jitter: '0.0500',
    signal_version: '2',
    env_hash: 'b'.repeat(64),
    media_hash: 'c'.repeat(64),
    integrity_state: state,
    integrity_hash: expectedIntegrityHash(nonceRes.nonce, state),
    webrtc_ip: '',
    is_mobile: '0',
    user_agent: ua,
    tz: 'Asia/Jakarta',
    timezone: 'Asia/Jakarta'
  };

  const outcome = await service.processVerification({
    apiKeyRecord: { id: 1, settings: { blockVpn: true, powEnabled: false, allowExternalIpLookup: true, reviewThreshold: 40, blockThreshold: 70 } },
    userId: 'user-1',
    ipAddress: '104.28.1.2',
    userAgent: params.user_agent,
    params
  });

  assert.equal(outcome.httpStatus, 200, JSON.stringify(outcome));
  const signals = outcome.result?.riskSignals || [];
  const codes = signals.map(s => s.code);
  assert.ok(codes.includes('soft_proxy'), 'soft_proxy (+25) should be recorded');
  assert.ok(codes.includes('timezone_ip_mismatch'), 'timezone_ip_mismatch should fire from hoisted timezone');
  assert.ok(!codes.includes('subnet_asn_velocity'), 'native isCgnat should relax velocity threshold (<10 subnetUsers)');
});

test('runtimeConfig validates ASTERAX_IP_API_URL and reads ASTERAX_IP_API_KEY', () => {
  const prevUrl = process.env.ASTERAX_IP_API_URL;
  const prevKey = process.env.ASTERAX_IP_API_KEY;
  try {
    process.env.ASTERAX_IP_API_URL = 'https://ip.asterax.test/v1/ip';
    process.env.ASTERAX_IP_API_KEY = 'secret-key';
    const cfg = loadConfig();
    assert.equal(cfg.asteraxIpApiUrl, 'https://ip.asterax.test/v1/ip');
    assert.equal(cfg.asteraxIpApiKey, 'secret-key');

    process.env.ASTERAX_IP_API_URL = 'not-a-valid-url';
    assert.throws(() => loadConfig(), /ASTERAX_IP_API_URL must be a valid HTTP\(S\) URL/);
  } finally {
    if (prevUrl === undefined) delete process.env.ASTERAX_IP_API_URL;
    else process.env.ASTERAX_IP_API_URL = prevUrl;
    if (prevKey === undefined) delete process.env.ASTERAX_IP_API_KEY;
    else process.env.ASTERAX_IP_API_KEY = prevKey;
  }
});
