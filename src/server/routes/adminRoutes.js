const express = require('express');
const crypto = require('node:crypto');

const { ADMIN_COOKIE_NAME, deriveAdminKey, hashAdminSecret } = require('../adminSession');
const { resolveEnforcementReason } = require('../../config/enforcementReasons');

function createAdminRouter({
  db,
  getBaseUrl,
  mailer = null,
  adminSecret = '',
  sessionSecret = '',
  cookiePath = '/'
}) {
  const router = express.Router();
  const cleanAdminSecret = String(adminSecret || '').trim();
  const cleanSessionSecret = String(sessionSecret || '').trim() || crypto.randomBytes(32).toString('hex');
  const signingKey = deriveAdminKey(cleanSessionSecret, cleanAdminSecret);
  const secretFingerprint = hashAdminSecret(cleanAdminSecret);

  router.use((_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // CSRF check on mutating requests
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
        if (originHost !== requestHost && (!configuredHost || originHost !== configuredHost)) {
          return res.status(403).json({ success: false, error: 'Invalid request origin.' });
        }
      } catch {
        return res.status(403).json({ success: false, error: 'Invalid request origin.' });
      }
    }
    return next();
  });

  function verifyAdminCookie(raw) {
    if (!raw || typeof raw !== 'string') return false;
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      return false;
    }
    const [payload, sig] = decoded.split('.');
    if (!payload || !sig) return false;
    const expected = crypto.createHmac('sha256', signingKey).update(payload).digest('base64url');
    const left = Buffer.from(sig);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return false;
    try {
      const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      if (data.typ !== 'ops_session' || data.sh !== secretFingerprint || !data.exp || Date.now() > data.exp) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  function isAuthenticated(req) {
    const cookieHeader = String(req.headers.cookie || '');
    const raw = cookieHeader
      .split(';')
      .map(v => v.trim())
      .find(v => v.startsWith(`${ADMIN_COOKIE_NAME}=`))
      ?.slice(ADMIN_COOKIE_NAME.length + 1);
    return verifyAdminCookie(raw);
  }

  function requireAdminSession(req, res, next) {
    if (!cleanAdminSecret) {
      return res.status(404).json({ success: false, error: 'Not found.' });
    }
    if (!isAuthenticated(req)) {
      return res.status(401).json({ success: false, error: 'Administrator authentication required.' });
    }
    return next();
  }

  function getClientIp(req) {
    return String(req.ip || req.socket?.remoteAddress || '').slice(0, 64) || null;
  }

  router.post('/auth/logout', (_req, res) => {
    res.clearCookie(ADMIN_COOKIE_NAME, { path: cookiePath });
    return res.json({ success: true });
  });

  router.get('/auth/me', requireAdminSession, (_req, res) => {
    return res.json({ success: true, authenticated: true });
  });

  router.get('/overview', requireAdminSession, async (_req, res) => {
    try {
      if (typeof db.purgeDueAccountDeletions === 'function') {
        await db.purgeDueAccountDeletions().catch(() => {});
      }
      const stats = await db.getAdminOverviewStats();
      return res.json({ success: true, stats });
    } catch (err) {
      console.error('[ASTERLYTH] Admin overview error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to load overview stats.' });
    }
  });

  router.get('/developers', requireAdminSession, async (req, res) => {
    try {
      const search = String(req.query.search || '').trim().slice(0, 120);
      const rawStatus = String(req.query.status || 'all').toLowerCase();
      const status = ['all', 'active', 'suspended', 'deleting'].includes(rawStatus) ? rawStatus : 'all';
      const limit = Math.max(1, Math.min(Number(req.query.limit) || 50, 200));
      const offset = Math.max(0, Number(req.query.offset) || 0);
      const data = await db.listDevelopersForAdmin({ search, status, limit, offset });
      return res.json({ success: true, ...data });
    } catch (err) {
      console.error('[ASTERLYTH] Admin list developers error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to list accounts.' });
    }
  });

  router.get('/developers/:id', requireAdminSession, async (req, res) => {
    try {
      const details = await db.getDeveloperDetailsForAdmin(String(req.params.id || '').trim());
      if (!details) {
        return res.status(404).json({ success: false, error: 'Developer account not found.' });
      }
      return res.json({ success: true, ...details });
    } catch (err) {
      console.error('[ASTERLYTH] Admin developer detail error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to load account details.' });
    }
  });

  router.post('/developers/:id/suspend', requireAdminSession, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const { reason, policyUrl, policySection } = resolveEnforcementReason(req.body);
      const updated = await db.setDeveloperSuspension(id, { suspended: true, reason });
      if (!updated) {
        return res.status(404).json({ success: false, error: 'Developer account not found.' });
      }
      await db.recordAdminAuditLog({
        action: 'suspend_account',
        targetType: 'developer',
        targetId: updated.id,
        targetLabel: `${updated.name} <${updated.email}>`,
        reason: reason || null,
        ipAddress: getClientIp(req)
      });
      if (mailer?.sendAccountSuspendedNotice) {
        mailer.sendAccountSuspendedNotice({
          to: updated.email,
          name: updated.name,
          reason,
          policyUrl,
          policySection
        }).catch(mailErr => console.error('[ASTERLYTH] Admin suspend email error:', mailErr.message));
      }
      return res.json({ success: true, developer: updated });
    } catch (err) {
      console.error('[ASTERLYTH] Admin suspend developer error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to suspend account.' });
    }
  });

  router.post('/developers/:id/unsuspend', requireAdminSession, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const reason = String(req.body?.reason || '').trim().slice(0, 500);
      const updated = await db.setDeveloperSuspension(id, { suspended: false });
      if (!updated) {
        return res.status(404).json({ success: false, error: 'Developer account not found.' });
      }
      await db.recordAdminAuditLog({
        action: 'unsuspend_account',
        targetType: 'developer',
        targetId: updated.id,
        targetLabel: `${updated.name} <${updated.email}>`,
        reason: reason || null,
        ipAddress: getClientIp(req)
      });
      return res.json({ success: true, developer: updated });
    } catch (err) {
      console.error('[ASTERLYTH] Admin unsuspend developer error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to restore account.' });
    }
  });

  router.post('/developers/:id/schedule-deletion', requireAdminSession, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const { reason, policyUrl, policySection } = resolveEnforcementReason(req.body);
      const silent = Boolean(req.body?.silent);
      const updated = await db.scheduleDeveloperDeletion(id, {
        initiatedBy: 'admin',
        reason,
        graceDays: 7
      });
      if (!updated) {
        return res.status(404).json({ success: false, error: 'Developer account not found.' });
      }
      await db.recordAdminAuditLog({
        action: silent ? 'schedule_deletion_silent' : 'schedule_deletion',
        targetType: 'developer',
        targetId: updated.id,
        targetLabel: `${updated.name} <${updated.email}>`,
        reason: reason || (silent ? '7-day silent deletion' : '7-day mandatory deletion'),
        ipAddress: getClientIp(req)
      });

      let emailResult = { delivered: false, mode: silent ? 'silent' : 'noop' };
      if (!silent && mailer?.sendAccountDeletionNotice) {
        try {
          emailResult = await mailer.sendAccountDeletionNotice({
            to: updated.email,
            name: updated.name,
            scheduledAt: updated.deleteScheduledAt,
            initiatedBy: 'admin',
            reason,
            policyUrl,
            policySection
          });
        } catch (mailErr) {
          console.error('[ASTERLYTH] Admin deletion email error:', mailErr.message);
        }
      }

      return res.json({
        success: true,
        developer: updated,
        silent,
        emailDelivered: Boolean(emailResult?.delivered),
        emailMode: emailResult?.mode || (silent ? 'silent' : 'noop')
      });
    } catch (err) {
      console.error('[ASTERLYTH] Admin schedule deletion error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to schedule account deletion.' });
    }
  });

  router.post('/developers/:id/cancel-deletion', requireAdminSession, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const reason = String(req.body?.reason || '').trim().slice(0, 500);
      const updated = await db.cancelDeveloperDeletion(id);
      if (!updated) {
        return res.status(404).json({ success: false, error: 'Developer account not found.' });
      }
      await db.recordAdminAuditLog({
        action: 'cancel_deletion',
        targetType: 'developer',
        targetId: updated.id,
        targetLabel: `${updated.name} <${updated.email}>`,
        reason: reason || null,
        ipAddress: getClientIp(req)
      });

      if (mailer?.sendAccountDeletionCancelled) {
        mailer.sendAccountDeletionCancelled({
          to: updated.email,
          name: updated.name
        }).catch(mailErr => console.error('[ASTERLYTH] Admin cancel deletion email error:', mailErr.message));
      }

      return res.json({ success: true, developer: updated });
    } catch (err) {
      console.error('[ASTERLYTH] Admin cancel deletion error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to cancel scheduled deletion.' });
    }
  });

  router.post('/developers/:id/delete-now', requireAdminSession, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const confirmEmail = String(req.body?.confirmEmail || '').trim().toLowerCase();
      const { reason } = resolveEnforcementReason(req.body);

      const existing = await db.findDeveloperById(id);
      if (!existing) {
        return res.status(404).json({ success: false, error: 'Developer account not found.' });
      }
      if (!confirmEmail || confirmEmail !== existing.email.toLowerCase()) {
        return res.status(400).json({
          success: false,
          error: 'Confirmation email does not match this account.'
        });
      }

      const deleted = await db.permanentlyDeleteDeveloper(existing.id);
      if (!deleted) {
        return res.status(404).json({ success: false, error: 'Developer account not found.' });
      }

      await db.recordAdminAuditLog({
        action: 'instant_delete_account',
        targetType: 'developer',
        targetId: existing.id,
        targetLabel: `${existing.name} <${existing.email}>`,
        reason: reason || 'Instant permanent deletion',
        ipAddress: getClientIp(req)
      });

      return res.json({ success: true, deletedId: existing.id, email: existing.email });
    } catch (err) {
      console.error('[ASTERLYTH] Admin instant delete error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to permanently delete account.' });
    }
  });

  router.post('/keys/:id/status', requireAdminSession, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const status = String(req.body?.status || '').trim().toLowerCase();
      const reason = String(req.body?.reason || '').trim().slice(0, 500);
      if (!['active', 'revoked'].includes(status)) {
        return res.status(400).json({ success: false, error: 'Status must be active or revoked.' });
      }
      const updated = await db.adminSetApiKeyStatus(id, status);
      if (!updated) {
        return res.status(404).json({ success: false, error: 'Project API key not found.' });
      }
      await db.recordAdminAuditLog({
        action: status === 'revoked' ? 'revoke_key' : 'restore_key',
        targetType: 'api_key',
        targetId: updated.id,
        targetLabel: updated.siteName,
        reason: reason || null,
        ipAddress: getClientIp(req)
      });
      return res.json({
        success: true,
        project: {
          id: updated.id,
          siteName: updated.siteName,
          status: updated.status
        }
      });
    } catch (err) {
      console.error('[ASTERLYTH] Admin key status error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to update API key status.' });
    }
  });

  router.get('/audit-logs', requireAdminSession, async (req, res) => {
    try {
      const limit = Math.max(1, Math.min(Number(req.query.limit) || 50, 200));
      const logs = await db.listAdminAuditLogs(limit);
      return res.json({ success: true, logs });
    } catch (err) {
      console.error('[ASTERLYTH] Admin audit logs error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to load audit logs.' });
    }
  });

  router.get('/abuse-flags', requireAdminSession, async (req, res) => {
    try {
      const status = String(req.query.status || 'open').trim().toLowerCase();
      if (!['open', 'dismissed', 'throttled', 'suspended', 'all'].includes(status)) {
        return res.status(400).json({ success: false, error: 'Invalid status filter.' });
      }
      const limit = Math.max(1, Math.min(Number(req.query.limit) || 50, 200));
      const result = await db.listAbuseFlags({ status, limit });
      return res.json({ success: true, ...result });
    } catch (err) {
      console.error('[ASTERLYTH] Admin abuse flags list error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to load abuse flags.' });
    }
  });

  router.post('/abuse-flags/:id/resolve', requireAdminSession, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const action = String(req.body?.action || '').trim().toLowerCase();
      const note = String(req.body?.note || '').trim().slice(0, 500);
      if (!['dismiss', 'throttle', 'suspend'].includes(action)) {
        return res.status(400).json({ success: false, error: 'Action must be dismiss, throttle, or suspend.' });
      }

      const resolved = await db.resolveAbuseFlag(id, { action, resolvedBy: 'admin' });
      if (!resolved) {
        return res.status(404).json({ success: false, error: 'Abuse flag not found.' });
      }

      if (action === 'suspend') {
        await db.setDeveloperSuspension(resolved.developerId, {
          suspended: true,
          reason: note || `Abuse flag (${resolved.flagType}) suspended by admin`
        });
        if (resolved.siteId) {
          await db.adminSetApiKeyStatus(resolved.siteId, 'revoked').catch(() => {});
        }
      }

      await db.recordAdminAuditLog({
        action: `abuse_flag_${action}`,
        targetType: 'abuse_flag',
        targetId: resolved.id,
        targetLabel: `${resolved.flagType} (${resolved.developerId})`,
        reason: note || null,
        ipAddress: getClientIp(req)
      });

      return res.json({ success: true, flag: resolved });
    } catch (err) {
      console.error('[ASTERLYTH] Admin abuse flag resolve error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to resolve abuse flag.' });
    }
  });

  router.post('/abuse-flags/:id/whitelist', requireAdminSession, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const note = String(req.body?.note || '').trim().slice(0, 500);
      const resolved = await db.resolveAbuseFlag(id, { action: 'dismiss', resolvedBy: 'admin' });
      if (!resolved) {
        return res.status(404).json({ success: false, error: 'Abuse flag not found.' });
      }
      const dev = resolved.developerId ? await db.findDeveloperById(resolved.developerId) : null;
      let allowlistEntry = null;
      if (dev?.email && typeof db.addPlatformAllowlistEntry === 'function') {
        allowlistEntry = await db.addPlatformAllowlistEntry({
          entryType: 'email',
          value: dev.email,
          reason: note || `False positive override from abuse flag ${resolved.flagType}`,
          createdBy: 'admin'
        });
      }
      await db.recordAdminAuditLog({
        action: 'abuse_flag_whitelist',
        targetType: 'abuse_flag',
        targetId: resolved.id,
        targetLabel: `${resolved.flagType} (${dev?.email || resolved.developerId})`,
        reason: note || 'Marked false positive and whitelisted',
        ipAddress: getClientIp(req)
      });
      return res.json({ success: true, flag: resolved, allowlistEntry });
    } catch (err) {
      console.error('[ASTERLYTH] Admin abuse flag whitelist error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to whitelist abuse flag.' });
    }
  });

  router.get('/allowlist', requireAdminSession, async (req, res) => {
    try {
      const entryType = req.query.entryType ? String(req.query.entryType).trim().toLowerCase() : null;
      const limit = req.query.limit ? Number(req.query.limit) : 100;
      const entries = await db.listPlatformAllowlist({ entryType, limit });
      return res.json({ success: true, entries });
    } catch (err) {
      console.error('[ASTERLYTH] Admin allowlist list error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to load platform allowlist.' });
    }
  });

  router.post('/allowlist', requireAdminSession, async (req, res) => {
    try {
      const { entryType, value, reason, ttlHours } = req.body || {};
      const entry = await db.addPlatformAllowlistEntry({
        entryType,
        value,
        reason,
        ttlHours,
        createdBy: 'admin'
      });
      await db.recordAdminAuditLog({
        action: 'allowlist_add',
        targetType: 'platform_allowlist',
        targetId: entry.id,
        targetLabel: `${entry.entryType}:${entry.value}`,
        reason: entry.reason || null,
        ipAddress: getClientIp(req)
      });
      return res.status(201).json({ success: true, entry });
    } catch (err) {
      if (err.code === 'VALIDATION_ERROR') {
        return res.status(400).json({ success: false, error: err.message });
      }
      console.error('[ASTERLYTH] Admin allowlist add error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to add allowlist entry.' });
    }
  });

  router.delete('/allowlist/:id', requireAdminSession, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const removed = await db.removePlatformAllowlistEntry(id);
      if (!removed) {
        return res.status(404).json({ success: false, error: 'Allowlist entry not found.' });
      }
      await db.recordAdminAuditLog({
        action: 'allowlist_remove',
        targetType: 'platform_allowlist',
        targetId: id,
        targetLabel: id,
        ipAddress: getClientIp(req)
      });
      return res.json({ success: true });
    } catch (err) {
      console.error('[ASTERLYTH] Admin allowlist remove error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to remove allowlist entry.' });
    }
  });

  return router;
}

module.exports = {
  createAdminRouter
};
