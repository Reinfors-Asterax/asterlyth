(function (root, factory) {
  var api = factory();
  if (typeof window !== 'undefined') {
    window.AstgatVerify = api;
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.AstgatVerify = api;
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  async function digest(text) {
    const bytes = new TextEncoder().encode(String(text));
    const result = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(result))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  async function solvePoW(challenge, difficulty = 4, signal = { isCancelled: false }) {
    const encoder = new TextEncoder();
    let counter = 0;
    const chunkSize = 1000;

    while (!signal.isCancelled) {
      for (let i = 0; i < chunkSize; i++) {
        const data = encoder.encode(`${challenge}:${counter}`);
        const buf = await crypto.subtle.digest('SHA-256', data);
        const u8 = new Uint8Array(buf);

        let match = true;
        let zeroesNeeded = difficulty;
        for (let b = 0; b < Math.floor(difficulty / 2); b++) {
          if (u8[b] !== 0) {
            match = false;
            break;
          }
          zeroesNeeded -= 2;
        }
        if (match && zeroesNeeded === 1) {
          if ((u8[Math.floor(difficulty / 2)] & 0xF0) !== 0) match = false;
        }
        if (match) return String(counter);
        counter++;
      }
      await new Promise(r => setTimeout(r, 0));
    }
    return null;
  }

  function getGpu() {
    try {
      const gl = document.createElement('canvas').getContext('webgl');
      const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
      if (!gl || !info) return 'unknown_gpu';
      return `${gl.getParameter(info.UNMASKED_VENDOR_WEBGL) || ''} ${gl.getParameter(info.UNMASKED_RENDERER_WEBGL) || ''}`
        .replace(/ANGLE\s*\(|Direct3D\d+|vs_\d+_\d+|ps_\d+_\d+|Google Inc\.|Google|Microsoft|OpenGL.*$|PCIe.*$|SSE\d*/gi, '')
        .replace(/[(),]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase() || 'unknown_gpu';
    } catch {
      return 'gpu_error';
    }
  }

  function getGlCaps() {
    try {
      const gl = document.createElement('canvas').getContext('webgl');
      if (!gl) return 'no_gl';
      return [
        gl.MAX_TEXTURE_SIZE,
        gl.MAX_RENDERBUFFER_SIZE,
        gl.MAX_VERTEX_UNIFORM_VECTORS,
        gl.MAX_FRAGMENT_UNIFORM_VECTORS
      ].map(k => gl.getParameter(k)).join('_');
    } catch {
      return 'gl_err';
    }
  }

  function getWebGlDetails() {
    try {
      const gl = document.createElement('canvas').getContext('webgl');
      if (!gl) return { renderer: 'no_gl', extensions: 0 };
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return {
        renderer: String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '').slice(0, 240),
        extensions: gl.getSupportedExtensions()?.length || 0
      };
    } catch {
      return { renderer: 'gl_error', extensions: 0 };
    }
  }

  async function inspectRuntimeEnvironment(challenge = '') {
    const reasons = [];
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 60;

    const renderCanvas = async () => {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.textBaseline = 'alphabetic';
      ctx.font = '17px Arial';
      ctx.fillStyle = '#173b72';
      ctx.fillRect(3, 4, 67, 29);
      ctx.fillStyle = '#f1c40f';
      ctx.fillText(`Astgat ${challenge.slice(0, 8)} \u2603 \ud83d\udd12`, 11, 33);
      return digest(canvas.toDataURL());
    };

    const firstCanvasHash = await renderCanvas();
    const secondCanvasHash = await renderCanvas();
    if (firstCanvasHash !== secondCanvasHash) reasons.push('canvas_unstable');

    let wasmState = 'unsupported';
    try {
      const bytes = Uint8Array.from([0, 97, 115, 109, 1, 0, 0, 0, 1, 7, 1, 96, 2, 127, 127, 1, 127, 3, 2, 1, 0, 7, 7, 1, 3, 97, 100, 100, 0, 0, 10, 9, 1, 7, 0, 32, 0, 32, 1, 106, 11]);
      const mod = await WebAssembly.instantiate(bytes);
      wasmState = mod.instance.exports.add(19, 23) === 42 ? 'ok' : 'invalid';
    } catch {
      wasmState = typeof WebAssembly === 'object' ? 'error' : 'unsupported';
    }
    if (wasmState !== 'ok') reasons.push('wasm_behavior');

    const measure = document.createElement('canvas').getContext('2d');
    measure.font = '72px monospace';
    const baseline = measure.measureText('mmmmmmmmmmlli').width;
    const fontProfile = ['Segoe UI', 'Helvetica Neue', 'Ubuntu', 'San Francisco', 'Calibri']
      .filter(font => {
        measure.font = `72px "${font}", monospace`;
        return measure.measureText('mmmmmmmmmmlli').width !== baseline;
      })
      .map(font => font.replace(/\s+/g, '_').toLowerCase())
      .join(',') || 'none';

    const timings = [];
    for (let sample = 0; sample < 12; sample += 1) {
      const start = performance.now();
      let value = sample;
      for (let idx = 0; idx < 2500; idx += 1) value = Math.imul(value ^ idx, 2654435761);
      timings.push(performance.now() - start + (value === Number.MIN_VALUE ? 1 : 0));
    }
    const mean = timings.reduce((sum, v) => sum + v, 0) / timings.length;
    const timingJitter = Math.sqrt(timings.reduce((sum, v) => sum + ((v - mean) ** 2), 0) / timings.length);

    return { reasons, canvasHash: firstCanvasHash, wasmState, fontProfile, timingJitter };
  }

  async function getAudio() {
    try {
      const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!Offline) return 'no_audio';
      const context = new Offline(1, 44100, 44100);
      const oscillator = context.createOscillator();
      const compressor = context.createDynamicsCompressor();
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(10000, 0);
      compressor.threshold.setValueAtTime(-50, 0);
      compressor.knee.setValueAtTime(40, 0);
      compressor.ratio.setValueAtTime(12, 0);
      compressor.attack.setValueAtTime(0, 0);
      compressor.release.setValueAtTime(0.25, 0);
      oscillator.connect(compressor);
      compressor.connect(context.destination);
      oscillator.start(0);
      const samples = (await context.startRendering()).getChannelData(0);
      let value = 0;
      for (let idx = 4500; idx < 5000; idx += 1) value += Math.abs(samples[idx]);
      return value.toFixed(5);
    } catch {
      return 'audio_error';
    }
  }

  function mobileHardware(gpu) {
    const value = `${gpu} ${navigator.platform || ''} ${navigator.userAgent || ''}`.toLowerCase();
    return /adreno|mali|apple gpu|apple a|powervr|sgx|xclipse|immortalis|android|iphone|ipad|ipod|harmonyos|mobile/.test(value);
  }

  function inspectApiIntegrity() {
    const reasons = [];
    let frame;
    try {
      frame = document.createElement('iframe');
      frame.hidden = true;
      document.documentElement.appendChild(frame);
      const cleanWindow = frame.contentWindow;
      const cleanToString = cleanWindow.Function.prototype.toString;
      const isNative = fn => typeof fn === 'function' && /\[native code\]/.test(cleanToString.call(fn));
      const glPrototype = window.WebGLRenderingContext?.prototype;
      const hardwareGetter = Object.getOwnPropertyDescriptor(window.Navigator?.prototype || {}, 'hardwareConcurrency')?.get;
      const wasmCompile = cleanWindow.WebAssembly?.compile;

      if (glPrototype?.getParameter && !isNative(glPrototype.getParameter)) reasons.push('webgl_get_parameter');
      if (hardwareGetter && !isNative(hardwareGetter)) reasons.push('hardware_concurrency');
      if (!isNative(Function.prototype.toString)) reasons.push('function_to_string');
      if (wasmCompile && !isNative(wasmCompile)) reasons.push('wasm_compile');
      if (Object.prototype.hasOwnProperty.call(navigator, 'hardwareConcurrency')) reasons.push('hardware_concurrency_override');
      if (Object.prototype.hasOwnProperty.call(glPrototype || {}, 'getParameter') &&
        Object.getOwnPropertyDescriptor(glPrototype, 'getParameter')?.writable === false) reasons.push('webgl_descriptor');
    } catch {
      // Optional APIs
    } finally {
      frame?.remove();
    }
    return [...new Set(reasons)].sort();
  }

  async function collectSignals(nonce) {
    const runtime = await inspectRuntimeEnvironment(nonce);
    const webgl = getWebGlDetails();
    const integrityReasons = inspectApiIntegrity();
    const integrityState = integrityReasons.length ? `tampered:${integrityReasons.join(',')}` : 'ok';
    const gpu = getGpu();
    const gl = getGlCaps();
    const audio = await getAudio();
    const cpu = navigator.hardwareConcurrency || 0;
    const platform = navigator.platform || '';
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown_tz';
    const env = `ENV:${timezone}|LANG:${navigator.language || ''}|LANGS:${(navigator.languages || []).join(',')}|MEM:${navigator.deviceMemory || 0}|DEPTH:${screen.colorDepth || 0}|PIXEL:${window.devicePixelRatio || 1}|COOKIE:${navigator.cookieEnabled ? 1 : 0}`;

    let mediaHash = '';
    try {
      const devices = (await navigator.mediaDevices?.enumerateDevices?.()) || [];
      const counts = devices.reduce((all, item) => ({ ...all, [item.kind]: (all[item.kind] || 0) + 1 }), {});
      mediaHash = await digest(`MEDIA:${counts.audioinput || 0}|${counts.videoinput || 0}|${counts.audiooutput || 0}`);
    } catch {
      // Optional
    }

    const hardware = await digest(`GPU:[${gpu}]|RAWGL:[${webgl.renderer}]|GL:[${gl}]|CPU:[${cpu}]|PLAT:[${platform.toLowerCase()}]|TZ:[${timezone}]|FONTS:[${runtime.fontProfile}]|CANVAS:[${runtime.canvasHash}]`);

    return {
      fp: `hw_${hardware.slice(0, 20)}`,
      gpu,
      gpu_hash: `gpu_${(await digest(`GPU:${gpu}`)).slice(0, 16)}`,
      cpu_hash: `cpu_${(await digest(`CPU:${cpu}|GL:${gl}|AUDIO:${audio}`)).slice(0, 16)}`,
      screen: `${screen.width}x${screen.height}`,
      cpu,
      plat: platform,
      audio,
      gl,
      webgl_renderer: webgl.renderer,
      webgl_extensions: webgl.extensions,
      canvas_hash: runtime.canvasHash,
      wasm_state: runtime.wasmState,
      font_profile: runtime.fontProfile,
      timing_jitter: runtime.timingJitter.toFixed(4),
      signal_version: '2',
      env_hash: await digest(env),
      media_hash: mediaHash,
      integrity_state: integrityState,
      integrity_hash: await digest(`${nonce}|${integrityState}`),
      webrtc_ip: '',
      is_mobile: mobileHardware(gpu) ? '1' : '0'
    };
  }

  async function verify({ baseUrl = '', sessionId = null, siteKey = null, turnstileToken = '', onProgress = null } = {}) {
    const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
    const progress = step => { if (typeof onProgress === 'function') onProgress(step); };

    progress('context');
    const query = sessionId
      ? `?session=${encodeURIComponent(sessionId)}`
      : siteKey
        ? `?siteKey=${encodeURIComponent(siteKey)}`
        : '';
    const ctxUrl = `${cleanBase}/api/gateway/context${query}`;
    const ctxRes = await fetch(ctxUrl, { credentials: 'include' });
    const ctx = await ctxRes.json();
    if (!ctxRes.ok || !ctx.success) {
      throw new Error(ctx.error || 'Failed to initialize verification context.');
    }

    progress('signals');
    const [signals, powSolution] = await Promise.all([
      collectSignals(ctx.nonce),
      ctx.powChallenge ? solvePoW(ctx.powChallenge, ctx.powDifficulty || 4) : Promise.resolve('')
    ]);

    progress('submitting');
    const verifyRes = await fetch(`${cleanBase}/api/gateway/verify`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...signals,
        siteKey: siteKey || undefined,
        csrf_nonce: ctx.nonce,
        pow_solution: powSolution,
        device_token: ctx.deviceToken,
        'cf-turnstile-response': turnstileToken || ''
      })
    });

    const data = await verifyRes.json();
    if (!verifyRes.ok && !data.result) {
      throw new Error(data.error || 'Verification request failed.');
    }

    progress('completed');
    return data;
  }

  function render(target, options = {}) {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) throw new Error('ASTGAT widget container not found.');
    const siteKey = options.siteKey || el.getAttribute('data-sitekey');
    if (!siteKey) throw new Error('siteKey is required to render ASTGAT widget.');
    const baseUrl = options.baseUrl || el.getAttribute('data-baseurl') || '';
    const inputName = options.inputName || el.getAttribute('data-input-name') || 'astgat-token';

    el.innerHTML = '';
    const box = document.createElement('div');
    box.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;border-radius:8px;border:1px solid #262626;background:#171717;color:#f5f5f5;font-family:system-ui,-apple-system,sans-serif;font-size:12px;';
    const statusText = document.createElement('span');
    statusText.textContent = 'Verifying browser integrity...';
    const badge = document.createElement('span');
    badge.textContent = 'ASTGAT';
    badge.style.cssText = 'font-size:10px;font-weight:700;letter-spacing:.06em;color:#a3a3a3;';
    box.appendChild(statusText);
    box.appendChild(badge);

    const hidden = document.createElement('input');
    hidden.type = 'hidden';
    hidden.name = inputName;
    el.appendChild(box);
    el.appendChild(hidden);

    verify({ baseUrl, siteKey })
      .then(data => {
        if (data.verificationToken) {
          hidden.value = data.verificationToken;
        }
        const ok = data.result?.status !== 'blocked';
        statusText.textContent = ok ? '✓ Verified by ASTGAT' : '✕ Verification blocked';
        statusText.style.color = ok ? '#34d399' : '#f87171';
        if (typeof options.onVerify === 'function') options.onVerify(data.verificationToken, data);
      })
      .catch(err => {
        statusText.textContent = '✕ Verification failed';
        statusText.style.color = '#f87171';
        if (typeof options.onError === 'function') options.onError(err);
      });

    return el;
  }

  if (typeof document !== 'undefined') {
    const autoMount = () => {
      document.querySelectorAll('.astgat-widget[data-sitekey]').forEach(el => {
        if (!el.dataset.astgatMounted) {
          el.dataset.astgatMounted = '1';
          render(el);
        }
      });
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', autoMount);
    } else {
      autoMount();
    }
  }

  function openModal({ baseUrl = '', sessionId, onComplete, onError } = {}) {
    if (!sessionId) throw new Error('sessionId is required for openModal.');
    const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
    const url = `${cleanBase}/verify?session=${encodeURIComponent(sessionId)}&embed=popup`;

    const width = 480;
    const height = 640;
    const left = Math.max(0, (window.screen.width - width) / 2);
    const top = Math.max(0, (window.screen.height - height) / 2);
    const popup = window.open(url, 'astgat_verify', `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`);

    if (!popup) {
      const err = new Error('Popup was blocked by the browser.');
      if (typeof onError === 'function') onError(err);
      return null;
    }

    const expectedOrigin = cleanBase ? new URL(cleanBase, window.location.origin).origin : window.location.origin;

    function handleMessage(event) {
      if (event.origin !== expectedOrigin) return;
      if (event.data && event.data.type === 'astgat:verified') {
        window.removeEventListener('message', handleMessage);
        if (typeof onComplete === 'function') onComplete(event.data.payload);
      }
    }

    window.addEventListener('message', handleMessage);
    return popup;
  }

  return {
    digest,
    solvePoW,
    collectSignals,
    verify,
    render,
    openModal
  };
}));
