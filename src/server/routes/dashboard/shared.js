const crypto = require('node:crypto');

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
    policyMode: input.policyMode === 'observe' ? 'observe' : 'enforce',
    maskIpInLogs: input.maskIpInLogs !== undefined ? Boolean(input.maskIpInLogs) : true,
    anonymizeIp: Boolean(input.anonymizeIp),
    minimalWebhooks: Boolean(input.minimalWebhooks),
    webhookEvents: ['all', 'blocked_only', 'review_and_blocked'].includes(input.webhookEvents) ? input.webhookEvents : 'all',
    storeDetailedSignals: Boolean(input.storeDetailedSignals),
    allowExternalIpLookup: input.allowExternalIpLookup !== undefined
      ? Boolean(input.allowExternalIpLookup)
      : Boolean(process.env.ASTERAX_IP_API_URL),
    retentionDays,
    zeroRetention: input.zeroRetention !== undefined ? Boolean(input.zeroRetention) : false,
    alertWebhookUrl: input.alertWebhookUrl ? String(input.alertWebhookUrl).trim().slice(0, 500) : null,
    spikeAlertThresholdPercent: Math.max(1, Math.min(100, Math.round(finiteNum(input.spikeAlertThresholdPercent, 30)))),
    allowedOrigins: sanitizeAllowedOrigins(input.allowedOrigins),
    weights: require('../../../services/browserSignalValidation').resolveWeights(input.weights)
  };
}

function deriveDashboardKey(masterSecret, purpose) {
  return crypto.createHmac('sha256', masterSecret).update(`asterlyth-dash-v1:${purpose}`).digest();
}

function isLoopbackHost(hostHeader) {
  const clean = String(hostHeader || '').split(',')[0].trim().toLowerCase();
  const hostname = clean.startsWith('[')
    ? clean.slice(1, clean.indexOf(']') > -1 ? clean.indexOf(']') : undefined)
    : clean.split(':')[0];
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

function createCsrfGuard({ getBaseUrl, isProduction = false } = {}) {
  return (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

    const fetchSite = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
    if (fetchSite === 'cross-site') {
      return res.status(403).json({ success: false, error: 'Cross-site request blocked.' });
    }

    const originHeader = String(req.headers.origin || '').trim();
    const refererHeader = String(req.headers.referer || '').trim();
    const sourceHeader = originHeader || refererHeader;

    if (!sourceHeader) {
      if (isProduction && fetchSite !== 'same-origin') {
        return res.status(403).json({ success: false, error: 'Missing request origin.' });
      }
      return next();
    }

    try {
      const parsedSource = new URL(sourceHeader);
      const sourceOrigin = parsedSource.origin.toLowerCase();
      const sourceHost = parsedSource.host.toLowerCase();
      const requestHost = String(req.get('host') || '').split(',')[0].trim().toLowerCase();
      const requestProto = String(req.protocol || (req.secure ? 'https' : 'http')).toLowerCase();
      const requestOrigin = requestHost ? `${requestProto}://${requestHost}` : '';
      let baseParsed = null;
      if (getBaseUrl) {
        try {
          baseParsed = new URL(getBaseUrl(req));
        } catch {
          baseParsed = null;
        }
      }
      const configuredOrigin = baseParsed ? baseParsed.origin.toLowerCase() : '';
      const configuredHost = baseParsed ? baseParsed.host.toLowerCase() : '';
      const bothLoopback = isLoopbackHost(sourceHost) && isLoopbackHost(requestHost);

      if (isProduction) {
        const matchesRequest = Boolean(requestOrigin) && sourceOrigin === requestOrigin;
        const matchesConfigured = Boolean(configuredOrigin) && sourceOrigin === configuredOrigin;
        if (!bothLoopback && !matchesRequest && !matchesConfigured) {
          return res.status(403).json({ success: false, error: 'Invalid request origin.' });
        }
        return next();
      }

      const matchesHost = sourceHost === requestHost || (Boolean(configuredHost) && sourceHost === configuredHost);
      if (!bothLoopback && !matchesHost) {
        return res.status(403).json({ success: false, error: 'Invalid request origin.' });
      }
      return next();
    } catch {
      return res.status(403).json({ success: false, error: 'Invalid request origin.' });
    }
  };
}

function suspendedErrorMessage(developer) {
  const base = 'This account has been suspended.';
  return developer?.suspendedReason ? `${base} Reason: ${developer.suspendedReason}` : `${base} Please contact support.`;
}

const ROLE_RANK = { viewer: 1, developer: 2, owner: 3 };

function requireProjectRole(db, minRole = 'viewer') {
  const minRank = ROLE_RANK[minRole] || 1;
  return async (req, res, next) => {
    const projectId = req.params.id;
    let role = null;
    if (typeof db.getProjectRole === 'function') {
      role = await db.getProjectRole(projectId, req.developer.id);
    } else {
      const owned = (await db.listApiKeysByDeveloper(req.developer.id)).find(p => p.id === projectId);
      role = owned ? (owned.role || 'owner') : null;
    }
    if (!role) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }
    if ((ROLE_RANK[role] || 0) < minRank) {
      return res.status(403).json({
        success: false,
        code: 'INSUFFICIENT_ROLE',
        error: `This action requires ${minRole} role (you have ${role}).`
      });
    }
    const project = await db.findApiKeyById(projectId);
    if (!project) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }
    req.projectRole = role;
    req.project = project;
    return next();
  };
}

module.exports = {
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  sanitizeAllowedOrigins,
  finiteNum,
  sanitizeSettings,
  deriveDashboardKey,
  isLoopbackHost,
  createCsrfGuard,
  suspendedErrorMessage,
  requireProjectRole
};
