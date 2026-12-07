module.exports = {
  version: 14,
  name: 'verifications_country_code',
  async up(adapter) {
    if (adapter.dialect === 'mysql') {
      const cols = await adapter.queryAll('SHOW COLUMNS FROM verifications');
      if (!cols.some(c => c.Field === 'country_code')) {
        await adapter.exec('ALTER TABLE verifications ADD COLUMN country_code VARCHAR(16) NULL AFTER asn');
      }
      return;
    }

    const cols = await adapter.queryAll('PRAGMA table_info(verifications)');
    if (!cols.some(c => c.name === 'country_code')) {
      await adapter.exec('ALTER TABLE verifications ADD COLUMN country_code TEXT');
    }
  }
};
