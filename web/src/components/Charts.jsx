import React, { memo, useId } from 'react';

export const GreenBarChart = memo(function GreenBarChart({ title, subtitle, data = [], labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] }) {
  const max = Math.max(10, ...data);
  const steps = [max, Math.round(max / 2), 0];

  return (
    <section className="bg-white dark:bg-zinc-900/50 rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-4 flex flex-col justify-between">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{title}</h2>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">{subtitle}</p>
        </div>
      </div>

      <div className="mt-4 flex gap-3 items-end h-32">
        <div className="flex flex-col justify-between h-full text-[10px] font-mono text-zinc-400 dark:text-zinc-500 pr-1 pb-5 tabular-nums select-none">
          {steps.map((s, i) => <span key={i}>{s}</span>)}
        </div>
        <div className="flex-1 flex flex-col h-full">
          <div className="relative flex-1 flex items-end justify-between gap-2 border-b border-zinc-200/80 dark:border-zinc-800 px-1">
            <div className="absolute inset-x-0 top-0 border-t border-dashed border-zinc-200/70 dark:border-zinc-800/80 pointer-events-none" />
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-zinc-200/70 dark:border-zinc-800/80 pointer-events-none" />
            {data.map((val, idx) => {
              const pct = val > 0 ? Math.max(6, Math.round((val / max) * 100)) : 2;
              return (
                <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full group relative">
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full max-w-[24px] rounded-t-xs transition-colors duration-150 ${
                      val > 0
                        ? 'bg-zinc-900/85 dark:bg-emerald-500/80 group-hover:bg-zinc-900 dark:group-hover:bg-emerald-400'
                        : 'bg-zinc-200 dark:bg-zinc-800'
                    }`}
                    title={`${labels[idx] || ''}: ${val}`}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between gap-2 px-1 pt-2">
            {labels.map((lbl, idx) => (
              <span key={idx} className="flex-1 text-center text-[10px] font-mono text-zinc-400 dark:text-zinc-500">
                {lbl}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
});

export const GreenLineChart = memo(function GreenLineChart({ title, subtitle, data = [], labels = [], tone = 'emerald' }) {
  const gradId = useId();
  const max = Math.max(10, ...data);
  const w = 320;
  const h = 104;
  const padX = 6;
  const padY = 8;
  const usableW = w - padX * 2;
  const usableH = h - padY * 2;

  const points = data.map((val, idx) => {
    const x = padX + (data.length > 1 ? (idx / (data.length - 1)) * usableW : usableW / 2);
    const y = padY + usableH - (val / max) * usableH;
    return { x, y, val, label: labels[idx] || '' };
  });

  const polyline = points.map(p => `${p.x},${p.y}`).join(' ');
  const areaPath = points.length > 1
    ? `M ${points[0].x},${padY + usableH} L ${points.map(p => `${p.x},${p.y}`).join(' L ')} L ${points[points.length - 1].x},${padY + usableH} Z`
    : '';
  const steps = [max, Math.round(max / 2), 0];
  const strokeColor = tone === 'amber' ? '#d97706' : '#10b981';

  return (
    <section className="bg-white dark:bg-zinc-900/50 rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-4 flex flex-col justify-between">
      <div>
        <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{title}</h2>
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">{subtitle}</p>
      </div>

      <div className="mt-4 flex gap-2.5 items-stretch h-32">
        <div className="flex flex-col justify-between text-[10px] font-mono text-zinc-400 dark:text-zinc-500 pb-5 tabular-nums select-none">
          {steps.map((s, i) => <span key={i}>{s}</span>)}
        </div>
        <div className="flex-1 flex flex-col">
          <div className="flex-1 relative">
            <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full overflow-visible" preserveAspectRatio="none">
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={strokeColor} stopOpacity="0.16" />
                  <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
                </linearGradient>
              </defs>
              <line x1="0" y1={padY} x2={w} y2={padY} className="stroke-zinc-200/80 dark:stroke-zinc-800" strokeDasharray="3 3" />
              <line x1="0" y1={padY + usableH / 2} x2={w} y2={padY + usableH / 2} className="stroke-zinc-200/80 dark:stroke-zinc-800" strokeDasharray="3 3" />
              <line x1="0" y1={padY + usableH} x2={w} y2={padY + usableH} className="stroke-zinc-200 dark:stroke-zinc-800" />
              {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
              {points.length > 1 && (
                <polyline
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="1.75"
                  points={polyline}
                  vectorEffect="non-scaling-stroke"
                />
              )}
              {points.map((p, i) => (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r="2.5"
                  fill={strokeColor}
                  className="stroke-white dark:stroke-zinc-900"
                  strokeWidth="1.2"
                >
                  <title>{`${p.label}: ${p.val}`}</title>
                </circle>
              ))}
            </svg>
          </div>
          <div className="flex justify-between pt-2 px-1">
            {labels.map((lbl, idx) => (
              <span key={idx} className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500">{lbl}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
});
