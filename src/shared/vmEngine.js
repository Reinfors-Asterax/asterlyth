'use strict';

const IS_BROWSER_VM = typeof __ASTERLYTH_BROWSER_VM__ !== 'undefined' && __ASTERLYTH_BROWSER_VM__;
const OPCODE_NAMES = IS_BROWSER_VM
  ? []
  : Object.freeze([
      'LOAD_CONST',
      'LOAD_SIGNAL',
      'XOR_REG',
      'ADD_MOD',
      'ROTL_HEX',
      'CONCAT',
      'HASH_SHA256',
      'TAMPER_GATE',
      'RET',
      'GET_PROP',
      'CHECK_NATIVE',
      'SELECT_REG'
    ]);
const DEFAULT_STREAM_KEY = '41535445524c5954482d766d2d73747265616d2d6b65792d7631000000000000';
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);
const SHA256_INITIAL = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
]);

function utf8Bytes(value) {
  const text = String(value ?? '');
  const bytes = [];
  for (let index = 0; index < text.length; index += 1) {
    let codePoint = text.charCodeAt(index);
    if (codePoint >= 0xd800 && codePoint <= 0xdbff) {
      const next = text.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        codePoint = 0x10000 + ((codePoint - 0xd800) << 10) + (next - 0xdc00);
        index += 1;
      } else {
        codePoint = 0xfffd;
      }
    } else if (codePoint >= 0xdc00 && codePoint <= 0xdfff) {
      codePoint = 0xfffd;
    }

    if (codePoint <= 0x7f) {
      bytes.push(codePoint);
    } else if (codePoint <= 0x7ff) {
      bytes.push(0xc0 | (codePoint >>> 6), 0x80 | (codePoint & 0x3f));
    } else if (codePoint <= 0xffff) {
      bytes.push(0xe0 | (codePoint >>> 12), 0x80 | ((codePoint >>> 6) & 0x3f), 0x80 | (codePoint & 0x3f));
    } else {
      bytes.push(
        0xf0 | (codePoint >>> 18),
        0x80 | ((codePoint >>> 12) & 0x3f),
        0x80 | ((codePoint >>> 6) & 0x3f),
        0x80 | (codePoint & 0x3f)
      );
    }
  }
  return Uint8Array.from(bytes);
}

function rotateRight(value, amount) {
  return (value >>> amount) | (value << (32 - amount));
}

function syncSha256Hex(value) {
  const input = utf8Bytes(value);
  const paddedLength = Math.ceil((input.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(input);
  padded[input.length] = 0x80;
  const bitLengthHigh = Math.floor(input.length / 0x20000000) >>> 0;
  const bitLengthLow = (input.length * 8) >>> 0;
  for (let index = 0; index < 4; index += 1) {
    padded[paddedLength - 8 + index] = (bitLengthHigh >>> (24 - index * 8)) & 0xff;
    padded[paddedLength - 4 + index] = (bitLengthLow >>> (24 - index * 8)) & 0xff;
  }

  const hash = new Uint32Array(SHA256_INITIAL);
  const words = new Uint32Array(64);
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let index = 0; index < 16; index += 1) {
      const position = offset + index * 4;
      words[index] = (
        (padded[position] << 24) |
        (padded[position + 1] << 16) |
        (padded[position + 2] << 8) |
        padded[position + 3]
      ) >>> 0;
    }
    for (let index = 16; index < 64; index += 1) {
      const x = words[index - 15];
      const y = words[index - 2];
      const sigma0 = rotateRight(x, 7) ^ rotateRight(x, 18) ^ (x >>> 3);
      const sigma1 = rotateRight(y, 17) ^ rotateRight(y, 19) ^ (y >>> 10);
      words[index] = (words[index - 16] + sigma0 + words[index - 7] + sigma1) >>> 0;
    }

    let a = hash[0];
    let b = hash[1];
    let c = hash[2];
    let d = hash[3];
    let e = hash[4];
    let f = hash[5];
    let g = hash[6];
    let h = hash[7];
    for (let index = 0; index < 64; index += 1) {
      const sum1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
      const choice = (e & f) ^ (~e & g);
      const temp1 = (h + sum1 + choice + SHA256_K[index] + words[index]) >>> 0;
      const sum0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
      const majority = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (sum0 + majority) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    hash[0] = (hash[0] + a) >>> 0;
    hash[1] = (hash[1] + b) >>> 0;
    hash[2] = (hash[2] + c) >>> 0;
    hash[3] = (hash[3] + d) >>> 0;
    hash[4] = (hash[4] + e) >>> 0;
    hash[5] = (hash[5] + f) >>> 0;
    hash[6] = (hash[6] + g) >>> 0;
    hash[7] = (hash[7] + h) >>> 0;
  }
  return Array.from(hash, word => word.toString(16).padStart(8, '0')).join('');
}

function opcodeNames(opcodeMap) {
  const names = new Map();
  for (const [name, code] of Object.entries(opcodeMap || {})) {
    const idx = OPCODE_NAMES.indexOf(name);
    if (idx === -1 || !Number.isInteger(code) || code < 1 || code > 254 || names.has(code)) {
      throw new TypeError('Invalid VM opcode map.');
    }
    names.set(code, idx);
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

function deriveSessionOpcodeCodes(streamKey, sessionNonce) {
  const seedHex = syncSha256Hex(`${String(streamKey || '')}:${String(sessionNonce || '')}`);
  let state = parseInt(seedHex.slice(0, 8), 16) >>> 0;
  const values = Array.from({ length: 254 }, (_value, index) => index + 1);
  for (let i = values.length - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values.slice(0, 12);
}

async function deriveSessionOpcodeMap(streamKey, sessionNonce) {
  const codes = deriveSessionOpcodeCodes(streamKey, sessionNonce);
  return Object.fromEntries(OPCODE_NAMES.map((name, index) => [name, codes[index]]));
}

function xorHex(leftHex, rightHex) {
  const a = hexToBytes(leftHex);
  const b = hexToBytes(rightHex);
  if (a.length !== b.length) throw new TypeError('Hex mask length mismatch.');
  let out = '';
  for (let i = 0; i < a.length; i += 1) {
    out += (a[i] ^ b[i]).toString(16).padStart(2, '0');
  }
  return out;
}

async function deriveSplitStreamKey(partA, partB) {
  if (partB) return syncSha256Hex(`${partA}:${partB}`);
  return String(partA || '');
}

function validateRegister(value) {
  if (!Number.isInteger(value) || value < 0 || value > 7) {
    throw new TypeError('Invalid VM register.');
  }
}

function getPathSegments(constants, constIdx) {
  if (!Number.isInteger(constIdx) || constIdx < 0 || constIdx >= constants.length) {
    throw new TypeError('Invalid VM constant index.');
  }
  const value = constants[constIdx];
  const segments = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split('.')
      : null;
  if (!segments || segments.length === 0 || segments.some(segment => typeof segment !== 'string' || !segment)) {
    throw new TypeError('Invalid VM property path.');
  }
  return segments;
}

function resolveGlobalPath(segments) {
  let value = globalThis;
  for (const segment of segments) {
    if (value == null) return undefined;
    value = value[segment];
  }
  return value;
}

async function runVm(bytecode, constantsInput, signals, {
  opcodeMap = null,
  streamKey = '',
  keyPartB = '',
  sessionNonce = '',
  isTampered = false,
  nativeToString = null
} = {}) {
  const resolvedKey = await deriveSplitStreamKey(streamKey, keyPartB);
  const instructions = Array.isArray(bytecode) ? bytecode : await decryptPayload(bytecode, resolvedKey);
  if (!Array.isArray(instructions) || instructions.length < 1 || instructions.length > 64) {
    throw new TypeError('Invalid VM bytecode.');
  }
  const constants = Array.isArray(constantsInput)
    ? constantsInput
    : await decryptConstantPool(constantsInput, resolvedKey);
  const registers = Array(8).fill('');
  const inputSignals = Array.isArray(signals) ? signals : [];
  const effectiveNonce = sessionNonce || String(inputSignals[3] ?? '');
  const names = (!IS_BROWSER_VM && opcodeMap)
    ? opcodeNames(opcodeMap)
    : new Map(deriveSessionOpcodeCodes(resolvedKey, effectiveNonce).map((code, idx) => [code, idx]));
  const tamperMask = isTampered
    ? (toUint32(`${resolvedKey}:${effectiveNonce}:t`) | 1) >>> 0
    : 0;

  for (const instruction of instructions) {
    if (!Array.isArray(instruction) || instruction.length < 1) {
      throw new TypeError('Invalid VM instruction.');
    }
    const [opcode, ...args] = instruction;
    const opIndex = names.get(opcode);
    if (opIndex === undefined) throw new TypeError('Unknown VM opcode.');

    switch (opIndex) {
      case 0: {
        const [dst, constIdx] = args;
        validateRegister(dst);
        if (!Number.isInteger(constIdx) || constIdx < 0 || constIdx >= constants.length) {
          throw new TypeError('Invalid VM constant index.');
        }
        registers[dst] = constants[constIdx];
        break;
      }
      case 1: {
        const [dst, signalIdx] = args;
        validateRegister(dst);
        if (!Number.isInteger(signalIdx) || signalIdx < 0 || signalIdx > 255) {
          throw new TypeError('Invalid VM signal index.');
        }
        registers[dst] = String(inputSignals[signalIdx] ?? '');
        break;
      }
      case 2: {
        const [dst, a, b] = args;
        validateRegister(dst);
        validateRegister(a);
        validateRegister(b);
        registers[dst] = (toUint32(registers[a]) ^ toUint32(registers[b]) ^ tamperMask) >>> 0;
        break;
      }
      case 3: {
        const [dst, a, b] = args;
        validateRegister(dst);
        validateRegister(a);
        validateRegister(b);
        registers[dst] = (toUint32(registers[a]) + toUint32(registers[b]) + tamperMask) >>> 0;
        break;
      }
      case 4: {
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
      case 5: {
        const [dst, a, b] = args;
        validateRegister(dst);
        validateRegister(a);
        validateRegister(b);
        registers[dst] = `${String(registers[a] ?? '')}${String(registers[b] ?? '')}`;
        break;
      }
      case 6: {
        const [dst, src] = args;
        validateRegister(dst);
        validateRegister(src);
        registers[dst] = syncSha256Hex(registers[src]);
        break;
      }
      case 7: {
        const [dst, src] = args;
        validateRegister(dst);
        validateRegister(src);
        registers[dst] = String(registers[src] ?? '');
        break;
      }
      case 9: {
        const [dst, constIdx] = args;
        validateRegister(dst);
        const segments = getPathSegments(constants, constIdx);
        registers[dst] = String(resolveGlobalPath(segments) ?? '');
        break;
      }
      case 10: {
        const [dst, constIdx] = args;
        validateRegister(dst);
        const segments = getPathSegments(constants, constIdx);
        const root = globalThis[segments[0]];
        if (root == null) {
          registers[dst] = '1';
          break;
        }
        const fn = resolveGlobalPath(segments);
        const methodName = segments[segments.length - 1];
        const owner = segments.length > 1
          ? resolveGlobalPath(segments.slice(0, -1))
          : globalThis;
        const methodDescriptor = owner != null &&
          (typeof owner === 'object' || typeof owner === 'function')
          ? Object.getOwnPropertyDescriptor(owner, methodName)
          : null;
        const nameDescriptor = typeof fn === 'function'
          ? Object.getOwnPropertyDescriptor(fn, 'name')
          : null;
        const nativeStringifier = typeof nativeToString === 'function'
          ? nativeToString
          : typeof Function === 'function'
            ? Function.prototype.toString
            : null;
        let isNative = false;
        if (
          typeof fn === 'function' &&
          methodDescriptor?.value === fn &&
          !methodDescriptor.get &&
          !methodDescriptor.set &&
          methodDescriptor.writable === true &&
          methodDescriptor.enumerable === false &&
          methodDescriptor.configurable === true &&
          nameDescriptor?.value === methodName &&
          nameDescriptor.writable === false &&
          nameDescriptor.enumerable === false &&
          nameDescriptor.configurable === true &&
          nativeStringifier
        ) {
          try {
            isNative = /\[native code\]/.test(nativeStringifier.call(fn));
          } catch {
            isNative = false;
          }
        }
        registers[dst] = isNative ? '1' : '0';
        break;
      }
      case 11: {
        const [dst, condReg, trueReg, falseReg] = args;
        validateRegister(dst);
        validateRegister(condReg);
        validateRegister(trueReg);
        validateRegister(falseReg);
        registers[dst] = (toUint32(registers[condReg]) & 1) === 0
          ? registers[trueReg]
          : registers[falseReg];
        break;
      }
      case 8: {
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
  DEFAULT_STREAM_KEY,
  OPCODE_NAMES,
  syncSha256Hex,
  xorHex,
  deriveSessionOpcodeMap,
  deriveSplitStreamKey,
  runVm,
  decryptConstantPool,
  decryptPayload
};
