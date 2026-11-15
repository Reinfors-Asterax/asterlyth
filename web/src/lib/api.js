export const WEIGHT_GROUPS = [
  {
    title: 'Identity & Hardware Signals',
    items: [
      { key: 'serverDeviceId', label: 'Signed Device Cookie' },
      { key: 'deviceFingerprint', label: 'Hardware Fingerprint' },
      { key: 'gpuHash', label: 'GPU Signature' },
      { key: 'cpuHash', label: 'CPU / Audio Signature' },
      { key: 'webglAndCpu', label: 'WebGL + CPU Cores' },
      { key: 'gpuAndCpu', label: 'Combined GPU + CPU' },
      { key: 'environmentHash', label: 'Browser Environment' },
      { key: 'mediaCapabilitiesHash', label: 'Media Capabilities' }
    ]
  },
  {
    title: 'Network & IP Signals',
    items: [
      { key: 'recentIp', label: 'Same IP (< 30 min)' },
      { key: 'historicalIp', label: 'Historical IP Match' }
    ]
  },
  {
    title: 'Browser Integrity & Anomalies',
    items: [
      { key: 'browserTamper', label: 'Browser API Tampering' },
      { key: 'osRendererMismatch', label: 'OS / GPU Mismatch' },
      { key: 'platformUaMismatch', label: 'Platform / UA Mismatch' },
      { key: 'softwareGpu', label: 'Software / VM GPU' },
      { key: 'wasmUnavailable', label: 'WASM Restricted' },
      { key: 'canvasRandomized', label: 'Canvas Randomized' }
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
