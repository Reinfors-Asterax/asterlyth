const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createVerificationService } = require('../src/services/verificationService');
const { createVerificationsRepo } = require('../src/database/repositories/verificationsRepo');

function expectedIntegrityHash(nonce, state) {
  return crypto.createHash('sha256').update(`${nonce}|${state}`).digest('hex');
}

describe('Per-Project Log Retention & Zero-Retention Mode', () => {
  it('zeroRetention: true issues signed token without persisting DB log row or running historical lookups', async () => {
    let recordedCalls = 0;
    let candidateCalls = 0;
    let velocityCalls = 0;
    let geoCalls = 0;

    const mockDb = {
      findApiKeyById: async () => ({
        id: 'proj_zero',
        name: 'Zero Retention App',
        status: 'active',
        settings: { zeroRetention: true, retentionDays: 7, powEnabled: false }
      }),
      findCandidateRecords: async () => {
        candidateCalls += 1;
        return [];
      },
      getSubnetAsnVelocity: async () => {
        velocityCalls += 1;
        return { subnetUsers: 0, asnUsers: 0 };
      },
      getLatestPassedVerificationByUser: async () => {
        geoCalls += 1;
        return null;
      },
      findMatchingWhitelist: async () => null,
      recordVerification: async () => {
        recordedCalls += 1;
        return { id: 'ver_123' };
      },
      updateSessionResult: async () => true
    };

    const service = createVerificationService({
      db: mockDb,
      checkVpn: { inspect: async () => ({ isVpn: false, countryCode: 'US', asn: 'AS1234' }) },
      issueVerificationToken: () => 'vtk_test_signed_token'
    });

    const apiKeyRecord = {
      id: 'proj_zero',
      name: 'Zero Retention App',
      status: 'active',
      settings: { zeroRetention: true, retentionDays: 7, powEnabled: false }
    };
    const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/134.0.0.0 Safari/537.36';
    const ctx = service.createChallengeContext({ apiKeyRecord, userAgent: ua });
    const state = 'ok';
    const res = await service.processVerification({
      ipAddress: '1.2.3.4',
      userAgent: ua,
      params: {
        csrf_nonce: ctx.nonce,
        user_id: 'user_1',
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
        integrity_hash: expectedIntegrityHash(ctx.nonce, state),
        user_agent: ua
      }
    });

    assert.equal(res.httpStatus, 200, JSON.stringify(res));
    assert.equal(res.success, true);
    assert.ok(typeof res.verificationToken === 'string' && res.verificationToken.startsWith('vtk_'));
    assert.equal(recordedCalls, 0);
    assert.equal(candidateCalls, 0);
    assert.equal(velocityCalls, 0);
    assert.equal(geoCalls, 0);
  });

  it('purgeAllExpiredVerifications honors per-project retentionDays and falls back to 30', async () => {
    const executed = [];
    const mockDb = {
      queryAll: async () => [
        { id: 'proj_7', settings_json: JSON.stringify({ retentionDays: 7 }) },
        { id: 'proj_invalid', settings_json: 'not-json' }
      ],
      execute: async (sql, params) => {
        executed.push({ sql, params });
        return { affectedRows: 2 };
      }
    };

    const repo = createVerificationsRepo(mockDb);
    const result = await repo.purgeAllExpiredVerifications();

    assert.equal(result.verifications, 6); // 3 calls * 2 rows (proj_7, proj_invalid, demo)
    assert.equal(executed.length, 4); // 3 verification purges + 1 expiredSessions purge

    const now = Date.now();
    const cutoff7 = new Date(executed[0].params[1]).getTime();
    const cutoffDefault = new Date(executed[1].params[1]).getTime();
    assert.ok(Math.abs((now - cutoff7) - 7 * 86_400_000) < 5000);
    assert.ok(Math.abs((now - cutoffDefault) - 30 * 86_400_000) < 5000);
  });
});
