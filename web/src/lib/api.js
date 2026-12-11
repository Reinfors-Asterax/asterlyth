export const WEIGHT_GROUPS = [
  {
    title: 'Identity & Hardware Signals',
    titleId: 'Sinyal Perangkat & Identitas',
    description: 'Detect when multiple accounts verify from the same machine or browser profile.',
    descriptionId: 'Mendeteksi beberapa akun yang verifikasi dari perangkat atau profil browser yang sama.',
    items: [
      {
        key: 'serverDeviceId',
        label: 'Signed Device Cookie',
        labelId: 'Cookie Perangkat',
        description: 'Flags a new account carrying the same signed device cookie from a prior check.',
        descriptionId: 'Menandai akun baru yang masih membawa cookie perangkat dari verifikasi sebelumnya.'
      },
      {
        key: 'deviceFingerprint',
        label: 'Hardware Fingerprint',
        labelId: 'Fingerprint Perangkat',
        description: 'Matches the combined GPU, CPU, audio, and screen hash against another account.',
        descriptionId: 'Mencocokkan hash gabungan GPU, CPU, audio, dan layar dengan akun lain di situs Anda.'
      },
      {
        key: 'gpuHash',
        label: 'GPU Signature',
        labelId: 'Profil GPU',
        description: 'Triggers when another account shares the same WebGL GPU vendor and renderer.',
        descriptionId: 'Aktif saat akun lain punya vendor dan renderer WebGL GPU yang sama persis.'
      },
      {
        key: 'cpuHash',
        label: 'CPU / Audio Signature',
        labelId: 'Profil CPU & Audio',
        description: 'Matches CPU core count and WebAudio output against another verified account.',
        descriptionId: 'Mencocokkan jumlah core CPU dan output WebAudio dengan akun lain yang sudah verifikasi.'
      },
      {
        key: 'webglAndCpu',
        label: 'WebGL + CPU Cores',
        labelId: 'WebGL + Core CPU',
        description: 'Combines WebGL limits with CPU core count to spot repeat hardware.',
        descriptionId: 'Menggabungkan batas WebGL dan jumlah core CPU untuk mengenali perangkat yang sama.'
      },
      {
        key: 'gpuAndCpu',
        label: 'Combined GPU + CPU',
        labelId: 'Gabungan GPU + CPU',
        description: 'Adds extra weight when both GPU and CPU profiles match an existing account.',
        descriptionId: 'Menambah skor saat profil GPU dan CPU sama-sama cocok dengan akun yang sudah ada.'
      },
      {
        key: 'environmentHash',
        label: 'Browser Environment',
        labelId: 'Lingkungan Browser',
        description: 'Matches installed fonts, timezone, and screen traits across accounts.',
        descriptionId: 'Mencocokkan font terpasang, zona waktu, dan ukuran layar antar akun.'
      },
      {
        key: 'mediaCapabilitiesHash',
        label: 'Media Capabilities',
        labelId: 'Codec & Media',
        description: 'Compares supported audio/video codecs and hardware decoding across accounts.',
        descriptionId: 'Membandingkan codec audio/video yang didukung browser antar akun.'
      }
    ]
  },
  {
    title: 'Network & IP Signals',
    titleId: 'Sinyal Jaringan & IP',
    description: 'Spot multiple accounts verifying from the same IP address.',
    descriptionId: 'Mendeteksi beberapa akun yang verifikasi dari alamat IP yang sama.',
    items: [
      {
        key: 'recentIp',
        label: 'Same IP (< 30 min)',
        labelId: 'IP Sama (< 30 menit)',
        description: 'Triggers when another account verified from this IP in the last 30 minutes.',
        descriptionId: 'Aktif jika akun lain baru verifikasi dari IP yang sama dalam 30 menit terakhir.'
      },
      {
        key: 'historicalIp',
        label: 'Historical IP Match',
        labelId: 'Riwayat IP Sama',
        description: 'Adds a small score when this IP was used by another account over 30 minutes ago.',
        descriptionId: 'Menambah skor kecil jika IP pernah dipakai akun lain lebih dari 30 menit lalu.'
      }
    ]
  },
  {
    title: 'Browser Integrity & Anomalies',
    titleId: 'Integritas & Anomali Browser',
    description: 'Catch headless browsers, anti-detect tools, virtual machines, and spoofed headers.',
    descriptionId: 'Menangkap headless browser, browser anti-detect, mesin virtual, dan header palsu.',
    items: [
      {
        key: 'browserTamper',
        label: 'Browser API Tampering',
        labelId: 'Modifikasi API Browser',
        description: 'Detects hooked or altered browser APIs commonly used by automation tools.',
        descriptionId: 'Mendeteksi API bawaan browser yang diubah atau disadap oleh script otomasi.'
      },
      {
        key: 'osRendererMismatch',
        label: 'OS / GPU Mismatch',
        labelId: 'OS & GPU Tidak Cocok',
        description: 'Flags impossible pairs like a Windows browser reporting an Apple Metal GPU.',
        descriptionId: 'Menandai kombinasi janggal, seperti browser Windows yang melaporkan GPU Apple Metal.'
      },
      {
        key: 'platformUaMismatch',
        label: 'Platform / UA Mismatch',
        labelId: 'Platform & UA Tidak Cocok',
        description: 'Catches spoofed User-Agent strings that disagree with navigator.platform or Client Hints.',
        descriptionId: 'Menangkap User-Agent palsu yang tidak sesuai dengan navigator.platform atau Client Hints.'
      },
      {
        key: 'softwareGpu',
        label: 'Software / VM GPU',
        labelId: 'GPU Software / VM',
        description: 'Flags virtual or software renderers like SwiftShader, llvmpipe, VMware, or VirtualBox.',
        descriptionId: 'Menandai renderer virtual atau software seperti SwiftShader, llvmpipe, VMware, atau VirtualBox.'
      },
      {
        key: 'wasmUnavailable',
        label: 'WASM Restricted',
        labelId: 'WASM Dinonaktifkan',
        description: 'Triggers when WebAssembly is disabled or blocked, common in stripped bots.',
        descriptionId: 'Aktif saat WebAssembly dimatikan atau diblokir, yang sering ditemui pada bot.'
      },
      {
        key: 'canvasRandomized',
        label: 'Canvas Randomized',
        labelId: 'Canvas Diacak',
        description: 'Detects anti-detect browsers or extensions that inject random noise into canvas reads.',
        descriptionId: 'Mendeteksi browser anti-detect atau ekstensi yang mengacak hasil canvas.'
      }
    ]
  }
];

const DEFAULT_API_TIMEOUT_MS = 15_000;

export async function api(url, options = {}) {
  const { timeoutMs = DEFAULT_API_TIMEOUT_MS, signal: callerSignal, headers, ...restOptions } = options;
  const timeoutSignal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(timeoutMs)
    : undefined;
  const signal = callerSignal && timeoutSignal && typeof AbortSignal.any === 'function'
    ? AbortSignal.any([callerSignal, timeoutSignal])
    : (callerSignal || timeoutSignal);

  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(headers || {}) },
    ...restOptions,
    ...(signal ? { signal } : {})
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}
