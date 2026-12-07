const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createVerificationService } = require('../src/services/verificationService');
const { expectedIntegrityHash } = require('../src/services/browserSignalValidation');

function solvePow(challenge, difficulty = 4) {
  const prefix = '0'.repeat(difficulty);
  for (let i = 0; ; i++) {
    const sol = String(i);
    const hash = crypto.createHash('sha256').update(`${challenge}:${sol}`).digest('hex');
    if (hash.startsWith(prefix)) return sol;
  }
}

function buildMockDb(candidates = [], onRecord = null) {
  return {
    consumeNonceOnce: async () => true,
    findApiKeyById: async () => ({
      id: 'site_1',
      siteName: 'Test Site',
      settings: { blockThreshold: 70, reviewThreshold: 40 }
    }),
    findMatchingWhitelist: async () => null,
    findCandidateRecords: async (_siteId, _userId, hashes) => candidates.map(c => ({
      ...c,
      device_fingerprint: hashes.deviceFingerprint,
      hardware_hash: hashes.hardwareHash,
      server_device_id: hashes.serverDeviceId
    })),
    recordVerification: async entry => {
      if (onRecord) onRecord(entry);
      return { id: 1, ...entry };
    },
    updateSessionResult: async () => true
  };
}

function buildValidSignals(nonce) {
  const h = s => crypto.createHash('sha256').update(s).digest('hex');
  return {
    csrf_nonce: nonce,
    fp: 'hw_' + 'a'.repeat(20),
    gpu: 'ANGLE (Intel, Intel(R) UHD Graphics 630, Direct3D11)',
    gpu_hash: 'gpu_' + 'b'.repeat(16),
    cpu_hash: 'cpu_' + 'c'.repeat(16),
    screen: '1920x1080',
    cpu: 8,
    plat: 'Win32',
    audio: 'audio_123',
    gl: 'gl_123',
    env_hash: h('env_123'),
    hardware_hash: h('hw_123'),
    render_hash: h('ren_123'),
    media_hash: h('med_123'),
    signal_version: '2',
    integrity_state: 'ok',
    integrity_hash: expectedIntegrityHash(nonce, 'ok'),
    webgl_renderer: 'ANGLE (Intel, Intel(R) UHD Graphics 630, Direct3D11)',
    webgl_extensions: 24,
    canvas_hash: h('canv_123'),
    wasm_state: 'ok',
    font_profile: 'win_default',
    timing_jitter: '0.1200'
  };
}

test('Login form bypasses single-device alt-ring penalty and records login_form_bypass', async () => {
  let recorded = null;
  const db = buildMockDb([
    {
      id: 10,
      user_id: 'other_user_1',
      status: 'passed',
      ip_address: '203.0.113.5',
      device_fingerprint: 'fp_shared_device_123456',
      hardware_hash: 'hw_123',
      verified_at: new Date().toISOString()
    }
  ], entry => { recorded = entry; });
  db.findApiKeyById = async () => ({
    id: 'site_1',
    siteName: 'Test Site',
    settings: { blockThreshold: 70, reviewThreshold: 40, action: 'login' }
  });

  const service = createVerificationService({
    db,
    secret: 'test-secret-key-at-least-32-chars-long!!',
    checkVpn: Object.assign(async () => false, { inspect: async () => ({ blocked: false }) }),
    validateBrowserSignals: () => ({ valid: true, riskScore: 0, riskSignals: [], reasons: [] })
  });

  const ctx = service.createChallengeContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    existingDeviceId: 'dev_1',
    apiKeyRecord: { id: 'site_1', settings: { action: 'login' } }
  });

  const outcome = await service.processVerification({
    params: { ...buildValidSignals(ctx.nonce), pow_solution: solvePow(ctx.powChallenge, ctx.powDifficulty) },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    ipAddress: '203.0.113.5',
    cookieDeviceId: 'dev_1'
  });

  assert.ok(outcome.result, `Expected outcome.result, got: ${JSON.stringify(outcome)}`);
  assert.equal(outcome.result.status, 'passed');
  assert.ok(recorded.riskSignals.some(s => s.code === 'login_form_bypass'));
});

test('Register form still blocks on single-device alt-ring collision', async () => {
  const db = buildMockDb([
    {
      id: 11,
      user_id: 'other_user_1',
      status: 'passed',
      ip_address: '203.0.113.5',
      device_fingerprint: 'fp_shared_device_123456',
      hardware_hash: 'hw_123',
      verified_at: new Date().toISOString()
    }
  ]);

  const service = createVerificationService({
    db,
    secret: 'test-secret-key-at-least-32-chars-long!!',
    checkVpn: Object.assign(async () => false, { inspect: async () => ({ blocked: false }) }),
    validateBrowserSignals: () => ({ valid: true, riskScore: 0, riskSignals: [], reasons: [] })
  });

  const ctx = service.createChallengeContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    existingDeviceId: 'dev_1',
    apiKeyRecord: { id: 'site_1', settings: {} }
  });

  const outcome = await service.processVerification({
    params: { ...buildValidSignals(ctx.nonce), pow_solution: solvePow(ctx.powChallenge, ctx.powDifficulty), detected_action: 'register' },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    ipAddress: '203.0.113.5',
    cookieDeviceId: 'dev_1'
  });

  assert.equal(outcome.result.status, 'blocked');
});

test('Credential-stuffing burst (>=4 distinct accounts in 15m) blocks even on login form', async () => {
  const now = new Date().toISOString();
  const db = buildMockDb([
    { id: 1, user_id: 'u1', status: 'passed', ip_address: '203.0.113.5', device_fingerprint: 'fp_shared_device_123456', verified_at: now },
    { id: 2, user_id: 'u2', status: 'passed', ip_address: '203.0.113.5', device_fingerprint: 'fp_shared_device_123456', verified_at: now },
    { id: 3, user_id: 'u3', status: 'passed', ip_address: '203.0.113.5', device_fingerprint: 'fp_shared_device_123456', verified_at: now },
    { id: 4, user_id: 'u4', status: 'passed', ip_address: '203.0.113.5', device_fingerprint: 'fp_shared_device_123456', verified_at: now }
  ]);

  const service = createVerificationService({
    db,
    secret: 'test-secret-key-at-least-32-chars-long!!',
    checkVpn: Object.assign(async () => false, { inspect: async () => ({ blocked: false }) }),
    validateBrowserSignals: () => ({ valid: true, riskScore: 0, riskSignals: [], reasons: [] })
  });

  const ctx = service.createChallengeContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    existingDeviceId: 'dev_1',
    apiKeyRecord: { id: 'site_1', settings: {} }
  });

  const outcome = await service.processVerification({
    params: { ...buildValidSignals(ctx.nonce), pow_solution: solvePow(ctx.powChallenge, ctx.powDifficulty), detected_action: 'login' },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    ipAddress: '203.0.113.5',
    cookieDeviceId: 'dev_1'
  });

  assert.equal(outcome.result.status, 'blocked');
});

test('Spoofed detected_action=login without explicit action=login does NOT bypass alt-ring blocking', async () => {
  let recorded = null;
  const db = buildMockDb([
    {
      id: 12,
      user_id: 'other_user_1',
      status: 'passed',
      ip_address: '203.0.113.5',
      verified_at: new Date().toISOString()
    }
  ], entry => { recorded = entry; });

  const service = createVerificationService({
    db,
    secret: 'test-secret-key-at-least-32-chars-long!!',
    checkVpn: Object.assign(async () => false, { inspect: async () => ({ blocked: false }) }),
    validateBrowserSignals: () => ({ valid: true, riskScore: 0, riskSignals: [], reasons: [] })
  });

  const ctx = service.createChallengeContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    existingDeviceId: 'dev_1',
    apiKeyRecord: { id: 'site_1', settings: {} }
  });

  const outcome = await service.processVerification({
    params: { ...buildValidSignals(ctx.nonce), pow_solution: solvePow(ctx.powChallenge, ctx.powDifficulty), detected_action: 'login' },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    ipAddress: '203.0.113.5',
    cookieDeviceId: 'dev_1'
  });

  assert.equal(outcome.result.status, 'blocked');
  assert.ok(recorded.riskSignals.some(s => s.code === 'unconfigured_login_form'));
});
