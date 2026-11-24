import React, { useState } from 'react';
import { Eye, EyeOff, RefreshCw } from 'lucide-react';

export function LogsTab({
  activeProject,
  ipInput,
  setIpInput,
  ipResult,
  onIpCheck,
  logs,
  userFilter,
  setUserFilter,
  statusFilter,
  setStatusFilter,
  onRefreshLogs,
  onExportCsv,
  onSelectLog
}) {
  const [revealIps, setRevealIps] = useState(false);
  const filteredLogs = logs.filter(r => statusFilter === 'all' || r.status === statusFilter);

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">IP Reputation Inspector</h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Inspect any IP against VPN/Proxy/Tor/ASN
            </p>
          </div>
          <form onSubmit={onIpCheck} className="flex gap-2 w-full md:w-96">
            <input
              type="text"
              aria-label="IP address to inspect"
              spellCheck={false}
              enterKeyHint="search"
              value={ipInput}
              onChange={e => setIpInput(e.target.value)}
              placeholder="e.g. 1.1.1.1 or 8.8.8.8"
              className="flex-1 px-3 py-2 text-xs font-mono bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg focus:border-neutral-900 dark:focus:border-emerald-500"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-neutral-900 dark:bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-emerald-500 shrink-0 cursor-pointer"
            >
              Inspect
            </button>
          </form>
        </div>

        {ipResult && (
          <div className="mt-4 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className={`px-2 py-0.5 rounded font-bold uppercase ${
                ipResult.blocked
                  ? 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                  : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
              }`}>
                {ipResult.blocked ? 'Blocked' : 'Allowed'}
              </span>
              {ipResult.offline?.asn && (
                <span className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-mono">
                  {ipResult.offline.asn}
                </span>
              )}
              {ipResult.offline?.provider && (
                <span className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                  {ipResult.offline.provider}
                </span>
              )}
              {['vpn', 'proxy', 'tor', 'anonymous', 'hosting', 'cdn'].filter(f => ipResult.offline?.[f]).map(f => (
                <span key={f} className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-semibold uppercase text-[10px]">
                  {f}
                </span>
              ))}
            </div>
            <pre className="p-3.5 rounded-lg bg-neutral-900 dark:bg-neutral-950 border border-transparent dark:border-neutral-800 text-neutral-100 text-[11px] overflow-auto max-h-64">
              {JSON.stringify(ipResult, null, 2)}
            </pre>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">Verification Audit Logs</h2>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter logs by status"
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 rounded-lg"
            >
              <option value="all">All Statuses</option>
              <option value="passed">Passed</option>
              <option value="review">Review</option>
              <option value="blocked">Blocked</option>
            </select>
            <form
              onSubmit={e => {
                e.preventDefault();
                onRefreshLogs(activeProject.id, userFilter);
              }}
              className="flex gap-2"
            >
              <input
                type="search"
                aria-label="Filter logs by User ID"
                enterKeyHint="search"
                spellCheck={false}
                value={userFilter}
                onChange={e => setUserFilter(e.target.value)}
                placeholder="Filter by User ID..."
                className="px-3 py-1.5 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
            </form>
            <button
              type="button"
              aria-pressed={revealIps}
              onClick={() => setRevealIps(v => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              {revealIps ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {revealIps ? 'Blur IPs' : 'Reveal IPs'}
            </button>
            <button
              type="button"
              onClick={() => onExportCsv(filteredLogs)}
              className="px-3 py-1.5 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              Export CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                <th className="py-2.5 pr-4">User ID</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4">Score</th>
                <th className="py-2.5 pr-4">Flags</th>
                <th className="py-2.5 pr-4">IP Address</th>
                <th className="py-2.5 pr-4">Matched</th>
                <th className="py-2.5 pr-4">Timestamp</th>
                <th className="py-2.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-8 text-center text-neutral-400 dark:text-neutral-500">No verification records match this filter.</td>
                </tr>
              ) : filteredLogs.map(row => (
                <tr key={row.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40">
                  <td className="py-3 pr-4 font-mono font-medium text-neutral-800 dark:text-neutral-100">{row.user_id}</td>
                  <td className="py-3 pr-4">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      row.status === 'passed'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                        : row.status === 'review'
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          : 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300'
                    }`}>
                      {row.status}
                    </span>
                  </td>
                  <td className="py-3 pr-4 font-semibold text-neutral-800 dark:text-neutral-200 tabular-nums">{row.risk_score}/100</td>
                  <td className="py-3 pr-4 space-x-1">
                    {row.is_vpn ? <span className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[10px] font-semibold">VPN</span> : null}
                    {row.is_alt ? <span className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[10px] font-semibold">ALT</span> : null}
                    {row.is_mobile ? <span className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[10px] font-semibold">MOBILE</span> : null}
                    {!row.is_vpn && !row.is_alt && !row.is_mobile && <span className="text-neutral-400 dark:text-neutral-500">—</span>}
                  </td>
                  <td className="py-3 pr-4 font-mono text-neutral-600 dark:text-neutral-300">
                    <span
                      tabIndex={revealIps ? undefined : 0}
                      data-revealed={revealIps ? 'true' : 'false'}
                      data-touch-reveal="true"
                      className="ip-privacy-reveal rounded"
                    >
                      {row.ip_address}
                    </span>
                  </td>
                  <td className="py-3 pr-4 font-mono text-neutral-600 dark:text-neutral-300">{row.matched_user_id || '—'}</td>
                  <td className="py-3 pr-4 text-neutral-400 dark:text-neutral-500 tabular-nums">{new Date(row.verified_at).toLocaleString()}</td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onSelectLog(row)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
