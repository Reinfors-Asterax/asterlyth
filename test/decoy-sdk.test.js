const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { createDatabase } = require('../src/database/db');
const { createVerificationService, publicSignals } = require('../src/services/verificationService');
const { createApp, loadSdkPoolCache } = require('../src/server/app');
const { validateBrowserSignals, expectedIntegrityHash } = require('../src/services/browserSignalValidation');
const {
  ENVELOPE_SALT,
  DECOY_ENVELOPE_SALT,
  DECOY_POW_SALT,
  getEnvelopeSalt,
  encryptTelemetryEnvelope,
  decryptTelemetryEnvelopeWithMeta
} = require('../src/config/telemetryKeys');

const realFile = path.join(__dirname, '../public/sdk/asterlyth.js');
const decoyFile = path.join(__dirname, '../public/sdk/asterlyth-decoy.js');
const poolDir = path.join(__dirname, '../public/sdk/pool');

function getSdkBundles(decoy = false) {
  const manifestPath = path.join(poolDir, 'pool-manifest.json');
  if (!fs.existsSync(manifestPath)) {
    return [fs.readFileSync(decoy ? decoyFile : realFile, 'utf8')];
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const slots = decoy
    ? Array.from({ length: manifest.decoyPoolSize ?? manifest.slots.length }, (_value, slot) => slot)
    : manifest.slots.map(({ slot }) => slot);
  return slots.map(slot => fs.readFileSync(path.join(
    poolDir,
    decoy ? `asterlyth-decoy-${slot}.js` : `asterlyth-${slot}.js`
  ), 'utf8'));
}

async function assertSdkBundle(response, bundles) {
  assert.ok(bundles.includes(await response.text()));
}

test('SDK pool cache includes every real and configured decoy variant under the memory limit', { skip: !fs.existsSync(path.join(poolDir, 'pool-manifest.json')) }, () => {
  const pool = loadSdkPoolCache(poolDir);
  assert.equal(loadSdkPoolCache(poolDir), pool);
  assert.equal(pool.manifest.slots.length, 12);
  assert.ok(pool.compressedBytes < 5 * 1024 * 1024);
  for (const { slot } of pool.manifest.slots) {
    const cached = pool.bundles.get(slot);
    assert.ok(cached?.real);
  }
  for (let slot = 0; slot < pool.manifest.decoyPoolSize; slot += 1) {
    const cached = pool.bundles.get(slot);
    assert.ok(cached?.decoy);
    assert.equal(
      zlib.gunzipSync(cached.decoy).toString('utf8'),
      fs.readFileSync(path.join(poolDir, `asterlyth-decoy-${slot}.js`), 'utf8')
    );
  }
  for (let slot = pool.manifest.decoyPoolSize; slot < pool.manifest.slots.length; slot += 1) {
    assert.equal(pool.bundles.get(slot)?.decoy, null);
  }
});

async function withServer(fn) {
  const db = createDatabase(':memory:');
  const checkVpn = async () => false;
  const verificationService = createVerificationService({ db, checkVpn, sessionSecret: 'test-session-secret-123456', powDifficulty: 2 });
  const app = createApp({ db, verificationService, checkVpn, adminSecret: 'admin-secret-xyz' });
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  try {
    await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

test('SDK route serves real or decoy bundle by Sec-Fetch-Dest', { skip: !fs.existsSync(decoyFile) || !fs.existsSync(realFile) }, async () => {
  const realBundles = getSdkBundles();
  const decoyBundles = getSdkBundles(true);
  assert.notEqual(realBundles[0], decoyBundles[0]);
  await withServer(async baseUrl => {
    const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36';
    const br = { 'Sec-Fetch-Dest': 'script', 'Sec-Fetch-Site': 'cross-site', 'User-Agent': ua };
    const script = await fetch(`${baseUrl}/sdk/asterlyth.js`, { headers: br });
    const doc = await fetch(`${baseUrl}/sdk/asterlyth.js`, { headers: { ...br, 'Sec-Fetch-Dest': 'document' } });
    const none = await fetch(`${baseUrl}/sdk/asterlyth.js`, { headers: { 'Accept-Language': '' } });
    const headless = await fetch(`${baseUrl}/sdk/asterlyth.js`, { headers: { ...br, 'User-Agent': 'Mozilla/5.0 HeadlessChrome/120.0' } });
    const direct = await fetch(`${baseUrl}/sdk/asterlyth.js`, { headers: { ...br, 'Sec-Fetch-Site': 'none' } });
    await assertSdkBundle(script, realBundles);
    await assertSdkBundle(doc, decoyBundles);
    await assertSdkBundle(none, decoyBundles);
    await assertSdkBundle(headless, decoyBundles);
    await assertSdkBundle(direct, decoyBundles);
    for (const h of ['content-type', 'access-control-allow-origin', 'cache-control', 'vary']) {
      assert.equal(doc.headers.get(h), script.headers.get(h));
    }
    if (fs.existsSync(path.join(poolDir, 'pool-manifest.json'))) {
      assert.equal(script.headers.get('cache-control'), 'no-store, max-age=0');
    }
  });
});

test('SDK route serves real bundle to legacy browsers without Sec-Fetch-*', { skip: !fs.existsSync(decoyFile) || !fs.existsSync(realFile) }, async () => {
  const realBundles = getSdkBundles();
  const decoyBundles = getSdkBundles(true);
  const ua = 'Mozilla/5.0 (Linux; Android 9; wv) AppleWebKit/537.36 Chrome/80.0 Mobile Safari/537.36';
  await withServer(async baseUrl => {
    const url = `${baseUrl}/sdk/asterlyth.js`;
    const withLang = await fetch(url, { headers: { 'User-Agent': ua, 'Accept-Language': 'en-US' } });
    const withRef = await fetch(url, { headers: { 'User-Agent': ua, 'Accept-Language': '', Referer: 'https://example.com/' } });
    const bare = await fetch(url, { headers: { 'User-Agent': ua, 'Accept-Language': '' } });
    await assertSdkBundle(withLang, realBundles);
    await assertSdkBundle(withRef, realBundles);
    await assertSdkBundle(bare, decoyBundles);
    assert.equal(withLang.headers.get('cache-control'), fs.existsSync(path.join(poolDir, 'pool-manifest.json'))
      ? 'no-store, max-age=0'
      : 'private, max-age=300');
  });
});

test('signal_version 2d taints silently', () => {
  const nonce = 'n'.repeat(32);
  const params = {
    fp: 'hw_' + '1'.repeat(20), gpu_hash: 'gpu_' + '2'.repeat(16), cpu_hash: 'cpu_' + '3'.repeat(16),
    screen: '1920x1080', plat: 'Win32', webgl_renderer: 'ANGLE (NVIDIA)', webgl_extensions: 30,
    canvas_hash: 'a'.repeat(64), wasm_state: 'ok', font_profile: 'segoe_ui', timing_jitter: '0.0500',
    signal_version: '2d', env_hash: 'b'.repeat(64), integrity_state: 'ok', integrity_hash: expectedIntegrityHash(nonce, 'ok')
  };
  const result = validateBrowserSignals(params, { nonce, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' });
  assert.ok(!result.reasons.includes('signal_version_invalid'));
  const sig = result.riskSignals.find(s => s.code === 'honeypot_decoy_sdk');
  assert.equal(sig.points, 80);
  const exposed = JSON.stringify(publicSignals(result.riskSignals));
  assert.ok(!/honeypot|decoy/i.test(exposed));
});

function solvePowSync(challenge, difficulty = 2, salt = '') {
  const prefix = '0'.repeat(difficulty);
  let counter = 0;
  while (true) {
    const hash = crypto.createHash('sha256').update(`${challenge}:${salt}${counter}`).digest('hex');
    if (hash.startsWith(prefix)) return String(counter);
    counter += 1;
  }
}

function makeOpaqueSignals(nonce, signalVersion = '2') {
  return {
    s0: `hw_${'1'.repeat(20)}`,
    s1: '1'.repeat(64),
    s2: '2'.repeat(64),
    s3: 'nvidia geforce rtx 3060',
    s4: `gpu_${'3'.repeat(16)}`,
    s5: `cpu_${'4'.repeat(16)}`,
    s6: '1920x1080',
    s7: 8,
    s8: 'Win32',
    s9: '124.04347',
    s10: '16384_16384_4096_1024',
    s11: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)',
    s12: 30,
    s13: '5'.repeat(64),
    s14: 'ok',
    s15: 'segoe_ui,calibri',
    s16: '0.0500',
    s17: signalVersion,
    s18: '6'.repeat(64),
    s19: 'UTC',
    s20: 0,
    s21: '7'.repeat(64),
    s22: 'ok',
    s23: expectedIntegrityHash(nonce, 'ok'),
    s24: '',
    s25: '0',
    s26: 'en-US',
    s27: 0
  };
}

test('Real SDK verifies normally, Decoy SDK is caught as honeypot_decoy_sdk, and decoy replay with signal_version 2 fails', async () => {
  const db = createDatabase(':memory:');
  const checkVpn = async () => false;
  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret: 'test-session-secret-123456',
    powDifficulty: 2
  });
  const app = createApp({ db, verificationService, checkVpn, adminSecret: 'admin-secret-xyz' });
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';

  try {
    const dev = await db.createDeveloper({ email: `decoy-${Date.now()}@example.com`, password: 'Password123!' });
    const apiKey = await db.createApiKey({ developerId: dev.id, siteName: 'Decoy Test', allowedOrigins: ['*'] });

    // 1. Real SDK ('2') decrypts and verifies normally
    const s1 = await db.createSession({ apiKeyId: apiKey.id, userId: 'user-real-1' });
    const init1 = await (await fetch(`${baseUrl}/api/verify/init?session=${s1.sessionId}`, { headers: { 'User-Agent': ua } })).json();
    const realPow = solvePowSync(init1.powChallenge, init1.powDifficulty, '');
    const realEnv = encryptTelemetryEnvelope({
      ...makeOpaqueSignals(init1.nonce, '2'),
      m5: init1.nonce,
      m6: realPow,
      m7: init1.deviceToken,
      m9: { b0: 12, b1: 3, b2: 4, b3: 15, b4: 1, b5: 0, b6: 1100 }
    }, init1.nonce, ENVELOPE_SALT);

    const realRes = await fetch(`${baseUrl}/api/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': ua },
      body: JSON.stringify(realEnv)
    });
    const realJson = await realRes.json();
    assert.equal(realRes.status, 200, JSON.stringify(realJson));
    assert.equal(realJson.success, true);
    assert.ok(realJson.verificationToken.startsWith('vtk_'));

    // 2. Decoy SDK ('2d' with decoy salt & decoy PoW salt) is caught cleanly as honeypot_decoy_sdk
    const s2 = await db.createSession({ apiKeyId: apiKey.id, userId: 'user-decoy-1' });
    const init2 = await (await fetch(`${baseUrl}/api/verify/init?session=${s2.sessionId}`, { headers: { 'User-Agent': ua } })).json();
    const decoyPow = solvePowSync(init2.powChallenge, init2.powDifficulty, DECOY_POW_SALT);
    const decoyEnv = encryptTelemetryEnvelope({
      ...makeOpaqueSignals(init2.nonce, '2d'),
      m5: init2.nonce,
      m6: decoyPow,
      m7: init2.deviceToken,
      m9: { b0: 12, b1: 3, b2: 4, b3: 15, b4: 1, b5: 0, b6: 1100 }
    }, init2.nonce, DECOY_ENVELOPE_SALT);

    const warnLogs = [];
    const origWarn = console.warn;
    console.warn = (...args) => warnLogs.push(args.join(' '));
    let decoyRes;
    let decoyJson;
    try {
      decoyRes = await fetch(`${baseUrl}/api/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': ua },
        body: JSON.stringify(decoyEnv)
      });
      decoyJson = await decoyRes.json();
    } finally {
      console.warn = origWarn;
    }
    assert.notEqual(decoyJson.code, 'INVALID_PAYLOAD_ENVELOPE');
    assert.ok(warnLogs.some(line => line.includes('[ASTERLYTH TELEMETRY]') && line.includes('honeypot_decoy_sdk')));
    const exposed = JSON.stringify(decoyJson);
    assert.ok(!/honeypot|decoy/i.test(exposed));

    // Verify service-level riskSignals masking for decoy SDK
    const s2b = await db.createSession({ apiKeyId: apiKey.id, userId: 'user-decoy-2' });
    const init2b = await (await fetch(`${baseUrl}/api/verify/init?session=${s2b.sessionId}`, { headers: { 'User-Agent': ua, 'Accept-Language': 'en-US' } })).json();
    const decoyPow2 = solvePowSync(init2b.powChallenge, init2b.powDifficulty, DECOY_POW_SALT);
    const decoyEnv2 = encryptTelemetryEnvelope({
      ...makeOpaqueSignals(init2b.nonce, '2d'),
      m5: init2b.nonce,
      m6: decoyPow2,
      m7: init2b.deviceToken,
      m9: { b0: 12, b1: 3, b2: 4, b3: 15, b4: 1, b5: 0, b6: 1100 }
    }, init2b.nonce, DECOY_ENVELOPE_SALT);
    const serviceResult = await verificationService.processVerification({ params: decoyEnv2, userAgent: ua, acceptLanguage: 'en-US', ipAddress: '127.0.0.1' });
    assert.ok(Array.isArray(serviceResult.result?.riskSignals), JSON.stringify(serviceResult));
    assert.ok(serviceResult.result.riskSignals.some(s => s.code === 'browser_integrity_anomaly' && s.points === 80));
    assert.ok(!/honeypot|decoy/i.test(JSON.stringify(serviceResult.result.riskSignals)));

    // 3. Attacker replaying decoy's salt/PoW logic with signal_version: '2' still fails verification
    const s3 = await db.createSession({ apiKeyId: apiKey.id, userId: 'user-replay-1' });
    const init3 = await (await fetch(`${baseUrl}/api/verify/init?session=${s3.sessionId}`, { headers: { 'User-Agent': ua } })).json();
    const replayPow = solvePowSync(init3.powChallenge, init3.powDifficulty, DECOY_POW_SALT);
    const replayEnv = encryptTelemetryEnvelope({
      ...makeOpaqueSignals(init3.nonce, '2'),
      m5: init3.nonce,
      m6: replayPow,
      m7: init3.deviceToken,
      m9: { b0: 12, b1: 3, b2: 4, b3: 15, b4: 1, b5: 0, b6: 1100 }
    }, init3.nonce, DECOY_ENVELOPE_SALT);

    const replayRes = await fetch(`${baseUrl}/api/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': ua },
      body: JSON.stringify(replayEnv)
    });
    const replayJson = await replayRes.json();
    assert.equal(replayRes.status, 403);
    assert.equal(replayJson.success, false);
    assert.equal(replayJson.code, 'POW_INVALID');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('ENVELOPE_SALT uses process.env.ENVELOPE_SALT when set, falls back in development, and throws in production if unset', () => {
  const prevSalt = process.env.ENVELOPE_SALT;
  const prevNodeEnv = process.env.NODE_ENV;
  try {
    delete process.env.ENVELOPE_SALT;
    process.env.NODE_ENV = 'development';
    assert.equal(getEnvelopeSalt(), ENVELOPE_SALT);

    process.env.NODE_ENV = 'production';
    assert.throws(() => getEnvelopeSalt(), /ENVELOPE_SALT is required in production/);

    process.env.ENVELOPE_SALT = 'custom-prod-salt-value:';
    assert.equal(getEnvelopeSalt(), 'custom-prod-salt-value:');

    const nonce = 'nonce-env-salt-test-1234567890';
    const env = encryptTelemetryEnvelope({ s17: '2', m5: nonce }, nonce);
    const meta = decryptTelemetryEnvelopeWithMeta(env.d, env.s);
    assert.equal(meta.isDecoySalt, false);
    assert.equal(meta.payload.s17, '2');

    delete process.env.ENVELOPE_SALT;
    process.env.NODE_ENV = 'development';
    assert.equal(decryptTelemetryEnvelopeWithMeta(env.d, env.s), null);
  } finally {
    if (prevSalt === undefined) delete process.env.ENVELOPE_SALT;
    else process.env.ENVELOPE_SALT = prevSalt;
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
  }
});
