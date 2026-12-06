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
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asterlyth-cluster-'));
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

test('GET /api/dashboard/projects/:id/cluster returns linked accounts with matching edges', async () => {
  const srv = await startTestServer();
  try {
    const dev = await srv.db.createDeveloper({
      email: 'cluster@example.com',
      password: 'StrongPassword123!',
      name: 'Cluster Dev'
    });
    await srv.db.markDeveloperEmailVerified(dev.id);
    const loginRes = await fetch(`${srv.baseUrl}/api/dashboard/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'cluster@example.com',
        password: 'StrongPassword123!'
      })
    });
    const cookie = loginRes.headers.get('set-cookie').split(';')[0];

    const projRes = await fetch(`${srv.baseUrl}/api/dashboard/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ siteName: 'Cluster Site' })
    });
    const { project } = await projRes.json();

    await srv.db.recordVerification({
      siteId: project.id, userId: 'seed_user', ipAddress: '10.0.0.1', ipSubnet: '10.0.0.0/24',
      deviceFingerprint: 'fp1', hardwareHash: 'hw_shared', renderHash: 'rnd_1',
      riskScore: 10, status: 'passed', outcomeReason: 'ok'
    });
    await srv.db.recordVerification({
      siteId: project.id, userId: 'alt_user', ipAddress: '10.0.0.2', ipSubnet: '10.0.0.0/24',
      deviceFingerprint: 'fp2', hardwareHash: 'hw_shared', renderHash: 'rnd_2',
      riskScore: 80, status: 'blocked', outcomeReason: 'alt'
    });

    const clusterRes = await fetch(`${srv.baseUrl}/api/dashboard/projects/${project.id}/cluster?userId=seed_user`, {
      headers: { Cookie: cookie }
    });
    assert.equal(clusterRes.status, 200);
    const data = await clusterRes.json();
    assert.equal(data.success, true);
    assert.equal(data.linkedAccounts.length, 1);
    assert.equal(data.linkedAccounts[0].userId, 'alt_user');
    assert.deepEqual(data.linkedAccounts[0].matchedBy, ['hardware_hash', 'ip_subnet']);

    const badAlertRes = await fetch(`${srv.baseUrl}/api/dashboard/projects/${project.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        settings: { alertWebhookUrl: 'http://127.0.0.1:9999/hook', spikeAlertThresholdPercent: 30 }
      })
    });
    assert.equal(badAlertRes.status, 400);
  } finally {
    await srv.close();
  }
});
