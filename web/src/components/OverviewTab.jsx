import React, { useState } from 'react';
import { Check, Copy, ExternalLink, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { StackedActivityChart } from './Charts';
import { TRANSLATIONS } from '../lib/i18n';

function isLocalhostOrigin(entry) {
  const s = String(entry || '').trim().toLowerCase();
  if (!s) return false;
  return /^(https?:\/\/)?(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/.*)?$/.test(s);
}

export function OverviewTab({
  lang = 'en',
  origin = '',
  projects,
  activeProject,
  setActiveId,
  logs,
  stats,
  total,
  passRate,
  riskLabels,
  analytics = [],
  analyticsDays,
  setAnalyticsDays,
  projectLoading,
  onRefreshStatus,
  onSelectLog,
  onSelectTab,
  onLaunchTest
}) {
  const isId = lang === 'id';
  const locale = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const chartI18n = locale.overview?.charts || TRANSLATIONS.en.overview.charts;
  const z = locale.zeroSdk || TRANSLATIONS.en.zeroSdk;
  const t = (key, fallback = '') => chartI18n[key] ?? fallback;

  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [copiedId, setCopiedId] = useState('');
  const dismissKey = activeProject?.id ? `asterlyth:zero-sdk-dismissed:${activeProject.id}` : '';
  const [dismissed, setDismissed] = useState(() => {
    if (!dismissKey || typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(dismissKey) === '1';
    } catch {
      return false;
    }
  });

  const origins = Array.isArray(activeProject?.settings?.allowedOrigins)
    ? activeProject.settings.allowedOrigins.filter(Boolean)
    : [];
  const hasAnyOrigin = origins.length > 0;
  const localhostOnly = hasAnyOrigin && origins.every(isLocalhostOrigin);
  const hasProdOrigin = hasAnyOrigin && !localhostOnly;

  const hasVerification = Number(stats.total || 0) > 0 || logs.length > 0;
  const showZeroSdkCard = Boolean(activeProject) && !projectLoading && !hasVerification && !dismissed;

  const baseUrl = origin || (typeof window !== 'undefined' ? window.location.origin : 'https://your-asterlyth-host');
  const siteKey = activeProject?.siteKey || 'asterlyth_pk_...';
  const quickEnvSnippet = `ASTERLYTH_BASE_URL=${baseUrl}\nASTERLYTH_SITE_KEY=${siteKey}`;

  function handleDismissOnboarding() {
    setDismissed(true);
    if (!dismissKey || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(dismissKey, '1');
    } catch {
      // ignore storage errors
    }
  }

  function copyQuickValue(key, value) {
    if (!value || typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(value).then(() => {
      setCopiedId(key);
      setTimeout(() => setCopiedId(prev => (prev === key ? '' : prev)), 1600);
    }).catch(() => {});
  }

  async function handleRefreshStatus() {
    if (!onRefreshStatus || refreshingStatus) return;
    setRefreshingStatus(true);
    try {
      await onRefreshStatus();
    } finally {
      setRefreshingStatus(false);
    }
  }

  const reviewLogs = logs.filter(r => r.status === 'review');
  const reviewAvgRisk = reviewLogs.length > 0
    ? Math.round(reviewLogs.reduce((s, r) => s + Number(r.risk_score || 0), 0) / reviewLogs.length)
    : null;

  return (
    <div className="space-y-6">
      {showZeroSdkCard && (
        <section aria-labelledby="zero-sdk-onboarding-title" className="rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#ffffff] dark:bg-[#141312] p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#156946] dark:text-[#4cc38a]">
                <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                {z.badge}
              </span>
              <h2 id="zero-sdk-onboarding-title" className="text-base font-medium text-[#1c1814] dark:text-[#f3ede2]">
                {z.title}
              </h2>
              <p className="text-xs text-[#635b50] dark:text-[#948b7e] leading-relaxed">
                {z.subtitle}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onRefreshStatus && (
                <button
                  type="button"
                  disabled={refreshingStatus}
                  onClick={handleRefreshStatus}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#1c1814]/18 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#1c1916] text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#26221e] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingStatus ? 'animate-spin' : ''}`} strokeWidth={1.5} aria-hidden="true" />
                  <span>{refreshingStatus ? z.refreshingBtn : z.refreshBtn}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleDismissOnboarding}
                aria-label={z.dismissLabel}
                title={z.dismissLabel}
                className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-[#1c1814]/12 dark:border-[#f3ede2]/12 text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#26221e] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </div>

          <ol className="grid gap-3 md:grid-cols-3">
            {/* 1. Allowed Origins */}
            <li className="rounded-lg border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#191613] p-3.5 flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#1c1814] dark:text-[#f3ede2]">
                    {hasProdOrigin ? '✓ ' : ''}{z.originsLabel}
                  </span>
                  <span className={`w-2 h-2 rounded-full shrink-0 ${
                    hasProdOrigin
                      ? 'bg-[#156946] dark:bg-[#4cc38a]'
                      : localhostOnly
                        ? 'bg-[#b45309] dark:bg-[#e0a458]'
                        : 'bg-[#1c1814]/25 dark:bg-[#f3ede2]/25'
                  }`} aria-hidden="true" />
                </div>
                <p className="text-xs text-[#635b50] dark:text-[#948b7e] leading-relaxed">
                  {hasProdOrigin
                    ? z.originsReady(origins.length)
                    : localhostOnly
                      ? z.originsLocalhost
                      : z.originsEmpty}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab?.('scoring')}
                className="self-start text-xs font-medium text-[#156946] dark:text-[#4cc38a] hover:underline cursor-pointer"
              >
                {z.originsAction} →
              </button>
            </li>

            {/* 2. Quick Copy Credentials & Snippet */}
            <li className="rounded-lg border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#191613] p-3.5 flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <span className="block text-xs font-medium text-[#1c1814] dark:text-[#f3ede2]">
                  {z.snippetLabel}
                </span>
                <p className="text-xs text-[#635b50] dark:text-[#948b7e] leading-relaxed">
                  {z.snippetDesc}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => copyQuickValue('siteKey', siteKey)}
                  className="inline-flex items-center gap-1 h-7.5 px-2.5 rounded-md border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#141210] text-[11px] font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#26221e] cursor-pointer"
                >
                  {copiedId === 'siteKey' ? <Check className="w-3 h-3 text-[#156946] dark:text-[#4cc38a]" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedId === 'siteKey' ? z.copied : z.copySiteKey}</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyQuickValue('env', quickEnvSnippet)}
                  className="inline-flex items-center gap-1 h-7.5 px-2.5 rounded-md border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#141210] text-[11px] font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#26221e] cursor-pointer"
                >
                  {copiedId === 'env' ? <Check className="w-3 h-3 text-[#156946] dark:text-[#4cc38a]" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedId === 'env' ? z.copied : z.copyEnv}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab?.('sdk')}
                  className="text-xs font-medium text-[#156946] dark:text-[#4cc38a] hover:underline cursor-pointer ml-1"
                >
                  {z.openSdk} →
                </button>
              </div>
            </li>

            {/* 3. First Verification */}
            <li className="rounded-lg border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#191613] p-3.5 flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <span className="block text-xs font-medium text-[#1c1814] dark:text-[#f3ede2]">
                  {z.firstEventLabel}
                </span>
                <p className="text-xs text-[#635b50] dark:text-[#948b7e] leading-relaxed">
                  {z.firstEventDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={onLaunchTest}
                className="self-start inline-flex items-center gap-1.5 h-7.5 px-2.5 rounded-md bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] text-[11px] font-medium hover:opacity-90 cursor-pointer"
              >
                <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                <span>{z.testVerifyBtn}</span>
              </button>
            </li>
          </ol>
        </section>
      )}
      {activeProject && (activeProject.policyMode === 'observe' || (stats.shadowCount || 0) > 0) && (
        <section aria-label={isId ? 'Ringkasan Mode Observasi' : 'Observe Mode Impact'} className="rounded-xl border border-[#b45309]/25 dark:border-[#e0a458]/25 bg-[#b45309]/8 dark:bg-[#e0a458]/8 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#9a4d05] dark:text-[#e0a458]">
              {activeProject.policyMode === 'observe'
                ? (isId ? 'Mode Observasi (Dry-Run) Aktif' : 'Observe Mode (Dry-Run) Active')
                : (isId ? 'Riwayat Dampak Mode Observasi' : 'Historical Observe Mode Impact')}
            </div>
            <p className="text-xs text-[#635b50] dark:text-[#b8afa2] mt-0.5 tabular-nums">
              {isId
                ? `${stats.shadowCount || 0} evaluasi shadow: ${stats.wouldBlockCount || 0} akan diblokir, ${stats.wouldChallengeCount || 0} akan ditantang.`
                : `${stats.shadowCount || 0} shadow evaluations: ${stats.wouldBlockCount || 0} would block, ${stats.wouldChallengeCount || 0} would challenge.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('scoring')}
            className="text-xs font-medium text-[#9a4d05] dark:text-[#e0a458] hover:underline cursor-pointer"
          >
            {isId ? 'Tinjau aturan →' : 'Review rules →'}
          </button>
        </section>
      )}
      {/* Unified 4-column KPI strip */}
      <dl className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#ffffff] dark:bg-[#141312] divide-y lg:divide-y-0 lg:divide-x divide-[#1c1814]/10 dark:divide-[#f3ede2]/10">
        <div className="p-5">
          <dt className="text-xs font-medium text-[#635b50] dark:text-[#948b7e]">
            {isId ? 'Total Verifikasi' : 'Total Verifications'}
          </dt>
          <dd className="mt-2 flex items-baseline gap-2.5">
            <span className="font-serif font-normal text-3xl leading-none text-[#1c1814] dark:text-[#f3ede2] tabular-nums">{total}</span>
            <span className="text-xs font-mono text-[#156946] dark:text-[#4cc38a] tabular-nums">
              {passRate}% {isId ? 'lolos' : 'pass'}
            </span>
          </dd>
        </div>

        <div className="p-5">
          <dt className="text-xs font-medium text-[#635b50] dark:text-[#948b7e]">
            {isId ? 'Lolos Bersih' : 'Clean Passed'}
          </dt>
          <dd className="mt-2 flex items-baseline gap-2.5">
            <span className="font-serif font-normal text-3xl leading-none text-[#1c1814] dark:text-[#f3ede2] tabular-nums">{stats.passed || 0}</span>
            <span className="text-xs text-[#635b50] dark:text-[#948b7e]">
              {isId ? 'perangkat terverifikasi' : 'verified devices'}
            </span>
          </dd>
        </div>

        <div className="p-5">
          <dt className="text-xs font-medium text-[#635b50] dark:text-[#948b7e]">
            {isId ? 'Perlu Tinjauan' : 'Flagged Review'}
          </dt>
          <dd className="mt-2 flex items-baseline gap-2.5">
            <span className="font-serif font-normal text-3xl leading-none text-[#1c1814] dark:text-[#f3ede2] tabular-nums">{stats.review || 0}</span>
            <span className="text-xs font-mono text-[#b45309] dark:text-[#e0a458] tabular-nums">
              {reviewAvgRisk !== null
                ? `${isId ? 'rata-rata' : 'avg'} ${reviewAvgRisk}/100`
                : (isId ? 'tidak ada tinjauan' : 'none in review')}
            </span>
          </dd>
        </div>

        <div className="p-5">
          <dt className="text-xs font-medium text-[#635b50] dark:text-[#948b7e]">
            {isId ? 'Diblokir' : 'Blocked Threats'}
          </dt>
          <dd className="mt-2 flex items-baseline gap-2.5">
            <span className="font-serif font-normal text-3xl leading-none text-[#1c1814] dark:text-[#f3ede2] tabular-nums">{stats.blocked || 0}</span>
            <span className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] tabular-nums">
              {stats.vpnCount || 0} VPN · {stats.altCount || 0} {isId ? 'Ganda' : 'Alt'} ({isId ? 'total' : 'all'})
            </span>
          </dd>
        </div>
      </dl>

      {/* Time-Series Range Toggle + Asymmetric 2/3 + 1/3 Charts */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-mono text-[#635b50] dark:text-[#948b7e]">
            {`${t('dailyActivity')} (${analyticsDays} ${t('days')})`}
          </span>
          <div className="inline-flex rounded-lg bg-[#f3ede3] dark:bg-[#211e1a] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-0.5 text-xs">
            {[7, 30].map(days => (
              <button
                key={days}
                type="button"
                aria-pressed={analyticsDays === days}
                onClick={() => setAnalyticsDays(days)}
                className={`min-h-7 px-3 py-1 rounded-md font-mono cursor-pointer tabular-nums transition-colors ${
                  analyticsDays === days
                    ? 'bg-[#fffdf9] dark:bg-[#2a2621] text-[#1c1814] dark:text-[#f3ede2] font-medium shadow-[0_1px_2px_rgba(28,24,20,0.06)]'
                    : 'text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
                }`}
              >
                {days}d
              </button>
            ))}
          </div>
        </div>

        <StackedActivityChart
          title={t('verificationActivity')}
          subtitle={`${t('checksPerDay')} (${analyticsDays}${t('daysShort')})`}
          analytics={analytics}
          labels={riskLabels}
          avgRiskScore={stats.avgRiskScore || 0}
          lang={lang}
          t={chartI18n}
        />
      </div>

      {/* Bottom Grid: 2/3 Projects Table + 1/3 Recent Events */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="lg:col-span-2 bg-[#ffffff] dark:bg-[#141312] rounded-xl border border-[#1c1814]/10 dark:border-[#f3ede2]/10 overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
                {isId ? 'Situs Terlindungi' : 'Protected Websites'}
              </h2>
              <p className="text-xs text-[#635b50] dark:text-[#948b7e] mt-0.5 tabular-nums">
                {projects.length}{' '}
                {isId ? 'proyek aktif' : (projects.length === 1 ? 'project configured' : 'projects configured')}
              </p>
            </div>
          </div>

          <div tabIndex={0} role="region" aria-label={isId ? 'Tabel situs terlindungi' : 'Protected websites table'} className="table-wrapper">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#f3ede3]/70 dark:bg-[#211e1a] text-xs font-medium text-[#635b50] dark:text-[#948b7e] border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10">
                  <th className="py-2.5 px-5 font-medium">{isId ? 'Situs' : 'Website'}</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium">{isId ? 'Total Cek' : 'Checks'}</th>
                  <th className="py-2.5 px-4 font-medium">{isId ? 'Diblokir' : 'Blocked'}</th>
                  <th className="py-2.5 px-5 font-medium w-40">{isId ? 'Rasio Lolos' : 'Pass Rate'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1c1814]/8 dark:divide-[#f3ede2]/8">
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
                          ? 'bg-[#f3ede3]/60 dark:bg-[#26221e]'
                          : 'hover:bg-[#f3ede3]/35 dark:hover:bg-[#211e1a]/70'
                      }`}
                    >
                      <td className="py-3 px-5 font-medium text-[#1c1814] dark:text-[#f3ede2]">
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); setActiveId(p.id); }}
                          aria-current={isSelected ? 'true' : undefined}
                          className="inline-flex items-center gap-2 text-left rounded cursor-pointer"
                        >
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              isSelected ? 'bg-[#156946] dark:bg-[#4cc38a]' : 'bg-[#1c1814]/20 dark:bg-[#f3ede2]/20'
                            }`}
                            aria-hidden="true"
                          />
                          <span>{p.siteName}</span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className={isPaused ? 'text-[#b45309] dark:text-[#e0a458]' : 'text-[#635b50] dark:text-[#948b7e]'}>
                          {isPaused ? (isId ? 'Dijeda' : 'Paused') : (isId ? 'Aktif' : 'Active')}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[#574f45] dark:text-[#b8afa2] tabular-nums">{pTotal}</td>
                      <td className="py-3 px-4 font-mono text-[#574f45] dark:text-[#b8afa2] tabular-nums">{ps.blocked || 0}</td>
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex-1 h-1.5 bg-[#1c1814]/10 dark:bg-[#f3ede2]/10 rounded-full overflow-hidden">
                            <div
                              style={{ width: `${pct}%` }}
                              className={`h-full rounded-full ${pct >= 70 ? 'bg-[#156946] dark:bg-[#4cc38a]' : 'bg-[#b45309] dark:bg-[#e0a458]'}`}
                            />
                          </div>
                          <span className="text-xs font-mono text-[#574f45] dark:text-[#b8afa2] w-9 text-right tabular-nums">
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
        <section className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/10 overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10">
            <h2 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
              {isId ? 'Aktivitas Terbaru' : 'Recent Events'}
            </h2>
            <p className="text-xs text-[#635b50] dark:text-[#948b7e] mt-0.5 truncate">
              {activeProject.siteName}
            </p>
          </div>

          {projectLoading ? (
            <div className="p-5 space-y-3" aria-busy="true">
              {[1, 2, 3, 4].map(n => (
                <div key={n} className="h-9 rounded-md bg-[#f3ede3] dark:bg-[#26221e] animate-pulse" />
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div className="py-10 px-5 text-center space-y-2">
              <p className="text-xs font-medium text-[#1c1814] dark:text-[#f3ede2]">
                {isId ? 'Belum ada catatan verifikasi.' : 'No verification events recorded yet.'}
              </p>
              <p className="text-xs text-[#635b50] dark:text-[#948b7e]">
                {isId ? 'Hubungkan SDK untuk mulai memantau lalu lintas.' : 'Connect the SDK to start monitoring traffic.'}
              </p>
              {onSelectTab && (
                <button
                  type="button"
                  onClick={() => onSelectTab('sdk')}
                  className="mt-1 inline-flex min-h-8 items-center px-3 rounded-lg border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#26221e] transition-colors cursor-pointer"
                >
                  {isId ? 'Buka Integrasi SDK' : 'Open SDK Integration'}
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-[#1c1814]/8 dark:divide-[#f3ede2]/8">
              {logs.slice(0, 6).map(item => {
                const dotColor =
                  item.status === 'passed'
                    ? 'bg-[#156946] dark:bg-[#4cc38a]'
                    : item.status === 'review'
                      ? 'bg-[#b45309] dark:bg-[#e0a458]'
                      : 'bg-[#b91c1c] dark:bg-[#e5484d]';
                const statusLabel =
                  item.status === 'passed'
                    ? (isId ? 'lolos' : 'passed')
                    : item.status === 'review'
                      ? (isId ? 'tinjau' : 'review')
                      : (isId ? 'blokir' : 'blocked');
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onSelectLog?.(item)}
                      className="w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#f3ede3]/50 dark:hover:bg-[#26221e]/70 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />
                        <div className="min-w-0">
                          <div className="text-xs font-mono font-medium text-[#1c1814] dark:text-[#f3ede2] truncate">
                            {item.user_id}
                          </div>
                          <div className="text-xs text-[#635b50] dark:text-[#948b7e] tabular-nums">
                            {new Date(item.verified_at).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US')}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-mono text-[#1c1814] dark:text-[#f3ede2] tabular-nums">
                          {item.risk_score}/100
                        </div>
                        <div className="text-xs font-mono text-[#635b50] dark:text-[#948b7e]">
                          {statusLabel}
                        </div>
                      </div>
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
