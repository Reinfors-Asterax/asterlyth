module.exports = {
  version: 7,
  name: 'admin_abuse_flags',
  async up(adapter) {
    const textType = adapter.dialect === 'mysql' ? 'LONGTEXT' : 'TEXT';

    await adapter.exec(`
      CREATE TABLE IF NOT EXISTS admin_abuse_flags (
        id VARCHAR(64) PRIMARY KEY,
        developer_id VARCHAR(64) NOT NULL,
        site_id VARCHAR(64),
        flag_type VARCHAR(64) NOT NULL,
        severity VARCHAR(16) NOT NULL DEFAULT 'medium',
        evidence_json ${textType} NOT NULL,
        status VARCHAR(16) NOT NULL DEFAULT 'open',
        resolved_by VARCHAR(64),
        created_at VARCHAR(40) NOT NULL,
        resolved_at VARCHAR(40)
      );
    `);

    if (adapter.dialect === 'mysql') {
      const indexes = await adapter.queryAll('SHOW INDEX FROM admin_abuse_flags');
      const idxNames = new Set(indexes.map(i => i.Key_name));
      if (!idxNames.has('idx_admin_abuse_flags_status_created')) {
        await adapter.exec('CREATE INDEX idx_admin_abuse_flags_status_created ON admin_abuse_flags(status, created_at)');
      }
      if (!idxNames.has('idx_admin_abuse_flags_dev_type_created')) {
        await adapter.exec('CREATE INDEX idx_admin_abuse_flags_dev_type_created ON admin_abuse_flags(developer_id, flag_type, created_at)');
      }
      return;
    }

    await adapter.exec(`
      CREATE INDEX IF NOT EXISTS idx_admin_abuse_flags_status_created ON admin_abuse_flags(status, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_admin_abuse_flags_dev_type_created ON admin_abuse_flags(developer_id, flag_type, created_at DESC);
    `);
  }
};
