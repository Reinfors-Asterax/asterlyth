const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const esbuild = require('esbuild');

const { createDatabase } = require('../src/database/db');
const { createVerificationService } = require('../src/services/verificationService');
const { createApp } = require('../src/server/app');
const { validateBrowserSignals, expectedIntegrityHash } = require('../src/services/browserSignalValidation');
const {
  encryptTelemetryEnvelope,
  decryptTelemetryEnvelope,
  decryptTelemetryEnvelopeWithMeta
} = require('../src/config/telemetryKeys');
const { loadEnv } = require('../src/config/loadEnv');
const { DEFAULT_STREAM_KEY, OPCODE_NAMES } = require('../src/shared/vmEngine');
const sdkSource = require('../src/sdk/asterlyth');

function solvePowSync(challenge, difficulty = 2) {
  const prefix = '0'.repeat(difficulty);
  let counter = 0;
  while (true) {
    const hash = crypto.createHash('sha256').update(`${challenge}:${counter}`).digest('hex');
    if (hash.startsWith(prefix)) return String(counter);
    counter += 1;
  }
}

function makeOpaqueSignals(nonce, state = 'ok') {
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
    s17: '2',
    s18: '6'.repeat(64),
    s19: 'UTC',
    s20: 0,
    s21: '7'.repeat(64),
    s22: state,
    s23: expectedIntegrityHash(nonce, state),
    s24: '',
    s25: '0'
  };
}

test('Public SDK exports retain their existing names and signatures', () => {
  const expectedArities = {
    digest: 1,
    solvePoW: 1,
    collectSignals: 1,
    packPayload: 0,
    encryptEnvelope: 2,
    verify: 0,
    blindUserId: 2,
    render: 1,
    openModal: 0
  };
  assert.deepEqual(Object.keys(sdkSource).sort(), Object.keys(expectedArities).sort());
  for (const [name, arity] of Object.entries(expectedArities)) {
    assert.equal(typeof sdkSource[name], 'function');
    assert.equal(sdkSource[name].length, arity);
  }
});

test('Polymorphic SDK build output is obfuscated and exposes encryptEnvelope + packPayload', () => {
  const builtPath = path.join(__dirname, '..', 'public', 'sdk', 'asterlyth.js');
  assert.equal(fs.existsSync(builtPath), true, 'Run npm run build before running tests');
  const bundles = [
    { file: builtPath, streamKeys: [DEFAULT_STREAM_KEY] },
    {
      file: path.join(__dirname, '..', 'public', 'sdk', 'asterlyth-decoy.js'),
      streamKeys: [DEFAULT_STREAM_KEY]
    }
  ];
  const poolPath = path.join(__dirname, '..', 'public', 'sdk', 'pool');
  const manifestPath = path.join(poolPath, 'pool-manifest.json');
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    for (const { slot, streamKey } of manifest.slots) {
      bundles.push({
        file: path.join(poolPath, `asterlyth-${slot}.js`),
        streamKeys: [streamKey]
      });
      if (slot < manifest.decoyPoolSize) {
        bundles.push({
          file: path.join(poolPath, `asterlyth-decoy-${slot}.js`),
          streamKeys: [streamKey]
        });
      }
    }
  }

  let code = '';
  for (const [index, bundle] of bundles.entries()) {
    const bundleCode = fs.readFileSync(bundle.file, 'utf8');
    if (index === 0) code = bundleCode;
    assert.doesNotMatch(bundleCode, /function\s+(?:verify|runVm|encryptEnvelope|packPayload)\s*\(/);
    for (const leaked of [
      'hardware_hash',
      'webgl_renderer',
      'integrity_state',
      'csrf_nonce',
      'pow_solution',
      'self.onmessage',
      '__ASTERLYTH_OPCODE_MAP__',
      '__ASTERLYTH_STREAM_KEY__',
      '__ASTERLYTH_POW_WORKER_CODE__'
    ]) {
      assert.equal(bundleCode.includes(leaked), false, `Obfuscated bundle should not expose ${leaked}`);
    }
    for (const opcodeName of OPCODE_NAMES) {
      assert.equal(
        new RegExp(`\\b${opcodeName}\\b`).test(bundleCode),
        false,
        `Obfuscated bundle should not expose ${opcodeName}`
      );
    }
    for (const streamKey of bundle.streamKeys) {
      assert.equal(bundleCode.includes(streamKey), false);
    }
    assert.doesNotMatch(bundleCode, /while\s*\(\s*!!\[\]\s*\)/);
    assert.match(bundleCode, /for\s*\(\s*;\s*;\s*\)/);
  }

  const sandbox = {
    window: {},
    globalThis: null,
    TextEncoder,
    Uint8Array,
    Array,
    Math,
    Date,
    Promise,
    crypto: crypto.webcrypto,
    btoa: str => Buffer.from(str, 'binary').toString('base64')
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox);
  const generatedApi = sandbox.window.AsterlythVerify;
  assert.deepEqual(
    Object.keys(generatedApi).sort(),
    ['blindUserId', 'collectSignals', 'digest', 'encryptEnvelope', 'openModal', 'packPayload', 'render', 'solvePoW', 'verify']
  );
  assert.equal(typeof generatedApi.encryptEnvelope, 'function');
  assert.equal(typeof generatedApi.packPayload, 'function');
});

test('Public-key encrypted envelope round-trips between WebCrypto and Node crypto and rejects tampering', async () => {
  const keyPair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const publicKey = keyPair.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const privateKey = keyPair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  const build = await esbuild.build({
    entryPoints: [path.join(__dirname, '..', 'src', 'sdk', 'asterlyth.js')],
    bundle: true,
    write: false,
    platform: 'browser',
    target: ['es2018'],
    legalComments: 'none',
    define: {
      __ASTERLYTH_SIGNAL_VERSION__: JSON.stringify('2'),
      __ASTERLYTH_ENVELOPE_SALT__: JSON.stringify('legacy-test-salt'),
      __ASTERLYTH_ENVELOPE_PUBLIC_KEY__: JSON.stringify(publicKey),
      __ASTERLYTH_POW_SALT__: JSON.stringify(''),
      __ASTERLYTH_BUILD_SLOT__: '0',
      __ASTERLYTH_KEY_A__: JSON.stringify(DEFAULT_STREAM_KEY),
      __ASTERLYTH_KEY_B__: JSON.stringify(''),
      __ASTERLYTH_POW_WORKER_CODE__: JSON.stringify('')
    }
  });
  const code = build.outputFiles[0].text;
  const sandbox = {
    window: {},
    globalThis: null,
    TextEncoder,
    Uint8Array,
    Array,
    Math,
    Date,
    Promise,
    crypto: crypto.webcrypto,
    atob: str => Buffer.from(str, 'base64').toString('binary'),
    btoa: str => Buffer.from(str, 'binary').toString('base64')
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox);

  const nonce = 'test-nonce.signature';
  const packed = sandbox.window.AsterlythVerify.packPayload({
    signals: makeOpaqueSignals(nonce),
    csrfNonce: nonce,
    powSolution: '42',
    behavior: { b0: 10, b1: 2, b2: 3, b3: 12, b4: 1, b5: 0, b6: 900 }
  });
  const envelope = await sandbox.window.AsterlythVerify.encryptEnvelope(packed, nonce);
  assert.match(envelope.d, /^v2\./);
  assert.deepEqual(Object.keys(envelope).sort(), ['d', 's']);
  assert.equal(envelope.s, nonce);

  const prevPrivateKey = process.env.ENVELOPE_PRIVATE_KEY;
  const prevSalt = process.env.ENVELOPE_SALT;
  const prevNodeEnv = process.env.NODE_ENV;
  process.env.ENVELOPE_PRIVATE_KEY = privateKey;
  try {
    loadEnv();
    const meta = decryptTelemetryEnvelopeWithMeta(envelope.d, envelope.s);
    assert.equal(meta.isDecoySalt, false);
    const decrypted = decryptTelemetryEnvelope(envelope.d, envelope.s);
    assert.equal(decrypted.s0, packed.s0);
    assert.equal(decrypted.m6, '42');

    const tampered = `${envelope.d.slice(0, -2)}AA`;
    assert.equal(decryptTelemetryEnvelopeWithMeta(tampered, envelope.s), null);
    assert.equal(decryptTelemetryEnvelopeWithMeta(envelope.d, 'wrong-nonce'), null);
  } finally {
    if (prevPrivateKey === undefined) delete process.env.ENVELOPE_PRIVATE_KEY;
    else process.env.ENVELOPE_PRIVATE_KEY = prevPrivateKey;
    if (prevSalt === undefined) delete process.env.ENVELOPE_SALT;
    else process.env.ENVELOPE_SALT = prevSalt;
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
  }
});

test('/api/verify/init and /api/verify decrypt { d, s } envelope end-to-end and reject tampered envelopes', async () => {
  const dbPath = path.join(os.tmpdir(), `asterlyth-env-${Date.now()}-${Math.random().toString(16).slice(2)}.sqlite`);
  const db = await createDatabase({ dbType: 'sqlite', sqlitePath: dbPath });
  const verificationService = createVerificationService({
    db,
    hmacSecret: 'test-hmac-secret',
    checkVpn: async () => ({ blocked: false })
  });
  const app = createApp({ db, verificationService });
  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const dev = await db.createDeveloper({ email: `env-${Date.now()}@example.com`, password: 'Password123!' });
    const apiKey = await db.createApiKey({ developerId: dev.id, siteName: 'Envelope Test', allowedOrigins: ['*'] });
    const session = await db.createSession({ apiKeyId: apiKey.id, userId: 'user-env-1' });

    const initRes = await fetch(`${baseUrl}/api/verify/init?session=${session.sessionId}`);
    assert.equal(initRes.status, 200);
    const ctx = await initRes.json();
    assert.ok(ctx.nonce);

    const pow = solvePowSync(ctx.powChallenge, ctx.powDifficulty);
    const badEnvelope = encryptTelemetryEnvelope({
      ...makeOpaqueSignals(ctx.nonce),
      m5: ctx.nonce,
      m6: pow,
      m7: ctx.deviceToken
    }, ctx.nonce);
    badEnvelope.d = `${badEnvelope.d.slice(0, -3)}XYZ`;

    const badRes = await fetch(`${baseUrl}/api/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(badEnvelope)
    });
    assert.equal(badRes.status, 403);
    const badJson = await badRes.json();
    assert.equal(badJson.code, 'INVALID_PAYLOAD_ENVELOPE');

    const goodEnvelope = encryptTelemetryEnvelope({
      ...makeOpaqueSignals(ctx.nonce),
      m5: ctx.nonce,
      m6: pow,
      m7: ctx.deviceToken,
      m9: { b0: 12, b1: 3, b2: 4, b3: 15, b4: 1, b5: 0, b6: 1100 }
    }, ctx.nonce);

    const goodRes = await fetch(`${baseUrl}/api/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(goodEnvelope)
    });
    const goodJson = await goodRes.json();
    assert.equal(goodRes.status, 200, JSON.stringify(goodJson));
    assert.equal(goodJson.success, true);
    assert.ok(goodJson.verificationToken.startsWith('vtk_'));
  } finally {
    server.close();
    if (db.close) await db.close();
    fs.rmSync(dbPath, { force: true });
  }
});

test('Silent anti-tamper webdriver descriptor and Function.prototype.toString proxy signals feed soft risk score', () => {
  const nonce = 'nonce-tamper';
  const baseParams = {
    fp: `hw_${'1'.repeat(20)}`,
    gpu_hash: `gpu_${'2'.repeat(16)}`,
    cpu_hash: `cpu_${'3'.repeat(16)}`,
    env_hash: '4'.repeat(64),
    screen: '1920x1080',
    signal_version: '2',
    canvas_hash: '5'.repeat(64),
    wasm_state: 'ok',
    font_profile: 'segoe_ui,calibri',
    timing_jitter: '0.0500',
    webgl_renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)',
    webgl_extensions: 30,
    plat: 'Win32',
    tz: 'UTC',
    tz_offset: 0
  };

  const singleState = 'tampered:webdriver_instance_descriptor';
  const singleRes = validateBrowserSignals({
    ...baseParams,
    integrity_state: singleState,
    integrity_hash: expectedIntegrityHash(nonce, singleState)
  }, { nonce, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0 Safari/537.36' });
  assert.equal(singleRes.valid, true);
  assert.ok(singleRes.riskSignals.some(s => s.code === 'browser_api_tampering'));
  assert.equal(singleRes.riskScore, 20);

  const compoundState = 'tampered:webdriver_instance_descriptor,webdriver_proto_descriptor,function_tostring_proxy';
  const compoundRes = validateBrowserSignals({
    ...baseParams,
    integrity_state: compoundState,
    integrity_hash: expectedIntegrityHash(nonce, compoundState)
  }, { nonce, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0 Safari/537.36' });
  assert.equal(compoundRes.valid, true);
  assert.equal(compoundRes.riskScore, 40);
});
