(function (root, factory) {
  var api = factory();
  if (typeof window !== 'undefined') {
    window.AsterlythVerify = api;
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.AsterlythVerify = api;
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const ENVELOPE_SALT = typeof __ASTERLYTH_ENVELOPE_SALT__ !== 'undefined' ? __ASTERLYTH_ENVELOPE_SALT__ : 'asterlyth-payload-v1:';
  const ENVELOPE_PUBLIC_KEY = typeof __ASTERLYTH_ENVELOPE_PUBLIC_KEY__ !== 'undefined'
    ? __ASTERLYTH_ENVELOPE_PUBLIC_KEY__
    : '';
  const POW_SALT = typeof __ASTERLYTH_POW_SALT__ !== 'undefined' ? __ASTERLYTH_POW_SALT__ : '';
  const { DEFAULT_STREAM_KEY, runVm, syncSha256Hex, xorHex } = require('../shared/vmEngine');
  const VM_KEY_PART_A = typeof __ASTERLYTH_KEY_A__ !== 'undefined' ? __ASTERLYTH_KEY_A__ : DEFAULT_STREAM_KEY;
  const POW_WORKER_CODE = typeof __ASTERLYTH_POW_WORKER_CODE__ !== 'undefined'
    ? __ASTERLYTH_POW_WORKER_CODE__
    : `self.onmessage=async(e)=>{const{challenge,difficulty,maxIterations}=e.data;const encoder=new TextEncoder;const fullBytes=Math.floor(difficulty/2);const hasOddNibble=difficulty%2===1;let counter=0;while(counter<maxIterations){const data=encoder.encode(challenge+':'+${JSON.stringify(POW_SALT)}+counter);const buf=await crypto.subtle.digest('SHA-256',data);const u8=new Uint8Array(buf);let match=true;for(let b=0;b<fullBytes;b++){if(u8[b]!==0){match=false;break;}}if(match&&hasOddNibble&&(u8[fullBytes]&0xF0)!==0)match=false;if(match){self.postMessage({solution:String(counter)});return;}counter++;}self.postMessage({solution:null});};`;
  const BUILD_SLOT = typeof __ASTERLYTH_BUILD_SLOT__ !== 'undefined' ? __ASTERLYTH_BUILD_SLOT__ : 0;
  let vmRunnerSourceHash = null;
  let vmRunnerSourceHashPromise = null;
  let cleanNativeToString = null;
  let envelopePublicCryptoKeyPromise = null;

  function getWebCrypto() {
    try {
      const hasWindowCrypto = typeof window !== 'undefined' && 'crypto' in window;
      const cryptoApi = hasWindowCrypto ? window.crypto : globalThis.crypto;
      return cryptoApi?.subtle ? cryptoApi : null;
    } catch {
      return null;
    }
  }

  function isHttpsEndpoint(baseUrl) {
    try {
      const pageUrl = typeof window !== 'undefined' ? window.location?.href : '';
      const endpoint = new URL(baseUrl || pageUrl, pageUrl || undefined);
      return endpoint.protocol === 'https:' || Boolean(pageUrl && new URL(pageUrl).protocol === 'https:');
    } catch {
      return false;
    }
  }

  async function digest(text) {
    const cryptoApi = getWebCrypto();
    if (!cryptoApi) throw new Error('Web Crypto API is unavailable.');
    const bytes = new TextEncoder().encode(String(text));
    const result = await cryptoApi.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(result))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  if (getWebCrypto()) {
    vmRunnerSourceHashPromise = digest(Function.prototype.toString.call(runVm));
  }

  async function captureVmRunnerHash() {
    if (!vmRunnerSourceHash) {
      vmRunnerSourceHash = await (
        vmRunnerSourceHashPromise || digest(Function.prototype.toString.call(runVm))
      );
    }
  }

  async function isVmRunnerTampered() {
    return await digest(Function.prototype.toString.call(runVm)) !== vmRunnerSourceHash;
  }

  const POW_DEFAULT_TIMEOUT_MS = 15000;
  const POW_MAX_ITERATIONS = 2500000;

  async function solvePoWMainThread(challenge, difficulty = 4, signal = { isCancelled: false }, options = {}) {
    const encoder = new TextEncoder();
    let counter = 0;
    const chunkSize = 100;
    const fullBytes = Math.floor(difficulty / 2);
    const hasOddNibble = difficulty % 2 === 1;
    const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : POW_DEFAULT_TIMEOUT_MS;
    const maxIterations = Number(options.maxIterations) > 0 ? Number(options.maxIterations) : POW_MAX_ITERATIONS;
    const deadline = Date.now() + timeoutMs;

    while (!signal.isCancelled && !signal.aborted) {
      if (Date.now() > deadline || counter >= maxIterations) {
        return null;
      }
      for (let i = 0; i < chunkSize; i++) {
        if (counter >= maxIterations) return null;
        const data = encoder.encode(`${challenge}:${POW_SALT}${counter}`);
        const buf = await crypto.subtle.digest('SHA-256', data);
        const u8 = new Uint8Array(buf);

        let match = true;
        for (let b = 0; b < fullBytes; b++) {
          if (u8[b] !== 0) {
            match = false;
            break;
          }
        }
        if (match && hasOddNibble && (u8[fullBytes] & 0xF0) !== 0) {
          match = false;
        }
        if (match) return String(counter);
        counter++;
      }
      await new Promise(r => setTimeout(r, 0));
    }
    return null;
  }

  function solvePoW(challenge, difficulty = 4, signal = { isCancelled: false }, options = {}) {
    if (!getWebCrypto()) return Promise.resolve(null);
    const safeDifficulty = Math.max(1, Math.min(6, Number(difficulty) || 4));
    const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : POW_DEFAULT_TIMEOUT_MS;
    const maxIterations = Number(options.maxIterations) > 0 ? Number(options.maxIterations) : POW_MAX_ITERATIONS;

    if (signal?.isCancelled || signal?.aborted) {
      return Promise.resolve(null);
    }

    if (typeof Worker !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof crypto?.subtle?.digest === 'function') {
      return new Promise(resolve => {
        let settled = false;
        let workerUrl = '';
        let worker = null;
        let timeoutId = null;
        let pollCancelId = null;

        const cleanup = () => {
          if (timeoutId) clearTimeout(timeoutId);
          if (pollCancelId) clearInterval(pollCancelId);
          try { worker?.terminate(); } catch {}
          if (workerUrl) {
            try { URL.revokeObjectURL(workerUrl); } catch {}
          }
        };

        const finish = value => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve(value);
        };

        const fallbackOrFail = () => {
          if (settled) return;
          if (safeDifficulty <= 4) {
            cleanup();
            settled = true;
            solvePoWMainThread(challenge, safeDifficulty, signal, { timeoutMs, maxIterations }).then(resolve, () => resolve(null));
          } else {
            finish(null);
          }
        };

        timeoutId = setTimeout(() => finish(null), timeoutMs);
        if (typeof signal?.addEventListener === 'function') {
          signal.addEventListener('abort', () => finish(null), { once: true });
        } else {
          pollCancelId = setInterval(() => {
            if (signal?.isCancelled || signal?.aborted) finish(null);
          }, 150);
        }

        try {
          workerUrl = URL.createObjectURL(new Blob([POW_WORKER_CODE], { type: 'application/javascript' }));
          worker = new Worker(workerUrl);
          worker.onmessage = e => finish(e.data?.solution ?? null);
          worker.onerror = () => fallbackOrFail();
          worker.postMessage({ challenge, difficulty: safeDifficulty, maxIterations });
        } catch {
          fallbackOrFail();
        }
      });
    }
    if (safeDifficulty > 4) return Promise.resolve(null);
    return solvePoWMainThread(challenge, safeDifficulty, signal, { timeoutMs, maxIterations });
  }

  function yieldToBrowser() {
    return new Promise(resolve => {
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => resolve());
      } else {
        setTimeout(resolve, 0);
      }
    });
  }

  function getWebGlSnapshot() {
    let gl = null;
    try {
      gl = document.createElement('canvas').getContext('webgl');
      if (!gl) {
        return {
          gpu: 'unknown_gpu',
          glCaps: 'no_gl',
          webgl: { renderer: 'no_gl', extensions: 0 }
        };
      }
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = !info
        ? 'unknown_gpu'
        : `${gl.getParameter(info.UNMASKED_VENDOR_WEBGL) || ''} ${gl.getParameter(info.UNMASKED_RENDERER_WEBGL) || ''}`
            .replace(/ANGLE\s*\(|Direct3D\d+|vs_\d+_\d+|ps_\d+_\d+|Google Inc\.|Google|Microsoft|OpenGL.*$|PCIe.*$|SSE\d*/gi, '')
            .replace(/[(),]/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase() || 'unknown_gpu';

      const glCaps = [
        gl.MAX_TEXTURE_SIZE,
        gl.MAX_RENDERBUFFER_SIZE,
        gl.MAX_VERTEX_UNIFORM_VECTORS,
        gl.MAX_FRAGMENT_UNIFORM_VECTORS
      ].map(k => gl.getParameter(k)).join('_');

      const webgl = {
        renderer: String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '').slice(0, 240),
        extensions: gl.getSupportedExtensions()?.length || 0
      };

      return { gpu, glCaps, webgl };
    } catch {
      return {
        gpu: 'gpu_error',
        glCaps: 'gl_err',
        webgl: { renderer: 'gl_error', extensions: 0 }
      };
    } finally {
      try {
        gl?.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {}
    }
  }

  async function inspectRuntimeEnvironment(challenge = '') {
    const reasons = [];
    let firstCanvasHash = '';
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 240;
      canvas.height = 60;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const renderCanvas = async () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.textBaseline = 'alphabetic';
          ctx.font = '17px Arial';
          ctx.fillStyle = '#173b72';
          ctx.fillRect(3, 4, 67, 29);
          ctx.fillStyle = '#f1c40f';
          ctx.fillText('Asterlyth \u2603 \ud83d\udd12', 11, 33);
          return digest(canvas.toDataURL());
        };
        firstCanvasHash = await renderCanvas();
        const secondCanvasHash = await renderCanvas();
        if (firstCanvasHash !== secondCanvasHash) reasons.push('canvas_unstable');
      } else {
        firstCanvasHash = await digest('canvas_unavailable');
      }
    } catch {
      firstCanvasHash = await digest('canvas_restricted');
    }

    let wasmState = 'unsupported';
    try {
      const bytes = Uint8Array.from([0, 97, 115, 109, 1, 0, 0, 0, 1, 7, 1, 96, 2, 127, 127, 1, 127, 3, 2, 1, 0, 7, 7, 1, 3, 97, 100, 100, 0, 0, 10, 9, 1, 7, 0, 32, 0, 32, 1, 106, 11]);
      const mod = await WebAssembly.instantiate(bytes);
      wasmState = mod.instance.exports.add(19, 23) === 42 ? 'ok' : 'invalid';
    } catch {
      wasmState = typeof WebAssembly === 'object' ? 'error' : 'unsupported';
    }
    if (wasmState !== 'ok') reasons.push('wasm_behavior');

    let fontProfile = 'none';
    try {
      const measure = document.createElement('canvas').getContext('2d');
      if (measure) {
        measure.font = '72px monospace';
        const baseline = measure.measureText('mmmmmmmmmmlli').width;
        fontProfile = ['Segoe UI', 'Helvetica Neue', 'Ubuntu', 'San Francisco', 'Calibri']
          .filter(font => {
            measure.font = `72px "${font}", monospace`;
            return measure.measureText('mmmmmmmmmmlli').width !== baseline;
          })
          .map(font => font.replace(/\s+/g, '_').toLowerCase())
          .join(',') || 'none';
      }
    } catch {
      fontProfile = 'none';
    }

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
    const renderSample = async () => {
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
    };
    try {
      const first = await renderSample();
      if (first === 'no_audio') return { value: 'no_audio', unstable: false };
      const second = await renderSample();
      return { value: first, unstable: first !== second };
    } catch {
      return { value: 'audio_error', unstable: false };
    }
  }

  function mobileHardware(gpu) {
    const value = `${gpu} ${navigator.platform || ''} ${navigator.userAgent || ''}`.toLowerCase();
    return /adreno|mali|apple gpu|apple a|powervr|sgx|xclipse|immortalis|android|iphone|ipad|ipod|harmonyos|mobile/.test(value);
  }

  function collectAutomationMarkers() {
    const reasons = [];
    try {
      if (navigator.webdriver) reasons.push('webdriver');
      if (window.__playwright || window.__pw_manual || window.__puppeteer_evaluation_script__) reasons.push('automation_runtime');
      if (window.__selenium_unwrapped || window.__webdriver_evaluate || window.__driver_evaluate || window.domAutomation || window.domAutomationController) reasons.push('selenium_runtime');
      if (window._phantom || window.callPhantom || window.__nightmare) reasons.push('headless_runtime');
      if (Object.keys(window).some(k => /^cdc_[a-z0-9]+/i.test(k)) || Object.keys(document || {}).some(k => /^\$cdc_/i.test(k))) reasons.push('chromedriver_cdc');
    } catch {
      // Optional
    }
    return reasons;
  }

  function inspectNativeApiSurface(cleanWindow, cleanToString) {
    const reasons = [];
    const isNative = fn => typeof fn === 'function' && /\[native code\]/.test(cleanToString.call(fn));
    const glPrototype = window.WebGLRenderingContext?.prototype;
    const hardwareGetter = Object.getOwnPropertyDescriptor(window.Navigator?.prototype || {}, 'hardwareConcurrency')?.get;
    const platformGetter = Object.getOwnPropertyDescriptor(window.Navigator?.prototype || {}, 'platform')?.get;
    const canvasToDataUrl = window.HTMLCanvasElement?.prototype?.toDataURL;
    const docCreateElement = window.Document?.prototype?.createElement;
    const wasmCompile = cleanWindow.WebAssembly?.compile;
    const currentSubtlePrototype = window.SubtleCrypto?.prototype ||
      window.crypto?.subtle?.constructor?.prototype;
    const cleanSubtlePrototype = cleanWindow.SubtleCrypto?.prototype ||
      cleanWindow.crypto?.subtle?.constructor?.prototype;

    if (glPrototype?.getParameter && !isNative(glPrototype.getParameter)) reasons.push('webgl_get_parameter');
    if (hardwareGetter && !isNative(hardwareGetter)) reasons.push('hardware_concurrency');
    if (platformGetter && !isNative(platformGetter)) reasons.push('navigator_platform');
    if (canvasToDataUrl && !isNative(canvasToDataUrl)) reasons.push('canvas_to_data_url');
    if (docCreateElement && !isNative(docCreateElement)) reasons.push('document_create_element');
    if (!isNative(Function.prototype.toString)) reasons.push('function_to_string');
    if (wasmCompile && !isNative(wasmCompile)) reasons.push('wasm_compile');
    for (const method of ['decrypt', 'digest']) {
      const currentMethod = currentSubtlePrototype?.[method];
      const cleanMethod = cleanSubtlePrototype?.[method];
      if (
        typeof cleanMethod === 'function' &&
        (typeof currentMethod !== 'function' ||
          !isNative(currentMethod) ||
          cleanToString.call(currentMethod) !== cleanToString.call(cleanMethod))
      ) {
        reasons.push(`subtle_crypto_${method}`);
      }
    }
    return reasons;
  }

  function inspectHostDescriptors(cleanToString) {
    const reasons = [];
    const isNative = fn => typeof fn === 'function' && /\[native code\]/.test(cleanToString.call(fn));
    const glPrototype = window.WebGLRenderingContext?.prototype;
    if (Object.prototype.hasOwnProperty.call(navigator, 'hardwareConcurrency')) {
      reasons.push('hardware_concurrency_override');
    }
    if (
      Object.prototype.hasOwnProperty.call(glPrototype || {}, 'getParameter') &&
      Object.getOwnPropertyDescriptor(glPrototype, 'getParameter')?.writable === false
    ) {
      reasons.push('webgl_descriptor');
    }
    const wdInstanceDesc = Object.getOwnPropertyDescriptor(navigator, 'webdriver');
    if (wdInstanceDesc) reasons.push('webdriver_instance_descriptor');
    const wdProtoDesc = Object.getOwnPropertyDescriptor(window.Navigator?.prototype || {}, 'webdriver');
    if (wdProtoDesc && ('value' in wdProtoDesc || (wdProtoDesc.get && !isNative(wdProtoDesc.get)))) {
      reasons.push('webdriver_proto_descriptor');
    }
    return reasons;
  }

  function inspectStringifierIntegrity(cleanToString) {
    const toStr = Function.prototype.toString;
    const toStrDesc = Object.getOwnPropertyDescriptor(Function.prototype, 'toString');
    if (!toStrDesc || typeof toStrDesc.value !== 'function' || toStrDesc.get || toStrDesc.set) {
      return ['function_tostring_proxy'];
    }
    if (
      'prototype' in toStr ||
      Object.getPrototypeOf(toStr) !== Function.prototype ||
      toStr.name !== 'toString' ||
      toStr.length !== 0 ||
      cleanToString.call(toStr) !== toStr.call(toStr)
    ) {
      return ['function_tostring_proxy'];
    }
    try {
      toStr.call({});
      return ['function_tostring_proxy'];
    } catch (error) {
      return error instanceof TypeError ? [] : ['function_tostring_proxy'];
    }
  }

  function inspectApiIntegrity() {
    const reasons = collectAutomationMarkers();
    let frame;
    cleanNativeToString = null;
    try {
      frame = document.createElement('iframe');
      frame.hidden = true;
      document.documentElement.appendChild(frame);
      const cleanWindow = frame.contentWindow;
      const cleanToString = cleanWindow.Function.prototype.toString;
      cleanNativeToString = cleanToString;
      if (navigator.webdriver !== cleanWindow.navigator.webdriver) reasons.push('webdriver_mismatch');
      if (navigator.userAgent !== cleanWindow.navigator.userAgent) reasons.push('user_agent_mismatch');
      if (screen.width !== cleanWindow.screen.width) reasons.push('screen_width_mismatch');
      if (
        /Chrome\/|Edg\//i.test(navigator.userAgent || '') &&
        !/Android|Mobile|iPhone|iPad/i.test(navigator.userAgent || '') &&
        typeof window.chrome === 'undefined'
      ) {
        reasons.push('missing_window_chrome');
      }
      reasons.push(...inspectNativeApiSurface(cleanWindow, cleanToString));
      reasons.push(...inspectHostDescriptors(cleanToString));
      reasons.push(...inspectStringifierIntegrity(cleanToString));
    } catch {
      // Optional APIs
    } finally {
      frame?.remove();
    }
    return [...new Set(reasons)].sort();
  }

  async function collectRuntimeInputs(nonce) {
    const runtime = await inspectRuntimeEnvironment(nonce);
    const audioPromise = getAudio();
    await yieldToBrowser();
    const graphics = getWebGlSnapshot();
    await yieldToBrowser();
    const apiIntegrityReasons = inspectApiIntegrity();
    const audioResult = await audioPromise;
    return { runtime, graphics, apiIntegrityReasons, audioResult };
  }

  function readSignalEnvironment() {
    const cpu = navigator.hardwareConcurrency || 0;
    const platform = navigator.platform || '';
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown_tz';
    const tzOffset = new Date().getTimezoneOffset();
    const descriptor = `ENV:${timezone}|LANG:${navigator.language || ''}|LANGS:${(navigator.languages || []).join(',')}|MEM:${navigator.deviceMemory || 0}|DEPTH:${screen.colorDepth || 0}|PIXEL:${window.devicePixelRatio || 1}|COOKIE:${navigator.cookieEnabled ? 1 : 0}`;
    return { cpu, platform, timezone, tzOffset, descriptor };
  }

  async function collectMediaHash() {
    try {
      const devices = (await navigator.mediaDevices?.enumerateDevices?.()) || [];
      const counts = devices.reduce((all, item) => ({ ...all, [item.kind]: (all[item.kind] || 0) + 1 }), {});
      return await digest(`MEDIA:${counts.audioinput || 0}|${counts.videoinput || 0}|${counts.audiooutput || 0}`);
    } catch {
      return '';
    }
  }

  async function deriveSignalHashes(inputs, environment) {
    const { runtime, graphics, audioResult } = inputs;
    const { gpu, glCaps: gl, webgl } = graphics;
    const profileMix = Math.imul(
      (environment.cpu ^ Number(webgl.extensions || 0)) >>> 0,
      2654435761
    ) >>> 0;
    const audio = audioResult.value;
    const [hardware, hardwareHash, renderHash, gpuHash, cpuHash, environmentHash, mediaHash] = await Promise.all([
      digest(`GPU:[${gpu}]|RAWGL:[${webgl.renderer}]|GL:[${gl}]|CPU:[${environment.cpu}]|PLAT:[${environment.platform.toLowerCase()}]|TZ:[${environment.timezone}]|FONTS:[${runtime.fontProfile}]|CANVAS:[${runtime.canvasHash}]|MIX:${profileMix}`),
      digest(`HW:${gpu}|${webgl.renderer}|${gl}|${environment.cpu}|${environment.platform.toLowerCase()}`),
      digest(`RND:${runtime.canvasHash}|${audio}|${runtime.fontProfile}`),
      digest(`GPU:${gpu}`),
      digest(`CPU:${environment.cpu}|GL:${gl}|AUDIO:${audio}`),
      digest(environment.descriptor),
      collectMediaHash()
    ]);
    return { hardware, hardwareHash, renderHash, gpuHash, cpuHash, environmentHash, mediaHash };
  }

  function assembleSignalGroups(inputs, environment, hashes, integrityState) {
    const { runtime, graphics, audioResult } = inputs;
    const { gpu, glCaps: gl, webgl } = graphics;
    const version = typeof __ASTERLYTH_SIGNAL_VERSION__ !== 'undefined'
      ? __ASTERLYTH_SIGNAL_VERSION__
      : '2';
    return Object.assign(
      {
        s0: `hw_${hashes.hardware.slice(0, 20)}`,
        s1: hashes.hardwareHash,
        s2: hashes.renderHash
      },
      {
        s3: gpu,
        s4: `gpu_${hashes.gpuHash.slice(0, 16)}`,
        s5: `cpu_${hashes.cpuHash.slice(0, 16)}`,
        s6: `${screen.width}x${screen.height}`,
        s7: environment.cpu,
        s8: environment.platform,
        s9: audioResult.value
      },
      {
        s10: gl,
        s11: webgl.renderer,
        s12: webgl.extensions,
        s13: runtime.canvasHash
      },
      {
        s14: runtime.wasmState,
        s15: runtime.fontProfile,
        s16: runtime.timingJitter.toFixed(4),
        s17: version
      },
      {
        s18: hashes.environmentHash,
        s19: environment.timezone,
        s20: environment.tzOffset
      },
      { s21: hashes.mediaHash },
      {
        s22: integrityState,
        s23: ''
      },
      {
        s24: '',
        s25: mobileHardware(gpu) ? '1' : '0',
        s26: String(navigator.language || '').slice(0, 32),
        s27: Number.isFinite(Number(navigator.maxTouchPoints))
          ? Math.max(0, Math.min(255, Number(navigator.maxTouchPoints)))
          : 0
      }
    );
  }

  async function collectSignals(nonce) {
    if (!getWebCrypto()) throw new Error('Web Crypto API is required to collect verification signals.');
    const inputs = await collectRuntimeInputs(nonce);
    const environment = readSignalEnvironment();
    const integrityReasons = [...new Set([
      ...inputs.runtime.reasons,
      ...inputs.apiIntegrityReasons,
      ...(inputs.audioResult.unstable ? ['audio_unstable'] : [])
    ])].sort();
    const integrityState = integrityReasons.length ? `tampered:${integrityReasons.join(',')}` : 'ok';
    const hashes = await deriveSignalHashes(inputs, environment);
    const signals = assembleSignalGroups(inputs, environment, hashes, integrityState);
    signals.s23 = await digest(`${nonce}|${integrityState}`);
    return signals;
  }

  function detectFormIntent(targetForm) {
    if (typeof document === 'undefined') return { intent: 'unknown', confidence: 'low' };
    const form = (targetForm && typeof targetForm.querySelectorAll === 'function' ? targetForm : null)
      || document.activeElement?.closest?.('form')
      || document.querySelector('form[data-asterlyth-action]')
      || Array.from(document.querySelectorAll('form')).find(el => el.offsetParent !== null)
      || document.querySelector('form');

    const explicit = form?.getAttribute?.('data-asterlyth-action')?.trim().toLowerCase();
    if (explicit === 'register' || explicit === 'login') return { intent: explicit, confidence: 'high' };

    const urlHints = `${form?.getAttribute?.('action') || ''} ${typeof window !== 'undefined' ? window.location?.pathname || '' : ''}`.toLowerCase();
    if (/reset|forgot|recover|change-password|ubah-sandi|lupa-sandi/.test(urlHints)) {
      return { intent: 'unknown', confidence: 'low' };
    }

    const scope = form || document;
    const pwInputs = Array.from(scope.querySelectorAll('input[type="password"]'));
    for (const pw of pwInputs) {
      const ac = (pw.getAttribute('autocomplete') || '').toLowerCase();
      if (ac.includes('new-password')) return { intent: 'register', confidence: 'high' };
      if (ac.includes('current-password')) return { intent: 'login', confidence: 'high' };
    }
    if (pwInputs.length >= 2) return { intent: 'register', confidence: 'high' };

    const inputs = Array.from(scope.querySelectorAll('input, select, textarea'));
    const hasEmailOrUser = inputs.some(el => /email|user/i.test(`${el.type} ${el.name} ${el.id}`));
    for (const el of inputs) {
      const meta = `${el.name || ''} ${el.id || ''} ${el.placeholder || ''} ${el.getAttribute('aria-label') || ''}`.toLowerCase();
      if (/confirm|repeat|retype|ulangi|konfirmasi/.test(meta) && el.type === 'password') return { intent: 'register', confidence: 'high' };
      if (el.type === 'checkbox' && /terms|tos|privacy|agree|syarat|ketentuan|setuju/.test(meta)) return { intent: 'register', confidence: 'medium' };
      if (/referral|invite|promo/.test(meta)) return { intent: 'register', confidence: 'medium' };
      if (hasEmailOrUser && pwInputs.length > 0 && /full.?name|first.?name|last.?name|display.?name|nama/.test(meta)) return { intent: 'register', confidence: 'medium' };
    }

    if (/register|signup|sign-up|create-account|daftar|buat-akun/.test(urlHints)) return { intent: 'register', confidence: 'medium' };
    if (/login|signin|sign-in|masuk/.test(urlHints)) return { intent: 'login', confidence: 'medium' };

    const textHints = Array.from(scope.querySelectorAll('button[type="submit"], input[type="submit"], h1, h2, h3'))
      .map(el => (el.textContent || el.value || '').toLowerCase())
      .join(' ');
    if (/register|sign up|create account|daftar|buat akun/.test(textHints)) return { intent: 'register', confidence: 'low' };
    if (/log in|login|sign in|masuk/.test(textHints)) return { intent: 'login', confidence: 'low' };

    return { intent: 'unknown', confidence: 'low' };
  }

  const PAGE_LOAD_TS = Date.now();
  const behaviorState = {
    pointerMoves: 0,
    pointerSamples: 0,
    directionChanges: 0,
    scrollCount: 0,
    touchCount: 0,
    keyCount: 0,
    untrustedEvents: 0,
    lastPointer: null,
    lastVec: null,
    lastSpeed: null,
    lastKeyTs: null,
    keyMean: 0,
    keyM2: 0,
    velocityCount: 0,
    velMean: 0,
    velM2: 0,
    accelerationCount: 0,
    accelMean: 0,
    accelM2: 0,
    focusTransitions: 0,
    visibilityTransitions: 0,
    lastHasFocus: null,
    lastVisibilityState: null,
    hasFocus: false,
    visibilityState: 'unknown'
  };

  function updateFocusVisibility() {
    if (typeof document === 'undefined') return;
    let hasFocus = false;
    try {
      hasFocus = typeof document.hasFocus === 'function' && document.hasFocus();
    } catch {
      hasFocus = false;
    }
    const visibilityState = String(document.visibilityState || 'unknown');
    if (behaviorState.lastHasFocus !== null && behaviorState.lastHasFocus !== hasFocus) {
      if (behaviorState.focusTransitions < 10000) behaviorState.focusTransitions += 1;
    }
    if (
      behaviorState.lastVisibilityState !== null &&
      behaviorState.lastVisibilityState !== visibilityState
    ) {
      if (behaviorState.visibilityTransitions < 10000) behaviorState.visibilityTransitions += 1;
    }
    behaviorState.lastHasFocus = hasFocus;
    behaviorState.lastVisibilityState = visibilityState;
    behaviorState.hasFocus = hasFocus;
    behaviorState.visibilityState = visibilityState;
  }

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const recordUntrusted = (e) => {
      if (e && e.isTrusted === false) {
        if (behaviorState.untrustedEvents < 10000) behaviorState.untrustedEvents += 1;
        return true;
      }
      return false;
    };
    const onPointerMove = (e) => {
      if (recordUntrusted(e)) return;
      if (behaviorState.pointerMoves < 10000) behaviorState.pointerMoves += 1;
      if (behaviorState.pointerSamples < 10000) behaviorState.pointerSamples += 1;
      const x = typeof e.clientX === 'number' ? e.clientX : 0;
      const y = typeof e.clientY === 'number' ? e.clientY : 0;
      const timestamp = typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
      if (behaviorState.lastPointer) {
        const dx = x - behaviorState.lastPointer.x;
        const dy = y - behaviorState.lastPointer.y;
        const len = Math.hypot(dx, dy);
        const elapsed = Math.max(1, Math.min(1000, timestamp - behaviorState.lastPointer.timestamp));
        const speed = len / elapsed;
        behaviorState.velocityCount += 1;
        const velocityDelta = speed - behaviorState.velMean;
        behaviorState.velMean += velocityDelta / behaviorState.velocityCount;
        behaviorState.velM2 += velocityDelta * (speed - behaviorState.velMean);
        if (behaviorState.lastSpeed !== null) {
          const acceleration = (speed - behaviorState.lastSpeed) / elapsed;
          behaviorState.accelerationCount += 1;
          const accelerationDelta = acceleration - behaviorState.accelMean;
          behaviorState.accelMean += accelerationDelta / behaviorState.accelerationCount;
          behaviorState.accelM2 += accelerationDelta * (acceleration - behaviorState.accelMean);
        }
        if (len > 2) {
          const vx = dx / len;
          const vy = dy / len;
          if (behaviorState.lastVec) {
            const dot = vx * behaviorState.lastVec.x + vy * behaviorState.lastVec.y;
            if (dot < 0.7 && behaviorState.directionChanges < 10000) {
              behaviorState.directionChanges += 1;
            }
          }
          behaviorState.lastVec = { x: vx, y: vy };
        }
        behaviorState.lastSpeed = speed;
      }
      behaviorState.lastPointer = { x, y, timestamp };
    };
    const onKeyDown = (e) => {
      if (recordUntrusted(e)) return;
      const now = Date.now();
      if (behaviorState.lastKeyTs !== null) {
        const dt = Math.min(10000, Math.max(0, now - behaviorState.lastKeyTs));
        behaviorState.keyCount += 1;
        const delta = dt - behaviorState.keyMean;
        behaviorState.keyMean += delta / behaviorState.keyCount;
        behaviorState.keyM2 += delta * (dt - behaviorState.keyMean);
      } else {
        behaviorState.keyCount += 1;
      }
      behaviorState.lastKeyTs = now;
    };
    const onScroll = (e) => {
      if (recordUntrusted(e)) return;
      if (behaviorState.scrollCount < 10000) behaviorState.scrollCount += 1;
    };
    const onTouch = (e) => {
      if (recordUntrusted(e)) return;
      if (behaviorState.touchCount < 10000) behaviorState.touchCount += 1;
    };

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('keydown', onKeyDown, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('touchstart', onTouch, { passive: true });
    updateFocusVisibility();
    window.addEventListener('focus', updateFocusVisibility);
    window.addEventListener('blur', updateFocusVisibility);
    document.addEventListener('visibilitychange', updateFocusVisibility);
  }

  function getBehaviorSummary() {
    updateFocusVisibility();
    const variance = behaviorState.keyCount > 1
      ? Math.round(behaviorState.keyM2 / (behaviorState.keyCount - 1))
      : 0;
    const velocityVariance = behaviorState.velocityCount > 1
      ? behaviorState.velM2 / (behaviorState.velocityCount - 1)
      : 0;
    const accelerationVariance = behaviorState.accelerationCount > 1
      ? behaviorState.accelM2 / (behaviorState.accelerationCount - 1)
      : 0;
    return {
      b0: behaviorState.pointerMoves,
      b1: behaviorState.directionChanges,
      b2: behaviorState.keyCount,
      b3: variance,
      b4: behaviorState.scrollCount,
      b5: behaviorState.touchCount,
      b6: Math.max(0, Date.now() - PAGE_LOAD_TS),
      b7: behaviorState.untrustedEvents,
      p0: behaviorState.pointerSamples,
      p1: Math.round(velocityVariance * 1000) / 1000,
      p2: Math.round(accelerationVariance * 1000) / 1000,
      p3: Math.round(behaviorState.velMean * 1000) / 1000,
      p4: behaviorState.focusTransitions,
      p5: behaviorState.visibilityTransitions,
      p6: behaviorState.hasFocus ? 1 : 0,
      p7: behaviorState.visibilityState
    };
  }

  function toBase64Url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64(value) {
    const binary = atob(value);
    return Uint8Array.from(binary, character => character.charCodeAt(0));
  }

  async function encryptEnvelope(payload, nonce) {
    const cryptoApi = getWebCrypto();
    if (!cryptoApi) throw new Error('Web Crypto API is required to encrypt verification telemetry.');
    const enc = new TextEncoder();
    if (ENVELOPE_PUBLIC_KEY) {
      const publicKeyDer = ENVELOPE_PUBLIC_KEY
        .replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s/g, '');
      if (!envelopePublicCryptoKeyPromise) {
        envelopePublicCryptoKeyPromise = cryptoApi.subtle.importKey(
          'spki',
          fromBase64(publicKeyDer),
          { name: 'RSA-OAEP', hash: 'SHA-256' },
          false,
          ['encrypt']
        );
      }
      let publicKey;
      try {
        publicKey = await envelopePublicCryptoKeyPromise;
      } catch (error) {
        envelopePublicCryptoKeyPromise = null;
        throw error;
      }
      const aesKeyBytes = cryptoApi.getRandomValues(new Uint8Array(32));
      const aesKey = await cryptoApi.subtle.importKey('raw', aesKeyBytes, { name: 'AES-GCM' }, false, ['encrypt']);
      const iv = cryptoApi.getRandomValues(new Uint8Array(12));
      const encrypted = new Uint8Array(await cryptoApi.subtle.encrypt({
        name: 'AES-GCM',
        iv,
        additionalData: enc.encode(String(nonce || ''))
      }, aesKey, enc.encode(JSON.stringify(payload || {}))));
      const tagOffset = encrypted.length - 16;
      const wrappedKey = new Uint8Array(await cryptoApi.subtle.encrypt(
        { name: 'RSA-OAEP' },
        publicKey,
        aesKeyBytes
      ));
      const envelope = {
        v: 2,
        k: toBase64Url(wrappedKey),
        iv: toBase64Url(iv),
        c: toBase64Url(encrypted.subarray(0, tagOffset)),
        t: toBase64Url(encrypted.subarray(tagOffset))
      };
      return {
        d: `v2.${toBase64Url(enc.encode(JSON.stringify(envelope)))}`,
        s: String(nonce || '')
      };
    }
    const keyMaterial = await cryptoApi.subtle.digest('SHA-256', enc.encode(`${ENVELOPE_SALT}${nonce}`));
    const key = await cryptoApi.subtle.importKey('raw', keyMaterial, { name: 'AES-GCM' }, false, ['encrypt']);
    const iv = cryptoApi.getRandomValues(new Uint8Array(12));
    const plaintext = enc.encode(JSON.stringify(payload || {}));
    const encrypted = new Uint8Array(await cryptoApi.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext));
    const combined = new Uint8Array(iv.length + encrypted.length);
    combined.set(iv, 0);
    combined.set(encrypted, iv.length);
    return { d: toBase64Url(combined), s: nonce };
  }

  function packPayload({ signals = {}, siteKey, userId, blinded, action, detectedAction, csrfNonce, powSolution, deviceToken, stepUpCompleted, behavior, vmChallengeId, vmProof } = {}) {
    return {
      ...signals,
      m0: siteKey || undefined,
      m1: userId,
      m2: blinded || undefined,
      m3: action,
      m4: detectedAction,
      m5: csrfNonce,
      m6: powSolution,
      m7: deviceToken,
      m8: stepUpCompleted ? true : undefined,
      m9: behavior,
      m11: vmChallengeId,
      m12: vmProof
    };
  }

  async function createVmProof(baseUrl, nonce, signals, deviceToken, behavior = {}) {
    const signalDigest = await digest(JSON.stringify({ signals, behavior }));
    const challengeRequest = { buildSlot: BUILD_SLOT, m5: nonce };
    const challengeRes = await fetch(`${baseUrl}/api/gateway/challenge`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(challengeRequest)
    });
    const challenge = await challengeRes.json();
    if (!challengeRes.ok || !challenge.success) {
      throw new Error(challenge.error || 'Failed to initialize the verification challenge.');
    }
    const dynamicKeyPartB = challenge.keyShare
      ? xorHex(challenge.keyShare, syncSha256Hex(`${nonce}:${challenge.challengeId}`))
      : '';
    const proof = await runVm(
      challenge.bytecode,
      challenge.constants,
      [signalDigest, signals.s2, deviceToken, nonce],
      {
        streamKey: VM_KEY_PART_A,
        keyPartB: dynamicKeyPartB,
        sessionNonce: nonce,
        nativeToString: cleanNativeToString || undefined,
        isTampered: String(signals.s22 || '').startsWith('tampered:') ||
          await isVmRunnerTampered()
      }
    );
    return { vmChallengeId: challenge.challengeId, vmProof: String(proof) };
  }

  async function blindUserId(siteKey, userId) {
    const clean = String(userId || '').trim();
    if (!clean) return null;
    if (/^bld_[a-f0-9]{64}$/i.test(clean)) return clean;
    if (!globalThis.crypto?.subtle) {
      throw new Error('Web Crypto API is required for client-side blinded IDs.');
    }
    const payload = `${String(siteKey || '').trim()}:${clean}`;
    const hash = await digest(payload);
    return `bld_${hash}`;
  }

  async function verify({ baseUrl = '', sessionId = null, siteKey = null, userId = null, blindIds = false, action = null, targetForm = null, lang = null, onProgress = null } = {}) {
    const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
    const progress = step => { if (typeof onProgress === 'function') onProgress(step); };
    if (!getWebCrypto()) {
      progress('error');
      if (isHttpsEndpoint(cleanBase)) {
        throw new Error('Web Crypto is required for HTTPS verification.');
      }
      return {
        success: false,
        status: 'unavailable',
        code: 'WEBCRYPTO_UNAVAILABLE',
        error: 'Web Crypto is unavailable on this local development origin. Use localhost or a secure origin.'
      };
    }
    await captureVmRunnerHash();

    progress('context');
    const query = sessionId
      ? `?session=${encodeURIComponent(sessionId)}`
      : siteKey
        ? `?siteKey=${encodeURIComponent(siteKey)}`
        : '';
    const ctxUrl = `${cleanBase}/api/gateway/context${query}`;
    const ctxRes = await fetch(ctxUrl, { credentials: 'same-origin' });
    const ctx = await ctxRes.json();
    if (!ctxRes.ok || !ctx.success) {
      throw new Error(ctx.error || 'Failed to initialize verification context.');
    }

    progress('signals');
    const [signals, powSolution] = await Promise.all([
      collectSignals(ctx.nonce),
      ctx.powChallenge ? solvePoW(ctx.powChallenge, ctx.powDifficulty || 4) : Promise.resolve('')
    ]);
    const behavior = getBehaviorSummary();
    const vmProof = await createVmProof(cleanBase, ctx.nonce, signals, ctx.deviceToken, behavior);

    const explicitAction = action && (String(action).toLowerCase() === 'register' || String(action).toLowerCase() === 'login')
      ? String(action).toLowerCase()
      : undefined;
    const { intent: detectedAction } = detectFormIntent(targetForm);

    const isBlinded = Boolean(blindIds || (userId && /^bld_[a-f0-9]{64}$/i.test(String(userId).trim())));
    const effectiveUserId = userId
      ? (blindIds ? await blindUserId(siteKey || ctx.siteKey || '', userId) : String(userId).trim().slice(0, 128))
      : undefined;

    progress('submitting');
    const packed = packPayload({
      signals,
      siteKey,
      userId: effectiveUserId,
      blinded: isBlinded,
      action: explicitAction,
      detectedAction,
      csrfNonce: ctx.nonce,
      powSolution,
      deviceToken: ctx.deviceToken,
      behavior,
      ...vmProof
    });
    const envelope = await encryptEnvelope(packed, ctx.nonce);
    const verifyRes = await fetch(`${cleanBase}/api/gateway/verify`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(envelope)
    });

    const data = await verifyRes.json();
    if (!verifyRes.ok && !data.result) {
      throw new Error(data.error || 'Verification request failed.');
    }

    if (data.status === 'step_up' && data.stepUpChallenge && typeof document !== 'undefined') {
      progress('step_up');
      const stepUpPow = await showStepUpModal(data.stepUpChallenge, resolveWidgetLang(lang));
      const stepUpBehavior = getBehaviorSummary();
      const stepUpVmProof = await createVmProof(
        cleanBase,
        data.stepUpChallenge.nonce,
        signals,
        ctx.deviceToken,
        stepUpBehavior
      );
      const stepUpPacked = packPayload({
        signals,
        siteKey,
        userId: effectiveUserId,
        blinded: isBlinded,
        action: explicitAction,
        detectedAction,
        csrfNonce: data.stepUpChallenge.nonce,
        powSolution: stepUpPow,
        stepUpCompleted: true,
        deviceToken: ctx.deviceToken,
        behavior: stepUpBehavior,
        ...stepUpVmProof
      });
      const stepUpEnvelope = await encryptEnvelope(stepUpPacked, data.stepUpChallenge.nonce);
      const stepUpRes = await fetch(`${cleanBase}/api/gateway/verify`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(stepUpEnvelope)
      });
      const stepUpData = await stepUpRes.json();
      if (!stepUpRes.ok && !stepUpData.result) {
        throw new Error(stepUpData.error || 'Step-up verification failed.');
      }
      progress('completed');
      return stepUpData;
    }

    progress('completed');
    return data;
  }

  function showStepUpModal(challenge, langCode = 'en') {
    const txt = WIDGET_I18N[langCode] || WIDGET_I18N.en;
    return new Promise((resolve, reject) => {
      const overlay = document.createElement('div');
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(20,18,16,0.62);display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;padding:16px;';

      const card = document.createElement('div');
      card.style.cssText = 'background:#fffdf9;color:#1c1814;border:1px solid rgba(28,24,20,0.15);border-radius:12px;max-width:340px;width:100%;padding:20px;box-shadow:0 16px 40px rgba(0,0,0,0.22);text-align:center;';

      const title = document.createElement('div');
      title.textContent = txt.stepUpTitle;
      title.style.cssText = 'font-size:15px;font-weight:600;margin-bottom:6px;';

      const desc = document.createElement('div');
      desc.textContent = txt.stepUpDesc;
      desc.style.cssText = 'font-size:12px;color:#574f45;margin-bottom:16px;line-height:1.45;';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = txt.stepUpHold;
      btn.style.cssText = 'position:relative;overflow:hidden;width:100%;height:42px;border-radius:8px;border:1px solid #1c1814;background:#1c1814;color:#faf7f2;font-size:13px;font-weight:500;cursor:pointer;user-select:none;';

      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.textContent = txt.stepUpCancel;
      cancel.style.cssText = 'margin-top:10px;background:none;border:none;color:#635b50;font-size:12px;cursor:pointer;';

      card.appendChild(title);
      card.appendChild(desc);
      card.appendChild(btn);
      card.appendChild(cancel);
      overlay.appendChild(card);
      document.body.appendChild(overlay);

      let holdTimer = null;
      const powCancelSignal = typeof AbortController === 'function' ? new AbortController() : { isCancelled: false };
      let powPromise = solvePoW(
        challenge.powChallenge,
        challenge.powDifficulty || 5,
        powCancelSignal.signal || powCancelSignal
      );
      let done = false;

      const cleanup = () => {
        if (holdTimer) clearTimeout(holdTimer);
        if (typeof powCancelSignal.abort === 'function') powCancelSignal.abort();
        else powCancelSignal.isCancelled = true;
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      };

      const startHold = () => {
        if (done) return;
        btn.textContent = txt.stepUpVerifying;
        holdTimer = setTimeout(async () => {
          done = true;
          try {
            const sol = await powPromise;
            cleanup();
            resolve(sol);
          } catch (err) {
            cleanup();
            reject(err);
          }
        }, 1000);
      };

      const cancelHold = () => {
        if (done) return;
        if (holdTimer) {
          clearTimeout(holdTimer);
          holdTimer = null;
        }
        btn.textContent = txt.stepUpHold;
      };

      btn.addEventListener('mousedown', startHold);
      btn.addEventListener('touchstart', startHold, { passive: true });
      btn.addEventListener('mouseup', cancelHold);
      btn.addEventListener('mouseleave', cancelHold);
      btn.addEventListener('touchend', cancelHold);
      cancel.addEventListener('click', () => {
        done = true;
        cleanup();
        reject(new Error('Step-up verification cancelled.'));
      });
    });
  }

  const WIDGET_I18N = {
    en: {
      groupLabel: 'Asterlyth Security Verification',
      idle: 'Verify you are human',
      consent: 'I agree to a device and network check for bot and repeat-account prevention.',
      verifying: 'Checking browser...',
      passed: 'Verified',
      review: 'Additional check required',
      blocked: 'Verification blocked',
      error: 'Failed. Click to retry',
      privacy: 'Privacy',
      terms: 'Terms',
      ariaReview: 'Verification requires additional review',
      ariaRetry: 'Retry verification',
      stepUpTitle: 'Additional Verification',
      stepUpDesc: 'Press and hold the button below for 1 second to confirm you are human.',
      stepUpHold: 'Hold to Verify',
      stepUpVerifying: 'Verifying...',
      stepUpCancel: 'Cancel'
    },
    id: {
      groupLabel: 'Verifikasi Keamanan Asterlyth',
      idle: 'Verifikasi Anda bukan bot',
      consent: 'Saya setuju perangkat dan jaringan diperiksa untuk mencegah bot dan akun berulang.',
      verifying: 'Memeriksa browser...',
      passed: 'Terverifikasi',
      review: 'Perlu verifikasi tambahan',
      blocked: 'Verifikasi diblokir',
      error: 'Gagal. Klik untuk ulangi',
      privacy: 'Privasi',
      terms: 'Ketentuan',
      ariaReview: 'Verifikasi memerlukan tinjauan tambahan',
      ariaRetry: 'Ulangi verifikasi',
      stepUpTitle: 'Verifikasi Tambahan',
      stepUpDesc: 'Tekan dan tahan tombol di bawah selama 1 detik untuk mengonfirmasi Anda manusia.',
      stepUpHold: 'Tahan untuk Verifikasi',
      stepUpVerifying: 'Memverifikasi...',
      stepUpCancel: 'Batal'
    }
  };

  const INDONESIA_TIMEZONES = new Set([
    'asia/jakarta',
    'asia/pontianak',
    'asia/makassar',
    'asia/ujung_pandang',
    'asia/jayapura'
  ]);

  function normalizeLocaleTag(raw) {
    const clean = String(raw || '').trim().toLowerCase();
    if (clean === 'id' || clean.startsWith('id-')) return 'id';
    if (clean === 'en' || clean.startsWith('en-')) return 'en';
    return '';
  }

  function resolveWidgetLang(explicitLang) {
    const explicit = normalizeLocaleTag(explicitLang);
    if (explicit) return explicit;
    if (typeof window !== 'undefined') {
      try {
        const queryLang = normalizeLocaleTag(new URLSearchParams(window.location.search).get('lang'));
        if (queryLang) return queryLang;
      } catch {}
      try {
        const saved = normalizeLocaleTag(window.localStorage?.getItem('asterlyth_lang'));
        if (saved) return saved;
      } catch {}
    }
    const docLang = typeof document !== 'undefined' ? normalizeLocaleTag(document.documentElement?.lang) : '';
    if (docLang) return docLang;
    if (typeof navigator !== 'undefined') {
      const locales = [
        ...(Array.isArray(navigator.languages) ? navigator.languages : []),
        navigator.language || ''
      ];
      if (locales.some(l => normalizeLocaleTag(l) === 'id')) return 'id';
    }
    try {
      const tz = String(Intl.DateTimeFormat().resolvedOptions().timeZone || '').toLowerCase();
      if (INDONESIA_TIMEZONES.has(tz)) return 'id';
    } catch {}
    return 'en';
  }

  function sanitizeBaseUrl(raw) {
    const trimmed = String(raw || '').trim().replace(/\/+$/, '');
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
    throw new Error('Invalid Asterlyth baseUrl scheme.');
  }

  function render(target, options = {}) {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) throw new Error('Asterlyth widget container not found.');
    if (typeof el.__asterlythCleanup === 'function') {
      el.__asterlythCleanup();
    }
    const siteKey = options.siteKey || el.getAttribute('data-sitekey');
    if (!siteKey) throw new Error('siteKey is required to render Asterlyth widget.');
    const baseUrl = sanitizeBaseUrl(options.baseUrl || el.getAttribute('data-baseurl') || '');
    const inputName = options.inputName || el.getAttribute('data-input-name') || 'asterlyth-token';
    const mode = (options.mode || el.getAttribute('data-mode') || 'managed').toLowerCase(); // managed | interactive
    const theme = (options.theme || el.getAttribute('data-theme') || 'auto').toLowerCase(); // auto | light | dark
    const blindIds = options.blindIds === true || String(el.getAttribute('data-blind-ids') || '').toLowerCase() === 'true';
    const widgetUserId = options.userId || el.getAttribute('data-user-id') || null;
    const langCode = resolveWidgetLang(options.lang || el.getAttribute('data-lang'));
    const txt = WIDGET_I18N[langCode] || WIDGET_I18N.en;

    el.innerHTML = '';

    const hidden = document.createElement('input');
    hidden.type = 'hidden';
    hidden.name = inputName;

    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });

    const privacyHref = baseUrl ? `${baseUrl}/privacy` : '/privacy';
    const termsHref = baseUrl ? `${baseUrl}/terms` : '/terms';
    const logoSrc = baseUrl ? `${baseUrl}/logo.webp` : '/logo.webp';

    shadow.innerHTML = `
      <style>
        :host {
          display: block;
          max-width: 340px;
          width: 100%;
          font-family: "Instrument Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          color-scheme: ${theme === 'dark' ? 'dark' : theme === 'light' ? 'light' : 'light dark'};
        }
        .card {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          min-height: 64px;
          padding: 12px 14px;
          border-radius: 10px;
          border: 1px solid ${theme === 'dark' ? 'rgba(243,237,226,0.14)' : theme === 'light' ? 'rgba(28,24,20,0.14)' : 'light-dark(rgba(28,24,20,0.14), rgba(243,237,226,0.14))'};
          background: ${theme === 'dark' ? '#1c1916' : theme === 'light' ? '#fffdf9' : 'light-dark(#fffdf9, #1c1916)'};
          color: ${theme === 'dark' ? '#f3ede2' : theme === 'light' ? '#1c1814' : 'light-dark(#1c1814, #f3ede2)'};
          box-sizing: border-box;
        }
        .left {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .trigger {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 28px;
          padding: 0;
          border-radius: 6px;
          border: 1.5px solid ${theme === 'dark' ? 'rgba(243,237,226,0.45)' : theme === 'light' ? 'rgba(28,24,20,0.38)' : 'light-dark(rgba(28,24,20,0.38), rgba(243,237,226,0.45))'};
          background: transparent;
          color: inherit;
          cursor: pointer;
          flex-shrink: 0;
          box-sizing: border-box;
          transition: border-color 150ms ease, background-color 150ms ease, color 150ms ease;
        }
        .trigger:not(:disabled):hover {
          border-color: ${theme === 'dark' ? 'rgba(243,237,226,0.75)' : theme === 'light' ? 'rgba(28,24,20,0.7)' : 'light-dark(rgba(28,24,20,0.7), rgba(243,237,226,0.75))'};
        }
        .trigger:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        .trigger[data-state="verifying"] {
          border-color: transparent;
          color: ${theme === 'dark' ? '#4cc38a' : theme === 'light' ? '#156946' : 'light-dark(#156946, #4cc38a)'};
          cursor: wait;
        }
        .trigger[data-state="passed"] {
          border-color: #156946;
          background: #156946;
          color: #faf7f2;
          cursor: default;
        }
        .trigger[data-state="review"] {
          border-color: #b45309;
          background: rgba(180, 83, 9, 0.14);
          color: ${theme === 'dark' ? '#e0a458' : '#b45309'};
        }
        .trigger[data-state="blocked"],
        .trigger[data-state="error"] {
          border-color: #b91c1c;
          background: rgba(185, 28, 28, 0.12);
          color: ${theme === 'dark' ? '#e5484d' : '#b91c1c'};
        }
        .spinner {
          display: block;
          width: 22px;
          height: 22px;
          will-change: transform;
          animation: spin 0.8s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .spinner {
            will-change: opacity;
            animation: pulse 1.2s ease-in-out infinite;
          }
          .spinner-arc {
            stroke-dasharray: none;
          }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 0.35; }
          50% { opacity: 1; }
        }
        .label {
          font-size: 13px;
          font-weight: 500;
          line-height: 1.3;
        }
        .brand {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 2px;
          flex-shrink: 0;
          text-align: right;
        }
        .brand-row {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 11px;
          font-weight: 500;
          opacity: 0.85;
        }
        .links {
          font-size: 10px;
          opacity: 0.65;
        }
        .links a {
          color: inherit;
          text-decoration: none;
        }
        .links a:hover {
          text-decoration: underline;
        }
        .notice {
          display: flex;
          align-items: flex-start;
          gap: 7px;
          width: 100%;
          font-size: 11px;
          line-height: 1.4;
          opacity: 0.78;
          cursor: pointer;
        }
        .notice input {
          margin: 1px 0 0;
          accent-color: #156946;
          flex: 0 0 auto;
        }
      </style>
      <div class="card" role="group" aria-label="${txt.groupLabel}">
        <div class="left">
          <button type="button" class="trigger" data-state="idle" aria-label="${txt.idle}"></button>
          <span class="label" role="status" aria-live="polite">${txt.idle}</span>
        </div>
        <div class="brand">
          <span class="brand-row">
            <img class="brand-logo" alt="" width="14" height="14" style="border-radius:3px;object-fit:cover;background:#141210" />
            Asterlyth
          </span>
          <span class="links">
            <a class="privacy-link" target="_blank" rel="noopener">${txt.privacy}</a> &middot;
            <a class="terms-link" target="_blank" rel="noopener">${txt.terms}</a>
          </span>
        </div>
      </div>
    `;

    const trigger = shadow.querySelector('.trigger');
    const brandLogo = shadow.querySelector('.brand-logo');
    const privacyLink = shadow.querySelector('.privacy-link');
    const termsLink = shadow.querySelector('.terms-link');
    if (brandLogo) brandLogo.src = logoSrc;
    if (privacyLink) privacyLink.href = privacyHref;
    if (termsLink) termsLink.href = termsHref;
    const label = shadow.querySelector('.label');
    let disposed = false;
    let running = false;

    const SPINNER_SVG = '<svg class="spinner" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity="0.2" stroke-width="2.4"/><circle class="spinner-arc" cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="36 56.55"/></svg>';
    const CHECK_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
    const FAIL_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

    function setState(state, text) {
      trigger.setAttribute('data-state', state);
      label.textContent = text;
      if (state === 'verifying') {
        trigger.innerHTML = SPINNER_SVG;
        trigger.disabled = true;
      } else if (state === 'passed') {
        trigger.innerHTML = CHECK_SVG;
        trigger.disabled = true;
      } else if (state === 'review') {
        trigger.innerHTML = '<span aria-hidden="true" style="font-size:13px;font-weight:700">!</span>';
        trigger.disabled = false;
        trigger.setAttribute('aria-label', txt.ariaReview);
      } else if (state === 'blocked' || state === 'error') {
        trigger.innerHTML = FAIL_SVG;
        trigger.disabled = false;
        trigger.setAttribute('aria-label', txt.ariaRetry);
      } else {
        trigger.innerHTML = '';
        trigger.disabled = false;
      }
    }

    function runCheck() {
      if (running || disposed) return;
      running = true;
      hidden.value = '';
      setState('verifying', txt.verifying);

      yieldToBrowser()
        .then(() => {
          if (disposed) return null;
          return verify({ baseUrl, siteKey, userId: widgetUserId, blindIds, lang: langCode });
        })
        .then(data => {
          if (disposed || !data) return;
          const status = data.result?.status || 'blocked';
          if (data.verificationToken) {
            hidden.value = data.verificationToken;
          }
          if (status === 'passed') {
            setState('passed', txt.passed);
          } else if (status === 'review') {
            setState('review', txt.review);
          } else {
            setState('blocked', txt.blocked);
          }
          if (typeof options.onVerify === 'function') options.onVerify(data.verificationToken, data);
        })
        .catch(err => {
          if (disposed) return;
          setState('error', txt.error);
          if (typeof options.onError === 'function') options.onError(err);
        })
        .finally(() => {
          running = false;
        });
    }

    const onTriggerClick = event => {
      if (!event.isTrusted) return;
      runCheck();
    };
    trigger.addEventListener('click', onTriggerClick);
    el.__asterlythCleanup = () => {
      disposed = true;
      trigger.removeEventListener('click', onTriggerClick);
    };

    el.appendChild(host);
    el.appendChild(hidden);

    if (mode !== 'interactive') {
      runCheck();
    }

    return el;
  }

  if (typeof document !== 'undefined') {
    const bindProtectedForm = (form) => {
      if (!form || form.dataset.asterlythFormBound) return;
      form.dataset.asterlythFormBound = '1';
      form.addEventListener('submit', async (e) => {
        if (form.dataset.asterlythBypass === '1') return;
        e.preventDefault();
        if (form.dataset.asterlythPending === '1') return;
        form.dataset.asterlythPending = '1';
        try {
          const siteKey = form.getAttribute('data-site-key') || form.getAttribute('data-sitekey') || null;
          const action = form.getAttribute('data-asterlyth-action') || form.getAttribute('data-action') || null;
          const baseUrl = form.getAttribute('data-base-url') || '';
          const blindIds = String(form.getAttribute('data-blind-ids') || '').toLowerCase() === 'true';
          const rawUserId = form.getAttribute('data-user-id') || null;
          const res = await verify({ baseUrl, siteKey, userId: rawUserId, blindIds, action, targetForm: form });
          let hidden = form.querySelector('input[type="hidden"][name="asterlyth_token"]');
          if (!hidden) {
            hidden = document.createElement('input');
            hidden.type = 'hidden';
            hidden.name = 'asterlyth_token';
            form.appendChild(hidden);
          }
          hidden.value = res?.verificationToken || '';
          form.dataset.asterlythBypass = '1';
          form.submit();
        } catch (_err) {
          form.dataset.asterlythPending = '';
        } finally {
          form.dataset.asterlythPending = '';
        }
      });
    };

    const autoMount = () => {
      document.querySelectorAll('.asterlyth-widget[data-sitekey]').forEach(el => {
        if (!el.dataset.asterlythMounted) {
          el.dataset.asterlythMounted = '1';
          render(el);
        }
      });
      document.querySelectorAll('form[data-asterlyth-protect]').forEach(bindProtectedForm);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', autoMount);
    } else {
      autoMount();
    }
  }

  let activeModalCleanup = null;

  function openModal({ baseUrl = '', sessionId, lang = null, onComplete, onError } = {}) {
    if (!sessionId) throw new Error('sessionId is required for openModal.');
    if (activeModalCleanup) {
      activeModalCleanup();
      activeModalCleanup = null;
    }
    const cleanBase = sanitizeBaseUrl(baseUrl);
    const resolvedLang = resolveWidgetLang(lang);
    const url = `${cleanBase}/verify?session=${encodeURIComponent(sessionId)}&embed=popup&lang=${encodeURIComponent(resolvedLang)}`;

    const width = 480;
    const height = 640;
    const left = Math.max(0, (window.screen.width - width) / 2);
    const top = Math.max(0, (window.screen.height - height) / 2);
    const popup = window.open(url, 'asterlyth_verify', `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`);

    if (!popup) {
      const err = new Error('Popup was blocked by the browser.');
      if (typeof onError === 'function') onError(err);
      return null;
    }

    const expectedOrigin = cleanBase ? new URL(cleanBase, window.location.origin).origin : window.location.origin;
    let closedPoll = null;

    const cleanupModal = () => {
      window.removeEventListener('message', handleMessage);
      if (closedPoll) {
        clearInterval(closedPoll);
        closedPoll = null;
      }
      if (activeModalCleanup === cleanupModal) activeModalCleanup = null;
    };

    function handleMessage(event) {
      if (event.origin !== expectedOrigin) return;
      if (event.data && event.data.type === 'asterlyth:verified') {
        cleanupModal();
        if (typeof onComplete === 'function') onComplete(event.data.payload);
      }
    }

    window.addEventListener('message', handleMessage);
    closedPoll = setInterval(() => {
      try {
        if (popup.closed) cleanupModal();
      } catch {
        cleanupModal();
      }
    }, 500);
    if (typeof closedPoll.unref === 'function') closedPoll.unref();
    activeModalCleanup = cleanupModal;
    return popup;
  }

  return {
    digest,
    solvePoW,
    collectSignals,
    packPayload,
    encryptEnvelope,
    verify,
    blindUserId,
    render,
    openModal
  };
}));
