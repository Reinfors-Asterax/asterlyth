const { generateSiteKey } = require('../utils');

async function up(adapter) {
  if (adapter.dialect === 'mysql') {
    await Promise.all([
      adapter.exec(`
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
      adapter.exec(`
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
      adapter.exec(`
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
      adapter.exec(`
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
      adapter.exec(`
        CREATE TABLE IF NOT EXISTS consumed_tokens (
          jti VARCHAR(96) PRIMARY KEY,
          expires_at BIGINT NOT NULL,
          INDEX idx_consumed_exp (expires_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `),
      adapter.exec(`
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
      adapter.exec(`
        CREATE TABLE IF NOT EXISTS rate_limit_buckets (
          bucket_key CHAR(64) PRIMARY KEY,
          reset_at BIGINT NOT NULL,
          request_count INT NOT NULL,
          INDEX idx_rate_limit_reset (reset_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `)
    ]);

    await Promise.all([
      adapter.exec(`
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
      adapter.exec(`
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
      adapter.queryAll('SHOW COLUMNS FROM developers')
        .then(async devCols => {
          const names = new Set(devCols.map(c => c.Field));
          if (!names.has('token_version')) await adapter.exec('ALTER TABLE developers ADD COLUMN token_version INT NOT NULL DEFAULT 1 AFTER password_hash');
          if (!names.has('status')) await adapter.exec("ALTER TABLE developers ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'active' AFTER password_hash");
          if (!names.has('suspended_at')) await adapter.exec('ALTER TABLE developers ADD COLUMN suspended_at VARCHAR(40) NULL AFTER status');
          if (!names.has('suspended_reason')) await adapter.exec('ALTER TABLE developers ADD COLUMN suspended_reason TEXT NULL AFTER suspended_at');
          if (!names.has('delete_requested_at')) await adapter.exec('ALTER TABLE developers ADD COLUMN delete_requested_at VARCHAR(40) NULL AFTER suspended_reason');
          if (!names.has('delete_scheduled_at')) await adapter.exec('ALTER TABLE developers ADD COLUMN delete_scheduled_at VARCHAR(40) NULL AFTER delete_requested_at');
          if (!names.has('delete_initiated_by')) await adapter.exec('ALTER TABLE developers ADD COLUMN delete_initiated_by VARCHAR(16) NULL AFTER delete_scheduled_at');
          if (!names.has('delete_reason')) await adapter.exec('ALTER TABLE developers ADD COLUMN delete_reason TEXT NULL AFTER delete_initiated_by');
        })
        .catch(() => {}),
      adapter.queryAll("SHOW COLUMNS FROM api_keys LIKE 'site_key'")
        .then(async cols => {
          if (!cols.length) {
            await adapter.exec('ALTER TABLE api_keys ADD COLUMN site_key VARCHAR(128) NULL UNIQUE AFTER api_key');
          }
          const missing = await adapter.queryAll("SELECT id FROM api_keys WHERE site_key IS NULL OR site_key = ''");
          for (const r of missing) {
            await adapter.execute('UPDATE api_keys SET site_key = ? WHERE id = ?', [generateSiteKey(), r.id]);
          }
        })
        .catch(() => {}),
      adapter.queryAll("SHOW INDEX FROM verifications WHERE Key_name = 'idx_verifications_site_id'")
        .then(async indexes => {
          if (!indexes.length) {
            await adapter.exec('CREATE INDEX idx_verifications_site_id ON verifications(site_id, id)');
          }
        })
        .catch(() => {})
    ]);
    return;
  }

  await adapter.exec(`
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
    const devCols = await adapter.queryAll('PRAGMA table_info(developers)');
    if (!devCols.some(c => c.name === 'token_version')) await adapter.exec('ALTER TABLE developers ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1');
    if (!devCols.some(c => c.name === 'status')) await adapter.exec("ALTER TABLE developers ADD COLUMN status TEXT NOT NULL DEFAULT 'active'");
    if (!devCols.some(c => c.name === 'suspended_at')) await adapter.exec('ALTER TABLE developers ADD COLUMN suspended_at TEXT');
    if (!devCols.some(c => c.name === 'suspended_reason')) await adapter.exec('ALTER TABLE developers ADD COLUMN suspended_reason TEXT');
    if (!devCols.some(c => c.name === 'delete_requested_at')) await adapter.exec('ALTER TABLE developers ADD COLUMN delete_requested_at TEXT');
    if (!devCols.some(c => c.name === 'delete_scheduled_at')) await adapter.exec('ALTER TABLE developers ADD COLUMN delete_scheduled_at TEXT');
    if (!devCols.some(c => c.name === 'delete_initiated_by')) await adapter.exec('ALTER TABLE developers ADD COLUMN delete_initiated_by TEXT');
    if (!devCols.some(c => c.name === 'delete_reason')) await adapter.exec('ALTER TABLE developers ADD COLUMN delete_reason TEXT');

    const cols = await adapter.queryAll('PRAGMA table_info(api_keys)');
    if (!cols.some(c => c.name === 'developer_id')) await adapter.exec('ALTER TABLE api_keys ADD COLUMN developer_id TEXT');
    if (!cols.some(c => c.name === 'site_key')) {
      await adapter.exec('ALTER TABLE api_keys ADD COLUMN site_key TEXT');
      await adapter.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_api_keys_site_key ON api_keys(site_key)');
    }
    const missing = await adapter.queryAll("SELECT id FROM api_keys WHERE site_key IS NULL OR site_key = ''");
    for (const r of missing) {
      await adapter.execute('UPDATE api_keys SET site_key = ? WHERE id = ?', [generateSiteKey(), r.id]);
    }
  } catch {
    // Ignore
  }
}

module.exports = {
  version: 1,
  name: '001_initial_schema',
  up
};
