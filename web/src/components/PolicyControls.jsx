import React from 'react';
import { useLanguage } from '../lib/i18n';

export function ToggleSwitch({ checked, onChange, title, description }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-4 py-3 border-b border-[#1c1814]/8 dark:border-[#f3ede2]/8 last:border-b-0 text-left group cursor-pointer"
    >
      <div>
        <div className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
          {title}
        </div>
        <div className="text-xs text-[#635b50] dark:text-[#948b7e] mt-0.5 leading-relaxed">{description}</div>
      </div>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
          checked ? 'bg-[#156946] dark:bg-[#4cc38a]' : 'bg-[#1c1814]/20 dark:bg-[#f3ede2]/20'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#fffdf9] shadow-sm transition-transform duration-200 ${
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          }`}
        />
      </span>
    </button>
  );
}

const COLOR_MAP = {
  'bg-neutral-900': 'light-dark(#156946, #4cc38a)',
  'bg-amber-500': '#b45309',
  'bg-red-500': '#b91c1c',
  'bg-emerald-600': '#156946'
};

export function RangeSlider({
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  colorClass = 'bg-neutral-900',
  ariaLabel
}) {
  const pct = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;
  const fill = COLOR_MAP[colorClass] || COLOR_MAP['bg-neutral-900'];

  return (
    <input
      type="range"
      aria-label={ariaLabel}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={e => onChange(Number(e.target.value))}
      className="asterlyth-range"
      style={{
        '--range-pct': `${pct}%`,
        '--range-fill': fill
      }}
    />
  );
}

export function ThresholdPreview({ reviewThreshold, blockThreshold }) {
  const { lang } = useLanguage();
  const isId = lang === 'id';
  const review = Math.max(0, Math.min(100, reviewThreshold));
  const block = Math.max(review, Math.min(100, blockThreshold));
  const passWidth = review;
  const reviewWidth = block - review;
  const blockWidth = 100 - block;

  return (
    <div className="pt-2">
      <div className="flex justify-between text-xs font-mono text-[#635b50] dark:text-[#948b7e] mb-1.5 tabular-nums">
        <span>{isId ? 'Lolos' : 'Pass'} (0–{review - 1})</span>
        <span>{isId ? 'Tinjau' : 'Review'} ({review}–{block - 1})</span>
        <span>{isId ? 'Blokir' : 'Block'} ({block}–100)</span>
      </div>
      <div className="h-2 w-full rounded-full overflow-hidden flex bg-[#f3ede3] dark:bg-[#26221e]">
        <div style={{ width: `${passWidth}%` }} className="bg-[#156946] dark:bg-[#4cc38a]" />
        <div style={{ width: `${reviewWidth}%` }} className="bg-[#b45309] dark:bg-[#e0a458]" />
        <div style={{ width: `${blockWidth}%` }} className="bg-[#b91c1c] dark:bg-[#e5484d]" />
      </div>
    </div>
  );
}
