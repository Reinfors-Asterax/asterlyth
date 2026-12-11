const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createDatabase } = require('../src/database/db');
const { createVerificationService } = require('../src/services/verificationService');
const { createApp } = require('../src/server/app');
const { expectedIntegrityHash } = require('../src/services/browserSignalValidation');
const { AsterlythClient } = require('../sdk/node');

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
  const state = 'ok';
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

test('Developer Auth, SecaaS Dashboard, and Custom Scoring Weights', async () => {
  const db = createDatabase(':memory:');
  const checkVpn = async () => false;
  checkVpn.inspect = async ip => ({ ip, blocked: false });

  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret: 'test-dashboard-secret',
    powDifficulty: 2
  });

  const app = createApp({
    db,
    verificationService,
    checkVpn,
    sessionSecret: 'test-dashboard-secret',
    requireAuthPow: false
  });

  const server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    // 1. Dashboard HTML is served
    const dashHtml = await fetch(`${baseUrl}/dashboard`);
    assert.equal(dashHtml.status, 200);

    // 2. Register developer
    const regRes = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Alice Dev', email: 'alice@example.com', password: 'password123' })
    });
    assert.equal(regRes.status, 201);
    const { developer: aliceDev } = await regRes.json();
    await db.markDeveloperEmailVerified(aliceDev.id);
    const cookie = regRes.headers.get('set-cookie').split(';')[0];

    // 3. Duplicate registration fails
    const dupRes = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Alice', email: 'alice@example.com', password: 'password123' })
    });
    assert.equal(dupRes.status, 409);

    // 4. Create project
    const projRes = await fetch(`${baseUrl}/api/dashboard/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ siteName: 'Acme SaaS', webhookUrl: 'https://acme.test/hook' })
    });
    assert.equal(projRes.status, 201);
    const { project } = await projRes.json();
    assert.ok(project.apiKey.startsWith('asterlyth_live_'));

    // 5. Update custom scoring weights (lower fingerprint & IP weights, raise blockThreshold to 90)
    const patchRes = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        settings: {
          blockVpn: true,
          requireDesktop: false,
          powEnabled: true,
          powDifficulty: 2,
          reviewThreshold: 80,
          blockThreshold: 90,
          weights: {
            deviceFingerprint: 10,
            recentIp: 5,
            gpuHash: 0,
            cpuHash: 0,
            webglAndCpu: 0,
            environmentHash: 0,
            mediaCapabilitiesHash: 0,
            gpuAndCpu: 0
          }
        }
      })
    });
    assert.equal(patchRes.status, 200);

    // 6. Verify user_1 and user_2 with same hardware: custom weights keep score at 15 (< 80), so user_2 passes!
    const sdk = new AsterlythClient({ apiKey: project.apiKey, baseUrl });
    const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0';

    for (const userId of ['u_1', 'u_2']) {
      const s = await sdk.createSession({ userId });
      const ctx = await (await fetch(`${baseUrl}/api/gateway/context?session=${encodeURIComponent(s.sessionId)}`, {
        headers: { 'User-Agent': ua }
      })).json();
      const verify = await (await fetch(`${baseUrl}/api/gateway/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': ua, 'Sec-Fetch-Dest': 'empty' },
        body: JSON.stringify({
          ...buildSignals(ctx.nonce),
          csrf_nonce: ctx.nonce,
          pow_solution: solvePowSync(ctx.powChallenge, ctx.powDifficulty),
          device_token: ctx.deviceToken
        })
      })).json();
      assert.equal(verify.result.status, 'passed');
      if (userId === 'u_2') {
        assert.equal(verify.result.riskScore, 15);
      }
    }

    // 7. Rotate API key & test-session endpoint
    const rotRes = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/rotate-key`, {
      method: 'POST',
      headers: { Cookie: cookie }
    });
    assert.equal(rotRes.status, 200);
    const rotated = await rotRes.json();
    assert.notEqual(rotated.project.apiKey, project.apiKey);

    const testSesRes = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/test-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ userId: 'preview_user' })
    });
    assert.equal(testSesRes.status, 201);

    // 8. Whitelist device & verify user passes as whitelisted, then GDPR erase
    const wlRes = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/whitelist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ type: 'device', value: 'hw_' + 'a'.repeat(20), note: 'QA device' })
    });
    assert.equal(wlRes.status, 201);

    const sWl = await new AsterlythClient({ apiKey: rotated.project.apiKey, baseUrl }).createSession({ userId: 'u_whitelisted' });
    const ctxWl = await (await fetch(`${baseUrl}/api/gateway/context?session=${encodeURIComponent(sWl.sessionId)}`, {
      headers: { 'User-Agent': ua }
    })).json();
    const verifyWl = await (await fetch(`${baseUrl}/api/gateway/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': ua },
      body: JSON.stringify({
        ...buildSignals(ctxWl.nonce),
        csrf_nonce: ctxWl.nonce,
        pow_solution: solvePowSync(ctxWl.powChallenge, ctxWl.powDifficulty),
        device_token: ctxWl.deviceToken
      })
    })).json();
    assert.equal(verifyWl.result.status, 'passed');
    assert.equal(verifyWl.result.whitelisted, true);
    assert.equal(verifyWl.result.riskScore, 0);

    const eraseRes = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/verifications?userId=u_whitelisted`, {
      method: 'DELETE',
      headers: { Cookie: cookie }
    });
    assert.equal(eraseRes.status, 200);
    const eraseData = await eraseRes.json();
    assert.equal(eraseData.deletedCount, 1);
  } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
  }
});

test('Forgot & Reset Password flow invalidates old sessions and prevents token reuse', async () => {
  const db = createDatabase(':memory:');
  const checkVpn = async () => false;
  checkVpn.inspect = async ip => ({ ip, blocked: false });

  const sentEmails = [];
  const mailer = {
    async sendPasswordReset(payload) {
      sentEmails.push(payload);
      return { delivered: true, mode: 'test' };
    }
  };

  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret: 'test-reset-secret',
    powDifficulty: 2
  });

  const app = createApp({
    db,
    verificationService,
    checkVpn,
    sessionSecret: 'test-reset-secret',
    mailer,
    requireAuthPow: false
  });

  const server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    // Register developer
    const regRes = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bob Dev', email: 'bob@example.com', password: 'oldpassword' })
    });
    assert.equal(regRes.status, 201);
    const oldCookie = regRes.headers.get('set-cookie').split(';')[0];

    // Unknown email still returns generic 200 (anti-enumeration)
    const unknownRes = await fetch(`${baseUrl}/api/dashboard/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@example.com' })
    });
    assert.equal(unknownRes.status, 200);
    assert.equal(sentEmails.length, 0);

    // Known email triggers mailer with reset link
    const forgotRes = await fetch(`${baseUrl}/api/dashboard/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bob@example.com' })
    });
    assert.equal(forgotRes.status, 200);
    assert.equal(sentEmails.length, 1);
    const resetToken = new URL(sentEmails[0].resetUrl).searchParams.get('reset');
    assert.ok(resetToken);

    // Reset password using token
    const resetRes = await fetch(`${baseUrl}/api/dashboard/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: resetToken, password: 'newpassword123' })
    });
    assert.equal(resetRes.status, 200);
    const newCookie = resetRes.headers.get('set-cookie').split(';')[0];

    // Old session cookie is invalidated (token_version incremented)
    const oldMe = await fetch(`${baseUrl}/api/dashboard/auth/me`, { headers: { Cookie: oldCookie } });
    assert.equal(oldMe.status, 401);

    // New session cookie works
    const newMe = await fetch(`${baseUrl}/api/dashboard/auth/me`, { headers: { Cookie: newCookie } });
    assert.equal(newMe.status, 200);

    // Reusing the same reset token fails
    const reuseRes = await fetch(`${baseUrl}/api/dashboard/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: resetToken, password: 'anotherpassword' })
    });
    assert.equal(reuseRes.status, 400);

    // Login works with new password and fails with old password
    const badLogin = await fetch(`${baseUrl}/api/dashboard/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bob@example.com', password: 'oldpassword' })
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await fetch(`${baseUrl}/api/dashboard/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bob@example.com', password: 'newpassword123' })
    });
    assert.equal(goodLogin.status, 200);
  } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
  }
});

test('Dashboard analytics, profile/password update, allowedOrigins CORS, pagination, and project deletion', async () => {
  const db = createDatabase(':memory:');
  const checkVpn = async () => false;
  checkVpn.inspect = async ip => ({ ip, blocked: false });

  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret: 'test-v2-secret',
    powDifficulty: 2
  });

  const app = createApp({
    db,
    verificationService,
    checkVpn,
    sessionSecret: 'test-v2-secret',
    requireAuthPow: false
  });

  const server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    // Register
    const regRes = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Carol Dev', email: 'carol@example.com', password: 'password123' })
    });
    assert.equal(regRes.status, 201);
    const { developer: carolDev } = await regRes.json();
    await db.markDeveloperEmailVerified(carolDev.id);
    let cookie = regRes.headers.get('set-cookie').split(';')[0];

    // Update display name
    const profRes = await fetch(`${baseUrl}/api/dashboard/auth/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ name: 'Carol Studio' })
    });
    assert.equal(profRes.status, 200);
    const profData = await profRes.json();
    assert.equal(profData.developer.name, 'Carol Studio');

    // Change password while logged in
    const pwRes = await fetch(`${baseUrl}/api/dashboard/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ currentPassword: 'password123', newPassword: 'password456' })
    });
    assert.equal(pwRes.status, 200);
    cookie = pwRes.headers.get('set-cookie').split(';')[0];

    // Create project with allowedOrigins
    const projRes = await fetch(`${baseUrl}/api/dashboard/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ siteName: 'OriginApp' })
    });
    const { project } = await projRes.json();

    await fetch(`${baseUrl}/api/dashboard/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ settings: { allowedOrigins: ['https://allowed.example.com'] } })
    });

    // Blocked origin is rejected on /api/gateway/context?siteKey=...
    const blockedCtx = await fetch(`${baseUrl}/api/gateway/context?siteKey=${encodeURIComponent(project.siteKey)}`, {
      headers: { Origin: 'https://evil.example.com' }
    });
    assert.equal(blockedCtx.status, 403);

    // Allowed origin succeeds
    const allowedCtx = await fetch(`${baseUrl}/api/gateway/context?siteKey=${encodeURIComponent(project.siteKey)}`, {
      headers: { Origin: 'https://allowed.example.com' }
    });
    assert.equal(allowedCtx.status, 200);

    // Analytics endpoint returns 7 daily buckets
    const analyticsRes = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/analytics?days=7`, {
      headers: { Cookie: cookie }
    });
    assert.equal(analyticsRes.status, 200);
    const analyticsData = await analyticsRes.json();
    assert.equal(analyticsData.days, 7);
    assert.equal(analyticsData.series.length, 7);

    // Delete project
    const delRes = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookie }
    });
    assert.equal(delRes.status, 200);

    const listRes = await fetch(`${baseUrl}/api/dashboard/projects`, { headers: { Cookie: cookie } });
    const listData = await listRes.json();
    assert.equal(listData.projects.length, 0);
  } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
  }
});

test('Dashboard auth PoW blocks missing/replayed challenges and accepts valid solution', async () => {
  const db = createDatabase(':memory:');
  const checkVpn = async () => false;
  checkVpn.inspect = async ip => ({ ip, blocked: false });

  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret: 'test-pow-auth-secret',
    powDifficulty: 2
  });

  const app = createApp({
    db,
    verificationService,
    checkVpn,
    sessionSecret: 'test-pow-auth-secret',
    requireAuthPow: true,
    requireAuthVerification: false
  });

  const server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const ua = 'TestBrowser/1.0';

    // 1. Missing PoW is rejected with 403
    const blockedReg = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': ua },
      body: JSON.stringify({ name: 'Bot User', email: 'bot@example.com', password: 'password123' })
    });
    assert.equal(blockedReg.status, 403);

    // 2. Fetch challenge & solve PoW
    const chRes = await fetch(`${baseUrl}/api/dashboard/auth/challenge`, {
      headers: { 'User-Agent': ua }
    });
    assert.equal(chRes.status, 200);
    const ch = await chRes.json();
    assert.equal(ch.required, true);
    const solution = solvePowSync(ch.challenge, ch.difficulty);

    // 3. Valid PoW succeeds
    const okReg = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': ua },
      body: JSON.stringify({
        name: 'Real Dev',
        email: 'real@example.com',
        password: 'password123',
        powToken: ch.powToken,
        powSolution: solution
      })
    });
    assert.equal(okReg.status, 201);

    // 4. Replaying the same PoW token fails with 403
    const replayLogin = await fetch(`${baseUrl}/api/dashboard/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': ua },
      body: JSON.stringify({
        email: 'real@example.com',
        password: 'password123',
        powToken: ch.powToken,
        powSolution: solution
      })
    });
    assert.equal(replayLogin.status, 403);
  } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
  }
});
