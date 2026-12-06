const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const { createDatabase } = require('../src/database/db');
const { createVpnChecker } = require('../src/services/vpnDetector');
const { createVerificationService } = require('../src/services/verificationService');
const { createApp } = require('../src/server/app');
const { sanitizeSettings } = require('../src/server/routes/dashboardRoutes');
const { isBlockedIp } = require('../src/services/urlSafety');

async function startTestServer(app) {
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise(resolve => server.close(resolve))
  };
}

test('admin-session requires ADMIN_SECRET and blocks superadmin self-registration', async () => {
  const db = createDatabase(':memory:');
  await db.ready;
  const checkVpn = createVpnChecker();
  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret: 'test-session-secret-32-chars-minimum!!',
    isProduction: false
  });
  const adminSecret = 'super-secret-admin-key-123';
  const superadminEmail = 'ops@example.com';
  const app = createApp({
    db,
    verificationService,
    checkVpn,
    sessionSecret: 'test-session-secret-32-chars-minimum!!',
    adminSecret,
    superadminEmail,
    requireAuthPow: false
  });
  const srv = await startTestServer(app);

  try {
    // 1. Self-registration of SUPERADMIN_EMAIL is blocked
    const regBlocked = await fetch(`${srv.baseUrl}/api/dashboard/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Attacker', email: superadminEmail, password: 'password123' })
    });
    assert.equal(regBlocked.status, 403);

    // 2. Seed superadmin directly and log in
    await db.createDeveloper({ name: 'Ops Admin', email: superadminEmail, password: 'password123' });
    const loginRes = await fetch(`${srv.baseUrl}/api/dashboard/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: superadminEmail, password: 'password123' })
    });
    assert.equal(loginRes.status, 200);
    const cookie = loginRes.headers.get('set-cookie').split(';')[0];

    // 3. Missing or wrong adminSecret -> 401
    const missingSecret = await fetch(`${srv.baseUrl}/api/dashboard/auth/admin-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({})
    });
    assert.equal(missingSecret.status, 401);

    const wrongSecret = await fetch(`${srv.baseUrl}/api/dashboard/auth/admin-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ adminSecret: 'wrong-secret' })
    });
    assert.equal(wrongSecret.status, 401);

    // 4. Valid adminSecret -> 200
    const validSecret = await fetch(`${srv.baseUrl}/api/dashboard/auth/admin-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ adminSecret })
    });
    assert.equal(validSecret.status, 200);
  } finally {
    await srv.close();
    await db.close();
  }
});

test('invalid IP is rejected in vpnDetector.inspect() and POST /api/v1/ip/check', async () => {
  const db = createDatabase(':memory:');
  await db.ready;
  const checkVpn = createVpnChecker();
  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret: 'test-session-secret-32-chars-minimum!!',
    isProduction: false
  });
  const app = createApp({
    db,
    verificationService,
    checkVpn,
    sessionSecret: 'test-session-secret-32-chars-minimum!!',
    requireAuthPow: false
  });
  const srv = await startTestServer(app);

  try {
    const inspectInvalid = await checkVpn.inspect('..');
    assert.equal(inspectInvalid.blocked, false);
    assert.equal(inspectInvalid.reason, 'invalid_ip');

    const key = await db.createApiKey({ siteName: 'IP Test' });
    const res = await fetch(`${srv.baseUrl}/api/v1/ip/check`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key.apiKey}`
      },
      body: JSON.stringify({ ip: '../admin' })
    });
    assert.equal(res.status, 400);
  } finally {
    await srv.close();
    await db.close();
  }
});

test('findApiKey enforces exact case-sensitive match', async () => {
  const db = createDatabase(':memory:');
  await db.ready;
  try {
    const created = await db.createApiKey({ siteName: 'Case Test' });
    const exact = await db.findApiKey(created.apiKey);
    assert.ok(exact);
    assert.equal(exact.id, created.id);

    const flipped = created.apiKey.slice(0, 15) + created.apiKey.slice(15).toUpperCase();
    if (flipped !== created.apiKey) {
      const mismatch = await db.findApiKey(flipped);
      assert.equal(mismatch, null);
    }
  } finally {
    await db.close();
  }
});

test('sanitizeSettings falls back to defaults on NaN inputs', () => {
  const clean = sanitizeSettings({
    reviewThreshold: 'not-a-number',
    blockThreshold: 'abc',
    powDifficulty: 'xyz',
    retentionDays: 'invalid',
    hardwareOnlyCap: 'bad'
  });
  assert.equal(clean.reviewThreshold, 40);
  assert.equal(clean.blockThreshold, 70);
  assert.equal(clean.powDifficulty, 4);
  assert.equal(clean.retentionDays, 30);
  assert.equal(clean.hardwareOnlyCap, 45);
});

test('isBlockedIp blocks IPv6 NAT64 and discard prefixes', () => {
  assert.equal(isBlockedIp('64:ff9b::169.254.169.254'), true);
  assert.equal(isBlockedIp('100::1'), true);
  assert.equal(isBlockedIp('8.8.8.8'), false);
});
