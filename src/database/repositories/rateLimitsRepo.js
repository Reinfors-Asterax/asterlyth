function createRateLimitsRepo(db) {
  const isMaria = db.dialect === 'mysql';

  async function consumeRateLimit(bucketKey, now, windowMs) {
    if (isMaria) {
      await db.execute(`
        INSERT INTO rate_limit_buckets (bucket_key, reset_at, request_count)
        VALUES (?, ?, 1)
        ON DUPLICATE KEY UPDATE
          request_count = IF(reset_at <= ?, 1, request_count + 1),
          reset_at = IF(reset_at <= ?, VALUES(reset_at), reset_at)
      `, [bucketKey, now + windowMs, now, now]);
      return db.queryOne('SELECT request_count, reset_at FROM rate_limit_buckets WHERE bucket_key = ?', [bucketKey]);
    }
    return db.queryOne(`
      INSERT INTO rate_limit_buckets (bucket_key, reset_at, request_count)
      VALUES (?, ?, 1)
      ON CONFLICT(bucket_key) DO UPDATE SET
        request_count = CASE WHEN rate_limit_buckets.reset_at <= ? THEN 1 ELSE rate_limit_buckets.request_count + 1 END,
        reset_at = CASE WHEN rate_limit_buckets.reset_at <= ? THEN excluded.reset_at ELSE rate_limit_buckets.reset_at END
      RETURNING request_count, reset_at
    `, [bucketKey, now + windowMs, now, now]);
  }

  async function pruneRateLimitBuckets(now = Date.now()) {
    const res = await db.execute('DELETE FROM rate_limit_buckets WHERE reset_at <= ?', [now]);
    return res?.affectedRows ?? 0;
  }

  async function pruneConsumedTokens(now = Date.now()) {
    const res = await db.execute('DELETE FROM consumed_tokens WHERE expires_at < ?', [now]);
    return res?.affectedRows ?? 0;
  }

  async function claimOneTimeToken(jti, expiresAt) {
    const cleanJti = String(jti || '').trim();
    if (!cleanJti) return false;
    const now = Date.now();
    try {
      await db.execute('INSERT INTO consumed_tokens (jti, expires_at) VALUES (?, ?)', [cleanJti, Number(expiresAt) || now + 600_000]);
      if (Math.random() < 0.05) {
        db.execute('DELETE FROM consumed_tokens WHERE expires_at < ?', [now]).catch(() => {});
      }
      return true;
    } catch (err) {
      const code = String(err?.code || '');
      const msg = String(err?.message || '');
      if (code === 'ER_DUP_ENTRY' || code === 'SQLITE_CONSTRAINT_PRIMARYKEY' || code === 'SQLITE_CONSTRAINT' || /UNIQUE constraint failed|Duplicate entry/i.test(msg)) {
        return false;
      }
      throw err;
    }
  }

  return {
    consumeRateLimit,
    pruneRateLimitBuckets,
    pruneConsumedTokens,
    claimOneTimeToken
  };
}

module.exports = {
  createRateLimitsRepo
};
