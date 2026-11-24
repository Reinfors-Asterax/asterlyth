const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { loadConfig } = require('../src/config/runtimeConfig');
const { createDatabase } = require('../src/database/db');
const { createVerificationService } = require('../src/services/verificationService');
const { createApp } = require('../src/server/app');
const { expectedIntegrityHash, validateBrowserSignals } = require('../src/services/browserSignalValidation');

const STRONG_SECRET = 'a'.repeat(48);

function solvePowSync(challenge, difficulty = 2) {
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
    fp: 'hw_' + 'a'.repeat(20),
    gpu: 'nvidia rtx 3060',
    gpu_hash: 'gpu_' + 'b'.repeat(16),
    cpu_hash: 'cpu_' + 'c'.repeat(16),
    screen: '1920x1080',
    cpu: 8,
    plat: 'Win32',
    audio: '124.04347',
    gl: '16384_16384_4096_1024',
    webgl_renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)',
    webgl_extensions: 28,
    canvas_hash: 'd'.repeat(64),
    wasm_state: 'ok',
    font_profile: 'segoe_ui',
    timing_jitter: '0.0500',
    signal_version: '2',
    env_hash: 'e'.repeat(64),
    media_hash: 'f'.repeat(64),
    integrity_state: state,
    integrity_hash: expectedIntegrityHash(nonce, state),
    webrtc_ip: '',
    is_mobile: '0',
    ...overrides
  };
}

test('Production startup fails when SESSION_SECRET is missing, short, or placeholder', () => {
  const prevEnv = { NODE_ENV: process.env.NODE_ENV, SESSION_SECRET: process.env.SESSION_SECRET };
  try {
    process.env.NODE_ENV = 'production';

    delete process.env.SESSION_SECRET;
    assert.throws(() => loadConfig(), /SESSION_SECRET is required/);

    process.env.SESSION_SECRET = 'short-secret';
    assert.throws(() => loadConfig(), /at least 32 characters/);

    process.env.SESSION_SECRET = 'change-me-to-a-long-random-secret-value';
    assert.throws(() => loadConfig(), /strong random secret/);

    process.env.SESSION_SECRET = STRONG_SECRET;
    const cfg = loadConfig();
    assert.equal(cfg.sessionSecret, STRONG_SECRET);
  } finally {
    if (prevEnv.NODE_ENV === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv.NODE_ENV;
    if (prevEnv.SESSION_SECRET === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = prevEnv.SESSION_SECRET;
  }
});

test('VerificationService refuses production init without strong secret or atomic DB replay guard', () => {
  const db = createDatabase(':memory:');
  try {
    assert.throws(() => createVerificationService({
      db,
      checkVpn: async () => false,
      sessionSecret: 'too-short',
      isProduction: true
    }), /persistent sessionSecret/);

    assert.throws(() => createVerificationService({
      db: {},
      checkVpn: async () => false,
      sessionSecret: STRONG_SECRET,
      isProduction: true
    }), /atomic database-backed replay protection/);
  } finally {
    db.close();
  }
});

test('Legitimate privacy browsers & VMs are not auto-blocked by single weak signals', () => {
  const nonce = 'privacy-test-nonce';
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0';

  // Brave-style randomized canvas only
  const brave = validateBrowserSignals(buildSignals(nonce, { integrity_state: 'canvas_unstable' }), { nonce, userAgent: ua });
  assert.equal(brave.valid, true);
  assert.equal(brave.riskScore, 10);

  // VM / software GPU only
  const vm = validateBrowserSignals(buildSignals(nonce, { webgl_renderer: 'Google SwiftShader' }), { nonce, userAgent: ua });
  assert.equal(vm.valid, true);
  assert.equal(vm.riskScore, 5);

  // Restricted WASM only
  const noWasm = validateBrowserSignals(buildSignals(nonce, { wasm_state: 'unsupported' }), { nonce, userAgent: ua });
  assert.equal(noWasm.valid, true);
  assert.equal(noWasm.riskScore, 5);
});

test('Playwright/Puppeteer/Selenium multi-indicator automation compounds to high risk', () => {
  const nonce = 'bot-test-nonce';
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0';

  const bot = validateBrowserSignals(
    buildSignals(nonce, {
      integrity_state: 'tampered:webdriver,automation_runtime,function_to_string',
      webgl_renderer: 'Google SwiftShader'
    }),
    { nonce, userAgent: ua }
  );
  assert.equal(bot.valid, true);
  assert.ok(bot.riskScore >= 70, `Expected automation score >= 70, got ${bot.riskScore}`);
});

test('Domain separation, concurrent replay protection, invalid PoW, and review != passed', async () => {
  const db = createDatabase(':memory:');
  const checkVpn = async () => false;
  checkVpn.inspect = async ip => ({ ip, blocked: false });

  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret: STRONG_SECRET,
    powDifficulty: 2
  });

  const app = createApp({
    db,
    verificationService,
    checkVpn,
    sessionSecret: STRONG_SECRET,
    requireAuthPow: false
  });

  const server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0';
    const createdKey = await db.createApiKey({
      siteName: 'Hardening Test Site',
      settings: { blockVpn: false, powEnabled: true, powDifficulty: 2, reviewThreshold: 40, blockThreshold: 70 }
    });

    // 1. Domain separation: a valid challenge nonce cannot be redeemed as a vtk_ token
    const ctx1 = await (await fetch(`${baseUrl}/api/gateway/context?siteKey=${encodeURIComponent(createdKey.siteKey)}`, {
      headers: { 'User-Agent': ua }
    })).json();
    const confused = await verificationService.consumeVerificationToken(`vtk_${ctx1.nonce}`, createdKey.id);
    assert.equal(confused.valid, false);

    // 2. Invalid PoW (non-numeric) is rejected with 403
    const badPowRes = await fetch(`${baseUrl}/api/gateway/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': ua },
      body: JSON.stringify({
        ...buildSignals(ctx1.nonce),
        siteKey: createdKey.siteKey,
        csrf_nonce: ctx1.nonce,
        pow_solution: 'not-a-number',
        device_token: ctx1.deviceToken
      })
    });
    assert.equal(badPowRes.status, 403);

    // 3. Concurrent replay on a single challenge nonce: exactly one succeeds
    const ctx2 = await (await fetch(`${baseUrl}/api/gateway/context?siteKey=${encodeURIComponent(createdKey.siteKey)}`, {
      headers: { 'User-Agent': ua }
    })).json();
    const validBody = JSON.stringify({
      ...buildSignals(ctx2.nonce),
      siteKey: createdKey.siteKey,
      csrf_nonce: ctx2.nonce,
      pow_solution: solvePowSync(ctx2.powChallenge, ctx2.powDifficulty),
      device_token: ctx2.deviceToken
    });
    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/api/gateway/verify`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': ua }, body: validBody }),
      fetch(`${baseUrl}/api/gateway/verify`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': ua }, body: validBody })
    ]);
    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [200, 403]);

    // 4. Review outcome must NEVER return passed: true on /api/v1/siteverify
    const ctxReview = await (await fetch(`${baseUrl}/api/gateway/context?siteKey=${encodeURIComponent(createdKey.siteKey)}`, {
      headers: { 'User-Agent': ua }
    })).json();
    const reviewVerify = await (await fetch(`${baseUrl}/api/gateway/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': ua },
      body: JSON.stringify({
        ...buildSignals(ctxReview.nonce, {
          fp: 'hw_' + '9'.repeat(20),
          gpu_hash: 'gpu_' + '8'.repeat(16),
          cpu_hash: 'cpu_' + '7'.repeat(16),
          env_hash: '6'.repeat(64),
          media_hash: '5'.repeat(64),
          integrity_state: 'tampered:webdriver'
        }),
        siteKey: createdKey.siteKey,
        csrf_nonce: ctxReview.nonce,
        pow_solution: solvePowSync(ctxReview.powChallenge, ctxReview.powDifficulty),
        device_token: ctxReview.deviceToken
      })
    })).json();
    assert.equal(reviewVerify.result.status, 'review');
    assert.equal(reviewVerify.result.passed, false);

    // Redeem review token concurrently: only one succeeds, and passed MUST be false
    const redeemReq = () => fetch(`${baseUrl}/api/v1/siteverify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${createdKey.apiKey}` },
      body: JSON.stringify({ token: reviewVerify.verificationToken, userId: 'u_review' })
    });
    const [sv1, sv2] = await Promise.all([redeemReq(), redeemReq()]);
    const svStatuses = [sv1.status, sv2.status].sort();
    assert.deepEqual(svStatuses, [200, 400]);

    const okSv = sv1.status === 200 ? await sv1.json() : await sv2.json();
    assert.equal(okSv.valid, true);
    assert.equal(okSv.status, 'review');
    assert.equal(okSv.passed, false);

    // 5. CSP header present on HTML pages & cross-origin CSRF blocked on dashboard mutations
    const dashPage = await fetch(`${baseUrl}/dashboard`);
    const csp = dashPage.headers.get('content-security-policy') || '';
    assert.ok(csp.includes("worker-src 'self' blob:"));
    assert.ok(csp.includes("object-src 'none'"));

    const csrfRes = await fetch(`${baseUrl}/api/dashboard/auth/logout`, {
      method: 'POST',
      headers: { Origin: 'https://evil.example.com' }
    });
    assert.equal(csrfRes.status, 403);
  } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
  }
});
