const crypto = require('node:crypto');

function safeJsonParse(raw, fallback) {
  if (raw !== null && typeof raw === 'object') return raw;
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = (await new Promise((resolve, reject) => {
    crypto.scrypt(String(password), salt, 64, (error, key) => {
      if (error) return reject(error);
      resolve(key);
    });
  })).toString('hex');
  return `${salt}:${derived}`;
}

async function verifyPassword(password, storedHash) {
  const [salt, key] = String(storedHash || '').split(':');
  if (!salt || !key) return false;
  const derived = await new Promise((resolve, reject) => {
    crypto.scrypt(String(password), salt, 64, (error, result) => {
      if (error) return reject(error);
      resolve(result);
    });
  });
  const keyBuf = Buffer.from(key, 'hex');
  return derived.length === keyBuf.length && crypto.timingSafeEqual(derived, keyBuf);
}

function generateApiKey() {
  return `asterlyth_live_${crypto.randomBytes(24).toString('base64url')}`;
}

function generateSiteKey() {
  return `asterlyth_pk_${crypto.randomBytes(18).toString('base64url')}`;
}

function generateWebhookSecret() {
  return `whsec_${crypto.randomBytes(20).toString('hex')}`;
}

function hashApiKey(rawKey) {
  return crypto.createHash('sha256').update(String(rawKey || '')).digest('hex');
}

function extractApiKeyHint(rawKey) {
  const clean = String(rawKey || '').trim();
  return clean.length >= 4 ? clean.slice(-4) : clean;
}

function maskApiKey(key, hint = '') {
  const raw = String(key || '');
  if (hint && (!raw || raw.startsWith('hashed:'))) {
    return `asterlyth_live_••••${String(hint).slice(-4)}`;
  }
  if (!raw) return '';
  if (raw.length <= 16) return `${raw.slice(0, 4)}••••`;
  return `${raw.slice(0, 15)}••••${raw.slice(-4)}`;
}

const VALID_API_SCOPES = ['*', 'live_verify', 'read_only_analytics', 'erasure_only'];

function parseApiKeyScopes(raw) {
  if (!raw) return ['*'];
  const arr = Array.isArray(raw) ? raw : safeJsonParse(raw, null);
  if (!Array.isArray(arr) || arr.length === 0) return ['*'];
  const cleaned = [...new Set(arr.map(s => String(s || '').trim()).filter(s => VALID_API_SCOPES.includes(s)))];
  return cleaned.length > 0 ? cleaned : ['*'];
}

function formatApiKeyRow(row, { includeSecrets = false } = {}) {
  if (!row) return null;
  return {
    id: row.id,
    developerId: row.developer_id || null,
    siteName: row.site_name,
    apiKey: includeSecrets && row.api_key && !String(row.api_key).startsWith('hashed:')
      ? row.api_key
      : maskApiKey(row.api_key, row.key_hint),
    siteKey: row.site_key || null,
    webhookUrl: row.webhook_url,
    hasWebhookSecret: Boolean(row.webhook_secret),
    webhookSecret: includeSecrets ? row.webhook_secret : null,
    settings: safeJsonParse(row.settings_json, {}),
    policyMode: row.policy_mode === 'observe' ? 'observe' : 'enforce',
    scopes: parseApiKeyScopes(row.scopes),
    status: row.status,
    revokedBy: row.revoked_by || null,
    role: row.member_role || (row.developer_id ? 'owner' : null),
    createdAt: row.created_at
  };
}

function formatDeveloperRow(row) {
  if (!row) return null;
  const deleteScheduledAt = row.delete_scheduled_at || null;
  const deleteInitiatedBy = row.delete_initiated_by || null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    emailVerified: Boolean(row.email_verified),
    status: row.status || 'active',
    suspendedAt: row.suspended_at || null,
    suspendedReason: row.suspended_reason || null,
    deleteRequestedAt: row.delete_requested_at || null,
    deleteScheduledAt,
    deleteInitiatedBy,
    deleteReason: row.delete_reason || null,
    canCancelDeletion: Boolean(deleteScheduledAt && deleteInitiatedBy !== 'admin'),
    tokenVersion: Number(row.token_version || 1),
    createdAt: row.created_at
  };
}

module.exports = {
  safeJsonParse,
  hashPassword,
  verifyPassword,
  generateApiKey,
  generateSiteKey,
  generateWebhookSecret,
  hashApiKey,
  extractApiKeyHint,
  maskApiKey,
  VALID_API_SCOPES,
  parseApiKeyScopes,
  formatApiKeyRow,
  formatDeveloperRow
};
