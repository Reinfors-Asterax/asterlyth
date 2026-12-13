const { extractClientIp, normalizeIp, maskIpAddress } = require('../../shared/ipUtils');
const express = require('express');
const { isOriginAllowed } = require('../../services/verificationService');
const { hasSecFetchMetadata, evaluateSecFetchDest } = require('../../services/browserSignalValidation');
const { extractEdgeFingerprint } = require('../edgeFingerprint');

const DEVICE_COOKIE_NAME = 'aa_device';

// Prefer verified Cloudflare edge IP, then Vercel's trusted edge header, otherwise Express req.ip
function getRequestIp(req, edgeFingerprint = null) {
  if (edgeFingerprint?.edgeVerified && edgeFingerprint?.edgeClientIp) {
    return edgeFingerprint.edgeClientIp;
  }
  const vercelIp = process.env.VERCEL === '1'
    ? (req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || '')
    : '';
  const forwarded = String(vercelIp).split(',')[0].trim();
  return forwarded ? normalizeIp(forwarded) : extractClientIp(req, '127.0.0.1');
}

function createGatewayRouter({ db, verificationService, edgeFingerprintSecret = '' }) {
  const router = express.Router();

  // Allow cross-origin SDK calls from client websites without credentialed reflection on arbitrary origins
  router.use((req, res, next) => {
    const origin = req.headers.origin;
    const reqHost = String(req.get('host') || '').split(',')[0].trim().toLowerCase();
    let isSameOrigin = false;
    if (origin) {
      try {
        isSameOrigin = new URL(origin).host.toLowerCase() === reqHost;
      } catch {}
    }
    if (origin && isSameOrigin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
    } else {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (req.method === 'OPTIONS') return res.status(204).end();
    next();
  });

  function readDeviceId(req) {
    const cookieHeader = String(req.headers.cookie || '');
    const encoded = cookieHeader
      .split(';')
      .map(v => v.trim())
      .find(v => v.startsWith(`${DEVICE_COOKIE_NAME}=`))
      ?.slice(DEVICE_COOKIE_NAME.length + 1);
    if (!encoded) return null;
    return verificationService.unsignDeviceId(encoded);
  }

  function setDeviceCookie(req, res, signedToken) {
    const isProd = String(process.env.NODE_ENV || '').toLowerCase() === 'production';
    res.cookie(DEVICE_COOKIE_NAME, signedToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: Boolean(req.secure) || isProd,
      path: '/',
      maxAge: 30 * 24 * 60 * 60 * 1000
    });
  }

  // Issue challenge context (nonce, PoW challenge, signed device cookie, site policy)
  router.get('/context', async (req, res) => {
    const sessionId = String(req.query.session || '').trim() || null;
    const siteKey = String(req.query.siteKey || '').trim() || null;
    if (!sessionId && !siteKey) {
      return res.status(400).json({ success: false, code: 'MISSING_CONTEXT', error: 'Either session or siteKey is required.' });
    }
    let session = null;
    let apiKeyRecord = null;

    if (sessionId) {
      session = await db.getSession(sessionId);
      if (!session || session.expired) {
        return res.status(404).json({ success: false, code: 'SESSION_EXPIRED', error: 'Verification session not found or expired.' });
      }
      apiKeyRecord = await db.findApiKeyById(session.apiKeyId);
      if (apiKeyRecord && !isOriginAllowed(req.headers.origin, apiKeyRecord.settings?.allowedOrigins)) {
        return res.status(403).json({ success: false, code: 'ORIGIN_NOT_ALLOWED', error: 'Origin is not in this project allowlist.' });
      }
      if (session.status !== 'pending') {
        return res.status(409).json({
          success: false,
          code: 'SESSION_COMPLETED',
          status: session.status,
          error: 'Verification session has already been completed.'
        });
      }
    } else if (siteKey) {
      apiKeyRecord = await db.findApiKeyBySiteKey(siteKey);
      if (!apiKeyRecord) {
        return res.status(404).json({ success: false, code: 'INVALID_SITE_KEY', error: 'Invalid or inactive siteKey.' });
      }
      if (!isOriginAllowed(req.headers.origin, apiKeyRecord.settings?.allowedOrigins)) {
        return res.status(403).json({ success: false, code: 'ORIGIN_NOT_ALLOWED', error: 'Origin is not in this project allowlist.' });
      }
    }

    const existingDeviceId = readDeviceId(req);
    const edgeFingerprint = req.edgeFingerprint || extractEdgeFingerprint(req, edgeFingerprintSecret);
    const destSignal = evaluateSecFetchDest(req.headers['sec-fetch-dest'] ?? null, req.headers['user-agent'] || '');
    if (destSignal) {
      const s = apiKeyRecord?.settings || {};
      const telemetryIp = (s.zeroRetention || s.anonymizeIp)
        ? null
        : maskIpAddress(getRequestIp(req, edgeFingerprint));
      console.warn('[ASTERLYTH TELEMETRY]', JSON.stringify({ event: 'context_fetch_dest', code: destSignal.code, points: destSignal.points, ip: telemetryIp, asn: edgeFingerprint?.asn ?? null }));
    }
    const challenge = verificationService.createChallengeContext({
      sessionId,
      userAgent: req.headers['user-agent'] || '',
      ipAddress: getRequestIp(req, edgeFingerprint),
      clientHintUa: req.headers['sec-ch-ua'] || '',
      acceptLanguage: req.headers['accept-language'] || '',
      existingDeviceId,
      apiKeyRecord,
      session,
      edgeFingerprint
    });

    setDeviceCookie(req, res, challenge.signedDeviceToken);

    const requireDesktop = Boolean(
      session?.policy?.requireDesktop ?? apiKeyRecord?.settings?.requireDesktop ?? false
    );

    return res.json({
      success: true,
      sessionId,
      siteName: apiKeyRecord?.siteName || 'ASTERLYTH Verification',
      nonce: challenge.nonce,
      powChallenge: challenge.powChallenge,
      powDifficulty: challenge.powDifficulty,
      deviceToken: challenge.signedDeviceToken,
      requireDesktop
    });
  });

  router.post('/challenge', async (req, res) => {
    const nonce = String(req.body?.csrf_nonce || req.body?.m5 || '').trim().slice(0, 2048);
    if (!nonce) {
      return res.status(400).json({ success: false, code: 'MISSING_NONCE', error: 'A verification nonce is required.' });
    }
    try {
      const edgeFingerprint = req.edgeFingerprint || extractEdgeFingerprint(req, edgeFingerprintSecret);
      const challenge = await verificationService.createVmChallenge({
        nonce,
        buildSlot: req.body?.buildSlot,
        ipAddress: getRequestIp(req, edgeFingerprint),
        origin: req.headers.origin || ''
      });
      return res.json({ success: true, ...challenge });
    } catch (err) {
      const status = Number(err.statusCode) || 500;
      if (status >= 500) console.error('[GATEWAY CHALLENGE ERROR]', err);
      const safeCodes = new Set(['INVALID_NONCE', 'INVALID_ORIGIN', 'ORIGIN_NOT_ALLOWED']);
      const safeMessage = status < 500 && (err.expose === true || safeCodes.has(err.code))
        ? err.message
        : 'Unable to create verification challenge.';
      return res.status(status).json({
        success: false,
        code: err.code || 'CHALLENGE_CREATION_FAILED',
        error: safeMessage
      });
    }
  });

  // Submit collected browser signals + PoW + Turnstile for verification
  router.post('/verify', async (req, res) => {
    try {
      const cookieDeviceId = readDeviceId(req);
      const edgeFingerprint = req.edgeFingerprint || extractEdgeFingerprint(req, edgeFingerprintSecret);
      const hasSecFetchHeaders = hasSecFetchMetadata(req.headers);
      const outcome = await verificationService.processVerification({
        params: req.body || {},
        userAgent: req.headers['user-agent'] || '',
        clientHintPlatform: req.headers['sec-ch-ua-platform'] || '',
        clientHintUa: req.headers['sec-ch-ua'] || '',
        clientHintMobile: req.headers['sec-ch-ua-mobile'] || '',
        acceptLanguage: req.headers['accept-language'] || '',
        ipAddress: getRequestIp(req, edgeFingerprint),
        cookieDeviceId,
        origin: req.headers.origin || '',
        edgeFingerprint,
        hasSecFetchHeaders,
        secFetchDest: req.headers['sec-fetch-dest'] ?? null
      });

      return res.status(outcome.httpStatus || 200).json(outcome);
    } catch (err) {
      console.error('[GATEWAY VERIFY ERROR]', err);
      return res.status(500).json({ success: false, error: 'Internal verification error.' });
    }
  });

  return router;
}

module.exports = {
  createGatewayRouter
};
