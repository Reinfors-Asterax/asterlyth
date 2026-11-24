import React, { useMemo, useState } from 'react';
import { ExternalLink, Menu, Plus, Shield } from 'lucide-react';
import { useColorScheme } from './lib/theme';
import { useLanguage } from './lib/i18n';
import { useDashboard } from './hooks/useDashboard';
import { ALL_NAV_ITEMS, DashboardSidebar } from './components/DashboardSidebar';
import { AuthScreen } from './components/AuthScreen';
import { OverviewTab } from './components/OverviewTab';
import { ScoringTab } from './components/ScoringTab';
import { SdkTab } from './components/SdkTab';
import { LogsTab } from './components/LogsTab';
import { WhitelistTab } from './components/WhitelistTab';
import {
  AccountSettingsModal,
  AuditLogModal,
  ConfirmDialog,
  NewProjectModal,
  ProjectSettingsModal
} from './components/DashboardModals';
import { ToastRegion } from './components/ToastRegion';

export default function App() {
  const [tab, setTab] = useState('overview');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { theme, toggleTheme } = useColorScheme();
  const { lang, setLang } = useLanguage();
  const d = useDashboard();

  const { barSeries, riskSeries, riskLabels, threatSeries } = useMemo(() => {
    if (d.analytics.length > 0) {
      const step = d.analytics.length > 10 ? 5 : 1;
      return {
        barSeries: d.analytics.map(day => day.total),
        riskSeries: d.analytics.map(day => day.avgRiskScore),
        riskLabels: d.analytics.map((day, i) => (i % step === 0 || i === d.analytics.length - 1 ? day.label : '')),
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

  if (d.booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 text-zinc-500 dark:text-zinc-400 text-xs font-medium">
        Loading ASTERLYTH...
      </div>
    );
  }

  if (!d.developer) {
    return (
      <AuthScreen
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
        onSubmit={d.handleAuthSubmit}
      />
    );
  }

  const activeNav = ALL_NAV_ITEMS.find(item => item.id === tab) || ALL_NAV_ITEMS[0];
  const stats = d.activeProject?.stats || {};
  const total = stats.total || 0;
  const passRate = total > 0 ? Math.round(((stats.passed || 0) / total) * 100) : 100;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <div className="min-h-screen bg-white dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 flex">
      <DashboardSidebar
        developer={d.developer}
        projects={d.projects}
        activeId={d.activeId}
        setActiveId={d.setActiveId}
        activeProject={d.activeProject}
        tab={tab}
        onSelectTab={setTab}
        onNewProject={() => d.setShowNewModal(true)}
        onOpenProjectSettings={() => d.setShowProjectModal(true)}
        onOpenAccountSettings={() => d.setShowAccountModal(true)}
        theme={theme}
        toggleTheme={toggleTheme}
        lang={lang}
        setLang={setLang}
        onLogout={d.handleLogout}
        drawerOpen={drawerOpen}
        setDrawerOpen={setDrawerOpen}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-14 px-4 sm:px-6 lg:px-8 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/90 dark:bg-[#09090b]/90 backdrop-blur-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className="lg:hidden p-1.5 -ml-1.5 rounded-md text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs min-w-0">
              {d.activeProject && (
                <>
                  <span className="text-zinc-500 dark:text-zinc-400 truncate max-w-[140px] sm:max-w-[200px]">
                    {d.activeProject.siteName}
                  </span>
                  <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">/</span>
                </>
              )}
              <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {d.activeProject ? (lang === 'id' ? activeNav.labelId : activeNav.label) : (lang === 'id' ? 'Mulai' : 'Get Started')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {d.activeProject && (
              <button
                type="button"
                onClick={d.handleLaunchTest}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                <span className="hidden sm:inline">{lang === 'id' ? 'Uji UI Verifikasi' : 'Test Verify UI'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => d.setShowNewModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'id' ? 'Situs Baru' : 'New Website'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {d.activeProject && (
            <div className="mb-6">
              <h1 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                {lang === 'id' ? activeNav.labelId : activeNav.label}
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {lang === 'id' ? activeNav.subtitleId : activeNav.subtitle}
              </p>
            </div>
          )}

          {!d.activeProject ? (
            <div className="max-w-lg mx-auto my-12 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/40 p-8 text-center">
              <div className="w-10 h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 flex items-center justify-center mx-auto mb-4">
                <Shield className="w-5 h-5" />
              </div>
              <h1 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">Create your first website project</h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto mt-1.5 mb-5 leading-relaxed">
                Each website gets an isolated Site Key, API Key, fingerprint database, and customizable risk scoring policy.
              </p>
              <button
                type="button"
                onClick={() => d.setShowNewModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New Website Project
              </button>
            </div>
          ) : (
            <div key={`${tab}-${d.activeId || 'none'}`} className="asterlyth-animate-in">
              {tab === 'overview' && (
                <OverviewTab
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
                  analyticsDays={d.analyticsDays}
                  setAnalyticsDays={d.setAnalyticsDays}
                  projectLoading={d.projectLoading}
                  onSelectLog={d.setSelectedLog}
                />
              )}

              {tab === 'scoring' && (
                <ScoringTab
                  lang={lang}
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
                  whitelist={d.whitelist}
                  wlForm={d.wlForm}
                  setWlForm={d.setWlForm}
                  onAddWhitelist={d.handleAddWhitelist}
                  onRemoveWhitelist={d.handleRemoveWhitelist}
                />
              )}

              {tab === 'sdk' && (
                <SdkTab
                  activeProject={d.activeProject}
                  origin={origin}
                  webhookInput={d.webhookInput}
                  setWebhookInput={d.setWebhookInput}
                  onSaveWebhook={d.handleSaveWebhook}
                  onTestWebhook={d.handleTestWebhook}
                  webhookTesting={d.webhookTesting}
                  webhookTestResult={d.webhookTestResult}
                  onRotateKey={d.handleRotateKey}
                  notify={d.notify}
                />
              )}

              {tab === 'logs' && (
                <LogsTab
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
                  onRefreshLogs={d.loadProjectLogs}
                  onLoadMoreLogs={d.handleLoadMoreLogs}
                  hasMoreLogs={d.hasMoreLogs}
                  logsLoading={d.logsLoading}
                  onExportCsv={d.exportLogsCsv}
                  onSelectLog={d.setSelectedLog}
                />
              )}
            </div>
          )}
        </main>
      </div>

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
      />

      <AuditLogModal
        selectedLog={d.selectedLog}
        onClose={() => d.setSelectedLog(null)}
        onInspectIp={ip => { d.setSelectedLog(null); setTab('logs'); d.inspectIpAddress(ip); }}
        onAddWhitelist={d.handleAddWhitelist}
        onEraseUser={d.handleEraseUser}
      />

      <ConfirmDialog
        config={d.confirmState}
        onClose={() => d.setConfirmState(null)}
      />

      <ToastRegion
        toast={d.toast}
        onDismiss={() => d.setToast(null)}
      />
    </div>
  );
}
