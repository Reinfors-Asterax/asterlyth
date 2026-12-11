const crypto = require('node:crypto');

class AsterlythClient {
  /**
   * @param {{ apiKey: string, baseUrl?: string, timeoutMs?: number }} options
   */
  constructor({ apiKey, baseUrl = 'http://localhost:3000', timeoutMs = 10000, maxRetries = 2 } = {}) {
    if (!apiKey || typeof apiKey !== 'string') {
      throw new Error('AsterlythClient requires a valid apiKey.');
    }
    this.apiKey = apiKey.trim();
    this.baseUrl = String(baseUrl).replace(/\/+$/, '');
    this.timeoutMs = timeoutMs;
    this.maxRetries = Math.max(0, Math.min(5, Number(maxRetries) || 0));
  }

  async _request(method, endpoint, body = null) {
    const headers = {
      Authorization: `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json'
    };

    const normalizedMethod = String(method || 'GET').toUpperCase();
    const isIdempotent = ['GET', 'HEAD', 'OPTIONS'].includes(normalizedMethod);
    const maxAttempts = isIdempotent ? 1 + this.maxRetries : 1;
    const retryable = new Set([429, 502, 503, 504]);
    let attempt = 0;
    while (true) {
      attempt += 1;
      try {
        const res = await fetch(`${this.baseUrl}${endpoint}`, {
          method: normalizedMethod,
          headers,
          body: body ? JSON.stringify(body) : undefined,
          signal: AbortSignal.timeout(this.timeoutMs)
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (isIdempotent && retryable.has(res.status) && attempt < maxAttempts) {
            const retryAfterSec = Number(res.headers.get('retry-after'));
            const delayMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0
              ? Math.min(5000, retryAfterSec * 1000)
              : Math.min(5000, 250 * (2 ** (attempt - 1)));
            await new Promise(resolve => setTimeout(resolve, delayMs));
            continue;
          }
          const err = new Error(data.error || `ASTERLYTH API error (${res.status})`);
          err.status = res.status;
          err.data = data;
          throw err;
        }
        return data;
      } catch (err) {
        if (!isIdempotent || err?.status !== undefined || attempt >= maxAttempts) throw err;
        await new Promise(resolve => setTimeout(resolve, Math.min(5000, 250 * (2 ** (attempt - 1)))));
      }
    }
  }

  /**
   * Inspect API key & site configuration.
   */
  me() {
    return this._request('GET', '/api/v1/me');
  }

  /**
   * Create a verification session for a website user.
   * @param {{ userId: string, redirectUrl?: string, metadata?: object, policy?: object, ttlSeconds?: number }} params
   */
  createSession({ userId, redirectUrl, metadata, policy, ttlSeconds }) {
    return this._request('POST', '/api/v1/sessions', {
      userId,
      redirectUrl,
      metadata,
      policy,
      ttlSeconds
    });
  }

  /**
   * Query session status and verification result.
   * @param {string} sessionId
   */
  getSession(sessionId) {
    return this._request('GET', `/api/v1/sessions/${encodeURIComponent(sessionId)}`);
  }

  /**
   * Verify and consume a one-time verificationToken received from the client SDK.
   * @param {string | { token: string, userId?: string }} tokenOrOptions
   * @param {string | { userId?: string }} [userIdOrOptions]
   */
  verifyToken(tokenOrOptions, userIdOrOptions) {
    let token = tokenOrOptions;
    let userId;
    if (tokenOrOptions && typeof tokenOrOptions === 'object') {
      token = tokenOrOptions.token;
      userId = tokenOrOptions.userId;
    } else if (typeof userIdOrOptions === 'string') {
      userId = userIdOrOptions;
    } else if (userIdOrOptions && typeof userIdOrOptions === 'object') {
      userId = userIdOrOptions.userId;
    }
    const payload = { token };
    if (userId !== undefined && userId !== null && userId !== '') {
      payload.userId = userId;
    }
    return this._request('POST', '/api/v1/verify/token', payload);
  }

  /**
   * Enterprise 2-step Turnstile-style verification: verify a client siteKey token on form submit.
   * @param {{ token: string, userId?: string }} params
   */
  siteVerify({ token, userId } = {}) {
    return this._request('POST', '/api/v1/siteverify', { token, userId });
  }

  /**
   * Check whether an IP address is a VPN, Proxy, Tor exit node, or Hosting/Datacenter.
   * @param {string} ip
   */
  checkIp(ip) {
    return this._request('POST', '/api/v1/ip/check', { ip });
  }

  /**
   * List recent verification audit logs for your website.
   * @param {{ userId?: string, limit?: number }} [query]
   */
  listVerifications({ userId, limit } = {}) {
    const params = new URLSearchParams();
    if (userId) params.set('userId', userId);
    if (limit) params.set('limit', String(limit));
    const qs = params.toString();
    return this._request('GET', `/api/v1/verifications${qs ? `?${qs}` : ''}`);
  }

  /**
   * Erase all verification and allowlist records for a specific User ID (UU PDP / GDPR / CCPA).
   * @param {string} userId
   */
  deleteUser(userId) {
    const clean = String(userId || '').trim();
    if (!clean) throw new Error('userId is required for deleteUser.');
    return this._request('DELETE', `/api/v1/users/${encodeURIComponent(clean)}`);
  }

  /**
   * Fetch the linked device/account cluster for a given userId.
   * @param {string} userId
   */
  getCluster(userId) {
    const clean = String(userId || '').trim();
    if (!clean) throw new Error('userId is required for getCluster.');
    return this._request('GET', `/api/v1/cluster?userId=${encodeURIComponent(clean)}`);
  }

  /**
   * Express/Connect middleware to verify incoming ASTERLYTH webhook signatures.
   * @param {{ secret: string, maxAgeSeconds?: number }} options
   */
  static webhookMiddleware({ secret, maxAgeSeconds = 300 } = {}) {
    return (req, res, next) => {
      const signature = req.headers?.['x-asterlyth-signature'];
      const timestamp = req.headers?.['x-asterlyth-timestamp'];
      const payload = req.rawBody ?? (typeof req.body === 'string' || Buffer.isBuffer(req.body) ? req.body : JSON.stringify(req.body || {}));
      const ok = AsterlythClient.verifyWebhookSignature({ payload, signature, secret, timestamp, maxAgeSeconds });
      if (!ok) {
        return res.status(401).json({ success: false, error: 'Invalid webhook signature.' });
      }
      return next();
    };
  }

  /**
   * Verify an incoming ASTERLYTH webhook signature (HMAC-SHA256).
   * @param {{ payload: string | Buffer, signature: string, secret: string, timestamp?: string | number, maxAgeSeconds?: number }} params
   * @returns {boolean}
   */
  static verifyWebhookSignature({ payload, signature, secret, timestamp, maxAgeSeconds = 300 }) {
    if (!payload || !signature || !secret) return false;
    const raw = typeof payload === 'string' ? payload : payload.toString('utf8');
    let signedContent = raw;
    if (timestamp !== undefined && timestamp !== null && timestamp !== '') {
      const ts = Number(timestamp);
      if (!Number.isFinite(ts)) return false;
      if (maxAgeSeconds > 0 && Math.abs(Date.now() - ts) > maxAgeSeconds * 1000) {
        return false;
      }
      signedContent = `${String(timestamp)}.${raw}`;
    }
    const expected = `sha256=${crypto.createHmac('sha256', secret).update(signedContent).digest('hex')}`;
    const left = Buffer.from(String(signature));
    const right = Buffer.from(expected);
    return left.length === right.length && crypto.timingSafeEqual(left, right);
  }
}

module.exports = {
  AsterlythClient
};
