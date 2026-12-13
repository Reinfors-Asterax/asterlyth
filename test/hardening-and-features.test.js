const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createDatabase } = require('../src/database/db');
const { createVerificationService } = require('../src/services/verificationService');
const { createApp } = require('../src/server/app');
const { expectedIntegrityHash } = require('../src/services/browserSignalValidation');
const { AsterlythClient } = require('../sdk/node');

const SESSION_SECRET = 'test-session-secret-at-least-32-chars-long';

function solvePow(challenge, difficulty) {
  const prefix = '0'.repeat(difficulty);
  for (let i = 0; i < 200000; i += 1) {
    const hash = crypto.createHash('sha256').update(`${challenge}:${i}`).digest('hex');
    if (hash.startsWith(prefix)) return String(i);
  }
  throw new Error('PoW not found');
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
    sessionSecret: SESSION_SECRET,
    requireAuthPow: false,
    requireAuthVerification: false,
    isProduction: false
  });
  const server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const regRes = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Owner',
      email: `owner-${crypto.randomUUID()}@example.com`,
      password: 'Password123!'
    })
  });
  assert.equal(regRes.status, 201);
  const cookie = regRes.headers.get('set-cookie').split(';')[0];
  const regBody = await regRes.json();
  await db.markDeveloperEmailVerified(regBody.developer.id);

  return { db, server, baseUrl, cookie };
}

test('step_up_completed forgery is rejected without signed stepUp claim', async () => {
  const db = createDatabase(':memory:');
  await db.ready;
  const checkVpn = async () => false;
  checkVpn.inspect = async ip => ({ ip, blocked: false, isVpn: false });
  const service = createVerificationService({
    db,
    checkVpn,
    secretKey: 'test-secret-key-at-least-32-chars-long',
    powDifficulty: 2,
    isProduction: false
  });
  try {
    const apiKeyRecord = await db.createApiKey({
      siteName: 'StepUp Guard',
      settings: {
        powEnabled: false,
        reviewThreshold: 10,
        blockThreshold: 90,
        reviewPolicy: 'step_up',
        zeroRetention: true,
        weights: { browserTamper: 30 }
      }
    });
    const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';
    const ctx = service.createChallengeContext({ apiKeyRecord, userAgent: ua });
    const integrityHash = expectedIntegrityHash(ctx.nonce, 'ok');

    // Attacker sends step_up_completed: true on initial non-step-up nonce
    const res = await service.processVerification({
      ipAddress: '1.2.3.4',
      userAgent: ua,
      params: {
        csrf_nonce: ctx.nonce,
        user_id: 'user-1',
        fp: 'hw_' + '1'.repeat(20),
        gpu_hash: 'gpu_' + '2'.repeat(16),
        cpu_hash: 'cpu_' + '3'.repeat(16),
        env_hash: 'b'.repeat(64),
        media_hash: 'c'.repeat(64),
        screen: '1920x1080',
        cpu: 12,
        signal_version: '2',
        canvas_hash: 'f'.repeat(64),
        font_profile: 'segoe_ui,calibri',
        timing_jitter: '0.0500',
        webgl_renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)',
        webgl_extensions: 30,
        integrity_state: 'ok',
        integrity_hash: integrityHash,
        user_agent: ua,
        step_up_completed: true
      }
    });
    assert.equal(res.httpStatus, 200, JSON.stringify(res));
    assert.equal(res.status, 'step_up');
    assert.ok(res.stepUpChallenge?.nonce);
  } finally {
    await db.close();
  }
});

test('alertWebhookUrl SSRF is rejected on project creation', async () => {
  const { db, server, baseUrl, cookie } = await setupEnv();
  try {
    const res = await fetch(`${baseUrl}/api/dashboard/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        siteName: 'SSRF Test',
        settings: { alertWebhookUrl: 'http://127.0.0.1:8080/internal' }
      })
    });
    assert.equal(res.status, 400);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await db.close();
  }
});

test('Named scoped project sub-keys, CSV export with formula escaping, and Node SDK helpers', async () => {
  const { db, server, baseUrl, cookie } = await setupEnv();
  try {
    const projRes = await fetch(`${baseUrl}/api/dashboard/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ siteName: 'SubKey & Export' })
    });
    assert.equal(projRes.status, 201);
    const { project } = await projRes.json();

    // 1. Create read_only_analytics sub-key
    const createKeyRes = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ name: 'Analytics Reader', scopes: ['read_only_analytics'] })
    });
    assert.equal(createKeyRes.status, 201);
    const { key: subKey } = await createKeyRes.json();
    assert.ok(subKey.apiKey);
    assert.deepEqual(subKey.scopes, ['read_only_analytics']);

    const listKeysRes = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/keys`, {
      headers: { Cookie: cookie }
    });
    assert.equal(listKeysRes.status, 200);
    const { keys } = await listKeysRes.json();
    assert.equal(keys.length, 1);

    // Sub-key can read analytics, denied live_verify
    const client = new AsterlythClient({ apiKey: subKey.apiKey, baseUrl });
    const verificationsRes = await client.listVerifications({ limit: 5 });
    assert.equal(verificationsRes.success, true);
    await assert.rejects(() => client.createSession({ userId: 'u1' }), err => err.status === 403);

    // 2. Record verification with formula-like userId and test CSV export
    await db.recordVerification({
      siteId: project.id,
      userId: '=CMD()',
      deviceFingerprint: 'fp_test_1',
      ipAddress: '1.2.3.4',
      riskScore: 10,
      status: 'passed'
    });
    const listVerRes = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/verifications`, {
      headers: { Cookie: cookie }
    });
    assert.equal(listVerRes.status, 200);
    const listVerJson = await listVerRes.json();
    assert.ok(listVerJson.verifications.length >= 1);
    assert.equal('ip_address' in listVerJson.verifications[0], false);

    const exportRes = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/verifications/export`, {
      headers: { Cookie: cookie }
    });
    assert.equal(exportRes.status, 200);
    const csv = await exportRes.text();
    assert.match(csv, /^user_id,status,risk_score,is_vpn/);
    assert.ok(!csv.split('\n')[0].includes('ip_address'));
    assert.ok(csv.includes('"\'=CMD()"'));

    // 3. Revoke sub-key -> rejected
    const delKeyRes = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/keys/${subKey.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookie }
    });
    assert.equal(delKeyRes.status, 200);
    await assert.rejects(() => client.listVerifications(), err => err.status === 401);

    // 4. Node SDK webhookMiddleware
    const secret = 'whsec_test_secret_123';
    const ts = String(Date.now());
    const rawBody = JSON.stringify({ event: 'verification.completed' });
    const sig = `sha256=${crypto.createHmac('sha256', secret).update(`${ts}.${rawBody}`).digest('hex')}`;
    const mw = AsterlythClient.webhookMiddleware({ secret });
    let nextCalled = false;
    mw({ headers: { 'x-asterlyth-signature': sig, 'x-asterlyth-timestamp': ts }, rawBody }, { status: () => ({ json: () => {} }) }, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await db.close();
  }
});
