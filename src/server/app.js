const express = require('express');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const compression = require('compression');
const { createApiV1Router } = require('./routes/apiV1Routes');
const { createGatewayRouter } = require('./routes/gatewayRoutes');
const { createDashboardRouter } = require('./routes/dashboardRoutes');
const { createAdminRouter } = require('./routes/adminRoutes');
const { createEdgeFingerprintMiddleware } = require('./edgeFingerprint');
const { createMailer } = require('../services/mailer');

const MAX_SDK_POOL_CACHE_BYTES = 5 * 1024 * 1024;
const { extractClientIp } = require('../shared/ipUtils');
const { resolvePoolManifestFile } = require('../services/challengeService');
const sdkPoolCaches = new Map();

function loadSdkPoolCache(poolDir) {
  const resolvedPoolDir = path.resolve(poolDir);
  const manifestFile = resolvePoolManifestFile(resolvedPoolDir);
  const existing = sdkPoolCaches.get(resolvedPoolDir);
  let manifestStat;
  try {
    manifestStat = fs.statSync(manifestFile);
  } catch (error) {
    if (error.code === 'ENOENT') return existing || null;
    throw error;
  }
  if (
    existing &&
    existing.mtimeMs === manifestStat.mtimeMs &&
    existing.manifestSize === manifestStat.size
  ) {
    return existing;
  }

  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT' && existing) return existing;
    throw error;
  }
  if (!Array.isArray(manifest.slots) || manifest.slots.length < 1 || manifest.slots.length > 254) {
    throw new Error('SDK VM pool manifest has an invalid slot list.');
  }
  const decoyPoolSize = manifest.decoyPoolSize ?? manifest.slots.length;
  if (!Number.isInteger(decoyPoolSize) || decoyPoolSize < 1 || decoyPoolSize > manifest.slots.length) {
    throw new Error('SDK VM pool manifest has an invalid decoy pool size.');
  }
  manifest.decoyPoolSize = decoyPoolSize;

  const bundles = new Map();
  const seenSlots = new Set();
  let compressedBytes = 0;
  try {
    for (const entry of manifest.slots) {
      if (!Number.isInteger(entry.slot) || entry.slot < 0 || entry.slot > 253 || seenSlots.has(entry.slot)) {
        throw new Error('SDK VM pool manifest contains an invalid slot.');
      }
      seenSlots.add(entry.slot);
      const real = zlib.gzipSync(
        fs.readFileSync(path.join(resolvedPoolDir, `asterlyth-${entry.slot}.js`)),
        { level: zlib.constants.Z_BEST_SPEED }
      );
      compressedBytes += real.length;
      if (compressedBytes > MAX_SDK_POOL_CACHE_BYTES) {
        throw new Error('Compressed SDK VM pool exceeds the 5 MiB cache limit.');
      }
      bundles.set(entry.slot, { real, decoy: null });
    }
    for (let slot = 0; slot < manifest.slots.length; slot += 1) {
      if (!seenSlots.has(slot)) throw new Error('SDK VM pool manifest slots must be contiguous.');
    }
    for (let slot = 0; slot < decoyPoolSize; slot += 1) {
      const decoy = zlib.gzipSync(
        fs.readFileSync(path.join(resolvedPoolDir, `asterlyth-decoy-${slot}.js`)),
        { level: zlib.constants.Z_BEST_SPEED }
      );
      compressedBytes += decoy.length;
      if (compressedBytes > MAX_SDK_POOL_CACHE_BYTES) {
        throw new Error('Compressed SDK VM pool exceeds the 5 MiB cache limit.');
      }
      bundles.get(slot).decoy = decoy;
    }
  } catch (error) {
    if (error.code === 'ENOENT' && existing) return existing;
    throw error;
  }

  const currentStat = fs.statSync(manifestFile);
  if (currentStat.mtimeMs !== manifestStat.mtimeMs || currentStat.size !== manifestStat.size) {
    return existing || null;
  }
  const cache = {
    manifest,
    bundles,
    mtimeMs: manifestStat.mtimeMs,
    manifestSize: manifestStat.size,
    compressedBytes
  };
  sdkPoolCaches.set(resolvedPoolDir, cache);
  return cache;
}

function selectSdkPoolBundle(pool, slot, useDecoy) {
  const bundleSlot = useDecoy ? slot % pool.manifest.decoyPoolSize : slot;
  return pool.bundles.get(bundleSlot)?.[useDecoy ? 'decoy' : 'real'] || null;
}

function createRateLimiter({ db, keySecret, windowMs, max, prefix, shouldSkip = null, markScoped = false, rateLimitStore = 'auto' }) {
  const storeMode = String(rateLimitStore || 'auto').toLowerCase();
  const supportsMemory = prefix === 'gateway' || prefix === 'apiv1';
  const useMemoryFastPath = storeMode === 'db'
    ? false
    : storeMode === 'memory'
      ? supportsMemory
      : supportsMemory && process.env.VERCEL !== '1';
  const memBuckets = useMemoryFastPath ? new Map() : null;
  const MAX_MEM_BUCKETS = 10000;

  if (prefix === 'gateway' && process.env.NODE_ENV !== 'test' && process.env.VERCEL !== '1') {
    setInterval(() => {
      db.pruneRateLimitBuckets().catch(() => {});
    }, 5 * 60_000).unref();
  }

  return async (req, res, next) => {
    if (markScoped) req._dashboardScopedLimited = true;
    if (typeof shouldSkip === 'function') {
      try {
        if (await shouldSkip(req)) return next();
      } catch {
        // fail closed into rate limiting
      }
    }
    const now = Date.now();
    const ip = String(
      (req.edgeFingerprint?.edgeVerified && req.edgeFingerprint?.edgeClientIp) ||
      extractClientIp(req, 'unknown')
    );
    const key = crypto.createHmac('sha256', keySecret).update(`${prefix}:${ip}`).digest('hex');

    if (memBuckets) {
      let mem = memBuckets.get(key);
      if (!mem || now >= mem.resetAt) {
        if (!mem && memBuckets.size >= MAX_MEM_BUCKETS) {
          const oldestKey = memBuckets.keys().next().value;
          memBuckets.delete(oldestKey);
        }
        mem = { count: 1, resetAt: now + windowMs };
        memBuckets.set(key, mem);
      } else {
        mem.count += 1;
      }

      res.setHeader('RateLimit-Limit', String(max));
      res.setHeader('RateLimit-Remaining', String(Math.max(0, max - mem.count)));
      if (mem.count > max) {
        res.setHeader('Retry-After', String(Math.max(1, Math.ceil((mem.resetAt - now) / 1000))));
        return res.status(429).json({ success: false, error: 'Too many requests. Please try again later.' });
      }
      return next();
    }

    let bucket;
    try {
      bucket = await db.consumeRateLimit(key, now, windowMs);
    } catch {
      return res.status(503).json({ success: false, error: 'Request limiting is temporarily unavailable.' });
    }

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, max - bucket.request_count)));
    if (bucket.request_count > max) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.reset_at - now) / 1000))));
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
  superadminEmail = '',
  adminPortalPath = '/_asterlyth-ops',
  cronSecret = process.env.CRON_SECRET || '',
  edgeFingerprintSecret = '',
  rateLimitStore = process.env.RATE_LIMIT_STORE || 'auto',
  sessionSecret = '',
  resendApiKey = '',
  brevoApiKey = '',
  emailFrom = '',
  mailer = null,
  allowRegistration = true,
  requireAuthPow = process.env.NODE_ENV !== 'test',
  requireAuthVerification = requireAuthPow
}) {
  const app = express();
  app.disable('x-powered-by');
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
    if (req.secure) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    // Only deny framing and apply HTML CSP on page routes; /api and /sdk are embedded cross-origin by customer sites
    if (!req.path.startsWith('/api/') && !req.path.startsWith('/sdk/')) {
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "script-src 'self' 'wasm-unsafe-eval'",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "img-src 'self' data: blob:",
          "font-src 'self' data: https://fonts.gstatic.com",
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
  app.use(createEdgeFingerprintMiddleware(edgeFingerprintSecret));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.use((err, _req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ success: false, code: 'INVALID_JSON', error: 'Invalid JSON payload.' });
    }
    return next(err);
  });

  const getBaseUrl = req => {
    if (webUrl) return webUrl;
    if (process.env.NODE_ENV === 'production') {
      throw new Error('WEB_URL must be configured in production.');
    }
    const proto = req.protocol || 'http';
    const host = req.get('host') || 'localhost:3000';
    return `${proto}://${host}`;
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
      const rateLimitBuckets = typeof db.pruneRateLimitBuckets === 'function' ? await db.pruneRateLimitBuckets() : 0;
      const consumedTokens = typeof db.pruneConsumedTokens === 'function' ? await db.pruneConsumedTokens() : 0;
      const passwordResetTokens = typeof db.prunePasswordResetTokens === 'function' ? await db.prunePasswordResetTokens() : 0;
      return res.json({
        success: true,
        retention,
        deletedAccounts,
        rateLimitBuckets,
        consumedTokens,
        passwordResetTokens
      });
    } catch (err) {
      console.error('[ASTERLYTH] Scheduled privacy cleanup failed:', err.message);
      return res.status(500).json({ success: false, error: 'Scheduled cleanup failed.' });
    }
  });

  async function pingDbWithTimeout(timeoutMs = 2000) {
    let timer = null;
    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Database healthcheck timeout.')), timeoutMs);
      timer.unref?.();
    });
    const probe = (async () => {
      if (typeof db?.ping === 'function') {
        return db.ping();
      }
      if (db?.ready) await db.ready;
      if (typeof db?.queryOne === 'function') {
        return db.queryOne('SELECT 1 AS ok');
      }
      if (typeof db?.queryAll === 'function') {
        return db.queryAll('SELECT 1 AS ok');
      }
      return null;
    })();
    try {
      await Promise.race([probe, timeoutPromise]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  app.get('/health', async (req, res) => {
    try {
      if (req.query?.deep === '1') {
        await pingDbWithTimeout(2000);
        return res.json({ ok: true, service: 'asterlyth-verification', db: 'connected' });
      }
      if (db?.ready) await db.ready;
      return res.json({ ok: true, service: 'asterlyth-verification' });
    } catch {
      return res.status(503).json({ ok: false, service: 'asterlyth-verification', error: 'Database unavailable.' });
    }
  });

  app.get('/api/health', async (_req, res) => {
    const timestamp = new Date().toISOString();
    try {
      await pingDbWithTimeout(2000);
      return res.status(200).json({ status: 'ok', db: 'connected', timestamp });
    } catch {
      return res.status(503).json({ status: 'error', db: 'disconnected', timestamp });
    }
  });

  const resolvedFiles = new Map();
  const resolveStaticFile = (key, ...candidates) => {
    const cached = resolvedFiles.get(key);
    if (cached) return cached;
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        resolvedFiles.set(key, candidate);
        return candidate;
      }
    }
    return null;
  };

  // Serve Browser Client SDK (prefer obfuscated production bundle in public/)
  const serveBrowserSdk = (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Vary', 'Sec-Fetch-Dest, Sec-Fetch-Site, User-Agent');

    const secFetchDest = String(req.get('sec-fetch-dest') || '').trim().toLowerCase();
    const secFetchSite = String(req.get('sec-fetch-site') || '').trim().toLowerCase();
    const referer = String(req.get('referer') || '').trim();
    const acceptLanguage = String(req.get('accept-language') || '').trim();
    const ua = String(req.get('user-agent') || '');

    const isNonScriptDest = secFetchDest !== '' && secFetchDest !== 'script';
    const isDirectNavigation = secFetchSite === 'none';
    const isAutomationUa = /HeadlessChrome|PhantomJS|Playwright|Puppeteer|Selenium|curl\/|python-requests|httpx|node-fetch|undici/i.test(ua);

    // Only flag missing Sec-Fetch-* when browser context headers (Referer + Accept-Language) are also absent
    const isBareHttpClient = secFetchDest === '' && secFetchSite === '' && referer === '' && acceptLanguage === '';

    const useDecoy = isNonScriptDest || isDirectNavigation || isAutomationUa || isBareHttpClient;
    const poolDir = path.join(__dirname, '../../public/sdk/pool');
    try {
      const pool = loadSdkPoolCache(poolDir);
      if (pool) {
        const selected = pool.manifest.slots[crypto.randomInt(pool.manifest.slots.length)];
        const bundle = selectSdkPoolBundle(pool, selected.slot, useDecoy);
        if (!bundle) throw new Error('Selected SDK VM pool bundle is unavailable.');
        res.setHeader('Cache-Control', 'no-store, max-age=0');
        res.setHeader('Vary', 'Sec-Fetch-Dest, Sec-Fetch-Site, User-Agent, Accept-Encoding');
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        if (req.acceptsEncodings('gzip')) {
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Content-Length', String(bundle.length));
          return res.end(bundle);
        }
        const uncompressed = zlib.gunzipSync(bundle);
        res.setHeader('Content-Length', String(uncompressed.length));
        return res.end(uncompressed);
      }
    } catch (err) {
      console.error('[ASTERLYTH] Unable to serve SDK VM pool variant:', err.message);
    }

    res.setHeader('Cache-Control', 'private, max-age=300');

    const realCandidates = [
      path.join(__dirname, '../../public/sdk/asterlyth.js'),
      path.join(__dirname, '../../src/sdk/asterlyth.js')
    ];
    const sdkFile = useDecoy
      ? resolveStaticFile('sdk-decoy', path.join(__dirname, '../../public/sdk/asterlyth-decoy.js'), ...realCandidates)
      : resolveStaticFile('sdk', ...realCandidates);
    res.sendFile(sdkFile);
  };
  app.get('/sdk/asterlyth.js', serveBrowserSdk);

  const webDistDir = path.join(__dirname, '../../web/dist');
  const webPublicDir = path.join(__dirname, '../../web/public');
  app.use('/assets', express.static(path.join(webDistDir, 'assets'), { maxAge: '1y', immutable: true }));
  app.get('/theme-init.js', (_req, res) => {
    const themeFile = resolveStaticFile(
      'theme-init',
      path.join(webDistDir, 'theme-init.js'),
      path.join(webPublicDir, 'theme-init.js')
    );
    if (!themeFile) return res.status(404).end();
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    return res.sendFile(themeFile);
  });
  app.get('/logo.webp', (_req, res) => {
    const logoFile = resolveStaticFile('logo', path.join(webDistDir, 'logo.webp'));
    if (!logoFile) return res.status(404).end();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    return res.sendFile(logoFile);
  });

  const serveReactApp = (_req, res) => {
    const reactEntry = resolveStaticFile('react-entry', path.join(webDistDir, 'index.html'));
    if (reactEntry) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      return res.sendFile(reactEntry);
    }
    return res.status(503).send('Frontend not built. Run "npm run build:web".');
  };

  // Hosted landing page, developer docs, security, legal pages, auth, verification UI & Developer Dashboard (React + Tailwind)
  app.get('/', serveReactApp);
  app.get('/docs', serveReactApp);
  app.get('/security', serveReactApp);
  app.get('/login', serveReactApp);
  app.get('/signup', serveReactApp);
  app.get('/privacy', serveReactApp);
  app.get('/terms', serveReactApp);
  app.get('/verify', serveReactApp);
  app.get('/dashboard', serveReactApp);

  const resolvedMailer = mailer || createMailer({ resendApiKey, brevoApiKey, emailFrom });
  const sharedSessionSecret = String(sessionSecret || '').trim() || crypto.randomBytes(32).toString('hex');

  // Rate-limited API routes
  const rateLimitKeySecret = String(sessionSecret || 'asterlyth-rate-limit');
  const gatewayLimiter = createRateLimiter({ db, keySecret: rateLimitKeySecret, windowMs: 60_000, max: 90, prefix: 'gateway', rateLimitStore });
  app.use('/api/gateway', gatewayLimiter);
  app.use('/api/verify', gatewayLimiter);
  app.use('/api/v1', createRateLimiter({ db, keySecret: rateLimitKeySecret, windowMs: 60_000, max: 180, prefix: 'apiv1', rateLimitStore }));
  app.use('/api/dashboard/auth/login', createRateLimiter({ db, keySecret: rateLimitKeySecret, windowMs: 15 * 60_000, max: 20, prefix: 'auth_login', markScoped: true }));
  app.use('/api/dashboard/auth/register', createRateLimiter({
    db,
    keySecret: rateLimitKeySecret,
    windowMs: 15 * 60_000,
    max: 10,
    prefix: 'auth_register',
    markScoped: true,
    shouldSkip: async (req) => {
      const ip = extractClientIp(req);
      const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : null;
      const inviteToken = req.body?.inviteToken ? String(req.body.inviteToken).trim() : '';
      if (inviteToken && typeof db.findValidProjectInvite === 'function') {
        const invite = await db.findValidProjectInvite(inviteToken);
        if (invite && (!email || String(invite.email || '').toLowerCase() === email)) return true;
      }
      if (typeof db.isPlatformAllowlisted === 'function') {
        const hit = await db.isPlatformAllowlisted({ email, ip });
        if (hit) return true;
      }
      return false;
    }
  }));
  app.use('/api/dashboard/auth/forgot-password', createRateLimiter({ db, keySecret: rateLimitKeySecret, windowMs: 15 * 60_000, max: 10, prefix: 'forgot_pw', markScoped: true }));
  app.use('/api/dashboard/auth/reset-password', createRateLimiter({ db, keySecret: rateLimitKeySecret, windowMs: 15 * 60_000, max: 10, prefix: 'reset_pw', markScoped: true }));
  app.use('/api/dashboard/auth/change-password', createRateLimiter({ db, keySecret: rateLimitKeySecret, windowMs: 15 * 60_000, max: 15, prefix: 'change_pw', markScoped: true }));
  app.use('/api/dashboard/auth/delete-account', createRateLimiter({ db, keySecret: rateLimitKeySecret, windowMs: 15 * 60_000, max: 15, prefix: 'delete_acct', markScoped: true }));
  app.use('/api/dashboard/auth/admin-session', createRateLimiter({ db, keySecret: rateLimitKeySecret, windowMs: 15 * 60_000, max: 10, prefix: 'admin_session', markScoped: true }));
  const verifyEmailLimiter = createRateLimiter({ db, keySecret: rateLimitKeySecret, windowMs: 15 * 60_000, max: 20, prefix: 'verify_email', markScoped: true });
  const resendVerificationLimiter = createRateLimiter({ db, keySecret: rateLimitKeySecret, windowMs: 15 * 60_000, max: 15, prefix: 'resend_verify', markScoped: true });
  app.use('/api/dashboard/auth/verify-email', verifyEmailLimiter);
  app.use('/api/dashboard/auth/resend-verification', resendVerificationLimiter);
  app.use('/api/auth/verify-email', verifyEmailLimiter);
  app.use('/api/auth/resend-verification', resendVerificationLimiter);
  app.use('/api/dashboard', createRateLimiter({
    db,
    keySecret: rateLimitKeySecret,
    windowMs: 60_000,
    max: 180,
    prefix: 'dashboard',
    shouldSkip: req => Boolean(req._dashboardScopedLimited)
  }));

  const gatewayRouter = createGatewayRouter({ db, verificationService, edgeFingerprintSecret });
  app.use('/api/gateway', gatewayRouter);
  app.get('/api/verify/init', (req, res, next) => {
    const qsIdx = req.url.indexOf('?');
    req.url = '/context' + (qsIdx >= 0 ? req.url.slice(qsIdx) : '');
    gatewayRouter(req, res, next);
  });
  app.post('/api/verify', (req, res, next) => { req.url = '/verify'; gatewayRouter(req, res, next); });
  app.use('/api/v1', createApiV1Router({ db, verificationService, checkVpn, getBaseUrl, adminSecret }));
  const dashboardRouter = createDashboardRouter({
    db,
    verificationService,
    checkVpn,
    getBaseUrl,
    sessionSecret: sharedSessionSecret,
    adminSecret,
    superadminEmail,
    adminPortalPath,
    mailer: resolvedMailer,
    allowRegistration,
    requireAuthPow,
    requireAuthVerification
  });
  app.use('/api/dashboard', dashboardRouter);
  app.post('/api/auth/verify-email', (req, res, next) => { req.url = '/auth/verify-email'; dashboardRouter(req, res, next); });
  app.post('/api/auth/resend-verification', (req, res, next) => { req.url = '/auth/resend-verification'; dashboardRouter(req, res, next); });

  // Hidden Administrator Portal (only mounted when ADMIN_SECRET is configured)
  const cleanAdminSecret = String(adminSecret || '').trim();
  const normalizedAdminPath = String(adminPortalPath || '/_asterlyth-ops').trim().replace(/\/+$/, '');
  if (cleanAdminSecret && normalizedAdminPath.startsWith('/')) {
    const serveAdminPortalApp = (_req, res) => {
      const adminEntry = resolveStaticFile('admin-entry', path.join(webDistDir, 'admin.html'));
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      if (!adminEntry) {
        return res.status(503).send('Frontend not built. Run "npm run build:web".');
      }
      return res.sendFile(adminEntry);
    };

    app.get(normalizedAdminPath, serveAdminPortalApp);
    app.use(`${normalizedAdminPath}/api`, createRateLimiter({ db, keySecret: rateLimitKeySecret, windowMs: 60_000, max: 120, prefix: 'admin_api' }));
    app.use(
      `${normalizedAdminPath}/api`,
      createAdminRouter({
        db,
        getBaseUrl,
        mailer: resolvedMailer,
        adminSecret: cleanAdminSecret,
        sessionSecret: sharedSessionSecret,
        cookiePath: normalizedAdminPath
      })
    );
  }

  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, code: 'NOT_FOUND', error: 'Endpoint not found.' });
  });

  app.use((err, _req, res, _next) => {
    console.error('[ASTERLYTH] Unhandled route error:', err);
    if (res.headersSent) return;
    const status = Number(err?.status || err?.statusCode) || 500;
    const isProd = String(process.env.NODE_ENV || '').toLowerCase() === 'production';
    res.status(status).json({
      success: false,
      code: status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST',
      error: status >= 500
        ? 'Internal server error.'
        : (isProd ? 'Request failed.' : (err?.message || 'Request failed.'))
    });
  });

  return app;
}

module.exports = {
  createApp,
  loadSdkPoolCache,
  selectSdkPoolBundle
};
