const crypto = require('node:crypto');
const { safeJsonParse } = require('../utils');

function createSessionsRepo(db) {
  async function createSession({ apiKeyId, userId, redirectUrl = null, metadata = {}, policy = {}, ttlMs = 15 * 60 * 1000 }) {
    const sessionId = `ses_${crypto.randomBytes(20).toString('base64url')}`;
    const now = Date.now();
    const expiresAt = now + ttlMs;

    await db.execute(
      'INSERT INTO verification_sessions (session_id, api_key_id, external_user_id, redirect_url, metadata_json, policy_json, status, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [sessionId, apiKeyId, String(userId).trim().slice(0, 128), redirectUrl || null, JSON.stringify(metadata || {}), JSON.stringify(policy || {}), 'pending', now, expiresAt]
    );

    return {
      sessionId,
      apiKeyId,
      userId: String(userId).trim().slice(0, 128),
      redirectUrl: redirectUrl || null,
      metadata: metadata || {},
      policy: policy || {},
      status: 'pending',
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(expiresAt).toISOString()
    };
  }

  async function getSession(sessionId) {
    if (!sessionId) return null;
    const row = await db.queryOne('SELECT * FROM verification_sessions WHERE session_id = ?', [sessionId]);
    if (!row) return null;
    const expiresAtMs = Number(row.expires_at);
    const createdAtMs = Number(row.created_at);
    const expired = Date.now() > expiresAtMs;
    return {
      sessionId: row.session_id,
      apiKeyId: row.api_key_id,
      userId: row.external_user_id,
      redirectUrl: row.redirect_url,
      metadata: safeJsonParse(row.metadata_json, {}),
      policy: safeJsonParse(row.policy_json, {}),
      status: expired && row.status === 'pending' ? 'expired' : row.status,
      result: row.result_json ? safeJsonParse(row.result_json, null) : null,
      createdAt: new Date(createdAtMs).toISOString(),
      expiresAt: new Date(expiresAtMs).toISOString(),
      expired
    };
  }

  async function updateSessionResult(sessionId, status, result) {
    const res = await db.execute(
      "UPDATE verification_sessions SET status = ?, result_json = ? WHERE session_id = ? AND status = 'pending'",
      [status, JSON.stringify(result), sessionId]
    );
    return (res?.affectedRows ?? 0) > 0;
  }

  return {
    createSession,
    getSession,
    updateSessionResult
  };
}

module.exports = {
  createSessionsRepo
};
