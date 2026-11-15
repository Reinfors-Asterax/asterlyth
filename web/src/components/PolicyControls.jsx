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
        <div className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 group-hover:text-neutral-950 dark:group-hover:text-white transition">
          {title}
        </div>
        <div className="text-[11px] text-neutral-400 mt-0.5">{description}</div>
      </div>
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
          checked ? 'bg-neutral-900 dark:bg-emerald-500' : 'bg-neutral-300 dark:bg-neutral-700'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          }`}
        />
      </span>
    </button>
  );
}

export function RangeSlider({
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  colorClass = 'bg-neutral-900',
  borderClass = 'border-neutral-900'
}) {
  const pct = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;

  return (
    <div className="relative flex items-center h-5 select-none group">
      <div className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
        <div
          style={{ width: `${pct}%` }}
          className={`h-full rounded-full transition-all duration-75 ${colorClass}`}
        />
      </div>
      <div
        style={{ left: `calc(${pct}% - 8px)` }}
        className={`absolute w-4 h-4 rounded-full bg-white dark:bg-neutral-950 border-2 ${borderClass} shadow-sm pointer-events-none transition-transform duration-100 group-hover:scale-110`}
      />
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      />
    </div>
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
      <div className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
        <span>Pass (0–{review - 1})</span>
        <span>Review ({review}–{block - 1})</span>
        <span>Block ({block}–100)</span>
      </div>
      <div className="h-2 w-full rounded-full overflow-hidden flex bg-neutral-100">
        <div style={{ width: `${passWidth}%` }} className="bg-emerald-500 transition-all duration-150" />
        <div style={{ width: `${reviewWidth}%` }} className="bg-amber-400 transition-all duration-150" />
        <div style={{ width: `${blockWidth}%` }} className="bg-red-500 transition-all duration-150" />
      </div>
    </div>
  );
}
