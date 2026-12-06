const express = require('express');

const DEVICE_COOKIE_NAME = 'aa_device';

// Prefer Vercel's trusted edge header when deployed on Vercel; otherwise fall back to Express req.ip
function getRequestIp(req) {
  const vercelIp = process.env.VERCEL === '1'
    ? (req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || '')
    : '';
  const forwarded = String(vercelIp).split(',')[0].trim();
  const raw = forwarded || req.ip || req.socket?.remoteAddress || '127.0.0.1';
  return String(raw).replace(/^::ffff:/i, '');
}

// Checks Origin header against per-project allowedOrigins (exact host or *.domain.com wildcard).
// Empty allowlist permits all origins so newly created projects work out of the box.
function isOriginAllowed(originHeader, allowedOrigins) {
  if (!Array.isArray(allowedOrigins) || allowedOrigins.length === 0) return true;
  if (!originHeader) return true; // Same-origin or server-side test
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

function createGatewayRouter({ db, verificationService }) {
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
    const host = String(req.get('host') || '').split(',')[0].trim().toLowerCase();
    const hostname = host.startsWith('[') ? host.slice(1, host.indexOf(']') > -1 ? host.indexOf(']') : undefined) : host.split(':')[0];
    const isLoopback = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
    res.cookie(DEVICE_COOKIE_NAME, signedToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: Boolean(req.secure) || (isProd && !isLoopback),
      path: '/',
      maxAge: 30 * 24 * 60 * 60 * 1000
    });
  }

  // Issue challenge context (nonce, PoW challenge, signed device cookie, site policy)
  router.get('/context', async (req, res) => {
    const sessionId = String(req.query.session || '').trim() || null;
    const siteKey = String(req.query.siteKey || '').trim() || null;
    let session = null;
    let apiKeyRecord = null;

    if (sessionId) {
      session = await db.getSession(sessionId);
      if (!session || session.expired) {
        return res.status(404).json({ success: false, code: 'SESSION_EXPIRED', error: 'Verification session not found or expired.' });
      }
      if (session.status !== 'pending') {
        return res.status(409).json({
          success: false,
          code: 'SESSION_COMPLETED',
          status: session.status,
          result: session.result,
          error: 'Verification session has already been completed.'
        });
      }
      apiKeyRecord = await db.findApiKeyById(session.apiKeyId);
      if (apiKeyRecord && !isOriginAllowed(req.headers.origin, apiKeyRecord.settings?.allowedOrigins)) {
        return res.status(403).json({ success: false, code: 'ORIGIN_NOT_ALLOWED', error: 'Origin is not in this project allowlist.' });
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
    const challenge = verificationService.createChallengeContext({
      sessionId,
      userAgent: req.headers['user-agent'] || '',
      existingDeviceId,
      apiKeyRecord,
      session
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

  // Submit collected browser signals + PoW + Turnstile for verification
  router.post('/verify', async (req, res) => {
    try {
      const cookieDeviceId = readDeviceId(req);
      const outcome = await verificationService.processVerification({
        params: req.body || {},
        userAgent: req.headers['user-agent'] || '',
        clientHintPlatform: req.headers['sec-ch-ua-platform'] || '',
        clientHintUa: req.headers['sec-ch-ua'] || '',
        clientHintMobile: req.headers['sec-ch-ua-mobile'] || '',
        acceptLanguage: req.headers['accept-language'] || '',
        ipAddress: getRequestIp(req),
        cookieDeviceId,
        origin: req.headers.origin || ''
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
