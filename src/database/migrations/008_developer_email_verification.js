module.exports = {
  version: 8,
  name: 'developer_email_verification',
  async up(adapter) {
    if (adapter.dialect === 'mysql') {
      const cols = await adapter.queryAll('SHOW COLUMNS FROM developers');
      const colNames = new Set(cols.map(c => c.Field));
      if (!colNames.has('email_verified')) {
        await adapter.exec('ALTER TABLE developers ADD COLUMN email_verified TINYINT(1) NOT NULL DEFAULT 0');
      }
      if (!colNames.has('verification_token_hash')) {
        await adapter.exec('ALTER TABLE developers ADD COLUMN verification_token_hash VARCHAR(128) NULL');
      }
      if (!colNames.has('verification_expires_at')) {
        await adapter.exec('ALTER TABLE developers ADD COLUMN verification_expires_at VARCHAR(40) NULL');
      }
      const indexes = await adapter.queryAll('SHOW INDEX FROM developers');
      const idxNames = new Set(indexes.map(i => i.Key_name));
      if (!idxNames.has('idx_developers_verification_token_hash')) {
        await adapter.exec('CREATE INDEX idx_developers_verification_token_hash ON developers(verification_token_hash)');
      }
      return;
    }

    const cols = await adapter.queryAll('PRAGMA table_info(developers)');
    const colNames = new Set(cols.map(c => c.name));
    if (!colNames.has('email_verified')) {
      await adapter.exec('ALTER TABLE developers ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0');
    }
    if (!colNames.has('verification_token_hash')) {
      await adapter.exec('ALTER TABLE developers ADD COLUMN verification_token_hash VARCHAR(128)');
    }
    if (!colNames.has('verification_expires_at')) {
      await adapter.exec('ALTER TABLE developers ADD COLUMN verification_expires_at VARCHAR(40)');
    }
    await adapter.exec('CREATE INDEX IF NOT EXISTS idx_developers_verification_token_hash ON developers(verification_token_hash)');
  }
};
