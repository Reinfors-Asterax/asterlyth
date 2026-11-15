import React from 'react';
import { Eye, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';

export function LogsTab({
  activeProject,
  ipInput,
  setIpInput,
  ipResult,
  onIpCheck,
  whitelist,
  wlForm,
  setWlForm,
  onAddWhitelist,
  onRemoveWhitelist,
  logs,
  userFilter,
  setUserFilter,
  statusFilter,
  setStatusFilter,
  onRefreshLogs,
  onExportCsv,
  onSelectLog
}) {
  const filteredLogs = logs.filter(r => statusFilter === 'all' || r.status === statusFilter);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5">
          <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">IP Reputation Inspector</h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 mb-3">Inspect any IP against the offline MMDB VPN/Proxy/Tor/ASN database.</p>
          <form onSubmit={onIpCheck} className="flex gap-2">
            <input
              type="text"
              value={ipInput}
              onChange={e => setIpInput(e.target.value)}
              placeholder="e.g. 1.1.1.1 or 8.8.8.8"
              className="flex-1 px-3 py-2 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-neutral-900 dark:bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-emerald-500 cursor-pointer"
            >
              Inspect
            </button>
          </form>
          {ipResult && (
            <div className="mt-3 space-y-2.5">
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
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">Whitelist Manager</h2>
            <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-[11px] font-semibold text-neutral-600 dark:text-neutral-300">
              {whitelist.length} {whitelist.length === 1 ? 'rule' : 'rules'}
            </span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 mb-3">
            Bypass VPN, alt-account, and risk checks for trusted IPs, devices, or users.
          </p>
          <form
            onSubmit={e => {
              e.preventDefault();
              onAddWhitelist(wlForm);
              setWlForm({ ...wlForm, value: '', note: '' });
            }}
            className="space-y-2 mb-3"
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="inline-flex rounded-lg bg-neutral-100 dark:bg-neutral-800 p-0.5 shrink-0">
                {[
                  { id: 'ip', label: 'IP' },
                  { id: 'device', label: 'Device' },
                  { id: 'user', label: 'User' }
                ].map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setWlForm({ ...wlForm, type: t.id })}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer ${
                      wlForm.type === t.id
                        ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-xs'
                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                required
                value={wlForm.value}
                onChange={e => setWlForm({ ...wlForm, value: e.target.value })}
                placeholder={
                  wlForm.type === 'ip'
                    ? 'e.g. 203.0.113.10'
                    : wlForm.type === 'device'
                      ? 'e.g. hw_a1b2c3d4...'
                      : 'e.g. user_123'
                }
                className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg focus:outline-none focus:border-neutral-900 dark:focus:border-emerald-500"
              />
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={wlForm.note}
                onChange={e => setWlForm({ ...wlForm, note: e.target.value })}
                placeholder="Reason or note (optional, e.g. Office VPN, QA Team)"
                className="flex-1 min-w-0 px-3 py-2 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg focus:outline-none focus:border-neutral-900 dark:focus:border-emerald-500"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-neutral-900 dark:bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-emerald-500 shrink-0 cursor-pointer"
              >
                Add Rule
              </button>
            </div>
          </form>

          {whitelist.length === 0 ? (
            <div className="rounded-lg border border-dashed border-neutral-200 dark:border-neutral-800 p-4 text-center">
              <ShieldCheck className="w-5 h-5 text-neutral-400 dark:text-neutral-500 mx-auto mb-1" />
              <p className="text-xs font-medium text-neutral-600 dark:text-neutral-300">No whitelist rules configured</p>
              <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5">
                Add a trusted IP, hardware ID, or user above, or whitelist directly from Audit Log details.
              </p>
            </div>
          ) : (
            <div className="max-h-48 overflow-y-auto space-y-1.5 text-xs">
              {whitelist.map(entry => (
                <div key={entry.id} className="px-3 py-2 rounded-lg bg-neutral-50/80 dark:bg-neutral-800/50 border border-neutral-200/70 dark:border-neutral-800 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold uppercase text-[10px] shrink-0">
                      {entry.type}
                    </span>
                    <span className="font-mono text-neutral-800 dark:text-neutral-200 truncate">{entry.value}</span>
                    {entry.note && <span className="text-neutral-400 dark:text-neutral-500 truncate">• {entry.note}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveWhitelist(entry.id)}
                    className="text-neutral-400 hover:text-red-500 dark:hover:text-red-400 p-1 shrink-0 cursor-pointer"
                    title="Remove rule"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">Verification Audit Logs</h2>
          <div className="flex flex-wrap gap-2">
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 rounded-lg"
            >
              <option value="all">All Statuses</option>
              <option value="passed">Passed</option>
              <option value="review">Review</option>
              <option value="blocked">Blocked</option>
            </select>
            <input
              type="text"
              value={userFilter}
              onChange={e => setUserFilter(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') onRefreshLogs(activeProject.id, userFilter); }}
              placeholder="Filter by User ID..."
              className="px-3 py-1.5 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
            />
            <button
              onClick={() => onRefreshLogs(activeProject.id, userFilter)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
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
                  <td className="py-3 pr-4 font-semibold text-neutral-800 dark:text-neutral-200">{row.risk_score}/100</td>
                  <td className="py-3 pr-4 space-x-1">
                    {row.is_vpn ? <span className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[10px] font-semibold">VPN</span> : null}
                    {row.is_alt ? <span className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[10px] font-semibold">ALT</span> : null}
                    {row.is_mobile ? <span className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[10px] font-semibold">MOBILE</span> : null}
                    {!row.is_vpn && !row.is_alt && !row.is_mobile && <span className="text-neutral-400 dark:text-neutral-500">—</span>}
                  </td>
                  <td className="py-3 pr-4 font-mono text-neutral-600 dark:text-neutral-300">{row.ip_address}</td>
                  <td className="py-3 pr-4 font-mono text-neutral-600 dark:text-neutral-300">{row.matched_user_id || '—'}</td>
                  <td className="py-3 pr-4 text-neutral-400 dark:text-neutral-500">{new Date(row.verified_at).toLocaleString()}</td>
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
