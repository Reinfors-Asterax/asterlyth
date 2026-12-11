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
  createChallengeService
} = require('../src/services/challengeService');
const { DEFAULT_OPCODE_MAP, DEFAULT_STREAM_KEY, decryptPayload, runVm } = require('../src/shared/vmEngine');
const { createApp, loadSdkPoolCache, selectSdkPoolBundle } = require('../src/server/app');

const noPoolDir = path.join(__dirname, '.vm-test-pool');
const poolManifest = path.join(__dirname, '../public/sdk/pool/pool-manifest.json');
const signals = ['device-fingerprint', 'render-hash', 'device-token', 'signed-nonce'];

function getVmSlot(slot) {
  if (!fs.existsSync(poolManifest)) {
    return { opcodeMap: DEFAULT_OPCODE_MAP, streamKey: DEFAULT_STREAM_KEY };
  }
  const manifest = JSON.parse(fs.readFileSync(poolManifest, 'utf8'));
  return manifest.slots.find(entry => entry.slot === slot) || {
    opcodeMap: DEFAULT_OPCODE_MAP,
    streamKey: DEFAULT_STREAM_KEY
  };
}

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
    assert.ok(instructions.length >= 16 && instructions.length <= 24);
    assert.notDeepEqual(instructions, secondInstructions);
    const firstProgram = await runVm(first.bytecode, first.constants, signals, {
      opcodeMap: vmSlot.opcodeMap,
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
    opcodeMap: DEFAULT_OPCODE_MAP,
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
  assert.ok(instructions.length >= 16 && instructions.length <= 24);
  const proof = await runVm(challenge.bytecode, challenge.constants, signals, {
    opcodeMap: DEFAULT_OPCODE_MAP,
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
    opcodeMap: DEFAULT_OPCODE_MAP,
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

  const ipBoundChallenge = await service.createChallenge({ nonce: signals[3], ...binding });
  const ipBoundProof = await runVm(ipBoundChallenge.bytecode, ipBoundChallenge.constants, signals, {
    opcodeMap: DEFAULT_OPCODE_MAP,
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
    opcodeMap: DEFAULT_OPCODE_MAP,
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
    opcodeMap: DEFAULT_OPCODE_MAP,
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
    opcodeMap: DEFAULT_OPCODE_MAP,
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

test('VM challenge expires after its single-use TTL', async () => {
  let time = 1000;
  const service = createChallengeService({ poolDir: noPoolDir, ttlMs: 60_000, now: () => time });
  const binding = { siteId: 'site-one', ipAddress: '127.0.0.1' };
  const challenge = await service.createChallenge({ nonce: signals[3], ...binding });
  const proof = await runVm(challenge.bytecode, challenge.constants, signals, {
    opcodeMap: DEFAULT_OPCODE_MAP,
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
      { opcodeMap: DEFAULT_OPCODE_MAP, streamKey: DEFAULT_STREAM_KEY }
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
