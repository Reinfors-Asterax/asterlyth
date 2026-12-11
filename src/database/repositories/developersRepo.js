const crypto = require('node:crypto');
const { hashPassword, verifyPassword, formatDeveloperRow } = require('../utils');

const DUMMY_SCRYPT_HASH = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

function createDevelopersRepo(db) {
  async function createDeveloper({ name, email, password }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const existing = await db.queryOne('SELECT id FROM developers WHERE email = ?', [cleanEmail]);
    if (existing) {
      const err = new Error('An account with this email already exists.');
      err.code = 'EMAIL_EXISTS';
      throw err;
    }
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    try {
      await db.execute(
        'INSERT INTO developers (id, name, email, password_hash, email_verified, status, token_version, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [id, String(name).trim(), cleanEmail, await hashPassword(password), 0, 'active', 1, createdAt]
      );
    } catch (err) {
      const code = String(err?.code || '');
      const msg = String(err?.message || '');
      if (code === 'ER_DUP_ENTRY' || code.startsWith('SQLITE_CONSTRAINT') || /UNIQUE constraint failed|Duplicate entry/i.test(msg)) {
        const dupErr = new Error('An account with this email already exists.');
        dupErr.code = 'EMAIL_EXISTS';
        throw dupErr;
      }
      throw err;
    }
    return {
      id,
      name: String(name).trim(),
      email: cleanEmail,
      emailVerified: false,
      status: 'active',
      suspendedAt: null,
      suspendedReason: null,
      deleteRequestedAt: null,
      deleteScheduledAt: null,
      deleteInitiatedBy: null,
      deleteReason: null,
      canCancelDeletion: false,
      tokenVersion: 1,
      createdAt
    };
  }

  async function authenticateDeveloper({ email, password }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const row = await db.queryOne('SELECT * FROM developers WHERE email = ?', [cleanEmail]);
    if (!row) {
      await verifyPassword(password, DUMMY_SCRYPT_HASH);
      return null;
    }
    if (!(await verifyPassword(password, row.password_hash))) return null;
    return formatDeveloperRow(row);
  }

  async function findDeveloperById(id) {
    if (!id) return null;
    const row = await db.queryOne(
      'SELECT id, name, email, email_verified, status, suspended_at, suspended_reason, delete_requested_at, delete_scheduled_at, delete_initiated_by, delete_reason, token_version, created_at FROM developers WHERE id = ?',
      [id]
    );
    return formatDeveloperRow(row);
  }

  async function findDeveloperByEmail(email) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return null;
    const row = await db.queryOne(
      'SELECT id, name, email, email_verified, status, suspended_at, suspended_reason, delete_requested_at, delete_scheduled_at, delete_initiated_by, delete_reason, token_version, created_at FROM developers WHERE email = ?',
      [cleanEmail]
    );
    return formatDeveloperRow(row);
  }

  async function createEmailVerificationToken(developerId, ttlMs = 24 * 60 * 60 * 1000) {
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + ttlMs).toISOString();
    await db.execute(
      'UPDATE developers SET verification_token_hash = ?, verification_expires_at = ? WHERE id = ?',
      [tokenHash, expiresAt, developerId]
    );
    return { token: rawToken, expiresAt };
  }

  async function verifyDeveloperEmailToken(rawToken) {
    const cleanToken = String(rawToken || '').trim();
    if (!cleanToken) return null;
    const tokenHash = crypto.createHash('sha256').update(cleanToken).digest('hex');
    const row = await db.queryOne(
      'SELECT id, verification_expires_at FROM developers WHERE verification_token_hash = ?',
      [tokenHash]
    );
    if (!row) return null;
    const expiresMs = Date.parse(row.verification_expires_at || '');
    if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) {
      return null;
    }
    const updated = await db.execute(
      'UPDATE developers SET email_verified = 1, verification_token_hash = NULL, verification_expires_at = NULL WHERE id = ? AND verification_token_hash = ?',
      [row.id, tokenHash]
    );
    if (!updated.affectedRows) return null;
    return findDeveloperById(row.id);
  }

  async function markDeveloperEmailVerified(developerId) {
    if (!developerId) return null;
    await db.execute(
      'UPDATE developers SET email_verified = 1, verification_token_hash = NULL, verification_expires_at = NULL WHERE id = ?',
      [developerId]
    );
    return findDeveloperById(developerId);
  }

  async function createPasswordResetToken(developerId, ttlMs = 20 * 60 * 1000) {
    const now = Date.now();
    const expiresAt = now + ttlMs;
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const id = crypto.randomUUID();

    await db.execute(
      'UPDATE password_reset_tokens SET used_at = ? WHERE developer_id = ? AND used_at IS NULL',
      [now, developerId]
    );

    await db.execute(
      'INSERT INTO password_reset_tokens (id, developer_id, token_hash, expires_at, used_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [id, developerId, tokenHash, expiresAt, null, now]
    );

    return { token: rawToken, expiresAt };
  }

  async function consumePasswordResetToken(rawToken, newPassword) {
    const cleanToken = String(rawToken || '').trim();
    if (!cleanToken) return null;
    const tokenHash = crypto.createHash('sha256').update(cleanToken).digest('hex');
    const now = Date.now();

    const row = await db.queryOne(
      'SELECT * FROM password_reset_tokens WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?',
      [tokenHash, now]
    );
    if (!row) return null;

    const updated = await db.execute(
      'UPDATE password_reset_tokens SET used_at = ? WHERE id = ? AND used_at IS NULL',
      [now, row.id]
    );
    if (!updated.affectedRows) return null;

    await db.execute(
      'UPDATE developers SET password_hash = ?, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?',
      [await hashPassword(newPassword), row.developer_id]
    );

    return findDeveloperById(row.developer_id);
  }

  async function updateDeveloperProfile(id, { name }) {
    const cleanName = String(name || '').trim().slice(0, 80);
    if (cleanName.length < 2) return null;
    await db.execute('UPDATE developers SET name = ? WHERE id = ?', [cleanName, id]);
    return findDeveloperById(id);
  }

  async function changeDeveloperPassword(id, currentPassword, newPassword) {
    const row = await db.queryOne('SELECT * FROM developers WHERE id = ?', [id]);
    if (!row || !(await verifyPassword(currentPassword, row.password_hash))) return null;
    await db.execute(
      'UPDATE developers SET password_hash = ?, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?',
      [await hashPassword(newPassword), id]
    );
    return findDeveloperById(id);
  }

  async function prunePasswordResetTokens(now = Date.now()) {
    const res = await db.execute(
      'DELETE FROM password_reset_tokens WHERE expires_at < ? OR used_at IS NOT NULL',
      [now]
    );
    return res?.affectedRows ?? 0;
  }

  return {
    createDeveloper,
    authenticateDeveloper,
    findDeveloperById,
    findDeveloperByEmail,
    createEmailVerificationToken,
    verifyDeveloperEmailToken,
    markDeveloperEmailVerified,
    createPasswordResetToken,
    consumePasswordResetToken,
    prunePasswordResetTokens,
    updateDeveloperProfile,
    changeDeveloperPassword
  };
}

module.exports = {
  createDevelopersRepo
};
