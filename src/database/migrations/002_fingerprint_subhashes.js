async function up(adapter) {
  if (adapter.dialect === 'mysql') {
    const cols = await adapter.queryAll('SHOW COLUMNS FROM verifications');
    const names = new Set(cols.map(c => c.Field));
    if (!names.has('hardware_hash')) await adapter.exec('ALTER TABLE verifications ADD COLUMN hardware_hash VARCHAR(128) NULL AFTER device_fingerprint');
    if (!names.has('render_hash')) await adapter.exec('ALTER TABLE verifications ADD COLUMN render_hash VARCHAR(128) NULL AFTER hardware_hash');
    if (!names.has('network_hash')) await adapter.exec('ALTER TABLE verifications ADD COLUMN network_hash VARCHAR(128) NULL AFTER render_hash');

    const indexes = await adapter.queryAll('SHOW INDEX FROM verifications');
    const idxNames = new Set(indexes.map(i => i.Key_name));
    if (!idxNames.has('idx_verifications_site_hw')) await adapter.exec('CREATE INDEX idx_verifications_site_hw ON verifications(site_id, hardware_hash)');
    if (!idxNames.has('idx_verifications_site_render')) await adapter.exec('CREATE INDEX idx_verifications_site_render ON verifications(site_id, render_hash)');
    if (!idxNames.has('idx_verifications_site_net')) await adapter.exec('CREATE INDEX idx_verifications_site_net ON verifications(site_id, network_hash)');
    return;
  }

  const cols = await adapter.queryAll('PRAGMA table_info(verifications)');
  const names = new Set(cols.map(c => c.name));
  if (!names.has('hardware_hash')) await adapter.exec('ALTER TABLE verifications ADD COLUMN hardware_hash TEXT');
  if (!names.has('render_hash')) await adapter.exec('ALTER TABLE verifications ADD COLUMN render_hash TEXT');
  if (!names.has('network_hash')) await adapter.exec('ALTER TABLE verifications ADD COLUMN network_hash TEXT');

  await adapter.exec(`
    CREATE INDEX IF NOT EXISTS idx_verifications_site_hw ON verifications(site_id, hardware_hash);
    CREATE INDEX IF NOT EXISTS idx_verifications_site_render ON verifications(site_id, render_hash);
    CREATE INDEX IF NOT EXISTS idx_verifications_site_net ON verifications(site_id, network_hash);
  `);
}

module.exports = {
  version: 2,
  name: '002_fingerprint_subhashes',
  up
};
