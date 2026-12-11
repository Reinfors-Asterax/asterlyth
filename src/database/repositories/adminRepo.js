const crypto = require('node:crypto');
const { formatDeveloperRow } = require('../utils');

function createAdminRepo(db, { findDeveloperById, findApiKeyById, invalidateApiKeyCache }) {
  async function getAdminOverviewStats() {
    const [devRow, keyRow, verRow] = await Promise.all([
      db.queryOne(`
        SELECT
          COUNT(*) AS totalDevelopers,
          SUM(CASE WHEN COALESCE(status, 'active') = 'active' THEN 1 ELSE 0 END) AS activeDevelopers,
          SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END) AS suspendedDevelopers,
          SUM(CASE WHEN delete_scheduled_at IS NOT NULL THEN 1 ELSE 0 END) AS pendingDeletionDevelopers
        FROM developers
      `),
      db.queryOne(`
        SELECT
          COUNT(*) AS totalProjects,
          SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS activeProjects,
          SUM(CASE WHEN status = 'revoked' THEN 1 ELSE 0 END) AS revokedProjects
        FROM api_keys
      `),
      db.queryOne(`
        SELECT
          COUNT(*) AS totalVerifications,
          SUM(CASE WHEN status = 'blocked' THEN 1 ELSE 0 END) AS blockedVerifications
        FROM verifications
      `)
    ]);

    return {
      totalDevelopers: Number(devRow?.totalDevelopers || 0),
      activeDevelopers: Number(devRow?.activeDevelopers || 0),
      suspendedDevelopers: Number(devRow?.suspendedDevelopers || 0),
      pendingDeletionDevelopers: Number(devRow?.pendingDeletionDevelopers || 0),
      totalProjects: Number(keyRow?.totalProjects || 0),
      activeProjects: Number(keyRow?.activeProjects || 0),
      revokedProjects: Number(keyRow?.revokedProjects || 0),
      totalVerifications: Number(verRow?.totalVerifications || 0),
      blockedVerifications: Number(verRow?.blockedVerifications || 0)
    };
  }

  async function listDevelopersForAdmin({ search = '', status = 'all', limit = 50, offset = 0 } = {}) {
    const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 200));
    const safeOffset = Math.max(0, Number(offset) || 0);
    const where = [];
    const params = [];

    if (status === 'active') {
      where.push("COALESCE(d.status, 'active') = 'active'");
    } else if (status === 'suspended') {
      where.push("d.status = 'suspended'");
    } else if (status === 'deleting') {
      where.push('d.delete_scheduled_at IS NOT NULL');
    }

    const q = String(search || '').trim().toLowerCase();
    if (q) {
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(q)) {
        where.push('d.id = ?');
        params.push(q);
      } else if (q.includes('@')) {
        where.push('(d.email LIKE ? OR LOWER(d.name) LIKE ?)');
        params.push(`${q}%`, `%${q}%`);
      } else {
        where.push('(d.email LIKE ? OR d.id LIKE ? OR LOWER(d.name) LIKE ?)');
        params.push(`${q}%`, `${q}%`, `%${q}%`);
      }
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const countRow = await db.queryOne(`SELECT COUNT(*) AS total FROM developers d ${whereSql}`, params);

    const rows = await db.queryAll(
      `SELECT
        d.id,
        d.name,
        d.email,
        COALESCE(d.status, 'active') AS status,
        d.suspended_at,
        d.suspended_reason,
        d.delete_requested_at,
        d.delete_scheduled_at,
        d.delete_initiated_by,
        d.delete_reason,
        d.token_version,
        d.created_at,
        (SELECT COUNT(*) FROM api_keys k WHERE k.developer_id = d.id) AS project_count,
        (SELECT COUNT(*) FROM api_keys k WHERE k.developer_id = d.id AND k.status = 'active') AS active_project_count,
        (SELECT COUNT(*) FROM verifications v INNER JOIN api_keys k ON k.id = v.site_id WHERE k.developer_id = d.id) AS verification_count
      FROM developers d
      ${whereSql}
      ORDER BY d.created_at DESC
      LIMIT ? OFFSET ?`,
      [...params, safeLimit, safeOffset]
    );

    return {
      total: Number(countRow?.total || 0),
      developers: rows.map(row => ({
        ...formatDeveloperRow(row),
        projectCount: Number(row.project_count || 0),
        activeProjectCount: Number(row.active_project_count || 0),
        verificationCount: Number(row.verification_count || 0)
      }))
    };
  }

  async function getDeveloperDetailsForAdmin(developerId) {
    const dev = await findDeveloperById(developerId);
    if (!dev) return null;

    const projectRows = await db.queryAll(
      `SELECT
        k.id,
        k.site_name,
        k.site_key,
        k.webhook_url,
        k.status,
        k.created_at,
        (SELECT COUNT(*) FROM verifications v WHERE v.site_id = k.id) AS verification_count,
        (SELECT COUNT(*) FROM verifications v WHERE v.site_id = k.id AND v.status = 'blocked') AS blocked_count
      FROM api_keys k
      WHERE k.developer_id = ?
      ORDER BY k.created_at DESC`,
      [developerId]
    );

    return {
      developer: dev,
      projects: projectRows.map(row => ({
        id: row.id,
        siteName: row.site_name,
        siteKey: row.site_key || null,
        webhookConfigured: Boolean(row.webhook_url),
        status: row.status,
        effectiveStatus: dev.status === 'suspended' && row.status === 'active' ? 'suspended_by_account' : row.status,
        verificationCount: Number(row.verification_count || 0),
        blockedCount: Number(row.blocked_count || 0),
        createdAt: row.created_at
      }))
    };
  }

  async function setDeveloperSuspension(developerId, { suspended, reason = '' }) {
    const existing = await findDeveloperById(developerId);
    if (!existing) return null;

    const nextStatus = suspended ? 'suspended' : 'active';
    const suspendedAt = suspended ? new Date().toISOString() : null;
    const cleanReason = suspended ? String(reason || '').trim().slice(0, 500) || null : null;

    await db.execute(
      `UPDATE developers
       SET status = ?, suspended_at = ?, suspended_reason = ?, token_version = COALESCE(token_version, 1) + 1
       WHERE id = ?`,
      [nextStatus, suspendedAt, cleanReason, developerId]
    );

    if (typeof invalidateApiKeyCache === 'function') {
      const projects = await db.queryAll('SELECT id FROM api_keys WHERE developer_id = ?', [developerId]);
      for (const proj of projects) {
        invalidateApiKeyCache(proj.id);
      }
    }

    return findDeveloperById(developerId);
  }

  async function scheduleDeveloperDeletion(developerId, { initiatedBy = 'user', reason = '', graceDays = 7 } = {}) {
    const existing = await findDeveloperById(developerId);
    if (!existing) return null;
    const actor = initiatedBy === 'admin' ? 'admin' : 'user';
    const days = Math.max(1, Math.min(Number(graceDays) || 7, 90));
    const now = new Date();
    const requestedAt = now.toISOString();
    const scheduledAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
    const cleanReason = String(reason || '').trim().slice(0, 500) || null;

    await db.execute(
      `UPDATE developers
       SET delete_requested_at = ?, delete_scheduled_at = ?, delete_initiated_by = ?, delete_reason = ?
       WHERE id = ?`,
      [requestedAt, scheduledAt, actor, cleanReason, developerId]
    );

    return findDeveloperById(developerId);
  }

  async function cancelDeveloperDeletion(developerId) {
    const existing = await findDeveloperById(developerId);
    if (!existing) return null;
    await db.execute(
      `UPDATE developers
       SET delete_requested_at = NULL, delete_scheduled_at = NULL, delete_initiated_by = NULL, delete_reason = NULL
       WHERE id = ?`,
      [developerId]
    );
    return findDeveloperById(developerId);
  }

  async function permanentlyDeleteDeveloper(developerId) {
    const existing = await db.queryOne('SELECT id FROM developers WHERE id = ?', [developerId]);
    if (!existing) return false;
    const { deleted, projectIds } = await db.withTransaction(async tx => {
      const projects = await tx.queryAll('SELECT id FROM api_keys WHERE developer_id = ?', [developerId]);
      for (const proj of projects) {
        await tx.execute('DELETE FROM project_api_keys WHERE project_id = ?', [proj.id]);
        await tx.execute('DELETE FROM project_members WHERE project_id = ?', [proj.id]);
        await tx.execute('DELETE FROM project_invites WHERE project_id = ?', [proj.id]);
        await tx.execute('DELETE FROM webhook_deliveries WHERE api_key_id = ?', [proj.id]);
        await tx.execute('DELETE FROM verifications WHERE site_id = ?', [proj.id]);
        await tx.execute('DELETE FROM whitelists WHERE site_id = ?', [proj.id]);
      }
      await tx.execute('DELETE FROM project_members WHERE developer_id = ?', [developerId]);
      await tx.execute('DELETE FROM api_keys WHERE developer_id = ?', [developerId]);
      await tx.execute('DELETE FROM password_reset_tokens WHERE developer_id = ?', [developerId]);
      const res = await tx.execute('DELETE FROM developers WHERE id = ?', [developerId]);
      return { deleted: res.affectedRows > 0, projectIds: projects.map(p => p.id) };
    });
    if (deleted && typeof invalidateApiKeyCache === 'function') {
      for (const projId of projectIds) {
        invalidateApiKeyCache(projId);
      }
    }
    return deleted;
  }

  async function purgeDueAccountDeletions(nowIso = new Date().toISOString()) {
    const dueRows = await db.queryAll(
      'SELECT id FROM developers WHERE delete_scheduled_at IS NOT NULL AND delete_scheduled_at <= ?',
      [nowIso]
    );
    let purged = 0;
    for (const row of dueRows) {
      if (await permanentlyDeleteDeveloper(row.id)) {
        purged += 1;
      }
    }
    return purged;
  }

  async function adminSetApiKeyStatus(keyId, status) {
    if (!['active', 'revoked'].includes(status)) return null;
    const existing = await findApiKeyById(keyId);
    if (!existing) return null;
    const revokedBy = status === 'revoked' ? 'admin' : null;
    await db.execute('UPDATE api_keys SET status = ?, revoked_by = ? WHERE id = ?', [status, revokedBy, keyId]);
    if (typeof invalidateApiKeyCache === 'function') invalidateApiKeyCache(keyId);
    return findApiKeyById(keyId);
  }

  async function recordAdminAuditLog({ action, targetType, targetId, targetLabel = null, reason = null, ipAddress = null }) {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    await db.execute(
      `INSERT INTO admin_audit_logs (id, action, target_type, target_id, target_label, reason, ip_address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        String(action || '').slice(0, 64),
        String(targetType || '').slice(0, 32),
        String(targetId || '').slice(0, 64),
        targetLabel ? String(targetLabel).slice(0, 255) : null,
        reason ? String(reason).slice(0, 500) : null,
        ipAddress ? String(ipAddress).slice(0, 64) : null,
        createdAt
      ]
    );
    return { id, action, targetType, targetId, targetLabel, reason, ipAddress, createdAt };
  }

  async function listAdminAuditLogs(limit = 50) {
    const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 200));
    const rows = await db.queryAll(
      `SELECT id, action, target_type, target_id, target_label, reason, ip_address, created_at
       FROM admin_audit_logs
       ORDER BY created_at DESC
       LIMIT ?`,
      [safeLimit]
    );
    return rows.map(row => ({
      id: row.id,
      action: row.action,
      targetType: row.target_type,
      targetId: row.target_id,
      targetLabel: row.target_label || null,
      reason: row.reason || null,
      ipAddress: row.ip_address || null,
      createdAt: row.created_at
    }));
  }

  async function recordAbuseFlagIfNew({
    developerId,
    siteId = null,
    flagType,
    severity = 'medium',
    evidence = {},
    dedupWindowMs = 6 * 60 * 60 * 1000
  }) {
    if (!developerId || !flagType) return { created: false, deduplicated: false };
    const cutoffIso = new Date(Date.now() - dedupWindowMs).toISOString();
    const existing = await db.queryOne(
      `SELECT id FROM admin_abuse_flags
       WHERE developer_id = ? AND flag_type = ? AND created_at >= ?
       ORDER BY created_at DESC
       LIMIT 1`,
      [developerId, flagType, cutoffIso]
    );
    if (existing) {
      return { created: false, deduplicated: true, existingId: existing.id };
    }

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const evidenceJson = JSON.stringify(evidence || {});
    await db.execute(
      `INSERT INTO admin_abuse_flags (id, developer_id, site_id, flag_type, severity, evidence_json, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'open', ?)`,
      [
        id,
        String(developerId).slice(0, 64),
        siteId ? String(siteId).slice(0, 64) : null,
        String(flagType).slice(0, 64),
        String(severity || 'medium').slice(0, 16),
        evidenceJson,
        createdAt
      ]
    );
    return {
      created: true,
      deduplicated: false,
      flag: { id, developerId, siteId, flagType, severity, evidence, status: 'open', createdAt }
    };
  }

  async function listAbuseFlags({ status = 'open', limit = 50 } = {}) {
    const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 200));
    const cleanStatus = String(status || 'open').trim().toLowerCase();
    const where = [];
    const params = [];
    if (cleanStatus && cleanStatus !== 'all') {
      where.push('status = ?');
      params.push(cleanStatus);
    }
    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await db.queryAll(
      `SELECT id, developer_id, site_id, flag_type, severity, evidence_json,
              status, resolved_by, created_at, resolved_at
       FROM admin_abuse_flags
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT ?`,
      [...params, safeLimit]
    );
    const openRow = await db.queryOne(`SELECT COUNT(*) AS cnt FROM admin_abuse_flags WHERE status = 'open'`);

    const devCache = new Map();
    const siteCache = new Map();
    const flags = await Promise.all(rows.map(async (row) => {
      if (row.developer_id && !devCache.has(row.developer_id)) {
        devCache.set(row.developer_id, await findDeveloperById(row.developer_id).catch(() => null));
      }
      if (row.site_id && !siteCache.has(row.site_id)) {
        siteCache.set(row.site_id, await findApiKeyById(row.site_id).catch(() => null));
      }
      const dev = devCache.get(row.developer_id) || null;
      const site = siteCache.get(row.site_id) || null;
      let evidence = {};
      try {
        evidence = row.evidence_json ? JSON.parse(row.evidence_json) : {};
      } catch {
        evidence = {};
      }
      return {
        id: row.id,
        developerId: row.developer_id,
        developerEmail: dev?.email || null,
        developerName: dev?.name || null,
        developerStatus: dev?.status || 'active',
        siteId: row.site_id || null,
        projectName: site?.siteName || site?.site_name || null,
        projectStatus: site?.status || null,
        flagType: row.flag_type,
        severity: row.severity,
        evidence,
        status: row.status,
        resolvedBy: row.resolved_by || null,
        createdAt: row.created_at,
        resolvedAt: row.resolved_at || null
      };
    }));

    return {
      openCount: Number(openRow?.cnt || 0),
      flags
    };
  }

  async function resolveAbuseFlag(id, { action, resolvedBy = 'admin' } = {}) {
    const actionMap = {
      dismiss: 'dismissed',
      throttle: 'throttled',
      suspend: 'suspended'
    };
    const nextStatus = actionMap[String(action || '').toLowerCase()];
    if (!nextStatus) return null;

    const existing = await db.queryOne('SELECT * FROM admin_abuse_flags WHERE id = ?', [id]);
    if (!existing) return null;

    const resolvedAt = new Date().toISOString();
    await db.execute(
      `UPDATE admin_abuse_flags
       SET status = ?, resolved_by = ?, resolved_at = ?
       WHERE id = ?`,
      [nextStatus, String(resolvedBy || 'admin').slice(0, 64), resolvedAt, id]
    );
    return {
      id: existing.id,
      developerId: existing.developer_id,
      siteId: existing.site_id || null,
      flagType: existing.flag_type,
      severity: existing.severity,
      status: nextStatus,
      resolvedBy: String(resolvedBy || 'admin').slice(0, 64),
      createdAt: existing.created_at,
      resolvedAt
    };
  }

  async function countRecentProjectsByDeveloper(developerId, cutoffIso) {
    const row = await db.queryOne(
      `SELECT COUNT(*) AS cnt FROM api_keys WHERE developer_id = ? AND created_at >= ?`,
      [developerId, cutoffIso]
    );
    return Number(row?.cnt || 0);
  }

  async function getRecentVerificationStats(siteId, cutoffIso) {
    const row = await db.queryOne(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status = 'blocked' THEN 1 ELSE 0 END) AS blocked
       FROM verifications
       WHERE site_id = ? AND verified_at >= ?`,
      [siteId, cutoffIso]
    );
    return {
      total: Number(row?.total || 0),
      blocked: Number(row?.blocked || 0)
    };
  }

  function normalizeAllowlistValue(entryType, rawValue) {
    const clean = String(rawValue || '').trim();
    if (entryType === 'ip') {
      return clean.replace(/^::ffff:/i, '');
    }
    return clean.toLowerCase().replace(/^@/, '');
  }

  async function listPlatformAllowlist({ entryType = null, limit = 100 } = {}) {
    const safeLimit = Math.max(1, Math.min(Number(limit) || 100, 500));
    const where = [];
    const params = [];
    if (entryType && ['email', 'domain', 'ip'].includes(entryType)) {
      where.push('entry_type = ?');
      params.push(entryType);
    }
    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await db.queryAll(
      `SELECT id, entry_type, value, reason, expires_at, created_by, created_at
       FROM platform_allowlist
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT ?`,
      [...params, safeLimit]
    );
    return rows.map(r => ({
      id: r.id,
      entryType: r.entry_type,
      value: r.value,
      reason: r.reason || null,
      expiresAt: r.expires_at || null,
      createdBy: r.created_by || null,
      createdAt: r.created_at
    }));
  }

  async function addPlatformAllowlistEntry({ entryType, value, reason = null, expiresAt = null, ttlHours = null, createdBy = 'admin' } = {}) {
    const cleanType = String(entryType || '').trim().toLowerCase();
    if (!['email', 'domain', 'ip'].includes(cleanType)) {
      const err = new Error('entryType must be email, domain, or ip.');
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
    const cleanVal = normalizeAllowlistValue(cleanType, value);
    if (!cleanVal || cleanVal.length > 255) {
      const err = new Error('Valid allowlist value is required.');
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
    let resolvedExpiresAt = expiresAt ? String(expiresAt) : null;
    if (!resolvedExpiresAt && ttlHours !== null && ttlHours !== undefined && ttlHours !== '') {
      const hours = Number(ttlHours);
      if (Number.isFinite(hours) && hours > 0) {
        resolvedExpiresAt = new Date(Date.now() + hours * 3600_000).toISOString();
      }
    }
    const cleanReason = reason ? String(reason).trim().slice(0, 500) : null;
    const now = new Date().toISOString();
    const existing = await db.queryOne(
      'SELECT id FROM platform_allowlist WHERE entry_type = ? AND value = ?',
      [cleanType, cleanVal]
    );
    if (existing) {
      await db.execute(
        'UPDATE platform_allowlist SET reason = ?, expires_at = ?, created_by = ? WHERE id = ?',
        [cleanReason, resolvedExpiresAt, String(createdBy || 'admin').slice(0, 64), existing.id]
      );
      return {
        id: existing.id,
        entryType: cleanType,
        value: cleanVal,
        reason: cleanReason,
        expiresAt: resolvedExpiresAt,
        createdBy: String(createdBy || 'admin').slice(0, 64),
        createdAt: now
      };
    }
    const id = crypto.randomUUID();
    await db.execute(
      'INSERT INTO platform_allowlist (id, entry_type, value, reason, expires_at, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, cleanType, cleanVal, cleanReason, resolvedExpiresAt, String(createdBy || 'admin').slice(0, 64), now]
    );
    return {
      id,
      entryType: cleanType,
      value: cleanVal,
      reason: cleanReason,
      expiresAt: resolvedExpiresAt,
      createdBy: String(createdBy || 'admin').slice(0, 64),
      createdAt: now
    };
  }

  async function removePlatformAllowlistEntry(id) {
    const res = await db.execute('DELETE FROM platform_allowlist WHERE id = ?', [id]);
    return res.affectedRows > 0;
  }

  async function isPlatformAllowlisted({ email = null, ip = null } = {}) {
    const now = new Date().toISOString();
    const checks = [];
    const params = [now];
    const cleanEmail = email ? String(email).trim().toLowerCase() : '';
    if (cleanEmail) {
      checks.push("(entry_type = 'email' AND value = ?)");
      params.push(cleanEmail);
      const atIdx = cleanEmail.lastIndexOf('@');
      if (atIdx !== -1) {
        const domain = cleanEmail.slice(atIdx + 1);
        const parts = domain.split('.');
        const domains = [];
        for (let i = 0; i < parts.length - 1; i++) {
          domains.push(parts.slice(i).join('.'));
        }
        if (domains.length > 0) {
          checks.push(`(entry_type = 'domain' AND value IN (${domains.map(() => '?').join(', ')}))`);
          params.push(...domains);
        }
      }
    }
    const cleanIp = ip ? String(ip).trim().replace(/^::ffff:/i, '') : '';
    if (cleanIp) {
      checks.push("(entry_type = 'ip' AND value = ?)");
      params.push(cleanIp);
    }
    if (checks.length === 0) return null;
    const row = await db.queryOne(
      `SELECT id, entry_type AS entryType, value, reason, expires_at AS expiresAt
       FROM platform_allowlist
       WHERE (expires_at IS NULL OR expires_at > ?) AND (${checks.join(' OR ')})
       LIMIT 1`,
      params
    );
    return row || null;
  }

  return {
    getAdminOverviewStats,
    listDevelopersForAdmin,
    getDeveloperDetailsForAdmin,
    setDeveloperSuspension,
    scheduleDeveloperDeletion,
    cancelDeveloperDeletion,
    permanentlyDeleteDeveloper,
    purgeDueAccountDeletions,
    adminSetApiKeyStatus,
    recordAdminAuditLog,
    listAdminAuditLogs,
    recordAbuseFlagIfNew,
    listAbuseFlags,
    resolveAbuseFlag,
    countRecentProjectsByDeveloper,
    getRecentVerificationStats,
    listPlatformAllowlist,
    addPlatformAllowlistEntry,
    removePlatformAllowlistEntry,
    isPlatformAllowlisted
  };
}

module.exports = {
  createAdminRepo
};
