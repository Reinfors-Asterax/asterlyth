import React from 'react';

export function ToggleSwitch({ checked, onChange, title, description }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-4 py-3 border-b border-neutral-100 dark:border-neutral-800 last:border-b-0 text-left group cursor-pointer"
    >
      <div>
        <div className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 group-hover:text-neutral-950 dark:group-hover:text-white transition">
          {title}
        </div>
        <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 leading-relaxed">{description}</div>
      </div>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
          checked ? 'bg-[#303090] dark:bg-[#303090] ring-1 ring-[#A0A0F0]/40' : 'bg-slate-300 dark:bg-[#102060]'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#F0F0F0] shadow-sm transition-transform duration-200 ${
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          }`}
        />
      </span>
    </button>
  );
}

const COLOR_MAP = {
  'bg-neutral-900': 'light-dark(#303090, #A0A0F0)',
  'bg-amber-500': '#f59e0b',
  'bg-red-500': '#ef4444',
  'bg-emerald-600': '#A0A0F0'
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
  const review = Math.max(0, Math.min(100, reviewThreshold));
  const block = Math.max(review, Math.min(100, blockThreshold));
  const passWidth = review;
  const reviewWidth = block - review;
  const blockWidth = 100 - block;

  return (
    <div className="pt-2">
      <div className="flex justify-between text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5 tabular-nums">
        <span>Pass (0–{review - 1})</span>
        <span>Review ({review}–{block - 1})</span>
        <span>Block ({block}–100)</span>
      </div>
      <div className="h-2 w-full rounded-full overflow-hidden flex bg-neutral-100 dark:bg-neutral-800">
        <div style={{ width: `${passWidth}%` }} className="bg-emerald-500 transition-all duration-150" />
        <div style={{ width: `${reviewWidth}%` }} className="bg-amber-400 transition-all duration-150" />
        <div style={{ width: `${blockWidth}%` }} className="bg-red-500 transition-all duration-150" />
      </div>
    </div>
  );
}
