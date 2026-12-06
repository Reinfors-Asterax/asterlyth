async function up(adapter) {
  if (adapter.dialect === 'mysql') {
    const cols = await adapter.queryAll('SHOW COLUMNS FROM verifications');
    const names = new Set(cols.map(c => c.Field));
    if (!names.has('ip_subnet')) await adapter.exec('ALTER TABLE verifications ADD COLUMN ip_subnet VARCHAR(64) NULL AFTER ip_address');
    if (!names.has('asn')) await adapter.exec('ALTER TABLE verifications ADD COLUMN asn VARCHAR(64) NULL AFTER ip_subnet');

    const indexes = await adapter.queryAll('SHOW INDEX FROM verifications');
    const idxNames = new Set(indexes.map(i => i.Key_name));
    if (!idxNames.has('idx_verifications_site_subnet_time')) {
      await adapter.exec('CREATE INDEX idx_verifications_site_subnet_time ON verifications(site_id, ip_subnet, verified_at)');
    }
    if (!idxNames.has('idx_verifications_site_asn_time')) {
      await adapter.exec('CREATE INDEX idx_verifications_site_asn_time ON verifications(site_id, asn, verified_at)');
    }
    return;
  }

  const cols = await adapter.queryAll('PRAGMA table_info(verifications)');
  const names = new Set(cols.map(c => c.name));
  if (!names.has('ip_subnet')) await adapter.exec('ALTER TABLE verifications ADD COLUMN ip_subnet TEXT');
  if (!names.has('asn')) await adapter.exec('ALTER TABLE verifications ADD COLUMN asn TEXT');

  await adapter.exec(`
    CREATE INDEX IF NOT EXISTS idx_verifications_site_subnet_time ON verifications(site_id, ip_subnet, verified_at);
    CREATE INDEX IF NOT EXISTS idx_verifications_site_asn_time ON verifications(site_id, asn, verified_at);
  `);
}

module.exports = {
  version: 3,
  name: '003_subnet_velocity',
  up
};
