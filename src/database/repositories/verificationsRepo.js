const crypto = require('node:crypto');

function createVerificationsRepo(db) {
  async function findCandidateRecords(siteId, excludeUserId, {
    deviceFingerprint,
    hardwareHash,
    renderHash,
    networkHash,
    serverDeviceId,
    ipAddress,
    gpuHash,
    cpuHash,
    environmentHash,
    mediaCapabilitiesHash,
    webglCaps,
    legacyIdentifiers = {}
  }) {
    const cols = `id, user_id, status, server_device_id, device_fingerprint, hardware_hash, render_hash, network_hash, gpu_hash, cpu_hash, cpu_cores, webgl_caps, environment_hash, media_capabilities_hash, ip_address, verified_at`;
    const subqueries = [];
    const params = [];

    const addIdentifierMatch = (column, value, legacyValue) => {
      const values = [...new Set([value, legacyValue].filter(Boolean))];
      if (!values.length) return;
      subqueries.push(
        `SELECT ${cols} FROM verifications WHERE site_id = ? AND user_id != ? AND ${column} IN (${values.map(() => '?').join(', ')})`
      );
      params.push(siteId, excludeUserId, ...values);
    };

    addIdentifierMatch('server_device_id', serverDeviceId, legacyIdentifiers.serverDeviceId);
    addIdentifierMatch('device_fingerprint', deviceFingerprint, legacyIdentifiers.deviceFingerprint);
    addIdentifierMatch('hardware_hash', hardwareHash);
    addIdentifierMatch('render_hash', renderHash);
    addIdentifierMatch('network_hash', networkHash);
    if (ipAddress) {
      subqueries.push(`SELECT ${cols} FROM verifications WHERE site_id = ? AND user_id != ? AND ip_address = ?`);
      params.push(siteId, excludeUserId, ipAddress);
    }
    addIdentifierMatch('gpu_hash', gpuHash, legacyIdentifiers.gpuHash);
    addIdentifierMatch('cpu_hash', cpuHash, legacyIdentifiers.cpuHash);
    addIdentifierMatch('environment_hash', environmentHash, legacyIdentifiers.environmentHash);
    addIdentifierMatch('media_capabilities_hash', mediaCapabilitiesHash, legacyIdentifiers.mediaCapabilitiesHash);
    addIdentifierMatch('webgl_caps', webglCaps, legacyIdentifiers.webglCaps);

    if (subqueries.length === 0) return [];

    if (subqueries.length === 1) {
      return db.queryAll(`${subqueries[0]} ORDER BY id DESC LIMIT 100`, params);
    }

    const unionSql = subqueries
      .map(sq => `SELECT * FROM (${sq} ORDER BY id DESC LIMIT 50) AS b`)
      .join(' UNION ALL ');
    const rows = await db.queryAll(unionSql, params);
    const byId = new Map();
    for (const row of rows) {
      if (!byId.has(row.id)) byId.set(row.id, row);
    }
    return Array.from(byId.values())
      .sort((a, b) => Number(b.id) - Number(a.id))
      .slice(0, 100);
  }

  async function resolveMatchedUserRoot(siteId, userId) {
    const startUser = String(userId || '').trim();
    if (!siteId || !startUser) return null;
    let current = startUser;
    const visited = new Set([current]);
    for (let depth = 0; depth < 100; depth += 1) {
      const row = await db.queryOne(
        `SELECT v.matched_user_id,
                EXISTS(
                  SELECT 1 FROM verifications t
                  WHERE t.site_id = ? AND t.user_id = v.matched_user_id
                ) AS target_exists
         FROM verifications v
         WHERE v.site_id = ? AND v.user_id = ? AND v.matched_user_id IS NOT NULL AND v.is_alt = 1
         ORDER BY v.id ASC
         LIMIT 1`,
        [siteId, siteId, current]
      );
      const next = row?.matched_user_id ? String(row.matched_user_id).trim() : '';
      if (!next || visited.has(next)) break;
      visited.add(next);
      current = next;
      if (!Number(row?.target_exists)) break;
    }
    return current;
  }

  async function backfillMatchedUserRoots() {
    const rows = await db.queryAll(`
      SELECT id, site_id, user_id, matched_user_id
      FROM verifications
      WHERE is_alt = 1 AND matched_user_id IS NOT NULL
      ORDER BY id ASC
    `);
    const links = new Map();
    for (const row of rows) {
      const key = `${row.site_id}\u0000${row.user_id}`;
      if (!links.has(key)) links.set(key, String(row.matched_user_id));
    }

    const updatesBySite = new Map();
    for (const row of rows) {
      const directMatch = String(row.matched_user_id);
      let rootUserId = directMatch;
      const visited = new Set([String(row.user_id)]);
      while (rootUserId && visited.size < 100) {
        if (visited.has(rootUserId)) break;
        visited.add(rootUserId);
        const nextUserId = links.get(`${row.site_id}\u0000${rootUserId}`);
        if (!nextUserId || visited.has(nextUserId)) break;
        rootUserId = nextUserId;
      }
      if (rootUserId && rootUserId !== directMatch) {
        let list = updatesBySite.get(row.site_id);
        if (!list) {
          list = [];
          updatesBySite.set(row.site_id, list);
        }
        list.push({ id: row.id, rootUserId });
      }
    }

    let updated = 0;
    const CHUNK_SIZE = 100;
    for (const [siteId, items] of updatesBySite.entries()) {
      for (let i = 0; i < items.length; i += CHUNK_SIZE) {
        const chunk = items.slice(i, i + CHUNK_SIZE);
        const caseClauses = chunk.map(() => 'WHEN ? THEN ?').join(' ');
        const caseParams = chunk.flatMap(item => [item.id, item.rootUserId]);
        const ids = chunk.map(item => item.id);
        const placeholders = ids.map(() => '?').join(', ');
        await db.execute(
          `UPDATE verifications
           SET matched_user_id = CASE id ${caseClauses} END
           WHERE site_id = ? AND id IN (${placeholders})`,
          [...caseParams, siteId, ...ids]
        );
        updated += chunk.length;
      }
    }

    return { scanned: rows.length, updated };
  }

  async function recordVerification(entry) {
    const verifiedAt = entry.verifiedAt || new Date().toISOString();
    const info = await db.execute(`
      INSERT INTO verifications (
        site_id, user_id, ip_address, ip_subnet, asn, country_code, device_fingerprint,
        hardware_hash, render_hash, network_hash,
        gpu_model, gpu_hash, cpu_hash, screen_res, cpu_cores, platform,
        audio_hash, webgl_caps, environment_hash, media_capabilities_hash,
        server_device_id, browser_signals_json, is_vpn, is_alt, is_mobile,
        matched_user_id, risk_score, risk_signals_json, status, shadow, would_decide, outcome_reason, verified_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      entry.siteId,
      entry.userId,
      entry.ipAddress,
      entry.ipSubnet || null,
      entry.asn || null,
      entry.countryCode || null,
      entry.deviceFingerprint,
      entry.hardwareHash || null,
      entry.renderHash || null,
      entry.networkHash || null,
      entry.gpuModel || null,
      entry.gpuHash || null,
      entry.cpuHash || null,
      entry.screenRes || null,
      entry.cpuCores || 0,
      entry.platform || null,
      entry.audioHash || null,
      entry.webglCaps || null,
      entry.environmentHash || null,
      entry.mediaCapabilitiesHash || null,
      entry.serverDeviceId || null,
      entry.browserSignals ? JSON.stringify(entry.browserSignals) : null,
      entry.isVpn ? 1 : 0,
      entry.isAlt ? 1 : 0,
      entry.isMobile ? 1 : 0,
      entry.isAlt ? (entry.matchedUserId || null) : null,
      entry.riskScore || 0,
      entry.riskSignals ? JSON.stringify(entry.riskSignals) : null,
      entry.status,
      entry.shadow ? 1 : 0,
      entry.wouldDecide || null,
      entry.outcomeReason || null,
      verifiedAt
    ]);

    if (typeof db.onVerificationRecorded === 'function') {
      db.onVerificationRecorded(entry.siteId);
    }

    return { id: info.insertId, verifiedAt };
  }

  async function listVerifications(siteId, { userId = null, search = null, status = null, minRiskScore = null, flag = null, from = null, to = null, limit = 50, offset = 0, beforeId = null } = {}) {
    const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 200));
    const safeOffset = Math.max(0, Number(offset) || 0);
    const cols = `id, site_id, user_id, ip_address, asn, country_code, device_fingerprint, gpu_model, screen_res, cpu_cores, platform, browser_signals_json, is_vpn, is_alt, is_mobile, matched_user_id, risk_score, risk_signals_json, status, shadow, would_decide, outcome_reason, verified_at`;
    const conditions = ['site_id = ?'];
    const params = [siteId];

    if (userId) {
      conditions.push('user_id = ?');
      params.push(String(userId));
    }
    if (search) {
      const like = `%${String(search).trim()}%`;
      conditions.push('(user_id LIKE ? OR matched_user_id LIKE ? OR ip_address LIKE ? OR device_fingerprint LIKE ?)');
      params.push(like, like, like, like);
    }
    if (status && ['passed', 'review', 'blocked'].includes(String(status))) {
      conditions.push('status = ?');
      params.push(String(status));
    }
    if (minRiskScore !== null && Number.isFinite(Number(minRiskScore))) {
      conditions.push('risk_score >= ?');
      params.push(Number(minRiskScore));
    }
    if (flag === 'vpn') conditions.push('is_vpn = 1');
    if (flag === 'alt') conditions.push('is_alt = 1');
    if (from) {
      conditions.push('verified_at >= ?');
      params.push(`${from}T00:00:00.000Z`);
    } else if (search && !to) {
      conditions.push('verified_at >= ?');
      params.push(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());
    }
    if (to) {
      conditions.push('verified_at < ?');
      params.push(`${to}T00:00:00.000Z`);
    }

    if (beforeId !== null && Number.isSafeInteger(Number(beforeId)) && Number(beforeId) > 0) {
      conditions.push('id < ?');
      params.push(Number(beforeId));
    }

    params.push(safeLimit, beforeId ? 0 : safeOffset);
    return db.queryAll(`
      SELECT ${cols}
      FROM verifications
      WHERE ${conditions.join(' AND ')}
      ORDER BY id DESC
      LIMIT ? OFFSET ?
    `, params);
  }

  async function addWhitelistEntry({ siteId, type, value, note = '' }) {
    const cleanType = String(type || '').toLowerCase();
    if (!['ip', 'device', 'user'].includes(cleanType)) {
      const err = new Error('Whitelist type must be ip, device, or user.');
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
    const cleanValue = String(value || '').trim().slice(0, 255);
    if (!cleanValue) {
      const err = new Error('Whitelist value is required.');
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
    const existing = await db.queryOne(
      'SELECT * FROM whitelists WHERE site_id = ? AND type = ? AND value = ?',
      [siteId, cleanType, cleanValue]
    );
    if (existing) return existing;

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    await db.execute(
      'INSERT INTO whitelists (id, site_id, type, value, note, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [id, siteId, cleanType, cleanValue, note ? String(note).trim().slice(0, 255) : null, createdAt]
    );
    return { id, site_id: siteId, type: cleanType, value: cleanValue, note: note || null, created_at: createdAt };
  }

  async function listWhitelistEntries(siteId) {
    return db.queryAll('SELECT * FROM whitelists WHERE site_id = ? ORDER BY created_at DESC', [siteId]);
  }

  async function removeWhitelistEntry(siteId, id) {
    const res = await db.execute('DELETE FROM whitelists WHERE id = ? AND site_id = ?', [id, siteId]);
    return res.affectedRows > 0;
  }

  async function findMatchingWhitelist(siteId, { ipAddress, deviceFingerprint, legacyDeviceFingerprint = null, userId }) {
    const checks = [];
    const params = [siteId];
    if (ipAddress) { checks.push("(type = 'ip' AND value = ?)"); params.push(ipAddress); }
    const deviceValues = [...new Set([deviceFingerprint, legacyDeviceFingerprint].filter(value => value && value !== 'unknown'))];
    if (deviceValues.length) {
      checks.push(`(type = 'device' AND value IN (${deviceValues.map(() => '?').join(', ')}))`);
      params.push(...deviceValues);
    }
    if (userId) { checks.push("(type = 'user' AND value = ?)"); params.push(userId); }
    if (!checks.length) return null;
    return db.queryOne(`SELECT * FROM whitelists WHERE site_id = ? AND (${checks.join(' OR ')}) LIMIT 1`, params);
  }

  async function updateVerificationUserId(siteId, verificationId, userId) {
    if (!siteId || !verificationId || !userId) return;
    await db.execute('UPDATE verifications SET user_id = ? WHERE id = ? AND site_id = ?', [String(userId), verificationId, siteId]);
  }

  async function deleteVerificationsByUser(siteId, ...userIdVariants) {
    const userIds = [...new Set(userIdVariants.map(v => String(v || '').trim()).filter(Boolean))];
    if (!userIds.length) return 0;
    const placeholders = userIds.map(() => '?').join(', ');
    const res = await db.execute(`DELETE FROM verifications WHERE site_id = ? AND user_id IN (${placeholders})`, [siteId, ...userIds]);
    await Promise.all([
      db.execute(`UPDATE verifications SET matched_user_id = NULL WHERE site_id = ? AND matched_user_id IN (${placeholders})`, [siteId, ...userIds]),
      db.execute(`DELETE FROM whitelists WHERE site_id = ? AND type = 'user' AND value IN (${placeholders})`, [siteId, ...userIds]),
      db.execute(`DELETE FROM verification_sessions WHERE api_key_id = ? AND external_user_id IN (${placeholders})`, [siteId, ...userIds])
    ]);
    return res.affectedRows;
  }

  async function purgeOldVerifications(siteId, retentionDays = 30) {
    const days = Math.max(1, Math.min(365, Number(retentionDays) || 30));
    const cutoff = new Date(Date.now() - days * 86_400_000).toISOString();
    const res = await db.execute('DELETE FROM verifications WHERE site_id = ? AND verified_at < ?', [siteId, cutoff]);
    return res.affectedRows;
  }

  async function purgeAllExpiredVerifications() {
    const sites = await db.queryAll('SELECT id, settings_json FROM api_keys');
    let totalPurged = 0;
    const CHUNK_SIZE = 10;
    for (let i = 0; i < sites.length; i += CHUNK_SIZE) {
      const counts = await Promise.all(
        sites.slice(i, i + CHUNK_SIZE).map(site => {
          let retentionDays = 30;
          try {
            const parsed = JSON.parse(site.settings_json || '{}');
            if (parsed.retentionDays) retentionDays = Number(parsed.retentionDays);
          } catch {}
          return purgeOldVerifications(site.id, retentionDays);
        })
      );
      for (const c of counts) totalPurged += c;
    }
    totalPurged += await purgeOldVerifications('demo', 30);
    const expiredSessions = await db.execute('DELETE FROM verification_sessions WHERE expires_at < ?', [Date.now() - 24 * 60 * 60 * 1000]);
    return { verifications: totalPurged, sessions: expiredSessions.affectedRows };
  }

  async function getSubnetAsnVelocity(siteId, { ipSubnet = null, asn = null, windowMinutes = 15 } = {}) {
    const safeMinutes = Math.max(15, Math.min(60, Number(windowMinutes) || 15));
    const cutoff = new Date(Date.now() - safeMinutes * 60_000).toISOString();
    const [subnetRow, asnRow] = await Promise.all([
      ipSubnet
        ? db.queryOne(
            'SELECT COUNT(DISTINCT user_id) AS cnt FROM verifications WHERE site_id = ? AND ip_subnet = ? AND verified_at >= ?',
            [siteId, ipSubnet, cutoff]
          )
        : Promise.resolve(null),
      asn
        ? db.queryOne(
            'SELECT COUNT(DISTINCT user_id) AS cnt FROM verifications WHERE site_id = ? AND asn = ? AND verified_at >= ?',
            [siteId, asn, cutoff]
          )
        : Promise.resolve(null)
    ]);
    return {
      subnetUsers: Number(subnetRow?.cnt || 0),
      asnUsers: Number(asnRow?.cnt || 0)
    };
  }

  async function getLatestPassedVerificationByUser(projectId, userId) {
    if (!projectId || !userId || String(userId).startsWith('anon_')) return null;
    const row = await db.queryOne(
      `SELECT country_code, asn, hardware_hash, verified_at
       FROM verifications
       WHERE site_id = ? AND user_id = ? AND status = 'passed' AND country_code IS NOT NULL AND country_code != ''
       ORDER BY verified_at DESC
       LIMIT 1`,
      [projectId, userId]
    );
    if (!row) return null;
    return {
      countryCode: row.country_code,
      asn: row.asn || null,
      hardwareHash: row.hardware_hash || null,
      createdAt: row.verified_at
    };
  }

  async function getRecentScoresForSimulation(siteId, limit = 100) {
    return db.queryAll(
      'SELECT id, user_id, risk_score, status, shadow, would_decide, verified_at FROM verifications WHERE site_id = ? ORDER BY id DESC LIMIT ?',
      [siteId, limit]
    );
  }

  async function getVerificationsSince(siteId, sinceIso, limit = 10000) {
    const safeLimit = Math.max(1, Math.min(Number(limit) || 10000, 10000));
    return db.queryAll(
      'SELECT id, user_id, risk_score, status, shadow, would_decide, is_vpn, is_mobile, risk_signals_json, verified_at FROM verifications WHERE site_id = ? AND verified_at >= ? ORDER BY id DESC LIMIT ?',
      [siteId, sinceIso, safeLimit]
    );
  }

  async function getClusterForUser(siteId, userId) {
    const seed = await db.queryOne(
      `SELECT hardware_hash, render_hash, ip_subnet
       FROM verifications
       WHERE site_id = ? AND user_id = ?
       ORDER BY id DESC
       LIMIT 1`,
      [siteId, userId]
    );
    if (!seed) return [];

    const clauses = [];
    const params = [siteId, userId];
    if (seed.hardware_hash) {
      clauses.push('hardware_hash = ?');
      params.push(seed.hardware_hash);
    }
    if (seed.render_hash) {
      clauses.push('render_hash = ?');
      params.push(seed.render_hash);
    }
    if (seed.ip_subnet) {
      clauses.push('ip_subnet = ?');
      params.push(seed.ip_subnet);
    }
    if (clauses.length === 0) return [];

    const matches = await db.queryAll(
      `SELECT user_id, risk_score, status, verified_at, hardware_hash, render_hash, ip_subnet
       FROM verifications
       WHERE site_id = ? AND user_id != ? AND (${clauses.join(' OR ')})
       ORDER BY id DESC
       LIMIT 100`,
      params
    );

    const byUser = new Map();
    for (const row of matches) {
      const matchedBy = [];
      if (seed.hardware_hash && row.hardware_hash === seed.hardware_hash) matchedBy.push('hardware_hash');
      if (seed.render_hash && row.render_hash === seed.render_hash) matchedBy.push('render_hash');
      if (seed.ip_subnet && row.ip_subnet === seed.ip_subnet) matchedBy.push('ip_subnet');

      const existing = byUser.get(row.user_id);
      if (!existing) {
        byUser.set(row.user_id, {
          userId: row.user_id,
          riskScore: Number(row.risk_score || 0),
          status: row.status,
          verifiedAt: row.verified_at,
          matchedBy
        });
      } else {
        existing.matchedBy = [...new Set([...existing.matchedBy, ...matchedBy])];
      }
    }
    return Array.from(byUser.values());
  }

  let publicStatsCache = null;

  async function getPublicStats() {
    if (publicStatsCache && Date.now() < publicStatsCache.expiresAt) {
      return publicStatsCache.value;
    }
    const row = await db.queryOne(
      `SELECT
        SUM(CASE WHEN status = 'passed' THEN 1 ELSE 0 END) AS passed,
        SUM(CASE WHEN status = 'review' THEN 1 ELSE 0 END) AS review,
        SUM(CASE WHEN status = 'blocked' THEN 1 ELSE 0 END) AS blocked
      FROM verifications`
    );
    const passed = Number(row?.passed || 0);
    const review = Number(row?.review || 0);
    const blocked = Number(row?.blocked || 0);
    const value = {
      totalVerifications: passed + review + blocked,
      passedVerifications: passed,
      reviewVerifications: review,
      blockedVerifications: blocked,
      blockedCount: blocked
    };
    publicStatsCache = { value, expiresAt: Date.now() + 30_000 };
    return value;
  }

  return {
    getPublicStats,
    findCandidateRecords,
    getRecentScoresForSimulation,
    getVerificationsSince,
    getClusterForUser,
    getLatestPassedVerificationByUser,
    getSubnetAsnVelocity,
    resolveMatchedUserRoot,
    backfillMatchedUserRoots,
    recordVerification,
    listVerifications,
    addWhitelistEntry,
    listWhitelistEntries,
    removeWhitelistEntry,
    findMatchingWhitelist,
    updateVerificationUserId,
    deleteVerificationsByUser,
    purgeOldVerifications,
    purgeAllExpiredVerifications
  };
}

module.exports = {
  createVerificationsRepo
};
