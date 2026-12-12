const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');

const { validateBrowserSignals } = require('../src/services/browserSignalValidation');
const { createDatabase } = require('../src/database/db');
const {
  SIGNAL_KEY_MAP,
  BEHAVIOR_KEY_MAP,
  decodeTelemetryPayload
} = require('../src/config/telemetryKeys');
const sdk = require('../src/sdk/asterlyth');

function makeValidSignals(nonce) {
  const integrityState = 'ok';
  const integrityHash = crypto.createHash('sha256').update(`${nonce}|${integrityState}|asterlyth-v2`).digest('hex');
  return {
    integrity_state: integrityState,
    integrity_hash: integrityHash,
    fp: 'hw_0123456789abcdef0123',
    gpu_hash: 'gpu_0123456789abcdef',
    cpu_hash: 'cpu_0123456789abcdef',
    env_hash: 'a'.repeat(64),
    canvas_hash: 'b'.repeat(64),
    screen: '1920x1080',
    signal_version: '2',
    wasm_state: 'ok',
    font_profile: 'segoe_ui',
    timing_jitter: '12',
    webgl_renderer: 'ANGLE (NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)',
    webgl_extensions: '32',
    plat: 'Win32',
    tz: 'America/New_York',
    tz_offset: '240'
  };
}

test('packed telemetry preserves legacy signal fields and compact behavior metrics', () => {
  const signals = Object.fromEntries(
    Object.keys(SIGNAL_KEY_MAP)
      .filter(key => /^s\d+$/.test(key))
      .map((key, index) => [key, `signal-${index}`])
  );
  const behavior = {
    b0: 12,
    b1: 3,
    b2: 5,
    b3: 18,
    b4: 2,
    b5: 1,
    b6: 1500,
    b7: 0,
    p0: 12,
    p1: 1.25,
    p2: 0.75,
    p3: 2.5,
    p4: 1,
    p5: 2,
    p6: 1,
    p7: 'visible'
  };
  const packed = sdk.packPayload({
    signals,
    siteKey: 'site-one',
    csrfNonce: 'nonce-one',
    deviceToken: 'device-token',
    behavior,
    vmChallengeId: 'challenge-one',
    vmProof: 'a'.repeat(64)
  });
  const decoded = decodeTelemetryPayload(packed);

  assert.equal(packed.m0, 'site-one');
  assert.equal(packed.m5, 'nonce-one');
  assert.equal(packed.m9, behavior);
  assert.equal(packed.m11, 'challenge-one');
  assert.equal(packed.m12, 'a'.repeat(64));
  for (const [opaqueKey, canonicalKey] of Object.entries(SIGNAL_KEY_MAP)) {
    if (/^s\d+$/.test(opaqueKey)) {
      assert.equal(decoded[canonicalKey], signals[opaqueKey]);
    }
  }
  for (const [key, value] of Object.entries(behavior)) {
    assert.equal(decoded.behavior[BEHAVIOR_KEY_MAP[key] || key], value);
  }
});

test('validateBrowserSignals emits zero_interaction_fast_submit and synthetic_interaction', () => {
  const nonce = 'test-nonce-123';
  const base = makeValidSignals(nonce);
  const ctx = {
    nonce,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0'
  };

  const fastRes = validateBrowserSignals({
    ...base,
    behavior: {
      pointerMoves: 0,
      directionChanges: 0,
      keyCount: 0,
      keystrokeVariance: 0,
      scrollCount: 0,
      touchCount: 0,
      timeToVerifyMs: 120
    }
  }, ctx);
  assert.ok(fastRes.riskSignals.some(s => s.code === 'zero_interaction_fast_submit'));

  const linearRes = validateBrowserSignals({
    ...base,
    behavior: {
      pointerMoves: 15,
      directionChanges: 0,
      keyCount: 0,
      keystrokeVariance: 0,
      scrollCount: 0,
      touchCount: 0,
      timeToVerifyMs: 1500
    }
  }, ctx);
  assert.ok(linearRes.riskSignals.some(s => s.code === 'synthetic_interaction'));
});

test('webhookDeliveriesRepo records, prunes to 50 max per project, and finds by id', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asterlyth-whd-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const db = createDatabase(dbPath);
  await db.ready;

  try {
    for (let i = 0; i < 55; i += 1) {
      await db.recordWebhookDelivery({
        apiKeyId: 'proj_1',
        event: 'verification.completed',
        webhookUrl: 'https://example.com/hook',
        statusCode: i % 2 === 0 ? 200 : 500,
        latencyMs: 10 + i,
        success: i % 2 === 0,
        errorMessage: i % 2 === 0 ? null : 'HTTP 500',
        payloadJson: JSON.stringify({ index: i }),
        createdAt: new Date(1700000000000 + i * 1000).toISOString()
      });
    }

    const list = await db.listWebhookDeliveries('proj_1');
    assert.equal(list.length, 50);
    assert.equal(list[0].latencyMs, 64);

    const found = await db.findWebhookDeliveryById(list[0].id, 'proj_1');
    assert.ok(found);
    assert.equal(found.id, list[0].id);
    assert.equal(found.event, 'verification.completed');
  } finally {
    await db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
