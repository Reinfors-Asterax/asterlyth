import React, { useEffect, useState } from 'react';
import { Activity, KeyRound, Moon, Plus, Search, Shield, ShieldCheck, Sliders, Sun } from 'lucide-react';
import { api } from './lib/api';
import { useColorScheme } from './lib/theme';
import { AuthScreen } from './components/AuthScreen';
import { OverviewTab } from './components/OverviewTab';
import { ScoringTab } from './components/ScoringTab';
import { SdkTab } from './components/SdkTab';
import { LogsTab } from './components/LogsTab';
import { WhitelistTab } from './components/WhitelistTab';
import { AuditLogModal, ConfirmDialog, NewProjectModal } from './components/DashboardModals';
import { ToastRegion } from './components/ToastRegion';

export default function App() {
  const [booting, setBooting] = useState(true);
  const [developer, setDeveloper] = useState(null);
  const [defaultWeights, setDefaultWeights] = useState({});
  const [projects, setProjects] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [logs, setLogs] = useState([]);
  const [tab, setTab] = useState('overview');
  const [toast, setToast] = useState(null);
  const { theme, toggleTheme } = useColorScheme();

  // Auth state
  const [resetToken, setResetToken] = useState(() => (
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('reset') || '' : ''
  ));
  const [authMode, setAuthMode] = useState(() => (
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('reset') ? 'reset' : 'login'
  ));
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Modals
  const [showNewModal, setShowNewModal] = useState(false);
  const [newProj, setNewProj] = useState({ siteName: '', webhookUrl: '' });
  const [confirmState, setConfirmState] = useState(null);

  // Scoring & Webhook local state
  const [policyForm, setPolicyForm] = useState(null);
  const [webhookInput, setWebhookInput] = useState('');

  // Logs & IP check & Whitelist
  const [userFilter, setUserFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [ipInput, setIpInput] = useState('');
  const [ipResult, setIpResult] = useState(null);
  const [selectedLog, setSelectedLog] = useState(null);
  const [whitelist, setWhitelist] = useState([]);
  const [wlForm, setWlForm] = useState({ type: 'ip', value: '', note: '' });

  const activeProject = projects.find(p => p.id === activeId) || null;

  function notify(message) {
    setToast({ id: Date.now(), message });
  }

  async function loadDashboard() {
    try {
      const [me, list] = await Promise.all([
        api('/api/dashboard/auth/me'),
        api('/api/dashboard/projects')
      ]);
      setDeveloper(me.developer);
      setDefaultWeights(me.defaultWeights || {});
      const items = list.projects || [];
      setProjects(items);
      setActiveId(prev => (items.some(p => p.id === prev) ? prev : items[0]?.id || null));
    } catch {
      setDeveloper(null);
    } finally {
      setBooting(false);
    }
  }

  async function loadProjectLogs(projectId, filterUser = '') {
    if (!projectId) return;
    try {
      const qs = filterUser ? `?userId=${encodeURIComponent(filterUser)}` : '';
      const res = await api(`/api/dashboard/projects/${projectId}/verifications${qs}`);
      setLogs(res.verifications || []);
      setProjects(prev => prev.map(p => (p.id === projectId ? { ...p, stats: res.stats } : p)));
    } catch (err) {
      notify(err.message);
    }
  }

  async function loadWhitelist(projectId) {
    if (!projectId) return;
    try {
      const res = await api(`/api/dashboard/projects/${projectId}/whitelist`);
      setWhitelist(res.entries || []);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (activeProject) {
      setPolicyForm(structuredClone(activeProject.settings || {}));
      setWebhookInput(activeProject.webhookUrl || '');
      loadProjectLogs(activeProject.id, '');
      loadWhitelist(activeProject.id);
    }
  }, [activeId]);

  async function handleAddWhitelist({ type, value, note }) {
    if (!activeProject || !value?.trim()) return;
    try {
      const res = await api(`/api/dashboard/projects/${activeProject.id}/whitelist`, {
        method: 'POST',
        body: JSON.stringify({ type, value: value.trim(), note: note?.trim() || '' })
      });
      setWhitelist(prev => [res.entry, ...prev.filter(e => e.id !== res.entry.id)]);
      notify(`Whitelisted ${type}: ${value.trim()}`);
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleRemoveWhitelist(entryId) {
    if (!activeProject) return;
    try {
      await api(`/api/dashboard/projects/${activeProject.id}/whitelist/${entryId}`, { method: 'DELETE' });
      setWhitelist(prev => prev.filter(e => e.id !== entryId));
      notify('Removed from whitelist');
    } catch (err) {
      notify(err.message);
    }
  }

  function handleEraseUser(userId) {
    if (!activeProject || !userId) return;
    setSelectedLog(null);
    setConfirmState({
      title: 'Erase User Data (GDPR)',
      message: `Permanently erase all verification records for "${userId}"? This action cannot be undone.`,
      confirmLabel: 'Erase Records',
      onConfirm: async () => {
        try {
          const res = await api(`/api/dashboard/projects/${activeProject.id}/verifications?userId=${encodeURIComponent(userId)}`, {
            method: 'DELETE'
          });
          await loadProjectLogs(activeProject.id, userFilter);
          notify(`Erased ${res.deletedCount} record(s) for ${userId}`);
        } catch (err) {
          notify(err.message);
        }
      }
    });
  }

  async function handlePurgeExpired() {
    if (!activeProject) return;
    try {
      const res = await api(`/api/dashboard/projects/${activeProject.id}/verifications`, { method: 'DELETE' });
      await loadProjectLogs(activeProject.id, userFilter);
      notify(`Purged ${res.deletedCount} expired record(s)`);
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    if (authLoading) return;
    setAuthLoading(true);
    setAuthError('');
    setAuthNotice('');
    try {
      if (authMode === 'forgot') {
        const res = await api('/api/dashboard/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email: authForm.email })
        });
        setAuthNotice(res.message || 'If an account exists for that email, a reset link has been sent.');
        return;
      }

      if (authMode === 'reset') {
        await api('/api/dashboard/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ token: resetToken, password: authForm.password })
        });
        setResetToken('');
        setAuthForm({ name: '', email: '', password: '' });
        if (typeof window !== 'undefined') {
          window.history.replaceState({}, '', '/dashboard');
        }
        await loadDashboard();
        notify('Password updated');
        return;
      }

      const endpoint = authMode === 'login' ? '/api/dashboard/auth/login' : '/api/dashboard/auth/register';
      await api(endpoint, {
        method: 'POST',
        body: JSON.stringify(
          authMode === 'login'
            ? { email: authForm.email, password: authForm.password }
            : authForm
        )
      });
      await loadDashboard();
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLogout() {
    await api('/api/dashboard/auth/logout', { method: 'POST' });
    setDeveloper(null);
    setProjects([]);
  }

  async function handleCreateProject(e) {
    e.preventDefault();
    try {
      const res = await api('/api/dashboard/projects', {
        method: 'POST',
        body: JSON.stringify({
          siteName: newProj.siteName.trim(),
          webhookUrl: newProj.webhookUrl.trim() || null
        })
      });
      setProjects(prev => [res.project, ...prev]);
      setActiveId(res.project.id);
      setShowNewModal(false);
      setNewProj({ siteName: '', webhookUrl: '' });
      notify('Website project created');
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleSavePolicy() {
    if (!activeProject || !policyForm) return;
    try {
      const res = await api(`/api/dashboard/projects/${activeProject.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ settings: policyForm })
      });
      setProjects(prev => prev.map(p => (p.id === res.project.id ? res.project : p)));
      notify('Scoring & security policy saved');
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleSaveWebhook() {
    if (!activeProject) return;
    try {
      const res = await api(`/api/dashboard/projects/${activeProject.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ webhookUrl: webhookInput.trim() || null })
      });
      setProjects(prev => prev.map(p => (p.id === res.project.id ? res.project : p)));
      notify('Webhook URL saved');
    } catch (err) {
      notify(err.message);
    }
  }

  function handleRotateKey() {
    if (!activeProject) return;
    setConfirmState({
      title: 'Rotate API Key',
      message: 'Existing backend integrations will immediately need the new API key. Continue?',
      confirmLabel: 'Rotate Key',
      onConfirm: async () => {
        try {
          const res = await api(`/api/dashboard/projects/${activeProject.id}/rotate-key`, { method: 'POST' });
          setProjects(prev => prev.map(p => (p.id === res.project.id ? res.project : p)));
          notify('API Key rotated');
        } catch (err) {
          notify(err.message);
        }
      }
    });
  }

  async function handleLaunchTest() {
    if (!activeProject) return;
    try {
      const res = await api(`/api/dashboard/projects/${activeProject.id}/test-session`, {
        method: 'POST',
        body: JSON.stringify({ userId: `dev_test_${Date.now()}` })
      });
      window.open(res.verifyUrl, '_blank');
    } catch (err) {
      notify(err.message);
    }
  }

  async function inspectIpAddress(ip) {
    if (!activeProject || !String(ip || '').trim()) return;
    const clean = String(ip).trim();
    setIpInput(clean);
    try {
      const res = await api(`/api/dashboard/projects/${activeProject.id}/test-ip`, {
        method: 'POST',
        body: JSON.stringify({ ip: clean })
      });
      setIpResult(res);
    } catch (err) {
      notify(err.message);
    }
  }

  function exportLogsCsv(rows) {
    if (!rows.length) {
      notify('No logs to export');
      return;
    }
    const header = ['user_id', 'status', 'risk_score', 'ip_address', 'is_vpn', 'is_alt', 'is_mobile', 'matched_user_id', 'verified_at'];
    const escape = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [
      header.join(','),
      ...rows.map(r => header.map(k => escape(r[k])).join(','))
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astgat-logs-${activeProject?.siteName || 'export'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Audit logs exported as CSV');
  }

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-100 dark:bg-neutral-950 text-neutral-500 dark:text-neutral-400 text-sm">
        Loading ASTGAT Security Cloud...
      </div>
    );
  }

  if (!developer) {
    return (
      <AuthScreen
        theme={theme}
        toggleTheme={toggleTheme}
        authMode={authMode}
        setAuthMode={setAuthMode}
        authForm={authForm}
        setAuthForm={setAuthForm}
        authError={authError}
        setAuthError={setAuthError}
        authNotice={authNotice}
        setAuthNotice={setAuthNotice}
        authLoading={authLoading}
        onSubmit={handleAuthSubmit}
      />
    );
  }

  const stats = activeProject?.stats || {};
  const total = stats.total || 0;
  const passRate = total > 0 ? Math.round(((stats.passed || 0) / total) * 100) : 100;

  const recentLogs = logs.slice(0, 7).reverse();
  const barSeries = recentLogs.length
    ? recentLogs.map((_, idx) => Math.max(1, logs.filter((__, j) => j % 7 === idx).length))
    : [0, 0, 0, 0, 0, 0, 0];
  const riskSeries = recentLogs.length ? recentLogs.map(l => l.risk_score || 0) : [0, 0, 0, 0, 0, 0, 0];
  const riskLabels = recentLogs.length
    ? recentLogs.map((_, i) => `#${i + 1}`)
    : ['1', '2', '3', '4', '5', '6', '7'];
  const threatSeries = recentLogs.length
    ? recentLogs.map(l => (l.status === 'blocked' ? 100 : l.status === 'review' ? 50 : 10))
    : [0, 0, 0, 0, 0, 0, 0];

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <div className="min-h-screen bg-neutral-100 dark:bg-neutral-950 text-neutral-800 dark:text-neutral-100">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Top Header */}
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 tracking-tight">Dashboard</h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Check verification traffic, risk scores, and anti-alt protection per website.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {projects.length > 0 && (
              <select
                aria-label="Active website project"
                value={activeId || ''}
                onChange={e => setActiveId(e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-800 rounded-lg shadow-xs focus:border-neutral-900 dark:focus:border-emerald-500"
              >
                {projects.map(p => (
                  <option key={p.id} value={p.id}>{p.siteName}</option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-neutral-900 dark:bg-emerald-600 hover:bg-neutral-800 dark:hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Website
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded-lg text-xs font-medium text-neutral-700 dark:text-neutral-200 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <div className="px-3 py-2 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs text-neutral-600 dark:text-neutral-300">
              {developer.name}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-2 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded-lg text-xs font-medium text-neutral-700 dark:text-neutral-200 cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </header>

        {/* Navigation Tabs */}
        {activeProject && (
          <nav aria-label="Dashboard sections" className="flex flex-wrap gap-2 mb-6 border-b border-neutral-200 dark:border-neutral-800 pb-3">
            {[
              { id: 'overview', label: 'Overview', icon: Activity },
              { id: 'scoring', label: 'Scoring & Policy', icon: Sliders },
              { id: 'whitelist', label: 'Whitelist', icon: ShieldCheck },
              { id: 'sdk', label: 'API Keys & SDK', icon: KeyRound },
              { id: 'logs', label: 'Audit Logs & IP Check', icon: Search }
            ].map(item => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    active
                      ? 'bg-neutral-900 dark:bg-emerald-600 text-white shadow-sm'
                      : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}

        {!activeProject ? (
          <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-12 text-center">
            <div className="w-12 h-12 rounded-xl bg-neutral-900 dark:bg-emerald-600 text-white flex items-center justify-center mx-auto mb-4 shadow">
              <Shield className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">Welcome to ASTGAT Security Cloud</h2>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-md mx-auto mt-1 mb-5">
              Create your first website project to get an API key, customize anti-alt scoring weights, and integrate the SDK.
            </p>
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-neutral-900 dark:bg-emerald-600 text-white text-xs font-semibold shadow cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create First Website
            </button>
          </div>
        ) : (
          <main>
            {tab === 'overview' && (
              <OverviewTab
                projects={projects}
                activeProject={activeProject}
                setActiveId={setActiveId}
                logs={logs}
                stats={stats}
                total={total}
                passRate={passRate}
                barSeries={barSeries}
                riskSeries={riskSeries}
                riskLabels={riskLabels}
                threatSeries={threatSeries}
                onLaunchTest={handleLaunchTest}
              />
            )}

            {tab === 'scoring' && (
              <ScoringTab
                policyForm={policyForm}
                setPolicyForm={setPolicyForm}
                defaultWeights={defaultWeights}
                onSavePolicy={handleSavePolicy}
                onPurgeExpired={handlePurgeExpired}
              />
            )}

            {tab === 'whitelist' && (
              <WhitelistTab
                whitelist={whitelist}
                wlForm={wlForm}
                setWlForm={setWlForm}
                onAddWhitelist={handleAddWhitelist}
                onRemoveWhitelist={handleRemoveWhitelist}
              />
            )}

            {tab === 'sdk' && (
              <SdkTab
                activeProject={activeProject}
                origin={origin}
                webhookInput={webhookInput}
                setWebhookInput={setWebhookInput}
                onSaveWebhook={handleSaveWebhook}
                onRotateKey={handleRotateKey}
                notify={notify}
              />
            )}

            {tab === 'logs' && (
              <LogsTab
                activeProject={activeProject}
                ipInput={ipInput}
                setIpInput={setIpInput}
                ipResult={ipResult}
                onIpCheck={e => { e.preventDefault(); inspectIpAddress(ipInput); }}
                logs={logs}
                userFilter={userFilter}
                setUserFilter={setUserFilter}
                statusFilter={statusFilter}
                setStatusFilter={setStatusFilter}
                onRefreshLogs={loadProjectLogs}
                onExportCsv={exportLogsCsv}
                onSelectLog={setSelectedLog}
              />
            )}
          </main>
        )}
      </div>

      <NewProjectModal
        open={showNewModal}
        onClose={() => setShowNewModal(false)}
        newProj={newProj}
        setNewProj={setNewProj}
        onSubmit={handleCreateProject}
      />

      <AuditLogModal
        selectedLog={selectedLog}
        onClose={() => setSelectedLog(null)}
        onInspectIp={ip => { setSelectedLog(null); setTab('logs'); inspectIpAddress(ip); }}
        onAddWhitelist={handleAddWhitelist}
        onEraseUser={handleEraseUser}
      />

      <ConfirmDialog
        config={confirmState}
        onClose={() => setConfirmState(null)}
      />

      <ToastRegion
        toast={toast}
        onDismiss={() => setToast(null)}
      />
    </div>
  );
}
