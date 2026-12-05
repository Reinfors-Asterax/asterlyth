const crypto = require('node:crypto');

const DEFAULT_SCORING_WEIGHTS = {
  serverDeviceId: 60,
  deviceFingerprint: 45,
  gpuHash: 15,
  cpuHash: 15,
  webglAndCpu: 15,
  environmentHash: 15,
  mediaCapabilitiesHash: 10,
  recentIp: 20,
  historicalIp: 5,
  gpuAndCpu: 10,
  browserTamper: 25,
  osRendererMismatch: 25,
  platformUaMismatch: 20,
  softwareGpu: 5,
  wasmUnavailable: 5,
  canvasRandomized: 10
};

function resolveWeights(custom = {}) {
  const out = { ...DEFAULT_SCORING_WEIGHTS };
  if (!custom || typeof custom !== 'object') return out;
  for (const key of Object.keys(DEFAULT_SCORING_WEIGHTS)) {
    if (custom[key] !== undefined && Number.isFinite(Number(custom[key]))) {
      out[key] = Math.max(0, Math.min(100, Number(custom[key])));
    }
  }
  return out;
}

function expectedIntegrityHash(nonce, state) {
  return crypto.createHash('sha256').update(`${nonce}|${state}`).digest('hex');
}

function validateBrowserSignals(params = {}, { nonce = '', userAgent = '', clientHintPlatform = '', weights = null } = {}) {
  const w = resolveWeights(weights);
  const reasons = [];
  const riskSignals = [];
  const addRisk = (points, code, label) => {
    if (points > 0) riskSignals.push({ points, code, label });
  };

  const state = String(params.integrity_state || '');
  const receivedHash = String(params.integrity_hash || '');
  // Note: integrity_hash only validates payload structure/binding to nonce, never client honesty.
  const expectedHash = expectedIntegrityHash(nonce, state);
  const left = Buffer.from(receivedHash);
  const right = Buffer.from(expectedHash);
  if (!state || left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
    reasons.push('integrity_challenge_invalid');
  }

  // Evaluate browser integrity indicators individually so a single weak privacy-browser
  // signal never auto-blocks, while multiple automation indicators compound reliably.
  if (state && state !== 'ok') {
    const rawTokens = state
      .replace(/^tampered:/i, '')
      .split(',')
      .map(t => t.trim().toLowerCase())
      .filter(Boolean);

    const highConfidenceAutomation = new Set([
      'webdriver',
      'automation_runtime',
      'selenium_runtime',
      'headless_runtime',
      'chromedriver_cdc'
    ]);
    const apiHookIndicators = new Set([
      'function_to_string',
      'webgl_get_parameter',
      'hardware_concurrency',
      'hardware_concurrency_override',
      'wasm_compile',
      'webgl_descriptor'
    ]);

    const matchedAutomation = rawTokens.filter(t => highConfidenceAutomation.has(t));
    const matchedHooks = rawTokens.filter(t => apiHookIndicators.has(t));

    if (matchedAutomation.length > 0) {
      // Scale risk with independent automation indicators (never rely on a single weak signal)
      const automationPts = Math.min(75, w.browserTamper + (matchedAutomation.length - 1) * 20);
      addRisk(automationPts, 'automation_detected', `Automation runtime indicators (${matchedAutomation.join(', ')})`);
    }
    if (matchedHooks.length > 0) {
      const hookPts = Math.min(45, Math.round(w.browserTamper * 0.8) + (matchedHooks.length - 1) * 10);
      addRisk(hookPts, 'browser_api_tampering', `Browser API integrity altered (${matchedHooks.join(', ')})`);
    }
    if (matchedAutomation.length === 0 && matchedHooks.length === 0 && !rawTokens.includes('canvas_unstable') && !rawTokens.includes('wasm_behavior')) {
      addRisk(w.browserTamper, 'browser_api_tampering', 'Browser API integrity altered');
    }
  }

  if (!/^hw_[a-f0-9]{20}$/i.test(String(params.fp || ''))) reasons.push('fingerprint_invalid');
  if (!/^gpu_[a-f0-9]{16}$/i.test(String(params.gpu_hash || ''))) reasons.push('gpu_hash_invalid');
  if (!/^cpu_[a-f0-9]{16}$/i.test(String(params.cpu_hash || ''))) reasons.push('cpu_hash_invalid');
  if (!/^[a-f0-9]{64}$/i.test(String(params.env_hash || ''))) reasons.push('environment_hash_invalid');
  if (params.media_hash && !/^[a-f0-9]{64}$/i.test(String(params.media_hash))) reasons.push('media_hash_invalid');
  if (!/^\d{2,5}x\d{2,5}$/.test(String(params.screen || ''))) reasons.push('screen_invalid');
  if (params.signal_version !== '2') reasons.push('signal_version_invalid');
  if (!/^[a-f0-9]{64}$/i.test(String(params.canvas_hash || ''))) reasons.push('canvas_hash_invalid');
  if (params.wasm_state !== 'ok') addRisk(w.wasmUnavailable, 'wasm_unavailable', 'WebAssembly unavailable or restricted');
  if (!/^(?:none|[a-z_]+(?:,[a-z_]+)*)$/.test(String(params.font_profile || '')) || String(params.font_profile || '').length > 120) {
    reasons.push('font_profile_invalid');
  }

  const timingJitter = Number(params.timing_jitter);
  if (!Number.isFinite(timingJitter) || timingJitter < 0 || timingJitter > 10000) {
    reasons.push('timing_profile_invalid');
  }

  const renderer = String(params.webgl_renderer || '').toLowerCase();
  const extensions = Number(params.webgl_extensions);
  if (!renderer || renderer.length > 240) reasons.push('webgl_renderer_invalid');
  if (!Number.isInteger(extensions) || extensions < 0 || extensions > 512) reasons.push('webgl_extensions_invalid');
  if (/swiftshader|llvmpipe|softpipe|virtualbox|vmware|virgl|parallels|microsoft basic render|software rasterizer/.test(renderer)) {
    addRisk(w.softwareGpu, 'software_gpu', 'Virtual or software-based GPU renderer');
  }

  const ua = String(userAgent).toLowerCase();
  const platform = String(params.plat || '').toLowerCase();
  const platformMismatch = (/android/.test(ua) && !/android|linux/.test(platform)) ||
    (/iphone|ipad|ipod/.test(ua) && !/iphone|ipad|ipod|mac/.test(platform)) ||
    (/windows nt/.test(ua) && !/win/.test(platform)) ||
    (/macintosh|mac os x/.test(ua) && !/mac/.test(platform));
  if (platformMismatch) addRisk(w.platformUaMismatch, 'platform_ua_mismatch', 'Browser platform inconsistent with User-Agent');

  const hintPlatform = String(clientHintPlatform).replace(/["']/g, '').toLowerCase();
  if (hintPlatform && ((hintPlatform.includes('windows') && !/win/.test(platform)) ||
    (hintPlatform.includes('macos') && !/mac/.test(platform)) ||
    (hintPlatform.includes('android') && !/android|linux/.test(platform)))) {
    addRisk(w.platformUaMismatch, 'client_hint_platform_mismatch', 'Browser platform inconsistent with Client Hints');
  }

  if (/windows nt/.test(ua) && /metal|apple gpu/.test(renderer)) {
    addRisk(w.osRendererMismatch, 'renderer_os_mismatch', 'GPU backend inconsistent with operating system');
  }
  if (/macintosh|mac os x/.test(ua) && /direct3d|d3d\d+/.test(renderer)) {
    addRisk(w.osRendererMismatch, 'renderer_os_mismatch', 'GPU backend inconsistent with operating system');
  }
  if (state.includes('canvas_unstable')) {
    addRisk(w.canvasRandomized, 'canvas_randomized', 'Canvas output changed within the same session');
  }

  return {
    valid: reasons.length === 0,
    reasons: [...new Set(reasons)],
    riskScore: Math.min(100, riskSignals.reduce((total, signal) => total + signal.points, 0)),
    riskSignals
  };
}

function same(left, right) {
  return Boolean(left && right && left === right);
}

function getSubnetPrefix(ip) {
  const clean = String(ip || '').trim().toLowerCase().replace(/^::ffff:/, '');
  if (!clean) return '';
  if (clean.includes('.')) {
    const parts = clean.split('.');
    if (parts.length === 4 && parts.every(p => /^\d+$/.test(p))) {
      return parts.slice(0, 3).join('.');
    }
    return '';
  }
  if (clean.includes(':')) {
    const parts = clean.split(':').filter(Boolean);
    if (parts.length >= 3) return parts.slice(0, 3).join(':');
  }
  return '';
}

function sameSubnet(leftIp, rightIp) {
  const a = getSubnetPrefix(leftIp);
  const b = getSubnetPrefix(rightIp);
  return Boolean(a && b && a === b);
}

function scoreCandidate(current, record, weights = null, options = {}) {
  const w = resolveWeights(weights);
  const signals = [];
  let score = 0;
  const add = (points, label) => {
    if (points <= 0) return;
    score += points;
    signals.push({ points, label });
  };

  const matchesIdentifier = (name, recordValue) => [current[name], current.legacyIdentifiers?.[name]]
    .some(value => same(value, recordValue));
  const deviceCookieMatch = matchesIdentifier('serverDeviceId', record.server_device_id);
  if (deviceCookieMatch) add(w.serverDeviceId, 'Signed server device identity match');
  if (matchesIdentifier('deviceFingerprint', record.device_fingerprint)) add(w.deviceFingerprint, 'Browser hardware fingerprint match');

  const gpuMatch = matchesIdentifier('gpuHash', record.gpu_hash);
  const cpuMatch = matchesIdentifier('cpuHash', record.cpu_hash);
  const webglCapsMatch = matchesIdentifier('webglCaps', record.webgl_caps);
  const environmentMatch = matchesIdentifier('environmentHash', record.environment_hash);
  const mediaCapabilitiesMatch = matchesIdentifier('mediaCapabilitiesHash', record.media_capabilities_hash);
  const ipMatch = same(current.ipAddress, record.ip_address);
  const subnetMatch = !ipMatch && sameSubnet(current.ipAddress, record.ip_address);

  if (gpuMatch) add(w.gpuHash, 'GPU signature match');
  if (cpuMatch) add(w.cpuHash, 'CPU/audio signature match');
  if (webglCapsMatch && Number(current.cpu) > 0 && Number(current.cpu) === Number(record.cpu_cores)) {
    add(w.webglAndCpu, 'WebGL capabilities and CPU core count match');
  }
  if (environmentMatch) add(w.environmentHash, 'Browser environment signature match');
  if (mediaCapabilitiesMatch) add(w.mediaCapabilitiesHash, 'Media device capabilities match');
  if (ipMatch) {
    const verifiedAt = new Date(record.verified_at || 0).getTime();
    const recent = Number.isFinite(verifiedAt) && verifiedAt > 0 && Date.now() - verifiedAt <= 30 * 60 * 1000;
    add(recent ? w.recentIp : w.historicalIp, recent ? 'Same network/IP within 30 minutes' : 'Historical network/IP match');
  } else if (subnetMatch && w.recentIp > 0) {
    add(Math.max(5, Math.min(15, Math.round(w.recentIp * 0.5))), 'Same /24 network subnet match');
  }
  if (gpuMatch && cpuMatch) add(w.gpuAndCpu, 'Combined GPU and CPU signature match');

  // Guard against false positives when two unrelated users own the same laptop/phone model.
  // Without a cookie, IP, or /24 subnet link, cap hardware-only collisions below blockThreshold.
  const hasStrongLink = deviceCookieMatch || ipMatch || subnetMatch;
  const capHardwareOnly = options.capHardwareOnly !== false;
  const hardwareOnlyCap = Number.isFinite(Number(options.hardwareOnlyCap))
    ? Math.max(0, Math.min(100, Number(options.hardwareOnlyCap)))
    : 45;

  let finalScore = Math.min(score, 100);
  if (capHardwareOnly && !hasStrongLink && finalScore > hardwareOnlyCap) {
    finalScore = hardwareOnlyCap;
    signals.push({
      points: 0,
      label: `Hardware-only match capped at ${hardwareOnlyCap} (no shared cookie, IP, or /24 subnet)`
    });
  }

  return { record, score: finalScore, signals };
}

function findHighestRisk(current, records, weights = null, options = {}) {
  return (records || [])
    .map(record => scoreCandidate(current, record, weights, options))
    .sort((left, right) => right.score - left.score)[0] || null;
}

module.exports = {
  DEFAULT_SCORING_WEIGHTS,
  resolveWeights,
  expectedIntegrityHash,
  validateBrowserSignals,
  scoreCandidate,
  findHighestRisk
};
