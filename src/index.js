require('./config/loadEnv').loadEnv();
const { loadConfig } = require('./config/runtimeConfig');
const { createDatabase } = require('./database/db');
const { createVpnChecker } = require('./services/vpnDetector');
const { createVerificationService } = require('./services/verificationService');
const { createApp } = require('./server/app');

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
  emailFrom: config.emailFrom,
  allowRegistration: config.allowRegistration,
  cronSecret: config.cronSecret,
  edgeFingerprintSecret: config.edgeFingerprintSecret
});

let server = null;

db.ready
  .then(() => {
    console.log(`[ASTERLYTH] Database ready (${config.dbType})`);
    server = app.listen(config.port, () => {
      console.log(`[ASTERLYTH] Verification server listening on port ${config.port}`);
      console.log(`[ASTERLYTH] Developer Dashboard: ${config.webUrl}/dashboard`);
      console.log(`[ASTERLYTH] Hosted Verify UI:    ${config.webUrl}/verify`);
      console.log(`[ASTERLYTH] Browser SDK URL:     ${config.webUrl}/sdk/asterlyth.js`);
    });
  })
  .catch(err => {
    console.error('[ASTERLYTH] Database initialization failed:', err.message);
    process.exit(1);
  });

function shutdown() {
  if (!server) {
    db.close();
    process.exit(0);
    return;
  }
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
