async function up(adapter) {
  if (adapter.dialect === 'mysql') {
    const keyCols = await adapter.queryAll('SHOW COLUMNS FROM api_keys');
    const keyNames = new Set(keyCols.map(c => c.Field));
    if (!keyNames.has('policy_mode')) {
      await adapter.exec("ALTER TABLE api_keys ADD COLUMN policy_mode VARCHAR(16) NOT NULL DEFAULT 'enforce' AFTER settings_json");
    }

    const verCols = await adapter.queryAll('SHOW COLUMNS FROM verifications');
    const verNames = new Set(verCols.map(c => c.Field));
    if (!verNames.has('shadow')) {
      await adapter.exec('ALTER TABLE verifications ADD COLUMN shadow TINYINT(1) NOT NULL DEFAULT 0 AFTER status');
    }
    if (!verNames.has('would_decide')) {
      await adapter.exec('ALTER TABLE verifications ADD COLUMN would_decide VARCHAR(20) NULL AFTER shadow');
    }

    const indexes = await adapter.queryAll('SHOW INDEX FROM verifications');
    const idxNames = new Set(indexes.map(i => i.Key_name));
    if (!idxNames.has('idx_verifications_site_verified_at')) {
      await adapter.exec('CREATE INDEX idx_verifications_site_verified_at ON verifications(site_id, verified_at)');
    }
    return;
  }

  const keyCols = await adapter.queryAll('PRAGMA table_info(api_keys)');
  const keyNames = new Set(keyCols.map(c => c.name));
  if (!keyNames.has('policy_mode')) {
    await adapter.exec("ALTER TABLE api_keys ADD COLUMN policy_mode TEXT NOT NULL DEFAULT 'enforce'");
  }

  const verCols = await adapter.queryAll('PRAGMA table_info(verifications)');
  const verNames = new Set(verCols.map(c => c.name));
  if (!verNames.has('shadow')) {
    await adapter.exec('ALTER TABLE verifications ADD COLUMN shadow INTEGER NOT NULL DEFAULT 0');
  }
  if (!verNames.has('would_decide')) {
    await adapter.exec('ALTER TABLE verifications ADD COLUMN would_decide TEXT');
  }

  await adapter.exec('CREATE INDEX IF NOT EXISTS idx_verifications_site_verified_at ON verifications(site_id, verified_at)');
}

module.exports = {
  version: 11,
  name: '011_observe_mode',
  up
};
