module.exports = {
  version: 10,
  name: 'platform_allowlist_and_invites',
  async up(adapter) {
    if (adapter.dialect === 'mysql') {
      await adapter.exec(`
        CREATE TABLE IF NOT EXISTS platform_allowlist (
          id VARCHAR(64) PRIMARY KEY,
          entry_type VARCHAR(16) NOT NULL,
          value VARCHAR(255) NOT NULL,
          reason VARCHAR(500) NULL,
          expires_at VARCHAR(40) NULL,
          created_by VARCHAR(64) NULL,
          created_at VARCHAR(40) NOT NULL,
          UNIQUE KEY uq_platform_allowlist_type_val (entry_type, value),
          INDEX idx_platform_allowlist_expires (expires_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);

      await adapter.exec(`
        CREATE TABLE IF NOT EXISTS project_invites (
          id VARCHAR(64) PRIMARY KEY,
          project_id VARCHAR(64) NOT NULL,
          email VARCHAR(255) NOT NULL,
          role VARCHAR(32) NOT NULL DEFAULT 'viewer',
          token_hash VARCHAR(128) NOT NULL,
          invited_by VARCHAR(64) NULL,
          expires_at VARCHAR(40) NOT NULL,
          accepted_at VARCHAR(40) NULL,
          created_at VARCHAR(40) NOT NULL,
          UNIQUE KEY uq_project_invites_token_hash (token_hash),
          INDEX idx_project_invites_project (project_id),
          INDEX idx_project_invites_email (email)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);
      return;
    }

    await adapter.exec(`
      CREATE TABLE IF NOT EXISTS platform_allowlist (
        id TEXT PRIMARY KEY,
        entry_type TEXT NOT NULL,
        value TEXT NOT NULL,
        reason TEXT,
        expires_at TEXT,
        created_by TEXT,
        created_at TEXT NOT NULL
      )
    `);
    await adapter.exec('CREATE UNIQUE INDEX IF NOT EXISTS uq_platform_allowlist_type_val ON platform_allowlist(entry_type, value)');
    await adapter.exec('CREATE INDEX IF NOT EXISTS idx_platform_allowlist_expires ON platform_allowlist(expires_at)');

    await adapter.exec(`
      CREATE TABLE IF NOT EXISTS project_invites (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        email TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'viewer',
        token_hash TEXT NOT NULL,
        invited_by TEXT,
        expires_at TEXT NOT NULL,
        accepted_at TEXT,
        created_at TEXT NOT NULL
      )
    `);
    await adapter.exec('CREATE UNIQUE INDEX IF NOT EXISTS uq_project_invites_token_hash ON project_invites(token_hash)');
    await adapter.exec('CREATE INDEX IF NOT EXISTS idx_project_invites_project ON project_invites(project_id)');
    await adapter.exec('CREATE INDEX IF NOT EXISTS idx_project_invites_email ON project_invites(email)');
  }
};
