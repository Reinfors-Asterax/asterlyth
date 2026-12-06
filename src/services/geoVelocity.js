const COUNTRY_CENTROIDS = {
  ID: [-2.5489, 118.0149],
  NL: [52.1326, 5.2913],
  SG: [1.3521, 103.8198],
  MY: [4.2105, 101.9758],
  US: [37.0902, -95.7129],
  GB: [55.3781, -3.4360],
  DE: [51.1657, 10.4515],
  FR: [46.2276, 2.2137],
  JP: [36.2048, 138.2529],
  AU: [-25.2744, 133.7751],
  IN: [20.5937, 78.9629],
  CN: [35.8617, 104.1954],
  KR: [35.9078, 127.7669],
  BR: [-14.2350, -51.9253],
  CA: [56.1304, -106.3468],
  TH: [15.8700, 100.9925],
  VN: [14.0583, 108.2772],
  PH: [12.8797, 121.7740],
  RU: [61.5240, 105.3188],
  AE: [23.4241, 53.8478]
};

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function evaluateGeoVelocity({ userId, countryCode, prevVerification, nowMs = Date.now() } = {}) {
  if (!userId || String(userId).startsWith('anon_')) return { flagged: false };
  if (!countryCode || !prevVerification || !prevVerification.countryCode) return { flagged: false };

  const curr = String(countryCode).trim().toUpperCase();
  const prev = String(prevVerification.countryCode).trim().toUpperCase();
  if (!curr || !prev || curr === prev) return { flagged: false };

  const c1 = COUNTRY_CENTROIDS[prev];
  const c2 = COUNTRY_CENTROIDS[curr];
  if (!c1 || !c2) return { flagged: false };

  const distanceKm = haversineKm(c1[0], c1[1], c2[0], c2[1]);
  if (distanceKm < 800) return { flagged: false };

  const prevMs = Date.parse(prevVerification.createdAt);
  if (!Number.isFinite(prevMs)) return { flagged: false };

  const elapsedMs = nowMs - prevMs;
  if (elapsedMs < 0 || elapsedMs >= 12 * 3600 * 1000) return { flagged: false };

  const elapsedHours = Math.max(elapsedMs / 3600000, 1 / 60);
  const speedKmh = distanceKm / elapsedHours;

  if (speedKmh > 900) {
    return {
      flagged: true,
      code: 'impossible_travel',
      points: 45,
      distanceKm: Math.round(distanceKm),
      speedKmh: Math.round(speedKmh),
      prevCountry: prev,
      currCountry: curr,
      label: `Impossible travel detected (${prev} -> ${curr}, ~${Math.round(distanceKm)} km in ${Math.round(elapsedMs / 60000)}m)`
    };
  }

  return { flagged: false };
}

module.exports = {
  COUNTRY_CENTROIDS,
  haversineKm,
  evaluateGeoVelocity
};
