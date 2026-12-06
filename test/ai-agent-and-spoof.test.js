const test = require('node:test');
const assert = require('node:assert/strict');
const { validateBrowserSignals } = require('../src/services/browserSignalValidation');

test('validateBrowserSignals emits declared_ai_agent for declared AI browser agents', () => {
  const res = validateBrowserSignals({
    fp: 'a'.repeat(64),
    webgl_renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)',
    webgl_extensions: '25',
    plat: 'Win32',
    is_mobile: '0',
    cpu: '8',
    tz: 'America/New_York',
    tz_offset: '300'
  }, {
    userAgent: 'Mozilla/5.0 (compatible; ChatGPT-User/1.0; +https://openai.com/bot)'
  });

  assert.ok(res.riskSignals.some(s => s.code === 'declared_ai_agent'));
});

test('validateBrowserSignals emits engine_spoof_mismatch for SwiftShader, OS/renderer mismatch, and UA/Client-Hint mismatch', () => {
  const swift = validateBrowserSignals({
    fp: 'a'.repeat(64),
    webgl_renderer: 'Google SwiftShader',
    webgl_extensions: '25',
    plat: 'Win32',
    is_mobile: '0',
    cpu: '4'
  }, {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0'
  });
  assert.ok(swift.riskSignals.some(s => s.code === 'engine_spoof_mismatch'));

  const osMismatch = validateBrowserSignals({
    fp: 'b'.repeat(64),
    webgl_renderer: 'Apple GPU (Metal)',
    webgl_extensions: '25',
    plat: 'Win32',
    is_mobile: '0',
    cpu: '8'
  }, {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0'
  });
  assert.ok(osMismatch.riskSignals.some(s => s.code === 'engine_spoof_mismatch'));

  const chMismatch = validateBrowserSignals({
    fp: 'c'.repeat(64),
    webgl_renderer: 'ANGLE (NVIDIA GeForce RTX 3060 Direct3D11)',
    webgl_extensions: '25',
    plat: 'Win32',
    is_mobile: '0',
    cpu: '8'
  }, {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/124.0.0.0',
    clientHintUa: '"Google Chrome";v="124"'
  });
  assert.ok(chMismatch.riskSignals.some(s => s.code === 'engine_spoof_mismatch'));
});
