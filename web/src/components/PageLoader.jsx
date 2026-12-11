import { useEffect, useRef, useState } from 'react';
import { BrandLogo } from './BrandLogo';

const LOADING_LABELS = {
  en: 'Loading Asterlyth...',
  id: 'Memuat Asterlyth...'
};

function detectQuickLang() {
  if (typeof window === 'undefined') return 'en';
  const q = new URLSearchParams(window.location.search).get('lang')?.toLowerCase();
  if (q === 'id' || q === 'en') return q;
  try {
    const saved = localStorage.getItem('asterlyth_lang');
    if (saved === 'id' || saved === 'en') return saved;
  } catch {}
  if (String(navigator.language || '').toLowerCase().startsWith('id')) return 'id';
  return 'en';
}

export function PageLoader({
  active = true,
  lang,
  label,
  delayMs = 150,
  minHoldMs = 350,
  fadeMs = 200
}) {
  const [mounted, setMounted] = useState(active);
  const [visible, setVisible] = useState(active && delayMs <= 0);
  const shownAtRef = useRef(active && delayMs <= 0 ? Date.now() : 0);
  const resolvedLang = lang || detectQuickLang();
  const text = label || LOADING_LABELS[resolvedLang] || LOADING_LABELS.en;

  useEffect(() => {
    let delayTimer = 0;
    let holdTimer = 0;
    let fadeTimer = 0;

    if (active) {
      setMounted(true);
      if (delayMs <= 0) {
        if (!shownAtRef.current) shownAtRef.current = Date.now();
        setVisible(true);
      } else {
        delayTimer = window.setTimeout(() => {
          shownAtRef.current = Date.now();
          setVisible(true);
        }, delayMs);
      }
    } else if (shownAtRef.current > 0) {
      const elapsed = Date.now() - shownAtRef.current;
      const remainingHold = Math.max(0, minHoldMs - elapsed);
      holdTimer = window.setTimeout(() => {
        setVisible(false);
        fadeTimer = window.setTimeout(() => {
          shownAtRef.current = 0;
          setMounted(false);
        }, fadeMs);
      }, remainingHold);
    } else {
      setVisible(false);
      setMounted(false);
    }

    return () => {
      if (delayTimer) window.clearTimeout(delayTimer);
      if (holdTimer) window.clearTimeout(holdTimer);
      if (fadeTimer) window.clearTimeout(fadeTimer);
    };
  }, [active, delayMs, minHoldMs, fadeMs]);

  if (!mounted) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#faf8f5] dark:bg-[#0e0d0c] text-[#1c1814] dark:text-[#f3ede2] px-4 transition-opacity duration-200 ease-out ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div className="flex flex-col items-center gap-4">
        <div className="relative flex items-center justify-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-6 rounded-full bg-[radial-gradient(circle,rgba(21,105,70,0.18),transparent_70%)] dark:bg-[radial-gradient(circle,rgba(76,195,138,0.22),transparent_70%)] blur-md"
          />
          <div className="relative rounded-2xl border border-[#1c1814]/10 dark:border-[#f3ede2]/12 bg-[#ffffff] dark:bg-[#141312] p-3 shadow-sm">
            <BrandLogo size="lg" />
          </div>
        </div>

        <div className="w-36 h-[1.5px] rounded-full overflow-hidden bg-[#1c1814]/10 dark:bg-[#f3ede2]/10">
          <div className="h-full w-1/2 rounded-full bg-[#156946] dark:bg-[#4cc38a] ast-loader-shimmer" />
        </div>

        <p className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] tracking-tight">
          {text}
        </p>
      </div>
    </div>
  );
}
