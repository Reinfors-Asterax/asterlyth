const express = require('express');
const crypto = require('node:crypto');
const { ADMIN_COOKIE_NAME, ADMIN_SESSION_TTL_MS, signAdminSession } = require('../adminSession');
const { DEFAULT_SCORING_WEIGHTS, resolveWeights } = require('../../services/browserSignalValidation');
const { assertPublicWebhookDestination, validateWebhookUrlSyntax, pinnedFetch } = require('../../services/urlSafety');
const { isDisposableEmail } = require('../../services/disposableEmail');

const SESSION_COOKIE_NAME = 'asterlyth_dev_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function sanitizeAllowedOrigins(raw) {
  if (!Array.isArray(raw)) return [];
  const cleaned = [];
  for (const item of raw) {
    const val = String(item || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');
    if (!val || val.length > 200) continue;
    if (!/^(\*\.)?[a-z0-9.-]+(:\d+)?$/.test(val)) continue;
    if (!cleaned.includes(val)) cleaned.push(val);
    if (cleaned.length >= 20) break;
  }
  return cleaned;
}

function finiteNum(val, fallback) {
  if (val === undefined || val === null || val === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function sanitizeSettings(input = {}) {
  const reviewThreshold = Math.max(0, Math.min(100, finiteNum(input.reviewThreshold, 40)));
  const blockThreshold = Math.max(reviewThreshold, Math.min(100, finiteNum(input.blockThreshold, 70)));
  const powDifficulty = Math.max(1, Math.min(5, Math.round(finiteNum(input.powDifficulty, 4))));
  const rawRetention = Math.round(finiteNum(input.retentionDays, 30));
  const retentionDays = [7, 14, 30, 90].includes(rawRetention) ? rawRetention : 30;
  const defaultHwCap = Math.max(0, Math.min(45, blockThreshold - 5));
  const hardwareOnlyCap = input.hardwareOnlyCap !== undefined
    ? Math.max(0, Math.min(blockThreshold - 5, Math.round(finiteNum(input.hardwareOnlyCap, defaultHwCap))))
    : defaultHwCap;

  return {
    blockVpn: input.blockVpn !== undefined ? Boolean(input.blockVpn) : true,
    requireDesktop: input.requireDesktop !== undefined ? Boolean(input.requireDesktop) : false,
    capHardwareOnly: input.capHardwareOnly !== undefined ? Boolean(input.capHardwareOnly) : true,
    hardwareOnlyCap: Math.max(0, hardwareOnlyCap),
    powEnabled: input.powEnabled !== undefined ? Boolean(input.powEnabled) : true,
    powDifficulty,
    reviewThreshold,
    blockThreshold,
    reviewPolicy: ['allow', 'step_up', 'block'].includes(input.reviewPolicy) ? input.reviewPolicy : 'allow',
    aiAgentPolicy: ['allow', 'review', 'block'].includes(input.aiAgentPolicy) ? input.aiAgentPolicy : 'review',
    maskIpInLogs: input.maskIpInLogs !== undefined ? Boolean(input.maskIpInLogs) : true,
    storeDetailedSignals: Boolean(input.storeDetailedSignals),
    allowExternalIpLookup: input.allowExternalIpLookup !== undefined
      ? Boolean(input.allowExternalIpLookup)
      : Boolean(process.env.ASTERAX_IP_API_URL),
    retentionDays,
    zeroRetention: input.zeroRetention !== undefined ? Boolean(input.zeroRetention) : false,
    alertWebhookUrl: input.alertWebhookUrl ? String(input.alertWebhookUrl).trim().slice(0, 500) : null,
    spikeAlertThresholdPercent: Math.max(1, Math.min(100, Math.round(finiteNum(input.spikeAlertThresholdPercent, 30)))),
    allowedOrigins: sanitizeAllowedOrigins(input.allowedOrigins),
    weights: resolveWeights(input.weights)
  };
}

function deriveDashboardKey(masterSecret, purpose) {
  return crypto.createHmac('sha256', masterSecret).update(`asterlyth-dash-v1:${purpose}`).digest();
}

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
  const sessionKey = deriveDashboardKey(masterSecret, 'session-cookie');
  const authPowKey = deriveDashboardKey(masterSecret, 'auth-pow');
  const usedAuthChallenges = new Set();

  function isLoopbackHost(hostHeader) {
    const clean = String(hostHeader || '').split(',')[0].trim().toLowerCase();
    const hostname = clean.startsWith('[')
      ? clean.slice(1, clean.indexOf(']') > -1 ? clean.indexOf(']') : undefined)
      : clean.split(':')[0];
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  }

  function shouldUseSecureCookie(req) {
    if (req.secure || String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https') return true;
    if (isLoopbackHost(req.get('host'))) return false;
    return isProduction;
  }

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
        const bothLoopback = isLoopbackHost(originHost) && isLoopbackHost(requestHost);
        if (!bothLoopback && originHost !== requestHost && (!configuredHost || originHost !== configuredHost)) {
          return res.status(403).json({ success: false, error: 'Invalid request origin.' });
        }
      } catch {
        return res.status(403).json({ success: false, error: 'Invalid request origin.' });
      }
    }
    return next();
  });

  function signAuthChallenge(payloadObj) {
    const encoded = Buffer.from(JSON.stringify({ ...payloadObj, typ: 'authpow' })).toString('base64url');
    const sig = crypto.createHmac('sha256', authPowKey).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
  }

  function verifyAuthChallenge(token) {
    if (!token || typeof token !== 'string') return null;
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expected = crypto.createHmac('sha256', authPowKey).update(encoded).digest('base64url');
    const left = Buffer.from(sig);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
    try {
      const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
      return parsed?.typ === 'authpow' ? parsed : null;
    } catch {
      return null;
    }
  }

  let cachedSelfVerifyProject = null;

  async function ensureSelfVerifyProject() {
    if (cachedSelfVerifyProject) return cachedSelfVerifyProject;
    const envSiteKey = String(process.env.ASTGAT_SELF_SITE_KEY || '').trim();
    if (envSiteKey && typeof db.findApiKeyBySiteKey === 'function') {
      const found = await db.findApiKeyBySiteKey(envSiteKey);
      if (found) {
        cachedSelfVerifyProject = found;
        return found;
      }
    }
    if (typeof db.queryOne === 'function') {
      const existing = await db.queryOne(
        'SELECT id, site_key AS siteKey, api_key AS apiKey, status FROM api_keys WHERE developer_id IS NULL AND site_name = ? LIMIT 1',
        ['__astgat_auth__']
      );
      if (existing && existing.siteKey) {
        cachedSelfVerifyProject = existing;
        return existing;
      }
    }
    if (typeof db.createApiKey === 'function') {
      const created = await db.createApiKey({
        siteName: '__astgat_auth__',
        developerId: null,
        settings: {
          blockVpn: false,
          reviewPolicy: 'allow',
          powEnabled: true,
          powDifficulty: 2,
          retentionDays: 7
        }
      });
      cachedSelfVerifyProject = created;
      return created;
    }
    return null;
  }

  async function requireAuthWidgetCheck(req, res, next) {
    if (!requireAuthVerification) return next();
    const token = String(req.body?.verificationToken || req.body?.token || req.body?.response || '').trim();
    if (!token) {
      return res.status(403).json({
        success: false,
        code: 'VERIFICATION_REQUIRED',
        error: 'Please complete the ASTGAT security verification first.'
      });
    }
    const selfProject = await ensureSelfVerifyProject();
    if (!selfProject || !verificationService) {
      return res.status(503).json({ success: false, error: 'Security verification service unavailable.' });
    }
    const outcome = await verificationService.consumeVerificationToken(token, selfProject.id);
    if (!outcome?.valid) {
      return res.status(403).json({
        success: false,
        code: 'VERIFICATION_INVALID',
        error: outcome?.error || 'Security verification failed or expired. Please try again.'
      });
    }
    if (outcome.status === 'blocked') {
      return res.status(403).json({
        success: false,
        code: 'VERIFICATION_BLOCKED',
        error: 'Security verification was blocked. Please try again.'
      });
    }
    return next();
  }

  async function checkAndConsumeVerificationEmailQuota(req, developerId = null) {
    const now = Date.now();
    const clientIp = String(req.ip || req.socket?.remoteAddress || '127.0.0.1').replace(/^::ffff:/i, '');
    const hashKey = (raw) => crypto.createHash('sha256').update(raw).digest('hex');

    if (typeof db.consumeRateLimit !== 'function') return { allowed: true };

    const ipCooldown = await db.consumeRateLimit(hashKey(`verify_cd_ip:${clientIp}`), now, 60_000);
    if (ipCooldown && ipCooldown.request_count > 1) {
      const retryAfterSeconds = Math.max(1, Math.ceil((ipCooldown.reset_at - now) / 1000));
      return { allowed: false, retryAfterSeconds, error: `Please wait ${retryAfterSeconds}s before requesting another verification email.` };
    }
    if (developerId) {
      const acctCooldown = await db.consumeRateLimit(hashKey(`verify_cd_acct:${developerId}`), now, 60_000);
      if (acctCooldown && acctCooldown.request_count > 1) {
        const retryAfterSeconds = Math.max(1, Math.ceil((acctCooldown.reset_at - now) / 1000));
        return { allowed: false, retryAfterSeconds, error: `Please wait ${retryAfterSeconds}s before requesting another verification email.` };
      }
    }

    const dayMs = 24 * 60 * 60 * 1000;
    const ipDaily = await db.consumeRateLimit(hashKey(`verify_24h_ip:${clientIp}`), now, dayMs);
    if (ipDaily && ipDaily.request_count > 3) {
      const retryAfterSeconds = Math.max(1, Math.ceil((ipDaily.reset_at - now) / 1000));
      return { allowed: false, retryAfterSeconds, error: 'Verification email limit reached (max 3 per 24 hours). Please try again later.' };
    }
    if (developerId) {
      const acctDaily = await db.consumeRateLimit(hashKey(`verify_24h_acct:${developerId}`), now, dayMs);
      if (acctDaily && acctDaily.request_count > 3) {
        const retryAfterSeconds = Math.max(1, Math.ceil((acctDaily.reset_at - now) / 1000));
        return { allowed: false, retryAfterSeconds, error: 'Verification email limit reached (max 3 per 24 hours). Please try again later.' };
      }
    }

    return { allowed: true };
  }

  async function recordAccountVerificationEmailSent(developerId) {
    if (!developerId || typeof db.consumeRateLimit !== 'function') return;
    const now = Date.now();
    const hashKey = (raw) => crypto.createHash('sha256').update(raw).digest('hex');
    await db.consumeRateLimit(hashKey(`verify_cd_acct:${developerId}`), now, 60_000);
    await db.consumeRateLimit(hashKey(`verify_24h_acct:${developerId}`), now, 24 * 60 * 60 * 1000);
  }

  async function requireAuthPowCheck(req, res, next) {
    if (!requireAuthPow) return next();
    const powToken = String(req.body?.powToken || '').trim();
    const powSolution = String(req.body?.powSolution || '').trim();
    if (!powToken || !powSolution) {
      return res.status(403).json({ success: false, code: 'POW_REQUIRED', error: 'Security check required. Please refresh and try again.' });
    }

    const parsed = verifyAuthChallenge(powToken);
    if (!parsed || !parsed.jti || !parsed.challenge || Date.now() > Number(parsed.exp || 0)) {
      return res.status(403).json({ success: false, code: 'POW_EXPIRED', error: 'Security challenge expired. Please try again.' });
    }

    const uaHash = crypto.createHash('sha256').update(String(req.headers['user-agent'] || '').slice(0, 512)).digest('hex');
    if (parsed.uaHash && parsed.uaHash !== uaHash) {
      return res.status(403).json({ success: false, code: 'POW_INVALID', error: 'Security challenge mismatch.' });
    }

    const diff = Math.max(1, Math.min(5, Number(parsed.difficulty || authPowDifficulty)));
    const hash = crypto.createHash('sha256').update(`${parsed.challenge}:${powSolution}`).digest('hex');
    if (!hash.startsWith('0'.repeat(diff))) {
      return res.status(403).json({ success: false, code: 'POW_INVALID', error: 'Invalid security challenge solution.' });
    }

    if (usedAuthChallenges.has(parsed.jti)) {
      return res.status(403).json({ success: false, code: 'POW_REPLAY', error: 'Security challenge already used.' });
    }
    if (typeof db.claimOneTimeToken === 'function') {
      const claimed = await db.claimOneTimeToken(`authpow:${parsed.jti}`, parsed.exp);
      if (!claimed) {
        return res.status(403).json({ success: false, code: 'POW_REPLAY', error: 'Security challenge already used.' });
      }
    }
    usedAuthChallenges.add(parsed.jti);
    if (usedAuthChallenges.size > 20_000) usedAuthChallenges.clear();

    return next();
  }

  function signSession(developer) {
    const developerId = typeof developer === 'string' ? developer : developer.id;
    const tv = typeof developer === 'object' && developer?.tokenVersion ? Number(developer.tokenVersion) : 1;
    const exp = Date.now() + SESSION_TTL_MS;
    const payload = Buffer.from(JSON.stringify({ typ: 'dev_session', id: developerId, tv, exp })).toString('base64url');
    const sig = crypto.createHmac('sha256', sessionKey).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  function verifySessionCookie(raw) {
    if (!raw || typeof raw !== 'string') return null;
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      return null;
    }
    const [payload, sig] = decoded.split('.');
    if (!payload || !sig) return null;
    const expected = crypto.createHmac('sha256', sessionKey).update(payload).digest('base64url');
    const left = Buffer.from(sig);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
    try {
      const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      if (data.typ !== 'dev_session' || !data.id || !data.exp || Date.now() > data.exp) return null;
      return { id: data.id, tv: Number(data.tv || 1) };
    } catch {
      return null;
    }
  }

  function setSessionCookie(req, res, developer) {
    res.cookie(SESSION_COOKIE_NAME, signSession(developer), {
      httpOnly: true,
      sameSite: 'lax',
      secure: shouldUseSecureCookie(req),
      path: '/',
      maxAge: SESSION_TTL_MS
    });
  }

  async function readSessionDeveloper(req) {
    const cookieHeader = String(req.headers.cookie || '');
    const raw = cookieHeader
      .split(';')
      .map(v => v.trim())
      .find(v => v.startsWith(`${SESSION_COOKIE_NAME}=`))
      ?.slice(SESSION_COOKIE_NAME.length + 1);
    const parsed = verifySessionCookie(raw);
    if (!parsed) return null;
    const dev = await db.findDeveloperById(parsed.id);
    if (!dev || Number(dev.tokenVersion || 1) !== parsed.tv) return null;
    if (dev.deleteScheduledAt && Date.parse(dev.deleteScheduledAt) <= Date.now()) {
      await db.permanentlyDeleteDeveloper(dev.id).catch(() => {});
      return null;
    }
    return dev;
  }

  function suspendedErrorMessage(developer) {
    const base = 'This account has been suspended.';
    return developer?.suspendedReason ? `${base} Reason: ${developer.suspendedReason}` : `${base} Please contact support.`;
  }

  async function requireDeveloper(req, res, next) {
    const developer = await readSessionDeveloper(req);
    if (!developer) {
      return res.status(401).json({ success: false, error: 'Authentication required.' });
    }
    if (developer.status === 'suspended') {
      res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        error: suspendedErrorMessage(developer)
      });
    }
    req.developer = developer;
    next();
  }

  // --- Auth Endpoints ---

  router.get('/auth/challenge', async (req, res) => {
    const jti = crypto.randomBytes(12).toString('base64url');
    const challenge = crypto.randomBytes(16).toString('hex');
    const difficulty = Math.max(1, Math.min(5, Number(authPowDifficulty || 3)));
    const uaHash = crypto.createHash('sha256').update(String(req.headers['user-agent'] || '').slice(0, 512)).digest('hex');
    const exp = Date.now() + 3 * 60 * 1000;
    const powToken = signAuthChallenge({ jti, challenge, difficulty, uaHash, exp });
    const selfProject = await ensureSelfVerifyProject().catch(() => null);
    return res.json({
      success: true,
      required: Boolean(requireAuthPow),
      verificationRequired: Boolean(requireAuthVerification),
      siteKey: selfProject?.siteKey || null,
      powToken,
      challenge,
      difficulty
    });
  });

  router.post('/auth/register', requireAuthPowCheck, requireAuthWidgetCheck, async (req, res) => {
    if (!allowRegistration) {
      return res.status(403).json({ success: false, error: 'New account registration is disabled on this instance.' });
    }
    const { name, email, password } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (cleanName.length < 2 || cleanName.length > 80) {
      return res.status(400).json({ success: false, error: 'Name must be between 2 and 80 characters.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, error: 'Valid email address is required.' });
    }
    if (isDisposableEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        code: 'DISPOSABLE_EMAIL',
        error: 'Disposable or temporary email addresses are not allowed. Please use a permanent email address.'
      });
    }
    if (cleanPassword.length < 6 || cleanPassword.length > 128) {
      return res.status(400).json({ success: false, error: 'Password must be between 6 and 128 characters.' });
    }
    const cleanSuperadmin = String(superadminEmail || '').trim().toLowerCase();
    if (cleanSuperadmin && cleanEmail === cleanSuperadmin) {
      return res.status(403).json({ success: false, error: 'This email is reserved and cannot be self-registered.' });
    }

    try {
      const developer = await db.createDeveloper({ name: cleanName, email: cleanEmail, password: cleanPassword });
      let verificationSent = false;
      if (typeof db.createEmailVerificationToken === 'function' && mailer?.sendEmailVerification) {
        const quota = await checkAndConsumeVerificationEmailQuota(req);
        if (quota.allowed) {
          await recordAccountVerificationEmailSent(developer.id);
          const { token } = await db.createEmailVerificationToken(developer.id);
          const baseUrl = getBaseUrl ? getBaseUrl(req).replace(/\/+$/, '') : '';
          const verifyUrl = `${baseUrl}/dashboard?verify=${encodeURIComponent(token)}`;
          await mailer.sendEmailVerification({
            to: developer.email,
            name: developer.name,
            verifyUrl
          }).catch(err => {
            console.error('[ASTERLYTH] Verification email send error:', err.message);
          });
          verificationSent = true;
        }
      }
      setSessionCookie(req, res, developer);
      return res.status(201).json({ success: true, developer, verificationSent });
    } catch (err) {
      if (err.code === 'EMAIL_EXISTS') {
        return res.status(409).json({ success: false, error: err.message });
      }
      return res.status(500).json({ success: false, error: 'Registration failed.' });
    }
  });

  router.post('/auth/login', requireAuthPowCheck, async (req, res) => {
    const { email, password } = req.body || {};
    const developer = await db.authenticateDeveloper({ email, password });
    if (!developer) {
      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    }
    if (developer.deleteScheduledAt && Date.parse(developer.deleteScheduledAt) <= Date.now()) {
      await db.permanentlyDeleteDeveloper(developer.id).catch(() => {});
      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    }
    if (developer.status === 'suspended') {
      res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        error: suspendedErrorMessage(developer)
      });
    }
    setSessionCookie(req, res, developer);
    return res.json({ success: true, developer });
  });

  router.post('/auth/forgot-password', requireAuthPowCheck, requireAuthWidgetCheck, async (req, res) => {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, error: 'Valid email address is required.' });
    }

    const genericMessage = 'If an account exists for that email, a password reset link has been sent.';
    try {
      const developer = await db.findDeveloperByEmail(cleanEmail);
      if (developer && developer.status !== 'suspended') {
        const { token } = await db.createPasswordResetToken(developer.id);
        const baseUrl = getBaseUrl(req).replace(/\/+$/, '');
        const resetUrl = `${baseUrl}/dashboard?reset=${encodeURIComponent(token)}`;
        if (mailer?.sendPasswordReset) {
          await mailer.sendPasswordReset({
            to: developer.email,
            name: developer.name,
            resetUrl
          });
        }
      }
    } catch (err) {
      console.error('[ASTERLYTH] Forgot password error:', err.message);
    }

    return res.json({ success: true, message: genericMessage });
  });

  router.post('/auth/reset-password', async (req, res) => {
    const token = String(req.body?.token || '').trim();
    const password = String(req.body?.password || '');

    if (!token) {
      return res.status(400).json({ success: false, error: 'Reset token is required.' });
    }
    if (password.length < 6 || password.length > 128) {
      return res.status(400).json({ success: false, error: 'Password must be between 6 and 128 characters.' });
    }

    const developer = await db.consumePasswordResetToken(token, password);
    if (!developer) {
      return res.status(400).json({ success: false, error: 'Reset link is invalid or has expired.' });
    }
    if (developer.status === 'suspended') {
      res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        error: suspendedErrorMessage(developer)
      });
    }

    setSessionCookie(req, res, developer);
    return res.json({ success: true, developer });
  });

  router.post('/auth/verify-email', async (req, res) => {
    const token = String(req.body?.token || '').trim();
    if (!token) {
      return res.status(400).json({ success: false, code: 'VERIFICATION_TOKEN_REQUIRED', error: 'Verification token is required.' });
    }
    const developer = await db.verifyDeveloperEmailToken(token);
    if (!developer) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_VERIFICATION_TOKEN',
        error: 'Verification link is invalid or has expired.'
      });
    }
    if (developer.status === 'suspended') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        error: suspendedErrorMessage(developer)
      });
    }
    setSessionCookie(req, res, developer);
    return res.json({ success: true, developer, message: 'Email verified successfully.' });
  });

  router.post('/auth/resend-verification', requireDeveloper, async (req, res) => {
    if (req.developer.emailVerified) {
      return res.json({ success: true, alreadyVerified: true, developer: req.developer, message: 'Email is already verified.' });
    }
    const quota = await checkAndConsumeVerificationEmailQuota(req, req.developer.id);
    if (!quota.allowed) {
      res.setHeader('Retry-After', String(quota.retryAfterSeconds));
      return res.status(429).json({
        success: false,
        code: 'VERIFICATION_RATE_LIMITED',
        retryAfterSeconds: quota.retryAfterSeconds,
        error: quota.error
      });
    }
    const { token } = await db.createEmailVerificationToken(req.developer.id);
    const baseUrl = getBaseUrl ? getBaseUrl(req).replace(/\/+$/, '') : '';
    const verifyUrl = `${baseUrl}/dashboard?verify=${encodeURIComponent(token)}`;
    if (mailer?.sendEmailVerification) {
      await mailer.sendEmailVerification({
        to: req.developer.email,
        name: req.developer.name,
        verifyUrl
      });
    }
    return res.json({ success: true, message: 'Verification email sent.' });
  });

  router.post('/auth/logout', (_req, res) => {
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.clearCookie(ADMIN_COOKIE_NAME, { path: adminPortalPath || '/' });
    return res.json({ success: true });
  });

  router.get('/auth/me', requireDeveloper, (req, res) => {
    const isSuperadmin = Boolean(String(adminSecret || '').trim())
      && String(req.developer.email || '').trim().toLowerCase() === String(superadminEmail || '').trim().toLowerCase();
    return res.json({
      success: true,
      developer: req.developer,
      role: isSuperadmin ? 'superadmin' : 'user',
      adminUrl: isSuperadmin ? adminPortalPath : undefined,
      defaultWeights: DEFAULT_SCORING_WEIGHTS
    });
  });

  router.post('/auth/admin-session', requireDeveloper, (req, res) => {
    const cleanAdmin = String(adminSecret || '').trim();
    const isSuperadmin = Boolean(cleanAdmin)
      && String(req.developer.email || '').trim().toLowerCase() === String(superadminEmail || '').trim().toLowerCase();
    if (!isSuperadmin) {
      return res.status(403).json({ success: false, error: 'Superadministrator access required.' });
    }
    const provided = String(req.body?.adminSecret || '');
    const left = Buffer.from(provided);
    const right = Buffer.from(cleanAdmin);
    if (!provided || left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
      return res.status(401).json({ success: false, error: 'Valid administrator secret is required.' });
    }
    res.cookie(ADMIN_COOKIE_NAME, signAdminSession(masterSecret, cleanAdmin), {
      httpOnly: true,
      sameSite: 'strict',
      secure: shouldUseSecureCookie(req),
      path: adminPortalPath || '/',
      maxAge: ADMIN_SESSION_TTL_MS
    });
    return res.json({ success: true, redirectTo: adminPortalPath });
  });

  router.patch('/auth/profile', requireDeveloper, async (req, res) => {
    const cleanName = String(req.body?.name || '').trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      return res.status(400).json({ success: false, error: 'Name must be between 2 and 80 characters.' });
    }
    const developer = await db.updateDeveloperProfile(req.developer.id, { name: cleanName });
    return res.json({ success: true, developer });
  });

  router.post('/auth/change-password', requireDeveloper, async (req, res) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (newPassword.length < 6 || newPassword.length > 128) {
      return res.status(400).json({ success: false, error: 'New password must be between 6 and 128 characters.' });
    }
    const updated = await db.changeDeveloperPassword(req.developer.id, currentPassword, newPassword);
    if (!updated) {
      return res.status(401).json({ success: false, error: 'Current password is incorrect.' });
    }
    setSessionCookie(req, res, updated);
    return res.json({ success: true, developer: updated });
  });

  router.post('/auth/delete-account', requireDeveloper, async (req, res) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const verified = await db.authenticateDeveloper({ email: req.developer.email, password: currentPassword });
    if (!verified) {
      return res.status(401).json({ success: false, error: 'Current password is incorrect.' });
    }
    if (req.developer.deleteScheduledAt && req.developer.deleteInitiatedBy === 'admin') {
      return res.status(409).json({
        success: false,
        code: 'ADMIN_DELETION_LOCKED',
        error: 'Account deletion has already been scheduled by an administrator.'
      });
    }
    const updated = await db.scheduleDeveloperDeletion(req.developer.id, {
      initiatedBy: 'user',
      graceDays: 7
    });
    if (mailer?.sendAccountDeletionNotice && updated) {
      const baseUrl = getBaseUrl ? getBaseUrl(req).replace(/\/+$/, '') : '';
      mailer.sendAccountDeletionNotice({
        to: updated.email,
        name: updated.name,
        scheduledAt: updated.deleteScheduledAt,
        initiatedBy: 'user',
        dashboardUrl: baseUrl ? `${baseUrl}/dashboard` : ''
      }).catch(err => console.error('[ASTERLYTH] Deletion email error:', err.message));
    }
    return res.json({ success: true, developer: updated });
  });

  router.post('/auth/cancel-deletion', requireDeveloper, async (req, res) => {
    if (!req.developer.deleteScheduledAt) {
      return res.status(400).json({ success: false, error: 'No account deletion is currently scheduled.' });
    }
    if (req.developer.deleteInitiatedBy === 'admin') {
      return res.status(403).json({
        success: false,
        code: 'ADMIN_DELETION_LOCKED',
        error: 'Account deletion was scheduled by an administrator and cannot be cancelled.'
      });
    }
    const updated = await db.cancelDeveloperDeletion(req.developer.id);
    if (mailer?.sendAccountDeletionCancelled && updated) {
      mailer.sendAccountDeletionCancelled({
        to: updated.email,
        name: updated.name
      }).catch(err => console.error('[ASTERLYTH] Deletion cancel email error:', err.message));
    }
    return res.json({ success: true, developer: updated });
  });

  // --- Project & Scoring Management ---

  router.get('/projects', requireDeveloper, async (req, res) => {
    const list = await db.listApiKeysByDeveloper(req.developer.id);
    const projects = await Promise.all(list.map(async project => ({
      ...project,
      settings: sanitizeSettings(project.settings),
      stats: await db.getSiteStats(project.id)
    })));
    return res.json({ success: true, projects });
  });

  router.post('/projects', requireDeveloper, async (req, res) => {
    if (!req.developer.emailVerified) {
      return res.status(403).json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        error: 'Please verify your email address before creating a project or API key.'
      });
    }
    const { siteName, webhookUrl, settings } = req.body || {};
    const cleanName = String(siteName || '').trim();
    if (cleanName.length < 2 || cleanName.length > 100) {
      return res.status(400).json({ success: false, error: 'Site name must be between 2 and 100 characters.' });
    }
    if (webhookUrl) {
      const check = validateWebhookUrlSyntax(webhookUrl);
      if (!check.ok) return res.status(400).json({ success: false, error: check.error });
    }

    const created = await db.createApiKey({
      siteName: cleanName,
      webhookUrl: webhookUrl ? String(webhookUrl).trim() : null,
      settings: sanitizeSettings(settings),
      developerId: req.developer.id
    });

    if (req.developer?.id) {
      const { createAbuseDetectionService } = require('../../services/abuseDetectionService');
      void createAbuseDetectionService({ db }).checkProjectChurn({
        developerId: req.developer.id,
        siteId: created.id
      });
    }

    return res.status(201).json({
      success: true,
      project: {
        ...created,
        stats: await db.getSiteStats(created.id)
      }
    });
  });

  router.patch('/projects/:id', requireDeveloper, async (req, res) => {
    const { siteName, webhookUrl, settings, status } = req.body || {};
    if (siteName !== undefined && String(siteName).trim().length < 2) {
      return res.status(400).json({ success: false, error: 'Site name must be at least 2 characters.' });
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

    let updated;
    try {
      updated = await db.updateApiKeyProject(req.params.id, req.developer.id, {
        siteName,
        webhookUrl,
        settings: settings !== undefined ? sanitizeSettings(settings) : undefined,
        status
      });
    } catch (err) {
      if (err.code === 'ADMIN_REVOKED') {
        return res.status(403).json({ success: false, code: 'ADMIN_REVOKED', error: err.message });
      }
      throw err;
    }

    if (!updated) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }

    return res.json({
      success: true,
      project: {
        ...updated,
        settings: sanitizeSettings(updated.settings),
        stats: await db.getSiteStats(updated.id)
      }
    });
  });

  router.post('/projects/:id/rotate-key', requireDeveloper, async (req, res) => {
    const updated = await db.rotateApiKey(req.params.id, req.developer.id);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }
    return res.json({
      success: true,
      project: {
        ...updated,
        settings: sanitizeSettings(updated.settings),
        stats: await db.getSiteStats(updated.id)
      }
    });
  });

  router.post('/projects/:id/rotate-webhook-secret', requireDeveloper, async (req, res) => {
    const updated = await db.rotateWebhookSecret(req.params.id, req.developer.id);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }
    return res.json({
      success: true,
      project: {
        ...updated,
        settings: sanitizeSettings(updated.settings),
        stats: await db.getSiteStats(updated.id)
      }
    });
  });

  router.delete('/projects/:id', requireDeveloper, async (req, res) => {
    const deleted = await db.deleteApiKeyProject(req.params.id, req.developer.id);
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }
    return res.json({ success: true });
  });

  router.get('/projects/:id/analytics', requireDeveloper, async (req, res) => {
    const owned = (await db.listApiKeysByDeveloper(req.developer.id)).find(p => p.id === req.params.id);
    if (!owned) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }
    const days = Number(req.query.days) === 30 ? 30 : 7;
    const series = await db.getDailyAnalytics(owned.id, days);
    return res.json({ success: true, days, series });
  });

  router.post('/projects/:id/test-webhook', requireDeveloper, async (req, res) => {
    const owned = (await db.listApiKeysByDeveloper(req.developer.id)).find(p => p.id === req.params.id);
    if (!owned) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }
    if (!owned.webhookUrl) {
      return res.status(400).json({ success: false, error: 'Save a Webhook URL first before testing.' });
    }

    const check = await assertPublicWebhookDestination(owned.webhookUrl);
    if (!check.ok) {
      return res.status(400).json({ success: false, error: check.error });
    }

    const payload = {
      event: 'verification.test',
      projectId: owned.id,
      siteName: owned.siteName,
      timestamp: new Date().toISOString(),
      result: { status: 'passed', riskScore: 0, flags: { isVpn: false, isAlt: false, isMobile: false } }
    };
    const secretRecord = await db.findApiKeyById(owned.id, { includeSecrets: true });
    const rawWebhookSecret = secretRecord?.webhookSecret || null;
    const body = JSON.stringify(payload);
    const sig = rawWebhookSecret
      ? `sha256=${crypto.createHmac('sha256', rawWebhookSecret).update(body).digest('hex')}`
      : '';
    const started = Date.now();
    try {
      const response = await pinnedFetch(check.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'ASTERLYTH-Webhook-Dispatcher/1.0',
          'X-ASTERLYTH-Event': 'verification.test',
          'X-ASTERLYTH-Timestamp': String(started),
          ...(sig ? { 'X-ASTERLYTH-Signature': sig } : {})
        },
        body,
        signal: AbortSignal.timeout(8000)
      }, { resolvedIp: check.resolvedIp, family: check.family });
      const latencyMs = Date.now() - started;
      if (typeof db.recordWebhookDelivery === 'function') {
        await db.recordWebhookDelivery({
          apiKeyId: owned.id,
          event: 'verification.test',
          webhookUrl: owned.webhookUrl,
          statusCode: response.status,
          latencyMs,
          success: response.ok,
          errorMessage: response.ok ? null : `HTTP ${response.status}`,
          payloadJson: body
        }).catch(() => {});
      }
      return res.json({
        success: true,
        delivered: response.ok,
        status: response.status,
        latencyMs
      });
    } catch (err) {
      const latencyMs = Date.now() - started;
      if (typeof db.recordWebhookDelivery === 'function') {
        await db.recordWebhookDelivery({
          apiKeyId: owned.id,
          event: 'verification.test',
          webhookUrl: owned.webhookUrl,
          statusCode: 0,
          latencyMs,
          success: false,
          errorMessage: err.message,
          payloadJson: body
        }).catch(() => {});
      }
      return res.json({
        success: true,
        delivered: false,
        status: 0,
        latencyMs,
        error: err.message
      });
    }
  });

  router.get('/projects/:id/webhook-deliveries', requireDeveloper, async (req, res) => {
    const owned = (await db.listApiKeysByDeveloper(req.developer.id)).find(p => p.id === req.params.id);
    if (!owned) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }
    const deliveries = typeof db.listWebhookDeliveries === 'function'
      ? await db.listWebhookDeliveries(owned.id, { limit: 50 })
      : [];
    return res.json({ success: true, deliveries });
  });

  router.post('/projects/:id/webhook-deliveries/:deliveryId/retry', requireDeveloper, async (req, res) => {
    const owned = (await db.listApiKeysByDeveloper(req.developer.id)).find(p => p.id === req.params.id);
    if (!owned) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }
    const delivery = typeof db.findWebhookDeliveryById === 'function'
      ? await db.findWebhookDeliveryById(req.params.deliveryId, owned.id)
      : null;
    if (!delivery) {
      return res.status(404).json({ success: false, error: 'Webhook delivery not found.' });
    }
    const targetUrl = owned.webhookUrl || delivery.webhookUrl;
    if (!targetUrl) {
      return res.status(400).json({ success: false, error: 'No webhook URL configured.' });
    }
    const check = await assertPublicWebhookDestination(targetUrl);
    if (!check.ok) {
      return res.status(400).json({ success: false, error: check.error });
    }
    const secretRecord = await db.findApiKeyById(owned.id, { includeSecrets: true });
    const rawWebhookSecret = secretRecord?.webhookSecret || null;
    const body = delivery.payloadJson || '{}';
    const started = Date.now();
    const sig = rawWebhookSecret
      ? `sha256=${crypto.createHmac('sha256', rawWebhookSecret).update(`${started}.${body}`).digest('hex')}`
      : '';
    try {
      const response = await pinnedFetch(check.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'ASTERLYTH-Webhook-Dispatcher/1.0',
          'X-ASTERLYTH-Event': delivery.event || 'verification.completed',
          'X-ASTERLYTH-Timestamp': String(started),
          ...(sig ? { 'X-ASTERLYTH-Signature': sig } : {})
        },
        body,
        signal: AbortSignal.timeout(8000)
      }, { resolvedIp: check.resolvedIp, family: check.family });
      const latencyMs = Date.now() - started;
      const recorded = typeof db.recordWebhookDelivery === 'function'
        ? await db.recordWebhookDelivery({
            apiKeyId: owned.id,
            event: delivery.event,
            webhookUrl: targetUrl,
            statusCode: response.status,
            latencyMs,
            success: response.ok,
            errorMessage: response.ok ? null : `HTTP ${response.status}`,
            payloadJson: body
          })
        : null;
      return res.json({
        success: true,
        delivered: response.ok,
        status: response.status,
        latencyMs,
        delivery: recorded
      });
    } catch (err) {
      const latencyMs = Date.now() - started;
      const recorded = typeof db.recordWebhookDelivery === 'function'
        ? await db.recordWebhookDelivery({
            apiKeyId: owned.id,
            event: delivery.event,
            webhookUrl: targetUrl,
            statusCode: 0,
            latencyMs,
            success: false,
            errorMessage: err.message,
            payloadJson: body
          })
        : null;
      return res.json({
        success: true,
        delivered: false,
        status: 0,
        latencyMs,
        error: err.message,
        delivery: recorded
      });
    }
  });

  router.get('/projects/:id/verifications', requireDeveloper, async (req, res) => {
    const owned = (await db.listApiKeysByDeveloper(req.developer.id)).find(p => p.id === req.params.id);
    if (!owned) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }
    const userId = req.query.userId ? String(req.query.userId).trim() : null;
    const search = req.query.search ? String(req.query.search).trim() : null;
    const status = req.query.status && req.query.status !== 'all' ? String(req.query.status).trim() : null;
    const minRiskScore = req.query.minRiskScore === '40' || req.query.minRiskScore === '70' ? Number(req.query.minRiskScore) : null;
    const flag = ['vpn', 'alt'].includes(String(req.query.flag || '')) ? String(req.query.flag) : null;
    const from = String(req.query.from || '').trim();
    const to = String(req.query.to || '').trim();
    const isDate = value => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const timestamp = Date.parse(`${value}T00:00:00.000Z`);
      return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
    };
    if ((from && !isDate(from)) || (to && !isDate(to)) || (from && to && from > to)) {
      return res.status(400).json({ success: false, error: 'Date filters must be valid YYYY-MM-DD values with From on or before To.' });
    }
    const limit = Math.max(1, Math.min(Number(req.query.limit) || 50, 200));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const beforeId = req.query.beforeId ? String(req.query.beforeId) : null;
    if (beforeId && (!/^\d+$/.test(beforeId) || !Number.isSafeInteger(Number(beforeId)) || Number(beforeId) < 1)) {
      return res.status(400).json({ success: false, error: 'beforeId must be a positive integer.' });
    }
    const toExclusive = to ? new Date(Date.parse(`${to}T00:00:00.000Z`) + 86400000).toISOString().slice(0, 10) : null;
    const rows = await db.listVerifications(owned.id, { userId, search, status, minRiskScore, flag, from, to: toExclusive, limit: limit + 1, offset, beforeId });
    const hasMore = rows.length > limit;
    const verifications = hasMore ? rows.slice(0, limit) : rows;
    return res.json({
      success: true,
      stats: await db.getSiteStats(owned.id),
      verifications,
      hasMore,
      nextCursor: hasMore && verifications.length ? String(verifications[verifications.length - 1].id) : null
    });
  });

  router.post('/projects/:id/test-session', requireDeveloper, async (req, res) => {
    const owned = (await db.listApiKeysByDeveloper(req.developer.id)).find(p => p.id === req.params.id);
    if (!owned) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }
    const testUserId = String(req.body?.userId || `test_user_${Date.now()}`).trim().slice(0, 128);
    const session = await db.createSession({
      apiKeyId: owned.id,
      userId: testUserId,
      metadata: { source: 'dashboard_test' }
    });
    const baseUrl = getBaseUrl(req).replace(/\/+$/, '');
    return res.status(201).json({
      success: true,
      sessionId: session.sessionId,
      verifyUrl: `${baseUrl}/verify?session=${encodeURIComponent(session.sessionId)}`
    });
  });

  router.post('/projects/:id/test-ip', requireDeveloper, async (req, res) => {
    const owned = (await db.listApiKeysByDeveloper(req.developer.id)).find(p => p.id === req.params.id);
    if (!owned) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }
    const ip = String(req.body?.ip || '').trim().replace(/^::ffff:/i, '');
    if (!ip || !require('node:net').isIP(ip)) {
      return res.status(400).json({ success: false, error: 'A valid IPv4 or IPv6 address is required.' });
    }
    const inspection = typeof checkVpn.inspect === 'function'
      ? await checkVpn.inspect(ip)
      : { ip, blocked: Boolean(await checkVpn(ip)) };
    return res.json({
      success: true,
      isVpn: Boolean(inspection.blocked ?? inspection.isVpn),
      ...inspection
    });
  });

  // --- Whitelist Management (IP, Device, User) ---

  router.get('/projects/:id/whitelist', requireDeveloper, async (req, res) => {
    const owned = (await db.listApiKeysByDeveloper(req.developer.id)).find(p => p.id === req.params.id);
    if (!owned) return res.status(404).json({ success: false, error: 'Project not found.' });
    const entries = await db.listWhitelistEntries(owned.id);
    return res.json({ success: true, entries });
  });

  router.post('/projects/:id/whitelist', requireDeveloper, async (req, res) => {
    const owned = (await db.listApiKeysByDeveloper(req.developer.id)).find(p => p.id === req.params.id);
    if (!owned) return res.status(404).json({ success: false, error: 'Project not found.' });
    const { type, value, note } = req.body || {};
    try {
      const safeValue = String(type || '').toLowerCase() === 'user'
        ? verificationService.pseudonymizeUserId(owned.id, value)
        : value;
      const entry = await db.addWhitelistEntry({ siteId: owned.id, type, value: safeValue, note });
      return res.status(201).json({ success: true, entry });
    } catch (err) {
      if (err.code === 'VALIDATION_ERROR') {
        return res.status(400).json({ success: false, error: err.message });
      }
      return res.status(500).json({ success: false, error: 'Failed to add whitelist entry.' });
    }
  });

  router.delete('/projects/:id/whitelist/:entryId', requireDeveloper, async (req, res) => {
    const owned = (await db.listApiKeysByDeveloper(req.developer.id)).find(p => p.id === req.params.id);
    if (!owned) return res.status(404).json({ success: false, error: 'Project not found.' });
    const removed = await db.removeWhitelistEntry(owned.id, req.params.entryId);
    if (!removed) return res.status(404).json({ success: false, error: 'Whitelist entry not found.' });
    return res.json({ success: true });
  });

  // --- GDPR Erasure & Data Retention ---

  router.post('/projects/:id/simulate-rules', requireDeveloper, async (req, res) => {
    const project = await db.findApiKeyById(req.params.id);
    if (!project || project.developerId !== req.developer.id) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }

    const reviewThreshold = Math.max(0, Math.min(100, finiteNum(req.body?.reviewThreshold, project.settings?.reviewThreshold ?? 40)));
    const blockThreshold = Math.max(reviewThreshold, Math.min(100, finiteNum(req.body?.blockThreshold, project.settings?.blockThreshold ?? 70)));

    const rows = await db.getRecentScoresForSimulation(project.id, 100);

    const changes = {
      passedToReview: 0,
      passedToBlocked: 0,
      reviewToBlocked: 0,
      reviewToPassed: 0,
      blockedToReview: 0,
      blockedToPassed: 0
    };
    const sampleDiffs = [];

    for (const row of rows) {
      const score = Number(row.risk_score || 0);
      const currentStatus = row.status || 'passed';
      const proposedStatus = score >= blockThreshold ? 'blocked' : score >= reviewThreshold ? 'review' : 'passed';
      if (currentStatus === proposedStatus) continue;

      if (currentStatus === 'passed' && proposedStatus === 'review') changes.passedToReview += 1;
      else if (currentStatus === 'passed' && proposedStatus === 'blocked') changes.passedToBlocked += 1;
      else if (currentStatus === 'review' && proposedStatus === 'blocked') changes.reviewToBlocked += 1;
      else if (currentStatus === 'review' && proposedStatus === 'passed') changes.reviewToPassed += 1;
      else if (currentStatus === 'blocked' && proposedStatus === 'review') changes.blockedToReview += 1;
      else if (currentStatus === 'blocked' && proposedStatus === 'passed') changes.blockedToPassed += 1;

      if (sampleDiffs.length < 10) {
        sampleDiffs.push({
          id: row.id,
          userId: row.user_id,
          riskScore: score,
          currentStatus,
          proposedStatus,
          verifiedAt: row.verified_at
        });
      }
    }

    return res.json({
      success: true,
      total: rows.length,
      reviewThreshold,
      blockThreshold,
      changes,
      sampleDiffs
    });
  });

  router.get('/projects/:id/cluster', requireDeveloper, async (req, res) => {
    const project = await db.findApiKeyById(req.params.id);
    if (!project || project.developerId !== req.developer.id) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }

    const userId = String(req.query.userId || '').trim();
    if (!userId) {
      return res.status(400).json({ success: false, error: 'userId is required.' });
    }

    const linkedAccounts = await db.getClusterForUser(project.id, userId);
    return res.json({
      success: true,
      userId,
      linkedAccounts
    });
  });

  router.delete('/projects/:id/verifications', requireDeveloper, async (req, res) => {
    const owned = (await db.listApiKeysByDeveloper(req.developer.id)).find(p => p.id === req.params.id);
    if (!owned) return res.status(404).json({ success: false, error: 'Project not found.' });

    const userId = req.query.userId ? String(req.query.userId).trim() : '';
    if (userId) {
      const pseudonym = verificationService.pseudonymizeUserId(owned.id, userId);
      const deletedCount = await db.deleteVerificationsByUser(owned.id, pseudonym, userId);
      return res.json({ success: true, deletedCount, scope: 'user', userId });
    }

    const settings = sanitizeSettings(owned.settings);
    const deletedCount = await db.purgeOldVerifications(owned.id, settings.retentionDays);
    return res.json({ success: true, deletedCount, scope: 'retention', retentionDays: settings.retentionDays });
  });

  return router;
}

module.exports = {
  createDashboardRouter,
  sanitizeSettings
};
