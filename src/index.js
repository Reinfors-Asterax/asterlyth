require('dotenv').config();
const { loadConfig } = require('./config/runtimeConfig');
const { createDatabase } = require('./database/db');
const { createVpnChecker, warmDatabase } = require('./services/vpnDetector');
const { createVerificationService } = require('./services/verificationService');
const { createApp } = require('./server/app');

const config = loadConfig();
const db = createDatabase(config);
const checkVpn = createVpnChecker();
warmDatabase();

db.ready
  .then(() => console.log(`[ASTGAT] Database ready (${config.dbType})`))
  .catch(err => {
    console.error('[ASTGAT] Database initialization failed:', err.message);
    process.exit(1);
  });

const verificationService = createVerificationService({
  db,
  checkVpn,
  sessionSecret: config.sessionSecret,
  powDifficulty: config.powDifficulty,
  turnstileSiteKey: config.turnstileSiteKey,
  turnstileSecretKey: config.turnstileSecretKey
});

const app = createApp({
  db,
  verificationService,
  checkVpn,
  trustProxy: config.trustProxy,
  webUrl: config.webUrl,
  adminSecret: config.adminSecret,
  sessionSecret: config.sessionSecret,
  resendApiKey: config.resendApiKey,
  emailFrom: config.emailFrom,
  allowRegistration: config.allowRegistration
});

const server = app.listen(config.port, () => {
  console.log(`[ASTGAT] Security-as-a-Service server listening on port ${config.port}`);
  console.log(`[ASTGAT] Developer Dashboard: ${config.webUrl}/dashboard`);
  console.log(`[ASTGAT] Hosted Verify UI:    ${config.webUrl}/verify`);
  console.log(`[ASTGAT] Browser SDK URL:     ${config.webUrl}/sdk/astgat.js`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
