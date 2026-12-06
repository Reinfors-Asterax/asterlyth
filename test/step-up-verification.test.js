const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createVerificationService } = require('../src/services/verificationService');

function expectedIntegrityHash(nonce, state) {
  return crypto.createHash('sha256').update(`${nonce}|${state}`).digest('hex');
}

function solvePow(challenge, difficulty) {
  const prefix = '0'.repeat(difficulty);
  let counter = 0;
  while (true) {
    const hash = crypto.createHash('sha256').update(`${challenge}:${counter}`).digest('hex');
    if (hash.startsWith(prefix)) return String(counter);
    counter += 1;
  }
}

function makeBaseParams(nonce, ua) {
  const state = 'ok';
  return {
    csrf_nonce: nonce,
    user_id: 'user_stepup',
    fp: 'hw_' + '1'.repeat(20),
    gpu_hash: 'gpu_' + '2'.repeat(16),
    cpu_hash: 'cpu_' + '3'.repeat(16),
    env_hash: 'b'.repeat(64),
    media_hash: 'c'.repeat(64),
    screen: '1920x1080',
    cpu: 12,
    signal_version: '2',
    canvas_hash: 'f'.repeat(64),
    font_profile: 'segoe_ui,calibri',
    timing_jitter: '0.0500',
    webgl_renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)',
    webgl_extensions: 30,
    integrity_state: state,
    integrity_hash: expectedIntegrityHash(nonce, state),
    user_agent: ua
  };
}

describe('Tiered Step-Up Verification (reviewPolicy)', () => {
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/134.0.0.0 Safari/537.36';

  it('returns status: step_up with challenge in review band and resolves vtk_ token on completion', async () => {
    const apiKeyRecord = {
      id: 'proj_stepup',
      name: 'Step-Up App',
      status: 'active',
      settings: {
        powEnabled: false,
        reviewThreshold: 20,
        blockThreshold: 70,
        reviewPolicy: 'step_up',
        zeroRetention: true
      }
    };

    const service = createVerificationService({
      db: {
        findApiKeyById: async () => apiKeyRecord,
        findMatchingWhitelist: async () => null,
        findCandidateRecords: async () => [],
        recordVerification: async () => ({ id: 'ver_1' })
      },
      checkVpn: { inspect: async () => ({ isVpn: false, countryCode: 'US', asn: 'AS1234' }) }
    });

    const ctx = service.createChallengeContext({ apiKeyRecord, userAgent: ua });
    const firstRes = await service.processVerification({
      ipAddress: '1.2.3.4',
      userAgent: ua,
      params: makeBaseParams(ctx.nonce, ua)
    });

    assert.equal(firstRes.httpStatus, 200);
    assert.equal(firstRes.status, 'step_up');
    assert.ok(firstRes.stepUpChallenge?.nonce);
    assert.ok(firstRes.stepUpChallenge?.powChallenge);

    const powSol = solvePow(firstRes.stepUpChallenge.powChallenge, firstRes.stepUpChallenge.powDifficulty);
    const secondRes = await service.processVerification({
      ipAddress: '1.2.3.4',
      userAgent: ua,
      params: {
        ...makeBaseParams(firstRes.stepUpChallenge.nonce, ua),
        pow_solution: powSol,
        step_up_completed: true
      }
    });

    assert.equal(secondRes.httpStatus, 200, JSON.stringify(secondRes));
    assert.equal(secondRes.success, true);
    assert.equal(secondRes.result.status, 'passed');
    assert.ok(typeof secondRes.verificationToken === 'string' && secondRes.verificationToken.startsWith('vtk_'), JSON.stringify(secondRes));
  });

  it('blocks review-band sessions when reviewPolicy is block', async () => {
    const apiKeyRecord = {
      id: 'proj_block',
      name: 'Strict App',
      status: 'active',
      settings: {
        powEnabled: false,
        reviewThreshold: 20,
        blockThreshold: 70,
        reviewPolicy: 'block',
        zeroRetention: true
      }
    };

    const service = createVerificationService({
      db: {
        findApiKeyById: async () => apiKeyRecord,
        findMatchingWhitelist: async () => null,
        findCandidateRecords: async () => [],
        recordVerification: async () => ({ id: 'ver_1' })
      },
      checkVpn: { inspect: async () => ({ isVpn: false, countryCode: 'US', asn: 'AS1234' }) }
    });

    const ctx = service.createChallengeContext({ apiKeyRecord, userAgent: ua });
    const res = await service.processVerification({
      ipAddress: '1.2.3.4',
      userAgent: ua,
      params: makeBaseParams(ctx.nonce, ua)
    });

    assert.equal(res.httpStatus, 200);
    assert.equal(res.result.status, 'blocked');
    assert.equal(res.result.passed, false);
  });
});
