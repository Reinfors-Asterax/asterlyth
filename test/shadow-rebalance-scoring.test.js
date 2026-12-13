const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createDatabase } = require('../src/database/db');
const { createVerificationService } = require('../src/services/verificationService');
const {
  DEFAULT_SCORING_WEIGHTS,
  CANDIDATE_REBALANCE_WEIGHTS,
  expectedIntegrityHash,
  evaluateSecFetchDest,
  validateBrowserSignals
} = require('../src/services/browserSignalValidation');
const { encryptTelemetryEnvelope, ENVELOPE_SALT } = require('../src/config/telemetryKeys');

function solvePowSync(challenge, difficulty = 1) {
  const prefix = '0'.repeat(difficulty);
  let counter = 0;
  while (true) {
    const hash = crypto.createHash('sha256').update(`${challenge}:${counter}`).digest('hex');
    if (hash.startsWith(prefix)) return String(counter);
    counter += 1;
  }
}

function buildSignals(nonce, overrides = {}) {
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

test('DEFAULT_SCORING_WEIGHTS uses promoted rebalance weights and deduplicates sec_fetch_dest_missing', () => {
  assert.equal(DEFAULT_SCORING_WEIGHTS.secFetchDestAnomaly, 10);
  assert.equal(DEFAULT_SCORING_WEIGHTS.syntheticInteraction, 35);
  assert.equal(DEFAULT_SCORING_WEIGHTS.softProxy, 25);
  assert.equal(DEFAULT_SCORING_WEIGHTS.edgeProtoMismatch, 30);
  assert.equal(DEFAULT_SCORING_WEIGHTS.edgeJa4hMissingFetchMetadata, 25);
  assert.equal(DEFAULT_SCORING_WEIGHTS.edgeJa4hAnomaly, 15);
  assert.equal(DEFAULT_SCORING_WEIGHTS.edgeDatacenterAsOrg, 25);
  assert.equal(DEFAULT_SCORING_WEIGHTS.edgeHttp1Anomaly, 20);

  assert.equal(CANDIDATE_REBALANCE_WEIGHTS.secFetchDestAnomaly, 10);
  assert.equal(CANDIDATE_REBALANCE_WEIGHTS.edgeProtoMismatch, 30);

  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0 Safari/537.36';
  assert.equal(evaluateSecFetchDest('', ua).points, 10);

  const linearBehavior = { pointerMoves: 10, directionChanges: 0, scrollCount: 0, touchCount: 0, keyCount: 0, timeToVerifyMs: 1200 };
  const nonce = 'linear-behavior-nonce';
  const defaultRes = validateBrowserSignals(buildSignals(nonce, { behavior: linearBehavior }), { nonce, userAgent: ua });
  assert.equal(defaultRes.riskScore, 30);
});

test('SHADOW_REBALANCE_SCORING=true logs [ASTERLYTH SHADOW_SCORE] on score/decision delta without altering live result', async () => {
  const prevShadow = process.env.SHADOW_REBALANCE_SCORING;
  const db = createDatabase(':memory:');
  const checkVpn = async () => false;
  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret: 'shadow-rebalance-test-secret-123456',
    powDifficulty: 1,
    isProduction: false
  });

  try {
    const dev = await db.createDeveloper({ email: `shadow-${Date.now()}@example.com`, password: 'Password123!' });
    const apiKey = await db.createApiKey({ developerId: dev.id, siteName: 'Shadow Test', allowedOrigins: ['*'] });
    const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36';
    const edgeFingerprint = {
      edgeVerified: true,
      ja4: 'cf_TLSv1.3_AEAD-AES128-GCM-SHA256_HTTP/2',
      tlsVersion: 'TLSv1.3',
      httpProto: 'HTTP/2',
      asOrg: 'Amazon.com, Inc.',
      asn: 'AS16509',
      countryCode: 'US',
      ja4h: 'po20nn12enus_a1b2c3d4e5f6_000000000000_000000000000'
    };

    // Baseline: flag off -> no shadow log
    delete process.env.SHADOW_REBALANCE_SCORING;
    const s1 = await db.createSession({ apiKeyId: apiKey.id, userId: 'shadow-u1' });
    const ctx1 = await verificationService.createChallengeContext({
      sessionId: s1.sessionId,
      userAgent: ua,
      ipAddress: '203.0.113.10',
      edgeFingerprint
    });
    const env1 = encryptTelemetryEnvelope({
      ...buildSignals(ctx1.nonce),
      csrf_nonce: ctx1.nonce,
      pow_solution: solvePowSync(ctx1.powChallenge, ctx1.powDifficulty),
      device_token: ctx1.deviceToken
    }, ctx1.nonce, ENVELOPE_SALT);

    const logsOff = [];
    const origWarn = console.warn;
    console.warn = (...args) => logsOff.push(args.join(' '));
    let resOff;
    try {
      resOff = await verificationService.processVerification({
        params: env1,
        userAgent: ua,
        ipAddress: '203.0.113.10',
        edgeFingerprint,
        hasSecFetchHeaders: false,
        secFetchDest: ''
      });
    } finally {
      console.warn = origWarn;
    }
    // Live score: edgeJa4hMissingFetchMetadata(25) + edgeDatacenterAsOrg(25) = 50 -> review (sec_fetch_dest_missing deduplicated)
    assert.equal(resOff.result.riskScore, 50);
    assert.equal(resOff.result.status, 'review');
    assert.ok(!logsOff.some(l => l.includes('[ASTERLYTH SHADOW_SCORE]')));

    // Flag on with divergent candidate override: live result stays 50 / review, candidate score is 25 + 45 = 70 -> blocked
    process.env.SHADOW_REBALANCE_SCORING = 'true';
    const prevDcWeight = CANDIDATE_REBALANCE_WEIGHTS.edgeDatacenterAsOrg;
    CANDIDATE_REBALANCE_WEIGHTS.edgeDatacenterAsOrg = 45;
    const s2 = await db.createSession({ apiKeyId: apiKey.id, userId: 'shadow-u2' });
    const ctx2 = await verificationService.createChallengeContext({
      sessionId: s2.sessionId,
      userAgent: ua,
      ipAddress: '198.51.100.11',
      edgeFingerprint
    });
    const env2 = encryptTelemetryEnvelope({
      ...buildSignals(ctx2.nonce, {
        fp: 'hw_' + '9'.repeat(20),
        gpu_hash: 'gpu_' + '8'.repeat(16),
        cpu_hash: 'cpu_' + '7'.repeat(16),
        env_hash: '6'.repeat(64),
        media_hash: '5'.repeat(64),
        canvas_hash: '4'.repeat(64),
        gl: '8192_8192_2048_512',
        cpu: 8
      }),
      csrf_nonce: ctx2.nonce,
      pow_solution: solvePowSync(ctx2.powChallenge, ctx2.powDifficulty),
      device_token: ctx2.deviceToken
    }, ctx2.nonce, ENVELOPE_SALT);

    const logsOn = [];
    console.warn = (...args) => logsOn.push(args.join(' '));
    let resOn;
    try {
      resOn = await verificationService.processVerification({
        params: env2,
        userAgent: ua,
        ipAddress: '198.51.100.11',
        edgeFingerprint,
        hasSecFetchHeaders: false,
        secFetchDest: ''
      });
    } finally {
      console.warn = origWarn;
      CANDIDATE_REBALANCE_WEIGHTS.edgeDatacenterAsOrg = prevDcWeight;
    }

    assert.equal(resOn.result.riskScore, 50);
    assert.equal(resOn.result.status, 'review');
    const shadowLine = logsOn.find(l => l.startsWith('[ASTERLYTH SHADOW_SCORE]'));
    assert.ok(shadowLine, 'Expected [ASTERLYTH SHADOW_SCORE] log line');
    const parsed = JSON.parse(shadowLine.replace('[ASTERLYTH SHADOW_SCORE] ', ''));
    assert.equal(parsed.siteId, apiKey.id);
    assert.equal(parsed.liveScore, 50);
    assert.equal(parsed.candidateScore, 70);
    assert.equal(parsed.liveStatus, 'review');
    assert.equal(parsed.candidateStatus, 'blocked');
    assert.equal(parsed.edgeVerified, true);
    assert.ok(parsed.codes.includes('edge_ja4h_missing_fetch_metadata'));
    assert.ok(parsed.codes.includes('edge_datacenter_as_org'));
    assert.ok(!parsed.codes.includes('sec_fetch_dest_missing'));
  } finally {
    if (prevShadow === undefined) delete process.env.SHADOW_REBALANCE_SCORING;
    else process.env.SHADOW_REBALANCE_SCORING = prevShadow;
    db.close();
  }
});

test('render_tuple_replay_burst flags identical (canvas_hash, render_hash) across 3 distinct /24 subnets', async () => {
  const db = createDatabase(':memory:');
  const checkVpn = { inspect: async () => ({ blocked: false, isVpn: false, isSoftProxy: false, asn: 'AS7922', countryCode: 'US' }) };
  const verificationService = createVerificationService({
    db, checkVpn, sessionSecret: 'render-tuple-test-secret-123456', powDifficulty: 1, isProduction: false
  });
  const dev = await db.createDeveloper({ email: `tuple-${Date.now()}@example.com`, password: 'Password123!' });
  const apiKey = await db.createApiKey({ developerId: dev.id, siteName: 'Tuple Test' });
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36';
  const sharedCanvas = 'a'.repeat(64);
  const sharedRender = 'b'.repeat(64);

  try {
    const ips = ['198.51.10.1', '198.51.11.1', '198.51.12.1'];
    const results = [];
    for (let i = 0; i < ips.length; i += 1) {
      const ctx = await verificationService.createChallengeContext({ apiKeyRecord: apiKey, userAgent: ua, ipAddress: ips[i] });
      const env = encryptTelemetryEnvelope({
        ...buildSignals(ctx.nonce, {
          fp: 'hw_' + String(i + 1).repeat(20),
          gpu_hash: 'gpu_' + String(i + 1).repeat(16),
          cpu_hash: 'cpu_' + String(i + 1).repeat(16),
          env_hash: String(i + 1).repeat(64),
          media_hash: String(i + 1).repeat(64),
          gl: `${4096 + i * 100}_8192_2048_512`,
          cpu: 4 + i * 2,
          canvas_hash: sharedCanvas,
          render_hash: sharedRender
        }),
        csrf_nonce: ctx.nonce,
        pow_solution: solvePowSync(ctx.powChallenge, ctx.powDifficulty),
        device_token: ctx.deviceToken
      }, ctx.nonce, ENVELOPE_SALT);
      const res = await verificationService.processVerification({
        params: env, userAgent: ua, ipAddress: ips[i], hasSecFetchHeaders: true, secFetchDest: 'empty'
      });
      results.push(res.result);
    }

    assert.ok(!results[0].reasons.includes('render_tuple_replay_burst'));
    assert.ok(!results[1].reasons.includes('render_tuple_replay_burst'));
    assert.ok(results[2].reasons.includes('render_tuple_replay_burst'));
    assert.ok(results[2].riskSignals.some(s => s.code === 'render_tuple_replay_burst' && s.points === 25));
  } finally {
    db.close();
  }
});

test('scripts/build-sdk.js rejects --seed in production mode', () => {
  const { spawnSync } = require('node:child_process');
  const path = require('node:path');
  const keyPair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const privPem = keyPair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  const res = spawnSync(process.execPath, [
    path.join(__dirname, '..', 'scripts', 'build-sdk.js'),
    '--production',
    '--seed=deterministic-prod-seed'
  ], {
    cwd: path.resolve(__dirname, '..'),
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: 'production', ENVELOPE_PRIVATE_KEY: privPem }
  });
  assert.notEqual(res.status, 0);
  assert.match(res.stderr, /disallowed in production/i);
});

test('Fresh retry after a review result does not self-collide or escalate to blocked', async () => {
  const db = createDatabase(':memory:');
  const checkVpn = { inspect: async () => ({ blocked: false, isVpn: false, isSoftProxy: false, asn: 'AS7922', countryCode: 'US' }) };
  const verificationService = createVerificationService({
    db, checkVpn, sessionSecret: 'review-retry-test-secret-123456', powDifficulty: 1, isProduction: false
  });
  const dev = await db.createDeveloper({ email: `retry-${Date.now()}@example.com`, password: 'Password123!' });
  const apiKey = await db.createApiKey({ developerId: dev.id, siteName: 'Retry Test' });
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36';
  const ip = '198.51.100.55';

  try {
    // 1st click: anonymous attempt triggers review (e.g., os_font_mismatch 15 + platform_ua_mismatch 20? Use datacenter 25 + missing fetch 25 = 50 -> review)
    const ctx1 = await verificationService.createChallengeContext({ apiKeyRecord: apiKey, userAgent: ua, ipAddress: ip });
    const env1 = encryptTelemetryEnvelope({
      ...buildSignals(ctx1.nonce),
      csrf_nonce: ctx1.nonce,
      pow_solution: solvePowSync(ctx1.powChallenge, ctx1.powDifficulty),
      device_token: ctx1.deviceToken
    }, ctx1.nonce, ENVELOPE_SALT);
    const r1 = await verificationService.processVerification({
      params: env1, userAgent: ua, ipAddress: ip, hasSecFetchHeaders: false, secFetchDest: '',
      edgeFingerprint: { edgeVerified: true, tlsVersion: 'TLSv1.3', httpProto: 'HTTP/2', asOrg: 'DigitalOcean, LLC', ja4h: 'po20nn12enus_0_0_0' }
    });
    assert.equal(r1.result.status, 'review');

    // 2nd click: fresh anonymous attempt (new serverDeviceId/anon userId) with clean signals should pass, not self-collide into blocked
    const ctx2 = await verificationService.createChallengeContext({ apiKeyRecord: apiKey, userAgent: ua, ipAddress: ip });
    const env2 = encryptTelemetryEnvelope({
      ...buildSignals(ctx2.nonce),
      csrf_nonce: ctx2.nonce,
      pow_solution: solvePowSync(ctx2.powChallenge, ctx2.powDifficulty),
      device_token: ctx2.deviceToken
    }, ctx2.nonce, ENVELOPE_SALT);
    const r2 = await verificationService.processVerification({
      params: env2, userAgent: ua, ipAddress: ip, hasSecFetchHeaders: true, secFetchDest: 'empty',
      edgeFingerprint: { edgeVerified: true, tlsVersion: 'TLSv1.3', httpProto: 'HTTP/2', asOrg: 'Comcast Cable', ja4h: 'po20nn12enus_0_0_0' }
    });
    assert.equal(r2.result.status, 'passed');
    assert.equal(r2.result.riskScore, 0);
  } finally {
    db.close();
  }
});

test('SDK openModal forwards resolved locale (en/id) to /verify popup URL', () => {
  const vm = require('node:vm');
  const fs = require('node:fs');
  const path = require('node:path');
  const opened = [];
  let addedListeners = 0;
  let removedListeners = 0;
  const sandbox = {
    window: {
      location: { origin: 'https://app.example.com', search: '?lang=id' },
      screen: { width: 1440, height: 900 },
      localStorage: { getItem: () => null },
      open: (url) => { opened.push(url); return { closed: false }; },
      addEventListener: (type) => { if (type === 'message') addedListeners += 1; },
      removeEventListener: (type) => { if (type === 'message') removedListeners += 1; }
    },
    document: { documentElement: { lang: 'en' }, readyState: 'complete', querySelectorAll: () => [], addEventListener: () => {} },
    navigator: { language: 'en-US', languages: ['en-US'] },
    URL,
    URLSearchParams,
    Intl,
    TextEncoder,
    Uint8Array,
    Array,
    Math,
    Date,
    Promise,
    setInterval,
    clearInterval,
    crypto: crypto.webcrypto,
    btoa: str => Buffer.from(str, 'binary').toString('base64')
  };
  sandbox.globalThis = sandbox;
  const sdkSource = fs.readFileSync(path.join(__dirname, '..', 'public', 'sdk', 'asterlyth.js'), 'utf8');
  vm.runInNewContext(sdkSource, sandbox);
  sandbox.window.AsterlythVerify.openModal({ baseUrl: 'https://verify.example.com', sessionId: 'ses_123' });
  sandbox.window.AsterlythVerify.openModal({ baseUrl: 'https://verify.example.com', sessionId: 'ses_456', lang: 'id-ID' });
  assert.equal(opened.length, 2);
  assert.match(opened[0], /&lang=id$/);
  assert.match(opened[1], /&lang=id$/);
  assert.equal(addedListeners, 2);
  assert.equal(removedListeners, 1);
});

test('ASTERLYTH TELEMETRY masks IP by default and omits IP under zeroRetention/anonymizeIp', async () => {
  const { DECOY_ENVELOPE_SALT, DECOY_POW_SALT } = require('../src/config/telemetryKeys');
  const db = createDatabase(':memory:');
  const checkVpn = { inspect: async () => ({ blocked: false, isVpn: false, isSoftProxy: false, asn: 'AS7922', countryCode: 'US' }) };
  const verificationService = createVerificationService({
    db, checkVpn, sessionSecret: 'telemetry-privacy-secret-123456', powDifficulty: 1, isProduction: false
  });
  const dev = await db.createDeveloper({ email: `priv-${Date.now()}@example.com`, password: 'Password123!' });
  const stdKey = await db.createApiKey({ developerId: dev.id, siteName: 'Std Site' });
  const anonKey = await db.createApiKey({ developerId: dev.id, siteName: 'Anon Site', settings: { anonymizeIp: true } });
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36';

  const origWarn = console.warn;
  try {
    const logsStd = [];
    const ctx1 = await verificationService.createChallengeContext({ apiKeyRecord: stdKey, userAgent: ua, ipAddress: '198.51.100.42' });
    const env1 = encryptTelemetryEnvelope({
      ...buildSignals(ctx1.nonce, { signal_version: '2d' }),
      csrf_nonce: ctx1.nonce,
      pow_solution: (() => {
        let c = 0;
        while (true) {
          if (crypto.createHash('sha256').update(`${ctx1.powChallenge}:${DECOY_POW_SALT}${c}`).digest('hex').startsWith('0')) return String(c);
          c += 1;
        }
      })(),
      device_token: ctx1.deviceToken
    }, ctx1.nonce, DECOY_ENVELOPE_SALT);
    console.warn = (...args) => logsStd.push(args.join(' '));
    await verificationService.processVerification({ params: env1, userAgent: ua, ipAddress: '198.51.100.42', hasSecFetchHeaders: true, secFetchDest: 'empty' });
    console.warn = origWarn;
    const line1 = logsStd.find(l => l.includes('[ASTERLYTH TELEMETRY]'));
    assert.ok(line1);
    assert.ok(!line1.includes('198.51.100.42'));
    assert.ok(line1.includes('198.51.100.0'));

    const logsAnon = [];
    const ctx2 = await verificationService.createChallengeContext({ apiKeyRecord: anonKey, userAgent: ua, ipAddress: '198.51.100.43' });
    const env2 = encryptTelemetryEnvelope({
      ...buildSignals(ctx2.nonce, { signal_version: '2d' }),
      csrf_nonce: ctx2.nonce,
      pow_solution: (() => {
        let c = 0;
        while (true) {
          if (crypto.createHash('sha256').update(`${ctx2.powChallenge}:${DECOY_POW_SALT}${c}`).digest('hex').startsWith('0')) return String(c);
          c += 1;
        }
      })(),
      device_token: ctx2.deviceToken
    }, ctx2.nonce, DECOY_ENVELOPE_SALT);
    console.warn = (...args) => logsAnon.push(args.join(' '));
    await verificationService.processVerification({ params: env2, userAgent: ua, ipAddress: '198.51.100.43', hasSecFetchHeaders: true, secFetchDest: 'empty' });
    console.warn = origWarn;
    const line2 = logsAnon.find(l => l.includes('[ASTERLYTH TELEMETRY]'));
    assert.ok(line2);
    assert.ok(!line2.includes('198.51.100'));
    assert.ok(line2.includes('"ip":null'));
  } finally {
    console.warn = origWarn;
    db.close();
  }
});

test('Gateway /challenge sanitizes unexpected non-500 error messages', async () => {
  const { createApp } = require('../src/server/app');
  const db = createDatabase(':memory:');
  const verificationService = {
    createVmChallenge: async () => {
      const err = new Error('Internal SQLite table foo constraint leaked');
      err.statusCode = 400;
      err.code = 'INTERNAL_DETAIL';
      throw err;
    }
  };
  const app = createApp({ db, verificationService, checkVpn: async () => false, adminSecret: 'sec' });
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/gateway/challenge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csrf_nonce: 'abc' })
    });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.error, 'Unable to create verification challenge.');
    assert.ok(!body.error.includes('SQLite'));
  } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
  }
});

test('Concurrent GET /api/dashboard/auth/challenge on cold start creates only one self-verify project', async () => {
  const { createApp } = require('../src/server/app');
  const db = createDatabase(':memory:');
  let createCalls = 0;
  const origCreateApiKey = db.createApiKey.bind(db);
  db.createApiKey = async (...args) => {
    createCalls += 1;
    return origCreateApiKey(...args);
  };
  const verificationService = createVerificationService({
    db, checkVpn: async () => false, sessionSecret: 'concurrent-auth-secret-123456', powDifficulty: 1, isProduction: false
  });
  const app = createApp({ db, verificationService, checkVpn: async () => false, adminSecret: 'sec' });
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const [r1, r2, r3] = await Promise.all([
      fetch(`${baseUrl}/api/dashboard/auth/challenge`),
      fetch(`${baseUrl}/api/dashboard/auth/challenge`),
      fetch(`${baseUrl}/api/dashboard/auth/challenge`)
    ]);
    const [j1, j2, j3] = await Promise.all([r1.json(), r2.json(), r3.json()]);
    assert.ok(j1.siteKey && j1.siteKey === j2.siteKey && j2.siteKey === j3.siteKey);
    assert.equal(createCalls, 1);
  } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
  }
});

test('Concurrent acceptProjectInvite allows exactly one winner', async () => {
  const db = createDatabase(':memory:');
  try {
    const owner = await db.createDeveloper({ email: `own-${Date.now()}@example.com`, password: 'Password123!' });
    const m1 = await db.createDeveloper({ email: `m1-${Date.now()}@example.com`, password: 'Password123!' });
    const m2 = await db.createDeveloper({ email: `m2-${Date.now()}@example.com`, password: 'Password123!' });
    const project = await db.createApiKey({ developerId: owner.id, siteName: 'Invite Race' });
    const invite = await db.createProjectInvite({
      projectId: project.id,
      email: `inv-${Date.now()}@example.com`,
      role: 'developer',
      createdBy: owner.id
    });
    const [a, b] = await Promise.all([
      db.acceptProjectInvite(invite.token, m1.id),
      db.acceptProjectInvite(invite.token, m2.id)
    ]);
    assert.equal([a, b].filter(Boolean).length, 1);
  } finally {
    db.close();
  }
});

test('In-flight findApiKeyById does not repopulate cache with stale data after concurrent updateApiKeyProject', async () => {
  const { createApiKeysRepo } = require('../src/database/repositories/apiKeysRepo');
  let siteName = 'Initial Name';
  let releaseFirstRead;
  const firstReadGate = new Promise(resolve => { releaseFirstRead = resolve; });
  let intercepted = false;
  const mockDb = {
    dialect: 'sqlite',
    execute: async (sql, params) => {
      if (String(sql).includes('UPDATE api_keys')) {
        siteName = params[0];
        return { affectedRows: 1 };
      }
      return { affectedRows: 1 };
    },
    queryAll: async () => [],
    queryOne: async (sql) => {
      if (String(sql).includes('SELECT developer_id FROM api_keys WHERE id = ?')) {
        return { developer_id: 'dev_1' };
      }
      if (String(sql).includes('SELECT * FROM api_keys WHERE id = ?')) {
        const snapshot = {
          id: 'proj_1',
          developer_id: 'dev_1',
          site_name: siteName,
          site_key: 'asterlyth_pk_123',
          key_hint: '****',
          settings_json: '{}',
          policy_mode: 'enforce',
          scopes_json: '["*"]',
          status: 'active',
          created_at: new Date().toISOString()
        };
        if (!intercepted) {
          intercepted = true;
          await firstReadGate;
        }
        return snapshot;
      }
      return null;
    }
  };
  const repo = createApiKeysRepo(mockDb);

  const readA = repo.findApiKeyById('proj_1');
  await new Promise(r => setTimeout(r, 10));
  await repo.updateApiKeyProject('proj_1', 'dev_1', { siteName: 'Updated Name' });
  releaseFirstRead();

  await readA;
  const readB = await repo.findApiKeyById('proj_1');
  assert.equal(readB.siteName, 'Updated Name');
});
