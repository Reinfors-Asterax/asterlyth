import React from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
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
  onLaunchTest
}) {
  return (
    <div className="space-y-5">
      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Total Verifications</p>
              <p className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 mt-1">{total}</p>
            </div>
            <div className="w-11 h-11 rounded-lg bg-neutral-900 dark:bg-neutral-800 text-white flex items-center justify-center shadow-md">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <p className="text-xs mt-4 text-neutral-500 dark:text-neutral-400">
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{passRate}%</span> clean pass rate
          </p>
        </div>

        <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Clean Passed</p>
              <p className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 mt-1">{stats.passed || 0}</p>
            </div>
            <div className="w-11 h-11 rounded-lg bg-neutral-900 dark:bg-neutral-800 text-white flex items-center justify-center shadow-md">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <p className="text-xs mt-4 text-neutral-500 dark:text-neutral-400">
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Verified</span> genuine devices
          </p>
        </div>

        <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Flagged Review</p>
              <p className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 mt-1">{stats.review || 0}</p>
            </div>
            <div className="w-11 h-11 rounded-lg bg-neutral-900 dark:bg-neutral-800 text-white flex items-center justify-center shadow-md">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <p className="text-xs mt-4 text-neutral-500 dark:text-neutral-400">
            <span className="text-amber-600 dark:text-amber-400 font-semibold">Avg {stats.avgRiskScore || 0}</span> risk score
          </p>
        </div>

        <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Blocked Threats</p>
              <p className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 mt-1">{stats.blocked || 0}</p>
            </div>
            <div className="w-11 h-11 rounded-lg bg-neutral-900 dark:bg-neutral-800 text-white flex items-center justify-center shadow-md">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </div>
          <p className="text-xs mt-4 text-neutral-500 dark:text-neutral-400">
            <span className="text-red-600 dark:text-red-400 font-semibold">{stats.vpnCount || 0} VPN</span> • {stats.altCount || 0} Alts
          </p>
        </div>
      </div>

      {/* 3 Chart Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <GreenBarChart
          title="Verification Volume"
          subtitle="Recent Verification Distribution"
          footer="Updated just now"
          data={barSeries}
          labels={['M', 'T', 'W', 'T', 'F', 'S', 'S']}
        />
        <GreenLineChart
          title="Risk Score Trend"
          subtitle={`Avg score ${stats.avgRiskScore || 0}/100 across sessions`}
          footer="Real-time device scoring"
          data={riskSeries}
          labels={riskLabels}
        />
        <GreenLineChart
          title="Threat Interceptions"
          subtitle="Blocked & review severity index"
          footer="Anti-Alt + VPN Engine"
          data={threatSeries}
          labels={riskLabels}
        />
      </div>

      {/* Bottom Grid: 2/3 Projects Table + 1/3 Events Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">Protected Websites</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                <span className="font-semibold text-neutral-700 dark:text-neutral-200">{projects.length} active</span> this month
              </p>
            </div>
            <button
              onClick={onLaunchTest}
              className="px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-emerald-500 cursor-pointer"
            >
              Test Verify UI
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-neutral-800 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                  <th className="py-2.5 pr-4">Website</th>
                  <th className="py-2.5 pr-4">Checks</th>
                  <th className="py-2.5 pr-4">Blocked</th>
                  <th className="py-2.5 w-44">Pass Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80 text-xs">
                {projects.map(p => {
                  const ps = p.stats || {};
                  const pTotal = ps.total || 0;
                  const pct = pTotal > 0 ? Math.round(((ps.passed || 0) / pTotal) * 100) : 100;
                  const isSelected = p.id === activeProject.id;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => setActiveId(p.id)}
                      className={`cursor-pointer transition ${isSelected ? 'bg-neutral-50 dark:bg-neutral-800/60' : 'hover:bg-neutral-50/60 dark:hover:bg-neutral-800/40'}`}
                    >
                      <td className="py-3.5 pr-4 font-semibold text-neutral-800 dark:text-neutral-100">
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); setActiveId(p.id); }}
                          aria-current={isSelected ? 'true' : undefined}
                          className="flex items-center gap-2.5 text-left rounded-md cursor-pointer"
                        >
                          <span className="w-7 h-7 rounded-md bg-neutral-900 dark:bg-neutral-800 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                            {p.siteName.slice(0, 2).toUpperCase()}
                          </span>
                          <span>{p.siteName}</span>
                        </button>
                      </td>
                      <td className="py-3.5 pr-4 text-neutral-600 dark:text-neutral-300 tabular-nums">{pTotal}</td>
                      <td className="py-3.5 pr-4 text-neutral-600 dark:text-neutral-300 tabular-nums">{ps.blocked || 0}</td>
                      <td className="py-3.5">
                        <div className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 mb-1 tabular-nums">{pct}%</div>
                        <div className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full rounded-full ${pct >= 70 ? 'bg-emerald-500' : 'bg-sky-500'}`}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 1/3: Security Events Timeline */}
        <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5">
          <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">Verification Events</h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 mb-5">
            Latest activity for <span className="font-semibold text-neutral-700 dark:text-neutral-200">{activeProject.siteName}</span>
          </p>

          {logs.length === 0 ? (
            <p className="text-xs text-neutral-400 dark:text-neutral-500 py-6 text-center">No verification events recorded yet.</p>
          ) : (
            <div className="relative pl-5 space-y-4 before:content-[''] before:absolute before:left-[7px] before:top-1.5 before:bottom-1.5 before:w-px before:bg-neutral-200 dark:before:bg-neutral-800">
              {logs.slice(0, 6).map(item => {
                const color =
                  item.status === 'passed'
                    ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60'
                    : item.status === 'review'
                      ? 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60'
                      : 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/60';
                return (
                  <div key={item.id} className="relative">
                    <span className={`absolute -left-5 top-0.5 w-4 h-4 rounded-full flex items-center justify-center ${color}`}>
                      <CheckCircle2 className="w-3 h-3" />
                    </span>
                    <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-100">
                      {item.user_id} — {item.status.toUpperCase()} ({item.risk_score}/100)
                    </p>
                    <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5">
                      {new Date(item.verified_at).toLocaleString()}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
