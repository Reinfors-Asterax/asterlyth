import { useEffect, useState } from 'react';

const STORAGE_KEY = 'color-scheme';
let cachedStoredScheme;

function getSystemScheme() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function getStoredScheme() {
  if (cachedStoredScheme !== undefined) return cachedStoredScheme;
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    cachedStoredScheme = val === 'light' || val === 'dark' ? val : null;
  } catch {
    cachedStoredScheme = null;
  }
  return cachedStoredScheme;
}

export function applyColorSchemeMeta(stored) {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.content = stored === 'light' || stored === 'dark' ? stored : 'light dark';
  }
}

export function getEffectiveTheme() {
  return getStoredScheme() ?? getSystemScheme();
}

export function toggleColorScheme() {
  const current = getEffectiveTheme();
  const target = current === 'dark' ? 'light' : 'dark';
  const system = getSystemScheme();

  const nextStored = target === system ? null : target;
  cachedStoredScheme = nextStored;
  try {
    if (nextStored === null) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, nextStored);
    }
  } catch {
    // Still apply in-memory meta even if storage is blocked
  }

  applyColorSchemeMeta(nextStored);
  return target;
}

export function useColorScheme() {
  const [theme, setTheme] = useState(getEffectiveTheme);

  useEffect(() => {
    applyColorSchemeMeta(getStoredScheme());

    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const sync = () => {
      applyColorSchemeMeta(getStoredScheme());
      setTheme(getEffectiveTheme());
    };

    const onStorage = (e) => {
      if (e.key === STORAGE_KEY || e.key === null) {
        cachedStoredScheme = undefined;
        sync();
      }
    };

    mq?.addEventListener?.('change', sync);
    window.addEventListener('storage', onStorage);
    return () => {
      mq?.removeEventListener?.('change', sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  function toggleTheme() {
    const next = toggleColorScheme();
    setTheme(next);
  }

  return { theme, toggleTheme };
}
