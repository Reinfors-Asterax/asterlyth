const { normalizeIp } = require('../../shared/ipUtils');
const express = require('express');
const crypto = require('node:crypto');
const net = require('node:net');
const { validateWebhookUrlSyntax, assertPublicWebhookDestination } = require('../../services/urlSafety');
const { isOriginAllowed } = require('../../services/verificationService');
const { sanitizeSettings } = require('./dashboardRoutes');

function createApiV1Router({ db, verificationService, checkVpn, getBaseUrl, adminSecret = '' }) {
  const router = express.Router();

  // CORS for API clients
  router.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-API-Key, X-Admin-Secret');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') return res.status(204).end();
    next();
  });

  async function requireApiKey(req, res, next) {
    const authHeader = req.headers.authorization || '';
    let rawKey = '';
    if (authHeader.startsWith('Bearer ')) {
      rawKey = authHeader.slice(7).trim();
    } else if (req.headers['x-api-key']) {
      rawKey = String(req.headers['x-api-key']).trim();
    }

    if (!rawKey) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized: Missing API Key. Provide Authorization: Bearer <API_KEY> or X-API-Key.'
      });
    }

    const record = await db.findApiKey(rawKey);
    if (!record) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized: Invalid or revoked API Key.'
      });
    }

    req.apiKeyRecord = record;
    next();
  }

  function hasScope(record, requiredScope) {
    const scopes = Array.isArray(record?.scopes) && record.scopes.length > 0 ? record.scopes : ['*'];
    return scopes.includes('*') || scopes.includes(requiredScope);
  }

  function requireScope(requiredScope) {
    return (req, res, next) => {
      if (!hasScope(req.apiKeyRecord, requiredScope)) {
        return res.status(403).json({
          success: false,
          code: 'INSUFFICIENT_SCOPE',
          error: `Forbidden: API key lacks required scope "${requiredScope}".`
        });
      }
      next();
    };
  }

  function requireAdmin(req, res, next) {
    if (!adminSecret) {
      return res.status(403).json({ success: false, error: 'Admin key provisioning is disabled (ADMIN_SECRET not set).' });
    }
    const provided = String(req.headers['x-admin-secret'] || '');
    const left = Buffer.from(provided);
    const right = Buffer.from(adminSecret);
    if (!provided || left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
      return res.status(403).json({ success: false, error: 'Forbidden: Invalid admin secret.' });
    }
    next();
  }

  // Provision a new website API key (Admin only)
  router.post('/admin/keys', requireAdmin, async (req, res) => {
    const { siteName, webhookUrl, settings } = req.body || {};
    if (!siteName || String(siteName).trim().length < 2) {
      return res.status(400).json({ success: false, error: 'siteName is required (minimum 2 characters).' });
    }
    if (webhookUrl) {
      const check = validateWebhookUrlSyntax(webhookUrl);
      if (!check.ok) return res.status(400).json({ success: false, error: check.error });
    }
    if (settings?.alertWebhookUrl) {
      const alertCheck = await assertPublicWebhookDestination(settings.alertWebhookUrl);
      if (!alertCheck.ok) {
        return res.status(400).json({ success: false, error: alertCheck.error || 'Invalid alert webhook URL.' });
      }
    }

    const created = await db.createApiKey({
      siteName: String(siteName).trim().slice(0, 100),
      webhookUrl: webhookUrl ? String(webhookUrl).trim().slice(0, 500) : null,
      settings: sanitizeSettings(typeof settings === 'object' && settings !== null ? settings : {})
    });

    return res.status(201).json({
      success: true,
      ...created
    });
  });

  // Inspect authenticated API key profile
  router.get('/me', requireApiKey, (req, res) => {
    const k = req.apiKeyRecord;
    return res.json({
      success: true,
      id: k.id,
      siteName: k.siteName,
      status: k.status,
      scopes: k.scopes || ['*'],
      settings: k.settings,
      webhookConfigured: Boolean(k.webhookUrl),
      createdAt: k.createdAt
    });
  });

  // Create a verification session for a website user
  router.post('/sessions', requireApiKey, requireScope('live_verify'), async (req, res) => {
    const { userId, redirectUrl, metadata, policy, ttlSeconds } = req.body || {};
    const cleanUserId = String(userId || '').trim();
    if (!cleanUserId || cleanUserId.length > 128) {
      return res.status(400).json({
        success: false,
        error: 'Parameter "userId" is required (1-128 characters, e.g. your website user ID or email hash).'
      });
    }

    if (redirectUrl) {
      const cleanRedirect = String(redirectUrl).trim();
      let parsedRedirect;
      try {
        parsedRedirect = new URL(cleanRedirect);
      } catch {
        return res.status(400).json({
          success: false,
          error: 'Parameter "redirectUrl" must be a valid HTTP or HTTPS URL.'
        });
      }
      if (!['http:', 'https:'].includes(parsedRedirect.protocol)) {
        return res.status(400).json({
          success: false,
          error: 'Parameter "redirectUrl" must be a valid HTTP or HTTPS URL.'
        });
      }
      const allowedOrigins = req.apiKeyRecord.settings?.allowedOrigins;
      if (Array.isArray(allowedOrigins) && allowedOrigins.length > 0 && !isOriginAllowed(parsedRedirect.origin, allowedOrigins)) {
        return res.status(400).json({
          success: false,
          code: 'REDIRECT_ORIGIN_NOT_ALLOWED',
          error: 'Parameter "redirectUrl" origin is not in this project allowlist.'
        });
      }
    }

    const ttlMs = ttlSeconds
      ? Math.max(60, Math.min(Number(ttlSeconds) || 900, 3600)) * 1000
      : 15 * 60 * 1000;

    const session = await db.createSession({
      apiKeyId: req.apiKeyRecord.id,
      userId: verificationService.pseudonymizeUserId(req.apiKeyRecord.id, cleanUserId),
      redirectUrl: redirectUrl ? String(redirectUrl).trim().slice(0, 500) : null,
      metadata: typeof metadata === 'object' && metadata !== null ? metadata : {},
      policy: typeof policy === 'object' && policy !== null ? policy : {},
      ttlMs
    });

    const baseUrl = getBaseUrl(req).replace(/\/+$/, '');
    const verifyUrl = `${baseUrl}/verify?session=${encodeURIComponent(session.sessionId)}`;

    return res.status(201).json({
      success: true,
      sessionId: session.sessionId,
      verifyUrl,
      expiresAt: session.expiresAt
    });
  });

  // Query session status and verification result
  router.get('/sessions/:sessionId', requireApiKey, requireScope('live_verify'), async (req, res) => {
    const sessionId = String(req.params.sessionId || '').trim();
    const session = await db.getSession(sessionId);

    if (!session) {
      return res.status(404).json({ success: false, error: 'Verification session not found.' });
    }
    if (session.apiKeyId !== req.apiKeyRecord.id) {
      return res.status(403).json({ success: false, error: 'Forbidden: You do not own this verification session.' });
    }

    return res.json({
      success: true,
      sessionId: session.sessionId,
      userId: session.userId,
      status: session.status,
      result: session.result,
      metadata: session.metadata,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt
    });
  });

  // Verify and consume a one-time verification token from the client SDK
  router.post('/verify/token', requireApiKey, requireScope('live_verify'), async (req, res) => {
    const token = String(req.body?.token || req.body?.verificationToken || '').trim();
    if (!token) {
      return res.status(400).json({ success: false, error: 'Parameter "token" is required.' });
    }

    const outcome = await verificationService.consumeVerificationToken(token, req.apiKeyRecord.id, {
      userId: req.body?.userId || null,
      siteKey: req.apiKeyRecord.siteKey || null
    });
    if (!outcome.valid) {
      return res.status(400).json({ success: false, valid: false, error: outcome.error });
    }

    const status = outcome.result?.status || 'blocked';
    const passed = status === 'passed';

    return res.json({
      success: true,
      valid: true,
      status,
      passed,
      blinded: Boolean(outcome.result?.blinded || String(outcome.userId || '').startsWith('bld_')),
      sessionId: outcome.sessionId,
      userId: outcome.userId,
      result: outcome.result
    });
  });

  // Enterprise Turnstile-style 2-step siteverify endpoint (accepts Bearer apiKey or body.secret)
  router.post('/siteverify', async (req, res) => {
    const auth = String(req.headers.authorization || '').trim();
    const bearer = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
    const secret = bearer || String(req.body?.secret || req.headers['x-api-key'] || '').trim();
    if (!secret) {
      return res.status(401).json({ success: false, error: 'Missing API secret key.' });
    }

    const apiKeyRecord = await db.findApiKey(secret);
    if (!apiKeyRecord) {
      return res.status(401).json({ success: false, error: 'Invalid or revoked API secret key.' });
    }
    if (!hasScope(apiKeyRecord, 'live_verify')) {
      return res.status(403).json({
        success: false,
        code: 'INSUFFICIENT_SCOPE',
        error: 'Forbidden: API key lacks required scope "live_verify".'
      });
    }

    const token = String(req.body?.response || req.body?.token || req.body?.verificationToken || '').trim();
    if (!token) {
      return res.status(400).json({ success: false, error: 'Parameter "token" (or "response") is required.' });
    }

    const outcome = await verificationService.consumeVerificationToken(token, apiKeyRecord.id, {
      userId: req.body?.userId || null,
      siteKey: apiKeyRecord.siteKey || null
    });
    if (!outcome.valid) {
      return res.status(400).json({ success: false, valid: false, passed: false, error: outcome.error });
    }

    // Never default missing status to "passed"; "review" and "blocked" must always return passed: false
    const status = outcome.result?.status || 'blocked';
    const passed = status === 'passed';

    return res.json({
      success: true,
      valid: true,
      status,
      passed,
      blinded: Boolean(outcome.result?.blinded || String(outcome.userId || '').startsWith('bld_')),
      riskScore: outcome.result?.riskScore ?? 0,
      flags: outcome.result?.flags || {},
      reason: outcome.result?.reason || '',
      reasons: outcome.result?.reasons || (outcome.result?.riskSignals ? [...new Set(outcome.result.riskSignals.map(s => s.code).filter(Boolean))] : []),
      userId: outcome.userId,
      result: outcome.result
    });
  });

  // Standalone IP / VPN / Proxy / Tor / ASN check
  router.post('/ip/check', requireApiKey, requireScope('live_verify'), async (req, res) => {
    const ip = normalizeIp(req.body?.ip);
    if (!ip || !net.isIP(ip)) {
      return res.status(400).json({ success: false, error: 'Parameter "ip" must be a valid IPv4 or IPv6 address.' });
    }

    try {
      const inspection = typeof checkVpn.inspect === 'function'
        ? await checkVpn.inspect(ip)
        : { isVpn: Boolean(await checkVpn(ip)) };

      return res.json({
        success: true,
        ip,
        isVpn: Boolean(inspection.blocked ?? inspection.isVpn),
        ...inspection
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: 'Failed to inspect IP address.' });
    }
  });

  // List verification audit logs for this website
  router.get('/verifications', requireApiKey, requireScope('read_only_analytics'), async (req, res) => {
    const userId = req.query.userId ? String(req.query.userId).trim() : null;
    const limit = req.query.limit ? Number(req.query.limit) : 50;
    const rows = await db.listVerifications(req.apiKeyRecord.id, { userId, limit });
    return res.json({
      success: true,
      count: rows.length,
      verifications: rows
    });
  });

  // Fetch linked device/account cluster for a user scoped to this project
  router.get('/cluster', requireApiKey, requireScope('read_only_analytics'), async (req, res) => {
    const userId = String(req.query.userId || '').trim();
    if (!userId || userId.length > 128) {
      return res.status(400).json({ success: false, error: 'Parameter "userId" is required and must be 128 characters or fewer.' });
    }
    const siteId = req.apiKeyRecord.id;
    const candidates = [verificationService.pseudonymizeUserId(siteId, userId)];
    if (req.apiKeyRecord.siteKey && typeof verificationService.blindUserIdServer === 'function') {
      candidates.push(verificationService.blindUserIdServer(req.apiKeyRecord.siteKey, userId));
    }
    candidates.push(userId);

    let linkedAccounts = [];
    for (const candidate of [...new Set(candidates.filter(Boolean))]) {
      linkedAccounts = await db.getClusterForUser(siteId, candidate);
      if (linkedAccounts.length > 0) break;
    }

    return res.json({
      success: true,
      userId,
      linkedAccounts
    });
  });

  // Erase all verification & allowlist records for a User ID (UU PDP Art. 8 / GDPR Art. 17 / CCPA)
  router.delete('/users/:userId', requireApiKey, requireScope('erasure_only'), async (req, res) => {
    const userId = String(req.params.userId || '').trim();
    if (!userId || userId.length > 128) {
      return res.status(400).json({ success: false, error: 'Parameter "userId" is required and must be 128 characters or fewer.' });
    }
    const pseudonym = verificationService.pseudonymizeUserId(req.apiKeyRecord.id, userId);
    const blinded = req.apiKeyRecord.siteKey && typeof verificationService.blindUserIdServer === 'function'
      ? verificationService.blindUserIdServer(req.apiKeyRecord.siteKey, userId)
      : null;
    const deleted = await db.deleteVerificationsByUser(req.apiKeyRecord.id, pseudonym, userId, blinded);
    return res.json({
      success: true,
      userId,
      blinded: /^bld_[a-f0-9]{64}$/i.test(userId),
      deleted
    });
  });

  let publicStatsCache = { data: null, expiresAt: 0 };

  // Public aggregate verification counts for the landing page (cached 30s)
  router.get('/public-stats', async (req, res) => {
    const now = Date.now();
    if (publicStatsCache.data && now < publicStatsCache.expiresAt) {
      return res.json(publicStatsCache.data);
    }
    try {
      const stats = typeof db.getPublicStats === 'function'
        ? await db.getPublicStats()
        : { totalVerifications: 0, passedVerifications: 0, reviewVerifications: 0, blockedVerifications: 0, blockedCount: 0 };
      const payload = {
        success: true,
        totalVerifications: Number(stats?.totalVerifications || 0),
        passedVerifications: Number(stats?.passedVerifications || 0),
        reviewVerifications: Number(stats?.reviewVerifications || 0),
        blockedVerifications: Number(stats?.blockedVerifications ?? stats?.blockedCount ?? 0),
        blockedCount: Number(stats?.blockedVerifications ?? stats?.blockedCount ?? 0)
      };
      publicStatsCache = { data: payload, expiresAt: now + 30_000 };
      return res.json(payload);
    } catch {
      return res.json({
        success: true,
        totalVerifications: 0,
        passedVerifications: 0,
        reviewVerifications: 0,
        blockedVerifications: 0,
        blockedCount: 0
      });
    }
  });

  return router;
}

module.exports = {
  createApiV1Router
};
