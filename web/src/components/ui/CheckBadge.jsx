import React from 'react';
import { Check } from 'lucide-react';

export function CheckBadge({ checked, onChange, disabled = false, className = '', ...rest }) {
  return (
    <span className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      <input
        type="checkbox"
        checked={Boolean(checked)}
        disabled={disabled}
        onChange={onChange}
        className="sr-only peer"
        {...rest}
      />
      <span
        aria-hidden="true"
        className={`w-4 h-4 rounded flex items-center justify-center border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-500/40 ${
          checked
            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
            : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/80 text-transparent'
        }`}
      >
        <Check className="w-3 h-3" strokeWidth={2.5} />
      </span>
    </span>
  );
}
