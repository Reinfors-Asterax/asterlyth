const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { loadConfig } = require('../src/config/runtimeConfig');
const { createDatabase } = require('../src/database/db');
const { createVerificationService } = require('../src/services/verificationService');
const { createApp } = require('../src/server/app');
const { expectedIntegrityHash, evaluateEdgeFingerprint, validateBrowserSignals } = require('../src/services/browserSignalValidation');
const { extractEdgeFingerprint, createEdgeFingerprintMiddleware } = require('../src/server/edgeFingerprint');

const STRONG_SECRET = 's'.repeat(48);
const EDGE_SECRET = 'edge-fp-shared-secret-value-0123456789abcdef';

function solvePowSync(challenge, difficulty = 2) {
  const prefix = '0'.repeat(difficulty);
  let counter = 0;
  while (true) {
    const hash = crypto.createHash('sha256').update(`${challenge}:${counter}`).digest('hex');
    if (hash.startsWith(prefix)) return String(counter);
    counter += 1;
  }
}

function buildClientSignals(nonce, overrides = {}) {
  const state = overrides.integrity_state ?? 'ok';
  return {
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
    integrity_hash: expectedIntegrityHash(nonce, state),
    webrtc_ip: '',
    is_mobile: '0',
    ...overrides
  };
}

test('loadConfig loads trimmed EDGE_FINGERPRINT_SECRET and preserves TRUST_PROXY=loopback', () => {
  const prev = {
    NODE_ENV: process.env.NODE_ENV,
    SESSION_SECRET: process.env.SESSION_SECRET,
    EDGE_FINGERPRINT_SECRET: process.env.EDGE_FINGERPRINT_SECRET,
    TRUST_PROXY: process.env.TRUST_PROXY
  };

  try {
    process.env.NODE_ENV = 'development';
    delete process.env.EDGE_FINGERPRINT_SECRET;
    process.env.TRUST_PROXY = 'loopback';
    const devCfg = loadConfig();
    assert.equal(devCfg.edgeFingerprintSecret, '');
    assert.equal(devCfg.trustProxy, 'loopback');

    process.env.NODE_ENV = 'production';
    process.env.SESSION_SECRET = STRONG_SECRET;
    process.env.EDGE_FINGERPRINT_SECRET = '  prod-edge-secret-123  ';
    process.env.TRUST_PROXY = 'loopback';
    const prodCfg = loadConfig();
    assert.equal(prodCfg.edgeFingerprintSecret, 'prod-edge-secret-123');
    assert.equal(prodCfg.trustProxy, 'loopback');
  } finally {
    for (const [key, val] of Object.entries(prev)) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
  }
});

test('extractEdgeFingerprint verifies x-edge-auth timing-safely and rejects missing or spoofed headers', () => {
  const validHeaders = {
    'x-edge-auth': EDGE_SECRET,
    'x-edge-ja4': 'cf_TLSv1.3_AEAD-AES128-GCM-SHA256_HTTP/2',
    'x-edge-tls-version': 'TLSv1.3',
    'x-edge-http-proto': 'HTTP/2',
    'x-edge-client-ip': '203.0.113.42',
    'x-edge-asn': '16509',
    'x-edge-as-org': 'Amazon.com, Inc.',
    'x-edge-country': 'us',
    'x-edge-tcp-rtt': '24',
    'x-edge-ja4h': 'po20nn12enus_a1b2c3d4e5f6_000000000000_000000000000'
  };

  const verified = extractEdgeFingerprint(validHeaders, EDGE_SECRET);
  assert.deepEqual(verified, {
    edgeVerified: true,
    ja4: 'cf_TLSv1.3_AEAD-AES128-GCM-SHA256_HTTP/2',
    tlsVersion: 'TLSv1.3',
    httpProto: 'HTTP/2',
    edgeClientIp: '203.0.113.42',
    asn: 'AS16509',
    asOrg: 'Amazon.com, Inc.',
    countryCode: 'US',
    tcpRtt: 24,
    ja4h: 'po20nn12enus_a1b2c3d4e5f6_000000000000_000000000000'
  });

  // Different-length secret must not throw from timingSafeEqual
  const shortInvalid = extractEdgeFingerprint({ ...validHeaders, 'x-edge-auth': 'short' }, EDGE_SECRET);
  assert.deepEqual(shortInvalid, {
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

  // Same-length wrong secret must fail
  const sameLenInvalid = extractEdgeFingerprint(
    { ...validHeaders, 'x-edge-auth': 'x'.repeat(EDGE_SECRET.length) },
    EDGE_SECRET
  );
  assert.equal(sameLenInvalid.edgeVerified, false);
  assert.equal(sameLenInvalid.ja4, null);
  assert.equal(sameLenInvalid.edgeClientIp, null);
  assert.equal(sameLenInvalid.asn, null);
  assert.equal(sameLenInvalid.asOrg, null);
  assert.equal(sameLenInvalid.countryCode, null);
  assert.equal(sameLenInvalid.tcpRtt, null);
  assert.equal(sameLenInvalid.ja4h, null);

  // Missing x-edge-auth must fail
  const missingAuth = extractEdgeFingerprint({ ...validHeaders, 'x-edge-auth': '' }, EDGE_SECRET);
  assert.equal(missingAuth.edgeVerified, false);
  assert.equal(missingAuth.tlsVersion, null);
  assert.equal(missingAuth.asn, null);

  // Unconfigured secret must never trust x-edge-* headers
  const noSecret = extractEdgeFingerprint(validHeaders, '');
  assert.equal(noSecret.edgeVerified, false);
  assert.equal(noSecret.ja4, null);
  assert.equal(noSecret.ja4h, null);

  // Middleware attaches req.edgeFingerprint
  const mw = createEdgeFingerprintMiddleware(EDGE_SECRET);
  const req = { headers: validHeaders };
  let calledNext = false;
  mw(req, {}, () => { calledNext = true; });
  assert.equal(calledNext, true);
  assert.equal(req.edgeFingerprint.edgeVerified, true);
  assert.equal(req.edgeFingerprint.edgeClientIp, '203.0.113.42');
  assert.equal(req.edgeFingerprint.asn, 'AS16509');
  assert.equal(req.edgeFingerprint.countryCode, 'US');
});

test('evaluateEdgeFingerprint and validateBrowserSignals penalize legacy TLS/HTTP1, proto mismatch, missing sec-fetch, and datacenter asOrg only when verified', () => {
  const cleanSignals = evaluateEdgeFingerprint({
    edgeVerified: true,
    ja4: 'cf_TLSv1.3_AEAD-AES128-GCM-SHA256_HTTP/2',
    tlsVersion: 'TLSv1.3',
    httpProto: 'HTTP/2',
    edgeClientIp: '203.0.113.42',
    asOrg: 'PT Telekomunikasi Indonesia',
    ja4h: 'po20nn12enus_a1b2c3d4e5f6_000000000000_000000000000'
  }, {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0 Safari/537.36',
    hasSecFetchHeaders: true
  });
  assert.equal(cleanSignals.reduce((s, x) => s + x.points, 0), 0);
  assert.ok(cleanSignals.some(s => s.code === 'edge_ja4_verified'));

  const anomalySignals = evaluateEdgeFingerprint({
    edgeVerified: true,
    ja4: 'cf_TLSv1.1_AES128-SHA_HTTP/1.1',
    tlsVersion: 'TLSv1.1',
    httpProto: 'HTTP/1.1',
    edgeClientIp: '203.0.113.42'
  });
  assert.ok(anomalySignals.some(s => s.code === 'edge_legacy_tls' && s.points === 25));
  assert.ok(anomalySignals.some(s => s.code === 'edge_http1_anomaly' && s.points === 15));

  // Modern desktop/mobile browser UAs over TLSv1.2 or HTTP/1.1 -> edge_proto_mismatch
  const tls12DesktopSignals = evaluateEdgeFingerprint({
    edgeVerified: true,
    ja4: 'cf_TLSv1.2_ECDHE-RSA-AES128-GCM-SHA256_HTTP/2',
    tlsVersion: 'TLSv1.2',
    httpProto: 'HTTP/2'
  }, {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36',
    hasSecFetchHeaders: true
  });
  assert.ok(tls12DesktopSignals.some(s => s.code === 'edge_proto_mismatch' && s.points === 20));
  assert.ok(!tls12DesktopSignals.some(s => s.code === 'edge_legacy_tls'));

  const http1MobileSignals = evaluateEdgeFingerprint({
    edgeVerified: true,
    ja4: 'cf_TLSv1.3_AEAD-AES128-GCM-SHA256_HTTP/1.1',
    tlsVersion: 'TLSv1.3',
    httpProto: 'HTTP/1.1'
  }, {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1',
    hasSecFetchHeaders: true
  });
  assert.ok(http1MobileSignals.some(s => s.code === 'edge_proto_mismatch' && s.points === 20));
  assert.ok(http1MobileSignals.some(s => s.code === 'edge_http1_anomaly' && s.points === 15));

  // Non-browser UA over HTTP/1.1 + TLSv1.2 without sec-fetch-* must not trigger browser-specific rules
  const cliSignals = evaluateEdgeFingerprint({
    edgeVerified: true,
    ja4: 'cf_TLSv1.2_ECDHE-RSA-AES128-GCM-SHA256_HTTP/1.1',
    tlsVersion: 'TLSv1.2',
    httpProto: 'HTTP/1.1'
  }, {
    userAgent: 'curl/8.5.0',
    hasSecFetchHeaders: false
  });
  assert.ok(!cliSignals.some(s => s.code === 'edge_proto_mismatch'));
  assert.ok(!cliSignals.some(s => s.code === 'edge_ja4h_missing_fetch_metadata'));

  // Browser UA missing sec-fetch-* headers -> edge_ja4h_missing_fetch_metadata
  const missingFetchSignals = evaluateEdgeFingerprint({
    edgeVerified: true,
    ja4: 'cf_TLSv1.3_AEAD-AES128-GCM-SHA256_HTTP/2',
    tlsVersion: 'TLSv1.3',
    httpProto: 'HTTP/2'
  }, {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0 Safari/537.36',
    hasSecFetchHeaders: false
  });
  assert.ok(missingFetchSignals.some(s => s.code === 'edge_ja4h_missing_fetch_metadata' && s.points === 20));

  // Known datacenter/cloud hosting asOrg names -> soft score (< 40 review, < 70 block)
  for (const org of ['Amazon.com, Inc.', 'DigitalOcean, LLC', 'OVH SAS', 'Hetzner Online GmbH', 'The Constant Company, LLC (Vultr)', 'Linode, LLC']) {
    const dcSignals = evaluateEdgeFingerprint({
      edgeVerified: true,
      ja4: 'cf_TLSv1.3_AEAD-AES128-GCM-SHA256_HTTP/2',
      tlsVersion: 'TLSv1.3',
      httpProto: 'HTTP/2',
      asOrg: org
    }, {
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0 Safari/537.36',
      hasSecFetchHeaders: true
    });
    const dcTotal = dcSignals.reduce((s, x) => s + x.points, 0);
    assert.ok(dcSignals.some(s => s.code === 'edge_datacenter_as_org' && s.points === 15), `Expected datacenter signal for ${org}`);
    assert.ok(dcTotal > 0 && dcTotal < 40, `Expected soft score without standalone block/review for ${org}, got ${dcTotal}`);
  }

  const nonce = 'edge-test-nonce';
  const validation = validateBrowserSignals(buildClientSignals(nonce), {
    nonce,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0',
    hasSecFetchHeaders: true,
    edgeFingerprint: {
      edgeVerified: true,
      ja4: 'cf_TLSv1.0_AES128-SHA_HTTP/1.1',
      tlsVersion: 'TLSv1.0',
      httpProto: 'HTTP/1.1',
      edgeClientIp: '203.0.113.42'
    }
  });
  assert.equal(validation.valid, true);
  assert.equal(validation.riskScore, 60);

  // Unverified spoofed fingerprint must not contribute risk signals
  const unverifiedValidation = validateBrowserSignals(buildClientSignals(nonce), {
    nonce,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0',
    hasSecFetchHeaders: false,
    edgeFingerprint: {
      edgeVerified: false,
      ja4: 'cf_TLSv1.0_AES128-SHA_HTTP/1.1',
      tlsVersion: 'TLSv1.0',
      httpProto: 'HTTP/1.1',
      edgeClientIp: '203.0.113.42',
      asOrg: 'Amazon.com, Inc.'
    }
  });
  assert.equal(unverifiedValidation.riskScore, 0);
  assert.equal(unverifiedValidation.riskSignals.length, 0);
});

test('Gateway integration handles valid, invalid/spoofed, and missing x-edge-auth headers', async () => {
  const db = createDatabase(':memory:');
  const checkVpn = Object.assign(async () => false, {
    inspect: async ip => ({ ip, isVpn: false, vpn: false, blocked: false })
  });
  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret: 'test-session-secret-0123456789abcdef',
    powDifficulty: 2
  });
  const app = createApp({
    db,
    verificationService,
    checkVpn,
    trustProxy: 'loopback',
    adminSecret: 'admin-secret-xyz',
    edgeFingerprintSecret: EDGE_SECRET
  });

  const server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = server.address().port;
    const baseUrl = `http://127.0.0.1:${port}`;
    const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36';

    const keyRes = await fetch(`${baseUrl}/api/v1/admin/keys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Secret': 'admin-secret-xyz'
      },
      body: JSON.stringify({
        siteName: 'Edge FP Site',
        settings: { maskIpInLogs: false, storeDetailedSignals: true, reviewPolicy: 'review' }
      })
    });
    assert.equal(keyRes.status, 201);
    const keyData = await keyRes.json();
    const apiKeyRecord = await db.findApiKeyBySiteKey(keyData.siteKey);

    async function runVerify(extraHeaders = {}, userId = 'edge_user', signalChar = '1') {
      const sRes = await fetch(`${baseUrl}/api/v1/sessions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${keyData.apiKey}`
        },
        body: JSON.stringify({ userId })
      });
      const session = await sRes.json();
      const ctx = await (await fetch(`${baseUrl}/api/gateway/context?session=${encodeURIComponent(session.sessionId)}`, {
        headers: { 'User-Agent': ua, ...extraHeaders }
      })).json();
      const powSolution = solvePowSync(ctx.powChallenge, ctx.powDifficulty);
      const res = await fetch(`${baseUrl}/api/gateway/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': ua,
          ...extraHeaders
        },
        body: JSON.stringify({
          ...buildClientSignals(ctx.nonce, {
            fp: 'hw_' + signalChar.repeat(20),
            gpu_hash: 'gpu_' + signalChar.repeat(16),
            cpu_hash: 'cpu_' + signalChar.repeat(16),
            canvas_hash: signalChar.repeat(64),
            env_hash: signalChar.repeat(64),
            media_hash: signalChar.repeat(64),
            gl: `16384_${signalChar.charCodeAt(0)}_4096_1024`
          }),
          csrf_nonce: ctx.nonce,
          pow_solution: powSolution,
          device_token: ctx.deviceToken
        })
      });
      return res.json();
    }

    // 1. Valid x-edge-auth with modern TLSv1.3 + HTTP/2 + sec-fetch-* + new edge metadata
    const validOutcome = await runVerify({
      'sec-fetch-site': 'same-origin',
      'sec-fetch-mode': 'cors',
      'sec-fetch-dest': 'empty',
      'x-edge-auth': EDGE_SECRET,
      'x-edge-ja4': 'cf_TLSv1.3_AEAD-AES128-GCM-SHA256_HTTP/2',
      'x-edge-tls-version': 'TLSv1.3',
      'x-edge-http-proto': 'HTTP/2',
      'x-edge-client-ip': '203.0.113.55',
      'x-edge-asn': '7713',
      'x-edge-as-org': 'PT Telekomunikasi Indonesia',
      'x-edge-country': 'id',
      'x-edge-tcp-rtt': '18',
      'x-edge-ja4h': 'po20nn12enus_a1b2c3d4e5f6_000000000000_000000000000'
    }, 'user_valid_edge', '1');
    assert.equal(validOutcome.success, true);
    assert.equal(validOutcome.result.status, 'passed');
    assert.equal(validOutcome.result.riskScore, 0);
    assert.deepEqual(validOutcome.result.edgeFingerprint, {
      edgeVerified: true,
      ja4: 'cf_TLSv1.3_AEAD-AES128-GCM-SHA256_HTTP/2',
      tlsVersion: 'TLSv1.3',
      httpProto: 'HTTP/2',
      asn: 'AS7713',
      asOrg: 'PT Telekomunikasi Indonesia',
      countryCode: 'ID',
      tcpRtt: 18,
      ja4h: 'po20nn12enus_a1b2c3d4e5f6_000000000000_000000000000'
    });
    assert.ok(validOutcome.result.riskSignals.some(s => s.code === 'edge_ja4_verified'));

    const logsAfterValid = await db.listVerifications(apiKeyRecord.id, { limit: 10 });
    const latestValid = logsAfterValid[0];
    assert.equal(latestValid.ip_address, '203.0.113.55');
    assert.equal(latestValid.asn, 'AS7713');
    assert.equal(latestValid.country_code, 'ID');
    const storedBrowser = JSON.parse(latestValid.browser_signals_json);
    assert.equal(storedBrowser.edge.ja4, 'cf_TLSv1.3_AEAD-AES128-GCM-SHA256_HTTP/2');
    assert.equal(storedBrowser.edge.asOrg, 'PT Telekomunikasi Indonesia');
    assert.equal(storedBrowser.edge.tcpRtt, 18);
    assert.equal(storedBrowser.edge.ja4h, 'po20nn12enus_a1b2c3d4e5f6_000000000000_000000000000');
    const storedRisk = JSON.parse(latestValid.risk_signals_json);
    assert.ok(storedRisk.some(s => s.code === 'edge_ja4_verified'));

    // 2. Valid x-edge-auth with legacy TLSv1.1 + HTTP/1.1 -> penalized (25 + 15 + 20 proto_mismatch = 60 => review)
    const legacyOutcome = await runVerify({
      'sec-fetch-site': 'same-origin',
      'sec-fetch-mode': 'cors',
      'sec-fetch-dest': 'empty',
      'x-edge-auth': EDGE_SECRET,
      'x-edge-ja4': 'cf_TLSv1.1_AES128-SHA_HTTP/1.1',
      'x-edge-tls-version': 'TLSv1.1',
      'x-edge-http-proto': 'HTTP/1.1',
      'x-edge-client-ip': '192.0.2.56'
    }, 'user_legacy_edge', '2');
    assert.equal(legacyOutcome.success, true);
    assert.equal(legacyOutcome.result.riskScore, 60);
    assert.equal(legacyOutcome.result.status, 'review');
    assert.ok(legacyOutcome.result.reasons.includes('edge_legacy_tls'));
    assert.ok(legacyOutcome.result.reasons.includes('edge_http1_anomaly'));
    assert.ok(legacyOutcome.result.reasons.includes('edge_proto_mismatch'));

    // 2b. Modern browser UA over TLSv1.2 + missing sec-fetch-* + datacenter asOrg -> flagged without standalone block
    const protoAndFetchOutcome = await runVerify({
      'x-edge-auth': EDGE_SECRET,
      'x-edge-ja4': 'cf_TLSv1.2_ECDHE-RSA-AES128-GCM-SHA256_HTTP/2',
      'x-edge-tls-version': 'TLSv1.2',
      'x-edge-http-proto': 'HTTP/2',
      'x-edge-client-ip': '198.51.100.44',
      'x-edge-asn': 'AS24940',
      'x-edge-as-org': 'Hetzner Online GmbH',
      'x-edge-country': 'DE',
      'x-edge-tcp-rtt': '42',
      'x-edge-ja4h': 'po20nn08enus_112233445566_000000000000_000000000000'
    }, 'user_proto_fetch_dc', '5');
    assert.equal(protoAndFetchOutcome.success, true);
    assert.equal(protoAndFetchOutcome.result.riskScore, 59);
    assert.equal(protoAndFetchOutcome.result.status, 'review');
    assert.ok(protoAndFetchOutcome.result.reasons.includes('edge_proto_mismatch'));
    assert.ok(protoAndFetchOutcome.result.reasons.includes('edge_ja4h_missing_fetch_metadata'));
    assert.ok(protoAndFetchOutcome.result.reasons.includes('edge_datacenter_as_org'));

    // 2c. Standalone datacenter asOrg on clean TLSv1.3 + HTTP/2 + sec-fetch-* -> soft score only (not blocked)
    const softDcOutcome = await runVerify({
      'sec-fetch-site': 'same-origin',
      'sec-fetch-mode': 'cors',
      'sec-fetch-dest': 'empty',
      'x-edge-auth': EDGE_SECRET,
      'x-edge-ja4': 'cf_TLSv1.3_AEAD-AES128-GCM-SHA256_HTTP/2',
      'x-edge-tls-version': 'TLSv1.3',
      'x-edge-http-proto': 'HTTP/2',
      'x-edge-client-ip': '198.51.100.45',
      'x-edge-asn': '14061',
      'x-edge-as-org': 'DigitalOcean, LLC',
      'x-edge-country': 'SG'
    }, 'user_soft_dc', '6');
    assert.equal(softDcOutcome.success, true);
    assert.equal(softDcOutcome.result.riskScore, 15);
    assert.equal(softDcOutcome.result.status, 'passed');
    assert.ok(softDcOutcome.result.reasons.includes('edge_datacenter_as_org'));

    // 3. Invalid/spoofed x-edge-auth -> spoofed headers ignored, edgeFingerprint null, IP/ASN/country not spoofed
    const spoofedOutcome = await runVerify({
      'x-forwarded-for': '10.20.30.1',
      'x-edge-auth': 'wrong-secret',
      'x-edge-ja4': 'cf_TLSv1.0_SPOOF_HTTP/1.1',
      'x-edge-tls-version': 'TLSv1.0',
      'x-edge-http-proto': 'HTTP/1.1',
      'x-edge-client-ip': '198.51.100.99',
      'x-edge-asn': 'AS16509',
      'x-edge-as-org': 'Amazon.com, Inc.',
      'x-edge-country': 'US',
      'x-edge-tcp-rtt': '10',
      'x-edge-ja4h': 'spoofed',
      'sec-fetch-dest': 'empty'
    }, 'user_spoofed_edge', '3');
    assert.equal(spoofedOutcome.success, true);
    assert.equal(spoofedOutcome.result.edgeFingerprint, null);
    assert.equal(spoofedOutcome.result.riskScore, 0);
    assert.equal(spoofedOutcome.result.status, 'passed');
    const logsAfterSpoof = await db.listVerifications(apiKeyRecord.id, { limit: 1 });
    assert.equal(logsAfterSpoof[0].ip_address, '10.20.30.1');
    assert.equal(logsAfterSpoof[0].asn, null);
    assert.equal(logsAfterSpoof[0].country_code, null);

    // 4. Missing x-edge-auth -> edgeFingerprint null, spoofed x-edge-* ignored
    const missingOutcome = await runVerify({
      'x-forwarded-for': '10.20.40.1',
      'x-edge-ja4': 'cf_TLSv1.0_NOAUTH_HTTP/1.1',
      'x-edge-tls-version': 'TLSv1.0',
      'x-edge-http-proto': 'HTTP/1.1',
      'x-edge-client-ip': '198.51.100.100',
      'x-edge-asn': 'AS24940',
      'x-edge-country': 'DE',
      'sec-fetch-dest': 'empty'
    }, 'user_missing_edge', '4');
    assert.equal(missingOutcome.success, true);
    assert.equal(missingOutcome.result.edgeFingerprint, null);
    assert.equal(missingOutcome.result.riskScore, 0);
    assert.equal(missingOutcome.result.status, 'passed');
    const logsAfterMissing = await db.listVerifications(apiKeyRecord.id, { limit: 1 });
    assert.equal(logsAfterMissing[0].ip_address, '10.20.40.1');
    assert.equal(logsAfterMissing[0].asn, null);
    assert.equal(logsAfterMissing[0].country_code, null);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await db.close();
  }
});

test('Cloudflare Worker asterlyth-edge-fp strips spoofed headers and forwards verified edge fingerprint headers', async () => {
  const workerMod = await import('../deploy/cloudflare-worker/asterlyth-edge-fp.js');
  const worker = workerMod.default;
  let capturedRequest = null;

  const incomingRequest = {
    url: 'https://edge.example.com/api/gateway/verify?session=s1',
    method: 'POST',
    body: '{"ok":true}',
    headers: new Headers({
      'cf-connecting-ip': '203.0.113.88',
      'accept-language': 'en-US,en;q=0.9',
      'sec-fetch-site': 'same-origin',
      'sec-fetch-mode': 'cors',
      'x-edge-auth': 'spoofed-secret',
      'x-edge-asn': 'AS99999',
      'x-edge-country': 'XX'
    }),
    cf: {
      tlsVersion: 'TLSv1.3',
      tlsCipher: 'AEAD-AES128-GCM-SHA256',
      httpProtocol: 'HTTP/2',
      asn: 16509,
      asOrganization: 'Amazon.com, Inc.',
      country: 'US',
      clientTcpRtt: 19
    }
  };

  await worker.fetch(incomingRequest, {
    EDGE_FINGERPRINT_SECRET: EDGE_SECRET,
    ORIGIN_URL: 'https://origin.example.com',
    FETCH: async (req) => {
      capturedRequest = req;
      return new Response('ok', { status: 200 });
    }
  });

  assert.ok(capturedRequest);
  assert.equal(capturedRequest.url, 'https://origin.example.com/api/gateway/verify?session=s1');
  assert.equal(capturedRequest.headers.get('x-edge-auth'), EDGE_SECRET);
  assert.equal(capturedRequest.headers.get('x-edge-client-ip'), '203.0.113.88');
  assert.equal(capturedRequest.headers.get('x-edge-tls-version'), 'TLSv1.3');
  assert.equal(capturedRequest.headers.get('x-edge-http-proto'), 'HTTP/2');
  assert.equal(capturedRequest.headers.get('x-edge-ja4'), 'cf_TLSv1.3_AEAD-AES128-GCM-SHA256_HTTP/2');
  assert.equal(capturedRequest.headers.get('x-edge-asn'), 'AS16509');
  assert.equal(capturedRequest.headers.get('x-edge-as-org'), 'Amazon.com, Inc.');
  assert.equal(capturedRequest.headers.get('x-edge-country'), 'US');
  assert.equal(capturedRequest.headers.get('x-edge-tcp-rtt'), '19');
  assert.match(capturedRequest.headers.get('x-edge-ja4h'), /^po20nn\d{2}enus_[a-f0-9]{12}_0{12}_0{12}$/);
});
