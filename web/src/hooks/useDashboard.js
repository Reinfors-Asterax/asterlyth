// Central state and API actions for the developer dashboard.
// Handles auth session bootstrap, project switching, paginated logs, 7d/30d analytics,
// dirty-state tracking for protection rules, allowlist CRUD, and webhook/account actions.
import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';

const PAGE_SIZE = 50;

async function solveDashboardAuthPow() {
  const ctx = await api('/api/dashboard/auth/challenge');
  if (!ctx?.required || !ctx.challenge || !ctx.powToken) return {};
  const prefix = '0'.repeat(ctx.difficulty || 3);
  const encoder = new TextEncoder();
  let counter = 0;
  while (counter < 2_000_000) {
    const buf = await crypto.subtle.digest('SHA-256', encoder.encode(`${ctx.challenge}:${counter}`));
    const hex = Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
    if (hex.startsWith(prefix)) {
      return { powToken: ctx.powToken, powSolution: String(counter) };
    }
    counter += 1;
  }
  throw new Error('Could not complete security check. Please try again.');
}

export function useDashboard() {
  const [booting, setBooting] = useState(true);
  const [developer, setDeveloper] = useState(null);
  const [defaultWeights, setDefaultWeights] = useState({});
  const [projects, setProjects] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [logs, setLogs] = useState([]);
  const [hasMoreLogs, setHasMoreLogs] = useState(false);
  const [logsLoading, setLogsLoading] = useState(false);
  const [exportingLogs, setExportingLogs] = useState(false);
  const [projectLoading, setProjectLoading] = useState(false);
  const [analytics, setAnalytics] = useState([]);
  const [analyticsDays, setAnalyticsDays] = useState(7);
  const [toast, setToast] = useState(null);

  // Auth state
  const [resetToken, setResetToken] = useState(() => (
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('reset') || '' : ''
  ));
  const [authMode, setAuthMode] = useState(() => {
    if (typeof window === 'undefined') return 'login';
    const params = new URLSearchParams(window.location.search);
    if (params.get('reset')) return 'reset';
    if (window.location.pathname.startsWith('/signup')) return 'register';
    return 'login';
  });
  const [authForm, setAuthForm] = useState(() => {
    const email = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('email') || '' : '';
    return { name: '', email, password: '' };
  });
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authSiteKey, setAuthSiteKey] = useState('');
  const [verificationRequired, setVerificationRequired] = useState(true);
  const [resendingVerification, setResendingVerification] = useState(false);

  // Modals
  const [showNewModal, setShowNewModal] = useState(false);
  const [newProj, setNewProj] = useState({ siteName: '', webhookUrl: '' });
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [secretReveal, setSecretReveal] = useState(null);

  // Scoring & Webhook
  const [policyForm, setPolicyForm] = useState(null);
  const [webhookInput, setWebhookInput] = useState('');
  const [webhookTesting, setWebhookTesting] = useState(false);
  const [webhookTestResult, setWebhookTestResult] = useState(null);

  // Logs, IP check & Whitelist
  const [userFilter, setUserFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [logFilters, setLogFilters] = useState({ minRiskScore: 'all', flag: 'all', from: '', to: '' });
  const [ipInput, setIpInput] = useState('');
  const [ipResult, setIpResult] = useState(null);
  const [selectedLog, setSelectedLog] = useState(null);
  const [whitelist, setWhitelist] = useState([]);
  const [wlForm, setWlForm] = useState({ type: 'ip', value: '', note: '' });

  const activeProject = projects.find(p => p.id === activeId) || null;

  const hasUnsavedPolicy = useMemo(() => {
    if (!activeProject || !policyForm) return false;
    try {
      return JSON.stringify(policyForm) !== JSON.stringify(activeProject.settings || {});
    } catch {
      return false;
    }
  }, [activeProject, policyForm]);

  function notify(message) {
    setToast({ id: Date.now(), message });
  }

  async function loadDashboard() {
    try {
      const [meRes, listRes] = await Promise.allSettled([
        api('/api/dashboard/auth/me'),
        api('/api/dashboard/projects')
      ]);
      if (meRes.status !== 'fulfilled') {
        throw meRes.reason;
      }
      const me = meRes.value;
      const list = listRes.status === 'fulfilled' ? listRes.value : { projects: [] };
      setDeveloper({ ...me.developer, role: me.role, adminUrl: me.adminUrl });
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

  async function loadProjectLogs(projectId, search = '', { status = statusFilter, filters = logFilters, offset = 0, beforeId = null, append = false, silent = false } = {}) {
    if (!projectId) return;
    if (!silent) setLogsLoading(true);
    try {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
      if (beforeId) params.set('beforeId', String(beforeId));
      if (search?.trim()) params.set('search', search.trim());
      if (status && status !== 'all') params.set('status', status);
      if (filters.minRiskScore && filters.minRiskScore !== 'all') params.set('minRiskScore', filters.minRiskScore);
      if (filters.flag && filters.flag !== 'all') params.set('flag', filters.flag);
      if (filters.from) params.set('from', filters.from);
      if (filters.to) params.set('to', filters.to);
      const res = await api(`/api/dashboard/projects/${projectId}/verifications?${params.toString()}`);
      const nextRows = res.verifications || [];
      setLogs(prev => (append ? [...prev, ...nextRows] : nextRows));
      setHasMoreLogs(Boolean(res.hasMore));
      setProjects(prev => prev.map(p => (p.id === projectId ? { ...p, stats: res.stats } : p)));
    } catch (err) {
      if (!silent) notify(err.message);
    } finally {
      if (!silent) setLogsLoading(false);
    }
  }

  async function loadAnalytics(projectId, days = analyticsDays) {
    if (!projectId) return;
    try {
      const res = await api(`/api/dashboard/projects/${projectId}/analytics?days=${days}`);
      setAnalytics(res.series || []);
    } catch {
      setAnalytics([]);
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
    const verifyToken = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('verify') || '' : '';
    if (!verifyToken) {
      loadDashboard();
      return;
    }
    (async () => {
      try {
        await api('/api/dashboard/auth/verify-email', {
          method: 'POST',
          body: JSON.stringify({ token: verifyToken })
        });
        notify('Email verified! You can now create projects and API keys.');
      } catch (err) {
        notify(err.message || 'Verification link is invalid or has expired.');
      } finally {
        if (typeof window !== 'undefined') {
          window.history.replaceState({}, '', '/dashboard');
        }
        await loadDashboard();
      }
    })();
  }, []);

  useEffect(() => {
    if (developer) return;
    api('/api/dashboard/auth/challenge')
      .then(ctx => {
        if (ctx?.siteKey) setAuthSiteKey(ctx.siteKey);
        setVerificationRequired(ctx?.verificationRequired !== false);
      })
      .catch(() => {});
  }, [developer]);

  useEffect(() => {
    if (!activeProject) return;
    setPolicyForm(structuredClone(activeProject.settings || {}));
    setWebhookInput(activeProject.webhookUrl || '');
    setWebhookTestResult(null);
    setProjectLoading(true);
    Promise.all([
      loadProjectLogs(activeProject.id, '', { status: 'all', offset: 0, append: false }),
      loadWhitelist(activeProject.id),
      loadAnalytics(activeProject.id, analyticsDays)
    ]).finally(() => setProjectLoading(false));
  }, [activeId]);

  useEffect(() => {
    if (activeProject) {
      loadAnalytics(activeProject.id, analyticsDays);
    }
  }, [analyticsDays]);

  // Live-refresh overview stats, chart analytics, and activity logs every 5s while tab is visible
  useEffect(() => {
    if (!developer || !activeProject?.id) return;
    const projectId = activeProject.id;

    const refreshLive = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      loadAnalytics(projectId, analyticsDays);
      if (logs.length <= PAGE_SIZE) {
        loadProjectLogs(projectId, userFilter, { status: statusFilter, filters: logFilters, silent: true });
      }
    };

    const timer = setInterval(refreshLive, 5000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshLive();
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }
    return () => {
      clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
    };
  }, [developer?.id, activeProject?.id, analyticsDays, userFilter, statusFilter, logFilters, logs.length]);

  function handleLoadMoreLogs() {
    if (!activeProject || logsLoading || !hasMoreLogs) return;
    loadProjectLogs(activeProject.id, userFilter, { status: statusFilter, filters: logFilters, beforeId: logs.at(-1)?.id, append: true });
  }

  async function handleAddWhitelist({ type, value, note }) {
    if (!activeProject || !value?.trim()) return;
    try {
      const res = await api(`/api/dashboard/projects/${activeProject.id}/whitelist`, {
        method: 'POST',
        body: JSON.stringify({ type, value: value.trim(), note: note?.trim() || '' })
      });
      setWhitelist(prev => [res.entry, ...prev.filter(e => e.id !== res.entry.id)]);
      notify(`Allowlisted ${type}: ${value.trim()}`);
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleRemoveWhitelist(entryId) {
    if (!activeProject) return;
    try {
      await api(`/api/dashboard/projects/${activeProject.id}/whitelist/${entryId}`, { method: 'DELETE' });
      setWhitelist(prev => prev.filter(e => e.id !== entryId));
      notify('Removed from allowlist');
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
          await Promise.all([
            loadProjectLogs(activeProject.id, userFilter, { status: statusFilter }),
            loadAnalytics(activeProject.id, analyticsDays)
          ]);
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
      await Promise.all([
        loadProjectLogs(activeProject.id, userFilter, { status: statusFilter }),
        loadAnalytics(activeProject.id, analyticsDays)
      ]);
      notify(`Purged ${res.deletedCount} expired record(s)`);
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleAuthSubmit(e, { verificationToken = '' } = {}) {
    e.preventDefault();
    if (authLoading) return;
    setAuthLoading(true);
    setAuthError('');
    setAuthNotice('');
    try {
      if (authMode === 'forgot') {
        const pow = await solveDashboardAuthPow();
        const res = await api('/api/dashboard/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email: authForm.email, verificationToken, ...pow })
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

      const pow = await solveDashboardAuthPow();
      const endpoint = authMode === 'login' ? '/api/dashboard/auth/login' : '/api/dashboard/auth/register';
      const fallbackName = authForm.email ? authForm.email.split('@')[0] : 'Developer';
      const res = await api(endpoint, {
        method: 'POST',
        body: JSON.stringify(
          authMode === 'login'
            ? { email: authForm.email, password: authForm.password, ...pow }
            : { ...authForm, name: authForm.name || fallbackName, verificationToken, ...pow }
        )
      });
      if (res?.requiresOtp) {
        setAuthMode('otp');
        setAuthNotice(res.message || 'Enter the 6-digit verification code sent to your email.');
        return;
      }
      const nextParam = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('next') : '';
      if (nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')) {
        window.location.assign(nextParam);
        return;
      }
      await loadDashboard();
    } catch (err) {
      if (authMode === 'login' && (!err.status || err.status === 401 || err.status === 400 || err.status === 404)) {
        setAuthError('Invalid email or password');
      } else {
        setAuthError(err.message);
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleResendVerification() {
    if (resendingVerification) return;
    setResendingVerification(true);
    try {
      const res = await api('/api/dashboard/auth/resend-verification', { method: 'POST' });
      if (res.alreadyVerified && res.developer) {
        setDeveloper(prev => ({ ...prev, ...res.developer }));
      }
      notify(res.message || 'Verification email sent. Please check your inbox.');
    } catch (err) {
      notify(err.message || 'Unable to resend verification email.');
    } finally {
      setResendingVerification(false);
    }
  }

  async function handleLogout() {
    await api('/api/dashboard/auth/logout', { method: 'POST' });
    setDeveloper(null);
    setProjects([]);
  }

  async function openAdminConsole() {
    const adminSecret = window.prompt('Enter administrator secret:');
    if (!adminSecret) return;
    try {
      const result = await api('/api/dashboard/auth/admin-session', {
        method: 'POST',
        body: JSON.stringify({ adminSecret })
      });
      if (result.redirectTo) window.location.assign(result.redirectTo);
    } catch (err) {
      notify(err.message || 'Unable to open operations console.');
    }
  }

  async function handleUpdateProfile(name) {
    try {
      const res = await api('/api/dashboard/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name })
      });
      setDeveloper(res.developer);
      notify('Profile updated');
      return true;
    } catch (err) {
      notify(err.message);
      return false;
    }
  }

  async function handleChangePassword(currentPassword, newPassword) {
    try {
      const res = await api('/api/dashboard/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword })
      });
      setDeveloper(res.developer);
      notify('Password updated');
      return true;
    } catch (err) {
      notify(err.message);
      return false;
    }
  }

  async function handleScheduleAccountDeletion(currentPassword) {
    try {
      const res = await api('/api/dashboard/auth/delete-account', {
        method: 'POST',
        body: JSON.stringify({ currentPassword })
      });
      setDeveloper(res.developer);
      notify('Account scheduled for deletion in 7 days. You can cancel anytime from Account Settings.');
      return true;
    } catch (err) {
      notify(err.message);
      return false;
    }
  }

  async function handleCancelAccountDeletion() {
    try {
      const res = await api('/api/dashboard/auth/cancel-deletion', {
        method: 'POST'
      });
      setDeveloper(res.developer);
      notify('Scheduled account deletion has been cancelled.');
      return true;
    } catch (err) {
      notify(err.message);
      return false;
    }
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
      setSecretReveal({
        title: 'Save Your Secrets Now',
        subtitle: 'These secrets are only shown once. Store them securely before closing this dialog.',
        apiKey: res.project.apiKey,
        webhookSecret: res.project.webhookSecret
      });
      notify('Website project created');
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleUpdateProject({ siteName, status }) {
    if (!activeProject) return false;
    try {
      const res = await api(`/api/dashboard/projects/${activeProject.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ siteName, status })
      });
      setProjects(prev => prev.map(p => (p.id === res.project.id ? res.project : p)));
      notify('Project updated');
      return true;
    } catch (err) {
      notify(err.message);
      return false;
    }
  }

  function handleDeleteProject() {
    if (!activeProject) return;
    const target = activeProject;
    setShowProjectModal(false);
    setConfirmState({
      title: 'Delete Website Project',
      message: `Permanently delete "${target.siteName}", its API keys, allowlist, and all verification logs? This cannot be undone.`,
      confirmLabel: 'Delete Project',
      onConfirm: async () => {
        try {
          await api(`/api/dashboard/projects/${target.id}`, { method: 'DELETE' });
          setProjects(prev => {
            const next = prev.filter(p => p.id !== target.id);
            setActiveId(next[0]?.id || null);
            return next;
          });
          notify(`Deleted ${target.siteName}`);
        } catch (err) {
          notify(err.message);
        }
      }
    });
  }

  async function handleSavePolicy() {
    if (!activeProject || !policyForm) return;
    try {
      const res = await api(`/api/dashboard/projects/${activeProject.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ settings: policyForm })
      });
      setProjects(prev => prev.map(p => (p.id === res.project.id ? res.project : p)));
      setPolicyForm(structuredClone(res.project.settings || {}));
      notify('Protection rules saved');
    } catch (err) {
      notify(err.message);
    }
  }

  function handleDiscardPolicy() {
    if (!activeProject) return;
    setPolicyForm(structuredClone(activeProject.settings || {}));
  }

  async function handleSaveWebhook() {
    if (!activeProject) return;
    try {
      const res = await api(`/api/dashboard/projects/${activeProject.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ webhookUrl: webhookInput.trim() || null })
      });
      setProjects(prev => prev.map(p => (p.id === res.project.id ? res.project : p)));
      setWebhookTestResult(null);
      notify('Webhook URL saved');
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleTestWebhook() {
    if (!activeProject || webhookTesting) return;
    setWebhookTesting(true);
    setWebhookTestResult(null);
    try {
      const res = await api(`/api/dashboard/projects/${activeProject.id}/test-webhook`, {
        method: 'POST'
      });
      setWebhookTestResult(res);
      notify(res.delivered ? `Webhook delivered (HTTP ${res.status})` : 'Webhook test failed');
    } catch (err) {
      notify(err.message);
    } finally {
      setWebhookTesting(false);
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
          setSecretReveal({
            title: 'Save Your New API Key',
            subtitle: 'Your previous API key has been invalidated. This new key is only shown once.',
            apiKey: res.project.apiKey
          });
          notify('API Key rotated');
        } catch (err) {
          notify(err.message);
        }
      }
    });
  }

  function handleRotateWebhookSecret() {
    if (!activeProject) return;
    setConfirmState({
      title: 'Rotate Webhook Secret',
      message: 'Existing webhook signature verification will immediately need the new secret. Continue?',
      confirmLabel: 'Rotate Secret',
      onConfirm: async () => {
        try {
          const res = await api(`/api/dashboard/projects/${activeProject.id}/rotate-webhook-secret`, { method: 'POST' });
          setProjects(prev => prev.map(p => (p.id === res.project.id ? res.project : p)));
          setSecretReveal({
            title: 'Save Your New Webhook Secret',
            subtitle: 'Your previous webhook secret has been invalidated. This new secret is only shown once.',
            webhookSecret: res.project.webhookSecret
          });
          notify('Webhook secret rotated');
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

  async function exportLogsCsv() {
    if (!activeProject || exportingLogs) return;
    setExportingLogs(true);
    try {
      const params = new URLSearchParams();
      if (userFilter.trim()) params.set('search', userFilter.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (logFilters.minRiskScore !== 'all') params.set('minRiskScore', logFilters.minRiskScore);
      if (logFilters.flag !== 'all') params.set('flag', logFilters.flag);
      if (logFilters.from) params.set('from', logFilters.from);
      if (logFilters.to) params.set('to', logFilters.to);
      const qs = params.toString();
      const res = await fetch(`/api/dashboard/projects/${activeProject.id}/verifications/export${qs ? `?${qs}` : ''}`, {
        credentials: 'include'
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Unable to export audit logs');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `asterlyth-logs-${activeProject.siteName.replace(/[^a-z0-9_-]/gi, '-')}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify('Audit logs exported');
    } catch (err) {
      notify(err.message || 'Unable to export audit logs');
    } finally {
      setExportingLogs(false);
    }
  }

  return {
    booting,
    developer,
    defaultWeights,
    projects,
    activeId,
    setActiveId,
    activeProject,
    logs,
    hasMoreLogs,
    logsLoading,
    exportingLogs,
    projectLoading,
    analytics,
    analyticsDays,
    setAnalyticsDays,
    toast,
    setToast,
    notify,
    authMode,
    setAuthMode,
    authForm,
    setAuthForm,
    authError,
    setAuthError,
    authNotice,
    setAuthNotice,
    authLoading,
    authSiteKey,
    verificationRequired,
    resendingVerification,
    handleResendVerification,
    showNewModal,
    setShowNewModal,
    newProj,
    setNewProj,
    showProjectModal,
    setShowProjectModal,
    showAccountModal,
    setShowAccountModal,
    confirmState,
    setConfirmState,
    policyForm,
    setPolicyForm,
    hasUnsavedPolicy,
    webhookInput,
    setWebhookInput,
    webhookTesting,
    webhookTestResult,
    userFilter,
    setUserFilter,
    statusFilter,
    setStatusFilter,
    logFilters,
    setLogFilters,
    ipInput,
    setIpInput,
    ipResult,
    selectedLog,
    setSelectedLog,
    whitelist,
    wlForm,
    setWlForm,
    loadProjectLogs,
    handleLoadMoreLogs,
    handleAddWhitelist,
    handleRemoveWhitelist,
    handleEraseUser,
    handlePurgeExpired,
    handleAuthSubmit,
    openAdminConsole,
    handleLogout,
    handleUpdateProfile,
    handleChangePassword,
    handleScheduleAccountDeletion,
    handleCancelAccountDeletion,
    handleCreateProject,
    handleUpdateProject,
    handleDeleteProject,
    handleSavePolicy,
    handleDiscardPolicy,
    handleSaveWebhook,
    handleTestWebhook,
    handleRotateKey,
    handleRotateWebhookSecret,
    secretReveal,
    setSecretReveal,
    handleLaunchTest,
    inspectIpAddress,
    exportLogsCsv
  };
}
