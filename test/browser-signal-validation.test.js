const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {
  expectedIntegrityHash,
  validateBrowserSignals,
  scoreCandidate,
  findHighestRisk,
  checkPowSolveTiming,
  checkTimezoneConsistency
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

  // Unrelated user with identical laptop specs on a different IP and cookie -> capped at 30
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
  assert.equal(stranger.score, 30);
  assert.ok(stranger.signals.some(s => s.label.includes('capped at 30')));

  // Same laptop specs on the same /24 subnet -> soft network-link capped at 50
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
  assert.equal(sameNet.score, 50);
  assert.ok(sameNet.signals.some(s => s.label.includes('/24')));
});

test('validateBrowserSignals flags Client Hints and Accept-Language contradictions', () => {
  const nonce = 'nonce_ch_1';
  const result = validateBrowserSignals({
    fp: 'hw_' + 'a'.repeat(20),
    gpu_hash: 'gpu_' + 'b'.repeat(16),
    cpu_hash: 'cpu_' + 'c'.repeat(16),
    env_hash: 'd'.repeat(64),
    screen: '1920x1080',
    plat: 'MacIntel',
    signal_version: '2',
    canvas_hash: 'e'.repeat(64),
    wasm_state: 'ok',
    font_profile: 'helvetica_neue',
    timing_jitter: '0.12',
    webgl_renderer: 'Apple GPU',
    webgl_extensions: 20,
    is_mobile: '0',
    tz: 'America/New_York',
    integrity_state: 'ok',
    integrity_hash: expectedIntegrityHash(nonce, 'ok')
  }, {
    nonce,
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
    clientHintUa: '"Chromium";v="120"',
    clientHintMobile: '?1',
    acceptLanguage: 'ja-JP,ja;q=0.9'
  });

  assert.equal(result.valid, true);
  assert.ok(result.riskSignals.some(s => s.code === 'client_hint_non_chromium'));
  assert.ok(result.riskSignals.some(s => s.code === 'client_hint_mobile_mismatch'));
  assert.ok(result.riskSignals.some(s => s.code === 'accept_language_tz_mismatch'));
});

test('checkPowSolveTiming flags impossible solve speed and severe core throttling', () => {
  const fast = checkPowSolveTiming({ powDifficulty: 4, powSolution: '50000', solveMs: 2, cpuCores: 8 });
  assert.equal(fast.length, 1);
  assert.equal(fast[0].code, 'pow_solve_too_fast');
  assert.equal(fast[0].points, 15);

  const throttled = checkPowSolveTiming({ powDifficulty: 2, powSolution: '12', solveMs: 15000, cpuCores: 16 });
  assert.equal(throttled.length, 1);
  assert.equal(throttled[0].code, 'pow_core_throttling');
  assert.equal(throttled[0].points, 5);
});

test('Safari Strict native noise stays well below reviewThreshold', () => {
  const nonce = 'nonce_safari_strict';
  const result = validateBrowserSignals(buildValidParams(nonce, {
    integrity_state: 'canvas_unstable,audio_unstable',
    webgl_renderer: 'Apple GPU',
    plat: 'MacIntel',
    font_profile: 'helvetica_neue'
  }), {
    nonce,
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
  });
  assert.equal(result.valid, true);
  assert.equal(result.riskScore, 0);
  assert.ok(result.riskSignals.some(s => s.code === 'canvas_randomized' && s.points === 0));
  assert.ok(result.riskSignals.some(s => s.code === 'audio_randomized' && s.points === 0));
});

test('Indonesian CGNAT same-model mobile on shared /24 subnet caps at 50', () => {
  const baseRecord = {
    user_id: 'cgnat_user_1',
    server_device_id: 'sdid_mobile_1',
    device_fingerprint: 'hw_' + '9'.repeat(20),
    gpu_hash: 'gpu_' + '8'.repeat(16),
    cpu_hash: 'cpu_' + '7'.repeat(16),
    webgl_caps: '4096_4096_1024_512',
    cpu_cores: 8,
    environment_hash: 'c'.repeat(64),
    media_capabilities_hash: 'd'.repeat(64),
    ip_address: '114.124.200.12',
    verified_at: new Date().toISOString()
  };
  const secondUser = scoreCandidate({
    serverDeviceId: 'sdid_mobile_2',
    deviceFingerprint: baseRecord.device_fingerprint,
    gpuHash: baseRecord.gpu_hash,
    cpuHash: baseRecord.cpu_hash,
    webglCaps: baseRecord.webgl_caps,
    cpu: 8,
    environmentHash: baseRecord.environment_hash,
    mediaCapabilitiesHash: baseRecord.media_capabilities_hash,
    ipAddress: '114.124.200.88'
  }, baseRecord);
  assert.equal(secondUser.score, 50);
});

test('Traveler profile timezone_ip_mismatch and languageMismatch stay below reviewThreshold', () => {
  const nonce = 'nonce_traveler';
  const sigResult = validateBrowserSignals(buildValidParams(nonce, {
    tz: 'America/New_York'
  }), {
    nonce,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    clientHintPlatform: '"Windows"',
    acceptLanguage: 'ja-JP,ja;q=0.9'
  });
  const tzIpSignals = checkTimezoneConsistency({ tz: 'America/New_York' }, { timezone: 'Asia/Tokyo' });
  const tzIpPoints = tzIpSignals.reduce((sum, s) => sum + s.points, 0);
  assert.equal(sigResult.riskScore, 5);
  assert.equal(tzIpPoints, 10);
  assert.ok(sigResult.riskScore + tzIpPoints < 40);
});

test('scoreCandidate groups compressed IPv6 /64 addresses and normalizes ::ffff: IPv4-mapped addresses', () => {
  const baseRecord = {
    user_id: 'u1',
    device_id: null,
    ip_address: '2001:db8::1',
    device_fp: null,
    canvas_hash: null,
    webgl_hash: null,
    audio_hash: null,
    screen_res: null,
    webgl_renderer: null,
    webgl_caps: null,
    cpu_cores: null,
    environment_hash: null,
    media_capabilities_hash: null
  };

  const same64 = scoreCandidate({ ipAddress: '2001:db8::2' }, baseRecord);
  const diff64 = scoreCandidate({ ipAddress: '2001:db8:0:1::1' }, baseRecord);
  assert.ok(same64.score > 0);
  assert.equal(diff64.score, 0);

  const ipv4Record = { ...baseRecord, ip_address: '::ffff:192.168.1.42' };
  const sameV4 = scoreCandidate({ ipAddress: '192.168.1.99' }, ipv4Record);
  const diffV4 = scoreCandidate({ ipAddress: '10.0.1.1' }, { ...baseRecord, ip_address: '::FFFF:10.0.0.1' });
  assert.ok(sameV4.score > 0);
  assert.equal(diffV4.score, 0);
});

test('validateBrowserSignals flags contradictory screen vs is_mobile and max_touch_points', () => {
  const nonce = 'nonce_screen_mobile';
  const desktopClaimingMobile = validateBrowserSignals(buildValidParams(nonce, {
    screen: '1920x1080',
    is_mobile: '1',
    max_touch_points: 0
  }), {
    nonce,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'
  });
  assert.ok(desktopClaimingMobile.riskSignals.some(s => s.code === 'screen_mobile_mismatch' && s.points === 15));

  const phoneClaimingDesktop = validateBrowserSignals(buildValidParams(nonce, {
    screen: '390x844',
    is_mobile: '0',
    max_touch_points: 0
  }), {
    nonce,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'
  });
  assert.ok(phoneClaimingDesktop.riskSignals.some(s => s.code === 'screen_mobile_mismatch' && s.points === 15));

  const validMobile = validateBrowserSignals(buildValidParams(nonce, {
    screen: '390x844',
    is_mobile: '1',
    max_touch_points: 5,
    plat: 'iPhone',
    webgl_renderer: 'Apple GPU',
    font_profile: 'helvetica_neue'
  }), {
    nonce,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1'
  });
  assert.ok(!validMobile.riskSignals.some(s => s.code === 'screen_mobile_mismatch'));
});
