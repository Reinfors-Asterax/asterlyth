module.exports = {
  version: 13,
  name: 'project_api_keys',
  async up(adapter) {
    if (adapter.dialect === 'mysql') {
      await adapter.exec(`
        CREATE TABLE IF NOT EXISTS project_api_keys (
          id VARCHAR(64) PRIMARY KEY,
          project_id VARCHAR(64) NOT NULL,
          name VARCHAR(100) NOT NULL,
          api_key VARCHAR(128) NOT NULL UNIQUE,
          scopes VARCHAR(500) NOT NULL DEFAULT '["*"]',
          status VARCHAR(32) NOT NULL DEFAULT 'active',
          last_used_at VARCHAR(40) NULL,
          created_at VARCHAR(40) NOT NULL,
          INDEX idx_project_api_keys_project (project_id),
          INDEX idx_project_api_keys_key (api_key)
        )
      `);
      return;
    }

    await adapter.exec(`
      CREATE TABLE IF NOT EXISTS project_api_keys (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        name TEXT NOT NULL,
        api_key TEXT NOT NULL UNIQUE,
        scopes TEXT NOT NULL DEFAULT '["*"]',
        status TEXT NOT NULL DEFAULT 'active',
        last_used_at TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_project_api_keys_project ON project_api_keys(project_id);
      CREATE INDEX IF NOT EXISTS idx_project_api_keys_key ON project_api_keys(api_key);
    `);
  }
};
