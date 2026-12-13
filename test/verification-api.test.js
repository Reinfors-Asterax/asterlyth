const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { createDatabase } = require('../src/database/db');
const { createVerificationService } = require('../src/services/verificationService');
const { createApp } = require('../src/server/app');
const { expectedIntegrityHash } = require('../src/services/browserSignalValidation');
const { AsterlythClient } = require('../sdk/node');
const { createVpnChecker } = require('../src/services/vpnDetector');
const { SIGNAL_KEY_MAP } = require('../src/config/telemetryKeys');
const { DEFAULT_STREAM_KEY, syncSha256Hex, runVm } = require('../src/shared/vmEngine');

function getVmSlot(slot) {
  const dataManifest = path.join(__dirname, '../data/sdk-pool/pool-manifest.json');
  const manifestFile = fs.existsSync(dataManifest)
    ? dataManifest
    : path.join(__dirname, '../public/sdk/pool/pool-manifest.json');
  if (!fs.existsSync(manifestFile)) {
    return { streamKey: DEFAULT_STREAM_KEY };
  }
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  const selected = manifest.slots.find(entry => entry.slot === slot);
  return selected || { streamKey: DEFAULT_STREAM_KEY };
}

function solvePowSync(challenge, difficulty = 2) {
  const prefix = '0'.repeat(difficulty);
  let counter = 0;
  while (true) {
    const hash = crypto.createHash('sha256').update(`${challenge}:${counter}`).digest('hex');
    if (hash.startsWith(prefix)) return String(counter);
    counter += 1;
  }
}

function buildClientSignals(nonce, overrides = {}) {
  const state = 'ok';
  return {
    fp: 'hw_' + '1'.repeat(20),
    render_hash: 'd'.repeat(64),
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
    integrity_state: state,
    integrity_hash: expectedIntegrityHash(nonce, state),
    webrtc_ip: '',
    is_mobile: '0',
    ...overrides
  };
}

test('Full SDK + API verification flow (session, PoW, token, alt detection, VPN block, webhooks)', async () => {
  const db = createDatabase(':memory:');
  let mockVpnFlag = false;
  const checkVpn = async () => mockVpnFlag;
  checkVpn.inspect = async ip => ({
    ip,
    isVpn: mockVpnFlag,
    vpn: mockVpnFlag,
    proxy: false,
    tor: false,
    hosting: false
  });

  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret: 'test-session-secret-123456',
    powDifficulty: 2
  });

  const app = createApp({
    db,
    verificationService,
    checkVpn,
    adminSecret: 'admin-secret-xyz'
  });

  const server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = server.address().port;
    const baseUrl = `http://127.0.0.1:${port}`;

    // 1. Provision API key via Admin endpoint
    const keyRes = await fetch(`${baseUrl}/api/v1/admin/keys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Secret': 'admin-secret-xyz'
      },
      body: JSON.stringify({ siteName: 'Example Shop', settings: { maskIpInLogs: false } })
    });
    assert.equal(keyRes.status, 201);
    const keyData = await keyRes.json();
    assert.ok(keyData.apiKey.startsWith('asterlyth_live_'));
    assert.ok(keyData.webhookSecret.startsWith('whsec_'));

    // 2. Use Node SDK
    const client = new AsterlythClient({ apiKey: keyData.apiKey, baseUrl });
    const me = await client.me();
    assert.equal(me.siteName, 'Example Shop');

    // 3. Create session for user_1
    const s1 = await client.createSession({
      userId: 'user_1',
      redirectUrl: 'https://example.com/callback',
      metadata: { plan: 'pro' }
    });
    assert.ok(s1.sessionId.startsWith('ses_'));
    assert.ok(s1.verifyUrl.includes('/verify?session='));

    // 4. Simulate browser fetching context & submitting verification
    const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36';
    const ctxRes = await fetch(`${baseUrl}/api/gateway/context?session=${encodeURIComponent(s1.sessionId)}`, {
      headers: { 'User-Agent': ua }
    });
    const ctx = await ctxRes.json();
    assert.equal(ctx.success, true);
    assert.equal(ctx.siteName, 'Example Shop');

    const clientSignals = buildClientSignals(ctx.nonce);
    const vmChallengeRes = await fetch(`${baseUrl}/api/gateway/challenge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': ua },
      body: JSON.stringify({ m5: ctx.nonce, buildSlot: 0 })
    });
    const vmChallenge = await vmChallengeRes.json();
    const vmSlot = getVmSlot(vmChallenge.buildSlot);
    const opaqueSignals = {};
    for (const [opaqueKey, canonicalKey] of Object.entries(SIGNAL_KEY_MAP)) {
      if (
        /^s\d+$/.test(opaqueKey) &&
        Object.prototype.hasOwnProperty.call(clientSignals, canonicalKey)
      ) {
        opaqueSignals[opaqueKey] = clientSignals[canonicalKey];
      }
    }
    const signalDigest = syncSha256Hex(JSON.stringify({
      signals: opaqueSignals,
      behavior: {}
    }));
    const vmProof = await runVm(
      vmChallenge.bytecode,
      vmChallenge.constants,
      [signalDigest, clientSignals.render_hash, ctx.deviceToken, ctx.nonce],
      { streamKey: vmSlot.streamKey }
    );
    const powSolution = solvePowSync(ctx.powChallenge, ctx.powDifficulty);
    const verifyRes = await fetch(`${baseUrl}/api/gateway/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': ua
      },
      body: JSON.stringify({
        ...clientSignals,
        csrf_nonce: ctx.nonce,
        pow_solution: powSolution,
        device_token: ctx.deviceToken,
        m11: vmChallenge.challengeId,
        m12: vmProof
      })
    });
    const verifyData = await verifyRes.json();
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyData.success, true);
    assert.equal(verifyData.result.status, 'passed');
    assert.equal(verifyData.result.passed, true);
    assert.ok(verifyData.verificationToken.startsWith('vtk_'));

    // 5. Verify & consume one-time token via Node SDK
    const tokenCheck = await client.verifyToken(verifyData.verificationToken);
    assert.equal(tokenCheck.valid, true);
    assert.match(tokenCheck.userId, /^usr_[a-f0-9]{64}$/);
    assert.equal(tokenCheck.result.status, 'passed');

    // Reusing the same token must fail
    await assert.rejects(() => client.verifyToken(verifyData.verificationToken), /already been used|not found/i);

    // 6. Second user with the SAME hardware fingerprint -> detected as alt/blocked
    const s2 = await client.createSession({ userId: 'user_2_alt' });
    const ctx2 = await (await fetch(`${baseUrl}/api/gateway/context?session=${encodeURIComponent(s2.sessionId)}`, {
      headers: { 'User-Agent': ua }
    })).json();
    const verify2 = await (await fetch(`${baseUrl}/api/gateway/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': ua },
      body: JSON.stringify({
        ...buildClientSignals(ctx2.nonce),
        csrf_nonce: ctx2.nonce,
        pow_solution: solvePowSync(ctx2.powChallenge, ctx2.powDifficulty),
        device_token: ctx2.deviceToken
      })
    })).json();

    assert.equal(verify2.result.status, 'blocked');
    assert.equal(verify2.result.flags.isAlt, true);
    assert.match(verify2.result.matchedUserId, /^usr_[a-f0-9]{64}$/);

    // 7. Third user with different fingerprint but VPN active -> blocked for VPN
    mockVpnFlag = true;
    const s3 = await client.createSession({ userId: 'user_3_vpn' });
    const ctx3 = await (await fetch(`${baseUrl}/api/gateway/context?session=${encodeURIComponent(s3.sessionId)}`, {
      headers: { 'User-Agent': ua }
    })).json();
    const verify3 = await (await fetch(`${baseUrl}/api/gateway/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': ua },
      body: JSON.stringify({
        ...buildClientSignals(ctx3.nonce, {
          fp: 'hw_' + '9'.repeat(20),
          gpu_hash: 'gpu_' + '9'.repeat(16),
          cpu_hash: 'cpu_' + '9'.repeat(16),
          env_hash: '9'.repeat(64),
          media_hash: '8'.repeat(64)
        }),
        csrf_nonce: ctx3.nonce,
        pow_solution: solvePowSync(ctx3.powChallenge, ctx3.powDifficulty),
        device_token: ctx3.deviceToken
      })
    })).json();

    assert.equal(verify3.result.status, 'blocked');
    assert.equal(verify3.result.flags.isVpn, true);

    // 8. Query session & audit logs via Node SDK
    const sessionCheck = await client.getSession(s2.sessionId);
    assert.equal(sessionCheck.status, 'blocked');
    const logs = await client.listVerifications();
    assert.equal(logs.count, 3);

    // 9. Standalone IP check & Browser SDK / Hosted UI endpoints
    const ipCheck = await client.checkIp('8.8.8.8');
    assert.equal(ipCheck.success, true);
    assert.equal((await fetch(`${baseUrl}/sdk/asterlyth.js`)).status, 200);
    assert.equal((await fetch(`${baseUrl}/verify`)).status, 200);

    // 10. Webhook signature verification
    const payload = JSON.stringify({ event: 'verification.completed', status: 'passed' });
    const sig = `sha256=${crypto.createHmac('sha256', keyData.webhookSecret).update(payload).digest('hex')}`;
    assert.equal(AsterlythClient.verifyWebhookSignature({ payload, signature: sig, secret: keyData.webhookSecret }), true);
    assert.equal(AsterlythClient.verifyWebhookSignature({ payload, signature: 'sha256=bad', secret: keyData.webhookSecret }), false);
  } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
  }
});

test('Public verification summary includes review and reconciles decision outcomes', async () => {
  const db = createDatabase(':memory:');
  const verificationService = createVerificationService({
    db,
    checkVpn: async () => false,
    sessionSecret: 'test-public-stats-secret',
    powDifficulty: 2
  });
  const app = createApp({
    db,
    verificationService,
    checkVpn: async () => false,
    adminSecret: 'public-stats-test-secret'
  });
  const server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    for (const [index, status] of ['passed', 'review', 'blocked'].entries()) {
      await db.recordVerification({
        siteId: 'site_summary_test',
        userId: `user_${index}`,
        ipAddress: '192.0.2.1',
        deviceFingerprint: `fingerprint_${index}`,
        status
      });
    }

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const response = await fetch(`${baseUrl}/api/v1/public-stats`);
    const stats = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(
      [stats.totalVerifications, stats.passedVerifications, stats.reviewVerifications, stats.blockedVerifications],
      [3, 1, 1, 1]
    );

    const siteStats = await db.getSiteStats('site_summary_test');
    assert.equal(siteStats.total, siteStats.passed + siteStats.review + siteStats.blocked);
  } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
  }
});

test('Asterax IP API VPN detector inspects IPs', async () => {
  const checkVpn = createVpnChecker({
    asteraxApiUrl: 'https://ip-api.example.test/api/ip',
    asteraxApiKey: 'ast_test_key',
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        ip: '8.8.8.8',
        found: true,
        data: {
          asn: { autonomous_system_number: 15169, autonomous_system_organization: 'Google LLC' },
          proxy: { is_vpn: false, is_proxy: false, is_tor: false, is_hosting: false, is_cdn: false, is_anonymous: false }
        }
      })
    })
  });
  const result = await checkVpn.inspect('8.8.8.8');
  assert.equal(result.blocked, false);
  assert.equal(result.ip, '8.8.8.8');
  assert.equal(result.offline.asn, 'AS15169');
});

test('Enterprise 2-step siteKey + /api/v1/siteverify flow', async () => {
  const db = createDatabase(':memory:');
  const verificationService = createVerificationService({
    db,
    checkVpn: async () => false,
    sessionSecret: 'test-siteverify-secret',
    powDifficulty: 2
  });

  const app = createApp({
    db,
    verificationService,
    checkVpn: async () => false,
    adminSecret: 'admin-test-secret',
    sessionSecret: 'test-siteverify-secret'
  });

  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const keyRes = await fetch(`${baseUrl}/api/v1/admin/keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-secret': 'admin-test-secret' },
      body: JSON.stringify({ siteName: 'Signup Portal' })
    });
    const keyData = await keyRes.json();
    assert.ok(keyData.siteKey.startsWith('asterlyth_pk_'));

    const client = new AsterlythClient({ apiKey: keyData.apiKey, baseUrl });
    const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0';

    // Step 1: Frontend gets context using only public siteKey (no backend pre-call)
    const ctx = await (await fetch(`${baseUrl}/api/gateway/context?siteKey=${encodeURIComponent(keyData.siteKey)}`, {
      headers: { 'User-Agent': ua }
    })).json();
    assert.equal(ctx.success, true);

    const verify = await (await fetch(`${baseUrl}/api/gateway/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': ua },
      body: JSON.stringify({
        ...buildClientSignals(ctx.nonce),
        siteKey: keyData.siteKey,
        csrf_nonce: ctx.nonce,
        pow_solution: solvePowSync(ctx.powChallenge, ctx.powDifficulty),
        device_token: ctx.deviceToken
      })
    })).json();

    assert.equal(verify.success, true, JSON.stringify(verify));
    assert.ok(verify.verificationToken.startsWith('vtk_'));

    // Step 2: Backend verifies token once on form submit and binds real userId
    const siteCheck = await client.siteVerify({
      token: verify.verificationToken,
      userId: 'new_user_42'
    });
    assert.equal(siteCheck.valid, true);
    assert.equal(siteCheck.status, 'passed');
    assert.match(siteCheck.userId, /^usr_[a-f0-9]{64}$/);

    // Replay of same token must fail
    await assert.rejects(
      () => client.siteVerify({ token: verify.verificationToken, userId: 'new_user_42' }),
      /already been used/i
    );

    const logs = await client.listVerifications({ userId: siteCheck.userId });
    assert.equal(logs.count, 1);
  } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
  }
});
