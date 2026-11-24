import React from 'react';
import { GreenBarChart, GreenLineChart } from './Charts';

export function OverviewTab({
  projects,
  activeProject,
  setActiveId,
  logs,
  stats,
  total,
  passRate,
  barSeries,
  riskSeries,
  riskLabels,
  threatSeries,
  analyticsDays,
  setAnalyticsDays,
  projectLoading,
  onSelectLog
}) {
  return (
    <div className="space-y-6">
      {/* Unified 4-column KPI strip */}
      <dl className="grid grid-cols-2 lg:grid-cols-4 rounded-lg border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/80 dark:divide-zinc-800">
        <div className="p-4 sm:p-5">
          <dt className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Total Verifications</dt>
          <dd className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 tabular-nums">{total}</span>
            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">{passRate}% pass</span>
          </dd>
        </div>

        <div className="p-4 sm:p-5">
          <dt className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Clean Passed</dt>
          <dd className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 tabular-nums">{stats.passed || 0}</span>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">verified devices</span>
          </dd>
        </div>

        <div className="p-4 sm:p-5">
          <dt className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Flagged Review</dt>
          <dd className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 tabular-nums">{stats.review || 0}</span>
            <span className="text-[11px] text-amber-600 dark:text-amber-400 tabular-nums">avg {stats.avgRiskScore || 0}/100</span>
          </dd>
        </div>

        <div className="p-4 sm:p-5">
          <dt className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Blocked Threats</dt>
          <dd className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 tabular-nums">{stats.blocked || 0}</span>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
              {stats.vpnCount || 0} VPN · {stats.altCount || 0} Alt
            </span>
          </dd>
        </div>
      </dl>

      {/* Time-Series Range Toggle + 3 Charts */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            Daily activity ({analyticsDays} days)
          </span>
          <div className="inline-flex rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-0.5 text-[11px]">
            {[7, 30].map(days => (
              <button
                key={days}
                type="button"
                aria-pressed={analyticsDays === days}
                onClick={() => setAnalyticsDays(days)}
                className={`px-2.5 py-1 rounded-sm font-medium cursor-pointer tabular-nums ${
                  analyticsDays === days
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-2xs'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {days}d
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <GreenBarChart
            title="Verification Volume"
            subtitle={`Checks per day (${analyticsDays}d)`}
            data={barSeries}
            labels={riskLabels}
          />
          <GreenLineChart
            title="Average Risk Score"
            subtitle={`Overall avg ${stats.avgRiskScore || 0}/100`}
            data={riskSeries}
            labels={riskLabels}
            tone="emerald"
          />
          <GreenLineChart
            title="Flagged & Blocked"
            subtitle="Daily review + blocked count"
            data={threatSeries}
            labels={riskLabels}
            tone="amber"
          />
        </div>
      </div>

      {/* Bottom Grid: 2/3 Projects Table + 1/3 Recent Events */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="lg:col-span-2 bg-white dark:bg-zinc-900/50 rounded-lg border border-zinc-200/80 dark:border-zinc-800 overflow-hidden">
          <div className="px-4 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Protected Websites</h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                {projects.length} {projects.length === 1 ? 'project' : 'projects'} configured
              </p>
            </div>
          </div>

          <div tabIndex={0} role="region" aria-label="Protected websites table" className="table-wrapper">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-zinc-50/80 dark:bg-zinc-900/90 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 border-b border-zinc-200/80 dark:border-zinc-800">
                  <th className="py-2.5 px-4 font-medium">Website</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium">Checks</th>
                  <th className="py-2.5 px-4 font-medium">Blocked</th>
                  <th className="py-2.5 px-4 font-medium w-40">Pass Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                {projects.map(p => {
                  const ps = p.stats || {};
                  const pTotal = ps.total || 0;
                  const pct = pTotal > 0 ? Math.round(((ps.passed || 0) / pTotal) * 100) : 100;
                  const isSelected = p.id === activeProject.id;
                  const isPaused = p.status === 'revoked';
                  return (
                    <tr
                      key={p.id}
                      onClick={() => setActiveId(p.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-zinc-50 dark:bg-zinc-800/50'
                          : 'hover:bg-zinc-50/60 dark:hover:bg-zinc-800/30'
                      }`}
                    >
                      <td className="py-3 px-4 font-medium text-zinc-900 dark:text-zinc-100">
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); setActiveId(p.id); }}
                          aria-current={isSelected ? 'true' : undefined}
                          className="inline-flex items-center gap-2 text-left rounded cursor-pointer"
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              isSelected ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-700'
                            }`}
                            aria-hidden="true"
                          />
                          <span>{p.siteName}</span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-[11px]">
                        <span className={isPaused ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-500 dark:text-zinc-400'}>
                          {isPaused ? 'Paused' : 'Active'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-zinc-600 dark:text-zinc-300 tabular-nums">{pTotal}</td>
                      <td className="py-3 px-4 text-zinc-600 dark:text-zinc-300 tabular-nums">{ps.blocked || 0}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="flex-1 h-1.5 bg-zinc-200/80 dark:bg-zinc-800 rounded-full overflow-hidden">
                            <div
                              style={{ width: `${pct}%` }}
                              className={`h-full rounded-full ${pct >= 70 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                            />
                          </div>
                          <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-300 w-9 text-right tabular-nums">
                            {pct}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right 1/3: Clickable Recent Events */}
        <section className="bg-white dark:bg-zinc-900/50 rounded-lg border border-zinc-200/80 dark:border-zinc-800 overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800">
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Recent Events</h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
              {activeProject.siteName}
            </p>
          </div>

          {projectLoading ? (
            <div className="p-4 space-y-3" aria-busy="true">
              {[1, 2, 3, 4].map(n => (
                <div key={n} className="h-8 rounded bg-zinc-100 dark:bg-zinc-800/70 animate-pulse" />
              ))}
            </div>
          ) : logs.length === 0 ? (
            <p className="text-xs text-zinc-400 dark:text-zinc-500 py-10 px-4 text-center">
              No verification events recorded yet.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {logs.slice(0, 6).map(item => {
                const dotColor =
                  item.status === 'passed'
                    ? 'bg-emerald-500'
                    : item.status === 'review'
                      ? 'bg-amber-500'
                      : 'bg-red-500';
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onSelectLog?.(item)}
                      className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />
                        <div className="min-w-0">
                          <div className="text-xs font-mono font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {item.user_id}
                          </div>
                          <div className="text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
                            {new Date(item.verified_at).toLocaleString()}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-300 tabular-nums shrink-0">
                        {item.risk_score}/100
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
