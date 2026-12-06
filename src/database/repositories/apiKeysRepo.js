const crypto = require('node:crypto');
const { generateApiKey, generateSiteKey, generateWebhookSecret, formatApiKeyRow } = require('../utils');

function createApiKeysRepo(db) {
  async function createApiKey({ siteName, webhookUrl = null, settings = {}, developerId = null }) {
    const id = crypto.randomUUID();
    const apiKey = generateApiKey();
    const siteKey = generateSiteKey();
    const webhookSecret = generateWebhookSecret();
    const createdAt = new Date().toISOString();

    await db.execute(
      'INSERT INTO api_keys (id, developer_id, site_name, api_key, site_key, webhook_url, webhook_secret, settings_json, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, developerId || null, String(siteName).trim(), apiKey, siteKey, webhookUrl || null, webhookSecret, JSON.stringify(settings || {}), 'active', createdAt]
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
      status: 'active',
      createdAt
    };
  }

  async function findApiKey(rawKey) {
    if (!rawKey || typeof rawKey !== 'string') return null;
    const cleanKey = rawKey.trim();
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
    return formatApiKeyRow(row);
  }

  async function findApiKeyBySiteKey(rawSiteKey) {
    if (!rawSiteKey || typeof rawSiteKey !== 'string') return null;
    const row = await db.queryOne(
      `SELECT k.*
       FROM api_keys k
       LEFT JOIN developers d ON d.id = k.developer_id
       WHERE k.site_key = ?
         AND k.status = 'active'
         AND (d.id IS NULL OR COALESCE(d.status, 'active') = 'active')`,
      [rawSiteKey.trim()]
    );
    return formatApiKeyRow(row);
  }

  async function findApiKeyById(id, options) {
    const row = await db.queryOne('SELECT * FROM api_keys WHERE id = ?', [id]);
    return formatApiKeyRow(row, options);
  }

  async function listApiKeysByDeveloper(developerId) {
    const rows = await db.queryAll('SELECT * FROM api_keys WHERE developer_id = ? ORDER BY created_at DESC', [developerId]);
    return rows.map(formatApiKeyRow);
  }

  async function updateApiKeyProject(id, developerId, { siteName, webhookUrl, settings, status }) {
    const existing = await db.queryOne('SELECT * FROM api_keys WHERE id = ? AND developer_id = ?', [id, developerId]);
    if (!existing) return null;

    const nextSiteName = siteName !== undefined ? String(siteName).trim().slice(0, 100) : existing.site_name;
    const nextWebhookUrl = webhookUrl !== undefined ? (webhookUrl ? String(webhookUrl).trim().slice(0, 500) : null) : existing.webhook_url;
    const nextSettings = settings !== undefined ? JSON.stringify(settings || {}) : existing.settings_json;
    const nextStatus = status !== undefined && ['active', 'revoked'].includes(status) ? status : existing.status;
    if (nextStatus === 'active' && existing.revoked_by === 'admin') {
      const err = new Error('This API key was revoked by an administrator and cannot be re-activated.');
      err.code = 'ADMIN_REVOKED';
      throw err;
    }

    await db.execute(
      'UPDATE api_keys SET site_name = ?, webhook_url = ?, settings_json = ?, status = ? WHERE id = ? AND developer_id = ?',
      [nextSiteName, nextWebhookUrl, nextSettings, nextStatus, id, developerId]
    );

    return findApiKeyById(id);
  }

  async function rotateApiKey(id, developerId) {
    const existing = await db.queryOne('SELECT * FROM api_keys WHERE id = ? AND developer_id = ?', [id, developerId]);
    if (!existing) return null;
    const nextKey = generateApiKey();
    await db.execute('UPDATE api_keys SET api_key = ? WHERE id = ? AND developer_id = ?', [nextKey, id, developerId]);
    const updated = await findApiKeyById(id);
    return updated ? { ...updated, apiKey: nextKey } : null;
  }

  async function rotateWebhookSecret(id, developerId) {
    const existing = await db.queryOne('SELECT * FROM api_keys WHERE id = ? AND developer_id = ?', [id, developerId]);
    if (!existing) return null;
    const nextSecret = generateWebhookSecret();
    await db.execute('UPDATE api_keys SET webhook_secret = ? WHERE id = ? AND developer_id = ?', [nextSecret, id, developerId]);
    const updated = await findApiKeyById(id);
    return updated ? { ...updated, webhookSecret: nextSecret } : null;
  }

  async function deleteApiKeyProject(id, developerId) {
    const existing = await db.queryOne('SELECT id FROM api_keys WHERE id = ? AND developer_id = ?', [id, developerId]);
    if (!existing) return false;
    await db.execute('DELETE FROM verifications WHERE site_id = ?', [id]);
    await db.execute('DELETE FROM whitelists WHERE site_id = ?', [id]);
    const res = await db.execute('DELETE FROM api_keys WHERE id = ? AND developer_id = ?', [id, developerId]);
    return res.affectedRows > 0;
  }

  async function getDailyAnalytics(siteId, days = 7) {
    const safeDays = Math.max(1, Math.min(Number(days) || 7, 90));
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
    return series;
  }

  async function getSiteStats(siteId) {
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

    return {
      total: Number(row?.total || 0),
      passed: Number(row?.passed || 0),
      review: Number(row?.review || 0),
      blocked: Number(row?.blocked || 0),
      vpnCount: Number(row?.vpnCount || 0),
      altCount: Number(row?.altCount || 0),
      avgRiskScore: Number(row?.avgRiskScore || 0)
    };
  }

  return {
    createApiKey,
    findApiKey,
    findApiKeyBySiteKey,
    findApiKeyById,
    listApiKeysByDeveloper,
    updateApiKeyProject,
    rotateApiKey,
    rotateWebhookSecret,
    deleteApiKeyProject,
    getDailyAnalytics,
    getSiteStats
  };
}

module.exports = {
  createApiKeysRepo
};
