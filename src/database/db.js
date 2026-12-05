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

function formatDeveloperRow(row) {
  if (!row) return null;
  const deleteScheduledAt = row.delete_scheduled_at || null;
  const deleteInitiatedBy = row.delete_initiated_by || null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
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
        dbSslCa: configOrPath.dbSslCa || process.env.DB_SSL_CA || '',
        dbSslCaBase64: configOrPath.dbSslCaBase64 || process.env.DB_SSL_CA_BASE64 || '',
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
        ssl: opts.dbSsl
          ? {
              rejectUnauthorized: true,
              ...(opts.dbSslCaBase64
                ? { ca: Buffer.from(opts.dbSslCaBase64, 'base64') }
                : opts.dbSslCa
                  ? { ca: fs.readFileSync(opts.dbSslCa) }
                  : {})
            }
          : undefined
      });

      // Batch 1: independent base tables in parallel (cuts cold-start round trips)
      await Promise.all([
        pool.query(`
          CREATE TABLE IF NOT EXISTS developers (
            id VARCHAR(64) PRIMARY KEY,
            name VARCHAR(120) NOT NULL,
            email VARCHAR(255) NOT NULL UNIQUE,
            password_hash VARCHAR(255) NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'active',
            suspended_at VARCHAR(40) NULL,
            suspended_reason TEXT NULL,
            delete_requested_at VARCHAR(40) NULL,
            delete_scheduled_at VARCHAR(40) NULL,
            delete_initiated_by VARCHAR(16) NULL,
            delete_reason TEXT NULL,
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
            INDEX idx_verifications_site_sdid (site_id, server_device_id),
            INDEX idx_verifications_site_id (site_id, id)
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
        `),
        pool.query(`
          CREATE TABLE IF NOT EXISTS admin_audit_logs (
            id VARCHAR(64) PRIMARY KEY,
            action VARCHAR(64) NOT NULL,
            target_type VARCHAR(32) NOT NULL,
            target_id VARCHAR(64) NOT NULL,
            target_label VARCHAR(255) NULL,
            reason TEXT NULL,
            ip_address VARCHAR(64) NULL,
            created_at VARCHAR(40) NOT NULL,
            INDEX idx_admin_audit_created (created_at)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `),
        pool.query(`
          CREATE TABLE IF NOT EXISTS rate_limit_buckets (
            bucket_key CHAR(64) PRIMARY KEY,
            reset_at BIGINT NOT NULL,
            request_count INT NOT NULL,
            INDEX idx_rate_limit_reset (reset_at)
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
        pool.query("SHOW COLUMNS FROM developers")
          .then(async ([devCols]) => {
            const names = new Set(devCols.map(c => c.Field));
            if (!names.has('token_version')) {
              await pool.query('ALTER TABLE developers ADD COLUMN token_version INT NOT NULL DEFAULT 1 AFTER password_hash');
            }
            if (!names.has('status')) {
              await pool.query("ALTER TABLE developers ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'active' AFTER password_hash");
            }
            if (!names.has('suspended_at')) {
              await pool.query('ALTER TABLE developers ADD COLUMN suspended_at VARCHAR(40) NULL AFTER status');
            }
            if (!names.has('suspended_reason')) {
              await pool.query('ALTER TABLE developers ADD COLUMN suspended_reason TEXT NULL AFTER suspended_at');
            }
            if (!names.has('delete_requested_at')) {
              await pool.query('ALTER TABLE developers ADD COLUMN delete_requested_at VARCHAR(40) NULL AFTER suspended_reason');
            }
            if (!names.has('delete_scheduled_at')) {
              await pool.query('ALTER TABLE developers ADD COLUMN delete_scheduled_at VARCHAR(40) NULL AFTER delete_requested_at');
            }
            if (!names.has('delete_initiated_by')) {
              await pool.query('ALTER TABLE developers ADD COLUMN delete_initiated_by VARCHAR(16) NULL AFTER delete_scheduled_at');
            }
            if (!names.has('delete_reason')) {
              await pool.query('ALTER TABLE developers ADD COLUMN delete_reason TEXT NULL AFTER delete_initiated_by');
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
          .catch(() => {}),
        pool.query("SHOW INDEX FROM verifications WHERE Key_name = 'idx_verifications_site_id'")
          .then(async ([indexes]) => {
            if (!indexes.length) {
              await pool.query('CREATE INDEX idx_verifications_site_id ON verifications(site_id, id)');
            }
          })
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
        status TEXT NOT NULL DEFAULT 'active',
        suspended_at TEXT,
        suspended_reason TEXT,
        delete_requested_at TEXT,
        delete_scheduled_at TEXT,
        delete_initiated_by TEXT,
        delete_reason TEXT,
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
      CREATE INDEX IF NOT EXISTS idx_verifications_site_id ON verifications(site_id, id DESC);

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

      CREATE TABLE IF NOT EXISTS rate_limit_buckets (
        bucket_key TEXT PRIMARY KEY,
        reset_at INTEGER NOT NULL,
        request_count INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_rate_limit_reset ON rate_limit_buckets(reset_at);

      CREATE TABLE IF NOT EXISTS admin_audit_logs (
        id TEXT PRIMARY KEY,
        action TEXT NOT NULL,
        target_type TEXT NOT NULL,
        target_id TEXT NOT NULL,
        target_label TEXT,
        reason TEXT,
        ip_address TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON admin_audit_logs(created_at DESC);
    `);

    try {
      const devCols = sqlite.prepare(`PRAGMA table_info(developers)`).all();
      if (!devCols.some(c => c.name === 'token_version')) {
        sqlite.exec(`ALTER TABLE developers ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1`);
      }
      if (!devCols.some(c => c.name === 'status')) {
        sqlite.exec(`ALTER TABLE developers ADD COLUMN status TEXT NOT NULL DEFAULT 'active'`);
      }
      if (!devCols.some(c => c.name === 'suspended_at')) {
        sqlite.exec(`ALTER TABLE developers ADD COLUMN suspended_at TEXT`);
      }
      if (!devCols.some(c => c.name === 'suspended_reason')) {
        sqlite.exec(`ALTER TABLE developers ADD COLUMN suspended_reason TEXT`);
      }
      if (!devCols.some(c => c.name === 'delete_requested_at')) {
        sqlite.exec(`ALTER TABLE developers ADD COLUMN delete_requested_at TEXT`);
      }
      if (!devCols.some(c => c.name === 'delete_scheduled_at')) {
        sqlite.exec(`ALTER TABLE developers ADD COLUMN delete_scheduled_at TEXT`);
      }
      if (!devCols.some(c => c.name === 'delete_initiated_by')) {
        sqlite.exec(`ALTER TABLE developers ADD COLUMN delete_initiated_by TEXT`);
      }
      if (!devCols.some(c => c.name === 'delete_reason')) {
        sqlite.exec(`ALTER TABLE developers ADD COLUMN delete_reason TEXT`);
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

  async function consumeRateLimit(bucketKey, now, windowMs) {
    if (isMaria) {
      await execute(`
        INSERT INTO rate_limit_buckets (bucket_key, reset_at, request_count)
        VALUES (?, ?, 1)
        ON DUPLICATE KEY UPDATE
          request_count = IF(reset_at <= ?, 1, request_count + 1),
          reset_at = IF(reset_at <= ?, VALUES(reset_at), reset_at)
      `, [bucketKey, now + windowMs, now, now]);
    } else {
      await execute(`
        INSERT INTO rate_limit_buckets (bucket_key, reset_at, request_count)
        VALUES (?, ?, 1)
        ON CONFLICT(bucket_key) DO UPDATE SET
          request_count = CASE WHEN reset_at <= ? THEN 1 ELSE request_count + 1 END,
          reset_at = CASE WHEN reset_at <= ? THEN excluded.reset_at ELSE reset_at END
      `, [bucketKey, now + windowMs, now, now]);
    }
    return queryOne('SELECT request_count, reset_at FROM rate_limit_buckets WHERE bucket_key = ?', [bucketKey]);
  }

  async function pruneRateLimitBuckets(now = Date.now()) {
    return execute('DELETE FROM rate_limit_buckets WHERE reset_at <= ?', [now]);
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
      'INSERT INTO developers (id, name, email, password_hash, status, token_version, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, String(name).trim(), cleanEmail, await hashPassword(password), 'active', 1, createdAt]
    );
    return {
      id,
      name: String(name).trim(),
      email: cleanEmail,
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
    const row = await queryOne('SELECT * FROM developers WHERE email = ?', [cleanEmail]);
    if (!row || !(await verifyPassword(password, row.password_hash))) return null;
    return formatDeveloperRow(row);
  }

  async function findDeveloperById(id) {
    if (!id) return null;
    const row = await queryOne(
      'SELECT id, name, email, status, suspended_at, suspended_reason, delete_requested_at, delete_scheduled_at, delete_initiated_by, delete_reason, token_version, created_at FROM developers WHERE id = ?',
      [id]
    );
    return formatDeveloperRow(row);
  }

  async function findDeveloperByEmail(email) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return null;
    const row = await queryOne(
      'SELECT id, name, email, status, suspended_at, suspended_reason, delete_requested_at, delete_scheduled_at, delete_initiated_by, delete_reason, token_version, created_at FROM developers WHERE email = ?',
      [cleanEmail]
    );
    return formatDeveloperRow(row);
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
      [await hashPassword(newPassword), row.developer_id]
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
    if (!row || !(await verifyPassword(currentPassword, row.password_hash))) return null;
    await execute(
      'UPDATE developers SET password_hash = ?, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?',
      [await hashPassword(newPassword), id]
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
    const row = await queryOne(
      `SELECT k.*
       FROM api_keys k
       LEFT JOIN developers d ON d.id = k.developer_id
       WHERE k.api_key = ?
         AND k.status = 'active'
         AND (d.id IS NULL OR COALESCE(d.status, 'active') = 'active')`,
      [rawKey.trim()]
    );
    return formatApiKeyRow(row);
  }

  async function findApiKeyBySiteKey(rawSiteKey) {
    if (!rawSiteKey || typeof rawSiteKey !== 'string') return null;
    const row = await queryOne(
      `SELECT k.*
       FROM api_keys k
       LEFT JOIN developers d ON d.id = k.developer_id
       WHERE k.site_key = ?
         AND k.status = 'active'
         AND (d.id IS NULL OR COALESCE(d.status, 'active') = 'active')`,
      [rawSiteKey.trim()]
    );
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
    mediaCapabilitiesHash,
    webglCaps,
    legacyIdentifiers = {}
  }) {
    const clauses = [];
    const params = [siteId, excludeUserId];

    const addIdentifierMatch = (column, value, legacyValue) => {
      const values = [...new Set([value, legacyValue].filter(Boolean))];
      if (!values.length) return;
      clauses.push(`${column} IN (${values.map(() => '?').join(', ')})`);
      params.push(...values);
    };

    addIdentifierMatch('server_device_id', serverDeviceId, legacyIdentifiers.serverDeviceId);
    addIdentifierMatch('device_fingerprint', deviceFingerprint, legacyIdentifiers.deviceFingerprint);
    if (ipAddress) { clauses.push('ip_address = ?'); params.push(ipAddress); }
    addIdentifierMatch('gpu_hash', gpuHash, legacyIdentifiers.gpuHash);
    addIdentifierMatch('cpu_hash', cpuHash, legacyIdentifiers.cpuHash);
    addIdentifierMatch('environment_hash', environmentHash, legacyIdentifiers.environmentHash);
    addIdentifierMatch('media_capabilities_hash', mediaCapabilitiesHash, legacyIdentifiers.mediaCapabilitiesHash);
    addIdentifierMatch('webgl_caps', webglCaps, legacyIdentifiers.webglCaps);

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

  async function resolveMatchedUserRoot(siteId, userId) {
    let rootUserId = String(userId || '');
    const visited = new Set([rootUserId]);

    while (rootUserId && visited.size < 100) {
      const row = await queryOne(`
        SELECT matched_user_id
        FROM verifications
        WHERE site_id = ? AND user_id = ? AND matched_user_id IS NOT NULL
        ORDER BY id ASC
        LIMIT 1
      `, [siteId, rootUserId]);
      const nextUserId = String(row?.matched_user_id || '');
      if (!nextUserId || visited.has(nextUserId)) break;
      rootUserId = nextUserId;
      visited.add(rootUserId);
    }

    return rootUserId || null;
  }

  async function backfillMatchedUserRoots() {
    const rows = await queryAll(`
      SELECT id, site_id, user_id, matched_user_id
      FROM verifications
      WHERE is_alt = 1 AND matched_user_id IS NOT NULL
      ORDER BY id ASC
    `);
    const links = new Map();
    for (const row of rows) {
      const key = `${row.site_id}\u0000${row.user_id}`;
      if (!links.has(key)) links.set(key, String(row.matched_user_id));
    }

    let updated = 0;
    for (const row of rows) {
      const directMatch = String(row.matched_user_id);
      let rootUserId = directMatch;
      const visited = new Set([String(row.user_id)]);
      while (rootUserId && visited.size < 100) {
        if (visited.has(rootUserId)) break;
        visited.add(rootUserId);
        const nextUserId = links.get(`${row.site_id}\u0000${rootUserId}`);
        if (!nextUserId || visited.has(nextUserId)) break;
        rootUserId = nextUserId;
      }
      if (rootUserId && rootUserId !== directMatch) {
        await execute(`
          UPDATE verifications
          SET matched_user_id = ?
          WHERE id = ? AND site_id = ?
        `, [rootUserId, row.id, row.site_id]);
        updated += 1;
      }
    }

    return { scanned: rows.length, updated };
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

  async function listVerifications(siteId, { userId = null, search = null, status = null, minRiskScore = null, flag = null, from = null, to = null, limit = 50, offset = 0, beforeId = null } = {}) {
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
    if (minRiskScore !== null && Number.isFinite(Number(minRiskScore))) {
      conditions.push('risk_score >= ?');
      params.push(Number(minRiskScore));
    }
    if (flag === 'vpn') conditions.push('is_vpn = 1');
    if (flag === 'alt') conditions.push('is_alt = 1');
    if (from) {
      conditions.push('verified_at >= ?');
      params.push(`${from}T00:00:00.000Z`);
    }
    if (to) {
      conditions.push('verified_at < ?');
      params.push(`${to}T00:00:00.000Z`);
    }

    if (beforeId !== null && Number.isSafeInteger(Number(beforeId)) && Number(beforeId) > 0) {
      conditions.push('id < ?');
      params.push(Number(beforeId));
    }

    params.push(safeLimit, beforeId ? 0 : safeOffset);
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

  async function findMatchingWhitelist(siteId, { ipAddress, deviceFingerprint, legacyDeviceFingerprint = null, userId }) {
    const checks = [];
    const params = [siteId];
    if (ipAddress) { checks.push("(type = 'ip' AND value = ?)"); params.push(ipAddress); }
    const deviceValues = [...new Set([deviceFingerprint, legacyDeviceFingerprint].filter(value => value && value !== 'unknown'))];
    if (deviceValues.length) {
      checks.push(`(type = 'device' AND value IN (${deviceValues.map(() => '?').join(', ')}))`);
      params.push(...deviceValues);
    }
    if (userId) { checks.push("(type = 'user' AND value = ?)"); params.push(userId); }
    if (!checks.length) return null;
    return queryOne(`SELECT * FROM whitelists WHERE site_id = ? AND (${checks.join(' OR ')}) LIMIT 1`, params);
  }

  async function updateVerificationUserId(verificationId, userId) {
    if (!verificationId || !userId) return;
    await execute('UPDATE verifications SET user_id = ? WHERE id = ?', [String(userId), verificationId]);
  }

  async function deleteVerificationsByUser(siteId, userId, legacyUserId = null) {
    const userIds = [...new Set([String(userId || '').trim(), String(legacyUserId || '').trim()].filter(Boolean))];
    if (!userIds.length) return 0;
    const placeholders = userIds.map(() => '?').join(', ');
    const res = await execute(`DELETE FROM verifications WHERE site_id = ? AND user_id IN (${placeholders})`, [siteId, ...userIds]);
    await execute(`UPDATE verifications SET matched_user_id = NULL WHERE site_id = ? AND matched_user_id IN (${placeholders})`, [siteId, ...userIds]);
    await execute(`DELETE FROM whitelists WHERE site_id = ? AND type = 'user' AND value IN (${placeholders})`, [siteId, ...userIds]);
    await execute(`DELETE FROM verification_sessions WHERE api_key_id = ? AND external_user_id IN (${placeholders})`, [siteId, ...userIds]);
    return res.affectedRows;
  }

  async function purgeOldVerifications(siteId, retentionDays = 30) {
    const days = Math.max(1, Math.min(365, Number(retentionDays) || 30));
    const cutoff = new Date(Date.now() - days * 86_400_000).toISOString();
    const res = await execute('DELETE FROM verifications WHERE site_id = ? AND verified_at < ?', [siteId, cutoff]);
    return res.affectedRows;
  }

  async function purgeAllExpiredVerifications() {
    const sites = await queryAll('SELECT id, settings_json FROM api_keys');
    let totalPurged = 0;
    for (const site of sites) {
      let retentionDays = 30;
      try {
        const parsed = JSON.parse(site.settings_json || '{}');
        if (parsed.retentionDays) retentionDays = Number(parsed.retentionDays);
      } catch {}
      totalPurged += await purgeOldVerifications(site.id, retentionDays);
    }
    const expiredSessions = await execute('DELETE FROM verification_sessions WHERE expires_at < ?', [Date.now() - 24 * 60 * 60 * 1000]);
    return { verifications: totalPurged, sessions: expiredSessions.affectedRows };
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

  async function getAdminOverviewStats() {
    const [devRow, keyRow, verRow] = await Promise.all([
      queryOne(`
        SELECT
          COUNT(*) AS totalDevelopers,
          SUM(CASE WHEN COALESCE(status, 'active') = 'active' THEN 1 ELSE 0 END) AS activeDevelopers,
          SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END) AS suspendedDevelopers,
          SUM(CASE WHEN delete_scheduled_at IS NOT NULL THEN 1 ELSE 0 END) AS pendingDeletionDevelopers
        FROM developers
      `),
      queryOne(`
        SELECT
          COUNT(*) AS totalProjects,
          SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS activeProjects,
          SUM(CASE WHEN status = 'revoked' THEN 1 ELSE 0 END) AS revokedProjects
        FROM api_keys
      `),
      queryOne(`
        SELECT
          COUNT(*) AS totalVerifications,
          SUM(CASE WHEN status = 'blocked' THEN 1 ELSE 0 END) AS blockedVerifications
        FROM verifications
      `)
    ]);

    return {
      totalDevelopers: Number(devRow?.totalDevelopers || 0),
      activeDevelopers: Number(devRow?.activeDevelopers || 0),
      suspendedDevelopers: Number(devRow?.suspendedDevelopers || 0),
      pendingDeletionDevelopers: Number(devRow?.pendingDeletionDevelopers || 0),
      totalProjects: Number(keyRow?.totalProjects || 0),
      activeProjects: Number(keyRow?.activeProjects || 0),
      revokedProjects: Number(keyRow?.revokedProjects || 0),
      totalVerifications: Number(verRow?.totalVerifications || 0),
      blockedVerifications: Number(verRow?.blockedVerifications || 0)
    };
  }

  async function listDevelopersForAdmin({ search = '', status = 'all', limit = 50, offset = 0 } = {}) {
    const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 200));
    const safeOffset = Math.max(0, Number(offset) || 0);
    const where = [];
    const params = [];

    if (status === 'active') {
      where.push("COALESCE(d.status, 'active') = 'active'");
    } else if (status === 'suspended') {
      where.push("d.status = 'suspended'");
    } else if (status === 'deleting') {
      where.push('d.delete_scheduled_at IS NOT NULL');
    }

    const q = String(search || '').trim().toLowerCase();
    if (q) {
      where.push('(LOWER(d.name) LIKE ? OR LOWER(d.email) LIKE ? OR LOWER(d.id) LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const countRow = await queryOne(`SELECT COUNT(*) AS total FROM developers d ${whereSql}`, params);

    const rows = await queryAll(
      `SELECT
        d.id,
        d.name,
        d.email,
        COALESCE(d.status, 'active') AS status,
        d.suspended_at,
        d.suspended_reason,
        d.delete_requested_at,
        d.delete_scheduled_at,
        d.delete_initiated_by,
        d.delete_reason,
        d.token_version,
        d.created_at,
        (SELECT COUNT(*) FROM api_keys k WHERE k.developer_id = d.id) AS project_count,
        (SELECT COUNT(*) FROM api_keys k WHERE k.developer_id = d.id AND k.status = 'active') AS active_project_count,
        (SELECT COUNT(*) FROM verifications v INNER JOIN api_keys k ON k.id = v.site_id WHERE k.developer_id = d.id) AS verification_count
      FROM developers d
      ${whereSql}
      ORDER BY d.created_at DESC
      LIMIT ? OFFSET ?`,
      [...params, safeLimit, safeOffset]
    );

    return {
      total: Number(countRow?.total || 0),
      developers: rows.map(row => ({
        ...formatDeveloperRow(row),
        projectCount: Number(row.project_count || 0),
        activeProjectCount: Number(row.active_project_count || 0),
        verificationCount: Number(row.verification_count || 0)
      }))
    };
  }

  async function getDeveloperDetailsForAdmin(developerId) {
    const dev = await findDeveloperById(developerId);
    if (!dev) return null;

    const projectRows = await queryAll(
      `SELECT
        k.id,
        k.site_name,
        k.site_key,
        k.webhook_url,
        k.status,
        k.created_at,
        (SELECT COUNT(*) FROM verifications v WHERE v.site_id = k.id) AS verification_count,
        (SELECT COUNT(*) FROM verifications v WHERE v.site_id = k.id AND v.status = 'blocked') AS blocked_count
      FROM api_keys k
      WHERE k.developer_id = ?
      ORDER BY k.created_at DESC`,
      [developerId]
    );

    return {
      developer: dev,
      projects: projectRows.map(row => ({
        id: row.id,
        siteName: row.site_name,
        siteKey: row.site_key || null,
        webhookConfigured: Boolean(row.webhook_url),
        status: row.status,
        effectiveStatus: dev.status === 'suspended' && row.status === 'active' ? 'suspended_by_account' : row.status,
        verificationCount: Number(row.verification_count || 0),
        blockedCount: Number(row.blocked_count || 0),
        createdAt: row.created_at
      }))
    };
  }

  async function setDeveloperSuspension(developerId, { suspended, reason = '' }) {
    const existing = await findDeveloperById(developerId);
    if (!existing) return null;

    const nextStatus = suspended ? 'suspended' : 'active';
    const suspendedAt = suspended ? new Date().toISOString() : null;
    const cleanReason = suspended ? String(reason || '').trim().slice(0, 500) || null : null;

    await execute(
      `UPDATE developers
       SET status = ?, suspended_at = ?, suspended_reason = ?, token_version = COALESCE(token_version, 1) + 1
       WHERE id = ?`,
      [nextStatus, suspendedAt, cleanReason, developerId]
    );

    return findDeveloperById(developerId);
  }

  async function scheduleDeveloperDeletion(developerId, { initiatedBy = 'user', reason = '', graceDays = 7 } = {}) {
    const existing = await findDeveloperById(developerId);
    if (!existing) return null;
    const actor = initiatedBy === 'admin' ? 'admin' : 'user';
    const days = Math.max(1, Math.min(Number(graceDays) || 7, 90));
    const now = new Date();
    const requestedAt = now.toISOString();
    const scheduledAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
    const cleanReason = String(reason || '').trim().slice(0, 500) || null;

    await execute(
      `UPDATE developers
       SET delete_requested_at = ?, delete_scheduled_at = ?, delete_initiated_by = ?, delete_reason = ?
       WHERE id = ?`,
      [requestedAt, scheduledAt, actor, cleanReason, developerId]
    );

    return findDeveloperById(developerId);
  }

  async function cancelDeveloperDeletion(developerId) {
    const existing = await findDeveloperById(developerId);
    if (!existing) return null;
    await execute(
      `UPDATE developers
       SET delete_requested_at = NULL, delete_scheduled_at = NULL, delete_initiated_by = NULL, delete_reason = NULL
       WHERE id = ?`,
      [developerId]
    );
    return findDeveloperById(developerId);
  }

  async function permanentlyDeleteDeveloper(developerId) {
    const existing = await queryOne('SELECT id FROM developers WHERE id = ?', [developerId]);
    if (!existing) return false;
    const projects = await queryAll('SELECT id FROM api_keys WHERE developer_id = ?', [developerId]);
    for (const proj of projects) {
      await execute('DELETE FROM verifications WHERE site_id = ?', [proj.id]);
      await execute('DELETE FROM whitelists WHERE site_id = ?', [proj.id]);
    }
    await execute('DELETE FROM api_keys WHERE developer_id = ?', [developerId]);
    await execute('DELETE FROM password_reset_tokens WHERE developer_id = ?', [developerId]);
    const res = await execute('DELETE FROM developers WHERE id = ?', [developerId]);
    return res.affectedRows > 0;
  }

  async function purgeDueAccountDeletions(nowIso = new Date().toISOString()) {
    const dueRows = await queryAll(
      'SELECT id FROM developers WHERE delete_scheduled_at IS NOT NULL AND delete_scheduled_at <= ?',
      [nowIso]
    );
    let purged = 0;
    for (const row of dueRows) {
      if (await permanentlyDeleteDeveloper(row.id)) {
        purged += 1;
      }
    }
    return purged;
  }

  async function adminSetApiKeyStatus(keyId, status) {
    if (!['active', 'revoked'].includes(status)) return null;
    const existing = await findApiKeyById(keyId);
    if (!existing) return null;
    await execute('UPDATE api_keys SET status = ? WHERE id = ?', [status, keyId]);
    return findApiKeyById(keyId);
  }

  async function recordAdminAuditLog({ action, targetType, targetId, targetLabel = null, reason = null, ipAddress = null }) {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    await execute(
      `INSERT INTO admin_audit_logs (id, action, target_type, target_id, target_label, reason, ip_address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        String(action || '').slice(0, 64),
        String(targetType || '').slice(0, 32),
        String(targetId || '').slice(0, 64),
        targetLabel ? String(targetLabel).slice(0, 255) : null,
        reason ? String(reason).slice(0, 500) : null,
        ipAddress ? String(ipAddress).slice(0, 64) : null,
        createdAt
      ]
    );
    return { id, action, targetType, targetId, targetLabel, reason, ipAddress, createdAt };
  }

  async function listAdminAuditLogs(limit = 50) {
    const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 200));
    const rows = await queryAll(
      `SELECT id, action, target_type, target_id, target_label, reason, ip_address, created_at
       FROM admin_audit_logs
       ORDER BY created_at DESC
       LIMIT ?`,
      [safeLimit]
    );
    return rows.map(row => ({
      id: row.id,
      action: row.action,
      targetType: row.target_type,
      targetId: row.target_id,
      targetLabel: row.target_label || null,
      reason: row.reason || null,
      ipAddress: row.ip_address || null,
      createdAt: row.created_at
    }));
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
    resolveMatchedUserRoot,
    backfillMatchedUserRoots,
    recordVerification,
    listVerifications,
    consumeRateLimit,
    pruneRateLimitBuckets,
    addWhitelistEntry,
    listWhitelistEntries,
    removeWhitelistEntry,
    findMatchingWhitelist,
    updateVerificationUserId,
    deleteVerificationsByUser,
    purgeOldVerifications,
    purgeAllExpiredVerifications,
    claimOneTimeToken,
    getAdminOverviewStats,
    listDevelopersForAdmin,
    getDeveloperDetailsForAdmin,
    setDeveloperSuspension,
    scheduleDeveloperDeletion,
    cancelDeveloperDeletion,
    permanentlyDeleteDeveloper,
    purgeDueAccountDeletions,
    adminSetApiKeyStatus,
    recordAdminAuditLog,
    listAdminAuditLogs,
    close
  };
}

module.exports = {
  createDatabase
};
