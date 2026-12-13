'use strict';

const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { normalizeIp } = require('../shared/ipUtils');
const {
  DEFAULT_STREAM_KEY,
  deriveSessionOpcodeMap,
  syncSha256Hex,
  xorHex,
  runVm
} = require('../shared/vmEngine');
const OPERATIONS = ['XOR_REG', 'ADD_MOD', 'ROTL_HEX', 'CONCAT', 'HASH_SHA256'];
const RUNTIME_INVARIANT_PATHS = [
  { op: 'CHECK_NATIVE', path: ['Function', 'prototype', 'toString'] },
  { op: 'CHECK_NATIVE', path: ['Object', 'prototype', 'hasOwnProperty'] },
  { op: 'CHECK_NATIVE', path: ['Uint8Array', 'from'] },
  { op: 'CHECK_NATIVE', path: ['Math', 'imul'] },
  { op: 'CHECK_NATIVE', path: ['JSON', 'stringify'] },
  { op: 'GET_PROP', path: ['Uint8Array', 'BYTES_PER_ELEMENT'] },
  { op: 'GET_PROP', path: ['Number', 'MAX_SAFE_INTEGER'] }
];
const MAX_ACTIVE_CHALLENGES = 10_000;
const EXPIRY_PRUNE_BATCH_SIZE = 256;
const AUTO_ROTATE_WINDOW_MS = 10 * 60 * 1000;
const AUTO_ROTATE_COOLDOWN_MS = 30 * 60 * 1000;
const AUTO_ROTATE_LOCK_STALE_MS = 15 * 60 * 1000;
const DEFAULT_AUTO_ROTATE_BURST_THRESHOLD = 25;
const MAX_AUTO_ROTATE_BURST_THRESHOLD = 10_000;
const SECURITY_SIGNAL_TYPES = [
  'VM_PROOF_INVALID',
  'honeypot_decoy_sdk',
  'UNAUTHORIZED_ORIGIN_CHALLENGE'
];

function resolveAutoRotateThreshold(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0
    ? Math.min(parsed, MAX_AUTO_ROTATE_BURST_THRESHOLD)
    : DEFAULT_AUTO_ROTATE_BURST_THRESHOLD;
}

function acquireRotationLock(lockFile, now = Date.now) {
  fs.mkdirSync(path.dirname(lockFile), { recursive: true });

  const createLock = () => {
    const token = crypto.randomBytes(16).toString('hex');
    const fd = fs.openSync(lockFile, 'wx', 0o600);
    try {
      fs.writeFileSync(fd, token, 'utf8');
    } catch (error) {
      try {
        fs.unlinkSync(lockFile);
      } catch (cleanupError) {
        if (cleanupError.code !== 'ENOENT') {
          console.error('[ASTERLYTH SECURITY]', JSON.stringify({
            event: 'auto_rotate_lock_cleanup_failed',
            error: cleanupError.message
          }));
        }
      }
      throw error;
    } finally {
      fs.closeSync(fd);
    }
    return () => {
      try {
        if (fs.readFileSync(lockFile, 'utf8') === token) fs.unlinkSync(lockFile);
      } catch (error) {
        if (error.code !== 'ENOENT') {
          console.error('[ASTERLYTH SECURITY]', JSON.stringify({
            event: 'auto_rotate_lock_cleanup_failed',
            error: error.message
          }));
        }
      }
    };
  };

  try {
    return createLock();
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }

  let stat;
  try {
    stat = fs.statSync(lockFile);
  } catch (error) {
    if (error.code === 'ENOENT') return createLock();
    throw error;
  }
  if (!stat.isFile() || now() - stat.mtimeMs <= AUTO_ROTATE_LOCK_STALE_MS) return null;
  fs.unlinkSync(lockFile);
  try {
    return createLock();
  } catch (error) {
    if (error.code === 'EEXIST') return null;
    throw error;
  }
}

function spawnSdkRotation() {
  const rootDir = path.resolve(__dirname, '../..');
  const lockFile = path.join(rootDir, 'public', 'sdk', '.rotate.lock');
  const releaseLock = acquireRotationLock(lockFile);
  if (!releaseLock) return false;

  try {
    const child = spawn(process.execPath, [
      path.join(rootDir, 'scripts', 'build-sdk.js'),
      '--production'
    ], {
      cwd: rootDir,
      detached: true,
      stdio: 'ignore'
    });
    child.once('exit', releaseLock);
    child.once('error', releaseLock);
    child.unref();
    return { child, releaseLock };
  } catch (error) {
    releaseLock();
    throw error;
  }
}

function randomInt(max) {
  return crypto.randomInt(0, max);
}

function selectRuntimeInvariantPaths() {
  const candidates = RUNTIME_INVARIANT_PATHS.slice();
  const selected = ['CHECK_NATIVE', 'GET_PROP'].map(op => {
    const matching = candidates.filter(candidate => candidate.op === op);
    const candidate = matching[randomInt(matching.length)];
    const { path } = candidate;
    candidates.splice(candidates.indexOf(candidate), 1);
    return { op, path: path.slice() };
  });
  if (randomInt(2) > 0) {
    const { op, path } = candidates[randomInt(candidates.length)];
    selected.push({ op, path: path.slice() });
  }
  return selected;
}

function encodeProgram(program, opcodeMap) {
  return program.map(({ op, ...operands }) => {
    const code = opcodeMap[op];
    if (!Number.isInteger(code)) throw new TypeError(`Missing VM opcode: ${op}`);
    return [code, ...Object.values(operands)];
  });
}

function generateProgram(invariantPaths = selectRuntimeInvariantPaths(), random = randomInt) {
  const program = [];
  for (let signalIdx = 0; signalIdx < 4; signalIdx += 1) {
    program.push({ op: 'LOAD_SIGNAL', dst: signalIdx, signalIdx });
  }
  const accumulator = random(2) === 0 ? 6 : 7;
  const seedA = random(2) === 0 ? 4 : 5;
  const seedB = seedA === 4 ? 5 : 4;
  program.push({ op: 'LOAD_CONST', dst: seedA, constIdx: 0 });
  program.push({ op: 'LOAD_CONST', dst: seedB, constIdx: 1 });
  program.push({ op: 'CONCAT', dst: accumulator, a: 0, b: 1 });

  const operationCount = random(6) + 7;
  for (let i = 0; i < operationCount; i += 1) {
    const op = OPERATIONS[random(OPERATIONS.length)];
    if (op === 'ROTL_HEX' || op === 'HASH_SHA256') {
      program.push(op === 'ROTL_HEX'
        ? { op, dst: accumulator, src: accumulator, shift: random(32) + 1 }
        : { op, dst: accumulator, src: accumulator });
    } else {
      program.push({ op, dst: accumulator, a: accumulator, b: random(6) });
    }
  }

  const invariantOffset = random(2);
  for (let index = 0; index < invariantPaths.length; index += 1) {
    const { op } = invariantPaths[index];
    const dst = (index + invariantOffset) % 2 === 0 ? seedA : seedB;
    program.push({ op, dst, constIdx: index + 2 });
    program.push({ op: 'CONCAT', dst: accumulator, a: accumulator, b: dst });
  }

  const conditionRegister = random(3) + 1;
  const selectedRegister = random(2) === 0 ? seedA : seedB;
  program.push({ op: 'ADD_MOD', dst: seedA, a: seedA, b: seedB });
  program.push({ op: 'XOR_REG', dst: seedB, a: seedB, b: conditionRegister });
  program.push({
    op: 'SELECT_REG',
    dst: selectedRegister,
    condReg: conditionRegister,
    trueReg: seedA,
    falseReg: seedB
  });
  program.push({ op: 'CONCAT', dst: accumulator, a: accumulator, b: selectedRegister });
  let secondaryCondition = random(3) + 1;
  if (secondaryCondition === conditionRegister) {
    secondaryCondition = (secondaryCondition % 3) + 1;
  }
  program.push({
    op: 'SELECT_REG',
    dst: seedB,
    condReg: secondaryCondition,
    trueReg: accumulator,
    falseReg: seedA
  });
  program.push({ op: 'CONCAT', dst: accumulator, a: accumulator, b: seedB });
  program.push({ op: 'ADD_MOD', dst: accumulator, a: accumulator, b: 0 });
  const outputRegister = random(2) === 0 ? seedA : seedB;
  program.push({ op: 'HASH_SHA256', dst: outputRegister, src: accumulator });
  program.push({ op: 'RET', src: outputRegister });
  return program;
}

function encryptPayload(payload, streamKey) {
  const iv = crypto.randomBytes(12);
  const key = Buffer.from(streamKey, 'hex');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(payload), 'utf8'),
    cipher.final()
  ]);
  return {
    iv: iv.toString('hex'),
    ciphertext: ciphertext.toString('hex'),
    tag: cipher.getAuthTag().toString('hex')
  };
}

function hashClientIp(ipAddress, key) {
  const cleanIp = normalizeIp(ipAddress);
  return cleanIp ? crypto.createHmac('sha256', key).update(cleanIp).digest('hex') : '';
}

function getOriginHost(origin) {
  const cleanOrigin = String(origin || '').trim();
  if (!cleanOrigin) return '';
  try {
    return new URL(cleanOrigin).host.toLowerCase();
  } catch {
    return null;
  }
}

const DEFAULT_POOL_DIR = path.resolve(__dirname, '../../public/sdk/pool');
const DEFAULT_POOL_MANIFEST_FILE = path.resolve(__dirname, '../../data/sdk-pool/pool-manifest.json');

function resolvePoolManifestFile(poolDir = DEFAULT_POOL_DIR) {
  const resolvedPoolDir = path.resolve(poolDir);
  if (resolvedPoolDir === DEFAULT_POOL_DIR && fs.existsSync(DEFAULT_POOL_MANIFEST_FILE)) {
    return DEFAULT_POOL_MANIFEST_FILE;
  }
  return path.join(resolvedPoolDir, 'pool-manifest.json');
}

function createChallengeService({
  poolDir = DEFAULT_POOL_DIR,
  ttlMs = 60_000,
  now = Date.now,
  maxActiveChallenges = MAX_ACTIVE_CHALLENGES,
  autoRotateBurstThreshold = resolveAutoRotateThreshold(process.env.AUTO_ROTATE_BURST_THRESHOLD),
  isProduction = () => process.env.NODE_ENV === 'production',
  onAutoRotate = spawnSdkRotation,
  logSecurity = message => console.warn(message)
} = {}) {
  const challenges = new Map();
  let pruneIterator = challenges.keys();
  const ipBindingKey = crypto.randomBytes(32);
  const activeLimit = Math.min(
    MAX_ACTIVE_CHALLENGES,
    Math.max(1, Math.floor(Number(maxActiveChallenges) || MAX_ACTIVE_CHALLENGES))
  );
  const manifestFile = resolvePoolManifestFile(poolDir);
  let cachedManifest = null;
  let cachedManifestMtimeMs = null;
  let cachedManifestSize = null;
  const rotateThreshold = resolveAutoRotateThreshold(autoRotateBurstThreshold);
  const signalQueues = new Map(SECURITY_SIGNAL_TYPES.map(type => [
    type,
    { timestamps: new Array(rotateThreshold), head: 0, size: 0 }
  ]));
  let isRotating = false;
  let lastRotationAt = -Infinity;

  function recordSecuritySignal(type, meta = {}) {
    const queue = signalQueues.get(type);
    if (!queue) return { accepted: false, triggered: false, count: 0 };

    const timestamp = now();
    const cutoff = timestamp - AUTO_ROTATE_WINDOW_MS;
    for (const entry of signalQueues.values()) {
      while (
        entry.size > 0 &&
        entry.timestamps[entry.head] <= cutoff
      ) {
        entry.head = (entry.head + 1) % rotateThreshold;
        entry.size -= 1;
      }
    }

    if (queue.size === rotateThreshold) {
      queue.head = (queue.head + 1) % rotateThreshold;
      queue.size -= 1;
    }
    queue.timestamps[(queue.head + queue.size) % rotateThreshold] = timestamp;
    queue.size += 1;

    const counts = Object.fromEntries(
      Array.from(signalQueues, ([signalType, entry]) => [signalType, entry.size])
    );
    const count = Object.values(counts).reduce((total, value) => total + value, 0);
    if (count < rotateThreshold || !isProduction()) {
      return { accepted: true, triggered: false, count, counts };
    }
    if (isRotating || timestamp - lastRotationAt < AUTO_ROTATE_COOLDOWN_MS) {
      return { accepted: true, triggered: false, count, counts, reason: 'cooldown' };
    }

    lastRotationAt = timestamp;
    isRotating = true;
    const siteId = String(meta?.siteId || '').slice(0, 64);
    try {
      const rotation = onAutoRotate({
        count,
        counts,
        threshold: rotateThreshold,
        windowMs: AUTO_ROTATE_WINDOW_MS,
        cooldownMs: AUTO_ROTATE_COOLDOWN_MS,
        siteId
      });
      if (rotation === false) {
        isRotating = false;
        return { accepted: true, triggered: false, count, counts, reason: 'lock_held' };
      }

      try {
        logSecurity(`[ASTERLYTH SECURITY] ${JSON.stringify({
          event: 'auto_rotate_triggered',
          count,
          counts,
          threshold: rotateThreshold,
          windowMs: AUTO_ROTATE_WINDOW_MS,
          cooldownMs: AUTO_ROTATE_COOLDOWN_MS,
          siteId: siteId || undefined
        })}`);
      } catch (error) {
        console.error('[ASTERLYTH SECURITY]', JSON.stringify({
          event: 'auto_rotate_log_failed',
          error: error.message
        }));
      }

      if (rotation?.child && typeof rotation.child.once === 'function') {
        let finished = false;
        const finish = error => {
          if (finished) return;
          finished = true;
          isRotating = false;
          try {
            rotation.releaseLock?.();
          } catch (releaseError) {
            console.error('[ASTERLYTH SECURITY]', JSON.stringify({
              event: 'auto_rotate_lock_cleanup_failed',
              error: releaseError.message
            }));
          }
          if (error) {
            console.error('[ASTERLYTH SECURITY]', JSON.stringify({
              event: 'auto_rotate_failed',
              error: error.message
            }));
          }
        };
        rotation.child.once('error', finish);
        rotation.child.once('exit', (code, signal) => {
          finish(code === 0 ? null : new Error(`SDK rotation exited with code ${code} (${signal || 'no signal'}).`));
        });
      } else {
        isRotating = false;
      }
      return { accepted: true, triggered: true, count, counts };
    } catch (error) {
      isRotating = false;
      console.error('[ASTERLYTH SECURITY]', JSON.stringify({
        event: 'auto_rotate_failed',
        error: error.message
      }));
      return { accepted: true, triggered: false, count, counts, reason: 'spawn_failed' };
    }
  }

  function getSlot(buildSlot) {
    const requestedSlot = Number.isInteger(Number(buildSlot)) ? Number(buildSlot) : 0;
    if (requestedSlot === -1) {
      if (isProduction()) throw new Error('Requested SDK VM slot is not available.');
      return { slot: -1, streamKey: DEFAULT_STREAM_KEY };
    }
    let stat = null;
    try {
      stat = fs.statSync(manifestFile);
    } catch (error) {
      if (error.code === 'ENOENT') {
        if (!cachedManifest) {
          if (isProduction()) throw new Error('SDK VM pool manifest is missing.');
          return { slot: 0, streamKey: DEFAULT_STREAM_KEY };
        }
      } else {
        throw error;
      }
    }
    if (
      stat &&
      (!cachedManifest || cachedManifestMtimeMs !== stat.mtimeMs || cachedManifestSize !== stat.size)
    ) {
      try {
        cachedManifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
      } catch (error) {
        throw new Error('SDK VM pool manifest is invalid.', { cause: error });
      }
      cachedManifestMtimeMs = stat.mtimeMs;
      cachedManifestSize = stat.size;
    }
    if (!Array.isArray(cachedManifest.slots) || cachedManifest.slots.length < 1) {
      throw new Error('SDK VM pool manifest has no slots.');
    }
    const selected = cachedManifest.slots.find(entry => entry.slot === requestedSlot);
    if (!selected || !/^[0-9a-f]{64}$/i.test(selected.streamKey || '')) {
      throw new Error('Requested SDK VM slot is not available.');
    }
    return selected;
  }

  function pruneExpired(all = false) {
    const timestamp = now();
    if (all) {
      for (const [id, record] of challenges) {
        if (record.expiresAt <= timestamp) challenges.delete(id);
      }
      pruneIterator = challenges.keys();
      return;
    }

    for (let inspected = 0; inspected < EXPIRY_PRUNE_BATCH_SIZE; inspected += 1) {
      const { done, value: id } = pruneIterator.next();
      if (done) {
        pruneIterator = challenges.keys();
        break;
      }
      const record = challenges.get(id);
      if (record && record.expiresAt <= timestamp) challenges.delete(id);
    }
  }

  async function createChallenge({ nonce, buildSlot, siteId, ipAddress, origin } = {}) {
    pruneExpired();
    const boundSiteId = String(siteId || '').trim();
    if (!boundSiteId) throw new TypeError('A siteId is required for VM challenges.');
    const originHost = getOriginHost(origin);
    if (originHost === null) throw new TypeError('Invalid challenge origin.');
    const slot = getSlot(buildSlot);
    const sessionNonce = String(nonce || '');
    const sessionOpcodeMap = await deriveSessionOpcodeMap(slot.streamKey, sessionNonce);
    const invariantPaths = selectRuntimeInvariantPaths();
    const program = generateProgram(invariantPaths);
    const bytecode = encodeProgram(program, sessionOpcodeMap);
    const constants = [
      crypto.randomBytes(16).toString('hex'),
      crypto.randomBytes(16).toString('hex'),
      ...invariantPaths.map(({ path }) => path)
    ];
    const challengeId = crypto.randomBytes(18).toString('base64url');
    const expiresAt = now() + ttlMs;
    if (challenges.size >= activeLimit) {
      challenges.delete(challenges.keys().next().value);
    }
    challenges.set(challengeId, {
      program,
      bytecode,
      constants,
      expectedOpcodeMap: sessionOpcodeMap,
      streamKey: slot.streamKey,
      nonce: sessionNonce,
      siteId: boundSiteId,
      ipHash: hashClientIp(ipAddress, ipBindingKey),
      originHost,
      expiresAt
    });
    return {
      challengeId,
      bytecode: encryptPayload(bytecode, slot.streamKey),
      constants: encryptPayload(constants, slot.streamKey),
      keyShare: slot.keyPartB ? xorHex(slot.keyPartB, syncSha256Hex(`${sessionNonce}:${challengeId}`)) : '',
      buildSlot: slot.slot
    };
  }

  async function verify({ challengeId, proof, nonce, signals, siteId, ipAddress, origin } = {}) {
    const id = String(challengeId || '');
    const record = challenges.get(id);
    if (!record) return false;
    challenges.delete(id);
    if (record.expiresAt <= now() || record.nonce !== String(nonce || '')) return false;
    if (record.siteId !== String(siteId || '').trim()) return false;
    if (record.ipHash && record.ipHash !== hashClientIp(ipAddress, ipBindingKey)) return false;
    const originHost = getOriginHost(origin);
    if (record.originHost && (originHost === null || record.originHost !== originHost)) return false;
    const bytecode = encodeProgram(record.program, record.expectedOpcodeMap);
    const expectedProof = String(await runVm(bytecode, record.constants, signals, {
      opcodeMap: record.expectedOpcodeMap,
      streamKey: record.streamKey,
      isTampered: false
    }));
    const proofHex = String(proof || '');
    const isValidHex = /^[0-9a-f]{64}$/i.test(proofHex);
    const submitted = isValidHex ? Buffer.from(proofHex, 'hex') : Buffer.alloc(32);
    const expected = Buffer.from(expectedProof, 'hex');
    if (expected.length !== 32) throw new Error('VM proof has an invalid server-side format.');
    const matches = crypto.timingSafeEqual(submitted, expected);
    return isValidHex && matches;
  }

  function getActiveCount() {
    pruneExpired(true);
    return challenges.size;
  }

  return { createChallenge, verify, getActiveCount, recordSecuritySignal };
}

module.exports = {
  MAX_ACTIVE_CHALLENGES,
  AUTO_ROTATE_WINDOW_MS,
  AUTO_ROTATE_COOLDOWN_MS,
  DEFAULT_AUTO_ROTATE_BURST_THRESHOLD,
  resolvePoolManifestFile,
  createChallengeService,
  generateProgram,
  encodeProgram
};
