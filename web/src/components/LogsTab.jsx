import React, { useDeferredValue, useMemo, useState } from 'react';
import { ChevronDown, Download, Eye, EyeOff, RefreshCw } from 'lucide-react';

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
  onLoadMoreLogs,
  hasMoreLogs,
  logsLoading,
  onExportCsv,
  onSelectLog
}) {
  const [revealIps, setRevealIps] = useState(false);
  const deferredStatus = useDeferredValue(statusFilter);
  const filteredLogs = useMemo(
    () => logs.filter(r => deferredStatus === 'all' || r.status === deferredStatus),
    [logs, deferredStatus]
  );

  return (
    <div className="space-y-5">
      {/* Audit Logs Table (Primary) */}
      <section className="bg-white dark:bg-zinc-900/50 rounded-lg border border-zinc-200/80 dark:border-zinc-800 overflow-hidden">
        <div className="px-4 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Verification Audit Logs</h2>
            <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
              ({filteredLogs.length})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter logs by status"
              value={statusFilter}
              onChange={e => {
                const next = e.target.value;
                setStatusFilter(next);
                onRefreshLogs(activeProject.id, userFilter, { status: next, offset: 0, append: false });
              }}
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 rounded-md"
            >
              <option value="all">All Statuses</option>
              <option value="passed">Passed</option>
              <option value="review">Review</option>
              <option value="blocked">Blocked</option>
            </select>
            <form
              onSubmit={e => {
                e.preventDefault();
                onRefreshLogs(activeProject.id, userFilter, { status: statusFilter, offset: 0, append: false });
              }}
              className="flex gap-1.5"
            >
              <input
                type="search"
                aria-label="Search by User ID, IP, or device fingerprint"
                enterKeyHint="search"
                spellCheck={false}
                value={userFilter}
                onChange={e => setUserFilter(e.target.value)}
                placeholder="User ID, IP, or fingerprint..."
                className="px-2.5 py-1.5 text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 rounded-md"
              />
              <button
                type="submit"
                disabled={logsLoading}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-zinc-200 dark:border-zinc-700 rounded-md text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-zinc-400 ${logsLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </form>
            <button
              type="button"
              aria-pressed={revealIps}
              onClick={() => setRevealIps(v => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-zinc-200 dark:border-zinc-700 rounded-md text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {revealIps ? <EyeOff className="w-3.5 h-3.5 text-zinc-400" /> : <Eye className="w-3.5 h-3.5 text-zinc-400" />}
              {revealIps ? 'Blur IPs' : 'Reveal IPs'}
            </button>
            <button
              type="button"
              onClick={() => onExportCsv(filteredLogs)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-zinc-200 dark:border-zinc-700 rounded-md text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-zinc-400" />
              CSV
            </button>
          </div>
        </div>

        <div tabIndex={0} role="region" aria-label="Verification audit logs table" className="table-wrapper max-h-[560px]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-zinc-50 dark:bg-zinc-900 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 border-b border-zinc-200/80 dark:border-zinc-800">
                <th className="py-2.5 px-4 font-medium">User ID</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium">Score</th>
                <th className="py-2.5 px-4 font-medium">Flags</th>
                <th className="py-2.5 px-4 font-medium">IP Address</th>
                <th className="py-2.5 px-4 font-medium">Matched</th>
                <th className="py-2.5 px-4 font-medium">Timestamp</th>
                <th className="py-2.5 px-4 font-medium text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-10 text-center text-zinc-400 dark:text-zinc-500">
                    No verification records match this filter.
                  </td>
                </tr>
              ) : filteredLogs.map(row => {
                const dotColor =
                  row.status === 'passed'
                    ? 'bg-emerald-500'
                    : row.status === 'review'
                      ? 'bg-amber-500'
                      : 'bg-red-500';
                return (
                  <tr key={row.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/35">
                    <td className="py-2.5 px-4 font-mono font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap">{row.user_id}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 capitalize text-zinc-700 dark:text-zinc-200 font-medium">
                        <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} aria-hidden="true" />
                        {row.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-zinc-700 dark:text-zinc-200 tabular-nums whitespace-nowrap">{row.risk_score}/100</td>
                    <td className="py-2.5 px-4 space-x-1 whitespace-nowrap">
                      {row.is_vpn ? <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-mono text-[10px]">VPN</span> : null}
                      {row.is_alt ? <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-mono text-[10px]">ALT</span> : null}
                      {row.is_mobile ? <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-mono text-[10px]">MOBILE</span> : null}
                      {!row.is_vpn && !row.is_alt && !row.is_mobile && <span className="text-zinc-400 dark:text-zinc-600">—</span>}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
                      <span
                        tabIndex={revealIps ? undefined : 0}
                        data-revealed={revealIps ? 'true' : 'false'}
                        data-touch-reveal="true"
                        className="ip-privacy-reveal rounded"
                      >
                        {row.ip_address}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-zinc-500 dark:text-zinc-400 whitespace-nowrap">{row.matched_user_id || '—'}</td>
                    <td className="py-2.5 px-4 text-zinc-500 dark:text-zinc-400 tabular-nums whitespace-nowrap">{new Date(row.verified_at).toLocaleString()}</td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectLog(row)}
                        className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {hasMoreLogs && (
          <div className="px-4 py-3 border-t border-zinc-200/80 dark:border-zinc-800 flex justify-center">
            <button
              type="button"
              disabled={logsLoading}
              onClick={onLoadMoreLogs}
              className="px-4 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
            >
              {logsLoading ? 'Loading...' : 'Load More Records'}
            </button>
          </div>
        )}
      </section>

      {/* Secondary Tool: Collapsible IP Inspector */}
      <details
        className="astgat-disclosure bg-white dark:bg-zinc-900/50 rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-4"
        open={Boolean(ipResult)}
      >
        <summary className="flex items-center justify-between gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          <span className="inline-flex items-center gap-2">
            <ChevronDown className="disclosure-chevron w-3.5 h-3.5 text-zinc-400" />
            Manual IP Check
          </span>
          <span className="text-[11px] font-normal text-zinc-500 dark:text-zinc-400">
            Test any IP against VPN, Proxy, Tor &amp; ASN rules
          </span>
        </summary>

        <div className="mt-4 space-y-3">
          <form onSubmit={onIpCheck} className="flex gap-2 max-w-md">
            <input
              type="text"
              aria-label="IP address to inspect"
              spellCheck={false}
              enterKeyHint="search"
              value={ipInput}
              onChange={e => setIpInput(e.target.value)}
              placeholder="1.1.1.1 or 8.8.8.8"
              className="flex-1 px-3 py-1.5 text-xs font-mono bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 rounded-md"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-md text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-white shrink-0 cursor-pointer"
            >
              Check IP
            </button>
          </form>

          {ipResult && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-medium text-zinc-900 dark:text-zinc-100">
                  <span className={`w-1.5 h-1.5 rounded-full ${ipResult.blocked ? 'bg-red-500' : 'bg-emerald-500'}`} />
                  {ipResult.blocked ? 'Blocked' : 'Allowed'}
                </span>
                {ipResult.offline?.asn && (
                  <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-mono">
                    {ipResult.offline.asn}
                  </span>
                )}
                {ipResult.offline?.provider && (
                  <span className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                    {ipResult.offline.provider}
                  </span>
                )}
                {['vpn', 'proxy', 'tor', 'anonymous', 'hosting', 'cdn'].filter(f => ipResult.offline?.[f]).map(f => (
                  <span key={f} className="px-1.5 py-0.5 rounded border border-amber-300/70 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-mono uppercase text-[10px]">
                    {f}
                  </span>
                ))}
              </div>
              <pre className="p-3.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-[11px] font-mono overflow-auto max-h-60">
                {JSON.stringify(ipResult, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </details>
    </div>
  );
}
