import React, { memo, useId, useState } from 'react';

function formatCompactDate(label) {
  if (!label) return '';
  const str = String(label).trim();
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) return `${isoMatch[2]}/${isoMatch[3]}`;
  const shortMatch = str.match(/^(\d{2})-(\d{2})$/);
  if (shortMatch) return `${shortMatch[1]}/${shortMatch[2]}`;
  return str;
}

function getTickIndices(length, maxTicks) {
  if (length <= 0) return new Set();
  if (length <= maxTicks) {
    return new Set(Array.from({ length }, (_, i) => i));
  }
  const indices = new Set([0, length - 1]);
  const innerCount = maxTicks - 2;
  for (let i = 1; i <= innerCount; i++) {
    indices.add(Math.round((i * (length - 1)) / (maxTicks - 1)));
  }
  return indices;
}

function ChartTooltip({ day, label, t }) {
  const dateText = formatCompactDate(day?.label || label);
  const total = day ? Number(day.total || 0) : 0;
  const flaggedBlocked = day ? Number(day.blocked || 0) + Number(day.review || 0) : 0;
  const avgRisk = day && total > 0 ? `${Math.round(Number(day.avgRiskScore || 0))}/100` : (t?.noData || 'No checks');

  return (
    <div className="pointer-events-none z-20 min-w-[148px] rounded-[8px] border border-[#f3ede2]/15 bg-[#1c1814] px-3 py-2 text-[11px] text-[#faf7f2] shadow-lg dark:bg-[#2a2621]">
      <div className="font-mono font-medium text-[#faf7f2] whitespace-nowrap">{dateText}</div>
      <div className="mt-1.5 space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[#b8afa2]">{t?.verifications || 'Verifications'}</span>
          <span className="font-mono font-medium text-[#faf7f2]">{total}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[#b8afa2]">{t?.flaggedBlocked || 'Flagged / Blocked'}</span>
          <span className="font-mono font-medium text-[#e0a458]">{flaggedBlocked}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[#b8afa2]">{t?.avgRisk || 'Avg Risk'}</span>
          <span className="font-mono font-medium text-[#4cc38a]">{avgRisk}</span>
        </div>
      </div>
    </div>
  );
}

export const GreenBarChart = memo(function GreenBarChart({
  title,
  subtitle,
  data = [],
  labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
  analytics = [],
  maxTicks = 5,
  t,
  className = '',
  heightClass = 'h-48'
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const max = Math.max(10, ...data);
  const steps = [max, Math.round(max / 2), 0];
  const visibleTicks = getTickIndices(labels.length, maxTicks);

  const hoveredDay = hoveredIdx !== null ? analytics[hoveredIdx] : null;
  const tooltipLeftPct = hoveredIdx !== null && data.length > 1
    ? (hoveredIdx / (data.length - 1)) * 100
    : 50;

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
        <div
          className="flex-1 flex flex-col h-full relative"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <div className="relative flex-1 flex items-end justify-between gap-1.5 border-b border-[#1c1814]/12 dark:border-[#f3ede2]/12 px-1">
            <div className="absolute inset-x-0 top-0 border-t border-dashed border-[#1c1814]/10 dark:border-[#f3ede2]/10 pointer-events-none" />
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-[#1c1814]/10 dark:border-[#f3ede2]/10 pointer-events-none" />
            {data.map((val, idx) => {
              const pct = val > 0 ? Math.max(4, Math.round((val / max) * 100)) : 0;
              const isHovered = hoveredIdx === idx;
              return (
                <div
                  key={idx}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  className="flex-1 flex flex-col items-center justify-end h-full relative cursor-pointer"
                >
                  {isHovered && (
                    <div className="absolute inset-y-0 w-px bg-[#1c1814]/15 dark:bg-[#f3ede2]/15 pointer-events-none" />
                  )}
                  {val > 0 && (
                    <div
                      style={{ height: `${pct}%` }}
                      className={`relative z-10 w-full max-w-[28px] rounded-t-[4px] transition-colors duration-150 ${
                        isHovered
                          ? 'bg-[#156946] dark:bg-[#4cc38a]'
                          : 'bg-[#156946]/85 dark:bg-[#4cc38a]/80'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
          {hoveredIdx !== null && (
            <div
              className="absolute bottom-full mb-2 -translate-x-1/2 pointer-events-none z-20"
              style={{ left: `${Math.min(86, Math.max(14, tooltipLeftPct))}%` }}
            >
              <ChartTooltip
                day={hoveredDay || { label: labels[hoveredIdx], total: data[hoveredIdx] }}
                label={labels[hoveredIdx]}
                t={t}
              />
            </div>
          )}
          <div className="flex justify-between gap-1.5 px-1 pt-2">
            {labels.map((lbl, idx) => (
              <span
                key={idx}
                className="flex-1 text-center text-xs font-mono text-[#635b50] dark:text-[#948b7e] whitespace-nowrap"
              >
                {visibleTicks.has(idx) ? formatCompactDate(lbl) : ''}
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
  analytics = [],
  tone = 'emerald',
  yMax = null,
  maxTicks = 4,
  t,
  headerRight = null,
  className = '',
  heightClass = 'h-48'
}) {
  const gradId = useId();
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const numericValues = data.filter(v => v !== null && v !== undefined && Number.isFinite(Number(v)));
  const max = yMax !== null ? yMax : Math.max(10, ...numericValues);
  const w = 320;
  const h = 136;
  const padX = 6;
  const padY = 8;
  const usableW = w - padX * 2;
  const usableH = h - padY * 2;

  const points = data.map((val, idx) => {
    const x = padX + (data.length > 1 ? (idx / (data.length - 1)) * usableW : usableW / 2);
    if (val === null || val === undefined || !Number.isFinite(Number(val))) {
      return { idx, x, y: null, val: null, label: labels[idx] || '' };
    }
    const clamped = Math.min(max, Math.max(0, Number(val)));
    const y = padY + usableH - (clamped / max) * usableH;
    return { idx, x, y, val: Number(val), label: labels[idx] || '' };
  });

  const validPoints = points.filter(p => p.y !== null);
  const steps = [max, Math.round(max / 2), 0];
  const strokeColor = tone === 'amber' ? '#b45309' : '#156946';
  const dotBgClass = tone === 'amber'
    ? 'bg-[#b45309] dark:bg-[#e0a458]'
    : 'bg-[#156946] dark:bg-[#4cc38a]';
  const visibleTicks = getTickIndices(labels.length, maxTicks);

  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] : null;
  const hoveredDay = hoveredIdx !== null ? analytics[hoveredIdx] : null;
  const tooltipLeftPct = hoveredPoint ? (hoveredPoint.x / w) * 100 : 50;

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
        <div
          className="flex-1 flex flex-col relative"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <div className="flex-1 relative">
            <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full overflow-visible" preserveAspectRatio="none">
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={strokeColor} stopOpacity="0.18" />
                  <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
                </linearGradient>
              </defs>
              <line x1="0" y1={padY} x2={w} y2={padY} className="stroke-[#1c1814]/10 dark:stroke-[#f3ede2]/10" strokeDasharray="3 3" />
              <line x1="0" y1={padY + usableH / 2} x2={w} y2={padY + usableH / 2} className="stroke-[#1c1814]/10 dark:stroke-[#f3ede2]/10" strokeDasharray="3 3" />
              <line x1="0" y1={padY + usableH} x2={w} y2={padY + usableH} className="stroke-[#1c1814]/14 dark:stroke-[#f3ede2]/14" />
              {hoveredPoint && (
                <line
                  x1={hoveredPoint.x}
                  y1={padY}
                  x2={hoveredPoint.x}
                  y2={padY + usableH}
                  className="stroke-[#1c1814]/20 dark:stroke-[#f3ede2]/20"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              )}
              {validPoints.length > 1 && (
                <>
                  <path
                    d={`M ${validPoints[0].x},${padY + usableH} L ${validPoints.map(p => `${p.x},${p.y}`).join(' L ')} L ${validPoints[validPoints.length - 1].x},${padY + usableH} Z`}
                    fill={`url(#${gradId})`}
                  />
                  <polyline
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="2"
                    points={validPoints.map(p => `${p.x},${p.y}`).join(' ')}
                    vectorEffect="non-scaling-stroke"
                  />
                </>
              )}
            </svg>

            {validPoints.map(p => (
              <span
                key={p.idx}
                style={{
                  left: `${(p.x / w) * 100}%`,
                  top: `${(p.y / h) * 100}%`
                }}
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-[5px] h-[5px] rounded-full ring-1 ring-[#fffdf9] dark:ring-[#1c1916] transition-transform duration-150 ${dotBgClass} ${
                  hoveredIdx === p.idx ? 'scale-150' : ''
                }`}
              />
            ))}

            <div className="absolute inset-0 flex">
              {points.map(p => (
                <div
                  key={p.idx}
                  onMouseEnter={() => setHoveredIdx(p.idx)}
                  className="flex-1 h-full cursor-pointer"
                />
              ))}
            </div>

            {hoveredIdx !== null && (
              <div
                className="absolute bottom-full mb-2 -translate-x-1/2 pointer-events-none z-20"
                style={{ left: `${Math.min(82, Math.max(18, tooltipLeftPct))}%` }}
              >
                <ChartTooltip
                  day={hoveredDay || { label: labels[hoveredIdx], total: data[hoveredIdx] ?? 0, avgRiskScore: data[hoveredIdx] ?? 0 }}
                  label={labels[hoveredIdx]}
                  t={t}
                />
              </div>
            )}
          </div>
          <div className="flex justify-between pt-2 px-1">
            {labels.map((lbl, idx) => (
              <span
                key={idx}
                className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] whitespace-nowrap"
              >
                {visibleTicks.has(idx) ? formatCompactDate(lbl) : ''}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
});

function formatAxisDate(day, fallbackLabel, lang) {
  if (day?.date) {
    const dt = new Date(`${day.date}T00:00:00Z`);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC'
      });
    }
  }
  return formatCompactDate(fallbackLabel);
}

function formatFullDate(day, fallbackLabel, lang) {
  if (day?.date) {
    const dt = new Date(`${day.date}T00:00:00Z`);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC'
      });
    }
  }
  return formatCompactDate(fallbackLabel);
}

export const StackedActivityChart = memo(function StackedActivityChart({
  title,
  subtitle,
  analytics = [],
  labels = [],
  avgRiskScore = 0,
  lang = 'en',
  t,
  className = '',
  heightClass = 'h-56'
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const series = analytics.length > 0
    ? analytics
    : labels.map(lbl => ({ date: '', label: lbl, total: 0, passed: 0, review: 0, blocked: 0, avgRiskScore: 0 }));

  const rawMax = Math.max(0, ...series.map(d => Number(d.total || 0)));
  const max = rawMax <= 10
    ? Math.max(10, Math.ceil(rawMax / 2) * 2)
    : Math.ceil(rawMax / 10) * 10;
  const steps = [max, Math.round(max / 2), 0];
  const visibleTicks = getTickIndices(series.length, series.length > 10 ? 7 : series.length);

  const hoveredDay = hoveredIdx !== null ? series[hoveredIdx] : null;
  const placeRight = hoveredIdx !== null && hoveredIdx < series.length / 2;

  return (
    <section className={`bg-[#fffdf9] dark:bg-[#1c1916] rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-5 flex flex-col justify-between ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">{title}</h2>
          <p className="text-xs text-[#635b50] dark:text-[#948b7e] mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="inline-flex items-center gap-3 text-[#635b50] dark:text-[#b8afa2]">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-[#156946] dark:bg-[#4cc38a]" aria-hidden="true" />
              {t?.passed || 'Passed'}
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-[#b45309] dark:bg-[#e0a458]" aria-hidden="true" />
              {t?.review || 'Review'}
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-[#b91c1c] dark:bg-[#e5484d]" aria-hidden="true" />
              {t?.blocked || 'Blocked'}
            </span>
          </div>

          <span className="inline-flex items-center rounded-full border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#f3ede3]/70 dark:bg-[#211e1a] px-2.5 py-0.5 font-mono text-[11px] text-[#1c1814] dark:text-[#f3ede2] tabular-nums whitespace-nowrap">
            {t?.overallAvgRisk || 'Overall avg risk'}: {avgRiskScore}/100
          </span>
        </div>
      </div>

      <div className={`mt-5 flex gap-3 items-end ${heightClass}`}>
        <div className="flex flex-col justify-between h-full text-xs font-mono text-[#635b50] dark:text-[#948b7e] pr-1 pb-6 tabular-nums select-none">
          {steps.map((s, i) => <span key={i}>{s}</span>)}
        </div>

        <div
          className="flex-1 flex flex-col h-full relative"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <div className="relative flex-1 flex items-end justify-between gap-1.5 border-b border-[#1c1814]/12 dark:border-[#f3ede2]/12 px-1">
            <div className="absolute inset-x-0 top-0 border-t border-dashed border-[#1c1814]/10 dark:border-[#f3ede2]/10 pointer-events-none" />
            <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-[#1c1814]/10 dark:border-[#f3ede2]/10 pointer-events-none" />

            {series.map((day, idx) => {
              const total = Number(day.total || 0);
              const passed = Number(day.passed || 0);
              const review = Number(day.review || 0);
              const blocked = Number(day.blocked || 0);
              const totalPct = total > 0 ? Math.max(4, Math.min(100, (total / max) * 100)) : 0;
              const isHovered = hoveredIdx === idx;

              return (
                <div
                  key={day.date || idx}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  className="flex-1 flex flex-col items-center justify-end h-full relative cursor-pointer"
                >
                  {isHovered && (
                    <div className="absolute inset-y-0 w-px bg-[#1c1814]/18 dark:bg-[#f3ede2]/18 pointer-events-none" />
                  )}
                  {total > 0 && (
                    <div
                      style={{ height: `${totalPct}%` }}
                      className={`relative z-10 w-full max-w-[30px] flex flex-col-reverse overflow-hidden rounded-t-[4px] transition-opacity duration-150 ${
                        hoveredIdx !== null && !isHovered ? 'opacity-65' : 'opacity-100'
                      }`}
                    >
                      {passed > 0 && (
                        <div
                          style={{ height: `${(passed / total) * 100}%` }}
                          className="w-full bg-[#156946] dark:bg-[#4cc38a]"
                        />
                      )}
                      {review > 0 && (
                        <div
                          style={{ height: `${(review / total) * 100}%` }}
                          className="w-full bg-[#b45309] dark:bg-[#e0a458]"
                        />
                      )}
                      {blocked > 0 && (
                        <div
                          style={{ height: `${(blocked / total) * 100}%` }}
                          className="w-full bg-[#b91c1c] dark:bg-[#e5484d]"
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {hoveredDay && (
              <div
                style={{ zIndex: 50 }}
                className={`pointer-events-none absolute top-2 ${placeRight ? 'right-2' : 'left-2'} min-w-[184px] rounded-[8px] border border-[#f3ede2]/15 bg-[#1c1814] px-3 py-2.5 text-[11px] text-[#faf7f2] shadow-lg dark:bg-[#2a2621]`}
              >
                <div className="font-mono font-medium text-[#faf7f2] whitespace-nowrap">
                  {formatFullDate(hoveredDay, hoveredDay.label, lang)}
                </div>
                <div className="mt-1.5 space-y-1 tabular-nums">
                  <div className="flex items-center justify-between gap-4 border-b border-[#f3ede2]/10 pb-1">
                    <span className="text-[#b8afa2]">{t?.verifications || 'Verifications'}</span>
                    <span className="font-mono font-medium text-[#faf7f2]">{hoveredDay.total || 0}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[#4cc38a]">{t?.passed || 'Passed'}</span>
                    <span className="font-mono text-[#faf7f2]">{hoveredDay.passed || 0}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[#e0a458]">{t?.review || 'Review'}</span>
                    <span className="font-mono text-[#faf7f2]">{hoveredDay.review || 0}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[#e5484d]">{t?.blocked || 'Blocked'}</span>
                    <span className="font-mono text-[#faf7f2]">{hoveredDay.blocked || 0}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-t border-[#f3ede2]/10 pt-1">
                    <span className="text-[#b8afa2]">{t?.avgRisk || 'Avg Risk Score'}</span>
                    <span className="font-mono font-medium text-[#faf7f2]">
                      {Number(hoveredDay.total || 0) > 0
                        ? `${Math.round(Number(hoveredDay.avgRiskScore || 0))}/100`
                        : '—'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-between gap-1.5 px-1 pt-2">
            {series.map((day, idx) => (
              <span
                key={day.date || idx}
                className="flex-1 text-center text-xs font-mono text-[#635b50] dark:text-[#948b7e] whitespace-nowrap"
              >
                {visibleTicks.has(idx) ? formatAxisDate(day, day.label, lang) : ''}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
});
