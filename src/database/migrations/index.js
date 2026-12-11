const initialSchema = require('./001_initial_schema');
const fingerprintSubhashes = require('./002_fingerprint_subhashes');
const subnetVelocity = require('./003_subnet_velocity');
const keyRevocationGuard = require('./004_key_revocation_guard');
const webhookDeliveries = require('./005_webhook_deliveries');
const hotPathIndexes = require('./006_hot_path_indexes');
const adminAbuseFlags = require('./007_admin_abuse_flags');
const developerEmailVerification = require('./008_developer_email_verification');
const teamsAndScopedKeys = require('./009_teams_and_scoped_keys');
const platformAllowlist = require('./010_platform_allowlist');
const observeMode = require('./011_observe_mode');
const perfIndexes = require('./012_perf_indexes');
const projectApiKeys = require('./013_project_api_keys');
const verificationsCountryCode = require('./014_verifications_country_code');
const apiKeyHashing = require('./015_api_key_hashing');

const MIGRATIONS = [initialSchema, fingerprintSubhashes, subnetVelocity, keyRevocationGuard, webhookDeliveries, hotPathIndexes, adminAbuseFlags, developerEmailVerification, teamsAndScopedKeys, platformAllowlist, observeMode, perfIndexes, projectApiKeys, verificationsCountryCode, apiKeyHashing];

async function runMigrations(adapter) {
  await adapter.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version ${adapter.dialect === 'mysql' ? 'INT' : 'INTEGER'} PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      applied_at VARCHAR(40) NOT NULL
    )
  `);

  const rows = await adapter.queryAll('SELECT version FROM schema_migrations');
  const applied = new Set(rows.map(r => Number(r.version)));

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) continue;
    await migration.up(adapter);
    const insertSql = adapter.dialect === 'mysql'
      ? 'INSERT IGNORE INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)'
      : 'INSERT OR IGNORE INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)';
    await adapter.execute(
      insertSql,
      [migration.version, migration.name, new Date().toISOString()]
    );
  }
}

module.exports = {
  runMigrations
};
