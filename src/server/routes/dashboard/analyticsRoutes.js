const express = require('express');
const { finiteNum, sanitizeSettings, requireProjectRole } = require('./shared');

function createAnalyticsRouter({ db, verificationService, requireDeveloper }) {
  const router = express.Router();

  router.get('/projects/:id/analytics', requireDeveloper, requireProjectRole(db, 'viewer'), async (req, res) => {
    const owned = req.project;
    const days = Number(req.query.days) === 30 ? 30 : 7;
    const series = await db.getDailyAnalytics(owned.id, days);
    return res.json({ success: true, days, series });
  });

  router.get('/projects/:id/verifications', requireDeveloper, requireProjectRole(db, 'viewer'), async (req, res) => {
    const owned = req.project;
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

  router.get('/projects/:id/verifications/export', requireDeveloper, requireProjectRole(db, 'viewer'), async (req, res) => {
    const owned = req.project;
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
    const toExclusive = to ? new Date(Date.parse(`${to}T00:00:00.000Z`) + 86400000).toISOString().slice(0, 10) : null;
    const safeName = String(owned.siteName || 'project').replace(/[^a-z0-9_-]/gi, '-');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="asterlyth-logs-${safeName}.csv"`);

    const header = ['user_id', 'status', 'risk_score', 'ip_address', 'is_vpn', 'is_alt', 'is_mobile', 'matched_user_id', 'verified_at'];
    const escapeCsv = v => {
      let s = String(v ?? '');
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };
    res.write(`${header.join(',')}\n`);

    let beforeId = null;
    const seen = new Set();
    while (true) {
      const batch = await db.listVerifications(owned.id, { userId, search, status, minRiskScore, flag, from, to: toExclusive, limit: 200, offset: 0, beforeId });
      if (!batch || batch.length === 0) break;
      const lines = batch.map(r => header.map(k => escapeCsv(r[k])).join(',')).join('\n');
      res.write(`${lines}\n`);
      const lastId = String(batch[batch.length - 1].id || '');
      if (batch.length < 200 || !lastId || seen.has(lastId)) break;
      seen.add(lastId);
      beforeId = lastId;
    }
    return res.end();
  });

  // --- GDPR Erasure & Data Retention ---

  router.post('/projects/:id/simulate-rules', requireDeveloper, requireProjectRole(db, 'developer'), async (req, res) => {
    const project = req.project;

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

  router.post('/projects/:id/replay-24h', requireDeveloper, requireProjectRole(db, 'viewer'), async (req, res) => {
    const project = req.project;
    const reviewThreshold = Math.max(0, Math.min(100, finiteNum(req.body?.reviewThreshold, project.settings?.reviewThreshold ?? 40)));
    const blockThreshold = Math.max(reviewThreshold, Math.min(100, finiteNum(req.body?.blockThreshold, project.settings?.blockThreshold ?? 70)));
    const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const rows = await db.getVerificationsSince(project.id, sinceIso, 10000);
    let newlyBlocked = 0;
    let newlyChallenged = 0;
    let newlyAllowed = 0;

    for (const row of rows) {
      const score = Number(row.risk_score || 0);
      const currentStatus = row.status || 'passed';
      const candidateStatus = score >= blockThreshold ? 'blocked' : score >= reviewThreshold ? 'review' : 'passed';
      if (candidateStatus === currentStatus) continue;

      if (candidateStatus === 'blocked') newlyBlocked += 1;
      else if (candidateStatus === 'review') newlyChallenged += 1;
      else if (candidateStatus === 'passed') newlyAllowed += 1;
    }

    return res.json({
      success: true,
      totalEvaluated: rows.length,
      newlyBlocked,
      newlyChallenged,
      newlyAllowed,
      reviewThreshold,
      blockThreshold
    });
  });

  router.get('/projects/:id/cluster', requireDeveloper, requireProjectRole(db, 'viewer'), async (req, res) => {
    const project = req.project;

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

  router.delete('/projects/:id/verifications', requireDeveloper, requireProjectRole(db, 'developer'), async (req, res) => {
    const owned = req.project;

    const userId = req.query.userId ? String(req.query.userId).trim() : '';
    if (userId) {
      const pseudonym = verificationService.pseudonymizeUserId(owned.id, userId);
      const blinded = owned.siteKey && typeof verificationService.blindUserIdServer === 'function'
        ? verificationService.blindUserIdServer(owned.siteKey, userId)
        : null;
      const deletedCount = await db.deleteVerificationsByUser(owned.id, pseudonym, userId, blinded);
      return res.json({ success: true, deletedCount, scope: 'user', userId });
    }

    const settings = sanitizeSettings(owned.settings);
    const deletedCount = await db.purgeOldVerifications(owned.id, settings.retentionDays);
    return res.json({ success: true, deletedCount, scope: 'retention', retentionDays: settings.retentionDays });
  });

  return router;
}

module.exports = { createAnalyticsRouter };
