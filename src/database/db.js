const { createSqliteAdapter } = require('./adapters/sqliteAdapter');
const { createMysqlAdapter } = require('./adapters/mysqlAdapter');
const { runMigrations } = require('./migrations');
const { createRateLimitsRepo } = require('./repositories/rateLimitsRepo');
const { createDevelopersRepo } = require('./repositories/developersRepo');
const { createApiKeysRepo } = require('./repositories/apiKeysRepo');
const { createSessionsRepo } = require('./repositories/sessionsRepo');
const { createVerificationsRepo } = require('./repositories/verificationsRepo');
const { createAdminRepo } = require('./repositories/adminRepo');
const { createWebhookDeliveriesRepo } = require('./repositories/webhookDeliveriesRepo');

function createDatabase(configOrPath = {}) {
  const opts = typeof configOrPath === 'string'
    ? { dbType: 'sqlite', dbPath: configOrPath }
    : {
        dbType: String(configOrPath.dbType || process.env.DB_TYPE || (process.env.DB_HOST ? 'mariadb' : 'sqlite')).toLowerCase(),
        dbPath: configOrPath.dbPath || configOrPath.sqlitePath || configOrPath.filename || process.env.DB_PATH || './data/asterlyth.sqlite',
        dbHost: configOrPath.dbHost || process.env.DB_HOST || '127.0.0.1',
        dbPort: Number(configOrPath.dbPort || process.env.DB_PORT || 3306),
        dbUser: configOrPath.dbUser || process.env.DB_USER || 'root',
        dbPassword: configOrPath.dbPassword !== undefined ? configOrPath.dbPassword : (process.env.DB_PASSWORD || ''),
        dbName: configOrPath.dbName || process.env.DB_NAME || 'asterlyth',
        dbSsl: configOrPath.dbSsl !== undefined ? Boolean(configOrPath.dbSsl) : /^(true|1|yes)$/i.test(String(process.env.DB_SSL || '')),
        dbSslCa: configOrPath.dbSslCa || process.env.DB_SSL_CA || '',
        dbSslCaBase64: configOrPath.dbSslCaBase64 || process.env.DB_SSL_CA_BASE64 || '',
        dbConnectionLimit: Number(configOrPath.dbConnectionLimit || process.env.DB_CONNECTION_LIMIT || 10)
      };

  const isMaria = opts.dbType === 'mariadb' || opts.dbType === 'mysql';
  const adapter = isMaria ? createMysqlAdapter(opts) : createSqliteAdapter(opts);

  const autoMigrate = String(process.env.AUTO_MIGRATE ?? 'true').toLowerCase() !== 'false';
  let isReady = false;
  const readyPromise = (async () => {
    await adapter.init();
    if (autoMigrate) {
      await runMigrations(adapter);
    }
    isReady = true;
  })();

  const db = {
    dialect: adapter.dialect,
    async queryAll(sql, params = []) {
      if (!isReady) await readyPromise;
      return adapter.queryAll(sql, params);
    },
    async queryOne(sql, params = []) {
      if (!isReady) await readyPromise;
      return adapter.queryOne(sql, params);
    },
    async execute(sql, params = []) {
      if (!isReady) await readyPromise;
      return adapter.execute(sql, params);
    },
    async withTransaction(fn) {
      if (!isReady) await readyPromise;
      if (typeof adapter.withTransaction === 'function') {
        return adapter.withTransaction(fn);
      }
      return fn(db);
    }
  };

  const rateLimitsRepo = createRateLimitsRepo(db);
  const developersRepo = createDevelopersRepo(db);
  const apiKeysRepo = createApiKeysRepo(db);
  db.onVerificationRecorded = apiKeysRepo.invalidateSiteAnalyticsCache;
  const sessionsRepo = createSessionsRepo(db);
  const verificationsRepo = createVerificationsRepo(db);
  const adminRepo = createAdminRepo(db, {
    findDeveloperById: developersRepo.findDeveloperById,
    findApiKeyById: apiKeysRepo.findApiKeyById,
    invalidateApiKeyCache: apiKeysRepo.invalidateApiKeyCache
  });
  const webhookDeliveriesRepo = createWebhookDeliveriesRepo(db);

  async function ping() {
    await readyPromise;
    return adapter.queryOne('SELECT 1 AS ok');
  }

  async function close() {
    await readyPromise.catch(() => {});
    await adapter.close();
  }

  return {
    dbType: opts.dbType,
    ready: readyPromise,
    ...developersRepo,
    ...apiKeysRepo,
    ...sessionsRepo,
    ...verificationsRepo,
    ...rateLimitsRepo,
    ...adminRepo,
    ...webhookDeliveriesRepo,
    withTransaction: db.withTransaction,
    ping,
    close
  };
}

module.exports = {
  createDatabase
};
