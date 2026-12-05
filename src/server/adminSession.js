const crypto = require('node:crypto');

const ADMIN_COOKIE_NAME = 'asterlyth_ops_session';
const ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000;

function signAdminSession(sessionSecret, adminSecret) {
  const payload = Buffer.from(JSON.stringify({
    typ: 'ops_session',
    sh: hashAdminSecret(adminSecret),
    exp: Date.now() + ADMIN_SESSION_TTL_MS
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', deriveAdminKey(sessionSecret, adminSecret)).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function deriveAdminKey(sessionSecret, adminSecret) {
  return crypto
    .createHmac('sha256', `${sessionSecret}:${adminSecret}`)
    .update('asterlyth-ops-session-v1')
    .digest();
}

function hashAdminSecret(adminSecret) {
  return crypto.createHash('sha256').update(`ops:${adminSecret}`).digest('base64url').slice(0, 16);
}

module.exports = { ADMIN_COOKIE_NAME, ADMIN_SESSION_TTL_MS, deriveAdminKey, hashAdminSecret, signAdminSession };
