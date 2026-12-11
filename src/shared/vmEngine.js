'use strict';

const DEFAULT_OPCODE_MAP = Object.freeze({
  LOAD_CONST: 1,
  LOAD_SIGNAL: 2,
  XOR_REG: 3,
  ADD_MOD: 4,
  ROTL_HEX: 5,
  CONCAT: 6,
  HASH_SHA256: 7,
  TAMPER_GATE: 8,
  RET: 9
});
const DEFAULT_STREAM_KEY = '41535445524c5954482d766d2d73747265616d2d6b65792d7631000000000000';

function opcodeNames(opcodeMap) {
  const names = new Map();
  for (const [name, code] of Object.entries(opcodeMap || {})) {
    if (!Number.isInteger(code) || code < 1 || code > 254 || names.has(code)) {
      throw new TypeError('Invalid VM opcode map.');
    }
    names.set(code, name);
  }
  return names;
}

function toUint32(value) {
  const numeric = Number(value);
  if (Number.isFinite(numeric)) return numeric >>> 0;
  const text = String(value ?? '');
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function hexToBytes(value) {
  const clean = String(value || '');
  if (!/^(?:[0-9a-f]{2})+$/i.test(clean)) throw new TypeError('Invalid VM stream key.');
  return Uint8Array.from(clean.match(/.{2}/g), byte => parseInt(byte, 16));
}

function toBytes(value) {
  if (value instanceof Uint8Array) return value;
  if (Array.isArray(value)) return Uint8Array.from(value);
  return hexToBytes(value);
}

function concatBytes(left, right) {
  const output = new Uint8Array(left.length + right.length);
  output.set(left);
  output.set(right, left.length);
  return output;
}

async function decryptPayload(encrypted, streamKey) {
  if (!encrypted || typeof encrypted !== 'object' || !streamKey) {
    throw new TypeError('Invalid encrypted VM payload.');
  }
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    toBytes(streamKey),
    { name: 'AES-GCM' },
    false,
    ['decrypt']
  );
  const cipherAndTag = concatBytes(toBytes(encrypted.ciphertext), toBytes(encrypted.tag));
  const plaintext = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toBytes(encrypted.iv) },
    key,
    cipherAndTag
  );
  return JSON.parse(new TextDecoder().decode(plaintext));
}

async function decryptConstantPool(encrypted, streamKey) {
  const constants = await decryptPayload(encrypted, streamKey);
  if (!Array.isArray(constants)) throw new TypeError('Invalid VM constant pool.');
  return constants;
}

async function sha256(value) {
  const bytes = new TextEncoder().encode(String(value ?? ''));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function validateRegister(value) {
  if (!Number.isInteger(value) || value < 0 || value > 7) {
    throw new TypeError('Invalid VM register.');
  }
}

async function runVm(bytecode, constantsInput, signals, {
  opcodeMap = DEFAULT_OPCODE_MAP,
  streamKey = '',
  isTampered = false
} = {}) {
  const instructions = Array.isArray(bytecode) ? bytecode : await decryptPayload(bytecode, streamKey);
  if (!Array.isArray(instructions) || instructions.length < 1 || instructions.length > 64) {
    throw new TypeError('Invalid VM bytecode.');
  }
  const constants = Array.isArray(constantsInput)
    ? constantsInput
    : await decryptConstantPool(constantsInput, streamKey);
  const names = opcodeNames(opcodeMap);
  const registers = Array(8).fill('');
  const inputSignals = Array.isArray(signals) ? signals : [];

  for (const instruction of instructions) {
    if (!Array.isArray(instruction) || instruction.length < 1) {
      throw new TypeError('Invalid VM instruction.');
    }
    const [opcode, ...args] = instruction;
    const name = names.get(opcode);
    if (!name) throw new TypeError('Unknown VM opcode.');

    switch (name) {
      case 'LOAD_CONST': {
        const [dst, constIdx] = args;
        validateRegister(dst);
        if (!Number.isInteger(constIdx) || constIdx < 0 || constIdx >= constants.length) {
          throw new TypeError('Invalid VM constant index.');
        }
        registers[dst] = constants[constIdx];
        break;
      }
      case 'LOAD_SIGNAL': {
        const [dst, signalIdx] = args;
        validateRegister(dst);
        if (!Number.isInteger(signalIdx) || signalIdx < 0 || signalIdx > 255) {
          throw new TypeError('Invalid VM signal index.');
        }
        registers[dst] = String(inputSignals[signalIdx] ?? '');
        break;
      }
      case 'XOR_REG': {
        const [dst, a, b] = args;
        validateRegister(dst);
        validateRegister(a);
        validateRegister(b);
        registers[dst] = (toUint32(registers[a]) ^ toUint32(registers[b])) >>> 0;
        break;
      }
      case 'ADD_MOD': {
        const [dst, a, b] = args;
        validateRegister(dst);
        validateRegister(a);
        validateRegister(b);
        registers[dst] = (toUint32(registers[a]) + toUint32(registers[b])) >>> 0;
        break;
      }
      case 'ROTL_HEX': {
        const [dst, src, shift] = args;
        validateRegister(dst);
        validateRegister(src);
        if (!Number.isInteger(shift)) throw new TypeError('Invalid VM shift.');
        const source = String(registers[src] ?? '');
        if (!source) {
          registers[dst] = source;
          break;
        }
        const amount = ((shift % source.length) + source.length) % source.length;
        registers[dst] = source.slice(amount) + source.slice(0, amount);
        break;
      }
      case 'CONCAT': {
        const [dst, a, b] = args;
        validateRegister(dst);
        validateRegister(a);
        validateRegister(b);
        registers[dst] = `${String(registers[a] ?? '')}${String(registers[b] ?? '')}`;
        break;
      }
      case 'HASH_SHA256': {
        const [dst, src] = args;
        validateRegister(dst);
        validateRegister(src);
        registers[dst] = await sha256(registers[src]);
        break;
      }
      case 'TAMPER_GATE': {
        const [dst, src] = args;
        validateRegister(dst);
        validateRegister(src);
        const source = String(registers[src] ?? '');
        registers[dst] = isTampered && source
          ? `${source[0] === '0' ? '1' : '0'}${source.slice(1)}`
          : source;
        break;
      }
      case 'RET': {
        const [src] = args;
        validateRegister(src);
        return registers[src];
      }
      default:
        throw new TypeError('Unsupported VM opcode.');
    }
  }

  throw new TypeError('VM bytecode did not return a value.');
}

module.exports = {
  DEFAULT_OPCODE_MAP,
  DEFAULT_STREAM_KEY,
  runVm,
  decryptConstantPool,
  decryptPayload
};
