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
  AE: [23.4241, 53.8478],
  AR: [-38.4161, -63.6167],
  AT: [47.5162, 14.5501],
  BD: [23.6850, 90.3563],
  BE: [50.5039, 4.4699],
  BG: [42.7339, 25.4858],
  CH: [46.8182, 8.2275],
  CL: [-35.6751, -71.5430],
  CO: [4.5709, -74.2973],
  CZ: [49.8175, 15.4730],
  DK: [56.2639, 9.5018],
  EG: [26.8206, 30.8025],
  ES: [40.4637, -3.7492],
  FI: [61.9241, 25.7482],
  GR: [39.0742, 21.8243],
  HK: [22.3193, 114.1694],
  HU: [47.1625, 19.5033],
  IE: [53.4129, -8.2439],
  IL: [31.0461, 34.8516],
  IT: [41.8719, 12.5674],
  KE: [-0.0236, 37.9062],
  MA: [31.7917, -7.0926],
  MX: [23.6345, -102.5528],
  NG: [9.0820, 8.6753],
  NO: [60.4720, 8.4689],
  NZ: [-40.9006, 174.8860],
  PK: [30.3753, 69.3451],
  PE: [-9.1900, -75.0152],
  PL: [51.9194, 19.1451],
  PT: [39.3999, -8.2245],
  RO: [45.9432, 24.9668],
  SA: [23.8859, 45.0792],
  SE: [60.1282, 18.6435],
  TR: [38.9637, 35.2433],
  TW: [23.6978, 120.9605],
  UA: [48.3794, 31.1656],
  ZA: [-30.5595, 22.9375]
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
