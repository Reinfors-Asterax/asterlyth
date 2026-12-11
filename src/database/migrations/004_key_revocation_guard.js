module.exports = {
  version: 4,
  name: 'key_revocation_guard',
  async up(adapter) {
    if (adapter.dialect === 'mysql') {
      const cols = await adapter.queryAll('SHOW COLUMNS FROM api_keys');
      if (!cols.some(c => c.Field === 'revoked_by')) {
        await adapter.exec('ALTER TABLE api_keys ADD COLUMN revoked_by VARCHAR(32) DEFAULT NULL');
      }
      return;
    }

    const cols = await adapter.queryAll('PRAGMA table_info(api_keys)');
    if (!cols.some(c => c.name === 'revoked_by')) {
      await adapter.exec('ALTER TABLE api_keys ADD COLUMN revoked_by VARCHAR(32) DEFAULT NULL');
    }
  }
};
