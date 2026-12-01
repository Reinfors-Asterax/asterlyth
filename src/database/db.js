const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');

function safeJsonParse(raw, fallback) {
  if (raw !== null && typeof raw === 'object') return raw;
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, key] = String(storedHash || '').split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(String(password), salt, 64);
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

function formatApiKeyRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    developerId: row.developer_id || null,
    siteName: row.site_name,
    apiKey: row.api_key,
    siteKey: row.site_key || null,
    webhookUrl: row.webhook_url,
    webhookSecret: row.webhook_secret,
    settings: safeJsonParse(row.settings_json, {}),
    status: row.status,
    createdAt: row.created_at
  };
}

function createDatabase(configOrPath = {}) {
  const opts = typeof configOrPath === 'string'
    ? { dbType: 'sqlite', dbPath: configOrPath }
    : {
        dbType: String(configOrPath.dbType || process.env.DB_TYPE || (process.env.DB_HOST ? 'mariadb' : 'sqlite')).toLowerCase(),
        dbPath: configOrPath.dbPath || process.env.DB_PATH || './data/asterlyth.sqlite',
        dbHost: configOrPath.dbHost || process.env.DB_HOST || '127.0.0.1',
        dbPort: Number(configOrPath.dbPort || process.env.DB_PORT || 3306),
        dbUser: configOrPath.dbUser || process.env.DB_USER || 'root',
        dbPassword: configOrPath.dbPassword !== undefined ? configOrPath.dbPassword : (process.env.DB_PASSWORD || ''),
        dbName: configOrPath.dbName || process.env.DB_NAME || 'asterlyth',
        dbSsl: configOrPath.dbSsl !== undefined ? Boolean(configOrPath.dbSsl) : /^(true|1|yes)$/i.test(String(process.env.DB_SSL || '')),
        dbConnectionLimit: Number(configOrPath.dbConnectionLimit || process.env.DB_CONNECTION_LIMIT || 10)
      };

  const isMaria = opts.dbType === 'mariadb' || opts.dbType === 'mysql';
  let sqlite = null;
  let pool = null;

  async function init() {
    if (isMaria) {
      const isServerless = process.env.VERCEL === '1';
      pool = mysql.createPool({
        host: opts.dbHost,
        port: opts.dbPort,
        user: opts.dbUser,
        password: opts.dbPassword,
        database: opts.dbName,
        waitForConnections: true,
        connectionLimit: isServerless ? Math.min(opts.dbConnectionLimit, 4) : opts.dbConnectionLimit,
        connectTimeout: 5000,
        enableKeepAlive: true,
        keepAliveInitialDelay: 10000,
        ssl: opts.dbSsl ? { rejectUnauthorized: false } : undefined
      });

      // Batch 1: independent base tables in parallel (cuts cold-start round trips)
      await Promise.all([
        pool.query(`
          CREATE TABLE IF NOT EXISTS developers (
            id VARCHAR(64) PRIMARY KEY,
            name VARCHAR(120) NOT NULL,
            email VARCHAR(255) NOT NULL UNIQUE,
            password_hash VARCHAR(255) NOT NULL,
            token_version INT NOT NULL DEFAULT 1,
            created_at VARCHAR(40) NOT NULL
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `),
        pool.query(`
          CREATE TABLE IF NOT EXISTS api_keys (
            id VARCHAR(64) PRIMARY KEY,
            developer_id VARCHAR(64) NULL,
            site_name VARCHAR(120) NOT NULL,
            api_key VARCHAR(128) NOT NULL UNIQUE,
            site_key VARCHAR(128) NULL UNIQUE,
            webhook_url VARCHAR(500) NULL,
            webhook_secret VARCHAR(128) NOT NULL,
            settings_json LONGTEXT NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'active',
            created_at VARCHAR(40) NOT NULL,
            INDEX idx_api_keys_dev (developer_id)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `),
        pool.query(`
          CREATE TABLE IF NOT EXISTS verifications (
            id BIGINT AUTO_INCREMENT PRIMARY KEY,
            site_id VARCHAR(64) NOT NULL,
            user_id VARCHAR(128) NOT NULL,
            ip_address VARCHAR(64) NOT NULL,
            device_fingerprint VARCHAR(128) NOT NULL,
            gpu_model VARCHAR(255) NULL,
            gpu_hash VARCHAR(128) NULL,
            cpu_hash VARCHAR(128) NULL,
            screen_res VARCHAR(32) NULL,
            cpu_cores INT NOT NULL DEFAULT 0,
            platform VARCHAR(128) NULL,
            audio_hash VARCHAR(128) NULL,
            webgl_caps VARCHAR(255) NULL,
            environment_hash VARCHAR(128) NULL,
            media_capabilities_hash VARCHAR(128) NULL,
            server_device_id VARCHAR(128) NULL,
            browser_signals_json LONGTEXT NULL,
            is_vpn TINYINT(1) NOT NULL DEFAULT 0,
            is_alt TINYINT(1) NOT NULL DEFAULT 0,
            is_mobile TINYINT(1) NOT NULL DEFAULT 0,
            matched_user_id VARCHAR(128) NULL,
            risk_score INT NOT NULL DEFAULT 0,
            risk_signals_json LONGTEXT NULL,
            status VARCHAR(20) NOT NULL,
            outcome_reason TEXT NULL,
            verified_at VARCHAR(40) NOT NULL,
            INDEX idx_verifications_site_user (site_id, user_id, verified_at),
            INDEX idx_verifications_site_fp (site_id, device_fingerprint),
            INDEX idx_verifications_site_ip (site_id, ip_address),
            INDEX idx_verifications_site_sdid (site_id, server_device_id)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `),
        pool.query(`
          CREATE TABLE IF NOT EXISTS whitelists (
            id VARCHAR(64) PRIMARY KEY,
            site_id VARCHAR(64) NOT NULL,
            type VARCHAR(16) NOT NULL,
            value VARCHAR(255) NOT NULL,
            note VARCHAR(255) NULL,
            created_at VARCHAR(40) NOT NULL,
            UNIQUE KEY uq_whitelist_site_type_val (site_id, type, value)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `),
        pool.query(`
          CREATE TABLE IF NOT EXISTS consumed_tokens (
            jti VARCHAR(96) PRIMARY KEY,
            expires_at BIGINT NOT NULL,
            INDEX idx_consumed_exp (expires_at)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `)
      ]);

      // Batch 2: FK-dependent tables + lightweight column migrations in parallel
      await Promise.all([
        pool.query(`
          CREATE TABLE IF NOT EXISTS password_reset_tokens (
            id VARCHAR(64) PRIMARY KEY,
            developer_id VARCHAR(64) NOT NULL,
            token_hash VARCHAR(128) NOT NULL UNIQUE,
            expires_at BIGINT NOT NULL,
            used_at BIGINT NULL,
            created_at BIGINT NOT NULL,
            INDEX idx_reset_dev (developer_id),
            CONSTRAINT fk_reset_developer FOREIGN KEY (developer_id) REFERENCES developers(id) ON DELETE CASCADE
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `),
        pool.query(`
          CREATE TABLE IF NOT EXISTS verification_sessions (
            session_id VARCHAR(96) PRIMARY KEY,
            api_key_id VARCHAR(64) NOT NULL,
            external_user_id VARCHAR(128) NOT NULL,
            redirect_url VARCHAR(500) NULL,
            metadata_json LONGTEXT NOT NULL,
            policy_json LONGTEXT NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'pending',
            result_json LONGTEXT NULL,
            created_at BIGINT NOT NULL,
            expires_at BIGINT NOT NULL,
            INDEX idx_sessions_api_key (api_key_id, created_at),
            CONSTRAINT fk_sessions_api_key FOREIGN KEY (api_key_id) REFERENCES api_keys(id) ON DELETE CASCADE
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `),
        pool.query("SHOW COLUMNS FROM developers LIKE 'token_version'")
          .then(async ([devCols]) => {
            if (!devCols.length) {
              await pool.query('ALTER TABLE developers ADD COLUMN token_version INT NOT NULL DEFAULT 1 AFTER password_hash');
            }
          })
          .catch(() => {}),
        pool.query("SHOW COLUMNS FROM api_keys LIKE 'site_key'")
          .then(async ([cols]) => {
            if (!cols.length) {
              await pool.query('ALTER TABLE api_keys ADD COLUMN site_key VARCHAR(128) NULL UNIQUE AFTER api_key');
            }
            const [missing] = await pool.query("SELECT id FROM api_keys WHERE site_key IS NULL OR site_key = ''");
            for (const r of missing) {
              await pool.query('UPDATE api_keys SET site_key = ? WHERE id = ?', [generateSiteKey(), r.id]);
            }
          })
          .catch(() => {})
      ]);
      return;
    }

    if (opts.dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(path.resolve(opts.dbPath)), { recursive: true });
    }
    const Database = require('better-sqlite3');
    sqlite = new Database(opts.dbPath);
    sqlite.pragma('journal_mode = WAL');
    sqlite.pragma('foreign_keys = ON');

    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS developers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        token_version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS password_reset_tokens (
        id TEXT PRIMARY KEY,
        developer_id TEXT NOT NULL,
        token_hash TEXT UNIQUE NOT NULL,
        expires_at INTEGER NOT NULL,
        used_at INTEGER,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (developer_id) REFERENCES developers(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_reset_dev ON password_reset_tokens(developer_id);

      CREATE TABLE IF NOT EXISTS api_keys (
        id TEXT PRIMARY KEY,
        developer_id TEXT,
        site_name TEXT NOT NULL,
        api_key TEXT UNIQUE NOT NULL,
        site_key TEXT UNIQUE,
        webhook_url TEXT,
        webhook_secret TEXT NOT NULL,
        settings_json TEXT NOT NULL DEFAULT '{}',
        status TEXT NOT NULL DEFAULT 'active',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS verification_sessions (
        session_id TEXT PRIMARY KEY,
        api_key_id TEXT NOT NULL,
        external_user_id TEXT NOT NULL,
        redirect_url TEXT,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        policy_json TEXT NOT NULL DEFAULT '{}',
        status TEXT NOT NULL DEFAULT 'pending',
        result_json TEXT,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        FOREIGN KEY (api_key_id) REFERENCES api_keys(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_sessions_api_key ON verification_sessions(api_key_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS verifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        site_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        ip_address TEXT NOT NULL,
        device_fingerprint TEXT NOT NULL,
        gpu_model TEXT,
        gpu_hash TEXT,
        cpu_hash TEXT,
        screen_res TEXT,
        cpu_cores INTEGER NOT NULL DEFAULT 0,
        platform TEXT,
        audio_hash TEXT,
        webgl_caps TEXT,
        environment_hash TEXT,
        media_capabilities_hash TEXT,
        server_device_id TEXT,
        browser_signals_json TEXT,
        is_vpn INTEGER NOT NULL DEFAULT 0,
        is_alt INTEGER NOT NULL DEFAULT 0,
        is_mobile INTEGER NOT NULL DEFAULT 0,
        matched_user_id TEXT,
        risk_score INTEGER NOT NULL DEFAULT 0,
        risk_signals_json TEXT,
        status TEXT NOT NULL,
        outcome_reason TEXT,
        verified_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_verifications_site_user ON verifications(site_id, user_id, verified_at DESC);
      CREATE INDEX IF NOT EXISTS idx_verifications_site_fp ON verifications(site_id, device_fingerprint);
      CREATE INDEX IF NOT EXISTS idx_verifications_site_ip ON verifications(site_id, ip_address);
      CREATE INDEX IF NOT EXISTS idx_verifications_site_sdid ON verifications(site_id, server_device_id);

      CREATE TABLE IF NOT EXISTS whitelists (
        id TEXT PRIMARY KEY,
        site_id TEXT NOT NULL,
        type TEXT NOT NULL,
        value TEXT NOT NULL,
        note TEXT,
        created_at TEXT NOT NULL,
        UNIQUE(site_id, type, value)
      );

      CREATE TABLE IF NOT EXISTS consumed_tokens (
        jti TEXT PRIMARY KEY,
        expires_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_consumed_exp ON consumed_tokens(expires_at);
    `);

    try {
      const devCols = sqlite.prepare(`PRAGMA table_info(developers)`).all();
      if (!devCols.some(c => c.name === 'token_version')) {
        sqlite.exec(`ALTER TABLE developers ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1`);
      }
      const cols = sqlite.prepare(`PRAGMA table_info(api_keys)`).all();
      if (!cols.some(c => c.name === 'developer_id')) {
        sqlite.exec(`ALTER TABLE api_keys ADD COLUMN developer_id TEXT`);
      }
      if (!cols.some(c => c.name === 'site_key')) {
        sqlite.exec(`ALTER TABLE api_keys ADD COLUMN site_key TEXT`);
        sqlite.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_api_keys_site_key ON api_keys(site_key)`);
      }
      const missing = sqlite.prepare("SELECT id FROM api_keys WHERE site_key IS NULL OR site_key = ''").all();
      const upd = sqlite.prepare('UPDATE api_keys SET site_key = ? WHERE id = ?');
      for (const r of missing) {
        upd.run(generateSiteKey(), r.id);
      }
    } catch {
      // Ignore
    }
  }

  const readyPromise = init();

  async function queryAll(sql, params = []) {
    await readyPromise;
    if (isMaria) {
      const [rows] = await pool.query(sql, params);
      return rows;
    }
    return sqlite.prepare(sql).all(...params);
  }

  async function queryOne(sql, params = []) {
    await readyPromise;
    if (isMaria) {
      const [rows] = await pool.query(sql, params);
      return rows[0] || null;
    }
    return sqlite.prepare(sql).get(...params) || null;
  }

  async function execute(sql, params = []) {
    await readyPromise;
    if (isMaria) {
      const [result] = await pool.query(sql, params);
      return { insertId: result.insertId, affectedRows: result.affectedRows };
    }
    const info = sqlite.prepare(sql).run(...params);
    return { insertId: info.lastInsertRowid, affectedRows: info.changes };
  }

  async function createDeveloper({ name, email, password }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const existing = await queryOne('SELECT id FROM developers WHERE email = ?', [cleanEmail]);
    if (existing) {
      const err = new Error('An account with this email already exists.');
      err.code = 'EMAIL_EXISTS';
      throw err;
    }
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    await execute(
      'INSERT INTO developers (id, name, email, password_hash, token_version, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [id, String(name).trim(), cleanEmail, hashPassword(password), 1, createdAt]
    );
    return { id, name: String(name).trim(), email: cleanEmail, tokenVersion: 1, createdAt };
  }

  async function authenticateDeveloper({ email, password }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const row = await queryOne('SELECT * FROM developers WHERE email = ?', [cleanEmail]);
    if (!row || !verifyPassword(password, row.password_hash)) return null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      tokenVersion: Number(row.token_version || 1),
      createdAt: row.created_at
    };
  }

  async function findDeveloperById(id) {
    if (!id) return null;
    const row = await queryOne('SELECT id, name, email, token_version, created_at FROM developers WHERE id = ?', [id]);
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      tokenVersion: Number(row.token_version || 1),
      createdAt: row.created_at
    };
  }

  async function findDeveloperByEmail(email) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return null;
    const row = await queryOne('SELECT id, name, email, token_version, created_at FROM developers WHERE email = ?', [cleanEmail]);
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      tokenVersion: Number(row.token_version || 1),
      createdAt: row.created_at
    };
  }

  async function createPasswordResetToken(developerId, ttlMs = 20 * 60 * 1000) {
    const now = Date.now();
    const expiresAt = now + ttlMs;
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const id = crypto.randomUUID();

    // Invalidate any prior unused reset tokens for this developer
    await execute(
      'UPDATE password_reset_tokens SET used_at = ? WHERE developer_id = ? AND used_at IS NULL',
      [now, developerId]
    );

    await execute(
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

    const row = await queryOne(
      'SELECT * FROM password_reset_tokens WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?',
      [tokenHash, now]
    );
    if (!row) return null;

    const updated = await execute(
      'UPDATE password_reset_tokens SET used_at = ? WHERE id = ? AND used_at IS NULL',
      [now, row.id]
    );
    if (!updated.affectedRows) return null;

    await execute(
      'UPDATE developers SET password_hash = ?, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?',
      [hashPassword(newPassword), row.developer_id]
    );

    return await findDeveloperById(row.developer_id);
  }

  async function updateDeveloperProfile(id, { name }) {
    const cleanName = String(name || '').trim().slice(0, 80);
    if (cleanName.length < 2) return null;
    await execute('UPDATE developers SET name = ? WHERE id = ?', [cleanName, id]);
    return findDeveloperById(id);
  }

  async function changeDeveloperPassword(id, currentPassword, newPassword) {
    const row = await queryOne('SELECT * FROM developers WHERE id = ?', [id]);
    if (!row || !verifyPassword(currentPassword, row.password_hash)) return null;
    await execute(
      'UPDATE developers SET password_hash = ?, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?',
      [hashPassword(newPassword), id]
    );
    return findDeveloperById(id);
  }

  async function createApiKey({ siteName, webhookUrl = null, settings = {}, developerId = null }) {
    const id = crypto.randomUUID();
    const apiKey = generateApiKey();
    const siteKey = generateSiteKey();
    const webhookSecret = generateWebhookSecret();
    const createdAt = new Date().toISOString();

    await execute(
      'INSERT INTO api_keys (id, developer_id, site_name, api_key, site_key, webhook_url, webhook_secret, settings_json, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, developerId || null, String(siteName).trim(), apiKey, siteKey, webhookUrl || null, webhookSecret, JSON.stringify(settings || {}), 'active', createdAt]
    );

    return {
      id,
      developerId: developerId || null,
      siteName: String(siteName).trim(),
      apiKey,
      siteKey,
      webhookUrl: webhookUrl || null,
      webhookSecret,
      settings: settings || {},
      status: 'active',
      createdAt
    };
  }

  async function findApiKey(rawKey) {
    if (!rawKey || typeof rawKey !== 'string') return null;
    const row = await queryOne("SELECT * FROM api_keys WHERE api_key = ? AND status = 'active'", [rawKey.trim()]);
    return formatApiKeyRow(row);
  }

  async function findApiKeyBySiteKey(rawSiteKey) {
    if (!rawSiteKey || typeof rawSiteKey !== 'string') return null;
    const row = await queryOne("SELECT * FROM api_keys WHERE site_key = ? AND status = 'active'", [rawSiteKey.trim()]);
    return formatApiKeyRow(row);
  }

  async function findApiKeyById(id) {
    const row = await queryOne('SELECT * FROM api_keys WHERE id = ?', [id]);
    return formatApiKeyRow(row);
  }

  async function listApiKeysByDeveloper(developerId) {
    const rows = await queryAll('SELECT * FROM api_keys WHERE developer_id = ? ORDER BY created_at DESC', [developerId]);
    return rows.map(formatApiKeyRow);
  }

  async function updateApiKeyProject(id, developerId, { siteName, webhookUrl, settings, status }) {
    const existing = await queryOne('SELECT * FROM api_keys WHERE id = ? AND developer_id = ?', [id, developerId]);
    if (!existing) return null;

    const nextSiteName = siteName !== undefined ? String(siteName).trim().slice(0, 100) : existing.site_name;
    const nextWebhookUrl = webhookUrl !== undefined ? (webhookUrl ? String(webhookUrl).trim().slice(0, 500) : null) : existing.webhook_url;
    const nextSettings = settings !== undefined ? JSON.stringify(settings || {}) : existing.settings_json;
    const nextStatus = status !== undefined && ['active', 'revoked'].includes(status) ? status : existing.status;

    await execute(
      'UPDATE api_keys SET site_name = ?, webhook_url = ?, settings_json = ?, status = ? WHERE id = ? AND developer_id = ?',
      [nextSiteName, nextWebhookUrl, nextSettings, nextStatus, id, developerId]
    );

    return findApiKeyById(id);
  }

  async function rotateApiKey(id, developerId) {
    const existing = await queryOne('SELECT * FROM api_keys WHERE id = ? AND developer_id = ?', [id, developerId]);
    if (!existing) return null;
    const nextKey = generateApiKey();
    await execute('UPDATE api_keys SET api_key = ? WHERE id = ? AND developer_id = ?', [nextKey, id, developerId]);
    return findApiKeyById(id);
  }

  async function deleteApiKeyProject(id, developerId) {
    const existing = await queryOne('SELECT id FROM api_keys WHERE id = ? AND developer_id = ?', [id, developerId]);
    if (!existing) return false;
    await execute('DELETE FROM verifications WHERE site_id = ?', [id]);
    await execute('DELETE FROM whitelists WHERE site_id = ?', [id]);
    const res = await execute('DELETE FROM api_keys WHERE id = ? AND developer_id = ?', [id, developerId]);
    return res.affectedRows > 0;
  }

  async function getDailyAnalytics(siteId, days = 7) {
    const safeDays = Math.max(1, Math.min(Number(days) || 7, 90));
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - (safeDays - 1));
    const cutoffIso = start.toISOString();

    const rows = await queryAll(`
      SELECT
        SUBSTR(verified_at, 1, 10) AS day,
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'passed' THEN 1 ELSE 0 END) AS passed,
        SUM(CASE WHEN status = 'review' THEN 1 ELSE 0 END) AS review,
        SUM(CASE WHEN status = 'blocked' THEN 1 ELSE 0 END) AS blocked,
        ROUND(AVG(risk_score), 1) AS avgRiskScore
      FROM verifications
      WHERE site_id = ? AND verified_at >= ?
      GROUP BY SUBSTR(verified_at, 1, 10)
      ORDER BY day ASC
    `, [siteId, cutoffIso]);

    const byDay = new Map(rows.map(r => [String(r.day), r]));
    const series = [];
    for (let i = 0; i < safeDays; i += 1) {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i);
      const isoDay = d.toISOString().slice(0, 10);
      const hit = byDay.get(isoDay);
      series.push({
        date: isoDay,
        label: safeDays <= 7
          ? d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }).slice(0, 2)
          : isoDay.slice(5),
        total: Number(hit?.total || 0),
        passed: Number(hit?.passed || 0),
        review: Number(hit?.review || 0),
        blocked: Number(hit?.blocked || 0),
        avgRiskScore: Number(hit?.avgRiskScore || 0)
      });
    }
    return series;
  }

  async function getSiteStats(siteId) {
    const row = await queryOne(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'passed' THEN 1 ELSE 0 END) AS passed,
        SUM(CASE WHEN status = 'review' THEN 1 ELSE 0 END) AS review,
        SUM(CASE WHEN status = 'blocked' THEN 1 ELSE 0 END) AS blocked,
        SUM(CASE WHEN is_vpn = 1 THEN 1 ELSE 0 END) AS vpnCount,
        SUM(CASE WHEN is_alt = 1 THEN 1 ELSE 0 END) AS altCount,
        ROUND(AVG(risk_score), 1) AS avgRiskScore
      FROM verifications
      WHERE site_id = ?
    `, [siteId]);

    return {
      total: Number(row?.total || 0),
      passed: Number(row?.passed || 0),
      review: Number(row?.review || 0),
      blocked: Number(row?.blocked || 0),
      vpnCount: Number(row?.vpnCount || 0),
      altCount: Number(row?.altCount || 0),
      avgRiskScore: Number(row?.avgRiskScore || 0)
    };
  }

  async function createSession({ apiKeyId, userId, redirectUrl = null, metadata = {}, policy = {}, ttlMs = 15 * 60 * 1000 }) {
    const sessionId = `ses_${crypto.randomBytes(20).toString('base64url')}`;
    const now = Date.now();
    const expiresAt = now + ttlMs;

    await execute(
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
    const row = await queryOne('SELECT * FROM verification_sessions WHERE session_id = ?', [sessionId]);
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
    await execute(
      'UPDATE verification_sessions SET status = ?, result_json = ? WHERE session_id = ?',
      [status, JSON.stringify(result), sessionId]
    );
  }

  async function findCandidateRecords(siteId, excludeUserId, {
    deviceFingerprint,
    serverDeviceId,
    ipAddress,
    gpuHash,
    cpuHash,
    environmentHash,
    mediaCapabilitiesHash
  }) {
    const clauses = [];
    const params = [siteId, excludeUserId];

    if (serverDeviceId) { clauses.push('server_device_id = ?'); params.push(serverDeviceId); }
    if (deviceFingerprint && deviceFingerprint !== 'unknown') { clauses.push('device_fingerprint = ?'); params.push(deviceFingerprint); }
    if (ipAddress) { clauses.push('ip_address = ?'); params.push(ipAddress); }
    if (gpuHash) { clauses.push('gpu_hash = ?'); params.push(gpuHash); }
    if (cpuHash) { clauses.push('cpu_hash = ?'); params.push(cpuHash); }
    if (environmentHash) { clauses.push('environment_hash = ?'); params.push(environmentHash); }
    if (mediaCapabilitiesHash) { clauses.push('media_capabilities_hash = ?'); params.push(mediaCapabilitiesHash); }

    if (clauses.length === 0) return [];

    return queryAll(`
      SELECT *
      FROM verifications
      WHERE site_id = ?
        AND user_id != ?
        AND (${clauses.join(' OR ')})
      ORDER BY id DESC
      LIMIT 100
    `, params);
  }

  async function recordVerification(entry) {
    const verifiedAt = new Date().toISOString();
    const info = await execute(`
      INSERT INTO verifications (
        site_id, user_id, ip_address, device_fingerprint,
        gpu_model, gpu_hash, cpu_hash, screen_res, cpu_cores, platform,
        audio_hash, webgl_caps, environment_hash, media_capabilities_hash,
        server_device_id, browser_signals_json, is_vpn, is_alt, is_mobile,
        matched_user_id, risk_score, risk_signals_json, status, outcome_reason, verified_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      entry.siteId,
      entry.userId,
      entry.ipAddress,
      entry.deviceFingerprint,
      entry.gpuModel || null,
      entry.gpuHash || null,
      entry.cpuHash || null,
      entry.screenRes || null,
      entry.cpuCores || 0,
      entry.platform || null,
      entry.audioHash || null,
      entry.webglCaps || null,
      entry.environmentHash || null,
      entry.mediaCapabilitiesHash || null,
      entry.serverDeviceId || null,
      entry.browserSignals ? JSON.stringify(entry.browserSignals) : null,
      entry.isVpn ? 1 : 0,
      entry.isAlt ? 1 : 0,
      entry.isMobile ? 1 : 0,
      entry.matchedUserId || null,
      entry.riskScore || 0,
      entry.riskSignals ? JSON.stringify(entry.riskSignals) : null,
      entry.status,
      entry.outcomeReason || null,
      verifiedAt
    ]);

    return { id: info.insertId, verifiedAt };
  }

  async function listVerifications(siteId, { userId = null, search = null, status = null, limit = 50, offset = 0 } = {}) {
    const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 200));
    const safeOffset = Math.max(0, Number(offset) || 0);
    const cols = `id, site_id, user_id, ip_address, device_fingerprint, gpu_model, screen_res, cpu_cores, platform, browser_signals_json, is_vpn, is_alt, is_mobile, matched_user_id, risk_score, risk_signals_json, status, outcome_reason, verified_at`;
    const conditions = ['site_id = ?'];
    const params = [siteId];

    if (userId) {
      conditions.push('user_id = ?');
      params.push(String(userId));
    }
    if (search) {
      const like = `%${String(search).trim()}%`;
      conditions.push('(user_id LIKE ? OR ip_address LIKE ? OR device_fingerprint LIKE ?)');
      params.push(like, like, like);
    }
    if (status && ['passed', 'review', 'blocked'].includes(String(status))) {
      conditions.push('status = ?');
      params.push(String(status));
    }

    params.push(safeLimit, safeOffset);
    return queryAll(`
      SELECT ${cols}
      FROM verifications
      WHERE ${conditions.join(' AND ')}
      ORDER BY id DESC
      LIMIT ? OFFSET ?
    `, params);
  }

  async function addWhitelistEntry({ siteId, type, value, note = '' }) {
    const cleanType = String(type || '').toLowerCase();
    if (!['ip', 'device', 'user'].includes(cleanType)) {
      throw new Error('Whitelist type must be ip, device, or user.');
    }
    const cleanValue = String(value || '').trim().slice(0, 255);
    if (!cleanValue) {
      throw new Error('Whitelist value is required.');
    }
    const existing = await queryOne(
      'SELECT * FROM whitelists WHERE site_id = ? AND type = ? AND value = ?',
      [siteId, cleanType, cleanValue]
    );
    if (existing) return existing;

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    await execute(
      'INSERT INTO whitelists (id, site_id, type, value, note, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [id, siteId, cleanType, cleanValue, note ? String(note).trim().slice(0, 255) : null, createdAt]
    );
    return { id, site_id: siteId, type: cleanType, value: cleanValue, note: note || null, created_at: createdAt };
  }

  async function listWhitelistEntries(siteId) {
    return queryAll('SELECT * FROM whitelists WHERE site_id = ? ORDER BY created_at DESC', [siteId]);
  }

  async function removeWhitelistEntry(siteId, id) {
    const res = await execute('DELETE FROM whitelists WHERE id = ? AND site_id = ?', [id, siteId]);
    return res.affectedRows > 0;
  }

  async function findMatchingWhitelist(siteId, { ipAddress, deviceFingerprint, userId }) {
    const checks = [];
    const params = [siteId];
    if (ipAddress) { checks.push("(type = 'ip' AND value = ?)"); params.push(ipAddress); }
    if (deviceFingerprint && deviceFingerprint !== 'unknown') { checks.push("(type = 'device' AND value = ?)"); params.push(deviceFingerprint); }
    if (userId) { checks.push("(type = 'user' AND value = ?)"); params.push(userId); }
    if (!checks.length) return null;
    return queryOne(`SELECT * FROM whitelists WHERE site_id = ? AND (${checks.join(' OR ')}) LIMIT 1`, params);
  }

  async function updateVerificationUserId(verificationId, userId) {
    if (!verificationId || !userId) return;
    await execute('UPDATE verifications SET user_id = ? WHERE id = ?', [String(userId), verificationId]);
  }

  async function deleteVerificationsByUser(siteId, userId) {
    const cleanUserId = String(userId);
    const res = await execute('DELETE FROM verifications WHERE site_id = ? AND user_id = ?', [siteId, cleanUserId]);
    await execute("DELETE FROM whitelists WHERE site_id = ? AND type = 'user' AND value = ?", [siteId, cleanUserId]);
    return res.affectedRows;
  }

  async function purgeOldVerifications(siteId, retentionDays = 90) {
    const days = Math.max(1, Math.min(3650, Number(retentionDays) || 90));
    const cutoff = new Date(Date.now() - days * 86_400_000).toISOString();
    const res = await execute('DELETE FROM verifications WHERE site_id = ? AND verified_at < ?', [siteId, cutoff]);
    return res.affectedRows;
  }

  async function purgeAllExpiredVerifications() {
    const sites = await queryAll('SELECT id, settings_json FROM sites');
    let totalPurged = 0;
    for (const site of sites) {
      let retentionDays = 90;
      try {
        const parsed = JSON.parse(site.settings_json || '{}');
        if (parsed.retentionDays) retentionDays = Number(parsed.retentionDays);
      } catch {}
      totalPurged += await purgeOldVerifications(site.id, retentionDays);
    }
    return totalPurged;
  }

  async function claimOneTimeToken(jti, expiresAt) {
    const cleanJti = String(jti || '').trim();
    if (!cleanJti) return false;
    const now = Date.now();
    try {
      await execute('INSERT INTO consumed_tokens (jti, expires_at) VALUES (?, ?)', [cleanJti, Number(expiresAt) || now + 600_000]);
      if (Math.random() < 0.05) {
        execute('DELETE FROM consumed_tokens WHERE expires_at < ?', [now]).catch(() => {});
      }
      return true;
    } catch (err) {
      const code = String(err?.code || '');
      const msg = String(err?.message || '');
      // Unique constraint violation means another request already claimed this token
      if (code === 'ER_DUP_ENTRY' || code === 'SQLITE_CONSTRAINT_PRIMARYKEY' || code === 'SQLITE_CONSTRAINT' || /UNIQUE constraint failed|Duplicate entry/i.test(msg)) {
        return false;
      }
      // Fail closed on unexpected DB errors rather than silently allowing replay
      throw err;
    }
  }

  async function close() {
    await readyPromise.catch(() => {});
    if (pool) await pool.end();
    if (sqlite) sqlite.close();
  }

  return {
    dbType: opts.dbType,
    ready: readyPromise,
    createDeveloper,
    authenticateDeveloper,
    findDeveloperById,
    findDeveloperByEmail,
    createPasswordResetToken,
    consumePasswordResetToken,
    updateDeveloperProfile,
    changeDeveloperPassword,
    createApiKey,
    findApiKey,
    findApiKeyBySiteKey,
    findApiKeyById,
    listApiKeysByDeveloper,
    updateApiKeyProject,
    rotateApiKey,
    deleteApiKeyProject,
    getSiteStats,
    getDailyAnalytics,
    createSession,
    getSession,
    updateSessionResult,
    findCandidateRecords,
    recordVerification,
    listVerifications,
    addWhitelistEntry,
    listWhitelistEntries,
    removeWhitelistEntry,
    findMatchingWhitelist,
    updateVerificationUserId,
    deleteVerificationsByUser,
    purgeOldVerifications,
    purgeAllExpiredVerifications,
    claimOneTimeToken,
    close
  };
}

module.exports = {
  createDatabase
};
