// Core verification pipeline:
//   1. Issue signed challenge context (nonce, optional PoW challenge, signed aa_device cookie)
//   2. Validate one-time nonce, PoW solution, UA binding, and browser/hardware signals
//   3. Check VPN/datacenter status, alt-account collisions, and project allowlist
//   4. Record audit log, issue one-time vtk_ verification token, and fire signed webhook
//
// Nonces and vtk_ tokens are HMAC-signed so any serverless instance can validate them,
// while db.claimOneTimeToken() prevents replay across cold starts.
const crypto = require('node:crypto');
const { normalizeIp, maskIpAddress } = require('../shared/ipUtils');
const {
  CANDIDATE_REBALANCE_WEIGHTS,
  resolveWeights,
  validateBrowserSignals,
  findHighestRisk,
  selectAnchorMatch,
  getSubnetPrefix,
  checkTimezoneConsistency,
  checkPowSolveTiming
} = require('./browserSignalValidation');
const publicSignals = (signals) => signals.map(s => (s.code === 'honeypot_decoy_sdk' ? { ...s, code: 'browser_integrity_anomaly', label: 'Browser integrity anomaly' } : s));
const { evaluateGeoVelocity } = require('./geoVelocity');
const { assertPublicWebhookDestination, pinnedFetch } = require('./urlSafety');
const {
  SIGNAL_KEY_MAP,
  BEHAVIOR_KEY_MAP,
  decodeTelemetryPayload,
  decryptTelemetryEnvelopeWithMeta,
  DECOY_POW_SALT
} = require('../config/telemetryKeys');
const { createChallengeService } = require('./challengeService');
const { syncSha256Hex } = require('../shared/vmEngine');

const NONCE_TTL_MS = 5 * 60 * 1000;
const TOKEN_TTL_MS = 10 * 60 * 1000;
const CARRIER_ASN_PATTERN = /\b(telkomsel|telekomunikasi|hutchison|axiata|indosat|xl|xlsmart|smartfren|three|tri|axis|by\.u|biznet|eka mas republik|myrepublic|verizon|t-mobile|at&t|vodafone|orange|telefonica|docomo|softbank|kddi|airtel|jio|comcast|charter|cox|mobile|cellular|wireless|telecom)\b/i;
const OPAQUE_BEHAVIOR_KEYS = Object.fromEntries(
  Object.entries(BEHAVIOR_KEY_MAP).map(([opaque, canonical]) => [canonical, opaque])
);

function getVmSignalDigest(params) {
  const signals = {};
  for (const [opaqueKey, canonicalKey] of Object.entries(SIGNAL_KEY_MAP)) {
    if (/^s\d+$/.test(opaqueKey) && params[canonicalKey] !== undefined) {
      signals[opaqueKey] = params[canonicalKey];
    }
  }
  const behavior = {};
  const behaviorInput = params.behavior && typeof params.behavior === 'object' && !Array.isArray(params.behavior)
    ? params.behavior
    : {};
  for (const [key, value] of Object.entries(behaviorInput)) {
    behavior[OPAQUE_BEHAVIOR_KEYS[key] || key] = value;
  }
  return syncSha256Hex(JSON.stringify({ signals, behavior }));
}

// maskIpAddress imported from ../shared/ipUtils

function cleanSignal(value, maxLength = 200, fallback = '') {
  return String(value ?? fallback).trim().slice(0, maxLength);
}

function browserFamily(userAgent = '') {
  const ua = String(userAgent);
  if (/firefox|fxios/i.test(ua)) return 'Firefox';
  if (/edg(?:e|a|ios)?\//i.test(ua)) return 'Microsoft Edge';
  if (/opr\/|opera/i.test(ua)) return 'Opera';
  if (/chrome|crios/i.test(ua)) return 'Google Chrome';
  if (/safari/i.test(ua)) return 'Safari';
  return 'Other';
}

function detectMobileHardware(gpu = '', platform = '', userAgent = '', isMobileFlag = false) {
  const mobileGpuKeywords = ['adreno', 'mali', 'apple gpu', 'apple a', 'powervr', 'sgx', 'xclipse', 'immortalis'];
  const cleanGpu = String(gpu).toLowerCase();
  const cleanPlat = String(platform).toLowerCase();
  const cleanUa = String(userAgent).toLowerCase();
  const hasMobileGpu = mobileGpuKeywords.some(k => cleanGpu.includes(k));
  const hasMobilePlatform = /android|iphone|ipad|ipod|harmonyos/i.test(cleanPlat) || /android|iphone|ipad|ipod|mobile/i.test(cleanUa);
  return hasMobileGpu || hasMobilePlatform || Boolean(isMobileFlag);
}

function deriveSubkey(masterSecret, purpose) {
  return crypto.createHmac('sha256', masterSecret).update(`asterlyth-key-v1:${purpose}`).digest();
}

function isOriginAllowed(originHeader, allowedOrigins) {
  if (!Array.isArray(allowedOrigins) || allowedOrigins.length === 0) return true;
  if (!originHeader) return false;
  let host = '';
  try {
    host = new URL(originHeader).host.toLowerCase();
  } catch {
    return false;
  }
  const hostname = host.split(':')[0];
  return allowedOrigins.some(pattern => {
    const clean = String(pattern || '').toLowerCase();
    if (clean.startsWith('*.')) {
      const suffix = clean.slice(2);
      return hostname === suffix || hostname.endsWith(`.${suffix}`);
    }
    return host === clean || hostname === clean;
  });
}

const { createAbuseDetectionService } = require('./abuseDetectionService');

function createVerificationService({
  db,
  checkVpn,
  sessionSecret = '',
  powDifficulty = 4,
  isProduction = String(process.env.NODE_ENV || '').toLowerCase() === 'production',
  abuseDetector: injectedAbuseDetector = null
}) {
  const cleanSecret = String(sessionSecret || '').trim();
  if (isProduction && cleanSecret.length < 32) {
    throw new Error('VerificationService requires a persistent sessionSecret (>= 32 chars) in production.');
  }
  if (isProduction && typeof db?.claimOneTimeToken !== 'function') {
    throw new Error('VerificationService requires atomic database-backed replay protection (db.claimOneTimeToken) in production.');
  }

  const masterSecret = cleanSecret || crypto.randomBytes(32).toString('hex');
  // Separate, domain-separated keys so a signature from one purpose can never validate in another
  const deviceCookieKey = deriveSubkey(masterSecret, 'device-cookie');
  const challengeNonceKey = deriveSubkey(masterSecret, 'challenge-nonce');
  const verificationTokenKey = deriveSubkey(masterSecret, 'verification-token');
  const privacyIdentifierKey = deriveSubkey(masterSecret, 'privacy-identifiers');
  const abuseDetector = injectedAbuseDetector || createAbuseDetectionService({ db });
  const vmChallengeService = createChallengeService();

  function scopeIdentifier(siteId, purpose, value) {
    const cleanValue = String(value || '');
    if (!cleanValue || cleanValue === 'unknown') return cleanValue;
    const digest = crypto.createHmac('sha256', privacyIdentifierKey)
      .update(`${siteId}\u0000${purpose}\u0000${cleanValue}`)
      .digest('hex');
    return `p_${digest}`;
  }

  function blindUserIdServer(siteKey, userId) {
    const cleanUserId = String(userId || '').trim();
    if (!cleanUserId) return '';
    if (/^bld_[a-f0-9]{64}$/i.test(cleanUserId)) return cleanUserId;
    return `bld_${crypto.createHash('sha256').update(`${String(siteKey || '').trim()}:${cleanUserId}`).digest('hex')}`;
  }

  function pseudonymizeUserId(siteId, userId) {
    const cleanUserId = String(userId || '').trim();
    if (!cleanUserId) return '';
    if (/^(usr|bld|anon_p)_[a-f0-9]{64}$/i.test(cleanUserId)) return cleanUserId;
    return `usr_${crypto.createHmac('sha256', privacyIdentifierKey)
      .update(`${siteId}\u0000external-user-id\u0000${cleanUserId}`)
      .digest('hex')}`;
  }

  function signDeviceId(id) {
    const sig = crypto.createHmac('sha256', deviceCookieKey).update(id).digest('base64url');
    return `${id}.${sig}`;
  }

  function unsignDeviceId(encoded) {
    if (!encoded || typeof encoded !== 'string') return null;
    let decoded = encoded;
    try {
      decoded = decodeURIComponent(encoded);
    } catch {
      return null;
    }
    const [id, signature] = decoded.split('.');
    if (!/^[A-Za-z0-9_-]{32,64}$/.test(id || '') || !signature) return null;
    const expected = crypto.createHmac('sha256', deviceCookieKey).update(id).digest('base64url');
    const left = Buffer.from(signature);
    const right = Buffer.from(expected);
    return left.length === right.length && crypto.timingSafeEqual(left, right) ? id : null;
  }

  const usedNonceIds = new Map();
  const consumedTokenIds = new Map();
  const renderTupleTracker = new Map();
  const RENDER_TUPLE_WINDOW_MS = 15 * 60 * 1000;
  const RENDER_TUPLE_MAX_ENTRIES = 5000;
  const RENDER_TUPLE_REPLAY_POINTS = 25;

  function recordRenderTupleBurst(siteId, canvasHash, renderHash, subnetKey, nowMs = Date.now()) {
    if (!canvasHash || !renderHash || !subnetKey) return [];
    const tupleKey = `${siteId}:${canvasHash}:${renderHash}`;
    let seenSubnets = renderTupleTracker.get(tupleKey);
    if (!seenSubnets) {
      if (renderTupleTracker.size >= RENDER_TUPLE_MAX_ENTRIES) {
        renderTupleTracker.delete(renderTupleTracker.keys().next().value);
      }
      seenSubnets = new Map();
      renderTupleTracker.set(tupleKey, seenSubnets);
    }
    for (const [k, ts] of seenSubnets.entries()) {
      if (nowMs - ts > RENDER_TUPLE_WINDOW_MS) seenSubnets.delete(k);
    }
    seenSubnets.set(subnetKey, nowMs);
    if (seenSubnets.size >= 3) {
      return [{
        points: RENDER_TUPLE_REPLAY_POINTS,
        code: 'render_tuple_replay_burst',
        label: 'Identical canvas and render fingerprint replayed across distinct networks'
      }];
    }
    return [];
  }

  function signDomainToken(payload, key, expectedType) {
    const body = { ...payload, typ: expectedType };
    const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', key).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
  }

  function verifyDomainToken(token, key, expectedType) {
    const [encoded, sig] = String(token || '').split('.');
    if (!encoded || !sig) return null;
    const expected = crypto.createHmac('sha256', key).update(encoded).digest('base64url');
    const left = Buffer.from(sig);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
    try {
      const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
      if (!parsed || parsed.typ !== expectedType) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  async function claimAtomicOnce(cacheKey, jti, expiresAt, memMap) {
    const nowMs = Date.now();
    const existingExp = memMap.get(jti);
    if (existingExp !== undefined) {
      if (existingExp > nowMs) return false;
      memMap.delete(jti);
    }
    if (typeof db?.claimOneTimeToken === 'function') {
      const claimed = await db.claimOneTimeToken(cacheKey, expiresAt);
      if (!claimed) return false;
    } else if (isProduction) {
      throw new Error('Atomic replay protection is unavailable.');
    }
    if (memMap.size >= 50_000) {
      for (const [k, exp] of memMap.entries()) {
        if (exp <= nowMs) memMap.delete(k);
      }
      if (memMap.size >= 50_000) {
        memMap.delete(memMap.keys().next().value);
      }
    }
    memMap.set(jti, Number(expiresAt) || (nowMs + TOKEN_TTL_MS));
    return true;
  }

  function createChallengeContext({ sessionId = null, userAgent = '', ipAddress = '', clientHintUa = '', acceptLanguage = '', existingDeviceId = null, apiKeyRecord = null, session = null, velocityBoost = 0, powDifficulty: overridePowDifficulty = null, stepUp = false, edgeFingerprint = null } = {}) {
    const jti = crypto.randomBytes(12).toString('base64url');
    const siteSettings = apiKeyRecord?.settings || {};
    const sessionPolicy = session?.policy || {};
    const powEnabled = sessionPolicy.powEnabled ?? siteSettings.powEnabled ?? true;
    const baseDifficulty = Number(overridePowDifficulty ?? sessionPolicy.powDifficulty ?? siteSettings.powDifficulty ?? powDifficulty);
    const effectiveDifficulty = Math.max(1, Math.min(6, baseDifficulty + Math.max(0, Number(velocityBoost) || 0)));
    const powChallenge = powEnabled ? crypto.randomBytes(16).toString('hex') : null;
    const serverDeviceId = existingDeviceId || crypto.randomBytes(24).toString('base64url');
    const issuedAt = Date.now();
    const subnet = getSubnetPrefix(ipAddress);
    const edgeAsn = edgeFingerprint?.edgeVerified === true && edgeFingerprint.asn
      ? cleanSignal(edgeFingerprint.asn, 64)
      : null;
    const cleanChUa = cleanSignal(clientHintUa, 256);
    const cleanAcceptLang = cleanSignal(acceptLanguage, 256);

    const nonce = signDomainToken({
      jti,
      sessionId: sessionId || null,
      apiKeyId: apiKeyRecord?.id || null,
      uaHash: crypto.createHash('sha256').update(cleanSignal(userAgent, 512)).digest('hex'),
      ipSubnetHash: subnet ? crypto.createHash('sha256').update(subnet).digest('hex') : null,
      edgeAsn,
      chUaHash: cleanChUa ? crypto.createHash('sha256').update(cleanChUa).digest('hex') : null,
      acceptLangHash: cleanAcceptLang ? crypto.createHash('sha256').update(cleanAcceptLang).digest('hex') : null,
      serverDeviceId,
      powChallenge,
      powDifficulty: effectiveDifficulty,
      stepUp: Boolean(stepUp),
      iat: issuedAt,
      exp: issuedAt + NONCE_TTL_MS
    }, challengeNonceKey, 'nonce');

    return {
      nonce,
      powChallenge,
      powDifficulty: effectiveDifficulty,
      serverDeviceId,
      signedDeviceToken: signDeviceId(serverDeviceId)
    };
  }

  async function createVmChallenge({ nonce, buildSlot, ipAddress = '', origin = '' } = {}) {
    const cleanNonce = cleanSignal(nonce, 2048);
    const nonceData = verifyDomainToken(cleanNonce, challengeNonceKey, 'nonce');
    if (!nonceData?.apiKeyId || Date.now() > Number(nonceData.exp || 0)) {
      const error = new Error('Verification challenge is invalid or expired.');
      error.statusCode = 403;
      error.code = 'INVALID_NONCE';
      throw error;
    }

    const cleanOrigin = cleanSignal(origin, 512);
    if (cleanOrigin) {
      let parsedOrigin;
      try {
        parsedOrigin = new URL(cleanOrigin);
      } catch {
        vmChallengeService.recordSecuritySignal('UNAUTHORIZED_ORIGIN_CHALLENGE', {
          siteId: nonceData.apiKeyId
        });
        const error = new Error('Origin is invalid.');
        error.statusCode = 400;
        error.code = 'INVALID_ORIGIN';
        throw error;
      }
      if (!['http:', 'https:'].includes(parsedOrigin.protocol)) {
        vmChallengeService.recordSecuritySignal('UNAUTHORIZED_ORIGIN_CHALLENGE', {
          siteId: nonceData.apiKeyId
        });
        const error = new Error('Origin is invalid.');
        error.statusCode = 400;
        error.code = 'INVALID_ORIGIN';
        throw error;
      }
      const apiKeyRecord = await db.findApiKeyById(nonceData.apiKeyId);
      if (!apiKeyRecord || !isOriginAllowed(cleanOrigin, apiKeyRecord.settings?.allowedOrigins)) {
        if (apiKeyRecord) {
          vmChallengeService.recordSecuritySignal('UNAUTHORIZED_ORIGIN_CHALLENGE', {
            siteId: nonceData.apiKeyId
          });
        }
        const error = new Error('Origin is not allowed for this verification site.');
        error.statusCode = 403;
        error.code = 'ORIGIN_NOT_ALLOWED';
        throw error;
      }
    }

    return vmChallengeService.createChallenge({
      nonce: cleanNonce,
      buildSlot,
      siteId: nonceData.apiKeyId,
      ipAddress,
      origin: cleanOrigin
    });
  }

  async function dispatchWebhook(webhookUrl, webhookSecret, eventPayload, { apiKeyId = null, redactPayload = false } = {}) {
    if (!webhookUrl || typeof webhookUrl !== 'string') return { sent: false, reason: 'no_webhook_url' };
    const started = Date.now();
    const payloadString = JSON.stringify(eventPayload);
    const recordAttempt = async ({ statusCode = 0, success = false, errorMessage = null }) => {
      if (apiKeyId && typeof db.recordWebhookDelivery === 'function') {
        await db.recordWebhookDelivery({
          apiKeyId,
          event: eventPayload.event || 'verification.completed',
          webhookUrl,
          statusCode,
          latencyMs: Date.now() - started,
          success,
          errorMessage,
          payloadJson: redactPayload ? '{}' : payloadString
        }).catch(() => {});
      }
    };
    try {
      const check = await assertPublicWebhookDestination(webhookUrl);
      if (!check.ok) {
        await recordAttempt({ statusCode: 0, success: false, errorMessage: check.error || 'blocked_destination' });
        return { sent: false, reason: 'blocked_destination', error: check.error };
      }

      const timestamp = String(Date.now());
      const signature = webhookSecret
        ? `sha256=${crypto.createHmac('sha256', webhookSecret).update(`${timestamp}.${payloadString}`).digest('hex')}`
        : '';

      const headers = {
        'Content-Type': 'application/json',
        'User-Agent': 'ASTERLYTH-Webhook-Dispatcher/1.0',
        'X-ASTERLYTH-Event': eventPayload.event || 'verification.completed',
        'X-ASTERLYTH-Timestamp': timestamp
      };
      if (signature) headers['X-ASTERLYTH-Signature'] = signature;

      const baseDelayMs = process.env.NODE_ENV === 'test' ? 25 : 500;
      const maxAttempts = 3;
      let lastRes = null;
      let lastErr = null;
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
          const res = await pinnedFetch(check.url, {
            method: 'POST',
            headers,
            body: payloadString,
            signal: AbortSignal.timeout(8000)
          }, { resolvedIp: check.resolvedIp, family: check.family });
          lastRes = res;
          lastErr = null;
          if (res.ok || (res.status < 500 && res.status !== 429)) {
            break;
          }
        } catch (err) {
          lastErr = err;
        }
        if (attempt < maxAttempts) {
          await new Promise(resolve => setTimeout(resolve, baseDelayMs * (2 ** (attempt - 1))));
        }
      }
      if (lastErr && !lastRes) {
        throw lastErr;
      }
      await recordAttempt({
        statusCode: lastRes.status,
        success: lastRes.ok,
        errorMessage: lastRes.ok ? null : `HTTP ${lastRes.status}`
      });
      return { sent: true, status: lastRes.status, ok: lastRes.ok };
    } catch (err) {
      await recordAttempt({ statusCode: 0, success: false, errorMessage: err.message });
      return { sent: false, error: err.message };
    }
  }

  function issueVerificationToken({ sessionId, apiKeyId, userId, verificationId = null, result }) {
    const jti = crypto.randomBytes(12).toString('base64url');
    const expiresAt = Date.now() + TOKEN_TTL_MS;
    const token = signDomainToken({
      jti,
      sessionId: sessionId || null,
      apiKeyId,
      userId,
      verificationId,
      result,
      exp: expiresAt
    }, verificationTokenKey, 'vtk');
    return `vtk_${token}`;
  }

  async function consumeVerificationToken(tokenId, apiKeyId, { userId = null, siteKey = null } = {}) {
    const raw = String(tokenId || '').trim();
    if (!raw.startsWith('vtk_')) {
      return { valid: false, error: 'Verification token format is invalid.' };
    }
    const stripped = raw.slice(4);
    const entry = verifyDomainToken(stripped, verificationTokenKey, 'vtk');
    if (!entry || !entry.jti) return { valid: false, error: 'Verification token not found or expired.' };
    if (entry.apiKeyId !== apiKeyId) return { valid: false, error: 'Verification token does not belong to this API key.' };
    if (Date.now() > Number(entry.exp || 0)) {
      return { valid: false, error: 'Verification token has expired.' };
    }

    const rawCleanUser = userId ? cleanSignal(userId, 128) : '';
    const cleanUserId = rawCleanUser
      ? (String(entry.userId || '').startsWith('bld_') && !/^bld_[a-f0-9]{64}$/i.test(rawCleanUser) && siteKey
          ? blindUserIdServer(siteKey, rawCleanUser)
          : pseudonymizeUserId(apiKeyId, rawCleanUser))
      : '';
    const isAnonUnbound = entry.sessionId === null && String(entry.userId || '').startsWith('anon_');
    if (cleanUserId && cleanUserId !== entry.userId && !isAnonUnbound) {
      return { valid: false, error: 'Verification token does not belong to this user.' };
    }

    const claimed = await claimAtomicOnce(`vtk:${entry.jti}`, entry.jti, entry.exp, consumedTokenIds);
    if (!claimed) {
      return { valid: false, error: 'Verification token has already been used.' };
    }

    let finalUserId = entry.userId;
    if (cleanUserId && cleanUserId !== entry.userId && isAnonUnbound) {
      finalUserId = cleanUserId;
      if (entry.verificationId && typeof db.updateVerificationUserId === 'function') {
        await db.updateVerificationUserId(apiKeyId, entry.verificationId, cleanUserId);
      }
      if (entry.result) entry.result.userId = cleanUserId;
    }

    const status = entry.result?.status || 'blocked';
    const passed = status === 'passed';
    if (entry.result) {
      entry.result.status = status;
      entry.result.passed = passed;
    }

    return {
      valid: true,
      passed,
      status,
      sessionId: entry.sessionId,
      userId: finalUserId,
      result: entry.result
    };
  }

  function unwrapTelemetryParams(rawParams) {
    let isDecoySalt = false;
    if (rawParams && typeof rawParams === 'object' && ('d' in rawParams || 's' in rawParams)) {
      if (typeof rawParams.d !== 'string' || typeof rawParams.s !== 'string') {
        return { errorResponse: { httpStatus: 403, success: false, code: 'INVALID_PAYLOAD_ENVELOPE', error: 'Verification payload envelope is malformed.' } };
      }
      const preNonce = verifyDomainToken(cleanSignal(rawParams.s, 2048), challengeNonceKey, 'nonce');
      if (!preNonce || !preNonce.jti) {
        return { errorResponse: { httpStatus: 403, success: false, code: 'INVALID_NONCE', error: 'Verification challenge is invalid or expired.' } };
      }
      const envelopeResult = decryptTelemetryEnvelopeWithMeta(rawParams.d, rawParams.s);
      if (!envelopeResult) {
        return { errorResponse: { httpStatus: 403, success: false, code: 'INVALID_PAYLOAD_ENVELOPE', error: 'Verification payload envelope could not be verified or decrypted.' } };
      }
      isDecoySalt = envelopeResult.isDecoySalt;
      const decodedEnvelope = decodeTelemetryPayload(envelopeResult.payload);
      if (decodedEnvelope.csrf_nonce && decodedEnvelope.csrf_nonce !== rawParams.s) {
        return { errorResponse: { httpStatus: 403, success: false, code: 'INVALID_PAYLOAD_ENVELOPE', error: 'Verification payload nonce mismatch.' } };
      }
      decodedEnvelope.csrf_nonce = rawParams.s;
      return { params: decodedEnvelope, isDecoySalt };
    }
    const allowUnencrypted = String(process.env.NODE_ENV || '').toLowerCase() === 'test' ||
      (Boolean(process.env.NODE_TEST_CONTEXT) && String(process.env.NODE_ENV || '').toLowerCase() !== 'production') ||
      String(process.env.ALLOW_UNENCRYPTED_TELEMETRY || '').toLowerCase() === 'true';
    if (!allowUnencrypted) {
      return { errorResponse: { httpStatus: 403, success: false, code: 'UNENCRYPTED_PAYLOAD_REJECTED', error: 'Encrypted verification envelope is required.' } };
    }
    return { params: decodeTelemetryPayload(rawParams), isDecoySalt: false };
  }

  function verifyPowAndBindings({
    params,
    nonceData,
    isDecoySalt,
    userAgent,
    ipAddress,
    verifiedEdge,
    clientHintUa,
    acceptLanguage,
    cookieDeviceId
  }) {
    if (nonceData.powChallenge) {
      const powSolution = cleanSignal(params.pow_solution, 32);
      if (!powSolution || !/^\d{1,20}$/.test(powSolution)) {
        return { errorResponse: { httpStatus: 403, success: false, code: 'POW_REQUIRED', error: 'Proof-of-Work challenge solution is required.' } };
      }
      const diff = Math.max(1, Math.min(6, Number(nonceData.powDifficulty || 4)));
      const powSalt = isDecoySalt && params.signal_version === '2d' ? DECOY_POW_SALT : '';
      const powHash = crypto.createHash('sha256').update(`${nonceData.powChallenge}:${powSalt}${powSolution}`).digest('hex');
      if (!powHash.startsWith('0'.repeat(diff))) {
        void abuseDetector.recordInvalidPowAttempt({
          developerId: nonceData?.developerId || nonceData?.apiKeyId || null,
          siteId: nonceData?.apiKeyId || null
        });
        return { errorResponse: { httpStatus: 403, success: false, code: 'POW_INVALID', error: 'Proof-of-Work challenge solution is invalid.' } };
      }
    }

    const submittedUaHash = crypto.createHash('sha256').update(cleanSignal(userAgent, 512)).digest('hex');
    if (submittedUaHash !== nonceData.uaHash) {
      return { errorResponse: { httpStatus: 403, success: false, code: 'UA_MISMATCH', error: 'Browser changed during verification.' } };
    }
    if (nonceData.ipSubnetHash) {
      const submittedSubnet = getSubnetPrefix(ipAddress);
      const submittedSubnetHash = submittedSubnet ? crypto.createHash('sha256').update(submittedSubnet).digest('hex') : null;
      if (submittedSubnetHash !== nonceData.ipSubnetHash) {
        return { errorResponse: { httpStatus: 403, success: false, code: 'IP_SUBNET_MISMATCH', error: 'Client network changed during verification.' } };
      }
    }
    if (nonceData.edgeAsn) {
      const submittedAsn = verifiedEdge?.asn ? cleanSignal(verifiedEdge.asn, 64) : null;
      if (submittedAsn !== nonceData.edgeAsn) {
        return { errorResponse: { httpStatus: 403, success: false, code: 'ASN_MISMATCH', error: 'Client network ASN changed during verification.' } };
      }
    }
    if (nonceData.chUaHash) {
      const cleanChUa = cleanSignal(clientHintUa, 256);
      const submittedChUaHash = cleanChUa ? crypto.createHash('sha256').update(cleanChUa).digest('hex') : null;
      if (submittedChUaHash !== nonceData.chUaHash) {
        return { errorResponse: { httpStatus: 403, success: false, code: 'CH_UA_MISMATCH', error: 'Browser client hints changed during verification.' } };
      }
    }
    if (nonceData.acceptLangHash) {
      const cleanAcceptLang = cleanSignal(acceptLanguage, 256);
      const submittedAcceptLangHash = cleanAcceptLang ? crypto.createHash('sha256').update(cleanAcceptLang).digest('hex') : null;
      if (submittedAcceptLangHash !== nonceData.acceptLangHash) {
        return { errorResponse: { httpStatus: 403, success: false, code: 'ACCEPT_LANG_MISMATCH', error: 'Browser language headers changed during verification.' } };
      }
    }

    const tokenDeviceId = params.device_token ? unsignDeviceId(params.device_token) : null;
    if (cookieDeviceId && cookieDeviceId !== nonceData.serverDeviceId) {
      return { errorResponse: { httpStatus: 403, success: false, code: 'DEVICE_ID_MISMATCH', error: 'Device identity changed during verification.' } };
    }
    if (tokenDeviceId && tokenDeviceId !== nonceData.serverDeviceId) {
      return { errorResponse: { httpStatus: 403, success: false, code: 'DEVICE_ID_MISMATCH', error: 'Device token does not match challenge.' } };
    }
    return { effectiveDeviceId: cookieDeviceId || tokenDeviceId || nonceData.serverDeviceId };
  }

  function emitShadowRebalanceLog({
    siteId, params, nonce, userAgent, clientHintPlatform, clientHintUa, clientHintMobile,
    acceptLanguage, customWeights, verifiedEdge, hasSecFetchHeaders, secFetchDest, isDecoySalt,
    vpnResult, collisionScore, tzRiskScore, tzSignals, velocityRiskScore, velocitySignals,
    powTimingRiskScore, powTimingSignals, geoVelocityRiskScore, geoVelocitySignals,
    whitelistMatch, policy, siteSettings, nonceData, isMobile, isVpn,
    hasDeclaredAiAgent, aiAgentPolicy, finalRiskScore, status
  }) {
    if (String(process.env.SHADOW_REBALANCE_SCORING || '').toLowerCase() !== 'true') return;
    const candidateWeights = customWeights
      ? { ...CANDIDATE_REBALANCE_WEIGHTS, ...customWeights }
      : CANDIDATE_REBALANCE_WEIGHTS;
    const cw = resolveWeights(candidateWeights);
    const candidateSignalValidation = validateBrowserSignals(params, {
      nonce, userAgent, clientHintPlatform, clientHintUa, clientHintMobile,
      acceptLanguage, weights: candidateWeights, edgeFingerprint: verifiedEdge,
      hasSecFetchHeaders, secFetchDest, isDecoySalt
    });
    const candidateSoftProxyScore = vpnResult?.isSoftProxy ? cw.softProxy : 0;
    const candidateTotalScore = Math.min(
      100,
      collisionScore + candidateSignalValidation.riskScore + tzRiskScore +
        velocityRiskScore + powTimingRiskScore + candidateSoftProxyScore + geoVelocityRiskScore
    );

    let candidateScore = candidateTotalScore;
    let candidateDecision = 'passed';
    if (whitelistMatch) {
      candidateScore = 0;
      candidateDecision = 'passed';
    } else if ((policy.requireDesktop && isMobile) || (policy.blockVpn && isVpn)) {
      candidateScore = Math.min(100, Math.max(candidateTotalScore, policy.blockThreshold, 100));
      candidateDecision = 'blocked';
    } else if (candidateTotalScore >= policy.blockThreshold) {
      candidateDecision = 'blocked';
    } else if (candidateTotalScore >= policy.reviewThreshold) {
      const reviewPolicy = ['review', 'step_up', 'block'].includes(siteSettings.reviewPolicy)
        ? siteSettings.reviewPolicy
        : 'review';
      if (reviewPolicy === 'block') candidateDecision = 'blocked';
      else if (reviewPolicy === 'step_up' && params.step_up_completed && nonceData.stepUp === true) candidateDecision = 'passed';
      else candidateDecision = 'review';
    }

    if (hasDeclaredAiAgent && !whitelistMatch) {
      if (aiAgentPolicy === 'block') candidateDecision = 'blocked';
      else if (aiAgentPolicy === 'review' && candidateDecision === 'passed') candidateDecision = 'review';
    }

    if (candidateDecision !== status || Math.abs(candidateScore - finalRiskScore) >= 10) {
      const codes = [...new Set([
        ...candidateSignalValidation.riskSignals.filter(s => s.points > 0).map(s => s.code),
        ...tzSignals.map(s => s.code),
        ...velocitySignals.map(s => s.code),
        ...powTimingSignals.map(s => s.code),
        ...(candidateSoftProxyScore > 0 ? ['soft_proxy'] : []),
        ...geoVelocitySignals.map(s => s.code)
      ].filter(Boolean))];
      console.warn('[ASTERLYTH SHADOW_SCORE]', JSON.stringify({
        siteId,
        liveScore: finalRiskScore,
        candidateScore,
        liveStatus: status,
        candidateStatus: candidateDecision,
        edgeVerified: Boolean(verifiedEdge),
        codes
      }));
    }
  }

  async function processVerification({
    params = {},
    userAgent = '',
    clientHintPlatform = '',
    clientHintUa = '',
    clientHintMobile = '',
    acceptLanguage = '',
    ipAddress = '127.0.0.1',
    cookieDeviceId = null,
    origin = '',
    edgeFingerprint = null,
    hasSecFetchHeaders = null,
    secFetchDest = undefined
  }) {
    const unwrapped = unwrapTelemetryParams(params);
    if (unwrapped.errorResponse) return unwrapped.errorResponse;
    params = unwrapped.params;
    const isDecoySalt = unwrapped.isDecoySalt;
    const verifiedEdge = edgeFingerprint && edgeFingerprint.edgeVerified === true ? edgeFingerprint : null;
    ipAddress = normalizeIp(ipAddress || '127.0.0.1') || '127.0.0.1';
    const nonce = cleanSignal(params.csrf_nonce, 2048);
    const nonceData = verifyDomainToken(nonce, challengeNonceKey, 'nonce');
    if (!nonceData || !nonceData.jti) {
      return { httpStatus: 403, success: false, code: 'INVALID_NONCE', error: 'Verification challenge is invalid or expired.' };
    }
    if (Date.now() > Number(nonceData.exp || 0)) {
      return { httpStatus: 403, success: false, code: 'EXPIRED_NONCE', error: 'Verification challenge has expired.' };
    }

    if (!nonceData.sessionId && !nonceData.apiKeyId) {
      return { httpStatus: 403, success: false, code: 'INVALID_NONCE', error: 'Verification challenge is not bound to a session or site.' };
    }

    const vmChallengeId = cleanSignal(params.vm_challenge_id, 64);
    const vmProof = cleanSignal(params.vm_proof, 128);
    if (vmChallengeId || vmProof || isProduction) {
      if (!vmChallengeId || !vmProof) {
        vmChallengeService.recordSecuritySignal('VM_PROOF_INVALID', {
          siteId: nonceData.apiKeyId
        });
        return {
          httpStatus: 403,
          success: false,
          status: 'blocked',
          tampered: true,
          code: 'VM_PROOF_INVALID',
          result: { status: 'blocked', passed: false, flags: { isTampered: true } },
          error: 'VM challenge proof is incomplete.'
        };
      }
      const vmProofValid = await vmChallengeService.verify({
        challengeId: vmChallengeId,
        proof: vmProof,
        nonce,
        siteId: nonceData.apiKeyId,
        ipAddress,
        origin,
        signals: [
          getVmSignalDigest(params),
          cleanSignal(params.render_hash, 64),
          cleanSignal(params.device_token, 2048),
          nonce
        ]
      });
      if (!vmProofValid) {
        vmChallengeService.recordSecuritySignal('VM_PROOF_INVALID', {
          siteId: nonceData.apiKeyId
        });
        return {
          httpStatus: 403,
          success: false,
          status: 'blocked',
          tampered: true,
          code: 'VM_PROOF_INVALID',
          result: { status: 'blocked', passed: false, flags: { isTampered: true } },
          error: 'VM challenge proof is invalid, expired, or already used.'
        };
      }
    }

    // 1. Validate PoW before claiming the nonce? No â€” claim atomically first to prevent concurrent replay races!
    const claimedNonce = await claimAtomicOnce(`nonce:${nonceData.jti}`, nonceData.jti, nonceData.exp, usedNonceIds);
    if (!claimedNonce) {
      return { httpStatus: 403, success: false, code: 'INVALID_NONCE', error: 'Verification challenge is invalid or already used.' };
    }

    // 2–4. Proof-of-Work, Context bindings, and Signed device cookie binding
    const bindingCheck = verifyPowAndBindings({
      params,
      nonceData,
      isDecoySalt,
      userAgent,
      ipAddress,
      verifiedEdge,
      clientHintUa,
      acceptLanguage,
      cookieDeviceId
    });
    if (bindingCheck.errorResponse) return bindingCheck.errorResponse;
    const effectiveDeviceId = bindingCheck.effectiveDeviceId;

    // 5. Load session & site policy early so custom scoring weights apply to browser signal validation
    let session = null;
    let apiKeyRecord = null;
    if (nonceData.sessionId) {
      session = await db.getSession(nonceData.sessionId);
      if (!session || session.expired) {
        return { httpStatus: 404, success: false, code: 'SESSION_EXPIRED', error: 'Verification session not found or expired.' };
      }
      if (session.status !== 'pending') {
        return { httpStatus: 409, success: false, code: 'SESSION_ALREADY_COMPLETED', error: 'Verification session has already been completed.' };
      }
      apiKeyRecord = await db.findApiKeyById(session.apiKeyId);
    } else if (nonceData.apiKeyId) {
      apiKeyRecord = await db.findApiKeyById(nonceData.apiKeyId);
    }

    if (apiKeyRecord && !isOriginAllowed(origin, apiKeyRecord.settings?.allowedOrigins)) {
      vmChallengeService.recordSecuritySignal('UNAUTHORIZED_ORIGIN_CHALLENGE', {
        siteId: apiKeyRecord.id
      });
      return { httpStatus: 403, success: false, code: 'ORIGIN_NOT_ALLOWED', error: 'Origin is not in this project allowlist.' };
    }

    const siteSettings = apiKeyRecord?.settings || {};
    const sessionPolicy = session?.policy || {};
    const policyMode = (sessionPolicy.policyMode || apiKeyRecord?.policyMode || siteSettings.policyMode) === 'observe'
      ? 'observe'
      : 'enforce';
    const customWeights = sessionPolicy.weights || siteSettings.weights || null;
    const reviewThreshold = Number(sessionPolicy.reviewThreshold ?? siteSettings.reviewThreshold ?? 40);
    const blockThreshold = Number(sessionPolicy.blockThreshold ?? siteSettings.blockThreshold ?? 70);
    const defaultHwCap = Math.max(0, Math.min(45, blockThreshold - 5));
    const rawHwCap = sessionPolicy.hardwareOnlyCap ?? siteSettings.hardwareOnlyCap;
    const policy = {
      blockVpn: sessionPolicy.blockVpn ?? siteSettings.blockVpn ?? true,
      requireDesktop: sessionPolicy.requireDesktop ?? siteSettings.requireDesktop ?? false,
      capHardwareOnly: sessionPolicy.capHardwareOnly ?? siteSettings.capHardwareOnly ?? true,
      hardwareOnlyCap: rawHwCap !== undefined ? Math.max(0, Math.min(blockThreshold - 5, Number(rawHwCap))) : defaultHwCap,
      reviewThreshold,
      blockThreshold
    };

    // 6. Validate Browser Signals & Integrity
    const signalValidation = validateBrowserSignals(params, {
      nonce,
      userAgent,
      clientHintPlatform,
      clientHintUa,
      clientHintMobile,
      acceptLanguage,
      weights: customWeights,
      edgeFingerprint: verifiedEdge,
      hasSecFetchHeaders,
      secFetchDest,
      isDecoySalt
    });
    const hasDecoyTaint = signalValidation.riskSignals.some(s => s.code === 'honeypot_decoy_sdk');
    if (hasDecoyTaint) {
      vmChallengeService.recordSecuritySignal('honeypot_decoy_sdk', {
        siteId: apiKeyRecord?.id || nonceData.apiKeyId
      });
      const telemetryIp = (siteSettings.zeroRetention || siteSettings.anonymizeIp)
        ? null
        : maskIpAddress(ipAddress);
      console.warn('[ASTERLYTH TELEMETRY]', JSON.stringify({ event: 'taint', code: 'honeypot_decoy_sdk', sessionId: session?.sessionId || null, ip: telemetryIp, asn: verifiedEdge?.asn ?? null }));
    }

    if (!signalValidation.valid) {
      return {
        httpStatus: 403,
        success: false,
        code: 'SIGNAL_VALIDATION_FAILED',
        error: 'Browser integrity or device signals could not be verified.',
        reasons: signalValidation.reasons
      };
    }

    const gpu = cleanSignal(params.gpu, 200);
    const rawGpuHash = cleanSignal(params.gpu_hash, 100);
    const rawCpuHash = cleanSignal(params.cpu_hash, 100);
    const screenRes = cleanSignal(params.screen, 32);
    const cpu = Math.max(0, Math.min(Number(params.cpu) || 0, 1024));
    const plat = cleanSignal(params.plat, 100);
    const audio = cleanSignal(params.audio, 100);
    const gl = cleanSignal(params.gl, 200);
    const rawEnvironmentHash = cleanSignal(params.env_hash, 64);
    const rawHardwareHash = cleanSignal(params.hardware_hash, 64);
    const rawRenderHash = cleanSignal(params.render_hash, 64);
    const rawMediaCapabilitiesHash = cleanSignal(params.media_hash, 64);
    const webrtcIp = cleanSignal(params.webrtc_ip, 45);
    const rawDeviceFingerprint = cleanSignal(params.fp, 100, 'unknown');
    const isMobile = detectMobileHardware(gpu, plat, userAgent, params.is_mobile === '1');

    const browserSignals = {
      browserFamily: browserFamily(userAgent),
      version: cleanSignal(params.signal_version, 8),
      integrityState: cleanSignal(params.integrity_state, 300),
      webglRenderer: cleanSignal(params.webgl_renderer, 240),
      webglExtensions: Math.max(0, Math.min(Number(params.webgl_extensions) || 0, 512)),
      canvasHash: cleanSignal(params.canvas_hash, 64),
      wasmState: cleanSignal(params.wasm_state, 32),
      fontProfile: cleanSignal(params.font_profile, 120),
      timingJitter: Math.max(0, Math.min(Number(params.timing_jitter) || 0, 10000)),
      ...(verifiedEdge
        ? {
            edge: {
              verified: true,
              ja4: cleanSignal(verifiedEdge.ja4, 200) || null,
              tlsVersion: cleanSignal(verifiedEdge.tlsVersion, 32) || null,
              httpProto: cleanSignal(verifiedEdge.httpProto, 32) || null,
              asOrg: cleanSignal(verifiedEdge.asOrg, 200) || null,
              tcpRtt: Number.isFinite(verifiedEdge.tcpRtt) ? verifiedEdge.tcpRtt : null,
              ja4h: cleanSignal(verifiedEdge.ja4h, 256) || null
            }
          }
        : {})
    };

    // 7. Alt / Multi-account Risk Scoring (scoped to the website/apiKeyId)
    const siteId = apiKeyRecord?.id || 'demo';
    const rawParamUserId = !session?.userId && params.userId ? cleanSignal(params.userId, 128) : '';
    const userId = session?.userId
      ? pseudonymizeUserId(siteId, session.userId)
      : rawParamUserId
        ? pseudonymizeUserId(siteId, rawParamUserId)
        : `anon_${scopeIdentifier(siteId, 'server-device', effectiveDeviceId)}`;
    const isBlinded = Boolean(
      params.blinded === true ||
      params.blinded === 'true' ||
      /^bld_[a-f0-9]{64}$/i.test(userId)
    );
    const deviceFingerprint = scopeIdentifier(siteId, 'device-fingerprint', rawDeviceFingerprint);
    const serverDeviceId = scopeIdentifier(siteId, 'server-device', effectiveDeviceId);
    const gpuHash = scopeIdentifier(siteId, 'gpu-hash', rawGpuHash);
    const cpuHash = scopeIdentifier(siteId, 'cpu-hash', rawCpuHash);
    const environmentHash = scopeIdentifier(siteId, 'environment-hash', rawEnvironmentHash);
    const hardwareHash = rawHardwareHash ? scopeIdentifier(siteId, 'hardware-hash', rawHardwareHash) : '';
    const renderHash = rawRenderHash ? scopeIdentifier(siteId, 'render-hash', rawRenderHash) : '';
    const mediaCapabilitiesHash = scopeIdentifier(siteId, 'media-capabilities-hash', rawMediaCapabilitiesHash);
    const webglCaps = scopeIdentifier(siteId, 'webgl-caps', gl);

    // 8. VPN / Proxy / Tor / Datacenter check (overlap independent DB pre-checks)
    const allowExternalIpLookup = siteSettings.allowExternalIpLookup !== undefined
      ? Boolean(siteSettings.allowExternalIpLookup)
      : Boolean(process.env.ASTERAX_IP_API_URL);
    const vpnPromise = typeof checkVpn.inspect === 'function'
      ? checkVpn.inspect(ipAddress, { webrtcIp, proxycheckMode: allowExternalIpLookup ? 'network' : 'cache-only', offlineOnly: !allowExternalIpLookup })
      : checkVpn(ipAddress, { webrtcIp, proxycheckMode: allowExternalIpLookup ? 'network' : 'cache-only', offlineOnly: !allowExternalIpLookup });
    const whitelistPromise = db.findMatchingWhitelist(siteId, {
      ipAddress,
      deviceFingerprint,
      legacyDeviceFingerprint: rawDeviceFingerprint,
      userId
    });

    const [vpnResult, whitelistMatch] = await Promise.all([
      vpnPromise,
      whitelistPromise
    ]);
    const isVpn = Boolean(typeof vpnResult === 'object' ? (vpnResult?.blocked ?? vpnResult?.isVpn ?? vpnResult?.vpn) : vpnResult);
    const effectiveAsn = vpnResult?.asn || verifiedEdge?.asn || null;
    const effectiveCountryCode = vpnResult?.countryCode || verifiedEdge?.countryCode || null;
    const subnetPrefix = getSubnetPrefix(ipAddress);
    const networkHash = subnetPrefix ? scopeIdentifier(siteId, 'network-hash', `${subnetPrefix}|${effectiveAsn || ''}`) : '';

    const legacyIdentifiers = {
      deviceFingerprint: rawDeviceFingerprint,
      serverDeviceId: effectiveDeviceId,
      gpuHash: rawGpuHash,
      cpuHash: rawCpuHash,
      environmentHash: rawEnvironmentHash,
      mediaCapabilitiesHash: rawMediaCapabilitiesHash,
      webglCaps: gl
    };

    const [candidates, velocityData, prevVerification] = await Promise.all([
      !siteSettings.zeroRetention
        ? db.findCandidateRecords(siteId, userId, {
            deviceFingerprint,
            hardwareHash,
            renderHash,
            networkHash,
            serverDeviceId,
            ipAddress,
            gpuHash,
            cpuHash,
            environmentHash,
            mediaCapabilitiesHash,
            webglCaps,
            legacyIdentifiers
          })
        : Promise.resolve([]),
      !siteSettings.zeroRetention && typeof db.getSubnetAsnVelocity === 'function' && (subnetPrefix || effectiveAsn)
        ? db.getSubnetAsnVelocity(siteId, {
            ipSubnet: subnetPrefix || null,
            asn: effectiveAsn,
            windowMinutes: 15
          })
        : Promise.resolve(null),
      !siteSettings.zeroRetention && userId && !String(userId).startsWith('anon_') && effectiveCountryCode && typeof db.getLatestPassedVerificationByUser === 'function'
        ? db.getLatestPassedVerificationByUser(siteId, userId)
        : Promise.resolve(null)
    ]);

    const eligibleCollisionCandidates = candidates.filter(c => !['review', 'step_up'].includes(c.status));
    const highestMatch = findHighestRisk({
      serverDeviceId: effectiveDeviceId,
      deviceFingerprint,
      hardwareHash,
      renderHash,
      networkHash,
      gpuHash,
      cpuHash,
      webglCaps,
      cpu,
      environmentHash,
      mediaCapabilitiesHash,
      ipAddress,
      isVpn,
      legacyIdentifiers
    }, eligibleCollisionCandidates, customWeights, {
      capHardwareOnly: policy.capHardwareOnly,
      hardwareOnlyCap: policy.hardwareOnlyCap
    });

    const rawCollisionScore = highestMatch ? highestMatch.score : 0;
    const explicitAction = cleanSignal(sessionPolicy.action || siteSettings.action || '', 20).toLowerCase();
    const detectedAction = cleanSignal(params.detected_action, 20).toLowerCase();

    const fifteenMinAgo = Date.now() - 15 * 60 * 1000;
    const recentDistinctUsers = new Set(
      candidates
        .filter(c => c.user_id && c.user_id !== userId && Date.parse(c.verified_at || c.created_at || '') >= fifteenMinAgo)
        .map(c => c.user_id)
    );
    const matchedPreviouslyBlocked = Boolean(highestMatch?.record?.status === 'blocked');
    const isCredentialStuffing = recentDistinctUsers.size >= 4;
    const loginBypassApplied = explicitAction === 'login' && Boolean(highestMatch) && !matchedPreviouslyBlocked && !isCredentialStuffing;
    const unconfiguredLoginForm = detectedAction === 'login' && explicitAction !== 'login';
    const collisionScore = loginBypassApplied ? 0 : rawCollisionScore;
    const tzSignals = checkTimezoneConsistency(params, typeof vpnResult === 'object' ? vpnResult : null, customWeights)
      .filter(s => s.code === 'timezone_ip_mismatch');
    const tzRiskScore = tzSignals.reduce((sum, s) => sum + s.points, 0);

    const velocitySignals = [];
    if (velocityData) {
      const { subnetUsers, asnUsers } = velocityData;
      if (subnetUsers >= 5 || asnUsers >= 5) {
        const isCarrierAsn = Boolean(vpnResult?.isCgnat) || CARRIER_ASN_PATTERN.test(`${vpnResult?.provider || ''} ${vpnResult?.organisation || ''}`);
        const hasSecondarySignal = Boolean(highestMatch) && collisionScore >= 30;
        if (isCarrierAsn) {
          if (subnetUsers >= 10 || asnUsers >= 25) {
            velocitySignals.push({
              points: 10,
              code: 'subnet_velocity_carrier',
              label: 'High subnet/ASN velocity on carrier/CGNAT network (review only)'
            });
          }
        } else if (hasSecondarySignal) {
          velocitySignals.push({
            points: 20,
            code: 'subnet_asn_velocity',
            label: 'High distinct-user burst on subnet/ASN with secondary device signal'
          });
        } else {
          velocitySignals.push({
            points: 10,
            code: 'subnet_asn_velocity',
            label: 'Elevated distinct-user burst on subnet/ASN'
          });
        }
      }
    }
    const velocityRiskScore = velocitySignals.reduce((sum, s) => sum + s.points, 0);

    const powTimingSignals = nonceData.powChallenge
      ? checkPowSolveTiming({
          powDifficulty: nonceData.powDifficulty || 4,
          powSolution: params.pow_solution,
          solveMs: Date.now() - Number(nonceData.iat || Date.now()),
          cpuCores: params.cpu,
          weights: customWeights
        })
      : [];
    const powTimingRiskScore = powTimingSignals.reduce((sum, s) => sum + s.points, 0);

    const liveWeights = resolveWeights(customWeights);
    const softProxySignals = vpnResult?.isSoftProxy
      ? [{ points: liveWeights.softProxy, code: 'soft_proxy', label: 'Low-risk proxy / WARP detected' }]
      : [];
    const softProxyRiskScore = softProxySignals.reduce((sum, s) => sum + s.points, 0);

    let geoVelocitySignals = [];
    if (prevVerification && effectiveCountryCode) {
      const geoCheck = evaluateGeoVelocity({
        userId,
        countryCode: effectiveCountryCode,
        prevVerification
      });
      if (geoCheck.flagged) {
        geoVelocitySignals = [{ points: geoCheck.points, code: geoCheck.code, label: geoCheck.label }];
      }
    }
    const geoVelocityRiskScore = geoVelocitySignals.reduce((sum, s) => sum + s.points, 0);
    const renderTupleSignals = recordRenderTupleBurst(
      siteId,
      cleanSignal(params.canvas_hash, 64),
      rawRenderHash,
      subnetPrefix || ipAddress
    );
    const renderTupleRiskScore = renderTupleSignals.reduce((sum, s) => sum + s.points, 0);

    const totalRiskScore = Math.min(100, collisionScore + signalValidation.riskScore + tzRiskScore + velocityRiskScore + powTimingRiskScore + softProxyRiskScore + geoVelocityRiskScore + renderTupleRiskScore);
    const combinedSignals = [
      ...signalValidation.riskSignals.map(s => ({ points: s.points, label: s.label, code: s.code })),
      ...tzSignals,
      ...velocitySignals,
      ...powTimingSignals,
      ...softProxySignals,
      ...geoVelocitySignals,
      ...renderTupleSignals,
      ...(loginBypassApplied
        ? [{ points: 0, label: 'Login form detected; single-device alt-ring penalty bypassed', code: 'login_form_bypass' }]
        : (highestMatch ? highestMatch.signals.map(s => ({ points: s.points, label: s.label, code: 'device_collision' })) : [])),
      ...(unconfiguredLoginForm
        ? [{ points: 0, label: 'Auto-detected login form without explicit action="login"; alt-ring checks remain active', code: 'unconfigured_login_form' }]
        : [])
    ];

    // 9. Determine final verification status (check developer whitelist first)
    let status = 'passed';
    let outcomeReason = 'Verification passed all integrity and network checks.';
    let isAlt = false;
    let finalRiskScore = totalRiskScore;

    if (whitelistMatch) {
      status = 'passed';
      finalRiskScore = 0;
      outcomeReason = `Passed via developer whitelist (${whitelistMatch.type}: ${whitelistMatch.note || whitelistMatch.value}).`;
      combinedSignals.unshift({ points: 0, label: `Whitelisted (${whitelistMatch.type})`, code: 'whitelisted' });
    } else if (policy.requireDesktop && isMobile) {
      status = 'blocked';
      finalRiskScore = Math.min(100, Math.max(totalRiskScore, policy.blockThreshold, 100));
      combinedSignals.unshift({
        points: Math.max(0, finalRiskScore - totalRiskScore),
        label: 'Mobile or tablet device blocked by desktop-only policy',
        code: 'mobile_blocked'
      });
      outcomeReason = 'Mobile or tablet device detected; desktop browser required.';
    } else if (policy.blockVpn && isVpn) {
      status = 'blocked';
      finalRiskScore = Math.min(100, Math.max(totalRiskScore, policy.blockThreshold, 100));
      combinedSignals.unshift({
        points: Math.max(0, finalRiskScore - totalRiskScore),
        label: 'VPN, proxy, or datacenter network detected',
        code: 'vpn_blocked'
      });
      outcomeReason = 'VPN, proxy, or datacenter network detected.';
    } else if (totalRiskScore >= policy.blockThreshold) {
      status = 'blocked';
      isAlt = Boolean(highestMatch?.strong && collisionScore >= 40);
      outcomeReason = isAlt
        ? `High-risk multi-account / device collision detected (score: ${totalRiskScore}).`
        : `High browser integrity risk score detected (${totalRiskScore}).`;
    } else if (totalRiskScore >= policy.reviewThreshold) {
      const reviewPolicy = ['review', 'step_up', 'block'].includes(siteSettings.reviewPolicy)
        ? siteSettings.reviewPolicy
        : 'review';
      if (reviewPolicy === 'block') {
        status = 'blocked';
        outcomeReason = 'Elevated risk score blocked by project review policy.';
      } else if (reviewPolicy === 'step_up') {
        if (params.step_up_completed && nonceData.stepUp === true) {
          status = 'passed';
          outcomeReason = 'Passed step-up verification challenge.';
        } else if (policyMode === 'observe') {
          status = 'step_up';
          isAlt = Boolean(highestMatch?.strong && collisionScore >= 30);
          outcomeReason = `Elevated risk score (${totalRiskScore}) would trigger step-up challenge.`;
        } else {
          const stepUpChallenge = createChallengeContext({
            sessionId: nonceData.sessionId || session?.id || null,
            existingDeviceId: effectiveDeviceId,
            apiKeyRecord: {
              ...apiKeyRecord,
              settings: { ...(apiKeyRecord?.settings || {}), powEnabled: true }
            },
            session,
            userAgent,
            ipAddress,
            clientHintUa,
            acceptLanguage,
            edgeFingerprint: verifiedEdge,
            powDifficulty: Math.max(4, Number(powDifficulty || 4)),
            stepUp: true
          });
          return {
            httpStatus: 200,
            success: true,
            status: 'step_up',
            stepUpChallenge
          };
        }
      } else {
        status = 'review';
        isAlt = Boolean(highestMatch?.strong && collisionScore >= 30);
        outcomeReason = `Elevated risk score (${totalRiskScore}) flagged for review.`;
      }
    }

    const hasDeclaredAiAgent = combinedSignals.some(s => s.code === 'declared_ai_agent');
    const aiAgentPolicy = ['allow', 'review', 'block'].includes(siteSettings.aiAgentPolicy)
      ? siteSettings.aiAgentPolicy
      : 'review';
    if (hasDeclaredAiAgent && !whitelistMatch) {
      if (aiAgentPolicy === 'block') {
        status = 'blocked';
        outcomeReason = 'Declared AI browser agent blocked by project policy.';
      } else if (aiAgentPolicy === 'review' && status === 'passed') {
        status = 'review';
        outcomeReason = 'Declared AI browser agent flagged for review.';
      }
    }

    let shadow = false;
    let wouldDecide = null;
    if (policyMode === 'observe' && status !== 'passed') {
      shadow = true;
      wouldDecide = status === 'blocked' ? 'block' : 'challenge';
      status = 'passed';
    }

    emitShadowRebalanceLog({
      siteId, params, nonce, userAgent, clientHintPlatform, clientHintUa, clientHintMobile,
      acceptLanguage, customWeights, verifiedEdge, hasSecFetchHeaders, secFetchDest, isDecoySalt,
      vpnResult, collisionScore, tzRiskScore, tzSignals, velocityRiskScore, velocitySignals,
      powTimingRiskScore, powTimingSignals, geoVelocityRiskScore, geoVelocitySignals,
      whitelistMatch, policy, siteSettings, nonceData, isMobile, isVpn,
      hasDeclaredAiAgent, aiAgentPolicy, finalRiskScore, status
    });

    const storedIp = siteSettings.anonymizeIp
      ? (subnetPrefix || scopeIdentifier(siteId, 'ip', ipAddress))
      : (siteSettings.maskIpInLogs ? maskIpAddress(ipAddress) : ipAddress);

    const anchorMatch = selectAnchorMatch({
      serverDeviceId: effectiveDeviceId, deviceFingerprint, hardwareHash, renderHash, networkHash, gpuHash, cpuHash,
      webglCaps, cpu, environmentHash, mediaCapabilitiesHash, ipAddress, legacyIdentifiers, isVpn
    }, candidates, highestMatch, customWeights, {
      capHardwareOnly: policy.capHardwareOnly,
      hardwareOnlyCap: policy.hardwareOnlyCap
    });
    const directMatchUserId = isAlt ? (anchorMatch?.record?.user_id || null) : null;
    const matchedUserRoot = directMatchUserId && typeof db.resolveMatchedUserRoot === 'function'
      ? await db.resolveMatchedUserRoot(siteId, directMatchUserId)
      : directMatchUserId;
    const matchedUserId = matchedUserRoot ? pseudonymizeUserId(siteId, matchedUserRoot) : null;

    // 10. Persist verification audit record
    const recorded = siteSettings.zeroRetention
      ? { id: null, verifiedAt: new Date().toISOString() }
      : await db.recordVerification({
      siteId,
      userId,
      ipAddress: storedIp,
      ipSubnet: subnetPrefix || null,
      asn: effectiveAsn,
      countryCode: effectiveCountryCode,
      deviceFingerprint,
      hardwareHash: hardwareHash || null,
      renderHash: renderHash || null,
      networkHash: networkHash || null,
      gpuModel: siteSettings.storeDetailedSignals ? gpu : null,
      gpuHash,
      cpuHash,
      screenRes: siteSettings.storeDetailedSignals ? screenRes : null,
      cpuCores: cpu,
      platform: siteSettings.storeDetailedSignals ? plat : null,
      audioHash: siteSettings.storeDetailedSignals ? audio : null,
      webglCaps,
      environmentHash,
      mediaCapabilitiesHash,
      serverDeviceId,
      browserSignals: siteSettings.storeDetailedSignals ? browserSignals : null,
      isVpn,
      isAlt,
      isMobile,
      matchedUserId,
      riskScore: finalRiskScore,
      riskSignals: combinedSignals,
      status,
      shadow,
      wouldDecide,
      outcomeReason
    });

    if (!siteSettings.zeroRetention) {
      void abuseDetector.checkBlockAnomaly({
        developerId: apiKeyRecord?.developer_id || apiKeyRecord?.developerId || null,
        siteId
      });
    }

    const resultPayload = {
      sessionId: session?.sessionId || null,
      userId,
      blinded: isBlinded,
      status,
      passed: status === 'passed',
      shadow,
      would_decide: wouldDecide,
      whitelisted: Boolean(whitelistMatch),
      reason: outcomeReason,
      reasons: [...new Set(publicSignals(combinedSignals).map(s => s.code).filter(Boolean))],
      riskScore: finalRiskScore,
      riskSignals: publicSignals(combinedSignals),
      flags: {
        isVpn,
        isAlt,
        isMobile
      },
      matchedUserId,
      deviceFingerprint,
      edgeFingerprint: verifiedEdge
        ? {
            edgeVerified: true,
            ja4: cleanSignal(verifiedEdge.ja4, 200) || null,
            tlsVersion: cleanSignal(verifiedEdge.tlsVersion, 32) || null,
            httpProto: cleanSignal(verifiedEdge.httpProto, 32) || null,
            asn: cleanSignal(verifiedEdge.asn, 64) || null,
            asOrg: cleanSignal(verifiedEdge.asOrg, 200) || null,
            countryCode: cleanSignal(verifiedEdge.countryCode, 16) || null,
            tcpRtt: Number.isFinite(verifiedEdge.tcpRtt) ? verifiedEdge.tcpRtt : null,
            ja4h: cleanSignal(verifiedEdge.ja4h, 256) || null
          }
        : null,
      completedAt: new Date().toISOString()
    };

    if (session && apiKeyRecord) {
      const updated = await db.updateSessionResult(session.sessionId, status, resultPayload);
      if (!updated) {
        return {
          httpStatus: 409,
          success: false,
          code: 'SESSION_ALREADY_COMPLETED',
          error: 'Verification session has already been completed.'
        };
      }
    }

    let verificationToken = null;
    if (apiKeyRecord) {
      verificationToken = issueVerificationToken({
        sessionId: session?.sessionId || null,
        apiKeyId: apiKeyRecord.id,
        userId,
        verificationId: recorded?.id || null,
        result: resultPayload
      });
    }

    const webhookEventFilter = siteSettings.webhookEvents || 'all';
    const shouldSendWebhook =
      webhookEventFilter === 'all' ||
      (webhookEventFilter === 'blocked_only' && (status === 'blocked' || wouldDecide === 'block')) ||
      (webhookEventFilter === 'review_and_blocked' && (status !== 'passed' || shadow));

    if (session && apiKeyRecord && apiKeyRecord.webhookUrl && shouldSendWebhook) {
      const webhookSecret = await getCachedWebhookSecret(apiKeyRecord);
      const webhookPayload = siteSettings.minimalWebhooks
        ? {
            event: 'verification.completed',
            sessionId: resultPayload.sessionId,
            userId: resultPayload.userId,
            status: resultPayload.status,
            passed: resultPayload.passed,
            riskScore: resultPayload.riskScore,
            flags: resultPayload.flags,
            completedAt: resultPayload.completedAt
          }
        : {
            event: 'verification.completed',
            ...resultPayload,
            metadata: session.metadata || {}
          };
      dispatchWebhook(apiKeyRecord.webhookUrl, webhookSecret, webhookPayload, {
        apiKeyId: apiKeyRecord.id,
        redactPayload: Boolean(siteSettings.minimalWebhooks || siteSettings.zeroRetention)
      }).catch(() => {});
    }

    if (!siteSettings.zeroRetention && siteSettings.alertWebhookUrl && typeof db.queryOne === 'function') {
      maybeTriggerSpikeAlert(siteId, apiKeyRecord, siteSettings).catch(() => {});
    }

    return {
      httpStatus: 200,
      success: true,
      verificationToken,
      redirectUrl: session?.redirectUrl || null,
      result: resultPayload
    };
  }

  const spikeAlertCooldowns = new Map();
  const spikeCheckCooldowns = new Map();
  const webhookSecretCache = new Map();
  const MAX_SPIKE_COOLDOWN_ENTRIES = 2000;

  function setBoundedCooldown(map, key, expiresAt) {
    if (map.has(key)) {
      map.delete(key);
    } else if (map.size >= MAX_SPIKE_COOLDOWN_ENTRIES) {
      const now = Date.now();
      for (const [k, exp] of map.entries()) {
        if (now >= exp) map.delete(k);
        if (map.size < MAX_SPIKE_COOLDOWN_ENTRIES) break;
      }
      while (map.size >= MAX_SPIKE_COOLDOWN_ENTRIES) {
        map.delete(map.keys().next().value);
      }
    }
    map.set(key, expiresAt);
  }

  async function getCachedWebhookSecret(apiKeyRecord) {
    if (apiKeyRecord?.webhookSecret) return apiKeyRecord.webhookSecret;
    const id = apiKeyRecord?.id;
    if (!id || typeof db.findApiKeyById !== 'function') return null;
    const cached = webhookSecretCache.get(id);
    if (cached && Date.now() < cached.expiresAt) return cached.secret;
    const secretRecord = await db.findApiKeyById(id, { includeSecrets: true });
    const secret = secretRecord?.webhookSecret || null;
    if (webhookSecretCache.size >= 500) webhookSecretCache.delete(webhookSecretCache.keys().next().value);
    webhookSecretCache.set(id, { secret, expiresAt: Date.now() + 15_000 });
    return secret;
  }

  async function maybeTriggerSpikeAlert(siteId, apiKeyRecord, siteSettings) {
    const now = Date.now();
    const cooldownUntil = spikeAlertCooldowns.get(siteId) || 0;
    if (now < cooldownUntil) return;
    if (cooldownUntil) spikeAlertCooldowns.delete(siteId);
    const checkUntil = spikeCheckCooldowns.get(siteId) || 0;
    if (now < checkUntil) return;
    setBoundedCooldown(spikeCheckCooldowns, siteId, now + 30_000);

    const cutoff = new Date(now - 10 * 60_000).toISOString();
    const row = await db.queryOne(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'blocked' THEN 1 ELSE 0 END) AS blocked
       FROM verifications
       WHERE site_id = ? AND verified_at >= ?`,
      [siteId, cutoff]
    );
    const total = Number(row?.total || 0);
    const blocked = Number(row?.blocked || 0);
    if (total < 20) return;

    const blockPct = Math.round((blocked / total) * 100);
    const thresholdPct = Number(siteSettings.spikeAlertThresholdPercent || 30);
    if (blockPct < thresholdPct) return;

    const check = await assertPublicWebhookDestination(siteSettings.alertWebhookUrl);
    if (!check.ok) return;

    setBoundedCooldown(spikeAlertCooldowns, siteId, now + 10 * 60_000);
    const siteName = apiKeyRecord?.siteName || siteId;
    const message = `[ASTERLYTH] Attack Spike Alert on ${siteName}: ${blocked}/${total} (${blockPct}%) verifications blocked in the last 10 minutes (threshold: ${thresholdPct}%).`;
    await pinnedFetch(check.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: message,
        text: message,
        embeds: [{
          title: 'Asterlyth Attack Spike Alert',
          description: message,
          color: 15158332
        }]
      }),
      signal: AbortSignal.timeout(5000)
    }, { resolvedIp: check.resolvedIp, family: check.family });
  }

  return {
    signDeviceId,
    unsignDeviceId,
    pseudonymizeUserId,
    blindUserIdServer,
    createChallengeContext,
    createVmChallenge,
    processVerification,
    consumeVerificationToken,
    dispatchWebhook
  };
}

module.exports = {
  createVerificationService,
  publicSignals,
  isOriginAllowed,
  cleanSignal,
  browserFamily,
  detectMobileHardware
};
