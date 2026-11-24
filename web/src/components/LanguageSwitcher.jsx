import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { LANGUAGES } from '../lib/i18n';

export function LanguageSwitcher({
  lang,
  setLang,
  label = 'Language',
  compact = false,
  placement = 'down',
  align = 'right',
  forceDark = false,
  className = ''
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const active = LANGUAGES.find(item => item.code === lang) || LANGUAGES[0];

  useEffect(() => {
    if (!open) return undefined;

    function handlePointerDown(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const triggerColors = forceDark
    ? 'bg-[#000020] border-[#102060] text-[#F0F0F0] hover:bg-[#102060]/70'
    : 'bg-white dark:bg-[#000020] border-zinc-200 dark:border-[#102060] text-zinc-700 dark:text-[#F0F0F0] hover:bg-zinc-50 dark:hover:bg-[#102060]/70';

  const menuColors = forceDark
    ? 'bg-[#000020] border-[#102060] text-[#F0F0F0]'
    : 'bg-white dark:bg-[#000020] border-zinc-200 dark:border-[#102060] text-zinc-800 dark:text-[#F0F0F0]';

  const optionHover = forceDark
    ? 'hover:bg-[#102060]/70'
    : 'hover:bg-zinc-100 dark:hover:bg-[#102060]/70';

  const optionActive = forceDark
    ? 'bg-[#102060] text-[#F0F0F0] font-semibold'
    : 'bg-[#303090]/10 dark:bg-[#102060] text-[#303090] dark:text-[#F0F0F0] font-semibold';

  const positionClass = placement === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5';
  const alignClass = align === 'left' ? 'left-0' : 'right-0';

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
        className={`inline-flex items-center gap-1.5 rounded-md border font-medium cursor-pointer select-none ${
          compact ? 'px-2 py-1.5 text-[11px]' : 'px-2.5 py-1.5 text-xs'
        } ${triggerColors}`}
      >
        <Globe className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-zinc-400 shrink-0`} aria-hidden="true" />
        <span>{compact ? active.code.toUpperCase() : active.label}</span>
        <ChevronDown
          className={`w-3 h-3 text-zinc-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={label}
          className={`asterlyth-menu-in absolute ${positionClass} ${alignClass} z-50 min-w-[10.5rem] rounded-lg border p-1 shadow-lg ${menuColors}`}
        >
          {LANGUAGES.map(item => {
            const selected = item.code === lang;
            return (
              <li key={item.code} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    setLang(item.code);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs text-left cursor-pointer ${
                    selected ? optionActive : optionHover
                  }`}
                >
                  <span>{item.label}</span>
                  {selected && (
                    <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
