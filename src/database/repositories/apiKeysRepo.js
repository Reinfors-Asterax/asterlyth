const crypto = require('node:crypto');
const { generateApiKey, generateSiteKey, generateWebhookSecret, parseApiKeyScopes, formatApiKeyRow } = require('../utils');

const VALID_MEMBER_ROLES = ['owner', 'developer', 'viewer'];

function createApiKeysRepo(db) {
  const KEY_CACHE_TTL_MS = 15000;
  const ANALYTICS_CACHE_TTL_MS = 30000;
  const apiKeyCache = new Map();
  const siteKeyCache = new Map();
  const idCache = new Map();
  const analyticsCache = new Map();
  const statsCache = new Map();

  function getCached(cache, key) {
    const entry = cache.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      cache.delete(key);
      return undefined;
    }
    return entry.value;
  }

  function setCached(cache, key, value, ttlMs = KEY_CACHE_TTL_MS) {
    cache.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  function invalidateApiKeyCache(id) {
    if (!id) {
      apiKeyCache.clear();
      siteKeyCache.clear();
      idCache.clear();
      return;
    }
    idCache.delete(id);
    for (const [k, entry] of apiKeyCache.entries()) {
      if (entry.value?.id === id) apiKeyCache.delete(k);
    }
    for (const [k, entry] of siteKeyCache.entries()) {
      if (entry.value?.id === id) siteKeyCache.delete(k);
    }
  }
  async function createApiKey({ siteName, webhookUrl = null, settings = {}, developerId = null, scopes = ['*'] }) {
    const id = crypto.randomUUID();
    const apiKey = generateApiKey();
    const siteKey = generateSiteKey();
    const webhookSecret = generateWebhookSecret();
    const createdAt = new Date().toISOString();
    const normalizedScopes = parseApiKeyScopes(scopes);
    const policyMode = settings?.policyMode === 'observe' ? 'observe' : 'enforce';

    await db.execute(
      'INSERT INTO api_keys (id, developer_id, site_name, api_key, site_key, webhook_url, webhook_secret, settings_json, policy_mode, scopes, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, developerId || null, String(siteName).trim(), apiKey, siteKey, webhookUrl || null, webhookSecret, JSON.stringify(settings || {}), policyMode, JSON.stringify(normalizedScopes), 'active', createdAt]
    );

    return {
      id,
      developerId: developerId || null,
      siteName: String(siteName).trim(),
      apiKey,
      siteKey,
      webhookUrl: webhookUrl || null,
      webhookSecret,
      settings: settings || {},
      policyMode,
      scopes: normalizedScopes,
      status: 'active',
      role: developerId ? 'owner' : null,
      createdAt
    };
  }

  async function findApiKey(rawKey) {
    if (!rawKey || typeof rawKey !== 'string') return null;
    const cleanKey = rawKey.trim();
    const cached = getCached(apiKeyCache, cleanKey);
    if (cached !== undefined) return cached;
    const row = await db.queryOne(
      `SELECT k.*
       FROM api_keys k
       LEFT JOIN developers d ON d.id = k.developer_id
       WHERE k.api_key = ?
         AND k.status = 'active'
         AND (d.id IS NULL OR COALESCE(d.status, 'active') = 'active')`,
      [cleanKey]
    );
    if (!row || !row.api_key) return null;
    const left = Buffer.from(String(row.api_key));
    const right = Buffer.from(cleanKey);
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
    const formatted = formatApiKeyRow(row);
    setCached(apiKeyCache, cleanKey, formatted);
    return formatted;
  }

  async function findApiKeyBySiteKey(rawSiteKey) {
    if (!rawSiteKey || typeof rawSiteKey !== 'string') return null;
    const cleanSiteKey = rawSiteKey.trim();
    const cached = getCached(siteKeyCache, cleanSiteKey);
    if (cached !== undefined) return cached;
    const row = await db.queryOne(
      `SELECT k.*
       FROM api_keys k
       LEFT JOIN developers d ON d.id = k.developer_id
       WHERE k.site_key = ?
         AND k.status = 'active'
         AND (d.id IS NULL OR COALESCE(d.status, 'active') = 'active')`,
      [cleanSiteKey]
    );
    const formatted = formatApiKeyRow(row);
    if (formatted) setCached(siteKeyCache, cleanSiteKey, formatted);
    return formatted;
  }

  async function findApiKeyById(id, options) {
    if (!options?.includeSecrets) {
      const cached = getCached(idCache, id);
      if (cached !== undefined) return cached;
    }
    const row = await db.queryOne('SELECT * FROM api_keys WHERE id = ?', [id]);
    const formatted = formatApiKeyRow(row, options);
    if (!options?.includeSecrets && formatted) {
      setCached(idCache, id, formatted);
    }
    return formatted;
  }

  async function getProjectRole(projectId, developerId) {
    if (!projectId || !developerId) return null;
    const project = await db.queryOne('SELECT developer_id FROM api_keys WHERE id = ?', [projectId]);
    if (!project) return null;
    if (project.developer_id === developerId) return 'owner';
    const member = await db.queryOne(
      'SELECT role FROM project_members WHERE project_id = ? AND developer_id = ?',
      [projectId, developerId]
    );
    return member?.role && VALID_MEMBER_ROLES.includes(member.role) ? member.role : null;
  }

  async function listProjectMembers(projectId) {
    const project = await db.queryOne(
      `SELECT k.id, k.developer_id, k.created_at, d.name, d.email
       FROM api_keys k
       LEFT JOIN developers d ON d.id = k.developer_id
       WHERE k.id = ?`,
      [projectId]
    );
    if (!project) return [];
    const members = [];
    if (project.developer_id) {
      members.push({
        id: `owner_${project.developer_id}`,
        projectId,
        developerId: project.developer_id,
        name: project.name || 'Owner',
        email: project.email || '',
        role: 'owner',
        isPrimaryOwner: true,
        createdAt: project.created_at
      });
    }
    const rows = await db.queryAll(
      `SELECT m.id, m.project_id, m.developer_id, m.role, m.created_at, d.name, d.email
       FROM project_members m
       LEFT JOIN developers d ON d.id = m.developer_id
       WHERE m.project_id = ?
       ORDER BY m.created_at ASC`,
      [projectId]
    );
    for (const r of rows) {
      if (r.developer_id === project.developer_id) continue;
      members.push({
        id: r.id,
        projectId: r.project_id,
        developerId: r.developer_id,
        name: r.name || '',
        email: r.email || '',
        role: r.role,
        isPrimaryOwner: false,
        createdAt: r.created_at
      });
    }
    return members;
  }

  async function addProjectMember(projectId, developerId, role = 'viewer') {
    const cleanRole = VALID_MEMBER_ROLES.includes(role) ? role : 'viewer';
    const project = await db.queryOne('SELECT developer_id FROM api_keys WHERE id = ?', [projectId]);
    if (!project) return null;
    if (project.developer_id === developerId) {
      const err = new Error('Project owner is already a member with owner role.');
      err.code = 'ALREADY_OWNER';
      throw err;
    }
    const existing = await db.queryOne(
      'SELECT id FROM project_members WHERE project_id = ? AND developer_id = ?',
      [projectId, developerId]
    );
    if (existing) {
      await db.execute('UPDATE project_members SET role = ? WHERE id = ?', [cleanRole, existing.id]);
      return { id: existing.id, projectId, developerId, role: cleanRole };
    }
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    await db.execute(
      'INSERT INTO project_members (id, project_id, developer_id, role, created_at) VALUES (?, ?, ?, ?, ?)',
      [id, projectId, developerId, cleanRole, createdAt]
    );
    return { id, projectId, developerId, role: cleanRole, createdAt };
  }

  async function updateProjectMemberRole(projectId, memberId, role) {
    if (!VALID_MEMBER_ROLES.includes(role)) return null;
    const existing = await db.queryOne('SELECT id FROM project_members WHERE id = ? AND project_id = ?', [memberId, projectId]);
    if (!existing) return null;
    await db.execute('UPDATE project_members SET role = ? WHERE id = ? AND project_id = ?', [role, memberId, projectId]);
    return db.queryOne('SELECT id, project_id AS projectId, developer_id AS developerId, role, created_at AS createdAt FROM project_members WHERE id = ?', [memberId]);
  }

  async function removeProjectMember(projectId, memberId) {
    const res = await db.execute('DELETE FROM project_members WHERE id = ? AND project_id = ?', [memberId, projectId]);
    return res.affectedRows > 0;
  }

  async function createProjectInvite({ projectId, email, role = 'viewer', invitedBy = null, ttlHours = 72 }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanRole = VALID_MEMBER_ROLES.includes(role) ? role : 'viewer';
    const token = crypto.randomBytes(24).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const id = crypto.randomUUID();
    const now = new Date();
    const createdAt = now.toISOString();
    const expiresAt = new Date(now.getTime() + Math.max(1, Number(ttlHours) || 72) * 3600_000).toISOString();

    await db.execute(
      'INSERT INTO project_invites (id, project_id, email, role, token_hash, invited_by, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [id, projectId, cleanEmail, cleanRole, tokenHash, invitedBy || null, expiresAt, createdAt]
    );
    return { id, projectId, email: cleanEmail, role: cleanRole, token, expiresAt, createdAt };
  }

  async function findValidProjectInvite(token) {
    const cleanToken = String(token || '').trim();
    if (!cleanToken) return null;
    const tokenHash = crypto.createHash('sha256').update(cleanToken).digest('hex');
    const now = new Date().toISOString();
    const row = await db.queryOne(
      `SELECT id, project_id AS projectId, email, role, invited_by AS invitedBy, expires_at AS expiresAt, created_at AS createdAt
       FROM project_invites
       WHERE token_hash = ? AND accepted_at IS NULL AND expires_at > ?
       LIMIT 1`,
      [tokenHash, now]
    );
    return row || null;
  }

  async function acceptProjectInvite(token, developerId) {
    const invite = await findValidProjectInvite(token);
    if (!invite) return null;
    await addProjectMember(invite.projectId, developerId, invite.role).catch(err => {
      if (err.code !== 'ALREADY_OWNER') throw err;
    });
    await db.execute('UPDATE project_invites SET accepted_at = ? WHERE id = ?', [new Date().toISOString(), invite.id]);
    return invite;
  }

  async function listApiKeysByDeveloper(developerId) {
    const rows = await db.queryAll(
      `SELECT k.*,
        CASE WHEN k.developer_id = ? THEN 'owner' ELSE pm.role END AS member_role
       FROM api_keys k
       LEFT JOIN project_members pm ON pm.project_id = k.id AND pm.developer_id = ?
       WHERE k.developer_id = ? OR pm.developer_id = ?
       ORDER BY k.created_at DESC`,
      [developerId, developerId, developerId, developerId]
    );
    return rows.map(r => formatApiKeyRow(r));
  }

  async function updateApiKeyProject(id, developerId, { siteName, webhookUrl, settings, status, scopes }) {
    const role = await getProjectRole(id, developerId);
    if (!role || (role !== 'owner' && role !== 'developer')) return null;
    const existing = await db.queryOne('SELECT * FROM api_keys WHERE id = ?', [id]);
    if (!existing) return null;

    const nextSiteName = siteName !== undefined ? String(siteName).trim().slice(0, 100) : existing.site_name;
    const nextWebhookUrl = webhookUrl !== undefined ? (webhookUrl ? String(webhookUrl).trim().slice(0, 500) : null) : existing.webhook_url;
    const nextSettings = settings !== undefined ? JSON.stringify(settings || {}) : existing.settings_json;
    const nextPolicyMode = settings !== undefined
      ? (settings?.policyMode === 'observe' ? 'observe' : 'enforce')
      : (existing.policy_mode === 'observe' ? 'observe' : 'enforce');
    const nextScopes = scopes !== undefined ? JSON.stringify(parseApiKeyScopes(scopes)) : existing.scopes;
    const nextStatus = status !== undefined && ['active', 'revoked'].includes(status) ? status : existing.status;
    if (nextStatus === 'active' && existing.revoked_by === 'admin') {
      const err = new Error('This API key was revoked by an administrator and cannot be re-activated.');
      err.code = 'ADMIN_REVOKED';
      throw err;
    }

    await db.execute(
      'UPDATE api_keys SET site_name = ?, webhook_url = ?, settings_json = ?, policy_mode = ?, scopes = ?, status = ? WHERE id = ?',
      [nextSiteName, nextWebhookUrl, nextSettings, nextPolicyMode, nextScopes, nextStatus, id]
    );
    invalidateApiKeyCache(id);

    const updated = await findApiKeyById(id);
    return updated ? { ...updated, role } : null;
  }

  async function rotateApiKey(id, developerId) {
    const role = await getProjectRole(id, developerId);
    if (role !== 'owner') return null;
    const existing = await db.queryOne('SELECT * FROM api_keys WHERE id = ?', [id]);
    if (!existing) return null;
    const nextKey = generateApiKey();
    await db.execute('UPDATE api_keys SET api_key = ? WHERE id = ?', [nextKey, id]);
    invalidateApiKeyCache(id);
    const updated = await findApiKeyById(id);
    return updated ? { ...updated, apiKey: nextKey, role } : null;
  }

  async function rotateWebhookSecret(id, developerId) {
    const role = await getProjectRole(id, developerId);
    if (role !== 'owner') return null;
    const existing = await db.queryOne('SELECT * FROM api_keys WHERE id = ?', [id]);
    if (!existing) return null;
    const nextSecret = generateWebhookSecret();
    await db.execute('UPDATE api_keys SET webhook_secret = ? WHERE id = ?', [nextSecret, id]);
    invalidateApiKeyCache(id);
    const updated = await findApiKeyById(id);
    return updated ? { ...updated, webhookSecret: nextSecret, role } : null;
  }

  async function deleteApiKeyProject(id, developerId) {
    const role = await getProjectRole(id, developerId);
    if (role !== 'owner') return false;
    const existing = await db.queryOne('SELECT id FROM api_keys WHERE id = ?', [id]);
    if (!existing) return false;
    await db.execute('DELETE FROM project_members WHERE project_id = ?', [id]);
    await db.execute('DELETE FROM verifications WHERE site_id = ?', [id]);
    await db.execute('DELETE FROM whitelists WHERE site_id = ?', [id]);
    const res = await db.execute('DELETE FROM api_keys WHERE id = ?', [id]);
    invalidateApiKeyCache(id);
    return res.affectedRows > 0;
  }

  async function getDailyAnalytics(siteId, days = 7) {
    const safeDays = Math.max(1, Math.min(Number(days) || 7, 90));
    const cacheKey = `${siteId}:${safeDays}`;
    const cached = getCached(analyticsCache, cacheKey);
    if (cached !== undefined) return cached;

    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - (safeDays - 1));
    const cutoffIso = start.toISOString();

    const rows = await db.queryAll(`
      SELECT
        SUBSTR(verified_at, 1, 10) AS day,
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'passed' THEN 1 ELSE 0 END) AS passed,
        SUM(CASE WHEN status = 'review' THEN 1 ELSE 0 END) AS review,
        SUM(CASE WHEN status = 'blocked' THEN 1 ELSE 0 END) AS blocked,
        ROUND(AVG(risk_score), 1) AS avgRiskScore
      FROM verifications
      WHERE site_id = ? AND verified_at >= ?
      GROUP BY SUBSTR(verified_at, 1, 10)
      ORDER BY day ASC
    `, [siteId, cutoffIso]);

    const byDay = new Map(rows.map(r => [String(r.day), r]));
    const series = [];
    for (let i = 0; i < safeDays; i += 1) {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i);
      const isoDay = d.toISOString().slice(0, 10);
      const hit = byDay.get(isoDay);
      series.push({
        date: isoDay,
        label: safeDays <= 7
          ? d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }).slice(0, 2)
          : isoDay.slice(5),
        total: Number(hit?.total || 0),
        passed: Number(hit?.passed || 0),
        review: Number(hit?.review || 0),
        blocked: Number(hit?.blocked || 0),
        avgRiskScore: Number(hit?.avgRiskScore || 0)
      });
    }
    setCached(analyticsCache, cacheKey, series, ANALYTICS_CACHE_TTL_MS);
    return series;
  }

  async function getSiteStats(siteId) {
    const cached = getCached(statsCache, siteId);
    if (cached !== undefined) return cached;

    const row = await db.queryOne(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'passed' THEN 1 ELSE 0 END) AS passed,
        SUM(CASE WHEN status = 'review' THEN 1 ELSE 0 END) AS review,
        SUM(CASE WHEN status = 'blocked' THEN 1 ELSE 0 END) AS blocked,
        SUM(CASE WHEN is_vpn = 1 THEN 1 ELSE 0 END) AS vpnCount,
        SUM(CASE WHEN is_alt = 1 THEN 1 ELSE 0 END) AS altCount,
        ROUND(AVG(risk_score), 1) AS avgRiskScore
      FROM verifications
      WHERE site_id = ?
    `, [siteId]);

    const result = {
      total: Number(row?.total || 0),
      passed: Number(row?.passed || 0),
      review: Number(row?.review || 0),
      blocked: Number(row?.blocked || 0),
      vpnCount: Number(row?.vpnCount || 0),
      altCount: Number(row?.altCount || 0),
      avgRiskScore: Number(row?.avgRiskScore || 0)
    };
    setCached(statsCache, siteId, result, ANALYTICS_CACHE_TTL_MS);
    return result;
  }

  return {
    createApiKey,
    findApiKey,
    findApiKeyBySiteKey,
    findApiKeyById,
    listApiKeysByDeveloper,
    getProjectRole,
    listProjectMembers,
    addProjectMember,
    updateProjectMemberRole,
    removeProjectMember,
    createProjectInvite,
    findValidProjectInvite,
    acceptProjectInvite,
    updateApiKeyProject,
    rotateApiKey,
    rotateWebhookSecret,
    deleteApiKeyProject,
    getDailyAnalytics,
    getSiteStats,
    invalidateApiKeyCache
  };
}

module.exports = {
  createApiKeysRepo
};
