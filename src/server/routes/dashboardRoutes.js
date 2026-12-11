const express = require('express');
const crypto = require('node:crypto');
const { sanitizeSettings, createCsrfGuard } = require('./dashboard/shared');
const { createAuthMiddlewareAndRouter } = require('./dashboard/authRoutes');
const { createProjectRouter } = require('./dashboard/projectRoutes');
const { createAnalyticsRouter } = require('./dashboard/analyticsRoutes');

function createDashboardRouter({
  db,
  verificationService,
  checkVpn,
  getBaseUrl,
  sessionSecret = '',
  adminSecret = '',
  superadminEmail = '',
  adminPortalPath = '',
  mailer = null,
  allowRegistration = true,
  requireAuthPow = process.env.NODE_ENV !== 'test',
  requireAuthVerification = requireAuthPow,
  authPowDifficulty = 3,
  isProduction = String(process.env.NODE_ENV || '').toLowerCase() === 'production'
}) {
  const router = express.Router();
  const cleanSecret = String(sessionSecret || '').trim();
  if (isProduction && cleanSecret.length < 32) {
    throw new Error('DashboardRouter requires a persistent sessionSecret (>= 32 chars) in production.');
  }
  const masterSecret = cleanSecret || crypto.randomBytes(32).toString('hex');

  // Defense-in-depth CSRF check on mutating dashboard requests (complements SameSite=Lax cookies)
  router.use(createCsrfGuard({ getBaseUrl, isProduction }));

  const { router: authRouter, requireDeveloper } = createAuthMiddlewareAndRouter({
    db,
    verificationService,
    getBaseUrl,
    masterSecret,
    adminSecret,
    superadminEmail,
    adminPortalPath,
    mailer,
    allowRegistration,
    requireAuthPow,
    requireAuthVerification,
    authPowDifficulty,
    isProduction
  });

  router.use(authRouter);
  router.use(createProjectRouter({ db, verificationService, checkVpn, getBaseUrl, requireDeveloper }));
  router.use(createAnalyticsRouter({ db, verificationService, requireDeveloper }));

  return router;
}

module.exports = {
  createDashboardRouter,
  sanitizeSettings
};
