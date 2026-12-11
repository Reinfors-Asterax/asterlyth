const test = require('node:test');
const assert = require('node:assert/strict');
const { createDatabase } = require('../src/database/db');
const { createSqliteAdapter } = require('../src/database/adapters/sqliteAdapter');
const migration004 = require('../src/database/migrations/004_key_revocation_guard');
const { createVerificationService } = require('../src/services/verificationService');
const { createApp } = require('../src/server/app');
const { lookupMmdb } = require('../src/services/vpnDetector');

test('Migration 004 (key_revocation_guard) is idempotent on SQLite and MySQL adapters', async () => {
  const adapter = createSqliteAdapter({ dbPath: ':memory:' });
  await adapter.init();
  try {
    await adapter.exec('CREATE TABLE api_keys (id TEXT PRIMARY KEY, status TEXT NOT NULL)');
    await migration004.up(adapter);
    await migration004.up(adapter);
    const cols = await adapter.queryAll('PRAGMA table_info(api_keys)');
    assert.equal(cols.filter(c => c.name === 'revoked_by').length, 1);
  } finally {
    await adapter.close();
  }

  let alterCalls = 0;
  const mysqlCols = [{ Field: 'id' }];
  const fakeMysqlAdapter = {
    dialect: 'mysql',
    async queryAll() {
      return mysqlCols;
    },
    async exec(sql) {
      if (sql.includes('ADD COLUMN revoked_by')) {
        alterCalls += 1;
        mysqlCols.push({ Field: 'revoked_by' });
      }
    }
  };
  await migration004.up(fakeMysqlAdapter);
  await migration004.up(fakeMysqlAdapter);
  assert.equal(alterCalls, 1);
});

test('POST /api/v1/sessions validates redirectUrl against project allowedOrigins', async () => {
  const db = createDatabase(':memory:');
  await db.ready;
  const checkVpn = async () => false;
  checkVpn.inspect = async ip => ({ ip, blocked: false, isVpn: false });
  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret: 'test-session-secret-at-least-32-chars-long',
    powDifficulty: 2,
    isProduction: false
  });
  const app = createApp({
    db,
    verificationService,
    checkVpn,
    sessionSecret: 'test-session-secret-at-least-32-chars-long',
    requireAuthPow: false,
    requireAuthVerification: false
  });
  const server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const project = await db.createApiKey({
      siteName: 'Origin Lock Site',
      settings: { allowedOrigins: ['app.example.com', '*.trusted.example'] }
    });

    const badRes = await fetch(`${baseUrl}/api/v1/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${project.apiKey}`
      },
      body: JSON.stringify({
        userId: 'user_1',
        redirectUrl: 'https://evil.attacker.net/steal'
      })
    });
    assert.equal(badRes.status, 400);
    const badJson = await badRes.json();
    assert.equal(badJson.code, 'REDIRECT_ORIGIN_NOT_ALLOWED');

    const okRes = await fetch(`${baseUrl}/api/v1/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${project.apiKey}`
      },
      body: JSON.stringify({
        userId: 'user_1',
        redirectUrl: 'https://sub.trusted.example/callback'
      })
    });
    assert.equal(okRes.status, 201);
    const okJson = await okRes.json();
    assert.equal(okJson.success, true);
    assert.ok(okJson.sessionId.startsWith('ses_'));
  } finally {
    await new Promise(resolve => server.close(resolve));
    await db.close();
  }
});

test('POST /api/dashboard/auth/reset-password rejects and purges accounts past deleteScheduledAt', async () => {
  const db = createDatabase(':memory:');
  await db.ready;
  const checkVpn = async () => false;
  checkVpn.inspect = async ip => ({ ip, blocked: false, isVpn: false });
  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret: 'test-session-secret-at-least-32-chars-long',
    powDifficulty: 2,
    isProduction: false
  });
  const app = createApp({
    db,
    verificationService,
    checkVpn,
    sessionSecret: 'test-session-secret-at-least-32-chars-long',
    requireAuthPow: false,
    requireAuthVerification: false
  });
  const server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const dev = await db.createDeveloper({
      name: 'Due Delete Dev',
      email: 'due.delete@example.com',
      password: 'OldPassword123!'
    });
    const { token } = await db.createPasswordResetToken(dev.id);
    const pastIso = new Date(Date.now() - 60_000).toISOString();
    await db.withTransaction(tx =>
      tx.execute(
        'UPDATE developers SET delete_scheduled_at = ?, delete_initiated_by = ? WHERE id = ?',
        [pastIso, 'user', dev.id]
      )
    );

    const resetRes = await fetch(`${baseUrl}/api/dashboard/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password: 'NewPassword456!' })
    });
    assert.equal(resetRes.status, 400);
    const setCookie = resetRes.headers.get('set-cookie') || '';
    assert.ok(!setCookie.includes('asterlyth_dev_session=ey'), 'Should not issue active session cookie');

    const remaining = await db.findDeveloperById(dev.id);
    assert.equal(remaining, null);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await db.close();
  }
});

test('lookupMmdb recovers after a transient open failure instead of latching null permanently', async () => {
  let attempts = 0;
  const openImpl = async () => {
    attempts += 1;
    if (attempts === 1) {
      throw new Error('Transient mount failure');
    }
    return {
      get: ip => ({ ip, country: { iso_code: 'SG' } })
    };
  };
  const silentLogger = { warn: () => {} };

  const first = await lookupMmdb('8.8.8.8', {
    mmdbPath: 'virtual-transient-test.mmdb',
    logger: silentLogger,
    retryCooldownMs: 0,
    openImpl
  });
  assert.equal(first, null);
  assert.equal(attempts, 1);

  const second = await lookupMmdb('8.8.8.8', {
    mmdbPath: 'virtual-transient-test.mmdb',
    logger: silentLogger,
    retryCooldownMs: 0,
    openImpl
  });
  assert.deepEqual(second, { ip: '8.8.8.8', country: { iso_code: 'SG' } });
  assert.equal(attempts, 2);
});
