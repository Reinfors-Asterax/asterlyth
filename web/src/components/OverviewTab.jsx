import React, { useState } from 'react';
import { GreenBarChart, GreenLineChart } from './Charts';
import { TRANSLATIONS } from '../lib/i18n';

export function OverviewTab({
  lang = 'en',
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
  analytics = [],
  analyticsDays,
  setAnalyticsDays,
  projectLoading,
  onSelectLog,
  onSelectTab,
  onLaunchTest
}) {
  const [secondaryMetric, setSecondaryMetric] = useState('risk'); // risk | threats
  const isId = lang === 'id';
  const chartI18n = TRANSLATIONS[lang]?.overview?.charts || TRANSLATIONS.en.overview.charts;
  const t = (key, fallback = '') => chartI18n[key] ?? fallback;
  const setupKey = `asterlyth:setup:${activeProject?.id}:widget`;
  const [widgetInstalled, setWidgetInstalled] = useState(() => window.localStorage.getItem(setupKey) === '1');
  const hasOrigin = Boolean(activeProject?.settings?.allowedOrigins?.length);
  const hasVerification = Number(stats.total || 0) > 0;
  const setupDone = Number(hasOrigin) + Number(widgetInstalled) + Number(hasVerification);
  const reviewLogs = logs.filter(r => r.status === 'review');
  const reviewAvgRisk = reviewLogs.length > 0
    ? Math.round(reviewLogs.reduce((s, r) => s + Number(r.risk_score || 0), 0) / reviewLogs.length)
    : null;

  return (
    <div className="space-y-6">
      {activeProject && setupDone < 3 && (
        <section aria-labelledby="project-setup-title" className="rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 bg-[#fffdf9] dark:bg-[#1c1916] p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 id="project-setup-title" className="text-base font-medium text-[#1c1814] dark:text-[#f3ede2]">{isId ? 'Selesaikan penyiapan proyek' : 'Finish setting up this project'}</h2>
              <p className="mt-1 text-xs text-[#635b50] dark:text-[#948b7e]">{isId ? `${setupDone} dari 3 langkah selesai` : `${setupDone} of 3 steps complete`}</p>
            </div>
            <progress max={3} value={setupDone} aria-label={isId ? 'Kemajuan penyiapan proyek' : 'Project setup progress'} className="w-32 h-2 accent-[#156946]" />
          </div>
          <ol className="mt-4 grid gap-2 md:grid-cols-3">
            <li>
              <button type="button" onClick={() => onSelectTab('scoring')} className="w-full text-left rounded-[8px] p-3 hover:bg-[#f3ede3]/70 dark:hover:bg-[#26221e] transition-colors cursor-pointer">
                <span className="block text-xs font-medium text-[#1c1814] dark:text-[#f3ede2]">{hasOrigin ? '✓ ' : ''}{isId ? 'Izinkan domain situs' : 'Allow your website domain'}</span>
                <span className="block mt-1 text-xs text-[#635b50] dark:text-[#948b7e]">{hasOrigin ? (isId ? 'Domain sudah dikonfigurasi' : 'Allowed origins are configured') : (isId ? 'Atur di aturan proteksi' : 'Configure in protection rules')}</span>
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onSelectTab('sdk')} className="w-full text-left rounded-[8px] p-3 hover:bg-[#f3ede3]/70 dark:hover:bg-[#26221e] transition-colors cursor-pointer">
                <span className="block text-xs font-medium text-[#1c1814] dark:text-[#f3ede2]">{widgetInstalled ? '✓ ' : ''}{isId ? 'Pasang widget Asterlyth' : 'Install the Asterlyth widget'}</span>
                <span className="block mt-1 text-xs text-[#635b50] dark:text-[#948b7e]">{widgetInstalled ? (isId ? 'Ditandai selesai' : 'Marked as installed') : (isId ? 'Buka SDK untuk menyalin snippet' : 'Open SDK to copy the install snippet')}</span>
              </button>
              {!widgetInstalled && <label className="ml-3 inline-flex items-center gap-2 text-xs text-[#635b50] dark:text-[#b8afa2]"><input type="checkbox" checked={widgetInstalled} onChange={e => { setWidgetInstalled(e.target.checked); window.localStorage.setItem(setupKey, e.target.checked ? '1' : '0'); }} />{isId ? 'Saya sudah memasang widget' : 'I have installed the widget'}</label>}
            </li>
            <li>
              <button type="button" onClick={onLaunchTest} className="w-full text-left rounded-[8px] p-3 hover:bg-[#f3ede3]/70 dark:hover:bg-[#26221e] transition-colors cursor-pointer">
                <span className="block text-xs font-medium text-[#1c1814] dark:text-[#f3ede2]">{hasVerification ? '✓ ' : ''}{isId ? 'Kirim verifikasi pertama' : 'Send the first verification'}</span>
                <span className="block mt-1 text-xs text-[#635b50] dark:text-[#948b7e]">{hasVerification ? (isId ? 'Verifikasi berhasil diterima' : 'A verification has been received') : (isId ? 'Jalankan halaman uji proyek' : 'Open the project test page')}</span>
              </button>
            </li>
          </ol>
        </section>
      )}
      {/* Unified 4-column KPI strip */}
      <dl className="grid grid-cols-2 lg:grid-cols-4 rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 bg-[#fffdf9] dark:bg-[#1c1916] divide-y lg:divide-y-0 lg:divide-x divide-[#1c1814]/10 dark:divide-[#f3ede2]/10">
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
          <div className="inline-flex rounded-[8px] bg-[#f3ede3] dark:bg-[#211e1a] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-0.5 text-xs">
            {[7, 30].map(days => (
              <button
                key={days}
                type="button"
                aria-pressed={analyticsDays === days}
                onClick={() => setAnalyticsDays(days)}
                className={`min-h-7 px-3 py-1 rounded-[6px] font-mono cursor-pointer tabular-nums transition-colors ${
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <GreenBarChart
            className="lg:col-span-2"
            title={t('verificationVolume')}
            subtitle={`${t('checksPerDay')} (${analyticsDays}${t('daysShort')})`}
            data={barSeries}
            labels={riskLabels}
            analytics={analytics}
            maxTicks={5}
            t={chartI18n}
          />
          <GreenLineChart
            title={
              secondaryMetric === 'risk'
                ? t('averageRiskScore')
                : t('flaggedAndBlocked')
            }
            subtitle={
              secondaryMetric === 'risk'
                ? `${t('overallAvg')} ${stats.avgRiskScore || 0}/100`
                : t('dailyThreatCount')
            }
            data={secondaryMetric === 'risk' ? riskSeries : threatSeries}
            labels={riskLabels}
            analytics={analytics}
            tone={secondaryMetric === 'risk' ? 'emerald' : 'amber'}
            yMax={secondaryMetric === 'risk' ? 100 : null}
            maxTicks={4}
            t={chartI18n}
            headerRight={
              <div className="inline-flex rounded-[6px] bg-[#f3ede3] dark:bg-[#211e1a] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 p-0.5 text-xs shrink-0">
                <button
                  type="button"
                  aria-pressed={secondaryMetric === 'risk'}
                  onClick={() => setSecondaryMetric('risk')}
                  className={`px-2 py-1 rounded-[4px] font-medium cursor-pointer transition-colors ${
                    secondaryMetric === 'risk'
                      ? 'bg-[#fffdf9] dark:bg-[#2a2621] text-[#1c1814] dark:text-[#f3ede2]'
                      : 'text-[#635b50] dark:text-[#948b7e]'
                  }`}
                >
                  {t('riskTab')}
                </button>
                <button
                  type="button"
                  aria-pressed={secondaryMetric === 'threats'}
                  onClick={() => setSecondaryMetric('threats')}
                  className={`px-2 py-1 rounded-[4px] font-medium cursor-pointer transition-colors ${
                    secondaryMetric === 'threats'
                      ? 'bg-[#fffdf9] dark:bg-[#2a2621] text-[#1c1814] dark:text-[#f3ede2]'
                      : 'text-[#635b50] dark:text-[#948b7e]'
                  }`}
                >
                  {t('threatsTab')}
                </button>
              </div>
            }
          />
        </div>
      </div>

      {/* Bottom Grid: 2/3 Projects Table + 1/3 Recent Events */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="lg:col-span-2 bg-[#fffdf9] dark:bg-[#1c1916] rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 overflow-hidden">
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
        <section className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 overflow-hidden flex flex-col">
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
                <div key={n} className="h-9 rounded-[6px] bg-[#f3ede3] dark:bg-[#26221e] animate-pulse" />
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
                  className="mt-1 inline-flex min-h-8 items-center px-3 rounded-[8px] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#26221e] transition-colors cursor-pointer"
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
