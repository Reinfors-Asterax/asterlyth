import React, { useEffect, useState } from 'react';
import {
  Activity, AlertTriangle, CheckCircle2, Copy, Eye, KeyRound, Lock, Moon, Plus,
  RefreshCw, Search, Shield, ShieldAlert, ShieldCheck, Sliders, Sun, Terminal, Trash2, Users, X
} from 'lucide-react';
import { GreenBarChart, GreenLineChart } from './components/Charts';
import { RangeSlider, ThresholdPreview, ToggleSwitch } from './components/PolicyControls';

const WEIGHT_GROUPS = [
  {
    title: 'Identity & Hardware Signals',
    items: [
      { key: 'serverDeviceId', label: 'Signed Device Cookie' },
      { key: 'deviceFingerprint', label: 'Hardware Fingerprint' },
      { key: 'gpuHash', label: 'GPU Signature' },
      { key: 'cpuHash', label: 'CPU / Audio Signature' },
      { key: 'webglAndCpu', label: 'WebGL + CPU Cores' },
      { key: 'gpuAndCpu', label: 'Combined GPU + CPU' },
      { key: 'environmentHash', label: 'Browser Environment' },
      { key: 'mediaCapabilitiesHash', label: 'Media Capabilities' }
    ]
  },
  {
    title: 'Network & IP Signals',
    items: [
      { key: 'recentIp', label: 'Same IP (< 30 min)' },
      { key: 'historicalIp', label: 'Historical IP Match' }
    ]
  },
  {
    title: 'Browser Integrity & Anomalies',
    items: [
      { key: 'browserTamper', label: 'Browser API Tampering' },
      { key: 'osRendererMismatch', label: 'OS / GPU Mismatch' },
      { key: 'platformUaMismatch', label: 'Platform / UA Mismatch' },
      { key: 'softwareGpu', label: 'Software / VM GPU' },
      { key: 'wasmUnavailable', label: 'WASM Restricted' },
      { key: 'canvasRandomized', label: 'Canvas Randomized' }
    ]
  }
];

async function api(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [developer, setDeveloper] = useState(null);
  const [defaultWeights, setDefaultWeights] = useState({});
  const [projects, setProjects] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [logs, setLogs] = useState([]);
  const [tab, setTab] = useState('overview');
  const [toast, setToast] = useState('');
  const [theme, setTheme] = useState(() => (
    localStorage.getItem('astgat_theme') === 'light' ? 'light' : 'dark'
  ));

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('astgat_theme', next);
    document.documentElement.classList.toggle('dark', next === 'dark');
  }

  // Auth state
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [authError, setAuthError] = useState('');

  // New project modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [newProj, setNewProj] = useState({ siteName: '', webhookUrl: '' });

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

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        setShowNewModal(false);
        setSelectedLog(null);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeProject = projects.find(p => p.id === activeId) || null;

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(prev => (prev === msg ? '' : prev)), 3000);
  }

  async function loadDashboard() {
    try {
      const me = await api('/api/dashboard/auth/me');
      setDeveloper(me.developer);
      setDefaultWeights(me.defaultWeights || {});
      const list = await api('/api/dashboard/projects');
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

  async function handleEraseUser(userId) {
    if (!activeProject || !userId) return;
    if (!window.confirm(`Erase all verification records for "${userId}" (GDPR Right to Erasure)?`)) return;
    try {
      const res = await api(`/api/dashboard/projects/${activeProject.id}/verifications?userId=${encodeURIComponent(userId)}`, {
        method: 'DELETE'
      });
      setSelectedLog(null);
      await loadProjectLogs(activeProject.id, userFilter);
      notify(`Erased ${res.deletedCount} record(s) for ${userId}`);
    } catch (err) {
      notify(err.message);
    }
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
    setAuthError('');
    try {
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

  async function handleRotateKey() {
    if (!activeProject || !window.confirm('Rotate API Key? Your previous key will stop working immediately.')) return;
    try {
      const res = await api(`/api/dashboard/projects/${activeProject.id}/rotate-key`, { method: 'POST' });
      setProjects(prev => prev.map(p => (p.id === res.project.id ? res.project : p)));
      notify('API Key rotated');
    } catch (err) {
      notify(err.message);
    }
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

  async function handleIpCheck(e) {
    e.preventDefault();
    await inspectIpAddress(ipInput);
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
      <div className="min-h-screen flex items-center justify-center bg-neutral-100 dark:bg-neutral-950 p-4">
        <div className="w-full max-w-md bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 shadow-md p-7">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-neutral-900 dark:bg-emerald-600 text-white flex items-center justify-center shadow">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">ASTGAT Security Cloud</h1>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">Anti-Alt, Browser Integrity &amp; VPN Detection</p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-700 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-neutral-100 dark:bg-neutral-800 p-1 rounded-lg mb-5">
            <button
              type="button"
              onClick={() => { setAuthMode('login'); setAuthError(''); }}
              className={`py-2 text-xs font-semibold rounded-md transition ${authMode === 'login' ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-sm' : 'text-neutral-500 dark:text-neutral-400'}`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode('register'); setAuthError(''); }}
              className={`py-2 text-xs font-semibold rounded-md transition ${authMode === 'register' ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-sm' : 'text-neutral-500 dark:text-neutral-400'}`}
            >
              Create Account
            </button>
          </div>

          {authError && (
            <div className="mb-4 px-3 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-3.5">
            {authMode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">Developer / Organization</label>
                <input
                  type="text"
                  required
                  value={authForm.name}
                  onChange={e => setAuthForm({ ...authForm, name: e.target.value })}
                  placeholder="Acme Corp"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:border-neutral-900 dark:focus:border-emerald-500"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={authForm.email}
                onChange={e => setAuthForm({ ...authForm, email: e.target.value })}
                placeholder="dev@example.com"
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:border-neutral-900 dark:focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">Password</label>
              <input
                type="password"
                required
                value={authForm.password}
                onChange={e => setAuthForm({ ...authForm, password: e.target.value })}
                placeholder="Minimum 6 characters"
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:border-neutral-900 dark:focus:border-emerald-500"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-neutral-900 dark:bg-emerald-600 hover:bg-neutral-800 dark:hover:bg-emerald-500 text-white text-xs font-semibold uppercase tracking-wider shadow transition cursor-pointer"
            >
              {authMode === 'login' ? 'Sign In' : 'Create Developer Account'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const stats = activeProject?.stats || {};
  const total = stats.total || 0;
  const passRate = total > 0 ? Math.round(((stats.passed || 0) / total) * 100) : 100;

  // Build 7-day / recent bucket series from actual logs for the 3 charts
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
                value={activeId || ''}
                onChange={e => setActiveId(e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-800 rounded-lg shadow-xs focus:outline-none focus:border-neutral-900 dark:focus:border-emerald-500"
              >
                {projects.map(p => (
                  <option key={p.id} value={p.id}>{p.siteName}</option>
                ))}
              </select>
            )}
            <button
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-neutral-900 dark:bg-emerald-600 hover:bg-neutral-800 dark:hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Website
            </button>
            <button
              type="button"
              onClick={toggleTheme}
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
              onClick={handleLogout}
              className="px-3 py-2 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded-lg text-xs font-medium text-neutral-700 dark:text-neutral-200 cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </header>

        {/* Navigation Tabs */}
        {activeProject && (
          <nav className="flex flex-wrap gap-2 mb-6 border-b border-neutral-200 dark:border-neutral-800 pb-3">
            {[
              { id: 'overview', label: 'Overview', icon: Activity },
              { id: 'scoring', label: 'Scoring & Policy', icon: Sliders },
              { id: 'sdk', label: 'API Keys & SDK', icon: KeyRound },
              { id: 'logs', label: 'Audit Logs & IP Check', icon: Search }
            ].map(item => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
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
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-neutral-900 dark:bg-emerald-600 text-white text-xs font-semibold shadow cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create First Website
            </button>
          </div>
        ) : (
          <>
            {/* OVERVIEW TAB (Matches Screenshot Layout) */}
            {tab === 'overview' && (
              <div className="space-y-5">
                {/* 4 KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-4 flex flex-col justify-between">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Total Verifications</p>
                        <p className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 mt-1">{total}</p>
                      </div>
                      <div className="w-11 h-11 rounded-lg bg-neutral-900 dark:bg-neutral-800 text-white flex items-center justify-center shadow-md">
                        <Users className="w-5 h-5" />
                      </div>
                    </div>
                    <p className="text-xs mt-4 text-neutral-500 dark:text-neutral-400">
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{passRate}%</span> clean pass rate
                    </p>
                  </div>

                  <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-4 flex flex-col justify-between">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Clean Passed</p>
                        <p className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 mt-1">{stats.passed || 0}</p>
                      </div>
                      <div className="w-11 h-11 rounded-lg bg-neutral-900 dark:bg-neutral-800 text-white flex items-center justify-center shadow-md">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                    </div>
                    <p className="text-xs mt-4 text-neutral-500 dark:text-neutral-400">
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Verified</span> genuine devices
                    </p>
                  </div>

                  <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-4 flex flex-col justify-between">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Flagged Review</p>
                        <p className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 mt-1">{stats.review || 0}</p>
                      </div>
                      <div className="w-11 h-11 rounded-lg bg-neutral-900 dark:bg-neutral-800 text-white flex items-center justify-center shadow-md">
                        <AlertTriangle className="w-5 h-5" />
                      </div>
                    </div>
                    <p className="text-xs mt-4 text-neutral-500 dark:text-neutral-400">
                      <span className="text-amber-600 dark:text-amber-400 font-semibold">Avg {stats.avgRiskScore || 0}</span> risk score
                    </p>
                  </div>

                  <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-4 flex flex-col justify-between">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Blocked Threats</p>
                        <p className="text-2xl font-bold text-neutral-900 dark:text-neutral-100 mt-1">{stats.blocked || 0}</p>
                      </div>
                      <div className="w-11 h-11 rounded-lg bg-neutral-900 dark:bg-neutral-800 text-white flex items-center justify-center shadow-md">
                        <ShieldAlert className="w-5 h-5" />
                      </div>
                    </div>
                    <p className="text-xs mt-4 text-neutral-500 dark:text-neutral-400">
                      <span className="text-red-600 dark:text-red-400 font-semibold">{stats.vpnCount || 0} VPN</span> • {stats.altCount || 0} Alts
                    </p>
                  </div>
                </div>

                {/* 3 Chart Cards */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <GreenBarChart
                    title="Verification Volume"
                    subtitle="Recent Verification Distribution"
                    footer="Updated just now"
                    data={barSeries}
                    labels={['M', 'T', 'W', 'T', 'F', 'S', 'S']}
                  />
                  <GreenLineChart
                    title="Risk Score Trend"
                    subtitle={`Avg score ${stats.avgRiskScore || 0}/100 across sessions`}
                    footer="Real-time device scoring"
                    data={riskSeries}
                    labels={riskLabels}
                  />
                  <GreenLineChart
                    title="Threat Interceptions"
                    subtitle="Blocked & review severity index"
                    footer="Anti-Alt + VPN Engine"
                    data={threatSeries}
                    labels={riskLabels}
                  />
                </div>

                {/* Bottom Grid: 2/3 Projects Table + 1/3 Events Timeline */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="lg:col-span-2 bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">Protected Websites</h2>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                          <span className="font-semibold text-neutral-700 dark:text-neutral-200">{projects.length} active</span> this month
                        </p>
                      </div>
                      <button
                        onClick={handleLaunchTest}
                        className="px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-emerald-500 cursor-pointer"
                      >
                        Test Verify UI
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-neutral-200 dark:border-neutral-800 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                            <th className="py-2.5 pr-4">Website</th>
                            <th className="py-2.5 pr-4">Checks</th>
                            <th className="py-2.5 pr-4">Blocked</th>
                            <th className="py-2.5 w-44">Pass Rate</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80 text-xs">
                          {projects.map(p => {
                            const ps = p.stats || {};
                            const pTotal = ps.total || 0;
                            const pct = pTotal > 0 ? Math.round(((ps.passed || 0) / pTotal) * 100) : 100;
                            const isSelected = p.id === activeProject.id;
                            return (
                              <tr
                                key={p.id}
                                onClick={() => setActiveId(p.id)}
                                className={`cursor-pointer transition ${isSelected ? 'bg-neutral-50 dark:bg-neutral-800/60' : 'hover:bg-neutral-50/60 dark:hover:bg-neutral-800/40'}`}
                              >
                                <td className="py-3.5 pr-4 font-semibold text-neutral-800 dark:text-neutral-100 flex items-center gap-2.5">
                                  <span className="w-7 h-7 rounded-md bg-neutral-900 dark:bg-neutral-800 text-white text-[11px] font-bold flex items-center justify-center">
                                    {p.siteName.slice(0, 2).toUpperCase()}
                                  </span>
                                  <span>{p.siteName}</span>
                                </td>
                                <td className="py-3.5 pr-4 text-neutral-600 dark:text-neutral-300">{pTotal}</td>
                                <td className="py-3.5 pr-4 text-neutral-600 dark:text-neutral-300">{ps.blocked || 0}</td>
                                <td className="py-3.5">
                                  <div className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 mb-1">{pct}%</div>
                                  <div className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
                                    <div
                                      style={{ width: `${pct}%` }}
                                      className={`h-full rounded-full ${pct >= 70 ? 'bg-emerald-500' : 'bg-sky-500'}`}
                                    />
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Right 1/3: Security Events Timeline */}
                  <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5">
                    <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">Verification Events</h2>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 mb-5">
                      Latest activity for <span className="font-semibold text-neutral-700 dark:text-neutral-200">{activeProject.siteName}</span>
                    </p>

                    {logs.length === 0 ? (
                      <p className="text-xs text-neutral-400 dark:text-neutral-500 py-6 text-center">No verification events recorded yet.</p>
                    ) : (
                      <div className="relative pl-5 space-y-4 before:content-[''] before:absolute before:left-[7px] before:top-1.5 before:bottom-1.5 before:w-px before:bg-neutral-200 dark:before:bg-neutral-800">
                        {logs.slice(0, 6).map(item => {
                          const color =
                            item.status === 'passed'
                              ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60'
                              : item.status === 'review'
                                ? 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60'
                                : 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/60';
                          return (
                            <div key={item.id} className="relative">
                              <span className={`absolute -left-5 top-0.5 w-4 h-4 rounded-full flex items-center justify-center ${color}`}>
                                <CheckCircle2 className="w-3 h-3" />
                              </span>
                              <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-100">
                                {item.user_id} — {item.status.toUpperCase()} ({item.risk_score}/100)
                              </p>
                              <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5">
                                {new Date(item.verified_at).toLocaleString()}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* SCORING & POLICY TAB */}
            {tab === 'scoring' && policyForm && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
                <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5 space-y-5">
                  <div>
                    <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">Security Policies</h2>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Thresholds &amp; automated gatekeeping</p>
                  </div>

                  <div>
                    <ToggleSwitch
                      checked={Boolean(policyForm.blockVpn)}
                      onChange={val => setPolicyForm({ ...policyForm, blockVpn: val })}
                      title="Block VPN / Proxy / Tor"
                      description="Block anonymizing & datacenter IPs"
                    />
                    <ToggleSwitch
                      checked={Boolean(policyForm.requireDesktop)}
                      onChange={val => setPolicyForm({ ...policyForm, requireDesktop: val })}
                      title="Require Desktop Browser"
                      description="Reject mobile & tablet hardware"
                    />
                    <ToggleSwitch
                      checked={Boolean(policyForm.powEnabled)}
                      onChange={val => setPolicyForm({ ...policyForm, powEnabled: val })}
                      title="Proof-of-Work Challenge"
                      description="Require SHA-256 anti-bot PoW"
                    />
                  </div>

                  <div className="space-y-4 pt-1">
                    <div>
                      <div className="flex justify-between items-center text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1.5">
                        <span>PoW Difficulty</span>
                        <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 font-mono text-[11px]">
                          {policyForm.powDifficulty ?? 4} zeroes
                        </span>
                      </div>
                      <RangeSlider
                        min={1}
                        max={5}
                        step={1}
                        value={policyForm.powDifficulty ?? 4}
                        onChange={val => setPolicyForm({ ...policyForm, powDifficulty: val })}
                      />
                    </div>

                    <div>
                      <div className="flex justify-between items-center text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1.5">
                        <span>Review Threshold</span>
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-mono text-[11px]">
                          {policyForm.reviewThreshold ?? 40}/100
                        </span>
                      </div>
                      <RangeSlider
                        min={0}
                        max={100}
                        step={5}
                        value={policyForm.reviewThreshold ?? 40}
                        colorClass="bg-amber-500"
                        borderClass="border-amber-500"
                        onChange={val => setPolicyForm({
                          ...policyForm,
                          reviewThreshold: val,
                          blockThreshold: Math.max(val, policyForm.blockThreshold ?? 70)
                        })}
                      />
                    </div>

                    <div>
                      <div className="flex justify-between items-center text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1.5">
                        <span>Block Threshold</span>
                        <span className="px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 font-mono text-[11px]">
                          {policyForm.blockThreshold ?? 70}/100
                        </span>
                      </div>
                      <RangeSlider
                        min={0}
                        max={100}
                        step={5}
                        value={policyForm.blockThreshold ?? 70}
                        colorClass="bg-red-500"
                        borderClass="border-red-500"
                        onChange={val => setPolicyForm({
                          ...policyForm,
                          blockThreshold: Math.max(val, policyForm.reviewThreshold ?? 40)
                        })}
                      />
                    </div>

                    <ThresholdPreview
                      reviewThreshold={policyForm.reviewThreshold ?? 40}
                      blockThreshold={policyForm.blockThreshold ?? 70}
                    />

                    <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-3">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                        Privacy &amp; Data Retention (GDPR)
                      </div>
                      <ToggleSwitch
                        checked={Boolean(policyForm.maskIpInLogs)}
                        onChange={val => setPolicyForm({ ...policyForm, maskIpInLogs: val })}
                        title="Mask IPs in Audit Logs"
                        description="Truncate last IP octet when storing logs"
                      />
                      <div>
                        <div className="flex justify-between items-center text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1.5">
                          <span>Log Retention Period</span>
                          <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 font-mono text-[11px]">
                            {policyForm.retentionDays ?? 90} days
                          </span>
                        </div>
                        <RangeSlider
                          min={7}
                          max={365}
                          step={1}
                          value={policyForm.retentionDays ?? 90}
                          onChange={val => setPolicyForm({ ...policyForm, retentionDays: val })}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handlePurgeExpired}
                        className="w-full py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        Purge Logs Older Than {policyForm.retentionDays ?? 90} Days
                      </button>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-2 bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-100 dark:border-neutral-800">
                    <div>
                      <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">Risk Scoring Weights</h2>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Fine-tune points added for each hardware &amp; integrity signal</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setPolicyForm({
                          blockVpn: true,
                          requireDesktop: false,
                          powEnabled: true,
                          powDifficulty: 4,
                          reviewThreshold: 40,
                          blockThreshold: 70,
                          weights: { ...defaultWeights }
                        })}
                        className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        Reset Defaults
                      </button>
                      <button
                        onClick={handleSavePolicy}
                        className="px-4 py-1.5 rounded-lg bg-neutral-900 dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-emerald-500 shadow-xs cursor-pointer"
                      >
                        Save Policy &amp; Scoring
                      </button>
                    </div>
                  </div>

                  {WEIGHT_GROUPS.map(group => (
                    <div key={group.title} className="space-y-2.5">
                      <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                        {group.title}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                        {group.items.map(({ key, label }) => {
                          const val = policyForm.weights?.[key] ?? defaultWeights[key] ?? 0;
                          const color = val >= 40 ? 'bg-red-500' : val >= 20 ? 'bg-amber-500' : 'bg-emerald-600';
                          const border = val >= 40 ? 'border-red-500' : val >= 20 ? 'border-amber-500' : 'border-emerald-600';
                          return (
                            <div key={key} className="p-3.5 rounded-xl bg-neutral-50/80 dark:bg-neutral-800/60 border border-neutral-200/70 dark:border-neutral-700/70 hover:border-neutral-300 dark:hover:border-neutral-600 transition">
                              <div className="flex justify-between items-center mb-2.5 gap-2">
                                <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-200">{label}</span>
                                <span className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold ${
                                  val === 0
                                    ? 'bg-neutral-200/70 dark:bg-neutral-700 text-neutral-500 dark:text-neutral-400'
                                    : 'bg-neutral-900 dark:bg-emerald-600 text-white'
                                }`}>
                                  {val} pts
                                </span>
                              </div>
                              <RangeSlider
                                min={0}
                                max={100}
                                step={5}
                                value={val}
                                colorClass={color}
                                borderClass={border}
                                onChange={nextVal => setPolicyForm({
                                  ...policyForm,
                                  weights: { ...(policyForm.weights || {}), [key]: nextVal }
                                })}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* API KEYS & SDK TAB */}
            {tab === 'sdk' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5 space-y-4">
                  <div>
                    <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">API Credentials &amp; Webhook</h2>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Authenticate backend requests and verify webhook payloads</p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">API Key (Secret)</label>
                    <div className="flex gap-2">
                      <input readOnly value={activeProject.apiKey} className="flex-1 px-3 py-2 text-xs font-mono bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 rounded-lg" />
                      <button
                        onClick={() => { navigator.clipboard?.writeText(activeProject.apiKey); notify('API Key copied'); }}
                        className="px-3 py-2 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={handleRotateKey}
                        className="px-3 py-2 border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 rounded-lg text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        Rotate
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">Webhook Secret (HMAC-SHA256)</label>
                    <div className="flex gap-2">
                      <input readOnly value={activeProject.webhookSecret} className="flex-1 px-3 py-2 text-xs font-mono bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 rounded-lg" />
                      <button
                        onClick={() => { navigator.clipboard?.writeText(activeProject.webhookSecret); notify('Webhook secret copied'); }}
                        className="px-3 py-2 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">Webhook URL</label>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={webhookInput}
                        onChange={e => setWebhookInput(e.target.value)}
                        placeholder="https://yourwebsite.com/webhooks/astgat"
                        className="flex-1 px-3 py-2 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
                      />
                      <button
                        onClick={handleSaveWebhook}
                        className="px-4 py-2 bg-neutral-900 dark:bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-emerald-500 cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </div>

                <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
                    <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">SDK Integration</h2>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">1. Backend (Node.js SDK)</p>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(`const { AstgatClient } = require('./sdk/node');\nconst astgat = new AstgatClient({\n  apiKey: '${activeProject.apiKey}',\n  baseUrl: '${origin}'\n});\nconst session = await astgat.createSession({ userId: 'user_123' });`);
                          notify('Node.js snippet copied');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                    </div>
                    <pre className="p-3.5 rounded-lg bg-neutral-900 dark:bg-neutral-950 border border-transparent dark:border-neutral-800 text-neutral-100 text-[11px] overflow-x-auto leading-relaxed">
{`const { AstgatClient } = require('./sdk/node');
const astgat = new AstgatClient({
  apiKey: '${activeProject.apiKey}',
  baseUrl: '${origin}'
});
const session = await astgat.createSession({ userId: 'user_123' });`}
                    </pre>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">2. Frontend (Browser SDK)</p>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(`<script src="${origin}/sdk/astgat.js"></script>\n<script>\n  const res = await AstgatVerify.verify({\n    baseUrl: '${origin}',\n    sessionId: session.sessionId\n  });\n</script>`);
                          notify('Browser snippet copied');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                    </div>
                    <pre className="p-3.5 rounded-lg bg-neutral-900 dark:bg-neutral-950 border border-transparent dark:border-neutral-800 text-neutral-100 text-[11px] overflow-x-auto leading-relaxed">
{`<script src="${origin}/sdk/astgat.js"></script>
<script>
  const res = await AstgatVerify.verify({
    baseUrl: '${origin}',
    sessionId: session.sessionId
  });
</script>`}
                    </pre>
                  </div>
                </div>
              </div>
            )}

            {/* AUDIT LOGS & IP CHECK TAB */}
            {tab === 'logs' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                  <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5">
                    <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">IP Reputation Inspector</h2>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 mb-3">Inspect any IP against the offline MMDB VPN/Proxy/Tor/ASN database.</p>
                    <form onSubmit={handleIpCheck} className="flex gap-2">
                      <input
                        type="text"
                        value={ipInput}
                        onChange={e => setIpInput(e.target.value)}
                        placeholder="e.g. 1.1.1.1 or 8.8.8.8"
                        className="flex-1 px-3 py-2 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 bg-neutral-900 dark:bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-emerald-500 cursor-pointer"
                      >
                        Inspect
                      </button>
                    </form>
                    {ipResult && (
                      <div className="mt-3 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className={`px-2 py-0.5 rounded font-bold uppercase ${
                            ipResult.blocked
                              ? 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                              : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          }`}>
                            {ipResult.blocked ? 'Blocked' : 'Allowed'}
                          </span>
                          {ipResult.offline?.asn && (
                            <span className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-mono">
                              {ipResult.offline.asn}
                            </span>
                          )}
                          {ipResult.offline?.provider && (
                            <span className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                              {ipResult.offline.provider}
                            </span>
                          )}
                          {['vpn', 'proxy', 'tor', 'anonymous', 'hosting', 'cdn'].filter(f => ipResult.offline?.[f]).map(f => (
                            <span key={f} className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-semibold uppercase text-[10px]">
                              {f}
                            </span>
                          ))}
                        </div>
                        <pre className="p-3.5 rounded-lg bg-neutral-900 dark:bg-neutral-950 border border-transparent dark:border-neutral-800 text-neutral-100 text-[11px] overflow-auto max-h-64">
                          {JSON.stringify(ipResult, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>

                  <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">Whitelist Manager</h2>
                      <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-[11px] font-semibold text-neutral-600 dark:text-neutral-300">
                        {whitelist.length} {whitelist.length === 1 ? 'rule' : 'rules'}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 mb-3">
                      Bypass VPN, alt-account, and risk checks for trusted IPs, devices, or users.
                    </p>
                    <form
                      onSubmit={e => {
                        e.preventDefault();
                        handleAddWhitelist(wlForm);
                        setWlForm({ ...wlForm, value: '', note: '' });
                      }}
                      className="grid grid-cols-1 sm:grid-cols-4 gap-2 mb-3"
                    >
                      <select
                        value={wlForm.type}
                        onChange={e => setWlForm({ ...wlForm, type: e.target.value })}
                        className="px-2.5 py-2 text-xs border border-neutral-200 dark:border-neutral-700 rounded-lg bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
                      >
                        <option value="ip">IP Address</option>
                        <option value="device">Device (hw_...)</option>
                        <option value="user">User ID</option>
                      </select>
                      <input
                        type="text"
                        required
                        value={wlForm.value}
                        onChange={e => setWlForm({ ...wlForm, value: e.target.value })}
                        placeholder="Value..."
                        className="px-3 py-2 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
                      />
                      <input
                        type="text"
                        value={wlForm.note}
                        onChange={e => setWlForm({ ...wlForm, note: e.target.value })}
                        placeholder="Note (optional)"
                        className="px-3 py-2 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
                      />
                      <button
                        type="submit"
                        className="px-3 py-2 bg-neutral-900 dark:bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-emerald-500 cursor-pointer"
                      >
                        Add Rule
                      </button>
                    </form>

                    {whitelist.length === 0 ? (
                      <p className="text-xs text-neutral-400 dark:text-neutral-500 py-2">No whitelist rules configured.</p>
                    ) : (
                      <div className="max-h-40 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
                        {whitelist.map(entry => (
                          <div key={entry.id} className="py-2 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-bold uppercase text-[10px] mr-2">
                                {entry.type}
                              </span>
                              <span className="font-mono text-neutral-800 dark:text-neutral-200">{entry.value}</span>
                              {entry.note && <span className="text-neutral-400 dark:text-neutral-500 ml-2">({entry.note})</span>}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveWhitelist(entry.id)}
                              className="text-red-500 hover:text-red-700 dark:hover:text-red-400 p-1 cursor-pointer"
                              title="Remove"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">Verification Audit Logs</h2>
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                        className="px-2.5 py-1.5 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 rounded-lg"
                      >
                        <option value="all">All Statuses</option>
                        <option value="passed">Passed</option>
                        <option value="review">Review</option>
                        <option value="blocked">Blocked</option>
                      </select>
                      <input
                        type="text"
                        value={userFilter}
                        onChange={e => setUserFilter(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') loadProjectLogs(activeProject.id, userFilter); }}
                        placeholder="Filter by User ID..."
                        className="px-3 py-1.5 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
                      />
                      <button
                        onClick={() => loadProjectLogs(activeProject.id, userFilter)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Refresh
                      </button>
                      <button
                        type="button"
                        onClick={() => exportLogsCsv(logs.filter(r => statusFilter === 'all' || r.status === statusFilter))}
                        className="px-3 py-1.5 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        Export CSV
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-neutral-200 dark:border-neutral-800 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                          <th className="py-2.5 pr-4">User ID</th>
                          <th className="py-2.5 pr-4">Status</th>
                          <th className="py-2.5 pr-4">Score</th>
                          <th className="py-2.5 pr-4">Flags</th>
                          <th className="py-2.5 pr-4">IP Address</th>
                          <th className="py-2.5 pr-4">Matched</th>
                          <th className="py-2.5 pr-4">Timestamp</th>
                          <th className="py-2.5 text-right">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                        {logs.filter(r => statusFilter === 'all' || r.status === statusFilter).length === 0 ? (
                          <tr>
                            <td colSpan="8" className="py-8 text-center text-neutral-400 dark:text-neutral-500">No verification records match this filter.</td>
                          </tr>
                        ) : logs.filter(r => statusFilter === 'all' || r.status === statusFilter).map(row => (
                          <tr key={row.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40">
                            <td className="py-3 pr-4 font-mono font-medium text-neutral-800 dark:text-neutral-100">{row.user_id}</td>
                            <td className="py-3 pr-4">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                row.status === 'passed'
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                  : row.status === 'review'
                                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                    : 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300'
                              }`}>
                                {row.status}
                              </span>
                            </td>
                            <td className="py-3 pr-4 font-semibold text-neutral-800 dark:text-neutral-200">{row.risk_score}/100</td>
                            <td className="py-3 pr-4 space-x-1">
                              {row.is_vpn ? <span className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[10px] font-semibold">VPN</span> : null}
                              {row.is_alt ? <span className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[10px] font-semibold">ALT</span> : null}
                              {row.is_mobile ? <span className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[10px] font-semibold">MOBILE</span> : null}
                              {!row.is_vpn && !row.is_alt && !row.is_mobile && <span className="text-neutral-400 dark:text-neutral-500">—</span>}
                            </td>
                            <td className="py-3 pr-4 font-mono text-neutral-600 dark:text-neutral-300">{row.ip_address}</td>
                            <td className="py-3 pr-4 font-mono text-neutral-600 dark:text-neutral-300">{row.matched_user_id || '—'}</td>
                            <td className="py-3 pr-4 text-neutral-400 dark:text-neutral-500">{new Date(row.verified_at).toLocaleString()}</td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setSelectedLog(row)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                Details
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* New Project Modal */}
      {showNewModal && (
        <div className="fixed inset-0 bg-neutral-900/50 dark:bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200 dark:border-neutral-800 shadow-lg w-full max-w-md p-6">
            <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100">New Website Project</h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 mb-4">
              Each website gets an isolated fingerprint database, API key, and scoring policy.
            </p>
            <form onSubmit={handleCreateProject} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">Website / App Name</label>
                <input
                  type="text"
                  required
                  value={newProj.siteName}
                  onChange={e => setNewProj({ ...newProj, siteName: e.target.value })}
                  placeholder="My SaaS App"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">Webhook URL (Optional)</label>
                <input
                  type="url"
                  value={newProj.webhookUrl}
                  onChange={e => setNewProj({ ...newProj, webhookUrl: e.target.value })}
                  placeholder="https://myapp.com/webhooks/astgat"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-3.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-neutral-900 dark:bg-emerald-600 hover:bg-neutral-800 dark:hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Audit Log Detail Modal */}
      {selectedLog && (() => {
        let riskSignals = [];
        let browserSignals = {};
        try { riskSignals = JSON.parse(selectedLog.risk_signals_json || '[]'); } catch {}
        try { browserSignals = JSON.parse(selectedLog.browser_signals_json || '{}'); } catch {}
        return (
          <div className="fixed inset-0 bg-neutral-900/50 dark:bg-black/70 flex items-center justify-center p-4 z-50">
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100">Verification Audit Details</h2>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-mono">{selectedLog.user_id}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200/80 dark:border-neutral-700/80 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-neutral-700 dark:text-neutral-300">Outcome</span>
                  <span className="font-bold uppercase text-neutral-900 dark:text-neutral-100">{selectedLog.status} ({selectedLog.risk_score}/100)</span>
                </div>
                <div className="text-neutral-600 dark:text-neutral-300">{selectedLog.outcome_reason || 'No reason recorded.'}</div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 mb-2">
                  Risk Signal Breakdown
                </h3>
                {riskSignals.length === 0 ? (
                  <p className="text-xs text-neutral-400 dark:text-neutral-500">No risk signals triggered.</p>
                ) : (
                  <div className="space-y-1.5">
                    {riskSignals.map((sig, i) => (
                      <div key={i} className="flex items-center justify-between px-3 py-2 rounded-lg bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200/60 dark:border-neutral-700/60 text-xs">
                        <span className="text-neutral-700 dark:text-neutral-200">{sig.label}</span>
                        <span className="font-mono font-bold text-neutral-900 dark:text-neutral-100">+{sig.points} pts</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 mb-2">
                  Device &amp; Browser Telemetry
                </h3>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200/60 dark:border-neutral-700/60">
                    <div className="text-[10px] text-neutral-400 dark:text-neutral-500">Device Fingerprint</div>
                    <div className="font-mono text-neutral-800 dark:text-neutral-200 truncate">{selectedLog.device_fingerprint}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200/60 dark:border-neutral-700/60">
                    <div className="text-[10px] text-neutral-400 dark:text-neutral-500">IP Address</div>
                    <div className="font-mono text-neutral-800 dark:text-neutral-200">{selectedLog.ip_address}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200/60 dark:border-neutral-700/60">
                    <div className="text-[10px] text-neutral-400 dark:text-neutral-500">Platform / Browser</div>
                    <div className="text-neutral-800 dark:text-neutral-200">{selectedLog.platform || '—'} ({browserSignals.browserFamily || '—'})</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200/60 dark:border-neutral-700/60">
                    <div className="text-[10px] text-neutral-400 dark:text-neutral-500">Screen / CPU Cores</div>
                    <div className="text-neutral-800 dark:text-neutral-200">{selectedLog.screen_res || '—'} • {selectedLog.cpu_cores || 0} cores</div>
                  </div>
                  <div className="col-span-2 p-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200/60 dark:border-neutral-700/60">
                    <div className="text-[10px] text-neutral-400 dark:text-neutral-500">GPU / WebGL Renderer</div>
                    <div className="font-mono text-[11px] text-neutral-800 dark:text-neutral-200 break-all">
                      {browserSignals.webglRenderer || selectedLog.gpu_model || '—'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-neutral-100 dark:border-neutral-800">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const ip = selectedLog.ip_address;
                      setSelectedLog(null);
                      inspectIpAddress(ip);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    Inspect IP
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddWhitelist({ type: 'ip', value: selectedLog.ip_address, note: `From log #${selectedLog.id}` })}
                    className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    Whitelist IP
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddWhitelist({ type: 'device', value: selectedLog.device_fingerprint, note: `From log #${selectedLog.id}` })}
                    className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    Whitelist Device
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddWhitelist({ type: 'user', value: selectedLog.user_id, note: `From log #${selectedLog.id}` })}
                    className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    Whitelist User
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleEraseUser(selectedLog.user_id)}
                  className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                >
                  Erase User Data (GDPR)
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {toast && (
        <div className="fixed bottom-5 right-5 bg-neutral-900 dark:bg-neutral-800 border border-transparent dark:border-neutral-700 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg z-50">
          {toast}
        </div>
      )}
    </div>
  );
}
