module.exports = {
  version: 9,
  name: 'teams_and_scoped_keys',
  async up(adapter) {
    if (adapter.dialect === 'mysql') {
      await adapter.exec(`
        CREATE TABLE IF NOT EXISTS project_members (
          id VARCHAR(64) PRIMARY KEY,
          project_id VARCHAR(64) NOT NULL,
          developer_id VARCHAR(64) NOT NULL,
          role VARCHAR(32) NOT NULL DEFAULT 'viewer',
          created_at VARCHAR(40) NOT NULL,
          UNIQUE KEY uq_project_members_proj_dev (project_id, developer_id),
          INDEX idx_project_members_developer (developer_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `);

      const cols = await adapter.queryAll('SHOW COLUMNS FROM api_keys');
      const colNames = new Set(cols.map(c => c.Field));
      if (!colNames.has('scopes')) {
        await adapter.exec('ALTER TABLE api_keys ADD COLUMN scopes VARCHAR(512) NULL');
      }
      return;
    }

    await adapter.exec(`
      CREATE TABLE IF NOT EXISTS project_members (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        developer_id TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'viewer',
        created_at TEXT NOT NULL
      )
    `);
    await adapter.exec('CREATE UNIQUE INDEX IF NOT EXISTS uq_project_members_proj_dev ON project_members(project_id, developer_id)');
    await adapter.exec('CREATE INDEX IF NOT EXISTS idx_project_members_developer ON project_members(developer_id)');

    const cols = await adapter.queryAll('PRAGMA table_info(api_keys)');
    const colNames = new Set(cols.map(c => c.name));
    if (!colNames.has('scopes')) {
      await adapter.exec('ALTER TABLE api_keys ADD COLUMN scopes TEXT');
    }
  }
};
