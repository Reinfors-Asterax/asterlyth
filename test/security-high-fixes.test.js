const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createDatabase } = require('../src/database/db');
const { createVerificationService } = require('../src/services/verificationService');
const { createApp } = require('../src/server/app');
const { expectedIntegrityHash } = require('../src/services/browserSignalValidation');

function solvePowSync(challenge, difficulty = 2) {
  const prefix = '0'.repeat(difficulty);
  let counter = 0;
  while (true) {
    const hash = crypto.createHash('sha256').update(`${challenge}:${counter}`).digest('hex');
    if (hash.startsWith(prefix)) return String(counter);
    counter += 1;
  }
}

function buildSignals(nonce) {
  const state = 'ok';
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
    state,
    plugins: 5,
    tz: 'America/New_York',
    lang: 'en-US',
    touch: 0,
    mem: 8,
    cookie: 1,
    dnt: 'unspecified',
    fonts: 'Arial|Consolas|Segoe UI',
    font_count: 3,
    w: 0,
    hl: 0,
    cd: 0,
    wd: 0,
    rt: 0,
    st: 1200,
    integrity_state: state,
    integrity_hash: expectedIntegrityHash(nonce, state)
  };
}

async function setupEnv() {
  const db = await createDatabase({ filename: ':memory:' });
  await db.pruneRateLimitBuckets(Date.now() + 3600_000);
  const dev = await db.createDeveloper({
    email: `sec-${crypto.randomUUID()}@example.com`,
    passwordHash: 'hash',
    name: 'Sec Tester'
  });
  const createdKey = await db.createApiKey({
    developerId: dev.id,
    siteName: 'Sec Site',
    settings: { allowedOrigins: ['app.example.com'] }
  });
  const apiKeyRecord = await db.findApiKeyById(createdKey.id);
  const verificationService = createVerificationService({
    db,
    checkVpn: async () => ({ isVpn: false, riskBoost: 0, reason: null, provider: 'none' }),
    sessionSecret: 'test-secret-0123456789abcdef0123456789abcdef',
    powDifficulty: 2,
    nodeEnv: 'test'
  });
  const app = createApp({
    db,
    verificationService,
    jwtSecret: 'test-jwt-secret-0123456789abcdef',
    nodeEnv: 'test',
    requireAuthVerification: false,
    rateLimitMax: 1000
  });
  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  return { db, apiKeyRecord, verificationService, server, baseUrl };
}

test('High #1: Cross-user vtk_ token binding is rejected while anon_ unbound token allows binding', async () => {
  const { db, apiKeyRecord, verificationService, server, baseUrl } = await setupEnv();
  try {
    // 1. Session-bound token (bound to user-A) cannot be consumed by user-B
    const session = await db.createSession({
      apiKeyId: apiKeyRecord.id,
      userId: 'user-A',
      metadata: {},
      policy: {}
    });
    const ctxRes = await fetch(`${baseUrl}/api/gateway/context?session=${session.sessionId}`);
    const ctx = await ctxRes.json();
    const powAnswer = solvePowSync(ctx.powChallenge, ctx.powDifficulty);

    const verifyRes = await fetch(`${baseUrl}/api/gateway/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://app.example.com' },
      body: JSON.stringify({
        csrf_nonce: ctx.nonce,
        pow_challenge: ctx.powChallenge,
        pow_solution: powAnswer,
        ...buildSignals(ctx.nonce)
      })
    });
    const verifyData = await verifyRes.json();
    assert.equal(verifyRes.status, 200, JSON.stringify(verifyData));
    assert.ok(verifyData.verificationToken.startsWith('vtk_'));

    const crossUser = await verificationService.consumeVerificationToken(
      verifyData.verificationToken,
      apiKeyRecord.id,
      { userId: 'user-B' }
    );
    assert.equal(crossUser.valid, false);
    assert.match(crossUser.error, /does not belong to this user/i);

    // Same user-A can still consume it
    const sameUser = await verificationService.consumeVerificationToken(
      verifyData.verificationToken,
      apiKeyRecord.id,
      { userId: 'user-A' }
    );
    assert.equal(sameUser.valid, true);

    // 2. Unbound anon_ token (sessionId === null) CAN be retroactively bound
    const anonCtxRes = await fetch(`${baseUrl}/api/gateway/context?siteKey=${apiKeyRecord.siteKey}`, {
      headers: { Origin: 'https://app.example.com' }
    });
    const anonCtx = await anonCtxRes.json();
    const anonPow = solvePowSync(anonCtx.powChallenge, anonCtx.powDifficulty);
    const anonVerifyRes = await fetch(`${baseUrl}/api/gateway/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://app.example.com' },
      body: JSON.stringify({
        csrf_nonce: anonCtx.nonce,
        pow_challenge: anonCtx.powChallenge,
        pow_solution: anonPow,
        ...buildSignals(anonCtx.nonce)
      })
    });
    const anonVerify = await anonVerifyRes.json();
    assert.equal(anonVerifyRes.status, 200);

    const bound = await verificationService.consumeVerificationToken(
      anonVerify.verificationToken,
      apiKeyRecord.id,
      { userId: 'retro-user-1' }
    );
    assert.equal(bound.valid, true);
    assert.equal(bound.userId, verificationService.pseudonymizeUserId(apiKeyRecord.id, 'retro-user-1'));
  } finally {
    server.close();
    await db.close();
  }
});

test('High #2: Unbound nonce cannot switch sites via siteKey and POST /verify enforces allowedOrigins', async () => {
  const { db, apiKeyRecord, server, baseUrl } = await setupEnv();
  try {
    // 1. Unbound nonce (no session, no siteKey) cannot switch to apiKeyRecord via params.siteKey
    const unboundCtxRes = await fetch(`${baseUrl}/api/gateway/context`);
    const unboundCtx = await unboundCtxRes.json();
    const powAnswer = solvePowSync(unboundCtx.powChallenge, unboundCtx.powDifficulty);

    const switchRes = await fetch(`${baseUrl}/api/gateway/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        csrf_nonce: unboundCtx.nonce,
        pow_challenge: unboundCtx.powChallenge,
        pow_solution: powAnswer,
        siteKey: apiKeyRecord.siteKey,
        ...buildSignals(unboundCtx.nonce)
      })
    });
    const switchData = await switchRes.json();
    assert.equal(switchRes.status, 200);
    assert.equal(switchData.verificationToken, null);

    // 2. POST /api/gateway/verify rejects disallowed Origin
    const siteCtxRes = await fetch(`${baseUrl}/api/gateway/context?siteKey=${apiKeyRecord.siteKey}`, {
      headers: { Origin: 'https://app.example.com' }
    });
    const siteCtx = await siteCtxRes.json();
    const sitePow = solvePowSync(siteCtx.powChallenge, siteCtx.powDifficulty);

    const badOriginRes = await fetch(`${baseUrl}/api/gateway/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example.net' },
      body: JSON.stringify({
        csrf_nonce: siteCtx.nonce,
        pow_challenge: siteCtx.powChallenge,
        pow_solution: sitePow,
        ...buildSignals(siteCtx.nonce)
      })
    });
    const badOriginData = await badOriginRes.json();
    assert.equal(badOriginRes.status, 403);
    assert.equal(badOriginData.code, 'ORIGIN_NOT_ALLOWED');
  } finally {
    server.close();
    await db.close();
  }
});

test('High #3: Concurrent session completion returns 409 on second attempt and updateSessionResult is atomic', async () => {
  const { db, apiKeyRecord, verificationService, server, baseUrl } = await setupEnv();
  try {
    const session = await db.createSession({
      apiKeyId: apiKeyRecord.id,
      userId: 'concurrent-user',
      metadata: {},
      policy: {}
    });

    // Direct repo atomicity check
    const first = await db.updateSessionResult(session.sessionId, 'passed', { status: 'passed' });
    const second = await db.updateSessionResult(session.sessionId, 'passed', { status: 'passed' });
    assert.equal(first, true);
    assert.equal(second, false);

    // Process verification against already-completed session returns 409
    const ctx1 = verificationService.createChallengeContext({
      sessionId: session.sessionId,
      userAgent: 'Mozilla/5.0',
      apiKeyRecord,
      session: { ...session, status: 'pending' }
    });
    const pow1 = solvePowSync(ctx1.powChallenge, ctx1.powDifficulty);
    const outcome = await verificationService.processVerification({
      params: {
        csrf_nonce: ctx1.nonce,
        pow_challenge: ctx1.powChallenge,
        pow_solution: pow1,
        ...buildSignals(ctx1.nonce)
      },
      userAgent: 'Mozilla/5.0',
      ipAddress: '127.0.0.1'
    });
    assert.equal(outcome.httpStatus, 409);
    assert.equal(outcome.code, 'SESSION_ALREADY_COMPLETED');
    assert.equal(outcome.verificationToken, undefined);
  } finally {
    server.close();
    await db.close();
  }
});

test('High #4: assertPublicWebhookDestination enforces HTTPS in production and pinnedFetch is exported', async () => {
  const { assertPublicWebhookDestination, pinnedFetch } = require('../src/services/urlSafety');
  const prevEnv = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'production';
    const httpRes = await assertPublicWebhookDestination('http://example.com/webhook');
    assert.equal(httpRes.ok, false);
    assert.match(httpRes.error, /https/i);
  } finally {
    process.env.NODE_ENV = prevEnv;
  }

  assert.equal(typeof pinnedFetch, 'function');
});

test('High #5 + Medium #6: Admin revocation lock blocks developer reactivation and secrets are redacted on read', async () => {
  const { db, server, baseUrl } = await setupEnv();
  try {
    // Register & login developer via dashboardRoutes
    const email = `dev-${crypto.randomUUID()}@example.com`;
    const chRes = await fetch(`${baseUrl}/api/dashboard/auth/challenge`);
    const ch = await chRes.json();
    const pow = solvePowSync(ch.challenge, ch.difficulty);

    const regRes = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password: 'Password123!',
        name: 'Sec Dev',
        powToken: ch.powToken,
        powSolution: pow
      })
    });
    const regText = await regRes.text();
    assert.equal(regRes.status, 201, regText);
    const regData = JSON.parse(regText);
    await db.markDeveloperEmailVerified(regData.developer.id);
    const cookie = regRes.headers.get('set-cookie').split(';')[0];

    // Create project: raw apiKey and webhookSecret returned on creation
    const createRes = await fetch(`${baseUrl}/api/dashboard/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ siteName: 'Redacted App' })
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.ok(created.project.apiKey.startsWith('asterlyth_live_'));
    assert.ok(!created.project.apiKey.includes('••••'));
    assert.ok(created.project.webhookSecret.startsWith('whsec_'));

    // GET /projects: secrets are redacted
    const listRes = await fetch(`${baseUrl}/api/dashboard/projects`, {
      headers: { Cookie: cookie }
    });
    const listData = await listRes.json();
    const listed = listData.projects.find(p => p.id === created.project.id);
    assert.ok(listed.apiKey.includes('••••'));
    assert.equal(listed.webhookSecret, null);
    assert.equal(listed.hasWebhookSecret, true);

    // Rotate key: returns raw new apiKey, keeps webhookSecret null
    const rotRes = await fetch(`${baseUrl}/api/dashboard/projects/${created.project.id}/rotate-key`, {
      method: 'POST',
      headers: { Cookie: cookie }
    });
    assert.equal(rotRes.status, 200);
    const rotData = await rotRes.json();
    assert.ok(!rotData.project.apiKey.includes('••••'));
    assert.notEqual(rotData.project.apiKey, created.project.apiKey);
    assert.equal(rotData.project.webhookSecret, null);

    // Admin revokes key -> developer cannot re-activate
    const revoked = await db.adminSetApiKeyStatus(created.project.id, 'revoked');
    assert.equal(revoked.status, 'revoked');
    assert.equal(revoked.revokedBy, 'admin');

    const reactivateRes = await fetch(`${baseUrl}/api/dashboard/projects/${created.project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ status: 'active' })
    });
    assert.equal(reactivateRes.status, 403);
    const reactivateData = await reactivateRes.json();
    assert.equal(reactivateData.code, 'ADMIN_REVOKED');

    // Admin restores key -> clears revokedBy
    const restored = await db.adminSetApiKeyStatus(created.project.id, 'active');
    assert.equal(restored.status, 'active');
    assert.equal(restored.revokedBy, null);
  } finally {
    server.close();
    await db.close();
  }
});

test('Medium #7: Spoofed X-Forwarded-Host and X-Forwarded-Proto headers are ignored when trust proxy is disabled', async () => {
  const { db, server, baseUrl } = await setupEnv();
  try {
    const res = await fetch(`${baseUrl}/health`, {
      headers: {
        'X-Forwarded-Proto': 'https',
        'X-Forwarded-Host': 'evil.attacker.com'
      }
    });
    assert.equal(res.status, 200);
    // HSTS must NOT be set from spoofed X-Forwarded-Proto when trust proxy is disabled
    assert.equal(res.headers.get('strict-transport-security'), null);
  } finally {
    server.close();
    await db.close();
  }
});

test('Medium #8: Retention cleanup prunes demo logs, consumed_tokens, rate_limit_buckets, and password_reset_tokens', async () => {
  const { db, server, baseUrl } = await setupEnv();
  try {
    const oldIso = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString();
    const pastMs = Date.now() - 60_000;

    // 1. Seed expired demo verification log
    await db.recordVerification({
      siteId: 'demo',
      userId: 'anon_old',
      ipAddress: '127.0.0.1',
      deviceFingerprint: 'fp_old_demo',
      riskScore: 10,
      status: 'passed',
      verifiedAt: oldIso
    });
    // 2. Seed expired consumed_token
    await db.claimOneTimeToken('expired-jti', pastMs);
    // 3. Seed expired rate_limit_bucket
    await db.consumeRateLimit('expired-bucket', pastMs - 60_000, 1000);
    // 4. Seed expired password_reset_token (used_at set by consuming, or expired)
    const dev = await db.createDeveloper({
      email: `prune-${crypto.randomUUID()}@example.com`,
      passwordHash: 'hash',
      name: 'Prune Dev'
    });
    const reset = await db.createPasswordResetToken(dev.id, -60_000);
    assert.ok(reset);

    const retention = await db.purgeAllExpiredVerifications();
    assert.equal(typeof retention.verifications, 'number');
    assert.ok((await db.pruneRateLimitBuckets()) >= 1);
    assert.ok((await db.pruneConsumedTokens()) >= 1);
    assert.ok((await db.prunePasswordResetTokens()) >= 1);
  } finally {
    server.close();
    await db.close();
  }
});
