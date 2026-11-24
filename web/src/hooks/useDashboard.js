import { useEffect, useState } from 'react';
import { api } from '../lib/api';

export function useDashboard() {
  const [booting, setBooting] = useState(true);
  const [developer, setDeveloper] = useState(null);
  const [defaultWeights, setDefaultWeights] = useState({});
  const [projects, setProjects] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [logs, setLogs] = useState([]);
  const [toast, setToast] = useState(null);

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

  // Scoring & Webhook
  const [policyForm, setPolicyForm] = useState(null);
  const [webhookInput, setWebhookInput] = useState('');

  // Logs, IP check & Whitelist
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

  return {
    booting,
    developer,
    defaultWeights,
    projects,
    activeId,
    setActiveId,
    activeProject,
    logs,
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
    showNewModal,
    setShowNewModal,
    newProj,
    setNewProj,
    confirmState,
    setConfirmState,
    policyForm,
    setPolicyForm,
    webhookInput,
    setWebhookInput,
    userFilter,
    setUserFilter,
    statusFilter,
    setStatusFilter,
    ipInput,
    setIpInput,
    ipResult,
    selectedLog,
    setSelectedLog,
    whitelist,
    wlForm,
    setWlForm,
    loadProjectLogs,
    handleAddWhitelist,
    handleRemoveWhitelist,
    handleEraseUser,
    handlePurgeExpired,
    handleAuthSubmit,
    handleLogout,
    handleCreateProject,
    handleSavePolicy,
    handleSaveWebhook,
    handleRotateKey,
    handleLaunchTest,
    inspectIpAddress,
    exportLogsCsv
  };
}
