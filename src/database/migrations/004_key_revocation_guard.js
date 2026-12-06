module.exports = {
  version: 4,
  name: 'key_revocation_guard',
  async up(adapter) {
    await adapter.exec('ALTER TABLE api_keys ADD COLUMN revoked_by VARCHAR(32) DEFAULT NULL');
  }
};
