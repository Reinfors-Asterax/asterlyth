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
  const activityGroups = useMemo(() => {
    const parent = filteredLogs.map((_, index) => index);
    const find = index => {
      if (parent[index] !== index) parent[index] = find(parent[index]);
      return parent[index];
    };
    const join = (left, right) => {
      const a = find(left);
      const b = find(right);
      if (a !== b) parent[b] = a;
    };
    const devices = new Map();
    const matchedAccounts = new Map();
    const userIds = new Map();

    filteredLogs.forEach((row, index) => {
      if (row.server_device_id) {
        if (devices.has(row.server_device_id)) join(index, devices.get(row.server_device_id));
        else devices.set(row.server_device_id, index);
      }
      if (row.user_id && !userIds.has(row.user_id)) userIds.set(row.user_id, index);
      if (row.matched_user_id) {
        if (matchedAccounts.has(row.matched_user_id)) join(index, matchedAccounts.get(row.matched_user_id));
        else matchedAccounts.set(row.matched_user_id, index);
      }
    });

    filteredLogs.forEach((row, index) => {
      const matchedIndex = row.matched_user_id ? userIds.get(row.matched_user_id) : undefined;
      if (matchedIndex !== undefined) join(index, matchedIndex);
    });

    const grouped = new Map();
    filteredLogs.forEach((row, index) => {
      const key = find(index);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(row);
    });

    return [...grouped.values()]
      .map(events => {
        events.sort((a, b) => new Date(b.verified_at) - new Date(a.verified_at));
        return { row: events[0], events, attempts: events.reduce((sum, event) => sum + (Number(event.attempt_count) || 1), 0) };
      })
      .sort((a, b) => new Date(b.row.verified_at) - new Date(a.row.verified_at));
  }, [filteredLogs]);

  return (
    <div className="space-y-5">
      {/* Verification activity groups */}
      <section className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
              {isId ? 'Log Audit Verifikasi' : 'Verification Audit Logs'}
            </h2>
            <span className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] tabular-nums">
              ({activityGroups.length} {isId ? 'grup' : 'groups'} · {filteredLogs.length} {isId ? 'catatan' : 'records'})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={isId ? 'Filter log berdasarkan status' : 'Filter logs by status'}
              value={statusFilter}
              onChange={e => {
                const next = e.target.value;
                setStatusFilter(next);
                onRefreshLogs(activeProject.id, userFilter, { status: next, offset: 0, append: false });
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
                onRefreshLogs(activeProject.id, userFilter, { status: statusFilter, offset: 0, append: false });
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

        <div role="region" aria-label={isId ? 'Aktivitas verifikasi terkait' : 'Related verification activity'} className="max-h-[680px] overflow-y-auto p-3 sm:p-4">
          {activityGroups.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#635b50] dark:text-[#948b7e]">
              {isId ? 'Tidak ada catatan verifikasi yang cocok dengan filter ini.' : 'No verification records match this filter.'}
            </p>
          ) : (
            <ul className="space-y-3">
              {activityGroups.map(group => {
                const { row, events, attempts } = group;
                const statusTone = row.status === 'passed'
                  ? 'border-[#156946]/25 bg-[#156946]/8 text-[#156946] dark:border-[#4cc38a]/25 dark:bg-[#4cc38a]/10 dark:text-[#4cc38a]'
                  : row.status === 'review'
                    ? 'border-[#b45309]/25 bg-[#b45309]/8 text-[#9a4b08] dark:border-[#e0a458]/25 dark:bg-[#e0a458]/10 dark:text-[#e0a458]'
                    : 'border-[#b91c1c]/25 bg-[#b91c1c]/8 text-[#b91c1c] dark:border-[#e5484d]/25 dark:bg-[#e5484d]/10 dark:text-[#e5484d]';
                const statusText = row.status === 'passed' ? (isId ? 'Lolos' : 'Passed') : row.status === 'review' ? (isId ? 'Tinjau' : 'Review') : (isId ? 'Diblokir' : 'Blocked');
                const matchedUserId = row.matched_user_id || events.find(event => event.matched_user_id)?.matched_user_id;
                const accountIds = [...new Set(events.map(event => event.user_id))];
                const statusHistory = [...new Set([...events].reverse().map(event => event.status))]
                  .map(status => status === 'passed' ? (isId ? 'Lolos' : 'Passed') : status === 'review' ? (isId ? 'Tinjau' : 'Review') : (isId ? 'Diblokir' : 'Blocked'));
                return (
                  <li key={row.id} className="overflow-hidden rounded-[10px] border border-[#1c1814]/12 bg-[#faf7f2] dark:border-[#f3ede2]/10 dark:bg-[#211e1a]">
                    <article className="p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${statusTone}`}>{statusText} Â· {row.risk_score}/100</span>
                            <span className="text-xs text-[#635b50] dark:text-[#948b7e]">{events.length} {isId ? 'catatan' : 'records'} Â· {attempts} {isId ? 'pemeriksaan' : 'checks'}</span>
                          </div>
                          <p className="mt-3 text-xs font-medium uppercase tracking-wide text-[#635b50] dark:text-[#948b7e]">{isId ? 'Akun dalam aktivitas ini' : 'Accounts in this activity'}</p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {accountIds.map(accountId => <code key={accountId} className="max-w-full break-all rounded bg-[#f3ede3] px-2 py-1 text-xs text-[#1c1814] dark:bg-[#2a2621] dark:text-[#f3ede2]">{accountId}</code>)}
                          </div>
                          {matchedUserId && <p className="mt-2 break-all text-xs text-[#635b50] dark:text-[#948b7e]">{isId ? 'Cocok dengan' : 'Matched account'}: <code className="font-mono text-[#1c1814] dark:text-[#f3ede2]">{matchedUserId}</code></p>}
                        </div>
                        <button type="button" onClick={() => onSelectLog(row)} className="min-h-9 shrink-0 rounded-[6px] border border-[#1c1814]/20 bg-[#fffdf9] px-3 text-xs font-medium text-[#1c1814] hover:bg-[#f3ede3] dark:border-[#f3ede2]/15 dark:bg-[#1c1916] dark:text-[#f3ede2] dark:hover:bg-[#2a2621] cursor-pointer">{isId ? 'Periksa terbaru' : 'Inspect latest'}</button>
                      </div>
                      <div className="mt-4 grid gap-2 border-t border-[#1c1814]/10 pt-3 text-xs text-[#635b50] dark:border-[#f3ede2]/10 dark:text-[#948b7e] sm:grid-cols-2">
                        <p>{isId ? 'Terakhir terlihat' : 'Last seen'}: <time className="tabular-nums text-[#1c1814] dark:text-[#f3ede2]">{new Date(row.verified_at).toLocaleString()}</time></p>
                        <p>{isId ? 'Alamat IP terbaru' : 'Latest IP'}: <span tabIndex={revealIps ? undefined : 0} data-revealed={revealIps ? 'true' : 'false'} data-touch-reveal="true" className="ip-privacy-reveal rounded font-mono text-[#1c1814] dark:text-[#f3ede2]">{row.ip_address}</span></p>
                        {statusHistory.length > 1 && <p className="sm:col-span-2">{isId ? 'Perubahan status' : 'Status history'}: <span className="font-medium text-[#1c1814] dark:text-[#f3ede2]">{statusHistory.join(' â†’ ')}</span></p>}
                      </div>
                      <details className="mt-3 border-t border-[#1c1814]/10 pt-2 dark:border-[#f3ede2]/10">
                        <summary className="min-h-9 flex cursor-pointer items-center text-xs font-semibold text-[#574f45] dark:text-[#b8afa2]">{isId ? `Riwayat pemeriksaan (${events.length})` : `Check history (${events.length})`}</summary>
                        <ol className="mt-2 space-y-2 border-l border-[#1c1814]/15 pl-3 dark:border-[#f3ede2]/15">
                          {[...events].reverse().map(event => {
                            const eventStatus = event.status === 'passed' ? (isId ? 'Lolos' : 'Passed') : event.status === 'review' ? (isId ? 'Tinjau' : 'Review') : (isId ? 'Diblokir' : 'Blocked');
                            const eventAttempts = Number(event.attempt_count) || 1;
                            return <li key={event.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-md bg-[#fffdf9] p-2.5 text-xs dark:bg-[#1c1916]">
                              <div className="min-w-0 space-y-1 text-[#574f45] dark:text-[#b8afa2]">
                                <time className="block tabular-nums">{new Date(event.verified_at).toLocaleString()}</time>
                                <code className="block break-all text-[#1c1814] dark:text-[#f3ede2]">{event.user_id}</code>
                                <span>{eventStatus} Â· {event.risk_score}/100{eventAttempts > 1 ? ` Â· ${eventAttempts} ${isId ? 'percobaan' : 'checks'}` : ''}</span>
                              </div>
                              <button type="button" onClick={() => onSelectLog(event)} className="min-h-8 shrink-0 rounded border border-[#1c1814]/15 px-2.5 font-medium hover:bg-[#f3ede3] dark:border-[#f3ede2]/15 dark:hover:bg-[#26221e] cursor-pointer">{isId ? 'Periksa' : 'Inspect'}</button>
                            </li>;
                          })}
                        </ol>
                      </details>
                    </article>
                  </li>
                );
              })}
            </ul>
          )}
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
