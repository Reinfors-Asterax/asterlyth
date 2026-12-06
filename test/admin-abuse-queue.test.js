const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');

const { createDatabase } = require('../src/database/db');
const { createAdminRouter } = require('../src/server/routes/adminRoutes');
const { createAbuseDetectionService } = require('../src/services/abuseDetectionService');
const { signAdminSession, ADMIN_COOKIE_NAME } = require('../src/server/adminSession');

async function startAdminServer({ db, adminSecret = 'test-admin-secret-123456', sessionSecret = 'test-session-secret-1234567890123456' }) {
  const app = express();
  app.use(express.json());
  app.use('/api/admin', createAdminRouter({ db, adminSecret, sessionSecret }));
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = server.address().port;
  const cookieToken = signAdminSession(sessionSecret, adminSecret);
  return {
    baseUrl: `http://127.0.0.1:${port}/api/admin`,
    cookie: `${ADMIN_COOKIE_NAME}=${cookieToken}`,
    close: () => new Promise((resolve) => server.close(resolve))
  };
}

test('Abuse heuristics flag suspicious behavior without auto-suspending and deduplicate within 6h', async () => {
  const db = await createDatabase({ dbPath: ':memory:' });
  try {
    const dev = await db.createDeveloper({
      name: 'Abuse Test Dev',
      email: 'abuse-dev@example.com',
      passwordHash: 'hash'
    });
    const site = await db.createApiKey({
      siteName: 'Abuse Test Site',
      developerId: dev.id
    });

    const detector = createAbuseDetectionService({ db });

    // 1. invalid_pow_flood: >= 50 attempts in 15m
    for (let i = 0; i < 50; i += 1) {
      await detector.recordInvalidPowAttempt({ developerId: dev.id, siteId: site.id });
    }
    // 51st attempt should be deduplicated
    const dup = await detector.recordInvalidPowAttempt({ developerId: dev.id, siteId: site.id });
    assert.equal(dup.deduplicated, true);

    const { openCount, flags } = await db.listAbuseFlags({ status: 'open' });
    assert.equal(openCount, 1);
    assert.equal(flags[0].flagType, 'invalid_pow_flood');
    assert.equal(flags[0].developerEmail, 'abuse-dev@example.com');
    assert.equal(flags[0].projectName, 'Abuse Test Site');

    // Verify account & API key are NOT auto-suspended
    const devAfter = await db.findDeveloperById(dev.id);
    const siteAfter = await db.findApiKeyById(site.id);
    assert.equal(devAfter.status || 'active', 'active');
    assert.equal(siteAfter.status, 'active');

    // 2. project_churn: >= 8 projects in 24h
    for (let i = 0; i < 8; i += 1) {
      await db.createApiKey({ siteName: `Churn ${i}`, developerId: dev.id });
    }
    const churnRes = await detector.checkProjectChurn({ developerId: dev.id, siteId: site.id });
    assert.equal(churnRes.created, true);
    assert.equal(churnRes.flag.flagType, 'project_churn');
  } finally {
    await db.close();
  }
});

test('Admin abuse-flags GET and POST resolve (dismiss, throttle, suspend) work with audit logs', async () => {
  const db = await createDatabase({ dbPath: ':memory:' });
  const srv = await startAdminServer({ db });
  try {
    const dev = await db.createDeveloper({
      name: 'Resolve Dev',
      email: 'resolve-dev@example.com',
      passwordHash: 'hash'
    });
    const site = await db.createApiKey({
      siteName: 'Resolve Site',
      developerId: dev.id
    });

    const f1 = await db.recordAbuseFlagIfNew({
      developerId: dev.id,
      siteId: site.id,
      flagType: 'extreme_block_anomaly',
      severity: 'high',
      evidence: { total15m: 210, blocked15m: 200, blockRate: 0.9524 }
    });
    const f2 = await db.recordAbuseFlagIfNew({
      developerId: dev.id,
      siteId: site.id,
      flagType: 'project_churn',
      severity: 'medium',
      evidence: { projectsCreated24h: 9 }
    });

    // GET /api/admin/abuse-flags?status=open
    const listRes = await fetch(`${srv.baseUrl}/abuse-flags?status=open`, {
      headers: { Cookie: srv.cookie }
    });
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    assert.equal(listJson.success, true);
    assert.equal(listJson.openCount, 2);
    assert.equal(listJson.flags.length, 2);

    // Dismiss f2: account must remain active
    const dismissRes = await fetch(`${srv.baseUrl}/abuse-flags/${f2.flag.id}/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: srv.cookie },
      body: JSON.stringify({ action: 'dismiss', note: 'False positive' })
    });
    assert.equal(dismissRes.status, 200);
    const dismissJson = await dismissRes.json();
    assert.equal(dismissJson.flag.status, 'dismissed');
    assert.equal((await db.findDeveloperById(dev.id)).status || 'active', 'active');

    // Suspend f1: account suspended & site revoked
    const suspendRes = await fetch(`${srv.baseUrl}/abuse-flags/${f1.flag.id}/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: srv.cookie },
      body: JSON.stringify({ action: 'suspend', note: 'Confirmed quota burn' })
    });
    assert.equal(suspendRes.status, 200);
    const suspendJson = await suspendRes.json();
    assert.equal(suspendJson.flag.status, 'suspended');
    assert.equal((await db.findDeveloperById(dev.id)).status, 'suspended');
    assert.equal((await db.findApiKeyById(site.id)).status, 'revoked');

    // Audit logs recorded
    const logs = await db.listAdminAuditLogs(10);
    assert.ok(logs.some(l => l.action === 'abuse_flag_dismiss' && l.targetId === f2.flag.id));
    assert.ok(logs.some(l => l.action === 'abuse_flag_suspend' && l.targetId === f1.flag.id));
  } finally {
    await srv.close();
    await db.close();
  }
});
