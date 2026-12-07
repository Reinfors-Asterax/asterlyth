const express = require('express');
const crypto = require('node:crypto');
const { sanitizeSettings, isLoopbackHost } = require('./dashboard/shared');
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
  router.use((req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
    if (fetchSite === 'cross-site') {
      return res.status(403).json({ success: false, error: 'Cross-site request blocked.' });
    }
    const originHeader = String(req.headers.origin || '').trim();
    if (originHeader) {
      try {
        const originHost = new URL(originHeader).host.toLowerCase();
        const requestHost = String(req.get('host') || '').split(',')[0].trim().toLowerCase();
        const configuredHost = getBaseUrl ? new URL(getBaseUrl(req)).host.toLowerCase() : '';
        const bothLoopback = !isProduction && isLoopbackHost(originHost) && isLoopbackHost(requestHost);
        if (!bothLoopback && originHost !== requestHost && (!configuredHost || originHost !== configuredHost)) {
          return res.status(403).json({ success: false, error: 'Invalid request origin.' });
        }
      } catch {
        return res.status(403).json({ success: false, error: 'Invalid request origin.' });
      }
    }
    return next();
  });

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
