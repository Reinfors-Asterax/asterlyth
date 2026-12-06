const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateGeoVelocity } = require('../src/services/geoVelocity');

test('Jakarta (ID) -> Amsterdam (NL) in 15 mins flags impossible_travel', () => {
  const nowMs = Date.now();
  const prevCreatedAt = new Date(nowMs - 15 * 60_000).toISOString();
  const res = evaluateGeoVelocity({
    userId: 'user_123',
    countryCode: 'NL',
    prevVerification: { countryCode: 'ID', createdAt: prevCreatedAt },
    nowMs
  });
  assert.equal(res.flagged, true);
  assert.equal(res.code, 'impossible_travel');
  assert.ok(res.points > 0);
  assert.ok(res.speedKmh > 900);
});

test('Jakarta -> Surabaya (same country ID -> ID) does NOT flag', () => {
  const nowMs = Date.now();
  const prevCreatedAt = new Date(nowMs - 10 * 60_000).toISOString();
  const res = evaluateGeoVelocity({
    userId: 'user_123',
    countryCode: 'ID',
    prevVerification: { countryCode: 'ID', createdAt: prevCreatedAt },
    nowMs
  });
  assert.equal(res.flagged, false);
});

test('Singapore (SG) -> Batam / Indonesia (< 800 km) or nearby SG -> MY (< 800 km) does NOT flag', () => {
  const nowMs = Date.now();
  const prevCreatedAt = new Date(nowMs - 5 * 60_000).toISOString();
  const res = evaluateGeoVelocity({
    userId: 'user_123',
    countryCode: 'MY',
    prevVerification: { countryCode: 'SG', createdAt: prevCreatedAt },
    nowMs
  });
  assert.equal(res.flagged, false);
});

test('Jakarta (ID) -> Amsterdam (NL) after 16 hours does NOT flag', () => {
  const nowMs = Date.now();
  const prevCreatedAt = new Date(nowMs - 16 * 3600_000).toISOString();
  const res = evaluateGeoVelocity({
    userId: 'user_123',
    countryCode: 'NL',
    prevVerification: { countryCode: 'ID', createdAt: prevCreatedAt },
    nowMs
  });
  assert.equal(res.flagged, false);
});

test('anon_ userId is skipped', () => {
  const nowMs = Date.now();
  const prevCreatedAt = new Date(nowMs - 15 * 60_000).toISOString();
  const res = evaluateGeoVelocity({
    userId: 'anon_abc123',
    countryCode: 'NL',
    prevVerification: { countryCode: 'ID', createdAt: prevCreatedAt },
    nowMs
  });
  assert.equal(res.flagged, false);
});
