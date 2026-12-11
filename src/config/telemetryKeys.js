const crypto = require('node:crypto');

const SIGNAL_KEY_MAP = {
  s0: 'fp',
  s1: 'hardware_hash',
  s2: 'render_hash',
  s3: 'gpu',
  s4: 'gpu_hash',
  s5: 'cpu_hash',
  s6: 'screen',
  s7: 'cpu',
  s8: 'plat',
  s9: 'audio',
  s10: 'gl',
  s11: 'webgl_renderer',
  s12: 'webgl_extensions',
  s13: 'canvas_hash',
  s14: 'wasm_state',
  s15: 'font_profile',
  s16: 'timing_jitter',
  s17: 'signal_version',
  s18: 'env_hash',
  s19: 'tz',
  s20: 'tz_offset',
  s21: 'media_hash',
  s22: 'integrity_state',
  s23: 'integrity_hash',
  s24: 'webrtc_ip',
  s25: 'is_mobile',
  s26: 'lang',
  s27: 'max_touch_points',
  m0: 'siteKey',
  m1: 'userId',
  m2: 'blinded',
  m3: 'action',
  m4: 'detected_action',
  m5: 'csrf_nonce',
  m6: 'pow_solution',
  m7: 'device_token',
  m8: 'step_up_completed',
  m9: 'behavior',
  m10: 'declared_ai_agent',
  m11: 'vm_challenge_id',
  m12: 'vm_proof'
};

const BEHAVIOR_KEY_MAP = {
  b0: 'pointerMoves',
  b1: 'directionChanges',
  b2: 'keyCount',
  b3: 'keystrokeVariance',
  b4: 'scrollCount',
  b5: 'touchCount',
  b6: 'timeToVerifyMs',
  b7: 'untrustedEvents'
};

function decodeTelemetryPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const decoded = {};

  for (const [key, value] of Object.entries(raw)) {
    const canonicalKey = SIGNAL_KEY_MAP[key] || key;
    if (decoded[canonicalKey] === undefined || key in SIGNAL_KEY_MAP) {
      decoded[canonicalKey] = value;
    }
  }

  if (decoded.behavior && typeof decoded.behavior === 'object' && !Array.isArray(decoded.behavior)) {
    const decodedBehavior = {};
    for (const [bKey, bVal] of Object.entries(decoded.behavior)) {
      const canonicalBKey = BEHAVIOR_KEY_MAP[bKey] || bKey;
      if (decodedBehavior[canonicalBKey] === undefined || bKey in BEHAVIOR_KEY_MAP) {
        decodedBehavior[canonicalBKey] = bVal;
      }
    }
    decoded.behavior = decodedBehavior;
  }

  return decoded;
}

const DEFAULT_ENVELOPE_SALT = 'asterlyth-payload-v1:';
const DECOY_ENVELOPE_SALT = 'asterlyth-payload-v1-compat:';
const DECOY_POW_SALT = 'decoy-compat';

function getEnvelopeSalt() {
  const configured = String(process.env.ENVELOPE_SALT || '').trim();
  if (configured) return configured;
  if (String(process.env.NODE_ENV || 'development').toLowerCase() === 'production') {
    throw new Error('ENVELOPE_SALT is required in production.');
  }
  return DEFAULT_ENVELOPE_SALT;
}

function deriveEnvelopeKey(nonce, salt = getEnvelopeSalt()) {
  return crypto.createHash('sha256').update(`${salt}${String(nonce || '')}`).digest();
}

function encryptTelemetryEnvelope(payload, nonce, salt = getEnvelopeSalt()) {
  const key = deriveEnvelopeKey(nonce, salt);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload || {}), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    d: Buffer.concat([iv, ciphertext, tag]).toString('base64url'),
    s: String(nonce || '')
  };
}

function decryptTelemetryEnvelopeWithSalt(d, s, salt = getEnvelopeSalt()) {
  if (typeof d !== 'string' || typeof s !== 'string' || !d || !s) return null;
  try {
    const combined = Buffer.from(d, 'base64url');
    if (combined.length < 12 + 16 + 2) return null;
    const iv = combined.subarray(0, 12);
    const tag = combined.subarray(combined.length - 16);
    const ciphertext = combined.subarray(12, combined.length - 16);
    const key = deriveEnvelopeKey(s, salt);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(plaintext);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function decryptTelemetryEnvelope(d, s) {
  return decryptTelemetryEnvelopeWithSalt(d, s, getEnvelopeSalt());
}

function decryptTelemetryEnvelopeWithMeta(d, s) {
  const realPayload = decryptTelemetryEnvelopeWithSalt(d, s, getEnvelopeSalt());
  if (realPayload) return { payload: realPayload, isDecoySalt: false };
  const decoyPayload = decryptTelemetryEnvelopeWithSalt(d, s, DECOY_ENVELOPE_SALT);
  if (decoyPayload) return { payload: decoyPayload, isDecoySalt: true };
  return null;
}

module.exports = {
  SIGNAL_KEY_MAP,
  BEHAVIOR_KEY_MAP,
  ENVELOPE_SALT: DEFAULT_ENVELOPE_SALT,
  DEFAULT_ENVELOPE_SALT,
  DECOY_ENVELOPE_SALT,
  DECOY_POW_SALT,
  getEnvelopeSalt,
  decodeTelemetryPayload,
  encryptTelemetryEnvelope,
  decryptTelemetryEnvelope,
  decryptTelemetryEnvelopeWithMeta
};
