const express = require('express');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const compression = require('compression');
const { createApiV1Router } = require('./routes/apiV1Routes');
const { createGatewayRouter } = require('./routes/gatewayRoutes');
const { createDashboardRouter } = require('./routes/dashboardRoutes');
const { createAdminRouter } = require('./routes/adminRoutes');
const { createMailer } = require('../services/mailer');

// Lightweight in-memory fixed-window limiter.
// Fine for single-node/VPS and warm serverless instances; swap for Redis if running high-volume multi-region.
function createRateLimiter({ windowMs, max, prefix }) {
  const buckets = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [k, b] of buckets.entries()) {
      if (now >= b.resetAt) buckets.delete(k);
    }
  }, 60_000).unref();

  return (req, res, next) => {
    const now = Date.now();
    const ip = String(req.ip || req.socket?.remoteAddress || 'unknown');
    const key = `${prefix}:${ip}`;
    const prev = buckets.get(key);
    const bucket = !prev || now >= prev.resetAt ? { count: 0, resetAt: now + windowMs } : prev;
    bucket.count += 1;
    buckets.set(key, bucket);

    // Cap map size so an IP spray can't grow memory unbounded
    if (buckets.size > 50_000) {
      const oldest = buckets.keys().next().value;
      if (oldest) buckets.delete(oldest);
    }

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, max - bucket.count)));
    if (bucket.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
      return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
    }
    return next();
  };
}

function createApp({
  db,
  verificationService,
  checkVpn,
  trustProxy = false,
  webUrl = '',
  adminSecret = '',
  adminPortalPath = '/_asterlyth-ops',
  cronSecret = process.env.CRON_SECRET || '',
  sessionSecret = '',
  resendApiKey = '',
  emailFrom = '',
  mailer = null,
  allowRegistration = true,
  requireAuthPow = process.env.NODE_ENV !== 'test'
}) {
  const app = express();
  app.set('trust proxy', trustProxy);

  // Daily background retention cleanup (UU PDP Art. 43 / GDPR Art. 5(1)(e) / PDPA) & scheduled account deletion purge
  if (db && process.env.NODE_ENV !== 'test' && process.env.VERCEL !== '1') {
    if (typeof db.purgeAllExpiredVerifications === 'function') {
      const runRetentionPurge = () => {
        db.purgeAllExpiredVerifications().catch(err => {
          console.error('[ASTERLYTH] Retention cleanup failed:', err.message);
        });
      };
      setTimeout(runRetentionPurge, 60_000).unref();
      setInterval(runRetentionPurge, 24 * 60 * 60 * 1000).unref();
    }
    if (typeof db.purgeDueAccountDeletions === 'function') {
      const runAccountPurge = () => {
        db.purgeDueAccountDeletions().catch(() => {});
      };
      setTimeout(runAccountPurge, 30_000).unref();
      setInterval(runAccountPurge, 60 * 60 * 1000).unref();
    }
  }

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
    if (req.secure || String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    // Only deny framing and apply HTML CSP on page routes; /api and /sdk are embedded cross-origin by customer sites
    if (!req.path.startsWith('/api/') && !req.path.startsWith('/sdk/')) {
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "font-src 'self' data:",
          "worker-src 'self' blob:",
          "connect-src 'self'",
          "object-src 'none'",
          "base-uri 'self'",
          "frame-ancestors 'none'"
        ].join('; ')
      );
    }
    next();
  });

  app.use(compression({ threshold: 1024 }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.use((err, _req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ success: false, error: 'Invalid JSON payload.' });
    }
    return next(err);
  });

  const getBaseUrl = req => {
    if (webUrl) return webUrl;
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000';
    return `${String(proto).split(',')[0].trim()}://${String(host).split(',')[0].trim()}`;
  };

  app.get('/api/cron/retention', async (req, res) => {
    const configuredSecret = String(cronSecret || '');
    const providedSecret = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const expected = Buffer.from(configuredSecret);
    const provided = Buffer.from(providedSecret);
    if (!configuredSecret || expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) {
      return res.status(401).json({ success: false, error: 'Unauthorized.' });
    }
    try {
      const retention = await db.purgeAllExpiredVerifications();
      const deletedAccounts = await db.purgeDueAccountDeletions();
      return res.json({ success: true, retention, deletedAccounts });
    } catch (err) {
      console.error('[ASTERLYTH] Scheduled privacy cleanup failed:', err.message);
      return res.status(500).json({ success: false, error: 'Scheduled cleanup failed.' });
    }
  });

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'asterlyth-verification' });
  });

  // Serve Browser Client SDK
  const serveBrowserSdk = (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=86400');
    res.sendFile(path.join(__dirname, '../../sdk/browser/asterlyth.js'));
  };
  app.get('/sdk/asterlyth.js', serveBrowserSdk);

  const webDistDir = path.join(__dirname, '../../web/dist');
  app.use('/assets', express.static(path.join(webDistDir, 'assets'), { maxAge: '1y', immutable: true }));
  app.get('/logo.webp', (_req, res) => {
    const logoFile = path.join(webDistDir, 'logo.webp');
    if (!fs.existsSync(logoFile)) return res.status(404).end();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    return res.sendFile(logoFile);
  });

  const serveReactApp = (_req, res) => {
    const reactEntry = path.join(webDistDir, 'index.html');
    if (fs.existsSync(reactEntry)) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      return res.sendFile(reactEntry);
    }
    return res.status(503).send('Frontend not built. Run "npm run build:web".');
  };

  // Hosted landing page, legal pages, verification UI & Developer Dashboard (React + Tailwind)
  app.get('/', serveReactApp);
  app.get('/privacy', serveReactApp);
  app.get('/terms', serveReactApp);
  app.get('/verify', serveReactApp);
  app.get('/dashboard', serveReactApp);

  const resolvedMailer = mailer || createMailer({ resendApiKey, emailFrom });

  // Rate-limited API routes
  app.use('/api/gateway', createRateLimiter({ windowMs: 60_000, max: 90, prefix: 'gateway' }));
  app.use('/api/v1', createRateLimiter({ windowMs: 60_000, max: 180, prefix: 'apiv1' }));
  app.use('/api/dashboard/auth/login', createRateLimiter({ windowMs: 15 * 60_000, max: 20, prefix: 'auth_login' }));
  app.use('/api/dashboard/auth/register', createRateLimiter({ windowMs: 15 * 60_000, max: 10, prefix: 'auth_register' }));
  app.use('/api/dashboard/auth/forgot-password', createRateLimiter({ windowMs: 15 * 60_000, max: 10, prefix: 'forgot_pw' }));
  app.use('/api/dashboard/auth/reset-password', createRateLimiter({ windowMs: 15 * 60_000, max: 10, prefix: 'reset_pw' }));
  app.use('/api/dashboard', createRateLimiter({ windowMs: 60_000, max: 180, prefix: 'dashboard' }));

  app.use('/api/gateway', createGatewayRouter({ db, verificationService }));
  app.use('/api/v1', createApiV1Router({ db, verificationService, checkVpn, getBaseUrl, adminSecret }));
  app.use('/api/dashboard', createDashboardRouter({ db, verificationService, checkVpn, getBaseUrl, sessionSecret, mailer: resolvedMailer, allowRegistration, requireAuthPow }));

  // Hidden Administrator Portal (only mounted when ADMIN_SECRET is configured)
  const cleanAdminSecret = String(adminSecret || '').trim();
  const normalizedAdminPath = String(adminPortalPath || '/_asterlyth-ops').trim().replace(/\/+$/, '');
  if (cleanAdminSecret && normalizedAdminPath.startsWith('/')) {
    const serveAdminPortalApp = (_req, res) => {
      const reactEntry = path.join(webDistDir, 'index.html');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      if (!fs.existsSync(reactEntry)) {
        return res.status(503).send('Frontend not built. Run "npm run build:web".');
      }
      const html = fs.readFileSync(reactEntry, 'utf8');
      const injected = html.includes('</head>')
        ? html.replace('</head>', '<meta name="asterlyth-view" content="admin-portal" /></head>')
        : `<meta name="asterlyth-view" content="admin-portal" />${html}`;
      res.type('html');
      return res.send(injected);
    };

    app.get(normalizedAdminPath, serveAdminPortalApp);
    app.use(`${normalizedAdminPath}/api/auth/login`, createRateLimiter({ windowMs: 15 * 60_000, max: 10, prefix: 'admin_login' }));
    app.use(`${normalizedAdminPath}/api`, createRateLimiter({ windowMs: 60_000, max: 120, prefix: 'admin_api' }));
    app.use(
      `${normalizedAdminPath}/api`,
      createAdminRouter({
        db,
        getBaseUrl,
        mailer: resolvedMailer,
        adminSecret: cleanAdminSecret,
        sessionSecret,
        cookiePath: normalizedAdminPath
      })
    );
  }

  return app;
}

module.exports = {
  createApp
};
