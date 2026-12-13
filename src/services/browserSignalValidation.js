const { normalizeIp: sharedNormalizeIp } = require('../shared/ipUtils');
const crypto = require('node:crypto');

const DEFAULT_SCORING_WEIGHTS = {
  serverDeviceId: 60,
  deviceFingerprint: 45,
  hardwareHash: 20,
  renderHash: 20,
  networkHash: 15,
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
  canvasRandomized: 5,
  audioRandomized: 5,
  timezoneMismatch: 15,
  osFontMismatch: 15,
  clientHintMismatch: 15,
  languageMismatch: 5,
  powTimingAnomaly: 15,
  secFetchDestAnomaly: 10,
  syntheticInteraction: 35,
  softProxy: 25,
  edgeLegacyTls: 25,
  edgeHttp1Anomaly: 20,
  edgeProtoMismatch: 30,
  edgeJa4hMissingFetchMetadata: 25,
  edgeJa4hAnomaly: 15,
  edgeDatacenterAsOrg: 25
};

const CANDIDATE_REBALANCE_WEIGHTS = {
  ...DEFAULT_SCORING_WEIGHTS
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

function getTimezoneOffsetMinutes(timeZone) {
  if (!timeZone || typeof timeZone !== 'string' || timeZone === 'unknown_tz') return null;
  try {
    const now = new Date();
    const utcDate = new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }));
    const tzDate = new Date(now.toLocaleString('en-US', { timeZone }));
    return Math.round((utcDate.getTime() - tzDate.getTime()) / 60000);
  } catch {
    return null;
  }
}

function checkTimezoneConsistency(params = {}, ipGeo = null, weights = null) {
  const w = resolveWeights(weights);
  const signals = [];
  const tz = String(params.tz || '').trim();
  const hasOffset = params.tz_offset !== undefined && params.tz_offset !== null && params.tz_offset !== '' && Number.isFinite(Number(params.tz_offset));
  const clientOffset = hasOffset ? Number(params.tz_offset) : getTimezoneOffsetMinutes(tz);
  const tzExpectedOffset = getTimezoneOffsetMinutes(tz);

  if (tz && tzExpectedOffset !== null && hasOffset && Math.abs(tzExpectedOffset - Number(params.tz_offset)) > 65) {
    signals.push({ points: w.timezoneMismatch, code: 'timezone_offset_mismatch', label: 'Reported timezone inconsistent with UTC offset' });
  } else if (ipGeo?.timezone && clientOffset !== null) {
    const ipOffset = getTimezoneOffsetMinutes(ipGeo.timezone);
    if (ipOffset !== null && Math.abs(ipOffset - clientOffset) > 65) {
      signals.push({ points: Math.min(10, w.timezoneMismatch), code: 'timezone_ip_mismatch', label: 'Browser timezone inconsistent with IP geolocation' });
    }
  }
  return signals;
}

function expectedIntegrityHash(nonce, state) {
  return crypto.createHash('sha256').update(`${nonce}|${state}`).digest('hex');
}

function checkPowSolveTiming({ powDifficulty = 4, powSolution = '', solveMs = 0, cpuCores = 0, weights = null } = {}) {
  const w = resolveWeights(weights);
  const signals = [];
  const diff = Number(powDifficulty || 0);
  const elapsed = Number(solveMs);
  const sol = Number(powSolution);
  const cores = Number(cpuCores || 0);

  if (!Number.isFinite(elapsed) || elapsed < 0) return signals;
  if (diff >= 4 && elapsed < 8 && Number.isFinite(sol) && sol > 1000) {
    signals.push({ points: w.powTimingAnomaly, code: 'pow_solve_too_fast', label: 'PoW solved faster than expected browser execution' });
  } else if (diff <= 3 && cores >= 8 && elapsed > 12000) {
    signals.push({ points: Math.min(5, w.powTimingAnomaly), code: 'pow_core_throttling', label: 'PoW solve duration inconsistent with claimed CPU cores' });
  }
  return signals;
}

function isLegacyTlsVersion(tlsVersion = '', ja4 = '') {
  const tls = String(tlsVersion || '').trim();
  if (tls) {
    if (/^ssl/i.test(tls)) return true;
    const match = tls.match(/(\d+)(?:\.(\d+))?/);
    if (!match) return false;
    const major = Number(match[1]);
    const minor = Number(match[2] ?? 0);
    return major < 1 || (major === 1 && minor < 2);
  }
  const j = String(ja4 || '').trim();
  if (!j) return false;
  return /_SSLv[23]_/i.test(j) || /_TLSv1(?:\.[01])?_/i.test(j) || /^[tq](?:0\d|10|11|s[23])/i.test(j);
}

function isHttp1Protocol(httpProto = '', ja4 = '') {
  const proto = String(httpProto || '').trim();
  if (proto) {
    return /^(?:http\/)?1(?:\.[01])?$/i.test(proto);
  }
  const j = String(ja4 || '').trim();
  return Boolean(j && /_HTTP\/1(?:\.[01])?$/i.test(j));
}

function isTls12Version(tlsVersion = '', ja4 = '') {
  const tls = String(tlsVersion || '').trim();
  if (tls) {
    const match = tls.match(/(\d+)\.(\d+)/);
    if (match) return Number(match[1]) === 1 && Number(match[2]) === 2;
  }
  const j = String(ja4 || '').trim();
  return Boolean(j && (/_TLSv1\.2_/i.test(j) || /^[tq]12/i.test(j)));
}

function evaluateSecFetchDest(secFetchDest, userAgent = '', weights = null) {
  if (secFetchDest === undefined) return null;
  const w = resolveWeights(weights);
  if (secFetchDest === null || String(secFetchDest).trim() === '') {
    const ua = String(userAgent || '');
    const chromeMajor = Number((/(?:chrome|crios)\/(\d+)/i.exec(ua) || [])[1]);
    if (Number.isFinite(chromeMajor) && chromeMajor >= 80 && w.secFetchDestAnomaly > 0) {
      return { points: w.secFetchDestAnomaly, code: 'sec_fetch_dest_missing', label: 'Fetch metadata destination missing on modern Chromium' };
    }
    return null;
  }
  const dest = String(secFetchDest).trim().toLowerCase();
  if (dest === 'empty') return null;
  if (w.secFetchDestAnomaly <= 0) return null;
  return { points: w.secFetchDestAnomaly, code: 'sec_fetch_dest_unusual', label: 'Unusual fetch metadata destination' };
}

function isBrowserUserAgent(userAgent = '') {
  const ua = String(userAgent || '').trim();
  if (!ua) return false;
  if (/\b(curl|wget|python-requests|python-urllib|httpx|aiohttp|go-http-client|node-fetch|undici|axios|postmanruntime|insomnia|chatgpt-user|gptbot|claude-web|anthropic-ai|perplexitybot|googlebot|bingbot)\b/i.test(ua)) {
    return false;
  }
  if (!/Mozilla\/5\.0/i.test(ua)) return false;
  const hasOs = /Windows NT|Macintosh|Mac OS X|Linux|Android|iPhone|iPad|iPod|CrOS/i.test(ua);
  const hasEngine = /(?:Chrome|CriOS|Firefox|FxiOS|Edg|EdgA|EdgiOS|OPR|Safari)\//i.test(ua);
  return hasOs && hasEngine;
}

function isModernBrowserUserAgent(userAgent = '') {
  if (!isBrowserUserAgent(userAgent)) return false;
  const ua = String(userAgent);
  const edgeMatch = ua.match(/Edg(?:e|A|iOS)?\/(\d+)/i);
  if (edgeMatch) return Number(edgeMatch[1]) >= 79;
  const oprMatch = ua.match(/OPR\/(\d+)/i);
  if (oprMatch) return Number(oprMatch[1]) >= 60;
  const chromeMatch = ua.match(/(?:Chrome|CriOS)\/(\d+)/i);
  if (chromeMatch) return Number(chromeMatch[1]) >= 76;
  const firefoxMatch = ua.match(/(?:Firefox|FxiOS)\/(\d+)/i);
  if (firefoxMatch) return Number(firefoxMatch[1]) >= 70;
  const safariMatch = ua.match(/Version\/(\d+)(?:\.\d+)?.*Safari\//i);
  if (safariMatch) return Number(safariMatch[1]) >= 13;
  return false;
}

const DATACENTER_AS_ORG_RE = /\b(amazon|aws|digital\s*ocean|ovh|hetzner|vultr|choopa|linode)\b|\bconstant\s+company\b|\bakamai\s+connected\s+cloud\b/i;

function isDatacenterAsOrg(asOrg = '') {
  const clean = String(asOrg || '').trim();
  return Boolean(clean && DATACENTER_AS_ORG_RE.test(clean));
}

function hasJa4hMissingSecFetchSite(ja4h = '') {
  const clean = String(ja4h || '').trim();
  if (!clean) return false;
  const partA = clean.split('_')[0];
  return /sf0/i.test(partA);
}

function hasSecFetchMetadata(headers = null) {
  if (!headers || typeof headers !== 'object') return false;
  const present = new Set();
  for (const [key, value] of Object.entries(headers)) {
    const lower = key.toLowerCase();
    if (lower.startsWith('sec-fetch-') && String(Array.isArray(value) ? value[0] : (value ?? '')).trim() !== '') {
      present.add(lower);
    }
  }
  return present.has('sec-fetch-site') && present.has('sec-fetch-mode') && present.has('sec-fetch-dest');
}

function evaluateEdgeFingerprint(edgeFingerprint = null, { weights = null, userAgent = '', headers = null, hasSecFetchHeaders = null } = {}) {
  if (!edgeFingerprint || edgeFingerprint.edgeVerified !== true) return [];
  const w = resolveWeights(weights);
  const signals = [];
  const details = [edgeFingerprint.ja4, edgeFingerprint.tlsVersion, edgeFingerprint.httpProto]
    .filter(Boolean)
    .join(' | ');
  signals.push({
    points: 0,
    code: 'edge_ja4_verified',
    label: details ? `Verified edge fingerprint (${details})` : 'Verified edge fingerprint'
  });

  const isHttp1 = isHttp1Protocol(edgeFingerprint.httpProto, edgeFingerprint.ja4);
  const isTls12 = isTls12Version(edgeFingerprint.tlsVersion, edgeFingerprint.ja4);
  const isLegacyTls = isLegacyTlsVersion(edgeFingerprint.tlsVersion, edgeFingerprint.ja4);

  if (isLegacyTls && w.edgeLegacyTls > 0) {
    signals.push({
      points: w.edgeLegacyTls,
      code: 'edge_legacy_tls',
      label: `Legacy TLS version (${edgeFingerprint.tlsVersion || 'TLS < 1.2'}) observed at edge`
    });
  }
  if (isHttp1 && w.edgeHttp1Anomaly > 0) {
    signals.push({
      points: w.edgeHttp1Anomaly,
      code: 'edge_http1_anomaly',
      label: `Legacy HTTP/1.x protocol (${edgeFingerprint.httpProto || 'HTTP/1.1'}) observed at edge`
    });
  }
  if (isModernBrowserUserAgent(userAgent) && (isHttp1 || isTls12 || isLegacyTls) && w.edgeProtoMismatch > 0) {
    const tlsReason = isLegacyTls ? (edgeFingerprint.tlsVersion || 'TLS < 1.2') : (isTls12 ? (edgeFingerprint.tlsVersion || 'TLSv1.2') : null);
    const reasons = [tlsReason, isHttp1 ? (edgeFingerprint.httpProto || 'HTTP/1.1') : null].filter(Boolean);
    signals.push({
      points: w.edgeProtoMismatch,
      code: 'edge_proto_mismatch',
      label: `Modern browser User-Agent arrived over ${reasons.join(' / ')}`
    });
  }

  let missingFetchMetadata = false;
  if (typeof hasSecFetchHeaders === 'boolean') {
    missingFetchMetadata = !hasSecFetchHeaders;
  } else if (headers && typeof headers === 'object') {
    missingFetchMetadata = !hasSecFetchMetadata(headers);
  }
  if (missingFetchMetadata && isBrowserUserAgent(userAgent) && w.edgeJa4hMissingFetchMetadata > 0) {
    signals.push({
      points: w.edgeJa4hMissingFetchMetadata,
      code: 'edge_ja4h_missing_fetch_metadata',
      label: 'Browser User-Agent request missing sec-fetch-* headers'
    });
  }
  if (isBrowserUserAgent(userAgent) && hasJa4hMissingSecFetchSite(edgeFingerprint.ja4h) && w.edgeJa4hAnomaly > 0) {
    signals.push({
      points: w.edgeJa4hAnomaly,
      code: 'edge_ja4h_anomaly',
      label: 'Edge JA4H indicates missing sec-fetch-site (sf0) on browser-claimed request'
    });
  }

  if (isDatacenterAsOrg(edgeFingerprint.asOrg) && w.edgeDatacenterAsOrg > 0) {
    signals.push({
      points: w.edgeDatacenterAsOrg,
      code: 'edge_datacenter_as_org',
      label: `Datacenter/cloud hosting AS organization (${edgeFingerprint.asOrg}) observed at edge`
    });
  }
  return signals;
}

function validateBrowserSignals(params = {}, { nonce = '', userAgent = '', clientHintPlatform = '', clientHintUa = '', clientHintMobile = '', acceptLanguage = '', weights = null, edgeFingerprint = null, headers = null, hasSecFetchHeaders = null, secFetchDest = undefined, isDecoySalt = false } = {}) {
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
      'function_tostring_proxy',
      'webdriver_instance_descriptor',
      'webdriver_proto_descriptor',
      'webgl_get_parameter',
      'hardware_concurrency',
      'hardware_concurrency_override',
      'wasm_compile',
      'webgl_descriptor',
      'canvas_to_data_url',
      'document_create_element',
      'navigator_platform'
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
    if (rawTokens.includes('missing_window_chrome')) {
      addRisk(15, 'missing_window_chrome', 'Desktop Chromium User-Agent missing window.chrome object');
    }
    if (matchedAutomation.length === 0 && matchedHooks.length === 0 && !rawTokens.includes('missing_window_chrome') && !rawTokens.includes('canvas_unstable') && !rawTokens.includes('audio_unstable') && !rawTokens.includes('wasm_behavior')) {
      addRisk(w.browserTamper, 'browser_api_tampering', 'Browser API integrity altered');
    }
  }

  if (!/^hw_[a-f0-9]{20}$/i.test(String(params.fp || ''))) reasons.push('fingerprint_invalid');
  if (!/^gpu_[a-f0-9]{16}$/i.test(String(params.gpu_hash || ''))) reasons.push('gpu_hash_invalid');
  if (!/^cpu_[a-f0-9]{16}$/i.test(String(params.cpu_hash || ''))) reasons.push('cpu_hash_invalid');
  if (!/^[a-f0-9]{64}$/i.test(String(params.env_hash || ''))) reasons.push('environment_hash_invalid');
  if (params.hardware_hash && !/^[a-f0-9]{64}$/i.test(String(params.hardware_hash))) reasons.push('hardware_hash_invalid');
  if (params.render_hash && !/^[a-f0-9]{64}$/i.test(String(params.render_hash))) reasons.push('render_hash_invalid');
  if (params.media_hash && !/^[a-f0-9]{64}$/i.test(String(params.media_hash))) reasons.push('media_hash_invalid');
  if (!/^\d{2,5}x\d{2,5}$/.test(String(params.screen || ''))) reasons.push('screen_invalid');
  if (params.signal_version === '2d' || isDecoySalt) {
    addRisk(80, 'honeypot_decoy_sdk', 'Browser integrity anomaly');
  } else if (params.signal_version !== '2') {
    reasons.push('signal_version_invalid');
  }
  const edgeSignals = evaluateEdgeFingerprint(edgeFingerprint, { weights: w, userAgent, headers, hasSecFetchHeaders });
  const hasEdgeMissingFetch = edgeSignals.some(s => s.code === 'edge_ja4h_missing_fetch_metadata');
  const destSignal = evaluateSecFetchDest(secFetchDest, userAgent, w);
  if (destSignal && !(hasEdgeMissingFetch && destSignal.code === 'sec_fetch_dest_missing')) {
    addRisk(destSignal.points, destSignal.code, destSignal.label);
  }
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
    if (/swiftshader/.test(renderer)) {
      riskSignals.push({ points: 0, code: 'engine_spoof_mismatch', label: 'Headless SwiftShader rendering detected' });
    }
  }

  const ua = String(userAgent).toLowerCase();
  const isDeclaredAiAgent = Boolean(params.declared_ai_agent === true || params.declared_ai_agent === '1') ||
    /\b(chatgpt-user|gptbot|claude-web|anthropic-ai|perplexitybot|browseruse|openai-operator|computer-use)\b/i.test(ua);
  if (isDeclaredAiAgent) {
    riskSignals.push({ points: 0, code: 'declared_ai_agent', label: 'Declared AI browser agent detected' });
  }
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

  const chUa = String(clientHintUa || '').toLowerCase();
  const chMobile = String(clientHintMobile || '').trim();
  const isNonChromiumUa = /firefox|fxios/i.test(ua) || (/safari/i.test(ua) && !/chrome|crios|edg|opr/i.test(ua));
  if (isNonChromiumUa && (chUa || hintPlatform || chMobile)) {
    addRisk(w.clientHintMismatch, 'client_hint_non_chromium', 'Sec-CH-UA headers sent on non-Chromium User-Agent');
    riskSignals.push({ points: 0, code: 'engine_spoof_mismatch', label: 'Client Hints inconsistent with non-Chromium User-Agent' });
  } else if (chUa) {
    if (/edg\//i.test(ua) && !chUa.includes('edge')) {
      addRisk(w.clientHintMismatch, 'client_hint_brand_mismatch', 'Sec-CH-UA brand inconsistent with Edge User-Agent');
      riskSignals.push({ points: 0, code: 'engine_spoof_mismatch', label: 'Sec-CH-UA brand inconsistent with Edge User-Agent' });
    } else if (/chrome\//i.test(ua) && !/edg|opr/i.test(ua) && chUa.includes('edge')) {
      addRisk(w.clientHintMismatch, 'client_hint_brand_mismatch', 'Sec-CH-UA brand inconsistent with Chrome User-Agent');
      riskSignals.push({ points: 0, code: 'engine_spoof_mismatch', label: 'Sec-CH-UA brand inconsistent with Chrome User-Agent' });
    }
  }
  if ((chMobile === '?1' && params.is_mobile === '0') || (chMobile === '?0' && params.is_mobile === '1')) {
    addRisk(w.clientHintMismatch, 'client_hint_mobile_mismatch', 'Sec-CH-UA-Mobile inconsistent with device hardware');
  }
  if (params.max_touch_points !== undefined && params.max_touch_points !== '') {
    const touchPoints = Number(params.max_touch_points);
    if (Number.isFinite(touchPoints) && (chMobile === '?1' || /android|iphone|ipad|ipod/i.test(ua)) && touchPoints === 0) {
      addRisk(w.clientHintMismatch, 'mobile_touch_mismatch', 'Mobile User-Agent or Client Hint reported 0 maxTouchPoints');
    }
  }
  if (/^\d{2,5}x\d{2,5}$/.test(String(params.screen || ''))) {
    const [sw, sh] = String(params.screen).split('x').map(Number);
    const maxDim = Math.max(sw, sh);
    const minDim = Math.min(sw, sh);
    const hasTouch = params.max_touch_points !== undefined && params.max_touch_points !== ''
      ? Number(params.max_touch_points) > 0
      : null;
    if (params.is_mobile === '1' && minDim >= 1080 && maxDim >= 1920 && hasTouch === false) {
      addRisk(w.clientHintMismatch, 'screen_mobile_mismatch', 'Desktop-sized screen with 0 touch points claimed mobile hardware');
    } else if (params.is_mobile === '0' && maxDim > 0 && maxDim <= 900 && minDim <= 500 && hasTouch === false) {
      addRisk(w.clientHintMismatch, 'screen_mobile_mismatch', 'Phone-sized screen with 0 touch points claimed desktop hardware');
    }
  }

  const primaryAcceptLang = String(acceptLanguage || '').split(',')[0].trim().toLowerCase().split('-')[0];
  const tz = String(params.tz || '').trim();
  if (primaryAcceptLang && tz) {
    if (['ja', 'ko', 'zh', 'ru', 'ar'].includes(primaryAcceptLang) && /^(America|Atlantic)\//i.test(tz)) {
      addRisk(w.languageMismatch, 'accept_language_tz_mismatch', 'Accept-Language inconsistent with reported timezone');
    }
  }
  if (primaryAcceptLang && params.lang) {
    const primaryNavLang = String(params.lang).trim().toLowerCase().split('-')[0];
    if (primaryNavLang && primaryNavLang !== primaryAcceptLang) {
      addRisk(w.languageMismatch, 'navigator_accept_language_mismatch', 'navigator.language inconsistent with HTTP Accept-Language');
    }
  }

  if (/windows nt/.test(ua) && /metal|apple gpu/.test(renderer)) {
    addRisk(w.osRendererMismatch, 'renderer_os_mismatch', 'GPU backend inconsistent with operating system');
    riskSignals.push({ points: 0, code: 'engine_spoof_mismatch', label: 'GPU backend inconsistent with operating system' });
  }
  if (/macintosh|mac os x/.test(ua) && /direct3d|d3d\d+/.test(renderer)) {
    addRisk(w.osRendererMismatch, 'renderer_os_mismatch', 'GPU backend inconsistent with operating system');
    riskSignals.push({ points: 0, code: 'engine_spoof_mismatch', label: 'GPU backend inconsistent with operating system' });
  }
  if ((/windows nt|macintosh|mac os x/.test(ua)) && /(?:llvmpipe|mesa)/.test(renderer)) {
    addRisk(w.osRendererMismatch, 'renderer_os_mismatch', 'Linux software GPU renderer inconsistent with desktop OS User-Agent');
    riskSignals.push({ points: 0, code: 'engine_spoof_mismatch', label: 'Linux software GPU renderer inconsistent with desktop OS User-Agent' });
  }
  const fontList = String(params.font_profile || '').split(',').filter(Boolean);
  if (/windows nt/.test(ua) && fontList.includes('san_francisco')) {
    addRisk(w.osFontMismatch, 'os_font_mismatch', 'macOS system font detected on Windows User-Agent');
  }
  if (/macintosh|mac os x/.test(ua) && fontList.includes('segoe_ui')) {
    addRisk(w.osFontMismatch, 'os_font_mismatch', 'Windows system font detected on macOS User-Agent');
  }
  if (/windows nt|macintosh|mac os x/.test(ua) && fontList.includes('ubuntu')) {
    addRisk(w.osFontMismatch, 'os_font_mismatch', 'Linux system font detected on Windows/macOS User-Agent');
  }
  for (const tzSig of checkTimezoneConsistency(params, null, w)) {
    addRisk(tzSig.points, tzSig.code, tzSig.label);
  }

  const untrustedEvents = Number(params.behavior?.untrustedEvents) || 0;
  const hasSuspiciousContext = isDatacenterAsOrg(edgeFingerprint?.asOrg) ||
    (hasSecFetchHeaders === false && isBrowserUserAgent(userAgent)) ||
    untrustedEvents > 0;

  if (state.includes('canvas_unstable')) {
    if (hasSuspiciousContext) {
      addRisk(w.canvasRandomized, 'canvas_randomized', 'Canvas output changed within the same session');
    } else {
      riskSignals.push({ points: 0, code: 'canvas_randomized', label: 'Canvas output changed within the same session (privacy browser tolerance)' });
    }
  }
  if (state.includes('audio_unstable')) {
    if (hasSuspiciousContext) {
      addRisk(w.audioRandomized, 'audio_randomized', 'Audio output changed within the same session');
    } else {
      riskSignals.push({ points: 0, code: 'audio_randomized', label: 'Audio output changed within the same session (privacy browser tolerance)' });
    }
  }

  if (params.behavior && typeof params.behavior === 'object') {
    const b = params.behavior;
    const pointerMoves = Number(b.pointerMoves) || 0;
    const directionChanges = Number(b.directionChanges) || 0;
    const keyCount = Number(b.keyCount) || 0;
    const scrollCount = Number(b.scrollCount) || 0;
    const touchCount = Number(b.touchCount) || 0;
    const timeToVerifyMs = Number(b.timeToVerifyMs);
    const totalInputs = pointerMoves + scrollCount + touchCount + keyCount;

    if (untrustedEvents > 0) {
      addRisk(Math.min(45, 25 + Math.min(untrustedEvents - 1, 4) * 5), 'untrusted_synthetic_events', 'Untrusted synthetic DOM input events detected');
    }
    if (Number.isFinite(timeToVerifyMs) && timeToVerifyMs >= 0 && timeToVerifyMs < 400 && totalInputs === 0) {
      addRisk(w.syntheticInteraction, 'zero_interaction_fast_submit', 'Verification submitted in <400ms with zero human input events');
    } else if (pointerMoves >= 8 && directionChanges === 0) {
      addRisk(Math.round(w.syntheticInteraction * 30 / 35), 'synthetic_interaction', 'Perfectly linear pointer path with zero direction changes');
    }
  }

  for (const edgeSig of edgeSignals) {
    riskSignals.push(edgeSig);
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

function normalizeIp(ip) {
  return sharedNormalizeIp(ip, { lowercase: true });
}

function expandIpv6Hextets(ip) {
  const clean = normalizeIp(ip);
  if (!clean || !clean.includes(':') || clean.includes('.')) return null;
  const halves = clean.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = 8 - (left.length + right.length);
  if (halves.length === 1 && left.length !== 8) return null;
  if (halves.length === 2 && missing < 0) return null;
  const full = halves.length === 2
    ? [...left, ...Array(missing).fill('0'), ...right]
    : left;
  if (full.length !== 8 || full.some(h => !/^[0-9a-f]{1,4}$/.test(h))) return null;
  return full.map(h => h.padStart(4, '0'));
}

function getSubnetPrefix(ip) {
  const clean = normalizeIp(ip);
  if (!clean) return '';
  if (clean.includes('.')) {
    const parts = clean.split('.');
    if (parts.length === 4 && parts.every(p => /^\d+$/.test(p))) {
      return parts.slice(0, 3).join('.');
    }
    return '';
  }
  const hextets = expandIpv6Hextets(clean);
  if (hextets) {
    return hextets.slice(0, 4).join(':');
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
  const fingerprintMatch = matchesIdentifier('deviceFingerprint', record.device_fingerprint);
  const hardwareMatch = matchesIdentifier('hardwareHash', record.hardware_hash);
  const renderMatch = matchesIdentifier('renderHash', record.render_hash);
  if (fingerprintMatch) add(w.deviceFingerprint, 'Browser hardware fingerprint match');
  if (matchesIdentifier('hardwareHash', record.hardware_hash)) add(w.hardwareHash, 'Hardware sub-hash match');
  if (matchesIdentifier('renderHash', record.render_hash)) add(w.renderHash, 'Render sub-hash match');

  const gpuMatch = matchesIdentifier('gpuHash', record.gpu_hash);
  const cpuMatch = matchesIdentifier('cpuHash', record.cpu_hash);
  const webglCapsMatch = matchesIdentifier('webglCaps', record.webgl_caps);
  const environmentMatch = matchesIdentifier('environmentHash', record.environment_hash);
  const mediaCapabilitiesMatch = matchesIdentifier('mediaCapabilitiesHash', record.media_capabilities_hash);
  const ipMatch = same(current.ipAddress, record.ip_address);
  const subnetMatch = !ipMatch && sameSubnet(current.ipAddress, record.ip_address);
  const networkHashMatch = !ipMatch && !subnetMatch && matchesIdentifier('networkHash', record.network_hash);
  const sharedNetwork = (ipMatch || subnetMatch) && !current.isVpn;
  const strong = Boolean(
    deviceCookieMatch ||
    ((fingerprintMatch || hardwareMatch) && renderMatch) ||
    (fingerprintMatch && sharedNetwork)
  );
  if (networkHashMatch) add(w.networkHash, 'Network subnet/ASN sub-hash match');

  if (gpuMatch) add(w.gpuHash, 'GPU signature match');
  if (cpuMatch) add(w.cpuHash, 'CPU/audio signature match');
  if (webglCapsMatch && Number(current.cpu) > 0 && Number(current.cpu) === Number(record.cpu_cores)) {
    add(w.webglAndCpu, 'WebGL capabilities and CPU core count match');
  }
  if (environmentMatch) add(w.environmentHash, 'Browser environment signature match');
  if (mediaCapabilitiesMatch) add(w.mediaCapabilitiesHash, 'Media device capabilities match');
  let recentIpMatch = false;
  if (ipMatch) {
    const verifiedAt = new Date(record.verified_at || 0).getTime();
    const recent = Number.isFinite(verifiedAt) && verifiedAt > 0 && Date.now() - verifiedAt <= 30 * 60 * 1000;
    recentIpMatch = recent;
    add(recent ? w.recentIp : w.historicalIp, recent ? 'Same network/IP within 30 minutes' : 'Historical network/IP match');
  } else if (subnetMatch && w.recentIp > 0) {
    add(Math.max(5, Math.min(15, Math.round(w.recentIp * 0.5))), 'Same /24 network subnet match');
  }
  if (gpuMatch && cpuMatch) add(w.gpuAndCpu, 'Combined GPU and CPU signature match');

  // Guard against false positives when two unrelated users own the same laptop/phone model.
  // Without a cookie or recent IP link, cap soft network-link matches at 50 and hardware-only collisions below reviewThreshold.
  const hasStrongLink = deviceCookieMatch || recentIpMatch;
  const hasSoftNetworkLink = subnetMatch || networkHashMatch || ipMatch;
  const capHardwareOnly = options.capHardwareOnly !== false;
  const reviewThreshold = Number.isFinite(Number(options.reviewThreshold)) ? Number(options.reviewThreshold) : 40;
  const defaultHardwareCap = Math.max(0, Math.min(30, reviewThreshold - 5));
  const hardwareOnlyCap = Number.isFinite(Number(options.hardwareOnlyCap))
    ? Math.max(0, Math.min(100, Number(options.hardwareOnlyCap)))
    : defaultHardwareCap;
  const softNetworkCap = 50;

  let finalScore = Math.min(score, 100);
  if (capHardwareOnly && !hasStrongLink) {
    if (hasSoftNetworkLink && finalScore > softNetworkCap) {
      finalScore = softNetworkCap;
      signals.push({
        points: 0,
        label: `Soft network-link match capped at ${softNetworkCap} (shared subnet/network/historical IP without cookie or recent IP)`
      });
    } else if (!hasSoftNetworkLink && finalScore > hardwareOnlyCap) {
      finalScore = hardwareOnlyCap;
      signals.push({
        points: 0,
        label: `Hardware-only match capped at ${hardwareOnlyCap} (no shared cookie, IP, or /24 subnet)`
      });
    }
  }

  return { record, score: finalScore, signals, strong };
}

const ANCHOR_INELIGIBLE_STATUSES = ['review', 'step_up'];

function selectAnchorMatch(current, candidates, highestMatch, weights = null, options = {}) {
  const eligible = (candidates || []).filter(c => c.user_id && !ANCHOR_INELIGIBLE_STATUSES.includes(c.status));
  const nonBlocked = findHighestRisk(current, eligible.filter(c => c.status !== 'blocked'), weights, options);
  if (nonBlocked && nonBlocked.strong && nonBlocked.score >= 30) return nonBlocked;
  if (highestMatch && eligible.includes(highestMatch.record)) return highestMatch;
  return null;
}

function findHighestRisk(current, records, weights = null, options = {}) {
  return (records || [])
    .map(record => scoreCandidate(current, record, weights, options))
    .sort((left, right) => right.score - left.score)[0] || null;
}

module.exports = {
  DEFAULT_SCORING_WEIGHTS,
  CANDIDATE_REBALANCE_WEIGHTS,
  evaluateSecFetchDest,
  getSubnetPrefix,
  checkTimezoneConsistency,
  checkPowSolveTiming,
  evaluateEdgeFingerprint,
  hasSecFetchMetadata,
  resolveWeights,
  expectedIntegrityHash,
  validateBrowserSignals,
  scoreCandidate,
  findHighestRisk,
  selectAnchorMatch
};
