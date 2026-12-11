'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { DEFAULT_OPCODE_MAP, DEFAULT_STREAM_KEY, runVm } = require('../shared/vmEngine');
const OPERATIONS = ['XOR_REG', 'ADD_MOD', 'ROTL_HEX', 'CONCAT', 'HASH_SHA256'];
const MAX_ACTIVE_CHALLENGES = 10_000;
const EXPIRY_PRUNE_BATCH_SIZE = 256;

function randomInt(max) {
  return crypto.randomInt(0, max);
}

function encodeProgram(program, opcodeMap) {
  return program.map(({ op, ...operands }) => {
    const code = opcodeMap[op];
    if (!Number.isInteger(code)) throw new TypeError(`Missing VM opcode: ${op}`);
    return [code, ...Object.values(operands)];
  });
}

function generateProgram() {
  const program = [];
  for (let signalIdx = 0; signalIdx < 4; signalIdx += 1) {
    program.push({ op: 'LOAD_SIGNAL', dst: signalIdx, signalIdx });
  }
  program.push({ op: 'LOAD_CONST', dst: 4, constIdx: 0 });
  program.push({ op: 'LOAD_CONST', dst: 5, constIdx: 1 });

  const operationCount = randomInt(9) + 7;
  for (let i = 0; i < operationCount; i += 1) {
    const op = OPERATIONS[randomInt(OPERATIONS.length)];
    if (op === 'ROTL_HEX' || op === 'HASH_SHA256') {
      program.push(op === 'ROTL_HEX'
        ? { op, dst: 6, src: 6, shift: randomInt(32) + 1 }
        : { op, dst: 6, src: 6 });
    } else {
      program.push({ op, dst: 6, a: 6, b: randomInt(6) });
    }
  }

  program.push({ op: 'TAMPER_GATE', dst: 7, src: 6 });
  program.push({ op: 'HASH_SHA256', dst: 7, src: 7 });
  program.push({ op: 'RET', src: 7 });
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
  const cleanIp = String(ipAddress || '').trim().replace(/^::ffff:/i, '');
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

function createChallengeService({
  poolDir = path.resolve(__dirname, '../../public/sdk/pool'),
  ttlMs = 60_000,
  now = Date.now,
  maxActiveChallenges = MAX_ACTIVE_CHALLENGES
} = {}) {
  const challenges = new Map();
  let pruneIterator = challenges.keys();
  const ipBindingKey = crypto.randomBytes(32);
  const activeLimit = Math.min(
    MAX_ACTIVE_CHALLENGES,
    Math.max(1, Math.floor(Number(maxActiveChallenges) || MAX_ACTIVE_CHALLENGES))
  );
  const manifestFile = path.join(poolDir, 'pool-manifest.json');
  let cachedManifest = null;
  let cachedManifestMtimeMs = null;
  let cachedManifestSize = null;

  function getSlot(buildSlot) {
    const requestedSlot = Number.isInteger(Number(buildSlot)) ? Number(buildSlot) : 0;
    if (requestedSlot === -1) {
      return { slot: -1, opcodeMap: DEFAULT_OPCODE_MAP, streamKey: DEFAULT_STREAM_KEY };
    }
    let stat = null;
    try {
      stat = fs.statSync(manifestFile);
    } catch (error) {
      if (error.code === 'ENOENT') {
        if (!cachedManifest) {
          return { slot: 0, opcodeMap: DEFAULT_OPCODE_MAP, streamKey: DEFAULT_STREAM_KEY };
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
    if (!selected || !selected.opcodeMap || !/^[0-9a-f]{64}$/i.test(selected.streamKey || '')) {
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
    const program = generateProgram();
    const bytecode = encodeProgram(program, slot.opcodeMap);
    const constants = [
      crypto.randomBytes(16).toString('hex'),
      crypto.randomBytes(16).toString('hex')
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
      expectedOpcodeMap: slot.opcodeMap,
      streamKey: slot.streamKey,
      nonce: String(nonce || ''),
      siteId: boundSiteId,
      ipHash: hashClientIp(ipAddress, ipBindingKey),
      originHost,
      expiresAt
    });
    return {
      challengeId,
      bytecode: encryptPayload(bytecode, slot.streamKey),
      constants: encryptPayload(constants, slot.streamKey),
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

  return { createChallenge, verify, getActiveCount };
}

module.exports = {
  MAX_ACTIVE_CHALLENGES,
  createChallengeService,
  generateProgram,
  encodeProgram
};
