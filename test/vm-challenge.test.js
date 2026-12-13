const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const vm = require('node:vm');
const zlib = require('node:zlib');
const { createDatabase } = require('../src/database/db');
const { createVerificationService } = require('../src/services/verificationService');
const {
  MAX_ACTIVE_CHALLENGES,
  AUTO_ROTATE_COOLDOWN_MS,
  createChallengeService,
  generateProgram
} = require('../src/services/challengeService');
const {
  DEFAULT_STREAM_KEY,
  OPCODE_NAMES,
  syncSha256Hex,
  deriveSessionOpcodeMap,
  deriveSplitStreamKey,
  decryptPayload,
  runVm
} = require('../src/shared/vmEngine');
const { createApp, loadSdkPoolCache, selectSdkPoolBundle } = require('../src/server/app');

function loadClientVmEngine() {
  const context = vm.createContext({
    module: { exports: {} },
    crypto: crypto.webcrypto,
    TextEncoder,
    TextDecoder
  });
  const source = fs.readFileSync(path.join(__dirname, '../src/shared/vmEngine.js'), 'utf8');
  vm.runInContext(source, context);
  return { engine: context.module.exports, context };
}

const noPoolDir = path.join(__dirname, '.vm-test-pool');
const dataManifest = path.join(__dirname, '../data/sdk-pool/pool-manifest.json');
const poolManifest = fs.existsSync(dataManifest)
  ? dataManifest
  : path.join(__dirname, '../public/sdk/pool/pool-manifest.json');
const signals = ['device-fingerprint', 'render-hash', 'device-token', 'signed-nonce'];

test('syncSha256Hex matches Web Crypto SHA-256 for ASCII, Unicode, and block-boundary inputs', async () => {
  const { engine: clientEngine } = loadClientVmEngine();
  for (const value of ['', 'abc', 'Asterlyth 🛰️', 'x'.repeat(64), 'x'.repeat(129)]) {
    const expected = Buffer.from(await crypto.webcrypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(value)
    )).toString('hex');
    assert.equal(syncSha256Hex(value), expected);
    assert.equal(clientEngine.syncSha256Hex(value), expected);
  }
});

function getVmSlot(slot) {
  if (!fs.existsSync(poolManifest)) {
    return { streamKey: DEFAULT_STREAM_KEY };
  }
  const manifest = JSON.parse(fs.readFileSync(poolManifest, 'utf8'));
  return manifest.slots.find(entry => entry.slot === slot) || {
    streamKey: DEFAULT_STREAM_KEY
  };
}

test('session VM keys and opcode maps derive deterministically', async () => {
  const streamKey = 'ab'.repeat(32);
  const nonce = 'session-nonce';
  const firstMap = await deriveSessionOpcodeMap(streamKey, nonce);
  assert.deepEqual(firstMap, await deriveSessionOpcodeMap(streamKey, nonce));
  assert.notDeepEqual(firstMap, await deriveSessionOpcodeMap(streamKey, 'other-session-nonce'));
  assert.deepEqual(Object.keys(firstMap), OPCODE_NAMES);
  assert.equal(new Set(Object.values(firstMap)).size, OPCODE_NAMES.length);
  assert.ok(Object.values(firstMap).every(code => Number.isInteger(code) && code >= 1 && code <= 254));
  const emptyNonceMap = await deriveSessionOpcodeMap(streamKey, '');
  assert.deepEqual(emptyNonceMap, await deriveSessionOpcodeMap(streamKey, ''));
  assert.notDeepEqual(emptyNonceMap, Object.fromEntries(
    OPCODE_NAMES.map((name, index) => [name, index + 1])
  ));
  assert.equal(
    await deriveSplitStreamKey(streamKey, ''),
    streamKey
  );
  assert.equal(
    await deriveSplitStreamKey('part-a', 'part-b'),
    crypto.createHash('sha256').update('part-a:part-b').digest('hex')
  );
  assert.equal(await runVm(
    [
      [emptyNonceMap.LOAD_CONST, 0, 0],
      [emptyNonceMap.TAMPER_GATE, 1, 0],
      [emptyNonceMap.RET, 1]
    ],
    ['gate-value'],
    [],
    { opcodeMap: emptyNonceMap, isTampered: true }
  ), 'gate-value');
});

test('runtime invariant opcodes and conditional selection agree in server and client VMs', async () => {
  const { engine: clientEngine } = loadClientVmEngine();
  const nonce = 'runtime-invariant-nonce';
  const map = await deriveSessionOpcodeMap(DEFAULT_STREAM_KEY, nonce);
  const constants = [
    ['Math', 'PI'],
    ['Object', 'prototype', 'hasOwnProperty'],
    'native=',
    '2',
    '3'
  ];
  const bytecode = [
    [map.GET_PROP, 0, 0],
    [map.CHECK_NATIVE, 1, 1],
    [map.LOAD_CONST, 2, 2],
    [map.CONCAT, 3, 2, 1],
    [map.LOAD_CONST, 4, 3],
    [map.SELECT_REG, 5, 4, 0, 3],
    [map.LOAD_CONST, 4, 4],
    [map.SELECT_REG, 6, 4, 0, 3],
    [map.CONCAT, 7, 5, 6],
    [map.RET, 7]
  ];
  const options = { streamKey: DEFAULT_STREAM_KEY, sessionNonce: nonce };
  const serverResult = await runVm(bytecode, constants, [], options);
  const clientResult = await clientEngine.runVm(bytecode, constants, [], options);
  assert.equal(serverResult, '3.141592653589793native=1');
  assert.equal(clientResult, serverResult);
});

test('generated VM programs vary accumulator and branch register roles', () => {
  const invariants = [
    { op: 'CHECK_NATIVE', path: ['Math', 'imul'] },
    { op: 'GET_PROP', path: ['Number', 'MAX_SAFE_INTEGER'] },
    { op: 'CHECK_NATIVE', path: ['JSON', 'stringify'] }
  ];
  const seededRandom = seed => max => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % max;
  };
  const first = generateProgram(invariants, seededRandom(1));
  const second = generateProgram(invariants, seededRandom(2));
  const accumulator = program => program.find(instruction =>
    instruction.op === 'CONCAT' && instruction.a === 0 && instruction.b === 1
  ).dst;

  assert.notDeepEqual(first, second);
  assert.notEqual(accumulator(first), accumulator(second));
  for (const program of [first, second]) {
    assert.ok(program.length >= 25 && program.length <= 35);
    assert.ok(program.some(instruction => instruction.op === 'CHECK_NATIVE'));
    assert.ok(program.some(instruction => instruction.op === 'GET_PROP'));
    assert.ok(program.filter(instruction => instruction.op === 'SELECT_REG').length >= 2);
    assert.equal(program[program.length - 3].op, 'ADD_MOD');
    assert.equal(program[program.length - 2].op, 'HASH_SHA256');
    assert.equal(program[program.length - 1].op, 'RET');
  }
});

test('CHECK_NATIVE marks monkey-patched prototype methods as non-native', async () => {
  const { engine: clientEngine, context } = loadClientVmEngine();
  const opcodeMap = await deriveSessionOpcodeMap(DEFAULT_STREAM_KEY, 'native-check');
  const constants = [['Object', 'prototype', 'hasOwnProperty']];
  const bytecode = [
    [opcodeMap.CHECK_NATIVE, 0, 0],
    [opcodeMap.RET, 0]
  ];
  const options = { opcodeMap };
  assert.equal(await runVm(bytecode, constants, [], options), '1');
  const clientOpcodeMap = await clientEngine.deriveSessionOpcodeMap(DEFAULT_STREAM_KEY, 'native-check');
  assert.deepEqual({ ...clientOpcodeMap }, opcodeMap);
  assert.equal(await clientEngine.runVm(bytecode, constants, [], {
    opcodeMap: clientOpcodeMap
  }), '1');
  vm.runInContext('Object.prototype.hasOwnProperty = function () { return false; };', context);
  assert.equal(await clientEngine.runVm(bytecode, constants, [], {
    opcodeMap: clientOpcodeMap
  }), '0');
});

test('CHECK_NATIVE uses an optional clean-realm stringifier', async () => {
  const opcodeMap = await deriveSessionOpcodeMap(DEFAULT_STREAM_KEY, 'clean-stringifier');
  const constants = [['Object', 'prototype', 'hasOwnProperty']];
  const bytecode = [
    [opcodeMap.CHECK_NATIVE, 0, 0],
    [opcodeMap.RET, 0]
  ];
  const cleanStringifier = function () {
    return 'function hasOwnProperty() { [native code] }';
  };
  const hookedStringifier = function () {
    return 'function hasOwnProperty() { [hooked code] }';
  };
  assert.equal(await runVm(bytecode, constants, [], {
    opcodeMap,
    nativeToString: cleanStringifier
  }), '1');
  const { engine: clientEngine } = loadClientVmEngine();
  const clientOpcodeMap = await clientEngine.deriveSessionOpcodeMap(DEFAULT_STREAM_KEY, 'clean-stringifier');
  assert.deepEqual({ ...clientOpcodeMap }, opcodeMap);
  assert.equal(await clientEngine.runVm(bytecode, constants, [], {
    opcodeMap: clientOpcodeMap,
    nativeToString: cleanStringifier
  }), '1');
  assert.equal(await runVm(bytecode, constants, [], {
    opcodeMap,
    nativeToString: hookedStringifier
  }), '0');
});

test('gateway challenge endpoint emits distinct bytecode for consecutive requests', async () => {
  const db = createDatabase(':memory:');
  const checkVpn = async () => false;
  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret: 'test-vm-challenge-secret-1234567890',
    isProduction: false
  });
  const app = createApp({ db, verificationService, checkVpn, adminSecret: 'test-admin-secret' });
  const context = verificationService.createChallengeContext({
    apiKeyRecord: { id: 'site-vm-test', settings: { powEnabled: false } }
  });
  const server = await new Promise(resolve => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const request = () => fetch(`${baseUrl}/api/gateway/challenge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csrf_nonce: context.nonce })
    });
    const first = await (await request()).json();
    const second = await (await request()).json();
    assert.equal(first.success, true);
    assert.equal(second.success, true);
    assert.notDeepEqual(first.bytecode, second.bytecode);
    const vmSlot = getVmSlot(first.buildSlot);
    const instructions = await decryptPayload(first.bytecode, vmSlot.streamKey);
    const secondInstructions = await decryptPayload(second.bytecode, vmSlot.streamKey);
    assert.ok(instructions.length >= 25 && instructions.length <= 35);
    assert.notDeepEqual(instructions, secondInstructions);
    const firstProgram = await runVm(first.bytecode, first.constants, [
      signals[0],
      signals[1],
      signals[2],
      context.nonce
    ], {
      streamKey: vmSlot.streamKey
    });
    assert.ok(firstProgram);
  } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
  }
});

test('VM challenge proofs match server execution and reject tampering, alteration, and replay', async () => {
  const service = createChallengeService({ poolDir: noPoolDir });
  const binding = { siteId: 'site-one', ipAddress: '127.0.0.1', origin: 'https://shop.example' };
  const fallbackChallenge = await service.createChallenge({
    nonce: signals[3],
    buildSlot: -1,
    ...binding
  });
  assert.equal(fallbackChallenge.buildSlot, -1);
  const fallbackProof = await runVm(fallbackChallenge.bytecode, fallbackChallenge.constants, signals, {
    streamKey: DEFAULT_STREAM_KEY
  });
  assert.equal(await service.verify({
    challengeId: fallbackChallenge.challengeId,
    proof: fallbackProof,
    nonce: signals[3],
    signals,
    ...binding
  }), true);
  const challenge = await service.createChallenge({ nonce: signals[3], ...binding });
  const instructions = await decryptPayload(challenge.bytecode, DEFAULT_STREAM_KEY);
  assert.ok(instructions.length >= 25 && instructions.length <= 35);
  const invariantPaths = await decryptPayload(challenge.constants, DEFAULT_STREAM_KEY);
  const opcodeMap = await deriveSessionOpcodeMap(DEFAULT_STREAM_KEY, signals[3]);
  assert.ok(invariantPaths.length >= 4 && invariantPaths.length <= 5);
  assert.ok(instructions.some(([opcode]) => opcode === opcodeMap.GET_PROP));
  assert.ok(instructions.some(([opcode]) => opcode === opcodeMap.CHECK_NATIVE));
  assert.ok(instructions.some(([opcode]) => opcode === opcodeMap.SELECT_REG));
  const proof = await runVm(challenge.bytecode, challenge.constants, signals, {
    streamKey: DEFAULT_STREAM_KEY
  });

  assert.equal(await service.verify({
    challengeId: challenge.challengeId,
    proof,
    nonce: signals[3],
    signals,
    ...binding
  }), true);
  assert.equal(await service.verify({
    challengeId: challenge.challengeId,
    proof,
    nonce: signals[3],
    signals,
    ...binding
  }), false);

  const siteBoundChallenge = await service.createChallenge({ nonce: signals[3], ...binding });
  const siteBoundProof = await runVm(siteBoundChallenge.bytecode, siteBoundChallenge.constants, signals, {
    streamKey: DEFAULT_STREAM_KEY
  });
  assert.equal(await service.verify({
    challengeId: siteBoundChallenge.challengeId,
    proof: siteBoundProof,
    nonce: signals[3],
    signals,
    ...binding,
    siteId: 'site-two'
  }), false);

  const nonceBoundChallenge = await service.createChallenge({ nonce: signals[3], ...binding });
  const nonceBoundProof = await runVm(
    nonceBoundChallenge.bytecode,
    nonceBoundChallenge.constants,
    signals,
    { streamKey: DEFAULT_STREAM_KEY }
  );
  assert.equal(await service.verify({
    challengeId: nonceBoundChallenge.challengeId,
    proof: nonceBoundProof,
    nonce: 'altered-nonce',
    signals,
    ...binding
  }), false);

  const ipBoundChallenge = await service.createChallenge({ nonce: signals[3], ...binding });
  const ipBoundProof = await runVm(ipBoundChallenge.bytecode, ipBoundChallenge.constants, signals, {
    streamKey: DEFAULT_STREAM_KEY
  });
  assert.equal(await service.verify({
    challengeId: ipBoundChallenge.challengeId,
    proof: ipBoundProof,
    nonce: signals[3],
    signals,
    ...binding,
    ipAddress: '127.0.0.2'
  }), false);

  const originBoundChallenge = await service.createChallenge({ nonce: signals[3], ...binding });
  const originBoundProof = await runVm(originBoundChallenge.bytecode, originBoundChallenge.constants, signals, {
    streamKey: DEFAULT_STREAM_KEY
  });
  assert.equal(await service.verify({
    challengeId: originBoundChallenge.challengeId,
    proof: originBoundProof,
    nonce: signals[3],
    signals,
    ...binding,
    origin: 'https://other.example'
  }), false);

  const tamperedChallenge = await service.createChallenge({ nonce: signals[3], ...binding });
  const tamperedProof = await runVm(tamperedChallenge.bytecode, tamperedChallenge.constants, signals, {
    streamKey: DEFAULT_STREAM_KEY,
    isTampered: true
  });
  assert.equal(await service.verify({
    challengeId: tamperedChallenge.challengeId,
    proof: tamperedProof,
    nonce: signals[3],
    signals,
    ...binding
  }), false);

  const alteredChallenge = await service.createChallenge({ nonce: signals[3], ...binding });
  const validProof = await runVm(alteredChallenge.bytecode, alteredChallenge.constants, signals, {
    streamKey: DEFAULT_STREAM_KEY
  });
  assert.equal(await service.verify({
    challengeId: alteredChallenge.challengeId,
    proof: `${validProof}x`,
    nonce: signals[3],
    signals,
    ...binding
  }), false);
});

test('VM proof rejects changes to inputs bound into the signal digest', async () => {
  const service = createChallengeService({ poolDir: noPoolDir });
  const binding = { siteId: 'site-one', ipAddress: '127.0.0.1' };
  const boundPayload = {
    signals: { s0: 'hardware-a', s1: 'render-a' },
    behavior: { b0: 12, p0: 12, p1: 1.25 }
  };
  const signalDigest = syncSha256Hex(JSON.stringify(boundPayload));
  const vmSignals = [signalDigest, 'render-hash', 'device-token', signals[3]];
  const challenge = await service.createChallenge({ nonce: signals[3], ...binding });
  const proof = await runVm(challenge.bytecode, challenge.constants, vmSignals, {
    streamKey: DEFAULT_STREAM_KEY
  });
  const alteredPayload = {
    signals: { ...boundPayload.signals, s0: 'hardware-b' },
    behavior: boundPayload.behavior
  };
  const alteredSignals = [
    syncSha256Hex(JSON.stringify(alteredPayload)),
    ...vmSignals.slice(1)
  ];

  assert.equal(await service.verify({
    challengeId: challenge.challengeId,
    proof,
    nonce: signals[3],
    signals: alteredSignals,
    ...binding
  }), false);
});

test('VM challenge expires after its single-use TTL', async () => {
  let time = 1000;
  const service = createChallengeService({ poolDir: noPoolDir, ttlMs: 60_000, now: () => time });
  const binding = { siteId: 'site-one', ipAddress: '127.0.0.1' };
  const challenge = await service.createChallenge({ nonce: signals[3], ...binding });
  const proof = await runVm(challenge.bytecode, challenge.constants, signals, {
    streamKey: DEFAULT_STREAM_KEY
  });
  time += 60_000;

  assert.equal(await service.verify({
    challengeId: challenge.challengeId,
    proof,
    nonce: signals[3],
    signals,
    ...binding
  }), false);
});

test('VM challenge store caps active entries and prunes expired records', async () => {
  let time = 1000;
  const service = createChallengeService({
    poolDir: noPoolDir,
    ttlMs: 60_000,
    now: () => time,
    maxActiveChallenges: 3
  });
  const binding = { siteId: 'site-one', ipAddress: '127.0.0.1' };
  const issued = [];
  for (let i = 0; i < 4; i += 1) {
    issued.push(await service.createChallenge({ nonce: `nonce-${i}`, ...binding }));
  }
  assert.equal(MAX_ACTIVE_CHALLENGES, 10_000);
  assert.equal(service.getActiveCount(), 3);
  assert.equal(await service.verify({
    challengeId: issued[0].challengeId,
    proof: '0'.repeat(64),
    nonce: 'nonce-0',
    signals,
    ...binding
  }), false);

  time += 60_000;
  await service.createChallenge({ nonce: 'fresh-nonce', ...binding });
  assert.equal(service.getActiveCount(), 1);
});

test('SDK pool cache maps twelve real slots onto three decoy bundles', () => {
  const fixturePoolDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asterlyth-sdk-pool-'));
  try {
    const slots = Array.from({ length: 12 }, (_value, slot) => ({ slot }));
    fs.writeFileSync(
      path.join(fixturePoolDir, 'pool-manifest.json'),
      JSON.stringify({ slots, decoyPoolSize: 3 })
    );
    for (let slot = 0; slot < 12; slot += 1) {
      fs.writeFileSync(path.join(fixturePoolDir, `asterlyth-${slot}.js`), `real-${slot}`);
    }
    for (let slot = 0; slot < 3; slot += 1) {
      fs.writeFileSync(path.join(fixturePoolDir, `asterlyth-decoy-${slot}.js`), `decoy-${slot}`);
    }

    const pool = loadSdkPoolCache(fixturePoolDir);
    assert.equal(pool.manifest.slots.length, 12);
    assert.equal(pool.manifest.decoyPoolSize, 3);
    assert.equal(Array.from(pool.bundles.values()).filter(bundle => bundle.decoy).length, 3);
    assert.equal(
      zlib.gunzipSync(selectSdkPoolBundle(pool, 11, false)).toString('utf8'),
      'real-11'
    );
    assert.equal(
      zlib.gunzipSync(selectSdkPoolBundle(pool, 11, true)).toString('utf8'),
      'decoy-2'
    );
  } finally {
    fs.rmSync(fixturePoolDir, { recursive: true, force: true });
  }
});

test('security signal bursts trigger one SDK rotation per cooldown window', () => {
  let time = 0;
  const rotations = [];
  const service = createChallengeService({
    poolDir: noPoolDir,
    now: () => time,
    autoRotateBurstThreshold: 2,
    isProduction: () => true,
    onAutoRotate: details => rotations.push(details),
    logSecurity: () => {}
  });

  assert.equal(service.recordSecuritySignal('VM_PROOF_INVALID').triggered, false);
  assert.equal(service.recordSecuritySignal('honeypot_decoy_sdk').triggered, true);
  assert.equal(rotations.length, 1);

  time += 60_000;
  service.recordSecuritySignal('UNAUTHORIZED_ORIGIN_CHALLENGE');
  assert.equal(service.recordSecuritySignal('VM_PROOF_INVALID').triggered, false);
  assert.equal(rotations.length, 1);

  time = AUTO_ROTATE_COOLDOWN_MS - 1;
  assert.equal(service.recordSecuritySignal('VM_PROOF_INVALID').triggered, false);
  assert.equal(service.recordSecuritySignal('honeypot_decoy_sdk').triggered, false);
  assert.equal(rotations.length, 1);

  time = AUTO_ROTATE_COOLDOWN_MS;
  assert.equal(service.recordSecuritySignal('VM_PROOF_INVALID').triggered, true);
  assert.equal(rotations.length, 2);
});

test('100 challenge creations and VM proof executions stay below 250ms', async () => {
  const service = createChallengeService({ poolDir: noPoolDir });
  const startedAt = performance.now();
  for (let i = 0; i < 100; i += 1) {
    const nonce = `benchmark-${i}`;
    const challenge = await service.createChallenge({
      nonce,
      siteId: 'benchmark-site',
      ipAddress: '127.0.0.1'
    });
    await runVm(
      challenge.bytecode,
      challenge.constants,
      [signals[0], signals[1], signals[2], nonce],
      { streamKey: DEFAULT_STREAM_KEY }
    );
  }
  const elapsedMs = performance.now() - startedAt;
  assert.ok(elapsedMs < 250, `100 challenge executions took ${elapsedMs.toFixed(1)}ms`);
});

test('production browser verification requires a VM proof and reports rejection as blocked', async () => {
  const db = createDatabase(':memory:');
  const verificationService = createVerificationService({
    db,
    checkVpn: async () => false,
    sessionSecret: 'test-vm-production-secret-1234567890',
    isProduction: true
  });
  const context = verificationService.createChallengeContext({
    apiKeyRecord: { id: 'api-vm-test', settings: { powEnabled: false } }
  });
  const missingSignalContext = verificationService.createChallengeContext({
    apiKeyRecord: { id: 'api-vm-test', settings: { powEnabled: false } }
  });

  try {
    const outcome = await verificationService.processVerification({
      params: { csrf_nonce: context.nonce, signal_version: '2' },
      userAgent: 'Mozilla/5.0'
    });
    assert.equal(outcome.status, 'blocked');
    assert.equal(outcome.tampered, true);
    assert.equal(outcome.code, 'VM_PROOF_INVALID');
    const missingSignalOutcome = await verificationService.processVerification({
      params: { csrf_nonce: missingSignalContext.nonce },
      userAgent: 'Mozilla/5.0'
    });
    assert.equal(missingSignalOutcome.code, 'VM_PROOF_INVALID');
  } finally {
    db.close();
  }
});

test('SDK handles missing WebCrypto locally and requires it for HTTPS verification', async () => {
  const sdkSource = fs.readFileSync(path.join(__dirname, '../src/sdk/asterlyth.js'), 'utf8');
  const noSubtleCrypto = { getRandomValues: crypto.getRandomValues.bind(crypto) };
  const ctx = vm.createContext({
    module: { exports: {} },
    URL,
    window: { location: { href: 'http://localhost:4000/' } },
    require: () => require('../src/shared/vmEngine')
  });
  Object.defineProperty(ctx, 'crypto', { value: noSubtleCrypto, configurable: true });
  ctx.window.crypto = noSubtleCrypto;
  assert.equal(ctx.crypto.subtle, undefined);
  assert.equal(ctx.window.crypto.subtle, undefined);
  vm.runInContext(sdkSource, ctx);

  const localResult = await ctx.module.exports.verify({ baseUrl: 'http://localhost:3000' });
  assert.equal(localResult.code, 'WEBCRYPTO_UNAVAILABLE');
  await assert.rejects(
    ctx.module.exports.verify({ baseUrl: 'https://verify.example' }),
    /Web Crypto is required for HTTPS verification/
  );
});
