import { useEffect, useState } from 'react';
import {
  DEFAULT_LOCALE,
  LANGUAGES,
  LOCALES,
  SUPPORTED_LOCALES,
  TRANSLATIONS,
  getTranslations
} from './i18n/index.js';

export {
  DEFAULT_LOCALE,
  LANGUAGES,
  LOCALES,
  SUPPORTED_LOCALES,
  TRANSLATIONS,
  getTranslations
};

const STORAGE_KEY = 'asterlyth_lang';
const SUPPORTED_CODES = new Set(SUPPORTED_LOCALES.map(l => l.code));
const INDONESIA_TIMEZONES = new Set([
  'asia/jakarta',
  'asia/pontianak',
  'asia/makassar',
  'asia/ujung_pandang',
  'asia/jayapura'
]);

export function getInitialLang() {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;

  const queryLang = new URLSearchParams(window.location.search).get('lang')?.toLowerCase();
  if (queryLang && SUPPORTED_CODES.has(queryLang)) return queryLang;

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && SUPPORTED_CODES.has(saved)) return saved;
  } catch {}

  const locales = [
    ...(Array.isArray(navigator.languages) ? navigator.languages : []),
    navigator.language || ''
  ].map(v => String(v).toLowerCase());
  for (const code of SUPPORTED_CODES) {
    if (code !== DEFAULT_LOCALE && locales.some(l => l === code || l.startsWith(`${code}-`))) {
      return code;
    }
  }

  try {
    const tz = String(Intl.DateTimeFormat().resolvedOptions().timeZone || '').toLowerCase();
    if (INDONESIA_TIMEZONES.has(tz)) return 'id';
  } catch {}

  return DEFAULT_LOCALE;
}

export function useLanguage() {
  const [lang, setLangState] = useState(getInitialLang);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  useEffect(() => {
    const onStorage = e => {
      if (e.key === STORAGE_KEY && SUPPORTED_CODES.has(e.newValue)) {
        setLangState(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  function setLang(next) {
    const code = SUPPORTED_CODES.has(next) ? next : DEFAULT_LOCALE;
    setLangState(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {}
    if (typeof document !== 'undefined') {
      document.documentElement.lang = code;
    }
  }

  return { lang, setLang, t: getTranslations(lang) };
}
