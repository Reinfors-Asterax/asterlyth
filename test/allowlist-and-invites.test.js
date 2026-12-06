const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createDatabase } = require('../src/database/db');
const { createVerificationService } = require('../src/services/verificationService');
const { createApp } = require('../src/server/app');
const { ADMIN_COOKIE_NAME, signAdminSession } = require('../src/server/adminSession');

const SESSION_SECRET = 'test-session-secret-at-least-32-chars-long';
const ADMIN_SECRET = 'test-admin-secret-at-least-32-chars-long';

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
    adminSecret: ADMIN_SECRET,
    adminPortalPath: '/_asterlyth-ops',
    requireAuthPow: false,
    requireAuthVerification: false,
    isProduction: false
  });
  const server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  const { port } = server.address();
  const adminCookie = `${ADMIN_COOKIE_NAME}=${encodeURIComponent(signAdminSession(SESSION_SECRET, ADMIN_SECRET))}`;
  return { db, server, baseUrl: `http://127.0.0.1:${port}`, adminCookie };
}

test('Platform allowlist: email/domain/IP overrides bypass disposable block & signup burst throttle', async () => {
  const { db, server, baseUrl, adminCookie } = await setupEnv();
  try {
    // 1. Disposable email is blocked by default
    const blockedRes = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Blocked User',
        email: `u1-${crypto.randomUUID()}@mailinator.com`,
        password: 'Password123!'
      })
    });
    assert.equal(blockedRes.status, 400);
    assert.equal((await blockedRes.json()).code, 'DISPOSABLE_EMAIL');

    // 2. Expired allowlist entry does NOT bypass
    await db.addPlatformAllowlistEntry({
      entryType: 'domain',
      value: 'yopmail.com',
      reason: 'expired test',
      expiresAt: new Date(Date.now() - 60_000).toISOString()
    });
    const expiredRes = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Expired User',
        email: `u2-${crypto.randomUUID()}@yopmail.com`,
        password: 'Password123!'
      })
    });
    assert.equal(expiredRes.status, 400);

    // 3. Admin adds domain override via /_asterlyth-ops/api/allowlist
    const addRes = await fetch(`${baseUrl}/_asterlyth-ops/api/allowlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ entryType: 'domain', value: 'mailinator.com', reason: 'Verified partner domain', ttlHours: 24 })
    });
    assert.equal(addRes.status, 201);
    const { entry } = await addRes.json();

    // 4. Signup with allowlisted domain now succeeds even across >10 burst attempts (rate limit bypassed)
    for (let i = 0; i < 12; i += 1) {
      const okRes = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `Partner ${i}`,
          email: `partner-${i}-${crypto.randomUUID()}@mailinator.com`,
          password: 'Password123!'
        })
      });
      assert.equal(okRes.status, 201);
    }

    // 5. Admin removes override -> disposable block returns
    const delRes = await fetch(`${baseUrl}/_asterlyth-ops/api/allowlist/${entry.id}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie }
    });
    assert.equal(delRes.status, 200);

    // 6. IP allowlist override bypasses signup burst rate limit for non-disposable email
    await db.addPlatformAllowlistEntry({ entryType: 'ip', value: '127.0.0.1', reason: 'Office NAT' });
    const ipBypassRes = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Office User',
        email: `office-${crypto.randomUUID()}@example.com`,
        password: 'Password123!'
      })
    });
    assert.equal(ipBypassRes.status, 201);
  } finally {
    server.close();
  }
});

test('Team invite token bypasses disposable false positive & auto-joins project, plus Admin Abuse Queue whitelist', async () => {
  const { db, server, baseUrl, adminCookie } = await setupEnv();
  try {
    // Owner registers & creates a project
    const ownerRes = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Invite Owner',
        email: `owner-${crypto.randomUUID()}@example.com`,
        password: 'Password123!'
      })
    });
    assert.equal(ownerRes.status, 201);
    const ownerData = await ownerRes.json();
    await db.markDeveloperEmailVerified(ownerData.developer.id);
    const ownerCookie = ownerRes.headers.get('set-cookie').split(';')[0];

    const projRes = await fetch(`${baseUrl}/api/dashboard/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ siteName: 'Invite Bypass App' })
    });
    assert.equal(projRes.status, 201);
    const { project } = await projRes.json();

    // Owner creates an invite for a teammate whose domain triggers disposable check
    const inviteeEmail = `teammate-${crypto.randomUUID()}@tempmail.com`;
    const invRes = await fetch(`${baseUrl}/api/dashboard/projects/${project.id}/invites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ email: inviteeEmail, role: 'developer' })
    });
    assert.equal(invRes.status, 201);
    const { invite } = await invRes.json();

    // Teammate registers using inviteToken -> bypasses disposable check and auto-joins project
    const joinRes = await fetch(`${baseUrl}/api/dashboard/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Teammate',
        email: inviteeEmail,
        password: 'Password123!',
        inviteToken: invite.token
      })
    });
    assert.equal(joinRes.status, 201);
    const joinData = await joinRes.json();
    assert.equal(joinData.inviteAccepted, true);
    const joinCookie = joinRes.headers.get('set-cookie').split(';')[0];

    const listRes = await fetch(`${baseUrl}/api/dashboard/projects`, {
      headers: { Cookie: joinCookie }
    });
    const listData = await listRes.json();
    assert.equal(listData.projects.length, 1);
    assert.equal(listData.projects[0].id, project.id);
    assert.equal(listData.projects[0].role, 'developer');

    // Admin Abuse Queue one-click "Mark False Positive & Whitelist"
    await db.recordAbuseFlagIfNew({
      developerId: ownerData.developer.id,
      siteId: project.id,
      flagType: 'project_churn',
      severity: 'medium',
      evidence: { reason: 'Test false positive' }
    });
    const flagsRes = await fetch(`${baseUrl}/_asterlyth-ops/api/abuse-flags?status=open`, {
      headers: { Cookie: adminCookie }
    });
    const { flags } = await flagsRes.json();
    assert.equal(flags.length, 1);

    const wlRes = await fetch(`${baseUrl}/_asterlyth-ops/api/abuse-flags/${flags[0].id}/whitelist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ note: 'Legitimate QA tester' })
    });
    assert.equal(wlRes.status, 200);
    const wlData = await wlRes.json();
    assert.equal(wlData.flag.status, 'dismissed');
    assert.equal(wlData.allowlistEntry.value, ownerData.developer.email);
  } finally {
    server.close();
  }
});
