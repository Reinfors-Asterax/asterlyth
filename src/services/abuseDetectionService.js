function createAbuseDetectionService({ db }) {
  const FIFTEEN_MIN_MS = 15 * 60 * 1000;
  const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

  // In-memory 15-minute sliding window for invalid PoW / malformed gateway attempts per developer
  const invalidPowBuckets = new Map();
  // Throttle DB anomaly checks to at most once every 20 verifications per site
  const anomalyCheckCounter = new Map();

  function pruneWindow(timestamps, cutoff) {
    while (timestamps.length > 0 && timestamps[0] < cutoff) {
      timestamps.shift();
    }
  }

  async function recordInvalidPowAttempt({ developerId, siteId = null } = {}) {
    if (!developerId || !db?.recordAbuseFlagIfNew) return null;
    try {
      const now = Date.now();
      const cutoff = now - FIFTEEN_MIN_MS;
      let bucket = invalidPowBuckets.get(developerId);
      if (!bucket) {
        bucket = [];
        invalidPowBuckets.set(developerId, bucket);
      }
      bucket.push(now);
      pruneWindow(bucket, cutoff);

      if (bucket.length >= 50) {
        return await db.recordAbuseFlagIfNew({
          developerId,
          siteId,
          flagType: 'invalid_pow_flood',
          severity: 'high',
          evidence: {
            attempts15m: bucket.length,
            windowMinutes: 15,
            reason: 'High rate of invalid PoW or malformed gateway attempts'
          }
        });
      }
      return null;
    } catch {
      return null;
    }
  }

  async function checkBlockAnomaly({ developerId, siteId, force = false } = {}) {
    if (!developerId || !siteId || !db?.recordAbuseFlagIfNew || !db?.getRecentVerificationStats) return null;
    try {
      if (!force) {
        const nextCount = (anomalyCheckCounter.get(siteId) || 0) + 1;
        anomalyCheckCounter.set(siteId, nextCount);
        if (nextCount % 20 !== 0) return null;
      }

      const cutoffIso = new Date(Date.now() - FIFTEEN_MIN_MS).toISOString();
      const { total, blocked } = await db.getRecentVerificationStats(siteId, cutoffIso);
      if (total >= 200 && blocked / total >= 0.9) {
        return await db.recordAbuseFlagIfNew({
          developerId,
          siteId,
          flagType: 'extreme_block_anomaly',
          severity: 'high',
          evidence: {
            total15m: total,
            blocked15m: blocked,
            blockRate: Number((blocked / total).toFixed(4)),
            windowMinutes: 15,
            reason: 'Extreme block rate (>=90% on >=200 verifications in 15m)'
          }
        });
      }
      return null;
    } catch {
      return null;
    }
  }

  async function checkProjectChurn({ developerId, siteId = null } = {}) {
    if (!developerId || !db?.recordAbuseFlagIfNew || !db?.countRecentProjectsByDeveloper) return null;
    try {
      const cutoffIso = new Date(Date.now() - TWENTY_FOUR_HOURS_MS).toISOString();
      const cnt = await db.countRecentProjectsByDeveloper(developerId, cutoffIso);
      if (cnt >= 8) {
        return await db.recordAbuseFlagIfNew({
          developerId,
          siteId,
          flagType: 'project_churn',
          severity: 'medium',
          evidence: {
            projectsCreated24h: cnt,
            windowHours: 24,
            reason: 'Rapid project creation (>=8 projects in 24h)'
          }
        });
      }
      return null;
    } catch {
      return null;
    }
  }

  return {
    recordInvalidPowAttempt,
    checkBlockAnomaly,
    checkProjectChurn
  };
}

module.exports = {
  createAbuseDetectionService
};
