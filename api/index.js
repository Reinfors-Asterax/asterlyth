require('../src/config/loadEnv').loadEnv();
const { loadConfig } = require('../src/config/runtimeConfig');
const { createDatabase } = require('../src/database/db');
const { createVpnChecker } = require('../src/services/vpnDetector');
const { createVerificationService } = require('../src/services/verificationService');
const { createApp } = require('../src/server/app');

let cachedApp = null;
let cachedDb = null;

function getRuntime() {
  if (cachedApp && cachedDb) {
    return { app: cachedApp, db: cachedDb };
  }

  const config = loadConfig();
  const db = createDatabase(config);
  const checkVpn = createVpnChecker();

  const verificationService = createVerificationService({
    db,
    checkVpn,
    sessionSecret: config.sessionSecret,
    powDifficulty: config.powDifficulty
  });

  const app = createApp({
    db,
    verificationService,
    checkVpn,
    trustProxy: config.trustProxy,
    webUrl: config.webUrl,
    adminSecret: config.adminSecret,
    superadminEmail: config.superadminEmail,
    adminPortalPath: config.adminPortalPath,
    sessionSecret: config.sessionSecret,
    resendApiKey: config.resendApiKey,
    brevoApiKey: config.brevoApiKey,
    emailFrom: config.emailFrom,
    allowRegistration: config.allowRegistration,
    cronSecret: config.cronSecret,
    edgeFingerprintSecret: config.edgeFingerprintSecret,
    rateLimitStore: config.rateLimitStore
  });

  cachedApp = app;
  cachedDb = db;
  return { app, db };
}

module.exports = async (req, res) => {
  try {
    const { app, db } = getRuntime();
    await db.ready;
    return app(req, res);
  } catch (err) {
    console.error('[ASTERLYTH] Serverless handler error:', err);
    if (!res.headersSent) {
      const isProd = String(process.env.NODE_ENV || '').toLowerCase() === 'production';
      res.status(500).json({
        success: false,
        error: isProd ? 'Internal server error.' : (err.message || 'Server initialization failed')
      });
    }
  }
};
