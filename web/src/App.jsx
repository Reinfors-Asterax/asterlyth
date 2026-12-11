import React, { Suspense, lazy, useMemo, useState } from 'react';
import { AlertTriangle, ExternalLink, Mail, Menu, Plus, Shield } from 'lucide-react';
import { useColorScheme } from './lib/theme';
import { TRANSLATIONS, useLanguage } from './lib/i18n';
import { useDashboard } from './hooks/useDashboard';
import { ALL_NAV_ITEMS, DashboardSidebar } from './components/DashboardSidebar';
import { AuthScreen } from './components/AuthScreen';
import { OverviewTab } from './components/OverviewTab';
import { ToastRegion } from './components/ToastRegion';
import { PageLoader } from './components/PageLoader';

const ScoringTab = lazy(() => import('./components/ScoringTab').then(m => ({ default: m.ScoringTab })));
const SdkTab = lazy(() => import('./components/SdkTab').then(m => ({ default: m.SdkTab })));
const LogsTab = lazy(() => import('./components/LogsTab').then(m => ({ default: m.LogsTab })));
const WhitelistTab = lazy(() => import('./components/WhitelistTab').then(m => ({ default: m.WhitelistTab })));
const NewProjectModal = lazy(() => import('./components/DashboardModals').then(m => ({ default: m.NewProjectModal })));
const ProjectSettingsModal = lazy(() => import('./components/DashboardModals').then(m => ({ default: m.ProjectSettingsModal })));
const AccountSettingsModal = lazy(() => import('./components/DashboardModals').then(m => ({ default: m.AccountSettingsModal })));
const AuditLogModal = lazy(() => import('./components/DashboardModals').then(m => ({ default: m.AuditLogModal })));
const SecretRevealModal = lazy(() => import('./components/DashboardModals').then(m => ({ default: m.SecretRevealModal })));
const ConfirmDialog = lazy(() => import('./components/DashboardModals').then(m => ({ default: m.ConfirmDialog })));

export default function App() {
  const [tab, setTab] = useState('overview');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { theme, toggleTheme } = useColorScheme();
  const { lang, setLang } = useLanguage();
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const d = useDashboard({ tab });

  const { barSeries, riskSeries, riskLabels, threatSeries } = useMemo(() => {
    if (d.analytics.length > 0) {
      return {
        barSeries: d.analytics.map(day => day.total),
        riskSeries: d.analytics.map(day => (day.total > 0 ? day.avgRiskScore : null)),
        riskLabels: d.analytics.map(day => day.label),
        threatSeries: d.analytics.map(day => day.blocked + day.review)
      };
    }
    return {
      barSeries: [0, 0, 0, 0, 0, 0, 0],
      riskSeries: [0, 0, 0, 0, 0, 0, 0],
      riskLabels: ['1', '2', '3', '4', '5', '6', '7'],
      threatSeries: [0, 0, 0, 0, 0, 0, 0]
    };
  }, [d.analytics]);

  if (d.booting || !d.developer) {
    return (
      <>
        <PageLoader active={d.booting} lang={lang} label={t.common?.loading} />
        {!d.booting && (
          <AuthScreen
            lang={lang}
            setLang={setLang}
            theme={theme}
            toggleTheme={toggleTheme}
            authMode={d.authMode}
            setAuthMode={d.setAuthMode}
            authForm={d.authForm}
            setAuthForm={d.setAuthForm}
            authError={d.authError}
            setAuthError={d.setAuthError}
            authNotice={d.authNotice}
            setAuthNotice={d.setAuthNotice}
            authLoading={d.authLoading}
            authSiteKey={d.authSiteKey}
            verificationRequired={d.verificationRequired}
            onSubmit={d.handleAuthSubmit}
          />
        )}
      </>
    );
  }

  const activeNav = ALL_NAV_ITEMS.find(item => item.id === tab) || ALL_NAV_ITEMS[0];
  const stats = d.activeProject?.stats || {};
  const total = stats.total || 0;
  const passRate = total > 0 ? Math.round(((stats.passed || 0) / total) * 100) : 100;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const handleTabChange = (nextTab) => {
    if (nextTab === tab) return;
    if (tab === 'scoring' && d.hasUnsavedPolicy) {
      const msg = lang === 'id'
        ? 'Anda memiliki perubahan aturan proteksi yang belum disimpan. Tinggalkan halaman ini tanpa menyimpan?'
        : 'You have unsaved changes to protection rules. Leave this tab without saving?';
      if (!window.confirm(msg)) return;
    }
    setTab(nextTab);
  };

  return (
    <>
      <PageLoader active={d.booting} lang={lang} label={t.common?.loading} />
      <div className="min-h-screen bg-[#faf8f5] dark:bg-[#0e0d0c] text-[#1c1814] dark:text-[#f3ede2] flex">
      <DashboardSidebar
        developer={d.developer}
        projects={d.projects}
        activeId={d.activeId}
        setActiveId={d.setActiveId}
        activeProject={d.activeProject}
        tab={tab}
        onSelectTab={handleTabChange}
        hasUnsavedPolicy={d.hasUnsavedPolicy}
        onNewProject={() => d.setShowNewModal(true)}
        onOpenProjectSettings={() => d.setShowProjectModal(true)}
        onOpenAccountSettings={() => d.setShowAccountModal(true)}
        theme={theme}
        toggleTheme={toggleTheme}
        lang={lang}
        setLang={setLang}
        onLogout={d.handleLogout}
        onOpenAdmin={d.openAdminConsole}
        drawerOpen={drawerOpen}
        setDrawerOpen={setDrawerOpen}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 min-h-14 px-4 sm:px-6 lg:px-8 py-2 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf8f5]/92 dark:bg-[#0e0d0c]/92 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={lang === 'id' ? 'Buka menu navigasi' : 'Open navigation menu'}
              aria-expanded={drawerOpen}
              className="lg:hidden min-h-9 min-w-9 inline-flex items-center justify-center -ml-1.5 rounded-lg text-[#574f45] dark:text-[#b8afa2] hover:bg-[#f3ede3] dark:hover:bg-[#211e1a] transition-colors cursor-pointer"
            >
              <Menu className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <div className="flex items-center gap-2 text-xs min-w-0">
              {d.activeProject && (
                <>
                  <span className="text-[#635b50] dark:text-[#948b7e] truncate max-w-35 sm:max-w-50">
                    {d.activeProject.siteName}
                  </span>
                  <span className="text-[#1c1814]/25 dark:text-[#f3ede2]/25" aria-hidden="true">/</span>
                </>
              )}
              <span className="font-medium text-[#1c1814] dark:text-[#f3ede2] truncate">
                {d.activeProject ? (lang === 'id' ? activeNav.labelId : activeNav.label) : (lang === 'id' ? 'Mulai' : 'Get Started')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {d.activeProject && (
              <button
                type="button"
                onClick={d.handleLaunchTest}
                className="inline-flex items-center gap-1.5 h-9.5 px-3 rounded-lg border border-[#1c1814]/18 dark:border-[#f3ede2]/15 bg-[#ffffff] dark:bg-[#141312] hover:bg-[#f3efe9] dark:hover:bg-[#1c1b19] text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] transition-colors cursor-pointer"
              >
                <ExternalLink className="w-4 h-4 text-[#635b50] dark:text-[#948b7e]" strokeWidth={1.5} aria-hidden="true" />
                <span className="hidden sm:inline">{lang === 'id' ? 'Uji UI Verifikasi' : 'Test Verify UI'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={!d.developer?.emailVerified}
              title={!d.developer?.emailVerified ? t.emailVerification.gateNotice : undefined}
              onClick={() => d.setShowNewModal(true)}
              className="inline-flex items-center gap-1.5 h-9.5 px-3.5 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] hover:bg-[#312a22] dark:hover:bg-white disabled:opacity-45 disabled:cursor-not-allowed text-[#faf7f2] dark:text-[#141210] text-xs font-medium transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>{lang === 'id' ? 'Proyek Baru' : 'New Project'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7">
          {d.developer && !d.developer.emailVerified && (
            <div
              role="status"
              className="mb-6 rounded-xl border border-[#b45309]/25 dark:border-[#fbbf24]/30 bg-[#b45309]/8 dark:bg-[#fbbf24]/10 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 text-xs text-[#92400e] dark:text-[#fde68a]">
                <Mail className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                <div className="space-y-0.5">
                  <p className="font-semibold">{t.emailVerification.bannerTitle}</p>
                  <p className="opacity-90">{t.emailVerification.bannerBody}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={d.resendingVerification}
                onClick={d.handleResendVerification}
                className="shrink-0 h-8 px-3 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] text-xs font-medium hover:opacity-90 disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
              >
                {d.resendingVerification ? t.emailVerification.resendingButton : t.emailVerification.resendButton}
              </button>
            </div>
          )}

          {d.developer?.deleteScheduledAt && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-[#b42318]/25 dark:border-[#f87171]/30 bg-[#b42318]/8 dark:bg-[#f87171]/10 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 text-xs text-[#912018] dark:text-[#fca5a5]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                <div className="space-y-0.5">
                  <p className="font-semibold">
                    {d.developer.deleteInitiatedBy === 'admin'
                      ? (lang === 'id' ? 'Akun dijadwalkan dihapus oleh administrator' : 'Account scheduled for permanent deletion by administrator')
                      : (lang === 'id' ? 'Penghapusan akun dijadwalkan' : 'Account deletion scheduled')}
                  </p>
                  <p className="opacity-90">
                    {lang === 'id' ? 'Akan dihapus permanen pada ' : 'Permanent deletion on '}
                    <span className="font-mono font-medium">
                      {new Date(d.developer.deleteScheduledAt).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US')}
                    </span>
                    {d.developer.deleteReason ? ` — ${d.developer.deleteReason}` : ''}
                    {d.developer.deleteInitiatedBy === 'admin'
                      ? (lang === 'id' ? '. Penghapusan ini tidak dapat dibatalkan.' : '. This action cannot be cancelled from your profile.')
                      : ''}
                  </p>
                </div>
              </div>
              {d.developer.deleteInitiatedBy !== 'admin' && (
                <button
                  type="button"
                  onClick={d.handleCancelAccountDeletion}
                  className="shrink-0 h-8 px-3 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] text-xs font-medium hover:opacity-90 cursor-pointer"
                >
                  {lang === 'id' ? 'Batalkan Penghapusan' : 'Cancel Deletion'}
                </button>
              )}
            </div>
          )}

          {d.activeProject && (
            <div className="mb-7">
              <h1 className="font-sans font-semibold text-2xl sm:text-[1.75rem] leading-[1.15] tracking-[-0.02em] text-[#1c1814] dark:text-[#f3ede2]">
                {lang === 'id' ? activeNav.labelId : activeNav.label}
              </h1>
              <p className="text-sm text-[#574f45] dark:text-[#b8afa2] mt-1">
                {lang === 'id' ? activeNav.subtitleId : activeNav.subtitle}
              </p>
            </div>
          )}

          {!d.activeProject ? (
            <div className="max-w-lg mx-auto my-12 rounded-[14px] border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#1c1916] p-8 text-center">
              <div className="w-11 h-11 rounded-[10px] border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#f3ede3] dark:bg-[#211e1a] text-[#1c1814] dark:text-[#f3ede2] flex items-center justify-center mx-auto mb-4">
                <Shield className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h1 className="font-sans font-semibold text-2xl text-[#1c1814] dark:text-[#f3ede2]">
                {lang === 'id' ? 'Buat proyek situs pertama Anda' : 'Create your first website project'}
              </h1>
              <p className="text-sm text-[#574f45] dark:text-[#b8afa2] max-w-sm mx-auto mt-2 mb-6 leading-relaxed">
                {lang === 'id'
                  ? 'Setiap situs mendapat Site Key, API Key, database jejak perangkat, dan aturan skor risiko terpisah.'
                  : 'Each website gets an isolated Site Key, API Key, fingerprint database, and customizable risk scoring policy.'}
              </p>
              <button
                type="button"
                disabled={!d.developer?.emailVerified}
                title={!d.developer?.emailVerified ? t.emailVerification.gateNotice : undefined}
                onClick={() => d.setShowNewModal(true)}
                className="inline-flex items-center gap-1.5 min-h-10 px-4 py-2 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] hover:bg-[#312a22] dark:hover:bg-white disabled:opacity-45 disabled:cursor-not-allowed text-[#faf7f2] dark:text-[#141210] text-sm font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" strokeWidth={1.5} />
                {lang === 'id' ? 'Proyek Situs Baru' : 'New Website Project'}
              </button>
            </div>
          ) : (
            <div key={`${tab}-${d.activeId || 'none'}`} className="asterlyth-animate-in">
              {tab === 'overview' && (
                <OverviewTab
                  lang={lang}
                  projects={d.projects}
                  activeProject={d.activeProject}
                  setActiveId={d.setActiveId}
                  logs={d.logs}
                  stats={stats}
                  total={total}
                  passRate={passRate}
                  barSeries={barSeries}
                  riskSeries={riskSeries}
                  riskLabels={riskLabels}
                  threatSeries={threatSeries}
                  analytics={d.analytics}
                  analyticsDays={d.analyticsDays}
                  setAnalyticsDays={d.setAnalyticsDays}
                  projectLoading={d.projectLoading}
                  onSelectLog={d.setSelectedLog}
                  onSelectTab={handleTabChange}
                  onLaunchTest={d.handleLaunchTest}
                />
              )}

              {tab !== 'overview' && (
                <Suspense fallback={<div className="py-12 text-center text-xs text-[#635b50] dark:text-[#948b7e]">Loading...</div>}>
                  {tab === 'scoring' && (
                    <ScoringTab
                      lang={lang}
                      activeProjectId={d.activeProject?.id}
                      policyForm={d.policyForm}
                      setPolicyForm={d.setPolicyForm}
                      defaultWeights={d.defaultWeights}
                      hasUnsavedPolicy={d.hasUnsavedPolicy}
                      onSavePolicy={d.handleSavePolicy}
                      onDiscardPolicy={d.handleDiscardPolicy}
                      onPurgeExpired={d.handlePurgeExpired}
                    />
                  )}

              {tab === 'whitelist' && (
                <WhitelistTab
                  lang={lang}
                  whitelist={d.whitelist}
                  wlForm={d.wlForm}
                  setWlForm={d.setWlForm}
                  onAddWhitelist={d.handleAddWhitelist}
                  onRemoveWhitelist={d.handleRemoveWhitelist}
                />
              )}

              {tab === 'sdk' && (
                <SdkTab
                  lang={lang}
                  activeProject={d.activeProject}
                  origin={origin}
                  webhookInput={d.webhookInput}
                  setWebhookInput={d.setWebhookInput}
                  onSaveWebhook={d.handleSaveWebhook}
                  onTestWebhook={d.handleTestWebhook}
                  webhookTesting={d.webhookTesting}
                  webhookTestResult={d.webhookTestResult}
                  onRotateKey={d.handleRotateKey}
                  onRotateWebhookSecret={d.handleRotateWebhookSecret}
                  notify={d.notify}
                />
              )}

              {tab === 'logs' && (
                <LogsTab
                  lang={lang}
                  activeProject={d.activeProject}
                  ipInput={d.ipInput}
                  setIpInput={d.setIpInput}
                  ipResult={d.ipResult}
                  onIpCheck={e => { e.preventDefault(); d.inspectIpAddress(d.ipInput); }}
                  logs={d.logs}
                  userFilter={d.userFilter}
                  setUserFilter={d.setUserFilter}
                  statusFilter={d.statusFilter}
                  setStatusFilter={d.setStatusFilter}
                  logFilters={d.logFilters}
                  setLogFilters={d.setLogFilters}
                  onRefreshLogs={d.loadProjectLogs}
                  onLoadMoreLogs={d.handleLoadMoreLogs}
                  hasMoreLogs={d.hasMoreLogs}
                  logsLoading={d.logsLoading}
                  exportingLogs={d.exportingLogs}
                  onExportCsv={d.exportLogsCsv}
                  onSelectLog={d.setSelectedLog}
                  onNavigateTab={handleTabChange}
                />
              )}
                </Suspense>
              )}
            </div>
          )}
        </main>
      </div>

      <Suspense fallback={null}>
      <NewProjectModal
        open={d.showNewModal}
        onClose={() => d.setShowNewModal(false)}
        newProj={d.newProj}
        setNewProj={d.setNewProj}
        onSubmit={d.handleCreateProject}
      />

      <ProjectSettingsModal
        open={d.showProjectModal}
        onClose={() => d.setShowProjectModal(false)}
        project={d.activeProject}
        onSave={d.handleUpdateProject}
        onDelete={d.handleDeleteProject}
      />

      <AccountSettingsModal
        open={d.showAccountModal}
        onClose={() => d.setShowAccountModal(false)}
        developer={d.developer}
        onUpdateProfile={d.handleUpdateProfile}
        onChangePassword={d.handleChangePassword}
        onScheduleDeletion={d.handleScheduleAccountDeletion}
        onCancelDeletion={d.handleCancelAccountDeletion}
      />

      <AuditLogModal
        lang={lang}
        selectedLog={d.selectedLog}
        onClose={() => d.setSelectedLog(null)}
        onInspectIp={ip => { d.setSelectedLog(null); setTab('logs'); d.inspectIpAddress(ip); }}
        onAddWhitelist={d.handleAddWhitelist}
        onEraseUser={d.handleEraseUser}
      />

      <SecretRevealModal
        config={d.secretReveal}
        onClose={() => d.setSecretReveal(null)}
        onCopy={d.notify}
      />

      <ConfirmDialog
        config={d.confirmState}
        onClose={() => d.setConfirmState(null)}
      />
      </Suspense>

      <ToastRegion
        toast={d.toast}
        onDismiss={() => d.setToast(null)}
      />
      </div>
    </>
  );
}
