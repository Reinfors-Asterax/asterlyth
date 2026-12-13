const { extractClientIp } = require('../../../shared/ipUtils');
const express = require('express');
const crypto = require('node:crypto');
const { ADMIN_COOKIE_NAME, ADMIN_SESSION_TTL_MS, signAdminSession } = require('../../adminSession');
const { DEFAULT_SCORING_WEIGHTS } = require('../../../services/browserSignalValidation');
const { isEmailBlockedAsDisposable } = require('../../../services/disposableEmail');
const {
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  deriveDashboardKey,
  isLoopbackHost,
  suspendedErrorMessage
} = require('./shared');

function sha256Hex(raw) {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function createAuthMiddlewareAndRouter({
  db,
  verificationService,
  getBaseUrl,
  masterSecret,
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
  const sessionKey = deriveDashboardKey(masterSecret, 'session-cookie');
  const authPowKey = deriveDashboardKey(masterSecret, 'auth-pow');
  const usedAuthChallenges = new Map();
  const MAX_USED_AUTH_CHALLENGES = 20_000;
  const SELF_VERIFY_CACHE_TTL_MS = 5 * 60_000;

  function shouldUseSecureCookie(req) {
    if (req.secure) return true;
    if (!isProduction && isLoopbackHost(req.get('host'))) return false;
    return isProduction;
  }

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

  let cachedSelfVerifyProject = { value: null, expiresAt: 0 };
  let pendingSelfVerifyProject = null;

  async function ensureSelfVerifyProject() {
    if (cachedSelfVerifyProject.value && Date.now() < cachedSelfVerifyProject.expiresAt) {
      return cachedSelfVerifyProject.value;
    }
    if (pendingSelfVerifyProject) {
      return pendingSelfVerifyProject;
    }
    const cacheProject = (project) => {
      cachedSelfVerifyProject = { value: project, expiresAt: Date.now() + SELF_VERIFY_CACHE_TTL_MS };
      return project;
    };
    pendingSelfVerifyProject = (async () => {
      try {
        const envSiteKey = String(process.env.ASTGAT_SELF_SITE_KEY || '').trim();
        if (envSiteKey && typeof db.findApiKeyBySiteKey === 'function') {
          const found = await db.findApiKeyBySiteKey(envSiteKey);
          if (found) return cacheProject(found);
        }
        if (typeof db.queryOne === 'function') {
          const existing = await db.queryOne(
            'SELECT id, site_key AS siteKey, status FROM api_keys WHERE developer_id IS NULL AND site_name = ? LIMIT 1',
            ['__astgat_auth__']
          );
          if (existing && existing.siteKey) return cacheProject(existing);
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
          return cacheProject(created);
        }
        return null;
      } finally {
        pendingSelfVerifyProject = null;
      }
    })();
    return pendingSelfVerifyProject;
  }

  async function requireAuthWidgetCheck(req, res, next) {
    if (!requireAuthVerification) return next();
    const token = String(req.body?.verificationToken || req.body?.token || req.body?.response || '').trim();
    if (!token) {
      return res.status(403).json({
        success: false,
        code: 'VERIFICATION_REQUIRED',
        error: 'Please complete the security verification first.'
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
    const clientIp = extractClientIp(req, '127.0.0.1');

    if (typeof db.consumeRateLimit !== 'function') return { allowed: true };

    const ipCooldown = await db.consumeRateLimit(sha256Hex(`verify_cd_ip:${clientIp}`), now, 60_000);
    if (ipCooldown && ipCooldown.request_count > 1) {
      const retryAfterSeconds = Math.max(1, Math.ceil((ipCooldown.reset_at - now) / 1000));
      return { allowed: false, retryAfterSeconds, error: `Please wait ${retryAfterSeconds}s before requesting another verification email.` };
    }
    if (developerId) {
      const acctCooldown = await db.consumeRateLimit(sha256Hex(`verify_cd_acct:${developerId}`), now, 60_000);
      if (acctCooldown && acctCooldown.request_count > 1) {
        const retryAfterSeconds = Math.max(1, Math.ceil((acctCooldown.reset_at - now) / 1000));
        return { allowed: false, retryAfterSeconds, error: `Please wait ${retryAfterSeconds}s before requesting another verification email.` };
      }
    }

    const dayMs = 24 * 60 * 60 * 1000;
    const ipDaily = await db.consumeRateLimit(sha256Hex(`verify_24h_ip:${clientIp}`), now, dayMs);
    if (ipDaily && ipDaily.request_count > 3) {
      const retryAfterSeconds = Math.max(1, Math.ceil((ipDaily.reset_at - now) / 1000));
      return { allowed: false, retryAfterSeconds, error: 'Verification email limit reached (max 3 per 24 hours). Please try again later.' };
    }
    if (developerId) {
      const acctDaily = await db.consumeRateLimit(sha256Hex(`verify_24h_acct:${developerId}`), now, dayMs);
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
    await db.consumeRateLimit(sha256Hex(`verify_cd_acct:${developerId}`), now, 60_000);
    await db.consumeRateLimit(sha256Hex(`verify_24h_acct:${developerId}`), now, 24 * 60 * 60 * 1000);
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

    const uaHash = sha256Hex(String(req.headers['user-agent'] || '').slice(0, 512));
    if (parsed.uaHash && parsed.uaHash !== uaHash) {
      return res.status(403).json({ success: false, code: 'POW_INVALID', error: 'Security challenge mismatch.' });
    }

    const diff = Math.max(1, Math.min(5, Number(parsed.difficulty || authPowDifficulty)));
    const hash = sha256Hex(`${parsed.challenge}:${powSolution}`);
    if (!hash.startsWith('0'.repeat(diff))) {
      return res.status(403).json({ success: false, code: 'POW_INVALID', error: 'Invalid security challenge solution.' });
    }

    const existingExp = usedAuthChallenges.get(parsed.jti);
    if (existingExp && existingExp > Date.now()) {
      return res.status(403).json({ success: false, code: 'POW_REPLAY', error: 'Security challenge already used.' });
    }
    if (typeof db.claimOneTimeToken === 'function') {
      const claimed = await db.claimOneTimeToken(`authpow:${parsed.jti}`, parsed.exp);
      if (!claimed) {
        return res.status(403).json({ success: false, code: 'POW_REPLAY', error: 'Security challenge already used.' });
      }
    }
    const now = Date.now();
    if (usedAuthChallenges.has(parsed.jti)) {
      usedAuthChallenges.delete(parsed.jti);
    } else if (usedAuthChallenges.size >= MAX_USED_AUTH_CHALLENGES) {
      for (const [k, exp] of usedAuthChallenges.entries()) {
        if (exp <= now) usedAuthChallenges.delete(k);
        if (usedAuthChallenges.size < MAX_USED_AUTH_CHALLENGES) break;
      }
      while (usedAuthChallenges.size >= MAX_USED_AUTH_CHALLENGES) {
        usedAuthChallenges.delete(usedAuthChallenges.keys().next().value);
      }
    }
    usedAuthChallenges.set(parsed.jti, Number(parsed.exp));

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
    const uaHash = sha256Hex(String(req.headers['user-agent'] || '').slice(0, 512));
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
    const { name, email, password, inviteToken } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');
    const cleanInviteToken = String(inviteToken || '').trim();

    if (cleanName.length < 2 || cleanName.length > 80) {
      return res.status(400).json({ success: false, error: 'Name must be between 2 and 80 characters.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, error: 'Valid email address is required.' });
    }
    if (await isEmailBlockedAsDisposable(cleanEmail, db, { inviteToken: cleanInviteToken })) {
      return res.status(400).json({
        success: false,
        code: 'DISPOSABLE_EMAIL',
        error: 'Disposable or temporary email addresses are not allowed. Please use a permanent email address.'
      });
    }
    if (cleanPassword.length < 10 || cleanPassword.length > 128) {
      return res.status(400).json({ success: false, error: 'Password must be between 10 and 128 characters.' });
    }
    const cleanSuperadmin = String(superadminEmail || '').trim().toLowerCase();
    if (cleanSuperadmin && cleanEmail === cleanSuperadmin) {
      return res.status(403).json({ success: false, error: 'This email is reserved and cannot be self-registered.' });
    }

    try {
      const developer = await db.createDeveloper({ name: cleanName, email: cleanEmail, password: cleanPassword });
      let acceptedInvite = null;
      if (cleanInviteToken && typeof db.acceptProjectInvite === 'function') {
        const validInvite = typeof db.findValidProjectInvite === 'function'
          ? await db.findValidProjectInvite(cleanInviteToken)
          : null;
        if (validInvite && String(validInvite.email || '').toLowerCase() === cleanEmail) {
          acceptedInvite = await db.acceptProjectInvite(cleanInviteToken, developer.id);
        }
      }
      const clientIp = extractClientIp(req);
      const allowlisted = typeof db.isPlatformAllowlisted === 'function'
        ? await db.isPlatformAllowlisted({ email: cleanEmail, ip: clientIp })
        : null;
      let verificationSent = false;
      if (typeof db.createEmailVerificationToken === 'function' && mailer?.sendEmailVerification) {
        const quota = (acceptedInvite || allowlisted)
          ? { allowed: true }
          : await checkAndConsumeVerificationEmailQuota(req);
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
      return res.status(201).json({ success: true, developer, verificationSent, inviteAccepted: Boolean(acceptedInvite) });
    } catch (err) {
      if (err.code === 'EMAIL_EXISTS') {
        return res.status(409).json({ success: false, error: 'An account with this email already exists.' });
      }
      return res.status(500).json({ success: false, error: 'Registration failed.' });
    }
  });

  router.post('/auth/login', requireAuthPowCheck, async (req, res) => {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (cleanEmail && typeof db.consumeRateLimit === 'function') {
      const now = Date.now();
      const acctKey = sha256Hex(`login_acct:${cleanEmail}`);
      const bucket = await db.consumeRateLimit(acctKey, now, 15 * 60_000);
      if (bucket && bucket.request_count > 10) {
        const retryAfter = Math.max(1, Math.ceil((bucket.reset_at - now) / 1000));
        res.setHeader('Retry-After', String(retryAfter));
        return res.status(429).json({ success: false, error: 'Too many login attempts for this account. Please try again later.' });
      }
    }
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
    if (password.length < 10 || password.length > 128) {
      return res.status(400).json({ success: false, error: 'Password must be between 10 and 128 characters.' });
    }

    const developer = await db.consumePasswordResetToken(token, password);
    if (!developer) {
      return res.status(400).json({ success: false, error: 'Reset link is invalid or has expired.' });
    }
    if (developer.deleteScheduledAt && Date.parse(developer.deleteScheduledAt) <= Date.now()) {
      await db.permanentlyDeleteDeveloper(developer.id).catch(() => {});
      res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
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
    if (developer.deleteScheduledAt && Date.parse(developer.deleteScheduledAt) <= Date.now()) {
      await db.permanentlyDeleteDeveloper(developer.id).catch(() => {});
      res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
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
    if (newPassword.length < 10 || newPassword.length > 128) {
      return res.status(400).json({ success: false, error: 'New password must be between 10 and 128 characters.' });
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

  return { router, requireDeveloper };
}

module.exports = { createAuthMiddlewareAndRouter };
