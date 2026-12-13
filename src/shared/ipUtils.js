'use strict';

function normalizeIp(ip, { lowercase = false } = {}) {
  const clean = String(ip || '').trim().replace(/^::ffff:/i, '');
  return lowercase ? clean.toLowerCase() : clean;
}

function extractClientIp(req, fallback = '') {
  return normalizeIp(req?.ip || req?.socket?.remoteAddress || fallback);
}

function maskIpAddress(ip = '') {
  const s = normalizeIp(ip);
  if (s.includes('.')) {
    const parts = s.split('.');
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.0`;
  }
  if (s.includes(':')) {
    const halves = s.toLowerCase().split('::');
    if (halves.length <= 2) {
      const left = halves[0] ? halves[0].split(':') : [];
      const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
      const missing = 8 - (left.length + right.length);
      const full = halves.length === 2 && missing >= 0
        ? [...left, ...Array(missing).fill('0'), ...right]
        : left;
      if (full.length === 8 && full.every(h => /^[0-9a-f]{1,4}$/.test(h))) {
        return `${full.slice(0, 4).map(h => h.padStart(4, '0')).join(':')}::*`;
      }
    }
    const parts = s.split(':');
    return `${parts.slice(0, 4).join(':')}::*`;
  }
  return s;
}

module.exports = {
  normalizeIp,
  extractClientIp,
  maskIpAddress
};
