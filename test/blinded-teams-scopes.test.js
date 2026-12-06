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
    integrity_state: state,
    integrity_hash: expectedIntegrityHash(nonce, state)
  };
}

async function setupEnv() {
  const db = createDatabase(':memory:');
  await db.ready;
  const checkVpn = async () => false;
  checkVpn.inspect = async ip => ({ ip, blocked: false, isVpn: false });
  const verificationService = createVerificationService({
    db,
    checkVpn,
    secretKey: 'test-secret-key-at-least-32-chars-long',
    powDifficulty: 2,
    isProduction: false
  });
  const app = createApp({
    db,
    verificationService,
    checkVpn,
    sessionSecret: 'test-session-secret-at-least-32-chars-long',
    requireAuthPow: false,
    requireAuthVerification: false,
    isProduction: false
  });
  const server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  const { port } = server.address();
  return { db, verificationService, server, baseUrl: `http://127.0.0.1:${port}` };
}

async function registerAndLogin(db, baseUrl, name) {
  const email = `${name}-${crypto.randomUUID()}@example.com`;
  const chRes = await fetch(`${baseUrl}/api/dashboard/auth/challenge`);
  const ch = await chRes.json();
  const pow = solvePowSync(ch.challenge, ch.difficulty);

  const regRes = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password: 'Password123!',
      name,
      powToken: ch.powToken,
      powSolution: pow
    })
  });
  assert.equal(regRes.status, 201);
  const regData = await regRes.json();
  await db.markDeveloperEmailVerified(regData.developer.id);
  const cookie = regRes.headers.get('set-cookie').split(';')[0];
  return { developer: regData.developer, email, cookie };
}

test('Phase 2: Pre-blinded Zero-PII userId flow (verify, siteverify, erasure)', async () => {
  const { db, verificationService, server, baseUrl } = await setupEnv();
  try {
    const owner = await registerAndLogin(db, baseUrl, 'blind-owner');
    const createRes = await fetch(`${baseUrl}/api/dashboard/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: owner.cookie },
      body: JSON.stringify({ siteName: 'Blind App' })
    });
    assert.equal(createRes.status, 201);
    const { project } = await createRes.json();

    const rawUserId = 'user_raw_42';
    const expectedBlinded = `bld_${crypto.createHash('sha256').update(`${project.siteKey}:${rawUserId}`).digest('hex')}`;
    assert.equal(verificationService.blindUserIdServer(project.siteKey, rawUserId), expectedBlinded);
    assert.equal(verificationService.pseudonymizeUserId(project.id, expectedBlinded), expectedBlinded);

    const ctxRes = await fetch(`${baseUrl}/api/gateway/context?siteKey=${encodeURIComponent(project.siteKey)}`);
    assert.equal(ctxRes.status, 200);
    const ctx = await ctxRes.json();
    const pow = solvePowSync(ctx.powChallenge, ctx.powDifficulty);

    const verifyRes = await fetch(`${baseUrl}/api/gateway/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...buildSignals(ctx.nonce),
        siteKey: project.siteKey,
        userId: expectedBlinded,
        blinded: true,
        csrf_nonce: ctx.nonce,
        pow_solution: pow,
        device_token: ctx.deviceToken
      })
    });
    assert.equal(verifyRes.status, 200);
    const verifyData = await verifyRes.json();
    assert.equal(verifyData.result.userId, expectedBlinded);
    assert.equal(verifyData.result.blinded, true);

    // Backend siteverify with raw userId matches the pre-blinded token
    const svRes = await fetch(`${baseUrl}/api/v1/siteverify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${project.apiKey}` },
      body: JSON.stringify({ token: verifyData.verificationToken, userId: rawUserId })
    });
    assert.equal(svRes.status, 200);
    const svData = await svRes.json();
    assert.equal(svData.valid, true);
    assert.equal(svData.blinded, true);
    assert.equal(svData.userId, expectedBlinded);

    // Erasure using raw userId deletes the pre-blinded record
    const delRes = await fetch(`${baseUrl}/api/v1/users/${encodeURIComponent(rawUserId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${project.apiKey}` }
    });
    assert.equal(delRes.status, 200);
    const delData = await delRes.json();
    assert.equal(delData.deleted, 1);
  } finally {
    server.close();
  }
});

test('Phase 3: Scoped API keys enforce live_verify, read_only_analytics, and erasure_only', async () => {
  const { db, server, baseUrl } = await setupEnv();
  try {
    const owner = await registerAndLogin(db, baseUrl, 'scope-owner');
    const createRes = await fetch(`${baseUrl}/api/dashboard/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: owner.cookie },
      body: JSON.stringify({ siteName: 'Scoped App' })
    });
    const { project } = await createRes.json();
    assert.deepEqual(project.scopes, ['*']);

    // Restrict to read_only_analytics
    const patchRes = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: owner.cookie },
      body: JSON.stringify({ scopes: ['read_only_analytics'] })
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.deepEqual(patched.project.scopes, ['read_only_analytics']);

    const meRes = await fetch(`${baseUrl}/api/v1/me`, {
      headers: { Authorization: `Bearer ${project.apiKey}` }
    });
    assert.equal(meRes.status, 200);

    const listRes = await fetch(`${baseUrl}/api/v1/verifications`, {
      headers: { Authorization: `Bearer ${project.apiKey}` }
    });
    assert.equal(listRes.status, 200);

    const sessRes = await fetch(`${baseUrl}/api/v1/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${project.apiKey}` },
      body: JSON.stringify({ userId: 'u1' })
    });
    assert.equal(sessRes.status, 403);
    assert.equal((await sessRes.json()).code, 'INSUFFICIENT_SCOPE');

    const delRes = await fetch(`${baseUrl}/api/v1/users/u1`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${project.apiKey}` }
    });
    assert.equal(delRes.status, 403);

    // Switch to erasure_only
    await fetch(`${baseUrl}/api/dashboard/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: owner.cookie },
      body: JSON.stringify({ scopes: ['erasure_only'] })
    });

    const delOk = await fetch(`${baseUrl}/api/v1/users/u1`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${project.apiKey}` }
    });
    assert.equal(delOk.status, 200);

    const listBlocked = await fetch(`${baseUrl}/api/v1/verifications`, {
      headers: { Authorization: `Bearer ${project.apiKey}` }
    });
    assert.equal(listBlocked.status, 403);
  } finally {
    server.close();
  }
});

test('Phase 3: Multi-project team members and role permissions (owner, developer, viewer)', async () => {
  const { db, server, baseUrl } = await setupEnv();
  try {
    const owner = await registerAndLogin(db, baseUrl, 'team-owner');
    const devUser = await registerAndLogin(db, baseUrl, 'team-dev');
    const viewerUser = await registerAndLogin(db, baseUrl, 'team-viewer');

    const createRes = await fetch(`${baseUrl}/api/dashboard/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: owner.cookie },
      body: JSON.stringify({ siteName: 'Team Project' })
    });
    const { project } = await createRes.json();

    // Invite developer and viewer
    const addDev = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: owner.cookie },
      body: JSON.stringify({ email: devUser.email, role: 'developer' })
    });
    assert.equal(addDev.status, 201);
    const { member: devMember } = await addDev.json();

    const addViewer = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: owner.cookie },
      body: JSON.stringify({ email: viewerUser.email, role: 'viewer' })
    });
    assert.equal(addViewer.status, 201);

    // Viewer can read analytics & members, cannot patch or rotate
    const viewerAnalytics = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/analytics`, {
      headers: { Cookie: viewerUser.cookie }
    });
    assert.equal(viewerAnalytics.status, 200);

    const viewerPatch = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: viewerUser.cookie },
      body: JSON.stringify({ siteName: 'Hacked' })
    });
    assert.equal(viewerPatch.status, 403);

    // Developer can patch settings, cannot change scopes or rotate key or manage members
    const devPatch = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: devUser.cookie },
      body: JSON.stringify({ siteName: 'Team Project Renamed' })
    });
    assert.equal(devPatch.status, 200);

    const devScopePatch = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: devUser.cookie },
      body: JSON.stringify({ scopes: ['erasure_only'] })
    });
    assert.equal(devScopePatch.status, 403);

    const devRotate = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/rotate-key`, {
      method: 'POST',
      headers: { Cookie: devUser.cookie }
    });
    assert.equal(devRotate.status, 403);

    // Owner can update member role and remove member
    const promoteRes = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/members/${devMember.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: owner.cookie },
      body: JSON.stringify({ role: 'owner' })
    });
    assert.equal(promoteRes.status, 200);

    const promotedRotate = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/rotate-key`, {
      method: 'POST',
      headers: { Cookie: devUser.cookie }
    });
    assert.equal(promotedRotate.status, 200);

    const removeRes = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/members/${devMember.id}`, {
      method: 'DELETE',
      headers: { Cookie: owner.cookie }
    });
    assert.equal(removeRes.status, 200);
  } finally {
    server.close();
  }
});
