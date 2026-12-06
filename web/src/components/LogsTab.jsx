import React, { useDeferredValue, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, ChevronDown, Copy, Download, Eye, EyeOff, RefreshCw, Search, X } from 'lucide-react';
import { CustomSelect } from './ui/CustomSelect';
import { CustomDatePicker } from './ui/CustomDatePicker';

function truncateHash(value) {
  const s = String(value || '');
  if (s.length <= 18) return s;
  return `${s.slice(0, 8)}…${s.slice(-6)}`;
}

function formatRelativeTime(iso, isId) {
  const ts = Date.parse(iso || '');
  if (!Number.isFinite(ts)) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return isId ? 'Baru saja' : 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return isId ? `${mins}m lalu` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return isId ? `${hrs}j lalu` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return isId ? `${days}h lalu` : `${days}d ago`;
  return new Date(ts).toLocaleDateString(isId ? 'id-ID' : 'en-US');
}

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
  exportingLogs,
  onExportCsv,
  onSelectLog,
  onNavigateTab
}) {
  const [revealIps, setRevealIps] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');
  const [expandedGroups, setExpandedGroups] = useState(() => new Set());
  const [sortState, setSortState] = useState({ key: 'verified_at', direction: 'descending' });
  const [sortAnnouncement, setSortAnnouncement] = useState('');
  const copyValue = async (key, value) => {
    try {
      await navigator.clipboard.writeText(String(value || ''));
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(prev => (prev === key ? '' : prev)), 1500);
    } catch {
      // Ignore clipboard errors
    }
  };
  const deferredStatus = useDeferredValue(statusFilter);
  const isId = lang === 'id';
  const filteredLogs = useMemo(
    () => logs.filter(r => deferredStatus === 'all' || r.status === deferredStatus),
    [logs, deferredStatus]
  );
  const altCountByUserId = useMemo(() => {
    const counts = new Map();
    for (const r of logs) {
      if (r.is_alt && r.matched_user_id) {
        counts.set(r.matched_user_id, (counts.get(r.matched_user_id) || 0) + 1);
      }
    }
    return counts;
  }, [logs]);
  const sortedLogs = useMemo(() => [...filteredLogs].sort((a, b) => {
    const left = sortState.key === 'risk_score' ? Number(a.risk_score || 0) : Date.parse(a.verified_at || '') || 0;
    const right = sortState.key === 'risk_score' ? Number(b.risk_score || 0) : Date.parse(b.verified_at || '') || 0;
    const result = sortState.direction === 'ascending' ? left - right : right - left;
    return result || Number(b.id || 0) - Number(a.id || 0);
  }), [filteredLogs, sortState]);
  const groupedLogs = useMemo(() => {
    const WINDOW_MS = 10 * 60 * 1000;
    const groups = [];
    for (const row of sortedLogs) {
      const ts = Date.parse(row.verified_at || '') || 0;
      const prev = groups[groups.length - 1];
      const sameKey = prev &&
        prev.lead.user_id === row.user_id &&
        prev.lead.status === row.status &&
        (prev.lead.matched_user_id || '') === (row.matched_user_id || '') &&
        prev.lead.ip_address === row.ip_address &&
        Boolean(prev.lead.is_vpn) === Boolean(row.is_vpn) &&
        Boolean(prev.lead.is_alt) === Boolean(row.is_alt) &&
        Boolean(prev.lead.is_mobile) === Boolean(row.is_mobile);
      if (sameKey && Math.abs(prev.lastTs - ts) <= WINDOW_MS) {
        prev.items.push(row);
        prev.lastTs = ts;
      } else {
        groups.push({ lead: row, items: [row], lastTs: ts });
      }
    }
    return groups;
  }, [sortedLogs]);
  const toggleGroup = id => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const advancedFilterCount = Number(logFilters.minRiskScore !== 'all') + Number(Boolean(logFilters.from)) + Number(Boolean(logFilters.to));
  const hasActiveFilters = Boolean(userFilter.trim()) || statusFilter !== 'all' || logFilters.flag !== 'all' || advancedFilterCount > 0;
  const refreshLogs = (status = statusFilter, filters = logFilters, search = userFilter) => {
    if (filters.from && filters.to && filters.from > filters.to) return;
    onRefreshLogs(activeProject.id, search, { status, filters, offset: 0, append: false });
  };
  const updateLogFilter = (key, value) => {
    const next = { ...logFilters, [key]: value };
    setLogFilters(next);
    refreshLogs(statusFilter, next);
  };
  const clearFilters = () => {
    const clear = { minRiskScore: 'all', flag: 'all', from: '', to: '' };
    setUserFilter('');
    setStatusFilter('all');
    setLogFilters(clear);
    refreshLogs('all', clear, '');
  };
  const toggleSort = (key, label) => {
    const direction = sortState.key === key && sortState.direction === 'ascending' ? 'descending' : 'ascending';
    setSortState({ key, direction });
    setSortAnnouncement(`${isId ? 'Diurutkan berdasarkan' : 'Sorted by'} ${label}, ${direction === 'ascending' ? (isId ? 'menaik' : 'ascending') : (isId ? 'menurun' : 'descending')}`);
  };
  const sortHeader = (key, label) => (
    <button type="button" aria-description="Sortable" onClick={() => toggleSort(key, label)} className="w-full min-h-10 inline-flex items-center gap-1.5 text-left px-4 whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#156946]">
      <span>{label}</span>
      {sortState.key === key ? (sortState.direction === 'ascending' ? <ArrowUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : <ArrowDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />) : <ArrowDown className="w-3.5 h-3.5 shrink-0 opacity-30" aria-hidden="true" />}
    </button>
  );

  return (
    <div className="space-y-5">
      {/* Audit Logs Table (Primary) */}
      <section className="bg-[#ffffff] dark:bg-[#141312] rounded-xl border border-[#1c1814]/10 dark:border-[#f3ede2]/10 overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
              {isId ? 'Log Audit Verifikasi' : 'Verification Audit Logs'}
            </h2>
            <p className="mt-1 text-xs text-[#635b50] dark:text-[#948b7e] tabular-nums">
              {hasMoreLogs
                ? (isId ? `Menampilkan ${filteredLogs.length} log yang dimuat` : `Showing ${filteredLogs.length} loaded logs`)
                : (isId ? `${filteredLogs.length} log cocok` : `${filteredLogs.length} matching logs`)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={revealIps} onClick={() => setRevealIps(v => !v)} className="inline-flex items-center gap-1.5 min-h-10 px-3 border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#211e1a] rounded-lg text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] transition-colors cursor-pointer">
              {revealIps ? <EyeOff className="w-3.5 h-3.5" aria-hidden="true" /> : <Eye className="w-3.5 h-3.5" aria-hidden="true" />}
              {revealIps ? (isId ? 'Samarkan IP' : 'Blur IPs') : (isId ? 'Tampilkan IP' : 'Reveal IPs')}
            </button>
            <button type="button" disabled={exportingLogs || logsLoading} onClick={() => onExportCsv()} className="inline-flex items-center gap-1.5 min-h-10 px-3 border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#1c1814] dark:bg-[#f3ede2] rounded-lg text-xs font-medium text-[#faf7f2] dark:text-[#141210] disabled:opacity-50 transition-colors cursor-pointer">
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {exportingLogs ? (isId ? 'Mengekspor…' : 'Exporting…') : (isId ? 'Ekspor CSV' : 'Export CSV')}
            </button>
          </div>
        </div>

        <div className="px-5 py-4 space-y-3 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10">
          <form onSubmit={e => { e.preventDefault(); refreshLogs(); }} className="flex gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 px-3 rounded-lg border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#211e1a]">
              <Search className="w-4 h-4 shrink-0 text-[#635b50] dark:text-[#948b7e]" aria-hidden="true" />
              <input type="search" aria-label={isId ? 'Cari User ID, IP, atau fingerprint perangkat' : 'Search user ID, IP, or device fingerprint'} enterKeyHint="search" spellCheck={false} value={userFilter} onChange={e => setUserFilter(e.target.value)} placeholder={isId ? 'Cari User ID, IP, atau fingerprint…' : 'Search user ID, IP, or device fingerprint…'} className="min-w-0 flex-1 min-h-10 bg-transparent text-sm text-[#1c1814] dark:text-[#f3ede2] placeholder-[#635b50]/70 dark:placeholder-[#948b7e]/70 outline-none" />
            </div>
            <button type="submit" disabled={logsLoading} className="inline-flex min-h-10 items-center gap-2 px-4 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] text-xs font-medium text-[#faf7f2] dark:text-[#141210] disabled:opacity-50 cursor-pointer">
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              {isId ? 'Cari' : 'Search'}
            </button>
            <button type="button" aria-label={isId ? 'Muat ulang log' : 'Refresh logs'} disabled={logsLoading} onClick={() => refreshLogs()} className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] disabled:opacity-50 cursor-pointer">
              <RefreshCw className={`w-4 h-4 ${logsLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>
          </form>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 items-end">
            <div>
              <label className="block mb-1 text-[11px] font-medium text-[#635b50] dark:text-[#948b7e]" htmlFor="log-status-filter">{isId ? 'Status' : 'Status'}</label>
              <CustomSelect
                id="log-status-filter"
                value={statusFilter}
                onChange={(val) => { setStatusFilter(val); refreshLogs(val); }}
                className="w-full"
                options={[
                  { value: 'all', label: isId ? 'Semua status' : 'All statuses' },
                  { value: 'passed', label: isId ? 'Lolos' : 'Passed' },
                  { value: 'review', label: isId ? 'Perlu ditinjau' : 'Review' },
                  { value: 'blocked', label: isId ? 'Diblokir' : 'Blocked' },
                ]}
              />
            </div>
            <div>
              <label className="block mb-1 text-[11px] font-medium text-[#635b50] dark:text-[#948b7e]" htmlFor="log-flag-filter">{isId ? 'Deteksi' : 'Detection'}</label>
              <CustomSelect
                id="log-flag-filter"
                value={logFilters.flag}
                onChange={(val) => updateLogFilter('flag', val)}
                className="w-full"
                options={[
                  { value: 'all', label: isId ? 'Semua deteksi' : 'All detections' },
                  { value: 'vpn', label: 'VPN / proxy' },
                  { value: 'alt', label: isId ? 'Kemungkinan akun alternatif' : 'Possible alt account' },
                ]}
              />
            </div>
            <div>
              <label htmlFor="log-risk-filter" className="block mb-1 text-[11px] font-medium text-[#635b50] dark:text-[#948b7e]">{isId ? 'Skor risiko min.' : 'Min. risk score'}</label>
              <CustomSelect
                id="log-risk-filter"
                value={logFilters.minRiskScore}
                onChange={(val) => updateLogFilter('minRiskScore', val)}
                className="w-full"
                options={[
                  { value: 'all', label: isId ? 'Semua skor' : 'Any risk score' },
                  { value: '40', label: isId ? 'Risiko ≥ 40' : 'Risk ≥ 40' },
                  { value: '70', label: isId ? 'Risiko tinggi ≥ 70' : 'High risk ≥ 70' },
                ]}
              />
            </div>
            <div>
              <label htmlFor="log-from-filter" className="block mb-1 text-[11px] font-medium text-[#635b50] dark:text-[#948b7e]">{isId ? 'Dari tanggal (UTC)' : 'From date (UTC)'}</label>
              <CustomDatePicker
                id="log-from-filter"
                value={logFilters.from}
                onChange={(val) => updateLogFilter('from', val)}
                className="w-full"
              />
            </div>
            <div>
              <label htmlFor="log-to-filter" className="block mb-1 text-[11px] font-medium text-[#635b50] dark:text-[#948b7e]">{isId ? 'Sampai tanggal (UTC)' : 'To date (UTC)'}</label>
              <CustomDatePicker
                id="log-to-filter"
                value={logFilters.to}
                onChange={(val) => updateLogFilter('to', val)}
                className="w-full"
              />
            </div>
          </div>
          {logFilters.from && logFilters.to && logFilters.from > logFilters.to && (
            <p role="alert" className="text-xs text-[#b91c1c] dark:text-[#e5484d]">{isId ? 'Tanggal awal harus sebelum atau sama dengan tanggal akhir.' : 'From date must be on or before the To date.'}</p>
          )}

          {hasActiveFilters && (
            <div role="group" className="flex flex-wrap items-center gap-2" aria-label={isId ? 'Filter aktif' : 'Active filters'}>
              {userFilter.trim() && <button type="button" onClick={() => { setUserFilter(''); refreshLogs(statusFilter, logFilters, ''); }} className="inline-flex min-h-8 items-center gap-1.5 px-2.5 rounded-full bg-[#f3ede3] dark:bg-[#26221e] text-xs text-[#1c1814] dark:text-[#f3ede2]">{isId ? 'Cari:' : 'Search:'} {userFilter}<X className="w-3 h-3" aria-hidden="true" /></button>}
              {statusFilter !== 'all' && <button type="button" onClick={() => { setStatusFilter('all'); refreshLogs('all'); }} className="inline-flex min-h-8 items-center gap-1.5 px-2.5 rounded-full bg-[#f3ede3] dark:bg-[#26221e] text-xs text-[#1c1814] dark:text-[#f3ede2]">Status: {statusFilter}<X className="w-3 h-3" aria-hidden="true" /></button>}
              {logFilters.flag !== 'all' && <button type="button" onClick={() => updateLogFilter('flag', 'all')} className="inline-flex min-h-8 items-center gap-1.5 px-2.5 rounded-full bg-[#f3ede3] dark:bg-[#26221e] text-xs text-[#1c1814] dark:text-[#f3ede2]">{logFilters.flag === 'vpn' ? 'VPN / proxy' : (isId ? 'Akun alternatif' : 'Possible alt account')}<X className="w-3 h-3" aria-hidden="true" /></button>}
              {logFilters.minRiskScore !== 'all' && <button type="button" onClick={() => updateLogFilter('minRiskScore', 'all')} className="inline-flex min-h-8 items-center gap-1.5 px-2.5 rounded-full bg-[#f3ede3] dark:bg-[#26221e] text-xs text-[#1c1814] dark:text-[#f3ede2]">{isId ? 'Skor ≥' : 'Risk ≥'} {logFilters.minRiskScore}<X className="w-3 h-3" aria-hidden="true" /></button>}
              {logFilters.from && <button type="button" onClick={() => updateLogFilter('from', '')} className="inline-flex min-h-8 items-center gap-1.5 px-2.5 rounded-full bg-[#f3ede3] dark:bg-[#26221e] text-xs text-[#1c1814] dark:text-[#f3ede2]">{isId ? 'Dari:' : 'From:'} {logFilters.from}<X className="w-3 h-3" aria-hidden="true" /></button>}
              {logFilters.to && <button type="button" onClick={() => updateLogFilter('to', '')} className="inline-flex min-h-8 items-center gap-1.5 px-2.5 rounded-full bg-[#f3ede3] dark:bg-[#26221e] text-xs text-[#1c1814] dark:text-[#f3ede2]">{isId ? 'Sampai:' : 'To:'} {logFilters.to}<X className="w-3 h-3" aria-hidden="true" /></button>}
              <button type="button" onClick={clearFilters} className="min-h-8 px-2.5 text-xs text-[#635b50] dark:text-[#b8afa2] underline underline-offset-2 cursor-pointer">{isId ? 'Hapus semua' : 'Clear all'}</button>
            </div>
          )}
        </div>

        <div tabIndex={0} role="region" aria-labelledby="logs-table-caption" className="table-wrapper max-h-140 overflow-auto">
          <table className="w-full min-w-185 text-left text-xs">
            <caption id="logs-table-caption" className="sr-only">{isId ? 'Log audit verifikasi' : 'Verification audit logs'}</caption>
            <thead className="sticky top-0 z-20 bg-[#f3ede3] dark:bg-[#1c1916]">
              <tr className="text-xs font-medium text-[#635b50] dark:text-[#948b7e] border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10">
                <th scope="col" className="py-2.5 px-3 font-medium whitespace-nowrap">User ID</th>
                <th scope="col" className="py-2.5 px-3 font-medium whitespace-nowrap">{isId ? 'Status' : 'Status'}</th>
                <th scope="col" aria-sort={sortState.key === 'risk_score' ? sortState.direction : undefined} className="p-0 font-medium whitespace-nowrap">{sortHeader('risk_score', isId ? 'Skor' : 'Risk score')}</th>
                <th scope="col" className="py-2.5 px-3 font-medium whitespace-nowrap">{isId ? 'Tanda' : 'Flags'}</th>
                <th scope="col" className="py-2.5 px-3 font-medium whitespace-nowrap">{isId ? 'Alamat IP' : 'IP address'}</th>
                <th scope="col" className="py-2.5 px-3 font-medium whitespace-nowrap">{isId ? 'Cocok Dengan' : 'Matched account'}</th>
                <th scope="col" aria-sort={sortState.key === 'verified_at' ? sortState.direction : undefined} className="p-0 pr-3 font-medium whitespace-nowrap">{sortHeader('verified_at', isId ? 'Waktu' : 'Timestamp')}</th>
                <th scope="col" className="sticky right-0 z-10 bg-[#f3ede3] dark:bg-[#1c1916] py-2.5 px-3 font-medium text-right whitespace-nowrap shadow-[-4px_0_8px_-4px_rgba(28,24,20,0.08)]">{isId ? 'Detail' : 'Details'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1c1814]/8 dark:divide-[#f3ede2]/8">
              {groupedLogs.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-10 px-4 text-center text-[#635b50] dark:text-[#948b7e]">
                    {hasActiveFilters ? (
                      <>
                        <p>{isId ? 'Tidak ada catatan verifikasi yang cocok dengan filter ini.' : 'No verification records match these filters.'}</p>
                        <button type="button" onClick={clearFilters} className="mt-2 min-h-9 px-3 text-xs font-medium underline underline-offset-2 cursor-pointer">{isId ? 'Hapus filter' : 'Clear filters'}</button>
                      </>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">{isId ? 'Belum ada aktivitas verifikasi' : 'No verification activity yet'}</p>
                        <p className="text-xs">{isId ? 'Pasang SDK Asterlyth di aplikasi Anda untuk mulai mencatat percobaan login dan pendaftaran.' : 'Install the Asterlyth SDK in your app to start recording signup and login checks.'}</p>
                        {onNavigateTab && (
                          <button type="button" onClick={() => onNavigateTab('sdk')} className="mt-1 inline-flex min-h-9 items-center px-3.5 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] text-xs font-medium cursor-pointer">
                            {isId ? 'Buka Panduan SDK' : 'Open SDK Integration'}
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ) : groupedLogs.map(group => {
                const row = group.lead;
                const isExpanded = expandedGroups.has(row.id);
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
                    <td className="py-3 px-4 font-mono font-medium text-[#1c1814] dark:text-[#f3ede2] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5" title={row.user_id}>
                        <span>{truncateHash(row.user_id)}</span>
                        <button
                          type="button"
                          onClick={() => copyValue(`u-${row.id}`, row.user_id)}
                          aria-label={isId ? 'Salin User ID' : 'Copy User ID'}
                          className="p-0.5 rounded text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer"
                        >
                          {copiedKey === `u-${row.id}` ? <Check className="w-3 h-3 text-[#156946] dark:text-[#4cc38a]" /> : <Copy className="w-3 h-3" />}
                        </button>
                        {(() => {
                          const altCount = altCountByUserId.get(row.user_id) || 0;
                          if (!altCount) return null;
                          if (userFilter && userFilter.trim()) {
                            return (
                              <span className="px-1.5 py-0.5 rounded bg-[#156946]/12 text-[#156946] dark:text-[#4cc38a] font-sans text-[10px] font-medium">
                                {isId ? 'Akun Utama' : 'Primary'}
                              </span>
                            );
                          }
                          return (
                            <button
                              type="button"
                              onClick={() => {
                                setUserFilter(row.user_id);
                                onRefreshLogs(statusFilter, logFilters, row.user_id);
                              }}
                              title={isId ? 'Filter klaster akun ini' : 'Filter to this account cluster'}
                              className="px-1.5 py-0.5 rounded bg-[#156946]/12 text-[#156946] dark:text-[#4cc38a] hover:bg-[#156946]/20 font-sans text-[10px] font-medium cursor-pointer transition-colors"
                            >
                              {isId ? `${altCount} alt` : `${altCount} ${altCount === 1 ? 'alt' : 'alts'}`}
                            </button>
                          );
                        })()}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="inline-flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1.5 text-[#1c1814] dark:text-[#f3ede2] font-medium">
                          <span className={`w-2 h-2 rounded-full ${dotColor}`} aria-hidden="true" />
                          {statusText}
                        </span>
                        {Boolean(row.shadow) && (
                          <span
                            title={row.would_decide === 'block' ? (isId ? 'Mode Pantau: Akan Diblokir' : 'Observe Mode: Would Block') : (isId ? 'Mode Pantau: Akan Ditantang' : 'Observe Mode: Would Challenge')}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                              row.would_decide === 'block'
                                ? 'bg-[#b91c1c]/10 text-[#b91c1c] dark:text-[#ff8585] border-[#b91c1c]/25 dark:border-[#e5484d]/30'
                                : 'bg-[#b45309]/10 text-[#9a4d05] dark:text-[#e0a458] border-[#b45309]/25 dark:border-[#e0a458]/30'
                            }`}
                          >
                            <span>{isId ? 'Bayangan' : 'Shadow'}</span>
                            {row.would_decide && (
                              <span className="font-mono">
                                · {row.would_decide === 'block' ? (isId ? 'Akan Diblokir' : 'Would Block') : (isId ? 'Akan Ditantang' : 'Would Challenge')}
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap"><span className={`inline-flex items-center rounded-[5px] px-2 py-1 font-mono tabular-nums text-xs ${row.risk_score >= 70 ? 'bg-[#b91c1c]/10 text-[#b91c1c] dark:text-[#ff8585]' : row.risk_score >= 40 ? 'bg-[#b45309]/10 text-[#9a4d05] dark:text-[#e0a458]' : 'bg-[#156946]/10 text-[#156946] dark:text-[#4cc38a]'}`}>{row.risk_score}/100</span></td>
                    <td className="py-3 px-4 space-x-1 whitespace-nowrap">
                      {row.is_vpn ? <span className="px-1.5 py-0.5 rounded bg-[#f3ede3] dark:bg-[#26221e] text-[#574f45] dark:text-[#b8afa2] font-mono text-xs">vpn</span> : null}
                      {row.is_alt ? <span className="px-1.5 py-0.5 rounded bg-[#f3ede3] dark:bg-[#26221e] text-[#574f45] dark:text-[#b8afa2] font-mono text-xs">alt</span> : null}
                      {row.is_mobile ? <span className="px-1.5 py-0.5 rounded bg-[#f3ede3] dark:bg-[#26221e] text-[#574f45] dark:text-[#b8afa2] font-mono text-xs">mobile</span> : null}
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
                    <td className="py-3 px-3 font-mono text-[#635b50] dark:text-[#948b7e] whitespace-nowrap">
                      {row.is_alt && row.matched_user_id ? (
                        <span className="inline-flex items-center gap-1.5" title={row.matched_user_id}>
                          <button
                            type="button"
                            onClick={() => {
                              setUserFilter(row.matched_user_id);
                              refreshLogs(statusFilter, logFilters, row.matched_user_id);
                            }}
                            className="underline decoration-dotted underline-offset-2 hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer"
                          >
                            {truncateHash(row.matched_user_id)}
                          </button>
                          <button
                            type="button"
                            onClick={() => copyValue(`m-${row.id}`, row.matched_user_id)}
                            aria-label={isId ? 'Salin akun cocok' : 'Copy matched account'}
                            className="p-0.5 rounded text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer"
                          >
                            {copiedKey === `m-${row.id}` ? <Check className="w-3 h-3 text-[#156946] dark:text-[#4cc38a]" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </span>
                      ) : '—'}
                    </td>
                    <td className="py-3 px-3 text-[#635b50] dark:text-[#948b7e] tabular-nums whitespace-nowrap align-top">
                      <div className="inline-flex items-center gap-1.5" title={row.verified_at ? new Date(row.verified_at).toISOString() : ''}>
                        <span>{formatRelativeTime(row.verified_at, isId)}</span>
                        {group.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => toggleGroup(row.id)}
                            aria-expanded={isExpanded}
                            className="px-1.5 py-0.5 rounded bg-[#f3ede3] dark:bg-[#26221e] text-[#1c1814] dark:text-[#f3ede2] font-mono text-[10px] font-medium hover:bg-[#e7dfd2] dark:hover:bg-[#322d27] cursor-pointer"
                          >
                            ×{group.items.length}
                          </button>
                        )}
                      </div>
                      {isExpanded && group.items.length > 1 && (
                        <ul className="mt-1.5 space-y-0.5 text-[11px] font-mono text-[#635b50] dark:text-[#948b7e]">
                          {group.items.map(item => (
                            <li key={item.id}>{new Date(item.verified_at).toLocaleTimeString(isId ? 'id-ID' : 'en-US')}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="sticky right-0 z-10 bg-[#fffdf9] dark:bg-[#1c1916] py-3 px-4 text-right whitespace-nowrap shadow-[-4px_0_8px_-4px_rgba(28,24,20,0.08)]">
                      <button
                        type="button"
                        onClick={() => onSelectLog(row)}
                        className="min-h-8 px-3 py-1 rounded-md border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#211e1a] text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] transition-colors cursor-pointer"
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
        <p role="status" className="sr-only">{sortAnnouncement}</p>

        {hasMoreLogs && (
          <div className="px-5 py-3.5 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 flex justify-center">
            <button
              type="button"
              disabled={logsLoading}
              onClick={onLoadMoreLogs}
              className="min-h-9 px-4 py-1.5 rounded-lg border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#26221e] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {logsLoading ? (isId ? 'Memuat...' : 'Loading...') : (isId ? 'Muat Lebih Banyak' : 'Load More Records')}
            </button>
          </div>
        )}
      </section>

      {/* Secondary Tool: Collapsible IP Inspector */}
      <details
        className="asterlyth-disclosure bg-[#fffdf9] dark:bg-[#1c1916] rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-5"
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
              className="flex-1 min-h-9 px-3 py-1.5 text-xs font-mono bg-[#faf7f2] dark:bg-[#141210] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] placeholder-[#635b50]/60 dark:placeholder-[#948b7e]/60 rounded-lg"
            />
            <button
              type="submit"
              className="min-h-9 px-4 py-1.5 bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] rounded-lg text-xs font-medium hover:bg-[#312a22] dark:hover:bg-white transition-colors shrink-0 cursor-pointer"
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
                  <span className="px-2 py-0.5 rounded bg-[#f3ede3] dark:bg-[#26221e] text-[#574f45] dark:text-[#b8afa2] font-mono">
                    {ipResult.offline.asn}
                  </span>
                )}
                {ipResult.offline?.provider && (
                  <span className="px-2 py-0.5 rounded bg-[#f3ede3] dark:bg-[#26221e] text-[#574f45] dark:text-[#b8afa2]">
                    {ipResult.offline.provider}
                  </span>
                )}
                {['vpn', 'proxy', 'tor', 'anonymous', 'hosting', 'cdn'].filter(f => ipResult.offline?.[f]).map(f => (
                  <span key={f} className="px-1.5 py-0.5 rounded border border-[#b45309]/30 dark:border-[#e0a458]/30 bg-[#b45309]/8 dark:bg-[#e0a458]/12 text-[#b45309] dark:text-[#e0a458] font-mono text-xs">
                    {f}
                  </span>
                ))}
              </div>
              <pre className="p-4 rounded-lg bg-[#141210] border border-[#f3ede2]/10 text-[#e7dfd3] text-xs font-mono overflow-auto max-h-60">
                {JSON.stringify(ipResult, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </details>
    </div>
  );
}
