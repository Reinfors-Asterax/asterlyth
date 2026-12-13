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
const MAX_PUBLIC_KEY_ENVELOPE_LENGTH = 512 * 1024;
let cachedPrivateKeyPem = '';
let cachedPrivateKey = null;

function getEnvelopeSalt() {
  const configured = String(process.env.ENVELOPE_SALT || '').trim();
  if (configured) return configured;
  if (String(process.env.NODE_ENV || 'development').toLowerCase() === 'production') {
    throw new Error('ENVELOPE_SALT is required in production.');
  }
  return DEFAULT_ENVELOPE_SALT;
}

function getEnvelopePrivateKey() {
  const configured = String(process.env.ENVELOPE_PRIVATE_KEY || '').trim();
  if (!configured) {
    throw new Error('ENVELOPE_PRIVATE_KEY is required to decrypt public-key telemetry envelopes.');
  }
  const pem = configured.replace(/\\n/g, '\n');
  if (pem !== cachedPrivateKeyPem) {
    const key = crypto.createPrivateKey(pem);
    if (
      key.asymmetricKeyType !== 'rsa' ||
      Number(key.asymmetricKeyDetails?.modulusLength || 0) < 2048
    ) {
      throw new TypeError('ENVELOPE_PRIVATE_KEY must be an RSA key with at least 2048 bits.');
    }
    cachedPrivateKeyPem = pem;
    cachedPrivateKey = key;
  }
  return cachedPrivateKey;
}

function getEnvelopePublicKey() {
  return crypto.createPublicKey(getEnvelopePrivateKey())
    .export({ type: 'spki', format: 'pem' })
    .toString();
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

function decodeBase64Url(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const decoded = Buffer.from(value, 'base64url');
  return decoded.length > 0 && decoded.toString('base64url') === value ? decoded : null;
}

function decryptPublicKeyEnvelope(d, s) {
  if (typeof d !== 'string' || !d.startsWith('v2.')) return null;
  if (d.length > MAX_PUBLIC_KEY_ENVELOPE_LENGTH || typeof s !== 'string' || s.length > 4096) {
    return null;
  }
  const encoded = decodeBase64Url(d.slice(3));
  if (!encoded) return null;

  let envelope;
  try {
    envelope = JSON.parse(encoded.toString('utf8'));
  } catch {
    return null;
  }
  if (
    !envelope ||
    envelope.v !== 2 ||
    typeof envelope.k !== 'string' ||
    typeof envelope.iv !== 'string' ||
    typeof envelope.c !== 'string' ||
    typeof envelope.t !== 'string'
  ) {
    return null;
  }

  const wrappedKey = decodeBase64Url(envelope.k);
  const iv = decodeBase64Url(envelope.iv);
  const ciphertext = decodeBase64Url(envelope.c);
  const tag = decodeBase64Url(envelope.t);
  if (!wrappedKey || !iv || iv.length !== 12 || !ciphertext || !tag || tag.length !== 16) {
    return null;
  }

  const privateKey = getEnvelopePrivateKey();
  if (
    wrappedKey.length !== Number(privateKey.asymmetricKeyDetails?.modulusLength || 0) / 8 ||
    ciphertext.length > MAX_PUBLIC_KEY_ENVELOPE_LENGTH
  ) {
    return null;
  }
  try {
    const aesKey = crypto.privateDecrypt({
      key: privateKey,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256'
    }, wrappedKey);
    if (aesKey.length !== 32) return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', aesKey, iv);
    decipher.setAAD(Buffer.from(s, 'utf8'));
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final()
    ]).toString('utf8');
    const parsed = JSON.parse(plaintext);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : null;
  } catch {
    return null;
  }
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

function legacyEnvelopeSalts() {
  const configured = String(process.env.ENVELOPE_SALT || '').trim();
  if (String(process.env.NODE_ENV || '').toLowerCase() === 'production') return configured ? [configured] : [];
  return [...new Set([configured, DEFAULT_ENVELOPE_SALT].filter(Boolean))];
}

function decryptTelemetryEnvelope(d, s) {
  if (typeof d === 'string' && d.startsWith('v2.')) {
    return decryptPublicKeyEnvelope(d, s);
  }
  for (const salt of legacyEnvelopeSalts()) {
    const payload = decryptTelemetryEnvelopeWithSalt(d, s, salt);
    if (payload) return payload;
  }
  return null;
}

function decryptTelemetryEnvelopeWithMeta(d, s) {
  if (typeof d === 'string' && d.startsWith('v2.')) {
    const payload = decryptPublicKeyEnvelope(d, s);
    return payload ? { payload, isDecoySalt: false } : null;
  }
  for (const salt of legacyEnvelopeSalts()) {
    const payload = decryptTelemetryEnvelopeWithSalt(d, s, salt);
    if (payload) return { payload, isDecoySalt: false };
  }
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
  getEnvelopePrivateKey,
  getEnvelopePublicKey,
  decodeTelemetryPayload,
  encryptTelemetryEnvelope,
  decryptTelemetryEnvelope,
  decryptTelemetryEnvelopeWithMeta
};
