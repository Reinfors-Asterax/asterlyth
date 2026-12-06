const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createDatabase } = require('../src/database/db');
const { createVerificationService } = require('../src/services/verificationService');
const { createApp } = require('../src/server/app');
const { expectedIntegrityHash } = require('../src/services/browserSignalValidation');

function solvePowSync(challenge, difficulty) {
  const prefix = '0'.repeat(difficulty);
  for (let i = 0; i < 200000; i++) {
    const h = crypto.createHash('sha256').update(`${challenge}:${i}`).digest('hex');
    if (h.startsWith(prefix)) return String(i);
  }
  throw new Error('Could not solve PoW');
}

async function issueAstgatToken(baseUrl, siteKey, { forceBot = false, seed = '1' } = {}) {
  const ua = forceBot
    ? 'HeadlessChrome/120.0.0.0'
    : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0';
  const ctxRes = await fetch(`${baseUrl}/api/gateway/context?siteKey=${encodeURIComponent(siteKey)}`, {
    headers: { 'User-Agent': ua }
  });
  assert.equal(ctxRes.status, 200);
  const ctx = await ctxRes.json();
  const powSolution = ctx.powChallenge ? solvePowSync(ctx.powChallenge, ctx.powDifficulty || 2) : '';
  const state = forceBot ? 'webdriver,automation_runtime,headless_runtime,function_to_string,webgl_get_parameter' : 'ok';
  const s = String(seed).slice(0, 1);

  const baseSignals = {
    fp: 'hw_' + s.repeat(20),
    gpu: 'nvidia geforce rtx 3060',
    gpu_hash: 'gpu_' + s.repeat(16),
    cpu_hash: 'cpu_' + s.repeat(16),
    screen: '1920x1080',
    cpu: 12,
    plat: 'Win32',
    audio: `124.0434${s}`,
    gl: '16384_16384_4096_1024',
    webgl_renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)',
    webgl_extensions: 30,
    canvas_hash: s.repeat(64),
    wasm_state: 'ok',
    font_profile: 'segoe_ui,calibri',
    timing_jitter: '0.0500',
    signal_version: '2',
    env_hash: s.repeat(64),
    media_hash: s.repeat(64),
    integrity_state: state,
    integrity_hash: expectedIntegrityHash(ctx.nonce, state),
    webrtc_ip: '',
    is_mobile: '0'
  };

  const payload = forceBot
    ? {
        ...baseSignals,
        siteKey,
        csrf_nonce: ctx.nonce,
        pow_solution: powSolution,
        device_token: ctx.deviceToken,
        webdriver: true,
        webgl_renderer: 'Google SwiftShader',
        plat: 'Linux x86_64',
        timing_jitter: '0.0000',
        behavior: { mouseMoves: 0, keyPresses: 0, timeToSubmitMs: 50 }
      }
    : {
        ...baseSignals,
        siteKey,
        csrf_nonce: ctx.nonce,
        pow_solution: powSolution,
        device_token: ctx.deviceToken,
        action: 'register',
        behavior: { mouseMoves: 18, keyPresses: 12, timeToSubmitMs: 2400 }
      };

  const verifyRes = await fetch(`${baseUrl}/api/gateway/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': ua
    },
    body: JSON.stringify(payload)
  });
  return verifyRes.json();
}

test('Quota-safe email verification: widget guard, disposable email check, resend cooldowns, and project gate', async () => {
  const db = createDatabase(':memory:');
  await db.ready;
  let mockVpn = false;
  const checkVpn = async () => ({ isVpn: mockVpn, riskBoost: mockVpn ? 60 : 0, reason: mockVpn ? 'vpn_detected' : null, provider: 'none' });
  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret: 'test-verify-quota-secret-0123456789abcdef',
    powDifficulty: 2
  });

  const sentVerificationEmails = [];
  const sentResetEmails = [];
  const mailer = {
    async sendEmailVerification(payload) {
      sentVerificationEmails.push(payload);
      return { delivered: true, mode: 'test' };
    },
    async sendPasswordReset(payload) {
      sentResetEmails.push(payload);
      return { delivered: true, mode: 'test' };
    }
  };

  const app = createApp({
    db,
    verificationService,
    checkVpn,
    sessionSecret: 'test-verify-quota-secret-0123456789abcdef',
    mailer,
    requireAuthPow: false,
    requireAuthVerification: true
  });

  const server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const challengeRes = await fetch(`${baseUrl}/api/dashboard/auth/challenge`);
    assert.equal(challengeRes.status, 200);
    const challenge = await challengeRes.json();
    assert.ok(challenge.siteKey, 'Expected internal self-verify siteKey');
    assert.equal(challenge.verificationRequired, true);

    // 1. Missing ASTGAT verification token blocks register & forgot-password before Resend
    const missingReg = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'No Widget', email: 'nowidget@example.com', password: 'password123' })
    });
    assert.equal(missingReg.status, 403);
    assert.equal((await missingReg.json()).code, 'VERIFICATION_REQUIRED');

    const missingForgot = await fetch(`${baseUrl}/api/dashboard/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nowidget@example.com' })
    });
    assert.equal(missingForgot.status, 403);
    assert.equal((await missingForgot.json()).code, 'VERIFICATION_REQUIRED');
    assert.equal(sentVerificationEmails.length, 0);
    assert.equal(sentResetEmails.length, 0);

    // 2. Disposable email domain is rejected even with valid widget token
    const validToken1 = await issueAstgatToken(baseUrl, challenge.siteKey);
    assert.ok(validToken1.verificationToken);
    assert.notEqual(validToken1.status, 'blocked');

    const disposableRes = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Temp User',
        email: 'temp@mailinator.com',
        password: 'password123',
        verificationToken: validToken1.verificationToken
      })
    });
    assert.equal(disposableRes.status, 400);
    assert.equal((await disposableRes.json()).code, 'DISPOSABLE_EMAIL');
    assert.equal(sentVerificationEmails.length, 0);

    // 4. Valid signup sends verification email and leaves emailVerified=false
    const validToken2 = await issueAstgatToken(baseUrl, challenge.siteKey, { seed: '2' });
    const regRes = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Verified Dev',
        email: 'verified.dev@example.com',
        password: 'password123',
        verificationToken: validToken2.verificationToken
      })
    });
    assert.equal(regRes.status, 201);
    const regJson = await regRes.json();
    assert.equal(regJson.developer.emailVerified, false);
    assert.equal(regJson.verificationSent, true);
    assert.equal(sentVerificationEmails.length, 1);
    const cookie = regRes.headers.get('set-cookie').split(';')[0];

    // 5. Project creation is gated behind emailVerified === true
    const gatedProj = await fetch(`${baseUrl}/api/dashboard/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ siteName: 'Blocked Until Verified' })
    });
    assert.equal(gatedProj.status, 403);
    assert.equal((await gatedProj.json()).code, 'EMAIL_NOT_VERIFIED');

    // 6. Immediate resend hits 60s cooldown (429)
    const cooldownRes = await fetch(`${baseUrl}/api/auth/resend-verification`, {
      method: 'POST',
      headers: { Cookie: cookie }
    });
    assert.equal(cooldownRes.status, 429);
    assert.equal((await cooldownRes.json()).code, 'VERIFICATION_RATE_LIMITED');
    assert.equal(sentVerificationEmails.length, 1);

    // Simulate 60s cooldown elapsed twice to test max 3 per 24h cap (leaves 24h buckets intact)
    await db.pruneRateLimitBuckets(Date.now() + 120_000);
    const resend2 = await fetch(`${baseUrl}/api/auth/resend-verification`, {
      method: 'POST',
      headers: { Cookie: cookie }
    });
    assert.equal(resend2.status, 200);
    assert.equal(sentVerificationEmails.length, 2);

    await db.pruneRateLimitBuckets(Date.now() + 120_000);
    const resend3 = await fetch(`${baseUrl}/api/auth/resend-verification`, {
      method: 'POST',
      headers: { Cookie: cookie }
    });
    assert.equal(resend3.status, 200);
    assert.equal(sentVerificationEmails.length, 3);

    // 4th email within 24h is blocked even after 60s cooldown clears
    await db.pruneRateLimitBuckets(Date.now() + 120_000);
    const resend4 = await fetch(`${baseUrl}/api/auth/resend-verification`, {
      method: 'POST',
      headers: { Cookie: cookie }
    });
    assert.equal(resend4.status, 429);
    assert.equal(sentVerificationEmails.length, 3);

    // 7. Verify email with latest token unlocks project creation
    const latestVerifyUrl = sentVerificationEmails[sentVerificationEmails.length - 1].verifyUrl;
    const verifyToken = new URL(latestVerifyUrl).searchParams.get('verify');
    assert.ok(verifyToken);

    const badVerify = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'invalid-token' })
    });
    assert.equal(badVerify.status, 400);

    const okVerify = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: verifyToken })
    });
    assert.equal(okVerify.status, 200);
    const verifiedJson = await okVerify.json();
    assert.equal(verifiedJson.developer.emailVerified, true);

    const okProj = await fetch(`${baseUrl}/api/dashboard/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ siteName: 'Verified App' })
    });
    assert.equal(okProj.status, 201);

    // 8. Forgot password with valid widget token succeeds and sends reset email
    const validToken3 = await issueAstgatToken(baseUrl, challenge.siteKey, { seed: '3' });
    const okForgot = await fetch(`${baseUrl}/api/dashboard/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'verified.dev@example.com',
        verificationToken: validToken3.verificationToken
      })
    });
    assert.equal(okForgot.status, 200);
    assert.equal(sentResetEmails.length, 1);

    // 9. Blocked widget token is rejected before Resend
    mockVpn = true;
    const blockedVerify = await issueAstgatToken(baseUrl, challenge.siteKey, { forceBot: true, seed: '9' });
    mockVpn = false;
    assert.equal(blockedVerify.result?.status || blockedVerify.status, 'blocked');
    if (blockedVerify.verificationToken) {
      const blockedReg = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Bot User',
          email: 'botuser@example.com',
          password: 'password123',
          verificationToken: blockedVerify.verificationToken
        })
      });
      assert.equal(blockedReg.status, 403);
      assert.equal((await blockedReg.json()).code, 'VERIFICATION_BLOCKED');
    }
    assert.equal(sentVerificationEmails.length, 3);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await db.close();
  }
});
