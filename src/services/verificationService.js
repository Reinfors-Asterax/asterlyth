const crypto = require('node:crypto');
const { validateBrowserSignals, findHighestRisk } = require('./browserSignalValidation');
const { assertPublicWebhookDestination } = require('./urlSafety');

const NONCE_TTL_MS = 5 * 60 * 1000;
const TOKEN_TTL_MS = 10 * 60 * 1000;

function maskIpAddress(ip = '') {
  const s = String(ip || '');
  if (s.includes('.')) {
    const parts = s.split('.');
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.0`;
  }
  if (s.includes(':')) {
    const parts = s.split(':');
    return `${parts.slice(0, 3).join(':')}::*`;
  }
  return s;
}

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

function createVerificationService({
  db,
  checkVpn,
  sessionSecret = crypto.randomBytes(32).toString('hex'),
  powDifficulty = 4,
  turnstileSiteKey = '',
  turnstileSecretKey = ''
}) {
  const activeNonces = new Map();
  const issuedTokens = new Map();

  // Periodic cleanup of expired nonces and verification tokens
  setInterval(() => {
    const now = Date.now();
    for (const [nonce, data] of activeNonces.entries()) {
      if (now - data.createdAt > NONCE_TTL_MS) activeNonces.delete(nonce);
    }
    for (const [tokenId, data] of issuedTokens.entries()) {
      if (now > data.expiresAt) issuedTokens.delete(tokenId);
    }
  }, 60_000).unref();

  const deviceSigningKey = sessionSecret || crypto.randomBytes(32).toString('hex');

  function signDeviceId(id) {
    const sig = crypto.createHmac('sha256', deviceSigningKey).update(id).digest('base64url');
    return `${id}.${sig}`;
  }

  function unsignDeviceId(encoded) {
    if (!encoded || typeof encoded !== 'string') return null;
    const [id, signature] = decodeURIComponent(encoded).split('.');
    if (!/^[A-Za-z0-9_-]{32,64}$/.test(id || '') || !signature) return null;
    const expected = crypto.createHmac('sha256', deviceSigningKey).update(id).digest('base64url');
    const left = Buffer.from(signature);
    const right = Buffer.from(expected);
    return left.length === right.length && crypto.timingSafeEqual(left, right) ? id : null;
  }

  const usedNonceIds = new Set();
  const consumedTokenIds = new Set();

  function signTokenPayload(payload) {
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', deviceSigningKey).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
  }

  function verifyTokenPayload(token) {
    const [encoded, sig] = String(token || '').split('.');
    if (!encoded || !sig) return null;
    const expected = crypto.createHmac('sha256', deviceSigningKey).update(encoded).digest('base64url');
    const left = Buffer.from(sig);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
    try {
      return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    } catch {
      return null;
    }
  }

  function createChallengeContext({ sessionId = null, userAgent = '', existingDeviceId = null, apiKeyRecord = null, session = null } = {}) {
    const jti = crypto.randomBytes(12).toString('base64url');
    const siteSettings = apiKeyRecord?.settings || {};
    const sessionPolicy = session?.policy || {};
    const powEnabled = sessionPolicy.powEnabled ?? siteSettings.powEnabled ?? true;
    const effectiveDifficulty = Math.max(1, Math.min(6, Number(sessionPolicy.powDifficulty ?? siteSettings.powDifficulty ?? powDifficulty)));
    const powChallenge = powEnabled ? crypto.randomBytes(16).toString('hex') : null;
    const serverDeviceId = existingDeviceId || crypto.randomBytes(24).toString('base64url');

    const nonce = signTokenPayload({
      jti,
      sessionId: sessionId || null,
      apiKeyId: apiKeyRecord?.id || null,
      uaHash: crypto.createHash('sha256').update(cleanSignal(userAgent, 512)).digest('hex'),
      serverDeviceId,
      powChallenge,
      powDifficulty: effectiveDifficulty,
      exp: Date.now() + NONCE_TTL_MS
    });

    return {
      nonce,
      powChallenge,
      powDifficulty: effectiveDifficulty,
      serverDeviceId,
      signedDeviceToken: signDeviceId(serverDeviceId),
      turnstileSiteKey: turnstileSiteKey || null
    };
  }

  async function verifyTurnstile(token, clientIp) {
    if (!turnstileSecretKey) return { ok: true };
    const cleanToken = String(token || '').trim();
    if (!cleanToken) {
      return { ok: false, error: 'Turnstile verification required.' };
    }
    const payload = { secret: turnstileSecretKey, response: cleanToken };
    if (clientIp && !['127.0.0.1', '::1', 'unknown'].includes(clientIp) && !clientIp.startsWith('192.168.') && !clientIp.startsWith('10.')) {
      payload.remoteip = clientIp;
    }
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(6000)
    });
    const data = await res.json();
    if (!data.success) {
      return { ok: false, error: 'Turnstile validation failed or expired.' };
    }
    return { ok: true };
  }

  async function dispatchWebhook(webhookUrl, webhookSecret, eventPayload) {
    if (!webhookUrl || typeof webhookUrl !== 'string') return { sent: false, reason: 'no_webhook_url' };
    try {
      const check = await assertPublicWebhookDestination(webhookUrl);
      if (!check.ok) {
        return { sent: false, reason: 'blocked_destination', error: check.error };
      }

      const payloadString = JSON.stringify(eventPayload);
      const signature = webhookSecret
        ? `sha256=${crypto.createHmac('sha256', webhookSecret).update(payloadString).digest('hex')}`
        : '';

      const headers = {
        'Content-Type': 'application/json',
        'User-Agent': 'ASTGAT-Webhook-Dispatcher/1.0',
        'X-ASTGAT-Event': eventPayload.event || 'verification.completed',
        'X-ASTGAT-Timestamp': String(Date.now())
      };
      if (signature) headers['X-ASTGAT-Signature'] = signature;

      const res = await fetch(check.url, {
        method: 'POST',
        headers,
        body: payloadString,
        redirect: 'manual',
        signal: AbortSignal.timeout(8000)
      });
      return { sent: true, status: res.status, ok: res.ok };
    } catch (err) {
      return { sent: false, error: err.message };
    }
  }

  function issueVerificationToken({ sessionId, apiKeyId, userId, verificationId = null, result }) {
    const jti = crypto.randomBytes(12).toString('base64url');
    const expiresAt = Date.now() + TOKEN_TTL_MS;
    const token = signTokenPayload({
      jti,
      sessionId: sessionId || null,
      apiKeyId,
      userId,
      verificationId,
      result,
      exp: expiresAt
    });
    return `vtk_${token}`;
  }

  async function consumeVerificationToken(tokenId, apiKeyId, { userId = null } = {}) {
    const raw = String(tokenId || '').trim();
    const stripped = raw.startsWith('vtk_') ? raw.slice(4) : raw;
    const entry = verifyTokenPayload(stripped);
    if (!entry) return { valid: false, error: 'Verification token not found or expired.' };
    if (entry.apiKeyId !== apiKeyId) return { valid: false, error: 'Verification token does not belong to this API key.' };
    if (consumedTokenIds.has(entry.jti)) return { valid: false, error: 'Verification token has already been used.' };
    if (Date.now() > entry.exp) {
      return { valid: false, error: 'Verification token has expired.' };
    }

    if (typeof db.claimOneTimeToken === 'function') {
      const claimed = await db.claimOneTimeToken(`vtk:${entry.jti}`, entry.exp);
      if (!claimed) return { valid: false, error: 'Verification token has already been used.' };
    }
    consumedTokenIds.add(entry.jti);
    if (consumedTokenIds.size > 50_000) consumedTokenIds.clear();

    let finalUserId = entry.userId;
    const cleanUserId = userId ? cleanSignal(userId, 128) : '';
    if (cleanUserId && cleanUserId !== entry.userId) {
      finalUserId = cleanUserId;
      if (entry.verificationId && typeof db.updateVerificationUserId === 'function') {
        await db.updateVerificationUserId(entry.verificationId, cleanUserId);
      }
      if (entry.result) entry.result.userId = cleanUserId;
    }

    return {
      valid: true,
      sessionId: entry.sessionId,
      userId: finalUserId,
      result: entry.result
    };
  }

  async function processVerification({
    params = {},
    userAgent = '',
    clientHintPlatform = '',
    ipAddress = '127.0.0.1',
    cookieDeviceId = null
  }) {
    const nonce = cleanSignal(params.csrf_nonce, 2048);
    const nonceData = verifyTokenPayload(nonce);
    if (!nonceData || usedNonceIds.has(nonceData.jti)) {
      return { httpStatus: 403, success: false, code: 'INVALID_NONCE', error: 'Verification challenge is invalid or expired.' };
    }
    if (Date.now() > nonceData.exp) {
      return { httpStatus: 403, success: false, code: 'EXPIRED_NONCE', error: 'Verification challenge has expired.' };
    }
    if (typeof db.claimOneTimeToken === 'function') {
      const claimed = await db.claimOneTimeToken(`nonce:${nonceData.jti}`, nonceData.exp);
      if (!claimed) {
        return { httpStatus: 403, success: false, code: 'INVALID_NONCE', error: 'Verification challenge is invalid or expired.' };
      }
    }
    usedNonceIds.add(nonceData.jti);
    if (usedNonceIds.size > 50_000) usedNonceIds.clear();

    // 1. Turnstile verification (if configured)
    if (turnstileSecretKey) {
      const turnstile = await verifyTurnstile(params['cf-turnstile-response'], ipAddress);
      if (!turnstile.ok) {
        return { httpStatus: 403, success: false, code: 'TURNSTILE_FAILED', error: turnstile.error };
      }
    }

    // 2. Proof-of-Work validation
    if (nonceData.powChallenge) {
      const powSolution = cleanSignal(params.pow_solution, 64);
      if (!powSolution) {
        return { httpStatus: 403, success: false, code: 'POW_REQUIRED', error: 'Proof-of-Work challenge solution is required.' };
      }
      const prefix = '0'.repeat(nonceData.powDifficulty || 4);
      const powHash = crypto.createHash('sha256').update(`${nonceData.powChallenge}:${powSolution}`).digest('hex');
      if (!powHash.startsWith(prefix)) {
        return { httpStatus: 403, success: false, code: 'POW_INVALID', error: 'Proof-of-Work challenge solution is invalid.' };
      }
    }

    // 3. Browser User-Agent binding
    const submittedUaHash = crypto.createHash('sha256').update(cleanSignal(userAgent, 512)).digest('hex');
    if (submittedUaHash !== nonceData.uaHash) {
      return { httpStatus: 403, success: false, code: 'UA_MISMATCH', error: 'Browser changed during verification.' };
    }

    // 4. Signed device cookie binding (optional if client passes backup device token or cookie)
    const effectiveDeviceId = cookieDeviceId || unsignDeviceId(params.device_token) || nonceData.serverDeviceId;
    if (cookieDeviceId && cookieDeviceId !== nonceData.serverDeviceId) {
      return { httpStatus: 403, success: false, code: 'DEVICE_ID_MISMATCH', error: 'Device identity changed during verification.' };
    }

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
    } else if (params.siteKey) {
      apiKeyRecord = await db.findApiKeyBySiteKey(cleanSignal(params.siteKey, 128));
    }

    const siteSettings = apiKeyRecord?.settings || {};
    const sessionPolicy = session?.policy || {};
    const customWeights = sessionPolicy.weights || siteSettings.weights || null;
    const policy = {
      blockVpn: sessionPolicy.blockVpn ?? siteSettings.blockVpn ?? true,
      requireDesktop: sessionPolicy.requireDesktop ?? siteSettings.requireDesktop ?? false,
      reviewThreshold: Number(sessionPolicy.reviewThreshold ?? siteSettings.reviewThreshold ?? 40),
      blockThreshold: Number(sessionPolicy.blockThreshold ?? siteSettings.blockThreshold ?? 70)
    };

    // 6. Validate Browser Signals & Integrity
    const signalValidation = validateBrowserSignals(params, {
      nonce,
      userAgent,
      clientHintPlatform,
      weights: customWeights
    });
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
    const gpuHash = cleanSignal(params.gpu_hash, 100);
    const cpuHash = cleanSignal(params.cpu_hash, 100);
    const screenRes = cleanSignal(params.screen, 32);
    const cpu = Math.max(0, Math.min(Number(params.cpu) || 0, 1024));
    const plat = cleanSignal(params.plat, 100);
    const audio = cleanSignal(params.audio, 100);
    const gl = cleanSignal(params.gl, 200);
    const environmentHash = cleanSignal(params.env_hash, 64);
    const mediaCapabilitiesHash = cleanSignal(params.media_hash, 64);
    const webrtcIp = cleanSignal(params.webrtc_ip, 45);
    const deviceFingerprint = cleanSignal(params.fp, 100, 'unknown');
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
      timingJitter: Math.max(0, Math.min(Number(params.timing_jitter) || 0, 10000))
    };

    // 7. VPN / Proxy / Tor / Datacenter check
    const isVpn = Boolean(await checkVpn(ipAddress, { webrtcIp }));

    // 8. Alt / Multi-account Risk Scoring (scoped to the website/apiKeyId)
    const siteId = apiKeyRecord?.id || 'demo';
    const userId = session?.userId || `anon_${effectiveDeviceId}`;

    const candidates = await db.findCandidateRecords(siteId, userId, {
      deviceFingerprint,
      serverDeviceId: effectiveDeviceId,
      ipAddress,
      gpuHash,
      cpuHash,
      environmentHash,
      mediaCapabilitiesHash
    });

    const highestMatch = findHighestRisk({
      serverDeviceId: effectiveDeviceId,
      deviceFingerprint,
      gpuHash,
      cpuHash,
      webglCaps: gl,
      cpu,
      environmentHash,
      mediaCapabilitiesHash,
      ipAddress
    }, candidates, customWeights);

    const collisionScore = highestMatch ? highestMatch.score : 0;
    const totalRiskScore = Math.min(100, collisionScore + signalValidation.riskScore);
    const combinedSignals = [
      ...signalValidation.riskSignals.map(s => ({ points: s.points, label: s.label, code: s.code })),
      ...(highestMatch ? highestMatch.signals.map(s => ({ points: s.points, label: s.label, code: 'device_collision' })) : [])
    ];

    // 9. Determine final verification status (check developer whitelist first)
    const whitelistMatch = await db.findMatchingWhitelist(siteId, {
      ipAddress,
      deviceFingerprint,
      userId
    });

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
      outcomeReason = 'Mobile or tablet device detected; desktop browser required.';
    } else if (policy.blockVpn && isVpn) {
      status = 'blocked';
      outcomeReason = 'VPN, proxy, or datacenter network detected.';
    } else if (totalRiskScore >= policy.blockThreshold) {
      status = 'blocked';
      isAlt = Boolean(highestMatch && collisionScore >= 40);
      outcomeReason = isAlt
        ? `High-risk multi-account / device collision detected (score: ${totalRiskScore}).`
        : `High browser integrity risk score detected (${totalRiskScore}).`;
    } else if (totalRiskScore >= policy.reviewThreshold) {
      status = 'review';
      isAlt = Boolean(highestMatch && collisionScore >= 30);
      outcomeReason = `Elevated risk score (${totalRiskScore}) flagged for review.`;
    }

    const storedIp = siteSettings.maskIpInLogs ? maskIpAddress(ipAddress) : ipAddress;

    // 10. Persist verification audit record
    const recorded = await db.recordVerification({
      siteId,
      userId,
      ipAddress: storedIp,
      deviceFingerprint,
      gpuModel: gpu,
      gpuHash,
      cpuHash,
      screenRes,
      cpuCores: cpu,
      platform: plat,
      audioHash: audio,
      webglCaps: gl,
      environmentHash,
      mediaCapabilitiesHash,
      serverDeviceId: effectiveDeviceId,
      browserSignals,
      isVpn,
      isAlt,
      isMobile,
      matchedUserId: highestMatch?.record?.user_id || null,
      riskScore: finalRiskScore,
      riskSignals: combinedSignals,
      status,
      outcomeReason
    });

    const resultPayload = {
      sessionId: session?.sessionId || null,
      userId,
      status,
      passed: status === 'passed',
      whitelisted: Boolean(whitelistMatch),
      reason: outcomeReason,
      riskScore: finalRiskScore,
      riskSignals: combinedSignals,
      flags: {
        isVpn,
        isAlt,
        isMobile
      },
      matchedUserId: highestMatch?.record?.user_id || null,
      deviceFingerprint,
      completedAt: new Date().toISOString()
    };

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

    if (session && apiKeyRecord) {
      await db.updateSessionResult(session.sessionId, status, resultPayload);

      if (apiKeyRecord.webhookUrl) {
        dispatchWebhook(apiKeyRecord.webhookUrl, apiKeyRecord.webhookSecret, {
          event: 'verification.completed',
          ...resultPayload,
          metadata: session.metadata || {}
        }).catch(() => {});
      }
    }

    return {
      httpStatus: 200,
      success: true,
      verificationToken,
      redirectUrl: session?.redirectUrl || null,
      result: resultPayload
    };
  }

  return {
    signDeviceId,
    unsignDeviceId,
    createChallengeContext,
    processVerification,
    consumeVerificationToken,
    dispatchWebhook
  };
}

module.exports = {
  createVerificationService,
  cleanSignal,
  browserFamily,
  detectMobileHardware
};
