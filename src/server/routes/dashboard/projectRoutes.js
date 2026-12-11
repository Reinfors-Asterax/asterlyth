const express = require('express');
const crypto = require('node:crypto');
const { assertPublicWebhookDestination, validateWebhookUrlSyntax, pinnedFetch } = require('../../../services/urlSafety');
const { sanitizeSettings, requireProjectRole } = require('./shared');

function createProjectRouter({ db, verificationService, checkVpn, getBaseUrl, requireDeveloper }) {
  const router = express.Router();

  router.get('/projects', requireDeveloper, async (req, res) => {
    const list = await db.listApiKeysByDeveloper(req.developer.id);
    const statsMap = typeof db.getSiteStatsBatch === 'function'
      ? await db.getSiteStatsBatch(list.map(p => p.id))
      : null;
    const projects = await Promise.all(list.map(async project => ({
      ...project,
      settings: sanitizeSettings(project.settings),
      stats: statsMap ? statsMap.get(project.id) : await db.getSiteStats(project.id)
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
    if (settings?.alertWebhookUrl) {
      const alertCheck = await assertPublicWebhookDestination(settings.alertWebhookUrl);
      if (!alertCheck.ok) {
        return res.status(400).json({ success: false, error: alertCheck.error || 'Invalid alert webhook URL.' });
      }
    }

    const created = await db.createApiKey({
      siteName: cleanName,
      webhookUrl: webhookUrl ? String(webhookUrl).trim() : null,
      settings: sanitizeSettings(settings),
      developerId: req.developer.id
    });

    if (req.developer?.id) {
      const { createAbuseDetectionService } = require('../../../services/abuseDetectionService');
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

  router.patch('/projects/:id', requireDeveloper, requireProjectRole(db, 'developer'), async (req, res) => {
    const { siteName, webhookUrl, settings, status, scopes } = req.body || {};
    if (scopes !== undefined && req.projectRole !== 'owner') {
      return res.status(403).json({
        success: false,
        code: 'INSUFFICIENT_ROLE',
        error: 'Only project owners can update API key scopes.'
      });
    }
    if ((status !== undefined || webhookUrl !== undefined) && req.projectRole !== 'owner') {
      return res.status(403).json({
        success: false,
        code: 'INSUFFICIENT_ROLE',
        error: 'Only project owners can update project status or webhook URL.'
      });
    }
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
        status,
        scopes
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

  router.post('/projects/:id/rotate-key', requireDeveloper, requireProjectRole(db, 'owner'), async (req, res) => {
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

  router.post('/projects/:id/rotate-webhook-secret', requireDeveloper, requireProjectRole(db, 'owner'), async (req, res) => {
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

  router.delete('/projects/:id', requireDeveloper, requireProjectRole(db, 'owner'), async (req, res) => {
    const deleted = await db.deleteApiKeyProject(req.params.id, req.developer.id);
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Project not found.' });
    }
    return res.json({ success: true });
  });

  router.post('/projects/:id/test-webhook', requireDeveloper, requireProjectRole(db, 'developer'), async (req, res) => {
    const owned = req.project;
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
        error: err?.name === 'TimeoutError' ? 'Webhook request timed out.' : 'Webhook delivery failed.'
      });
    }
  });

  router.get('/projects/:id/webhook-deliveries', requireDeveloper, requireProjectRole(db, 'viewer'), async (req, res) => {
    const owned = req.project;
    const deliveries = typeof db.listWebhookDeliveries === 'function'
      ? await db.listWebhookDeliveries(owned.id, { limit: 50 })
      : [];
    return res.json({ success: true, deliveries });
  });

  router.post('/projects/:id/webhook-deliveries/:deliveryId/retry', requireDeveloper, requireProjectRole(db, 'developer'), async (req, res) => {
    const owned = req.project;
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
        error: err?.name === 'TimeoutError' ? 'Webhook request timed out.' : 'Webhook delivery failed.',
        delivery: recorded
      });
    }
  });

  router.post('/projects/:id/test-session', requireDeveloper, requireProjectRole(db, 'developer'), async (req, res) => {
    const owned = req.project;
    const rawTestUserId = String(req.body?.userId || `test_user_${Date.now()}`).trim().slice(0, 128);
    const testUserId = rawTestUserId && typeof verificationService?.pseudonymizeUserId === 'function'
      ? verificationService.pseudonymizeUserId(owned.id, rawTestUserId)
      : rawTestUserId;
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

  router.post('/projects/:id/test-ip', requireDeveloper, requireProjectRole(db, 'developer'), async (req, res) => {
    const owned = req.project;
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

  router.get('/projects/:id/whitelist', requireDeveloper, requireProjectRole(db, 'viewer'), async (req, res) => {
    const owned = req.project;
    const entries = await db.listWhitelistEntries(owned.id);
    return res.json({ success: true, entries });
  });

  router.post('/projects/:id/whitelist', requireDeveloper, requireProjectRole(db, 'developer'), async (req, res) => {
    const owned = req.project;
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

  router.delete('/projects/:id/whitelist/:entryId', requireDeveloper, requireProjectRole(db, 'developer'), async (req, res) => {
    const owned = req.project;
    const removed = await db.removeWhitelistEntry(owned.id, req.params.entryId);
    if (!removed) return res.status(404).json({ success: false, error: 'Whitelist entry not found.' });
    return res.json({ success: true });
  });

  // --- Team Members Management ---

  router.get('/projects/:id/members', requireDeveloper, requireProjectRole(db, 'viewer'), async (req, res) => {
    const members = typeof db.listProjectMembers === 'function'
      ? await db.listProjectMembers(req.project.id)
      : [];
    return res.json({ success: true, members, currentRole: req.projectRole });
  });

  router.post('/projects/:id/members', requireDeveloper, requireProjectRole(db, 'owner'), async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const role = ['owner', 'developer', 'viewer'].includes(req.body?.role) ? req.body.role : 'viewer';
    if (!email) {
      return res.status(400).json({ success: false, error: 'Member email is required.' });
    }
    const targetDev = await db.findDeveloperByEmail(email);
    if (!targetDev) {
      return res.status(400).json({ success: false, error: 'Unable to add team member. Please send a project invitation instead.' });
    }
    try {
      const member = await db.addProjectMember(req.project.id, targetDev.id, role);
      return res.status(201).json({
        success: true,
        member: { ...member, email: targetDev.email, name: targetDev.name }
      });
    } catch (err) {
      if (err.code === 'ALREADY_OWNER') {
        return res.status(409).json({ success: false, error: err.message });
      }
      throw err;
    }
  });

  router.patch('/projects/:id/members/:memberId', requireDeveloper, requireProjectRole(db, 'owner'), async (req, res) => {
    const role = ['owner', 'developer', 'viewer'].includes(req.body?.role) ? req.body.role : null;
    if (!role) {
      return res.status(400).json({ success: false, error: 'Valid role (owner, developer, viewer) is required.' });
    }
    const updated = await db.updateProjectMemberRole(req.project.id, req.params.memberId, role);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Team member not found.' });
    }
    return res.json({ success: true, member: updated });
  });

  router.delete('/projects/:id/members/:memberId', requireDeveloper, requireProjectRole(db, 'owner'), async (req, res) => {
    const removed = await db.removeProjectMember(req.project.id, req.params.memberId);
    if (!removed) {
      return res.status(404).json({ success: false, error: 'Team member not found.' });
    }
    return res.json({ success: true });
  });

  router.post('/projects/:id/invites', requireDeveloper, requireProjectRole(db, 'owner'), async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const role = ['owner', 'developer', 'viewer'].includes(req.body?.role) ? req.body.role : 'viewer';
    const ttlHours = req.body?.ttlHours ? Number(req.body.ttlHours) : 72;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, error: 'Valid email address is required.' });
    }
    const invite = await db.createProjectInvite({
      projectId: req.project.id,
      email,
      role,
      invitedBy: req.developer.id,
      ttlHours
    });
    return res.status(201).json({ success: true, invite });
  });

  router.get('/projects/:id/keys', requireDeveloper, requireProjectRole(db, 'viewer'), async (req, res) => {
    const keys = typeof db.listProjectSubKeys === 'function'
      ? await db.listProjectSubKeys(req.project.id)
      : [];
    return res.json({ success: true, keys });
  });

  router.post('/projects/:id/keys', requireDeveloper, requireProjectRole(db, 'owner'), async (req, res) => {
    try {
      const created = await db.createProjectSubKey(req.project.id, req.developer.id, {
        name: req.body?.name,
        scopes: req.body?.scopes
      });
      if (!created) return res.status(404).json({ success: false, error: 'Project not found.' });
      return res.status(201).json({ success: true, key: created });
    } catch (err) {
      if (err?.code === 'VALIDATION_ERROR') {
        return res.status(400).json({ success: false, code: 'VALIDATION_ERROR', error: err.message });
      }
      return res.status(500).json({ success: false, code: 'INTERNAL_ERROR', error: 'Failed to create API key.' });
    }
  });

  router.delete('/projects/:id/keys/:keyId', requireDeveloper, requireProjectRole(db, 'owner'), async (req, res) => {
    const revoked = await db.revokeProjectSubKey(req.project.id, req.developer.id, req.params.keyId);
    if (!revoked) return res.status(404).json({ success: false, error: 'API key not found.' });
    return res.json({ success: true });
  });

  return router;
}

module.exports = { createProjectRouter };
