const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const { createDatabase } = require('../src/database/db');
const { createVerificationService } = require('../src/services/verificationService');
const { createApp } = require('../src/server/app');

function expectedIntegrityHash(nonce, state) {
  return crypto.createHash('sha256').update(`${nonce}|${state}`).digest('hex');
}

function makeBaseParams(nonce, ua, overrides = {}) {
  const state = overrides.integrity_state || 'ok';
  return {
    csrf_nonce: nonce,
    user_id: 'user_obs_1',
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
    integrity_state: state,
    integrity_hash: expectedIntegrityHash(nonce, state),
    user_agent: ua,
    ...overrides
  };
}

async function startTestServer({ checkVpnImpl } = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asterlyth-obs-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const db = createDatabase({ dbType: 'sqlite', dbPath });
  await db.ready;

  const sessionSecret = 'test-session-secret-0123456789abcdef0123456789abcdef';
  const checkVpn = checkVpnImpl || { inspect: async () => ({ isVpn: false, risk: 0, countryCode: 'US', asn: 'AS1234' }) };
  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret,
    powDifficulty: 1
  });
  const app = createApp({
    db,
    verificationService,
    checkVpn,
    sessionSecret,
    allowRegistration: true,
    requireAuthPow: false
  });

  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    baseUrl,
    db,
    verificationService,
    async close() {
      await new Promise(resolve => server.close(resolve));
      await db.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  };
}

async function createLoggedInProject(srv, email = 'obs@example.com') {
  const dev = await srv.db.createDeveloper({
    email,
    password: 'StrongPassword123!',
    name: 'Observe Dev'
  });
  await srv.db.markDeveloperEmailVerified(dev.id);
  const loginRes = await fetch(`${srv.baseUrl}/api/dashboard/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'StrongPassword123!' })
  });
  const cookie = loginRes.headers.get('set-cookie').split(';')[0];

  const projRes = await fetch(`${srv.baseUrl}/api/dashboard/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ siteName: 'Observe Site' })
  });
  const { project } = await projRes.json();
  return { cookie, project };
}

test('Observe mode logs would_decide and shadow=true while allowing traffic through', async () => {
  let vpnFlag = false;
  const srv = await startTestServer({
    checkVpnImpl: {
      inspect: async () => ({ isVpn: vpnFlag, risk: vpnFlag ? 90 : 0, countryCode: 'US', asn: 'AS1234' })
    }
  });
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/134.0.0.0 Safari/537.36';

  try {
    const { cookie, project } = await createLoggedInProject(srv);

    // Default policy_mode is enforce
    assert.equal(project.policyMode, 'enforce');

    // Switch project to observe mode with step_up reviewPolicy and blockVpn=true
    const patchRes = await fetch(`${srv.baseUrl}/api/dashboard/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        settings: {
          ...project.settings,
          policyMode: 'observe',
          powEnabled: false,
          blockVpn: true,
          reviewThreshold: 40,
          blockThreshold: 80,
          reviewPolicy: 'step_up',
          weights: {
            ...project.settings.weights,
            softwareGpu: 35
          }
        }
      })
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.equal(patched.project.policyMode, 'observe');
    assert.equal(patched.project.settings.policyMode, 'observe');

    const storedProject = await srv.db.findApiKeyById(project.id);
    assert.equal(storedProject.policyMode, 'observe');

    // 1. Clean traffic -> passed, shadow=false, would_decide=null
    const ctx1 = srv.verificationService.createChallengeContext({ apiKeyRecord: storedProject, userAgent: ua });
    const res1 = await srv.verificationService.processVerification({
      ipAddress: '1.2.3.4',
      userAgent: ua,
      params: makeBaseParams(ctx1.nonce, ua, { user_id: 'clean_u1' })
    });
    assert.equal(res1.httpStatus, 200);
    assert.equal(res1.result.status, 'passed');
    assert.equal(res1.result.passed, true);
    assert.equal(res1.result.shadow, false);
    assert.equal(res1.result.would_decide, null);

    // 2. Review/Step-up band traffic -> allowed in observe mode with would_decide='challenge', shadow=true
    const ctx2 = srv.verificationService.createChallengeContext({ apiKeyRecord: storedProject, userAgent: ua });
    const res2 = await srv.verificationService.processVerification({
      ipAddress: '1.2.3.5',
      userAgent: ua,
      params: makeBaseParams(ctx2.nonce, ua, {
        user_id: 'challenge_u2',
        fp: 'hw_' + '2'.repeat(20),
        gpu_hash: 'gpu_' + '4'.repeat(16),
        cpu_hash: 'cpu_' + '5'.repeat(16),
        env_hash: 'e'.repeat(64),
        media_hash: 'd'.repeat(64),
        webgl_renderer: 'Google SwiftShader'
      })
    });
    assert.equal(res2.httpStatus, 200);
    assert.equal(res2.result.status, 'passed');
    assert.equal(res2.result.passed, true);
    assert.equal(res2.result.shadow, true);
    assert.equal(res2.result.would_decide, 'challenge');

    // 3. Hard block (VPN) -> allowed in observe mode with would_decide='block', shadow=true
    vpnFlag = true;
    const ctx3 = srv.verificationService.createChallengeContext({ apiKeyRecord: storedProject, userAgent: ua });
    const res3 = await srv.verificationService.processVerification({
      ipAddress: '1.2.3.6',
      userAgent: ua,
      params: makeBaseParams(ctx3.nonce, ua, { user_id: 'vpn_u3' })
    });
    assert.equal(res3.httpStatus, 200);
    assert.equal(res3.result.status, 'passed');
    assert.equal(res3.result.passed, true);
    assert.equal(res3.result.shadow, true);
    assert.equal(res3.result.would_decide, 'block');

    // Verify logs endpoint returns shadow & would_decide fields
    const logsRes = await fetch(`${srv.baseUrl}/api/dashboard/projects/${project.id}/verifications`, {
      headers: { Cookie: cookie }
    });
    assert.equal(logsRes.status, 200);
    const logsData = await logsRes.json();
    assert.equal(logsData.verifications.length, 3);
    const shadowRows = logsData.verifications.filter(v => Boolean(v.shadow));
    assert.equal(shadowRows.length, 2);
    const decisions = shadowRows.map(v => v.would_decide).sort();
    assert.deepEqual(decisions, ['block', 'challenge']);
  } finally {
    await srv.close();
  }
});

test('POST /api/dashboard/projects/:id/replay-24h evaluates last 24h traffic without mutating records', async () => {
  const srv = await startTestServer();
  try {
    const { cookie, project } = await createLoggedInProject(srv, 'replay@example.com');

    // Recent records (within 24h)
    await srv.db.recordVerification({
      siteId: project.id, userId: 'r1', ipAddress: '1.1.1.1', deviceFingerprint: 'fp1',
      riskScore: 35, status: 'passed', outcomeReason: 'ok'
    });
    await srv.db.recordVerification({
      siteId: project.id, userId: 'r2', ipAddress: '1.1.1.2', deviceFingerprint: 'fp2',
      riskScore: 55, status: 'review', outcomeReason: 'review'
    });
    await srv.db.recordVerification({
      siteId: project.id, userId: 'r3', ipAddress: '1.1.1.3', deviceFingerprint: 'fp3',
      riskScore: 75, status: 'blocked', outcomeReason: 'blocked'
    });
    await srv.db.recordVerification({
      siteId: project.id, userId: 'r4', ipAddress: '1.1.1.4', deviceFingerprint: 'fp4',
      riskScore: 20, status: 'blocked', outcomeReason: 'manual_or_old_block'
    });

    // Insert an old record (> 24h ago) that must be excluded from 24h replay
    const oldIso = new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString();
    await srv.db.recordVerification({
      siteId: project.id, userId: 'old_u', ipAddress: '1.1.1.9', deviceFingerprint: 'fp_old',
      riskScore: 95, status: 'passed', outcomeReason: 'old', verifiedAt: oldIso
    });

    const replayRes = await fetch(`${srv.baseUrl}/api/dashboard/projects/${project.id}/replay-24h`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ reviewThreshold: 30, blockThreshold: 50 })
    });
    assert.equal(replayRes.status, 200);
    const data = await replayRes.json();
    assert.equal(data.success, true);
    assert.equal(data.totalEvaluated, 4);
    // r1 (35, passed -> review) => newlyChallenged: 1
    // r2 (55, review -> blocked) => newlyBlocked: 1
    // r3 (75, blocked -> blocked) => unchanged
    // r4 (20, blocked -> passed) => newlyAllowed: 1
    assert.equal(data.newlyChallenged, 1);
    assert.equal(data.newlyBlocked, 1);
    assert.equal(data.newlyAllowed, 1);

    // Ensure read-only: stored statuses unchanged
    const rows = await srv.db.listVerifications(project.id);
    const r1 = rows.find(r => r.risk_score === 35);
    assert.equal(r1.status, 'passed');
  } finally {
    await srv.close();
  }
});
