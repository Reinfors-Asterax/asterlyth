import React from 'react';
import { Clock } from 'lucide-react';

export function GreenBarChart({ title, subtitle, footer, data = [], labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] }) {
  const max = Math.max(10, ...data);
  const steps = [max, Math.round(max / 2), 0];

  return (
    <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5 flex flex-col justify-between">
      <div>
        <h3 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">{title}</h3>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{subtitle}</p>
      </div>

      <div className="mt-5 mb-3 flex gap-3 items-end h-36">
        <div className="flex flex-col justify-between h-full text-[10px] text-neutral-400 pr-1 pb-5 select-none">
          {steps.map((s, i) => <span key={i}>{s}</span>)}
        </div>
        <div className="flex-1 flex flex-col h-full">
          <div className="relative flex-1 flex items-end justify-between gap-2.5 border-b border-neutral-200 dark:border-neutral-800 px-1">
            <div className="absolute inset-x-0 top-0 border-t border-dashed border-neutral-200/80 dark:border-neutral-800 pointer-events-none" />
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-neutral-200/80 dark:border-neutral-800 pointer-events-none" />
            {data.map((val, idx) => {
              const pct = Math.max(4, Math.round((val / max) * 100));
              return (
                <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full group relative">
                  <div
                    style={{ height: `${pct}%` }}
                    className="w-full max-w-[28px] bg-[#16a34a] rounded-t-md transition-all duration-300 group-hover:bg-[#15803d]"
                    title={`${labels[idx] || ''}: ${val}`}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between gap-2.5 px-1 pt-2">
            {labels.map((lbl, idx) => (
              <span key={idx} className="flex-1 text-center text-[10px] text-neutral-400 font-medium">
                {lbl}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex items-center gap-1.5 text-[11px] text-neutral-400">
        <Clock className="w-3.5 h-3.5" />
        <span>{footer}</span>
      </div>
    </div>
  );
}

export function GreenLineChart({ title, subtitle, footer, data = [], labels = [] }) {
  const max = Math.max(10, ...data);
  const w = 320;
  const h = 110;
  const padX = 10;
  const padY = 10;
  const usableW = w - padX * 2;
  const usableH = h - padY * 2;

  const points = data.map((val, idx) => {
    const x = padX + (data.length > 1 ? (idx / (data.length - 1)) * usableW : usableW / 2);
    const y = padY + usableH - (val / max) * usableH;
    return { x, y, val, label: labels[idx] || '' };
  });

  const polyline = points.map(p => `${p.x},${p.y}`).join(' ');
  const steps = [max, Math.round(max * 0.66), Math.round(max * 0.33), 0];

  return (
    <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5 flex flex-col justify-between">
      <div>
        <h3 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">{title}</h3>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{subtitle}</p>
      </div>

      <div className="mt-5 mb-3 flex gap-2 items-stretch h-36">
        <div className="flex flex-col justify-between text-[10px] text-neutral-400 pb-5 select-none">
          {steps.map((s, i) => <span key={i}>{s}</span>)}
        </div>
        <div className="flex-1 flex flex-col">
          <div className="flex-1 relative">
            <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full overflow-visible" preserveAspectRatio="none">
              <line x1="0" y1={padY} x2={w} y2={padY} className="stroke-neutral-200 dark:stroke-neutral-800" strokeDasharray="3 3" />
              <line x1="0" y1={padY + usableH / 3} x2={w} y2={padY + usableH / 3} className="stroke-neutral-200 dark:stroke-neutral-800" strokeDasharray="3 3" />
              <line x1="0" y1={padY + (usableH * 2) / 3} x2={w} y2={padY + (usableH * 2) / 3} className="stroke-neutral-200 dark:stroke-neutral-800" strokeDasharray="3 3" />
              <line x1="0" y1={padY + usableH} x2={w} y2={padY + usableH} className="stroke-neutral-200 dark:stroke-neutral-800" />
              {points.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#16a34a"
                  strokeWidth="2"
                  points={polyline}
                  vectorEffect="non-scaling-stroke"
                />
              )}
              {points.map((p, i) => (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r="3.2"
                  fill="#16a34a"
                  stroke="#ffffff"
                  strokeWidth="1.2"
                >
                  <title>{`${p.label}: ${p.val}`}</title>
                </circle>
              ))}
            </svg>
          </div>
          <div className="flex justify-between pt-2 px-1">
            {labels.map((lbl, idx) => (
              <span key={idx} className="text-[10px] text-neutral-400 font-medium">{lbl}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex items-center gap-1.5 text-[11px] text-neutral-400">
        <Clock className="w-3.5 h-3.5" />
        <span>{footer}</span>
      </div>
    </div>
  );
}
