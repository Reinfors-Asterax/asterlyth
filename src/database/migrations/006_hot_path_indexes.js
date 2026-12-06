module.exports = {
  version: 6,
  name: 'hot_path_indexes',
  async up(adapter) {
    if (adapter.dialect === 'mysql') {
      const indexes = await adapter.queryAll('SHOW INDEX FROM verifications');
      const idxNames = new Set(indexes.map(i => i.Key_name));
      if (!idxNames.has('idx_verifications_site_user_status_time')) {
        await adapter.exec('CREATE INDEX idx_verifications_site_user_status_time ON verifications(site_id, user_id, status, verified_at)');
      }
      if (!idxNames.has('idx_verifications_site_hw_time')) {
        await adapter.exec('CREATE INDEX idx_verifications_site_hw_time ON verifications(site_id, hardware_hash, verified_at)');
      }
      return;
    }

    await adapter.exec(`
      CREATE INDEX IF NOT EXISTS idx_verifications_site_user_status_time ON verifications(site_id, user_id, status, verified_at DESC);
      CREATE INDEX IF NOT EXISTS idx_verifications_site_hw_time ON verifications(site_id, hardware_hash, verified_at DESC);
    `);
  }
};
