require('./config/loadEnv').loadEnv();
const { loadConfig } = require('./config/runtimeConfig');
const { getEnvelopePrivateKey } = require('./config/telemetryKeys');
const { createDatabase } = require('./database/db');
const { createVpnChecker } = require('./services/vpnDetector');
const { createVerificationService } = require('./services/verificationService');
const { createApp } = require('./server/app');

const config = loadConfig();
if (config.isProduction) getEnvelopePrivateKey();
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

let server = null;
let maintenanceTimer = null;

const MAINTENANCE_INTERVAL_MS = 24 * 60 * 60 * 1000;

async function runVpsMaintenance() {
  try {
    const results = {};
    if (typeof db.purgeAllExpiredVerifications === 'function') {
      results.verifications = await db.purgeAllExpiredVerifications();
    }
    if (typeof db.pruneRateLimitBuckets === 'function') {
      results.rateLimitBuckets = await db.pruneRateLimitBuckets();
    }
    if (typeof db.pruneConsumedTokens === 'function') {
      results.consumedTokens = await db.pruneConsumedTokens();
    }
    if (typeof db.prunePasswordResetTokens === 'function') {
      results.passwordResetTokens = await db.prunePasswordResetTokens();
    }
    console.log('[ASTERLYTH] Maintenance cleanup completed:', JSON.stringify(results));
  } catch (err) {
    console.error('[ASTERLYTH] Maintenance cleanup failed:', err.message);
  }
}

db.ready
  .then(() => {
    console.log(`[ASTERLYTH] Database ready (${config.dbType})`);
    server = app.listen(config.port, () => {
      console.log(`[ASTERLYTH] Verification server listening on port ${config.port}`);
      console.log(`[ASTERLYTH] Developer Dashboard: ${config.webUrl}/dashboard`);
      console.log(`[ASTERLYTH] Hosted Verify UI:    ${config.webUrl}/verify`);
      console.log(`[ASTERLYTH] Browser SDK URL:     ${config.webUrl}/sdk/asterlyth.js`);
    });
    maintenanceTimer = setInterval(runVpsMaintenance, MAINTENANCE_INTERVAL_MS);
    maintenanceTimer.unref?.();
  })
  .catch(err => {
    console.error('[ASTERLYTH] Database initialization failed:', err.message);
    process.exit(1);
  });

let shuttingDown = false;

async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  if (maintenanceTimer) {
    clearInterval(maintenanceTimer);
    maintenanceTimer = null;
  }
  const forceTimer = setTimeout(() => process.exit(1), 10_000);
  forceTimer.unref();

  if (!server) {
    await db.close().catch(() => {});
    process.exit(0);
    return;
  }

  server.closeIdleConnections?.();
  server.close(async () => {
    await db.close().catch(() => {});
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
