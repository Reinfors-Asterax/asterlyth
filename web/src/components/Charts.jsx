import React, { memo, useId } from 'react';

export const GreenBarChart = memo(function GreenBarChart({
  title,
  subtitle,
  data = [],
  labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
  className = '',
  heightClass = 'h-48'
}) {
  const max = Math.max(10, ...data);
  const steps = [max, Math.round(max / 2), 0];

  return (
    <section className={`bg-[#fffdf9] dark:bg-[#1c1916] rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-5 flex flex-col justify-between ${className}`}>
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <h2 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">{title}</h2>
          <p className="text-xs text-[#635b50] dark:text-[#948b7e] mt-0.5">{subtitle}</p>
        </div>
      </div>

      <div className={`mt-5 flex gap-3 items-end ${heightClass}`}>
        <div className="flex flex-col justify-between h-full text-xs font-mono text-[#635b50] dark:text-[#948b7e] pr-1 pb-6 tabular-nums select-none">
          {steps.map((s, i) => <span key={i}>{s}</span>)}
        </div>
        <div className="flex-1 flex flex-col h-full">
          <div className="relative flex-1 flex items-end justify-between gap-2 border-b border-[#1c1814]/12 dark:border-[#f3ede2]/12 px-1">
            <div className="absolute inset-x-0 top-0 border-t border-dashed border-[#1c1814]/10 dark:border-[#f3ede2]/10 pointer-events-none" />
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-[#1c1814]/10 dark:border-[#f3ede2]/10 pointer-events-none" />
            {data.map((val, idx) => {
              const pct = val > 0 ? Math.max(6, Math.round((val / max) * 100)) : 2;
              return (
                <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full group relative">
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full max-w-[28px] rounded-t-[4px] transition-colors duration-150 ${
                      val > 0
                        ? 'bg-[#156946]/85 dark:bg-[#4cc38a]/80 group-hover:bg-[#156946] dark:group-hover:bg-[#4cc38a]'
                        : 'bg-[#1c1814]/10 dark:bg-[#f3ede2]/10'
                    }`}
                    title={`${labels[idx] || ''}: ${val}`}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between gap-2 px-1 pt-2">
            {labels.map((lbl, idx) => (
              <span key={idx} className="flex-1 text-center text-xs font-mono text-[#635b50] dark:text-[#948b7e]">
                {lbl}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
});

export const GreenLineChart = memo(function GreenLineChart({
  title,
  subtitle,
  data = [],
  labels = [],
  tone = 'emerald',
  headerRight = null,
  className = '',
  heightClass = 'h-48'
}) {
  const gradId = useId();
  const numericValues = data.filter(v => v !== null && v !== undefined && Number.isFinite(Number(v)));
  const max = Math.max(10, ...numericValues);
  const w = 320;
  const h = 136;
  const padX = 6;
  const padY = 8;
  const usableW = w - padX * 2;
  const usableH = h - padY * 2;

  const points = data.map((val, idx) => {
    const x = padX + (data.length > 1 ? (idx / (data.length - 1)) * usableW : usableW / 2);
    if (val === null || val === undefined || !Number.isFinite(Number(val))) {
      return { x, y: null, val: null, label: labels[idx] || '' };
    }
    const y = padY + usableH - (Number(val) / max) * usableH;
    return { x, y, val: Number(val), label: labels[idx] || '' };
  });

  const segments = [];
  let current = [];
  for (const p of points) {
    if (p.y !== null) {
      current.push(p);
    } else if (current.length > 0) {
      segments.push(current);
      current = [];
    }
  }
  if (current.length > 0) segments.push(current);

  const validPoints = points.filter(p => p.y !== null);
  const steps = [max, Math.round(max / 2), 0];
  const strokeColor = tone === 'amber' ? '#b45309' : '#156946';

  return (
    <section className={`bg-[#fffdf9] dark:bg-[#1c1916] rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-5 flex flex-col justify-between ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">{title}</h2>
          <p className="text-xs text-[#635b50] dark:text-[#948b7e] mt-0.5">{subtitle}</p>
        </div>
        {headerRight}
      </div>

      <div className={`mt-5 flex gap-3 items-stretch ${heightClass}`}>
        <div className="flex flex-col justify-between text-xs font-mono text-[#635b50] dark:text-[#948b7e] pb-6 tabular-nums select-none">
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
              <line x1="0" y1={padY} x2={w} y2={padY} className="stroke-[#1c1814]/10 dark:stroke-[#f3ede2]/10" strokeDasharray="3 3" />
              <line x1="0" y1={padY + usableH / 2} x2={w} y2={padY + usableH / 2} className="stroke-[#1c1814]/10 dark:stroke-[#f3ede2]/10" strokeDasharray="3 3" />
              <line x1="0" y1={padY + usableH} x2={w} y2={padY + usableH} className="stroke-[#1c1814]/14 dark:stroke-[#f3ede2]/14" />
              {segments.map((seg, si) => seg.length > 1 && (
                <React.Fragment key={si}>
                  <path
                    d={`M ${seg[0].x},${padY + usableH} L ${seg.map(p => `${p.x},${p.y}`).join(' L ')} L ${seg[seg.length - 1].x},${padY + usableH} Z`}
                    fill={`url(#${gradId})`}
                  />
                  <polyline
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="2"
                    points={seg.map(p => `${p.x},${p.y}`).join(' ')}
                    vectorEffect="non-scaling-stroke"
                  />
                </React.Fragment>
              ))}
              {validPoints.map((p, i) => (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r="2.75"
                  fill={strokeColor}
                  className="stroke-[#fffdf9] dark:stroke-[#1c1916]"
                  strokeWidth="1.25"
                >
                  <title>{`${p.label}: ${p.val}`}</title>
                </circle>
              ))}
            </svg>
          </div>
          <div className="flex justify-between pt-2 px-1">
            {labels.map((lbl, idx) => (
              <span key={idx} className="text-xs font-mono text-[#635b50] dark:text-[#948b7e]">{lbl}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
});
