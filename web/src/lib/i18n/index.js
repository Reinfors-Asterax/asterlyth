import en from './locales/en.js';
import id from './locales/id.js';

export const DEFAULT_LOCALE = 'en';

export const SUPPORTED_LOCALES = [
  { code: 'en', label: 'English' },
  { code: 'id', label: 'Bahasa Indonesia' }
];

export const LOCALES = {
  en,
  id
};

export const LANGUAGES = SUPPORTED_LOCALES;
export const TRANSLATIONS = LOCALES;

function mergeWithFallback(fallback, target) {
  if (target === undefined || target === null) return fallback;
  if (Array.isArray(fallback)) {
    return Array.isArray(target) && target.length > 0 ? target : fallback;
  }
  if (typeof fallback === 'object') {
    if (typeof target !== 'object' || Array.isArray(target)) return fallback;
    const out = { ...fallback };
    for (const [key, val] of Object.entries(target)) {
      out[key] = key in fallback ? mergeWithFallback(fallback[key], val) : val;
    }
    return out;
  }
  return target;
}

export function getTranslations(lang) {
  const code = String(lang || '').toLowerCase();
  if (!code || code === DEFAULT_LOCALE || !Object.prototype.hasOwnProperty.call(LOCALES, code)) {
    return LOCALES[DEFAULT_LOCALE];
  }
  return mergeWithFallback(LOCALES[DEFAULT_LOCALE], LOCALES[code]);
}
