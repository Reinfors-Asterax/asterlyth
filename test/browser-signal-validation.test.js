const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {
  expectedIntegrityHash,
  validateBrowserSignals,
  scoreCandidate,
  findHighestRisk
} = require('../src/services/browserSignalValidation');

function buildValidParams(nonce, overrides = {}) {
  const state = overrides.integrity_state ?? 'ok';
  return {
    fp: 'hw_' + 'a'.repeat(20),
    gpu_hash: 'gpu_' + 'b'.repeat(16),
    cpu_hash: 'cpu_' + 'c'.repeat(16),
    env_hash: 'd'.repeat(64),
    media_hash: 'e'.repeat(64),
    screen: '1920x1080',
    signal_version: '2',
    canvas_hash: 'f'.repeat(64),
    wasm_state: 'ok',
    font_profile: 'segoe_ui,calibri',
    timing_jitter: '0.1200',
    webgl_renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)',
    webgl_extensions: 28,
    plat: 'Win32',
    integrity_state: state,
    integrity_hash: expectedIntegrityHash(nonce, state),
    ...overrides
  };
}

test('validateBrowserSignals accepts valid desktop signals with 0 risk', () => {
  const nonce = 'test-nonce-123';
  const result = validateBrowserSignals(buildValidParams(nonce), {
    nonce,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    clientHintPlatform: '"Windows"'
  });
  assert.equal(result.valid, true);
  assert.equal(result.riskScore, 0);
  assert.deepEqual(result.reasons, []);
});

test('validateBrowserSignals rejects invalid integrity hash', () => {
  const nonce = 'test-nonce-123';
  const result = validateBrowserSignals(buildValidParams(nonce, { integrity_hash: 'bad' }), {
    nonce,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
  });
  assert.equal(result.valid, false);
  assert.ok(result.reasons.includes('integrity_challenge_invalid'));
});

test('validateBrowserSignals flags OS/renderer mismatch and software GPU', () => {
  const nonce = 'test-nonce-456';
  const result = validateBrowserSignals(buildValidParams(nonce, {
    webgl_renderer: 'Apple GPU Metal',
    plat: 'Win32'
  }), {
    nonce,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
  });
  assert.equal(result.valid, true);
  assert.ok(result.riskScore >= 25);
  assert.ok(result.riskSignals.some(s => s.code === 'renderer_os_mismatch'));
});

test('scoreCandidate & findHighestRisk score matching device and IP', () => {
  const current = {
    serverDeviceId: 'sdid_1',
    deviceFingerprint: 'hw_' + '1'.repeat(20),
    gpuHash: 'gpu_' + '2'.repeat(16),
    cpuHash: 'cpu_' + '3'.repeat(16),
    webglCaps: '16384_16384_4096_1024',
    cpu: 16,
    environmentHash: 'a'.repeat(64),
    mediaCapabilitiesHash: 'b'.repeat(64),
    ipAddress: '203.0.113.10'
  };

  const match = findHighestRisk(current, [{
    user_id: 'other_user',
    server_device_id: 'sdid_1',
    device_fingerprint: 'hw_' + '1'.repeat(20),
    gpu_hash: 'gpu_' + '2'.repeat(16),
    cpu_hash: 'cpu_' + '3'.repeat(16),
    webgl_caps: '16384_16384_4096_1024',
    cpu_cores: 16,
    environment_hash: 'a'.repeat(64),
    media_capabilities_hash: 'b'.repeat(64),
    ip_address: '203.0.113.10',
    verified_at: new Date().toISOString()
  }]);

  assert.ok(match);
  assert.equal(match.score, 100);
  assert.equal(match.record.user_id, 'other_user');
});

test('scoreCandidate caps hardware-only matches from unrelated IPs/cookies but scores same /24 subnet', () => {
  const baseRecord = {
    user_id: 'other_user',
    server_device_id: 'sdid_other',
    device_fingerprint: 'hw_' + '1'.repeat(20),
    gpu_hash: 'gpu_' + '2'.repeat(16),
    cpu_hash: 'cpu_' + '3'.repeat(16),
    webgl_caps: '16384_16384_4096_1024',
    cpu_cores: 16,
    environment_hash: 'a'.repeat(64),
    media_capabilities_hash: 'b'.repeat(64),
    ip_address: '203.0.113.10',
    verified_at: new Date().toISOString()
  };

  // Unrelated user with identical laptop specs on a different IP and cookie -> capped at 45
  const stranger = scoreCandidate({
    serverDeviceId: 'sdid_stranger',
    deviceFingerprint: baseRecord.device_fingerprint,
    gpuHash: baseRecord.gpu_hash,
    cpuHash: baseRecord.cpu_hash,
    webglCaps: baseRecord.webgl_caps,
    cpu: 16,
    environmentHash: baseRecord.environment_hash,
    mediaCapabilitiesHash: baseRecord.media_capabilities_hash,
    ipAddress: '198.51.100.77'
  }, baseRecord);
  assert.equal(stranger.score, 45);
  assert.ok(stranger.signals.some(s => s.label.includes('capped')));

  // Same laptop specs on the same /24 subnet -> strong link, full score (not capped)
  const sameNet = scoreCandidate({
    serverDeviceId: 'sdid_cleared',
    deviceFingerprint: baseRecord.device_fingerprint,
    gpuHash: baseRecord.gpu_hash,
    cpuHash: baseRecord.cpu_hash,
    webglCaps: baseRecord.webgl_caps,
    cpu: 16,
    environmentHash: baseRecord.environment_hash,
    mediaCapabilitiesHash: baseRecord.media_capabilities_hash,
    ipAddress: '203.0.113.99'
  }, baseRecord);
  assert.equal(sameNet.score, 100);
  assert.ok(sameNet.signals.some(s => s.label.includes('/24')));
});
