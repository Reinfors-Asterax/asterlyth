export const WEIGHT_GROUPS = [
  {
    title: 'Identity & Hardware Signals',
    titleId: 'Sinyal Identitas & Perangkat Keras',
    description: 'Detect when multiple accounts verify from the same physical machine or browser profile.',
    descriptionId: 'Mendeteksi beberapa akun yang melakukan verifikasi dari perangkat fisik atau profil browser yang sama.',
    items: [
      {
        key: 'serverDeviceId',
        label: 'Signed Device Cookie',
        labelId: 'Cookie Perangkat Bertanda Tangan',
        description: 'Flags a new account carrying the same HMAC-signed device cookie from a previous verification.',
        descriptionId: 'Menandai akun baru yang membawa cookie perangkat bertanda tangan HMAC dari verifikasi sebelumnya.'
      },
      {
        key: 'deviceFingerprint',
        label: 'Hardware Fingerprint',
        labelId: 'Sidik Jari Perangkat Keras',
        description: 'Matches the combined GPU, CPU, audio, and screen hash against another account on your site.',
        descriptionId: 'Mencocokkan hash gabungan GPU, CPU, audio, dan layar dengan akun lain di situs Anda.'
      },
      {
        key: 'gpuHash',
        label: 'GPU Signature',
        labelId: 'Tanda Tangan GPU',
        description: 'Triggers when another account shares the exact WebGL GPU vendor and renderer hash.',
        descriptionId: 'Aktif saat akun lain memiliki hash vendor dan renderer WebGL GPU yang persis sama.'
      },
      {
        key: 'cpuHash',
        label: 'CPU / Audio Signature',
        labelId: 'Tanda Tangan CPU / Audio',
        description: 'Matches CPU core count and WebAudio oscillator output against another verified account.',
        descriptionId: 'Mencocokkan jumlah inti CPU dan output osilator WebAudio dengan akun terverifikasi lain.'
      },
      {
        key: 'webglAndCpu',
        label: 'WebGL + CPU Cores',
        labelId: 'WebGL + Inti CPU',
        description: 'Combines WebGL capability limits with CPU concurrency to catch repeat hardware.',
        descriptionId: 'Menggabungkan batas kapabilitas WebGL dan jumlah inti CPU untuk mendeteksi perangkat berulang.'
      },
      {
        key: 'gpuAndCpu',
        label: 'Combined GPU + CPU',
        labelId: 'Gabungan GPU + CPU',
        description: 'Adds extra confidence when both the GPU and CPU signatures match an existing account.',
        descriptionId: 'Menambah skor saat tanda tangan GPU dan CPU sama-sama cocok dengan akun yang sudah ada.'
      },
      {
        key: 'environmentHash',
        label: 'Browser Environment',
        labelId: 'Lingkungan Browser',
        description: 'Matches installed font profile, timezone, and screen traits across different accounts.',
        descriptionId: 'Mencocokkan profil font terpasang, zona waktu, dan karakteristik layar antar akun.'
      },
      {
        key: 'mediaCapabilitiesHash',
        label: 'Media Capabilities',
        labelId: 'Kapabilitas Media',
        description: 'Compares supported audio/video codecs and hardware decoding traits across accounts.',
        descriptionId: 'Membandingkan dukungan codec audio/video dan decoding perangkat keras antar akun.'
      }
    ]
  },
  {
    title: 'Network & IP Signals',
    titleId: 'Sinyal Jaringan & IP',
    description: 'Catch rapid multi-account bursts from the same IP address.',
    descriptionId: 'Menangkap pendaftaran atau verifikasi banyak akun dari alamat IP yang sama.',
    items: [
      {
        key: 'recentIp',
        label: 'Same IP (< 30 min)',
        labelId: 'IP Sama (< 30 menit)',
        description: 'Triggers when another account verified from the same IP address within the last 30 minutes.',
        descriptionId: 'Aktif jika akun lain baru saja terverifikasi dari alamat IP yang sama dalam 30 menit terakhir.'
      },
      {
        key: 'historicalIp',
        label: 'Historical IP Match',
        labelId: 'Kecocokan IP Historis',
        description: 'Adds a light score when the IP was used by another account earlier than 30 minutes ago.',
        descriptionId: 'Menambahkan skor ringan jika IP pernah digunakan akun lain lebih dari 30 menit lalu.'
      }
    ]
  },
  {
    title: 'Browser Integrity & Anomalies',
    titleId: 'Integritas & Anomali Browser',
    description: 'Detect headless browsers, anti-detect tools, virtual machines, and spoofed headers.',
    descriptionId: 'Mendeteksi headless browser, alat anti-detect, mesin virtual, dan header yang dipalsukan.',
    items: [
      {
        key: 'browserTamper',
        label: 'Browser API Tampering',
        labelId: 'Manipulasi API Browser',
        description: 'Detects modified or hooked native browser APIs commonly used by automation frameworks.',
        descriptionId: 'Mendeteksi API bawaan browser yang dimodifikasi atau di-hook oleh alat otomasi.'
      },
      {
        key: 'osRendererMismatch',
        label: 'OS / GPU Mismatch',
        labelId: 'Ketidakcocokan OS / GPU',
        description: 'Flags impossible pairs like a Windows User-Agent reporting an Apple Metal GPU.',
        descriptionId: 'Menandai kombinasi tidak wajar, seperti User-Agent Windows yang melaporkan GPU Apple Metal.'
      },
      {
        key: 'platformUaMismatch',
        label: 'Platform / UA Mismatch',
        labelId: 'Ketidakcocokan Platform / UA',
        description: 'Catches spoofed User-Agent strings that disagree with navigator.platform or Client Hints.',
        descriptionId: 'Menangkap User-Agent palsu yang bertentangan dengan navigator.platform atau Client Hints.'
      },
      {
        key: 'softwareGpu',
        label: 'Software / VM GPU',
        labelId: 'GPU Software / VM',
        description: 'Flags virtualized or software renderers (SwiftShader, llvmpipe, VMware, VirtualBox).',
        descriptionId: 'Menandai renderer virtual atau software (SwiftShader, llvmpipe, VMware, VirtualBox).'
      },
      {
        key: 'wasmUnavailable',
        label: 'WASM Restricted',
        labelId: 'WASM Dibatasi',
        description: 'Triggers when WebAssembly is disabled or blocked, which is common in stripped bots.',
        descriptionId: 'Aktif saat WebAssembly dinonaktifkan atau diblokir, yang umum terjadi pada bot sederhana.'
      },
      {
        key: 'canvasRandomized',
        label: 'Canvas Randomized',
        labelId: 'Canvas Diacak',
        description: 'Detects anti-detect browsers or extensions that inject random noise into canvas output.',
        descriptionId: 'Mendeteksi browser anti-detect atau ekstensi yang menyisipkan noise acak pada output canvas.'
      }
    ]
  }
];

export async function api(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
