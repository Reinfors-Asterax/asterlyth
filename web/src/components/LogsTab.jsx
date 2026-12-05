import React, { useDeferredValue, useMemo, useState } from 'react';
import { ChevronDown, Download, Eye, EyeOff, RefreshCw } from 'lucide-react';

export function LogsTab({
  lang = 'en',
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
  logFilters = { minRiskScore: 'all', flag: 'all', from: '', to: '' },
  setLogFilters,
  onRefreshLogs,
  onLoadMoreLogs,
  hasMoreLogs,
  logsLoading,
  onExportCsv,
  onSelectLog
}) {
  const [revealIps, setRevealIps] = useState(false);
  const deferredStatus = useDeferredValue(statusFilter);
  const isId = lang === 'id';
  const filteredLogs = useMemo(
    () => logs.filter(r => deferredStatus === 'all' || r.status === deferredStatus),
    [logs, deferredStatus]
  );
  const refreshLogs = (status = statusFilter, filters = logFilters) => {
    if (filters.from && filters.to && filters.from > filters.to) return;
    onRefreshLogs(activeProject.id, userFilter, { status, filters, offset: 0, append: false });
  };
  const updateLogFilter = (key, value) => {
    const next = { ...logFilters, [key]: value };
    setLogFilters(next);
    refreshLogs(statusFilter, next);
  };

  return (
    <div className="space-y-5">
      {/* Audit Logs Table (Primary) */}
      <section className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
              {isId ? 'Log Audit Verifikasi' : 'Verification Audit Logs'}
            </h2>
            <span className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] tabular-nums">
              ({filteredLogs.length})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={isId ? 'Filter log berdasarkan status' : 'Filter logs by status'}
              value={statusFilter}
              onChange={e => {
                const next = e.target.value;
                setStatusFilter(next);
                refreshLogs(next);
              }}
              className="min-h-9 px-2.5 py-1.5 text-xs bg-[#faf7f2] dark:bg-[#211e1a] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] rounded-[8px]"
            >
              <option value="all">{isId ? 'Semua Status' : 'All Statuses'}</option>
              <option value="passed">{isId ? 'Lolos' : 'Passed'}</option>
              <option value="review">{isId ? 'Tinjau' : 'Review'}</option>
              <option value="blocked">{isId ? 'Diblokir' : 'Blocked'}</option>
            </select>
            <form
              onSubmit={e => {
                e.preventDefault();
                refreshLogs();
              }}
              className="flex gap-1.5"
            >
              <input
                type="search"
                aria-label={isId ? 'Cari berdasarkan User ID, IP, atau jejak perangkat' : 'Search by User ID, IP, or device fingerprint'}
                enterKeyHint="search"
                spellCheck={false}
                value={userFilter}
                onChange={e => setUserFilter(e.target.value)}
                placeholder={isId ? 'User ID, IP, atau hash...' : 'User ID, IP, or fingerprint...'}
                className="min-h-9 px-3 py-1.5 text-xs bg-[#faf7f2] dark:bg-[#211e1a] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] placeholder-[#635b50]/60 dark:placeholder-[#948b7e]/60 rounded-[8px]"
              />
              <button
                type="submit"
                disabled={logsLoading}
                className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#211e1a] rounded-[8px] text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#635b50] dark:text-[#948b7e] ${logsLoading ? 'animate-spin' : ''}`} strokeWidth={1.5} />
                {isId ? 'Muat Ulang' : 'Refresh'}
              </button>
            </form>
            <button
              type="button"
              aria-pressed={revealIps}
              onClick={() => setRevealIps(v => !v)}
              className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#211e1a] rounded-[8px] text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] transition-colors cursor-pointer"
            >
              {revealIps ? <EyeOff className="w-3.5 h-3.5 text-[#635b50] dark:text-[#948b7e]" strokeWidth={1.5} /> : <Eye className="w-3.5 h-3.5 text-[#635b50] dark:text-[#948b7e]" strokeWidth={1.5} />}
              {revealIps ? (isId ? 'Samarkan IP' : 'Blur IPs') : (isId ? 'Tampilkan IP' : 'Reveal IPs')}
            </button>
            <button
              type="button"
              onClick={() => onExportCsv(filteredLogs)}
              className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#211e1a] rounded-[8px] text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#635b50] dark:text-[#948b7e]" strokeWidth={1.5} />
              CSV
            </button>
          </div>
        </div>

        <div className="px-5 py-3 flex flex-wrap items-center gap-2 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10">
          <label className="sr-only" htmlFor="log-risk-filter">{isId ? 'Skor risiko minimum' : 'Minimum risk score'}</label>
          <select id="log-risk-filter" value={logFilters.minRiskScore} onChange={e => updateLogFilter('minRiskScore', e.target.value)} className="min-h-9 px-2.5 py-1.5 text-xs bg-[#faf7f2] dark:bg-[#211e1a] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] rounded-[8px]">
            <option value="all">{isId ? 'Semua Skor' : 'Any Risk Score'}</option>
            <option value="40">{isId ? 'Risiko ≥ 40' : 'Risk ≥ 40'}</option>
            <option value="70">{isId ? 'Risiko Tinggi ≥ 70' : 'High Risk ≥ 70'}</option>
          </select>
          <label className="sr-only" htmlFor="log-flag-filter">{isId ? 'Filter tanda deteksi' : 'Filter detection flag'}</label>
          <select id="log-flag-filter" value={logFilters.flag} onChange={e => updateLogFilter('flag', e.target.value)} className="min-h-9 px-2.5 py-1.5 text-xs bg-[#faf7f2] dark:bg-[#211e1a] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] rounded-[8px]">
            <option value="all">{isId ? 'Semua Tanda' : 'Any Detection'}</option>
            <option value="vpn">VPN / proxy</option>
            <option value="alt">{isId ? 'Akun alternatif' : 'Possible alt account'}</option>
          </select>
          <label className="sr-only" htmlFor="log-from-filter">{isId ? 'Dari tanggal' : 'From date'}</label>
          <input id="log-from-filter" type="date" value={logFilters.from} onChange={e => updateLogFilter('from', e.target.value)} className="min-h-9 px-2.5 py-1.5 text-xs bg-[#faf7f2] dark:bg-[#211e1a] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] rounded-[8px]" />
          <label className="sr-only" htmlFor="log-to-filter">{isId ? 'Sampai tanggal' : 'To date'}</label>
          <input id="log-to-filter" type="date" value={logFilters.to} onChange={e => updateLogFilter('to', e.target.value)} className="min-h-9 px-2.5 py-1.5 text-xs bg-[#faf7f2] dark:bg-[#211e1a] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] rounded-[8px]" />
          <button type="button" onClick={() => { const clear = { minRiskScore: 'all', flag: 'all', from: '', to: '' }; setLogFilters(clear); refreshLogs(statusFilter, clear); }} className="min-h-9 px-2.5 py-1.5 text-xs text-[#635b50] dark:text-[#b8afa2] hover:underline cursor-pointer">{isId ? 'Hapus filter' : 'Clear filters'}</button>
          {logFilters.from && logFilters.to && logFilters.from > logFilters.to && <p role="alert" className="w-full text-xs text-[#b91c1c] dark:text-[#e5484d]">{isId ? 'Tanggal awal harus sebelum atau sama dengan tanggal akhir.' : 'From date must be on or before the To date.'}</p>}
        </div>

        <div tabIndex={0} role="region" aria-label={isId ? 'Tabel log audit verifikasi' : 'Verification audit logs table'} className="table-wrapper max-h-[560px]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#f3ede3]/70 dark:bg-[#211e1a] text-xs font-medium text-[#635b50] dark:text-[#948b7e] border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10">
                <th className="py-2.5 px-5 font-medium">User ID</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium">{isId ? 'Skor' : 'Score'}</th>
                <th className="py-2.5 px-4 font-medium">{isId ? 'Tanda' : 'Flags'}</th>
                <th className="py-2.5 px-4 font-medium">{isId ? 'Alamat IP' : 'IP Address'}</th>
                <th className="py-2.5 px-4 font-medium">{isId ? 'Cocok Dengan' : 'Matched'}</th>
                <th className="py-2.5 px-4 font-medium">{isId ? 'Waktu' : 'Timestamp'}</th>
                <th className="py-2.5 px-5 font-medium text-right">{isId ? 'Detail' : 'Details'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1c1814]/8 dark:divide-[#f3ede2]/8">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-10 text-center text-[#635b50] dark:text-[#948b7e]">
                    {isId ? 'Tidak ada catatan verifikasi yang cocok dengan filter ini.' : 'No verification records match this filter.'}
                  </td>
                </tr>
              ) : filteredLogs.map(row => {
                const dotColor =
                  row.status === 'passed'
                    ? 'bg-[#156946] dark:bg-[#4cc38a]'
                    : row.status === 'review'
                      ? 'bg-[#b45309] dark:bg-[#e0a458]'
                      : 'bg-[#b91c1c] dark:bg-[#e5484d]';
                const statusText =
                  row.status === 'passed'
                    ? (isId ? 'Lolos' : 'Passed')
                    : row.status === 'review'
                      ? (isId ? 'Tinjau' : 'Review')
                      : (isId ? 'Diblokir' : 'Blocked');
                return (
                  <tr key={row.id} className="hover:bg-[#f3ede3]/40 dark:hover:bg-[#26221e]/60 transition-colors">
                    <td className="py-3 px-5 font-mono font-medium text-[#1c1814] dark:text-[#f3ede2] whitespace-nowrap">{row.user_id}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-[#1c1814] dark:text-[#f3ede2] font-medium">
                        <span className={`w-2 h-2 rounded-full ${dotColor}`} aria-hidden="true" />
                        {statusText}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[#574f45] dark:text-[#b8afa2] tabular-nums whitespace-nowrap">{row.risk_score}/100</td>
                    <td className="py-3 px-4 space-x-1 whitespace-nowrap">
                      {row.is_vpn ? <span className="px-1.5 py-0.5 rounded-[4px] bg-[#f3ede3] dark:bg-[#26221e] text-[#574f45] dark:text-[#b8afa2] font-mono text-xs">vpn</span> : null}
                      {row.is_alt ? <span className="px-1.5 py-0.5 rounded-[4px] bg-[#f3ede3] dark:bg-[#26221e] text-[#574f45] dark:text-[#b8afa2] font-mono text-xs">alt</span> : null}
                      {row.is_mobile ? <span className="px-1.5 py-0.5 rounded-[4px] bg-[#f3ede3] dark:bg-[#26221e] text-[#574f45] dark:text-[#b8afa2] font-mono text-xs">mobile</span> : null}
                      {!row.is_vpn && !row.is_alt && !row.is_mobile && <span className="text-[#635b50] dark:text-[#948b7e]">—</span>}
                    </td>
                    <td className="py-3 px-4 font-mono text-[#574f45] dark:text-[#b8afa2] whitespace-nowrap">
                      <span
                        tabIndex={revealIps ? undefined : 0}
                        data-revealed={revealIps ? 'true' : 'false'}
                        data-touch-reveal="true"
                        className="ip-privacy-reveal rounded"
                      >
                        {row.ip_address}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[#635b50] dark:text-[#948b7e] whitespace-nowrap">{row.is_alt && row.matched_user_id ? row.matched_user_id : '—'}</td>
                    <td className="py-3 px-4 text-[#635b50] dark:text-[#948b7e] tabular-nums whitespace-nowrap">{new Date(row.verified_at).toLocaleString()}</td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectLog(row)}
                        className="min-h-8 px-3 py-1 rounded-[6px] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#211e1a] text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] transition-colors cursor-pointer"
                      >
                        {isId ? 'Periksa' : 'Inspect'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {hasMoreLogs && (
          <div className="px-5 py-3.5 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 flex justify-center">
            <button
              type="button"
              disabled={logsLoading}
              onClick={onLoadMoreLogs}
              className="min-h-9 px-4 py-1.5 rounded-[8px] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#26221e] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {logsLoading ? (isId ? 'Memuat...' : 'Loading...') : (isId ? 'Muat Lebih Banyak' : 'Load More Records')}
            </button>
          </div>
        )}
      </section>

      {/* Secondary Tool: Collapsible IP Inspector */}
      <details
        className="asterlyth-disclosure bg-[#fffdf9] dark:bg-[#1c1916] rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-5"
        open={Boolean(ipResult)}
      >
        <summary className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
          <span className="inline-flex items-center gap-2">
            <ChevronDown className="disclosure-chevron w-4 h-4 text-[#635b50] dark:text-[#948b7e]" strokeWidth={1.5} />
            {isId ? 'Cek IP Manual' : 'Manual IP Check'}
          </span>
          <span className="text-xs font-normal text-[#635b50] dark:text-[#948b7e]">
            {isId ? 'Uji alamat IP terhadap aturan VPN, Proxy, Tor & ASN' : 'Test any IP against VPN, Proxy, Tor & ASN rules'}
          </span>
        </summary>

        <div className="mt-4 space-y-3">
          <form onSubmit={onIpCheck} className="flex gap-2 max-w-md">
            <input
              type="text"
              aria-label={isId ? 'Alamat IP yang ingin diperiksa' : 'IP address to inspect'}
              spellCheck={false}
              enterKeyHint="search"
              value={ipInput}
              onChange={e => setIpInput(e.target.value)}
              placeholder="1.1.1.1 or 8.8.8.8"
              className="flex-1 min-h-9 px-3 py-1.5 text-xs font-mono bg-[#faf7f2] dark:bg-[#141210] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] placeholder-[#635b50]/60 dark:placeholder-[#948b7e]/60 rounded-[8px]"
            />
            <button
              type="submit"
              className="min-h-9 px-4 py-1.5 bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] rounded-[8px] text-xs font-medium hover:bg-[#312a22] dark:hover:bg-white transition-colors shrink-0 cursor-pointer"
            >
              {isId ? 'Cek IP' : 'Check IP'}
            </button>
          </form>

          {ipResult && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#1c1814] dark:text-[#f3ede2]">
                  <span className={`w-2 h-2 rounded-full ${ipResult.blocked ? 'bg-[#b91c1c] dark:bg-[#e5484d]' : 'bg-[#156946] dark:bg-[#4cc38a]'}`} />
                  {ipResult.blocked ? (isId ? 'Diblokir' : 'Blocked') : (isId ? 'Diizinkan' : 'Allowed')}
                </span>
                {ipResult.offline?.asn && (
                  <span className="px-2 py-0.5 rounded-[4px] bg-[#f3ede3] dark:bg-[#26221e] text-[#574f45] dark:text-[#b8afa2] font-mono">
                    {ipResult.offline.asn}
                  </span>
                )}
                {ipResult.offline?.provider && (
                  <span className="px-2 py-0.5 rounded-[4px] bg-[#f3ede3] dark:bg-[#26221e] text-[#574f45] dark:text-[#b8afa2]">
                    {ipResult.offline.provider}
                  </span>
                )}
                {['vpn', 'proxy', 'tor', 'anonymous', 'hosting', 'cdn'].filter(f => ipResult.offline?.[f]).map(f => (
                  <span key={f} className="px-1.5 py-0.5 rounded-[4px] border border-[#b45309]/30 dark:border-[#e0a458]/30 bg-[#b45309]/8 dark:bg-[#e0a458]/12 text-[#b45309] dark:text-[#e0a458] font-mono text-xs">
                    {f}
                  </span>
                ))}
              </div>
              <pre className="p-4 rounded-[8px] bg-[#141210] border border-[#f3ede2]/10 text-[#e7dfd3] text-xs font-mono overflow-auto max-h-60">
                {JSON.stringify(ipResult, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </details>
    </div>
  );
}
