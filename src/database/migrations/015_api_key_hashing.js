const crypto = require('node:crypto');

function hashKey(raw) {
  return crypto.createHash('sha256').update(String(raw || '')).digest('hex');
}

function hintKey(raw) {
  const clean = String(raw || '').trim();
  return clean.length >= 4 ? clean.slice(-4) : clean;
}

async function backfillTable(adapter, table) {
  const rows = await adapter.queryAll(
    `SELECT id, api_key FROM ${table} WHERE key_hash IS NULL AND api_key IS NOT NULL AND api_key NOT LIKE 'hashed:%'`
  );
  for (const row of rows) {
    if (!row.api_key) continue;
    await adapter.execute(
      `UPDATE ${table} SET key_hash = ?, key_hint = ? WHERE id = ? AND key_hash IS NULL`,
      [hashKey(row.api_key), hintKey(row.api_key), row.id]
    );
  }
}

module.exports = {
  version: 15,
  name: 'api_key_hashing',
  async up(adapter) {
    if (adapter.dialect === 'mysql') {
      const apiCols = await adapter.queryAll('SHOW COLUMNS FROM api_keys');
      const apiColNames = new Set(apiCols.map(c => c.Field));
      if (!apiColNames.has('key_hash')) {
        await adapter.exec('ALTER TABLE api_keys ADD COLUMN key_hash CHAR(64) NULL AFTER api_key');
      }
      if (!apiColNames.has('key_hint')) {
        await adapter.exec('ALTER TABLE api_keys ADD COLUMN key_hint VARCHAR(16) NULL AFTER key_hash');
      }
      const apiIdx = await adapter.queryAll("SHOW INDEX FROM api_keys WHERE Key_name = 'idx_api_keys_key_hash'");
      if (!apiIdx.length) {
        await adapter.exec('CREATE UNIQUE INDEX idx_api_keys_key_hash ON api_keys(key_hash)');
      }

      const subCols = await adapter.queryAll('SHOW COLUMNS FROM project_api_keys');
      const subColNames = new Set(subCols.map(c => c.Field));
      if (!subColNames.has('key_hash')) {
        await adapter.exec('ALTER TABLE project_api_keys ADD COLUMN key_hash CHAR(64) NULL AFTER api_key');
      }
      if (!subColNames.has('key_hint')) {
        await adapter.exec('ALTER TABLE project_api_keys ADD COLUMN key_hint VARCHAR(16) NULL AFTER key_hash');
      }
      const subIdx = await adapter.queryAll("SHOW INDEX FROM project_api_keys WHERE Key_name = 'idx_project_api_keys_key_hash'");
      if (!subIdx.length) {
        await adapter.exec('CREATE UNIQUE INDEX idx_project_api_keys_key_hash ON project_api_keys(key_hash)');
      }

      await backfillTable(adapter, 'api_keys');
      await backfillTable(adapter, 'project_api_keys');
      return;
    }

    const apiCols = await adapter.queryAll('PRAGMA table_info(api_keys)');
    const apiColNames = new Set(apiCols.map(c => c.name));
    if (!apiColNames.has('key_hash')) {
      await adapter.exec('ALTER TABLE api_keys ADD COLUMN key_hash TEXT');
    }
    if (!apiColNames.has('key_hint')) {
      await adapter.exec('ALTER TABLE api_keys ADD COLUMN key_hint TEXT');
    }
    await adapter.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_api_keys_key_hash ON api_keys(key_hash)');

    const subCols = await adapter.queryAll('PRAGMA table_info(project_api_keys)');
    const subColNames = new Set(subCols.map(c => c.name));
    if (!subColNames.has('key_hash')) {
      await adapter.exec('ALTER TABLE project_api_keys ADD COLUMN key_hash TEXT');
    }
    if (!subColNames.has('key_hint')) {
      await adapter.exec('ALTER TABLE project_api_keys ADD COLUMN key_hint TEXT');
    }
    await adapter.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_project_api_keys_key_hash ON project_api_keys(key_hash)');

    await backfillTable(adapter, 'api_keys');
    await backfillTable(adapter, 'project_api_keys');
  }
};
