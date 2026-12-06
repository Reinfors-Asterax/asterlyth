const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { createDatabase } = require('../src/database/db');
const { createVerificationService } = require('../src/services/verificationService');
const { createApp } = require('../src/server/app');

async function startTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asterlyth-sim-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const db = createDatabase({ dbType: 'sqlite', dbPath });
  await db.ready;

  const sessionSecret = 'test-session-secret-0123456789abcdef0123456789abcdef';
  const verificationService = createVerificationService({
    db,
    checkVpn: async () => ({ isVpn: false, risk: 0, countryCode: 'US' }),
    sessionSecret,
    powDifficulty: 1
  });
  const app = createApp({
    db,
    verificationService,
    checkVpn: async () => ({ isVpn: false, risk: 0, countryCode: 'US' }),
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
    async close() {
      await new Promise(resolve => server.close(resolve));
      await db.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  };
}

test('POST /api/dashboard/projects/:id/simulate-rules computes threshold diffs scoped to developer', async () => {
  const srv = await startTestServer();
  try {
    const dev = await srv.db.createDeveloper({
      email: 'sim@example.com',
      password: 'StrongPassword123!',
      name: 'Sim Dev'
    });
    await srv.db.markDeveloperEmailVerified(dev.id);
    const loginRes = await fetch(`${srv.baseUrl}/api/dashboard/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'sim@example.com',
        password: 'StrongPassword123!'
      })
    });
    const cookie = loginRes.headers.get('set-cookie').split(';')[0];

    const projRes = await fetch(`${srv.baseUrl}/api/dashboard/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ siteName: 'Sim Site' })
    });
    const { project } = await projRes.json();

    await srv.db.recordVerification({
      siteId: project.id, userId: 'u1', ipAddress: '1.1.1.1', deviceFingerprint: 'fp1',
      riskScore: 35, status: 'passed', outcomeReason: 'ok'
    });
    await srv.db.recordVerification({
      siteId: project.id, userId: 'u2', ipAddress: '1.1.1.2', deviceFingerprint: 'fp2',
      riskScore: 55, status: 'review', outcomeReason: 'review'
    });
    await srv.db.recordVerification({
      siteId: project.id, userId: 'u3', ipAddress: '1.1.1.3', deviceFingerprint: 'fp3',
      riskScore: 75, status: 'blocked', outcomeReason: 'blocked'
    });

    const simRes = await fetch(`${srv.baseUrl}/api/dashboard/projects/${project.id}/simulate-rules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ reviewThreshold: 30, blockThreshold: 50 })
    });
    assert.equal(simRes.status, 200);
    const data = await simRes.json();
    assert.equal(data.success, true);
    assert.equal(data.total, 3);
    assert.equal(data.changes.passedToReview, 1);
    assert.equal(data.changes.reviewToBlocked, 1);
    assert.equal(data.sampleDiffs.length, 2);
  } finally {
    await srv.close();
  }
});
