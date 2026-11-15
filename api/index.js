require('dotenv').config();
const { loadConfig } = require('../src/config/runtimeConfig');
const { createDatabase } = require('../src/database/db');
const { createVpnChecker, warmDatabase } = require('../src/services/vpnDetector');
const { createVerificationService } = require('../src/services/verificationService');
const { createApp } = require('../src/server/app');

const config = loadConfig();
const db = createDatabase(config);
const checkVpn = createVpnChecker();
warmDatabase();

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
  sessionSecret: config.sessionSecret
});

module.exports = async (req, res) => {
  await db.ready;
  return app(req, res);
};
