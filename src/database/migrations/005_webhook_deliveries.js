module.exports = {
  version: 5,
  name: 'webhook_deliveries',
  async up(adapter) {
    const isMysql = adapter.dialect === 'mysql';
    await adapter.exec(`
      CREATE TABLE IF NOT EXISTS webhook_deliveries (
        id VARCHAR(64) PRIMARY KEY,
        api_key_id VARCHAR(64) NOT NULL,
        event VARCHAR(64) NOT NULL,
        webhook_url VARCHAR(512) NOT NULL,
        status_code ${isMysql ? 'INT' : 'INTEGER'},
        latency_ms ${isMysql ? 'INT' : 'INTEGER'},
        success ${isMysql ? 'TINYINT(1)' : 'INTEGER'} NOT NULL DEFAULT 0,
        error_message TEXT,
        payload_json TEXT NOT NULL,
        created_at VARCHAR(40) NOT NULL
      )
    `);
    await adapter.exec('CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_key_created ON webhook_deliveries (api_key_id, created_at)');
  }
};
