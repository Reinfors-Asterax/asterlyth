require('dotenv').config();
const { loadConfig } = require('./config/runtimeConfig');
const { createDatabase } = require('./database/db');
const { createVpnChecker } = require('./services/vpnDetector');
const { createVerificationService } = require('./services/verificationService');
const { createApp } = require('./server/app');

const config = loadConfig();
const db = createDatabase(config);
const checkVpn = createVpnChecker();

db.ready
  .then(() => console.log(`[ASTERLYTH] Database ready (${config.dbType})`))
  .catch(err => {
    console.error('[ASTERLYTH] Database initialization failed:', err.message);
    process.exit(1);
  });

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
  allowRegistration: config.allowRegistration
});

const server = app.listen(config.port, () => {
  console.log(`[ASTERLYTH] Verification server listening on port ${config.port}`);
  console.log(`[ASTERLYTH] Developer Dashboard: ${config.webUrl}/dashboard`);
  console.log(`[ASTERLYTH] Hosted Verify UI:    ${config.webUrl}/verify`);
  console.log(`[ASTERLYTH] Browser SDK URL:     ${config.webUrl}/sdk/asterlyth.js`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
