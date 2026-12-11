const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createDatabase } = require('../src/database/db');
const { createVerificationService, publicSignals } = require('../src/services/verificationService');
const { createApp } = require('../src/server/app');
const { validateBrowserSignals, expectedIntegrityHash } = require('../src/services/browserSignalValidation');

const realFile = path.join(__dirname, '../public/sdk/asterlyth.js');
const decoyFile = path.join(__dirname, '../public/sdk/asterlyth-decoy.js');

async function withServer(fn) {
  const db = createDatabase(':memory:');
  const checkVpn = async () => false;
  const verificationService = createVerificationService({ db, checkVpn, sessionSecret: 'test-session-secret-123456', powDifficulty: 2 });
  const app = createApp({ db, verificationService, checkVpn, adminSecret: 'admin-secret-xyz' });
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  try {
    await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

test('SDK route serves real or decoy bundle by Sec-Fetch-Dest', { skip: !fs.existsSync(decoyFile) || !fs.existsSync(realFile) }, async () => {
  const real = fs.readFileSync(realFile, 'utf8');
  const decoy = fs.readFileSync(decoyFile, 'utf8');
  assert.notEqual(real, decoy);
  await withServer(async baseUrl => {
    const script = await fetch(`${baseUrl}/sdk/asterlyth.js`, { headers: { 'Sec-Fetch-Dest': 'script' } });
    const doc = await fetch(`${baseUrl}/sdk/asterlyth.js`, { headers: { 'Sec-Fetch-Dest': 'document' } });
    const none = await fetch(`${baseUrl}/sdk/asterlyth.js`);
    assert.equal(await script.text(), real);
    assert.equal(await doc.text(), decoy);
    assert.equal(await none.text(), real);
    for (const h of ['content-type', 'access-control-allow-origin', 'cache-control', 'vary']) {
      assert.equal(doc.headers.get(h), script.headers.get(h));
    }
  });
});

test('signal_version 2d taints silently', () => {
  const nonce = 'n'.repeat(32);
  const params = {
    fp: 'hw_' + '1'.repeat(20), gpu_hash: 'gpu_' + '2'.repeat(16), cpu_hash: 'cpu_' + '3'.repeat(16),
    screen: '1920x1080', plat: 'Win32', webgl_renderer: 'ANGLE (NVIDIA)', webgl_extensions: 30,
    canvas_hash: 'a'.repeat(64), wasm_state: 'ok', font_profile: 'segoe_ui', timing_jitter: '0.0500',
    signal_version: '2d', env_hash: 'b'.repeat(64), integrity_state: 'ok', integrity_hash: expectedIntegrityHash(nonce, 'ok')
  };
  const result = validateBrowserSignals(params, { nonce, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' });
  assert.ok(!result.reasons.includes('signal_version_invalid'));
  const sig = result.riskSignals.find(s => s.code === 'honeypot_decoy_sdk');
  assert.equal(sig.points, 80);
  const exposed = JSON.stringify(publicSignals(result.riskSignals));
  assert.ok(!/honeypot|decoy/i.test(exposed));
});
