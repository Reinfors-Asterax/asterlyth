const test = require('node:test');
const assert = require('node:assert/strict');
const { createDatabase } = require('../src/database/db');
const { scoreCandidate, findHighestRisk, selectAnchorMatch } = require('../src/services/browserSignalValidation');

const current = { serverDeviceId: 'dev-1', ipAddress: '10.0.0.1', cpu: 8 };
const rec = (over) => ({ id: 1, user_id: 'u', status: 'passed', server_device_id: 'dev-1', ip_address: '10.0.0.1', verified_at: new Date().toISOString(), ...over });

test('review and step_up records are never selected as anchors', () => {
  const candidates = [rec({ user_id: 'r', status: 'review' }), rec({ user_id: 's', status: 'step_up' })];
  const highest = findHighestRisk(current, candidates);
  assert.equal(selectAnchorMatch(current, candidates, highest), null);
});

test('non-blocked passed account wins over a blocked alt', () => {
  const candidates = [
    rec({ id: 3, user_id: 'blocked-alt', status: 'blocked' }),
    rec({ id: 1, user_id: 'root', status: 'passed' })
  ];
  const highest = findHighestRisk(current, candidates);
  const anchor = selectAnchorMatch(current, candidates, highest);
  assert.equal(anchor.record.user_id, 'root');
});

test('passive hardware and shared IP signals are not a strong link', () => {
  const r = scoreCandidate({ ipAddress: '10.0.0.1', cpu: 8, gpuHash: 'g', cpuHash: 'c', environmentHash: 'e' },
    { ip_address: '10.0.0.1', gpu_hash: 'g', cpu_hash: 'c', environment_hash: 'e', cpu_cores: 8, verified_at: new Date().toISOString() });
  assert.equal(r.strong, false);
  assert.equal(scoreCandidate(current, rec({})).strong, true);
});

test('same fingerprint on different IPs without renderHash is not strong', () => {
  const r = scoreCandidate({ deviceFingerprint: 'fp', ipAddress: '8.8.8.8' },
    { device_fingerprint: 'fp', ip_address: '1.1.1.1', verified_at: new Date().toISOString() });
  assert.equal(r.strong, false);
  assert.ok(r.score >= 30);
});

test('same fingerprint on same IP or /24 without renderHash is strong unless VPN', () => {
  const rec2 = { device_fingerprint: 'fp', ip_address: '1.1.1.1', verified_at: '2020-01-01T00:00:00Z' };
  assert.equal(scoreCandidate({ deviceFingerprint: 'fp', ipAddress: '1.1.1.1' }, rec2).strong, true);
  assert.equal(scoreCandidate({ deviceFingerprint: 'fp', ipAddress: '1.1.1.9' }, rec2).strong, true);
  assert.equal(scoreCandidate({ deviceFingerprint: 'fp', ipAddress: '1.1.1.9', isVpn: true }, rec2).strong, false);
});

test('resolveMatchedUserRoot walks to external root and prefers earliest row', async () => {
  const db = createDatabase(':memory:');
  try {
    await db.ready;
    const base = { siteId: 's1', ipAddress: '1.1.1.1', deviceFingerprint: 'f', status: 'blocked', isAlt: true };
    await db.recordVerification({ ...base, userId: 'alt', matchedUserId: 'usr_external' });
    assert.equal(await db.resolveMatchedUserRoot('s1', 'alt'), 'usr_external');
  } finally {
    db.close();
  }
});

test('recordVerification never persists matched_user_id when is_alt is false', async () => {
  const db = createDatabase(':memory:');
  try {
    await db.ready;
    await db.recordVerification({ siteId: 's1', userId: 'a', ipAddress: '1.1.1.1', deviceFingerprint: 'f', status: 'passed', isAlt: false, matchedUserId: 'other' });
    await db.recordVerification({ siteId: 's1', userId: 'b', ipAddress: '1.1.1.1', deviceFingerprint: 'f', status: 'blocked', isAlt: true, matchedUserId: 'other' });
    const rows = await db.listVerifications('s1', { limit: 10 });
    assert.equal(rows.find(r => r.user_id === 'a').matched_user_id, null);
    assert.equal(rows.find(r => r.user_id === 'b').matched_user_id, 'other');
  } finally {
    db.close();
  }
});
