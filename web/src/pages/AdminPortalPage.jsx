import React, { useCallback, useEffect, useId, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  History,
  KeyRound,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Sun,
  Trash2,
  Users,
  X
} from 'lucide-react';
import { useColorScheme } from '../lib/theme';
import { useLanguage } from '../lib/i18n';
import { CustomSelect } from '../components/ui/CustomSelect';
import { TOS_ENFORCEMENT_REASONS, getEnforcementReasonPayload } from '../lib/enforcementReasons';

function getAdminApiBase() {
  if (typeof window === 'undefined') return '/_asterlyth-ops/api';
  const basePath = window.location.pathname.replace(/\/+$/, '') || '/_asterlyth-ops';
  return `${basePath}/api`;
}

async function adminApiFetch(path, options = {}) {
  const res = await fetch(`${getAdminApiBase()}${path}`, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function formatDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}

export default function AdminPortalPage() {
  const { theme, toggleTheme } = useColorScheme();
  const { t } = useLanguage();
  const aq = t.admin?.abuseQueue || {};
  const searchInputId = useId();
  const reasonInputId = useId();
  const deleteReasonInputId = useId();
  const instantConfirmInputId = useId();

  const [booting, setBooting] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  const [tab, setTab] = useState('accounts');
  const [stats, setStats] = useState(null);
  const [developers, setDevelopers] = useState([]);
  const [totalDevelopers, setTotalDevelopers] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loadingList, setLoadingList] = useState(false);

  const [selectedDevId, setSelectedDevId] = useState(null);
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const [suspendReasonCode, setSuspendReasonCode] = useState('acceptable_use_abuse');
  const [suspendReason, setSuspendReason] = useState('');
  const [deleteReasonCode, setDeleteReasonCode] = useState('severe_policy_breach');
  const [deleteReason, setDeleteReason] = useState('');
  const [silentDelete, setSilentDelete] = useState(false);
  const [showInstantDelete, setShowInstantDelete] = useState(false);
  const [instantConfirmEmail, setInstantConfirmEmail] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const [abuseFlags, setAbuseFlags] = useState([]);
  const [openAbuseCount, setOpenAbuseCount] = useState(0);
  const [loadingAbuse, setLoadingAbuse] = useState(false);
  const [abuseStatusFilter, setAbuseStatusFilter] = useState('open');

  const showNotice = useCallback((type, text) => {
    setFeedback({ type, text });
  }, []);

  const loadOverview = useCallback(async () => {
    const data = await adminApiFetch('/overview');
    setStats(data.stats);
  }, []);

  const loadDevelopers = useCallback(async (opts = {}) => {
    const q = opts.search !== undefined ? opts.search : search;
    const st = opts.status !== undefined ? opts.status : statusFilter;
    setLoadingList(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('search', q.trim());
      if (st && st !== 'all') params.set('status', st);
      params.set('limit', '100');
      const data = await adminApiFetch(`/developers?${params.toString()}`);
      setDevelopers(data.developers || []);
      setTotalDevelopers(Number(data.total || 0));
    } catch (err) {
      if (err.status === 401) {
        setAuthenticated(false);
      } else {
        showNotice('error', err.message);
      }
    } finally {
      setLoadingList(false);
    }
  }, [search, statusFilter, showNotice]);

  const loadAuditLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const data = await adminApiFetch('/audit-logs?limit=100');
      setAuditLogs(data.logs || []);
    } catch (err) {
      if (err.status === 401) {
        setAuthenticated(false);
      } else {
        showNotice('error', err.message);
      }
    } finally {
      setLoadingLogs(false);
    }
  }, [showNotice]);

  const loadAbuseFlags = useCallback(async (statusOverride) => {
    const st = statusOverride !== undefined ? statusOverride : abuseStatusFilter;
    setLoadingAbuse(true);
    try {
      const data = await adminApiFetch(`/abuse-flags?status=${encodeURIComponent(st)}&limit=100`);
      setAbuseFlags(data.flags || []);
      setOpenAbuseCount(Number(data.openCount || 0));
    } catch (err) {
      if (err.status === 401) {
        setAuthenticated(false);
      } else {
        showNotice('error', err.message);
      }
    } finally {
      setLoadingAbuse(false);
    }
  }, [abuseStatusFilter, showNotice]);

  const handleResolveAbuseFlag = useCallback(async (flagId, action) => {
    setActionLoading(true);
    try {
      await adminApiFetch(`/abuse-flags/${flagId}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ action })
      });
      showNotice('success', aq.resolvedSuccess || 'Abuse flag updated.');
      await Promise.all([loadAbuseFlags(), loadOverview(), loadDevelopers()]);
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setActionLoading(false);
    }
  }, [aq.resolvedSuccess, loadAbuseFlags, loadOverview, loadDevelopers, showNotice]);

  const loadDeveloperDetails = useCallback(async (devId) => {
    if (!devId) return;
    setSelectedDevId(devId);
    setLoadingDetails(true);
    setSuspendReason('');
    setDeleteReason('');
    setSilentDelete(false);
    setShowInstantDelete(false);
    setInstantConfirmEmail('');
    try {
      const data = await adminApiFetch(`/developers/${encodeURIComponent(devId)}`);
      setSelectedDetails(data);
    } catch (err) {
      if (err.status === 401) {
        setAuthenticated(false);
      } else {
        showNotice('error', err.message);
      }
    } finally {
      setLoadingDetails(false);
    }
  }, [showNotice]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadOverview(), loadDevelopers(), tab === 'audit' ? loadAuditLogs() : Promise.resolve()]);
    if (selectedDevId) {
      await loadDeveloperDetails(selectedDevId);
    }
  }, [loadOverview, loadDevelopers, loadAuditLogs, loadDeveloperDetails, selectedDevId, tab]);

  useEffect(() => {
    let active = true;
    adminApiFetch('/auth/me')
      .then(() => {
        if (!active) return;
        setAuthenticated(true);
      })
      .catch(() => {
        if (!active) return;
        setAuthenticated(false);
      })
      .finally(() => {
        if (active) setBooting(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    loadOverview().catch(() => {});
    loadDevelopers();
  }, [authenticated, statusFilter, loadOverview, loadDevelopers]);

  useEffect(() => {
    if (authenticated) {
      loadAbuseFlags();
    }
  }, [authenticated, abuseStatusFilter, loadAbuseFlags]);

  useEffect(() => {
    if (authenticated && tab === 'audit') {
      loadAuditLogs();
    }
  }, [authenticated, tab, loadAuditLogs]);

  async function handleLogout() {
    try {
      await adminApiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore
    }
    window.location.assign('/dashboard');
  }

  async function handleSuspendToggle(dev, shouldSuspend) {
    setActionLoading(true);
    setFeedback(null);
    try {
      const endpoint = shouldSuspend
        ? `/developers/${encodeURIComponent(dev.id)}/suspend`
        : `/developers/${encodeURIComponent(dev.id)}/unsuspend`;
      const payload = shouldSuspend
        ? getEnforcementReasonPayload(suspendReasonCode, suspendReason)
        : { reason: suspendReason.trim() };
      await adminApiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      setSuspendReason('');
      showNotice(
        'success',
        shouldSuspend
          ? `Suspended ${dev.email}. Active sessions and API keys are now blocked.`
          : `Restored ${dev.email}. Account access and active API keys are re-enabled.`
      );
      await Promise.all([loadOverview(), loadDevelopers(), loadDeveloperDetails(dev.id)]);
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleKeyStatusToggle(project) {
    const nextStatus = project.status === 'active' ? 'revoked' : 'active';
    setActionLoading(true);
    setFeedback(null);
    try {
      await adminApiFetch(`/keys/${encodeURIComponent(project.id)}/status`, {
        method: 'POST',
        body: JSON.stringify({ status: nextStatus })
      });
      showNotice(
        'success',
        nextStatus === 'revoked'
          ? `Revoked API key for "${project.siteName}".`
          : `Restored API key for "${project.siteName}".`
      );
      await Promise.all([loadOverview(), loadDevelopers(), loadDeveloperDetails(selectedDevId)]);
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleAdminScheduleDeletion(dev) {
    setActionLoading(true);
    setFeedback(null);
    try {
      const payload = getEnforcementReasonPayload(deleteReasonCode, deleteReason);
      const res = await adminApiFetch(`/developers/${encodeURIComponent(dev.id)}/schedule-deletion`, {
        method: 'POST',
        body: JSON.stringify({ ...payload, silent: silentDelete })
      });
      setDeleteReason('');
      const mailNote = res.silent
        ? 'Silent mode — no email sent.'
        : res.emailDelivered
          ? 'Email notification sent via Resend.'
          : 'Email logged to server console (RESEND_API_KEY not configured).';
      showNotice('success', `Scheduled permanent deletion for ${dev.email} in 7 days (non-cancellable by user). ${mailNote}`);
      await Promise.all([loadOverview(), loadDevelopers(), loadDeveloperDetails(dev.id)]);
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleAdminCancelDeletion(dev) {
    setActionLoading(true);
    setFeedback(null);
    try {
      await adminApiFetch(`/developers/${encodeURIComponent(dev.id)}/cancel-deletion`, {
        method: 'POST',
        body: JSON.stringify({ reason: deleteReason.trim() })
      });
      setDeleteReason('');
      showNotice('success', `Cancelled scheduled deletion for ${dev.email}.`);
      await Promise.all([loadOverview(), loadDevelopers(), loadDeveloperDetails(dev.id)]);
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleAdminInstantDelete(e, dev) {
    e.preventDefault();
    if (instantConfirmEmail.trim().toLowerCase() !== dev.email.toLowerCase()) return;
    setActionLoading(true);
    setFeedback(null);
    try {
      const payload = getEnforcementReasonPayload(deleteReasonCode, deleteReason);
      await adminApiFetch(`/developers/${encodeURIComponent(dev.id)}/delete-now`, {
        method: 'POST',
        body: JSON.stringify({
          confirmEmail: instantConfirmEmail.trim(),
          ...payload
        })
      });
      setShowInstantDelete(false);
      setInstantConfirmEmail('');
      setDeleteReason('');
      setSelectedDevId(null);
      setSelectedDetails(null);
      showNotice('success', `Permanently deleted ${dev.email} and all associated projects & logs.`);
      await Promise.all([loadOverview(), loadDevelopers()]);
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setActionLoading(false);
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    loadDevelopers({ search });
  }

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#faf7f2] dark:bg-[#141210] text-[#635b50] dark:text-[#948b7e] text-xs font-mono">
        Verifying session...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#faf7f2] dark:bg-[#141210] text-[#1c1814] dark:text-[#f3ede2] p-4">
        <div className="w-full max-w-sm bg-[#fffdf9] dark:bg-[#1c1916] rounded-[16px] border border-[#1c1814]/12 dark:border-[#f3ede2]/12 shadow-[0_12px_32px_rgba(20,18,16,0.08)] p-7">
          <div className="flex items-center justify-between gap-3 mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-[10px] bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] flex items-center justify-center">
                <Lock className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div>
                <h1 className="font-serif font-normal text-xl leading-none">Operations Console</h1>
                <p className="text-[11px] font-mono text-[#635b50] dark:text-[#948b7e] mt-1">
                  Restricted Administrator Access
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-[8px] border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#211e1a] text-[#574f45] dark:text-[#e7dfd3] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#e0a458]" strokeWidth={1.5} /> : <Moon className="w-4 h-4" strokeWidth={1.5} />}
            </button>
          </div>

          <p className="text-sm text-[#635b50] dark:text-[#b8afa2] mb-4">
            Sign in to your dashboard as usual. Open the operations console only when you choose it from the dashboard.
          </p>
          <a
            href="/dashboard"
            className="w-full h-10 rounded-[10px] bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] text-xs font-medium tracking-wide flex items-center justify-center hover:opacity-92 transition-opacity"
          >
            Return to dashboard
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf7f2] dark:bg-[#141210] text-[#1c1814] dark:text-[#f3ede2]">
      <header className="sticky top-0 z-20 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2]/92 dark:bg-[#141210]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[8px] bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h1 className="font-serif font-normal text-lg leading-none truncate">Asterlyth Operations</h1>
              <p className="text-[11px] font-mono text-[#635b50] dark:text-[#948b7e] truncate">
                Internal Account Governance
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={refreshAll}
              aria-label="Refresh data"
              className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-[8px] border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#1c1916] text-xs text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="h-8 w-8 inline-flex items-center justify-center rounded-[8px] border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#1c1916] text-[#574f45] dark:text-[#e7dfd3] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#e0a458]" strokeWidth={1.5} /> : <Moon className="w-4 h-4" strokeWidth={1.5} />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="h-8 px-3 inline-flex items-center gap-1.5 rounded-[8px] border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#1c1916] text-xs font-medium text-[#b42318] dark:text-[#f87171] hover:bg-[#b42318]/8 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Lock</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {feedback && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-[12px] border text-xs ${
              feedback.type === 'error'
                ? 'bg-[#b42318]/8 dark:bg-[#f87171]/10 border-[#b42318]/20 dark:border-[#f87171]/25 text-[#b42318] dark:text-[#f87171]'
                : 'bg-[#1b6b45]/8 dark:bg-[#4ade80]/10 border-[#1b6b45]/20 dark:border-[#4ade80]/25 text-[#1b6b45] dark:text-[#4ade80]'
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss notice" className="cursor-pointer opacity-70 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* KPI Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Total Accounts', value: stats?.totalDevelopers ?? '—', sub: `${stats?.activeDevelopers ?? 0} active` },
            { label: 'Suspended Accounts', value: stats?.suspendedDevelopers ?? '—', sub: 'Access & keys halted', danger: (stats?.suspendedDevelopers || 0) > 0 },
            { label: 'API Projects', value: stats?.totalProjects ?? '—', sub: `${stats?.activeProjects ?? 0} active · ${stats?.revokedProjects ?? 0} revoked` },
            { label: 'Verifications', value: stats?.totalVerifications ?? '—', sub: `${stats?.blockedVerifications ?? 0} blocked` }
          ].map(card => (
            <div
              key={card.label}
              className="bg-[#fffdf9] dark:bg-[#1c1916] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 rounded-[14px] p-4"
            >
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#635b50] dark:text-[#948b7e]">{card.label}</p>
              <p className={`text-2xl font-serif mt-1 ${card.danger ? 'text-[#b42318] dark:text-[#f87171]' : ''}`}>{card.value}</p>
              <p className="text-[11px] text-[#635b50] dark:text-[#948b7e] mt-1">{card.sub}</p>
            </div>
          ))}
        </section>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10">
          <button
            type="button"
            onClick={() => setTab('accounts')}
            className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 -mb-px transition-colors cursor-pointer ${
              tab === 'accounts'
                ? 'border-[#1c1814] dark:border-[#f3ede2] text-[#1c1814] dark:text-[#f3ede2]'
                : 'border-transparent text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
            }`}
          >
            <Users className="w-3.5 h-3.5" strokeWidth={1.5} />
            Accounts ({totalDevelopers})
          </button>
          <button
            type="button"
            onClick={() => setTab('abuse')}
            className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 -mb-px transition-colors cursor-pointer ${
              tab === 'abuse'
                ? 'border-[#1c1814] dark:border-[#f3ede2] text-[#1c1814] dark:text-[#f3ede2]'
                : 'border-transparent text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" strokeWidth={1.5} />
            {aq.tab || 'Abuse Queue'}
            {openAbuseCount > 0 && (
              <span className="ml-1 px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/25">
                {openAbuseCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 -mb-px transition-colors cursor-pointer ${
              tab === 'audit'
                ? 'border-[#1c1814] dark:border-[#f3ede2] text-[#1c1814] dark:text-[#f3ede2]'
                : 'border-transparent text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
            }`}
          >
            <History className="w-3.5 h-3.5" strokeWidth={1.5} />
            Audit Log
          </button>
        </div>

        {tab === 'abuse' ? (
          <div className="bg-[#fffdf9] dark:bg-[#1c1916] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 rounded-[14px] overflow-hidden">
            <div className="p-4 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold">{aq.title || 'Platform Abuse Review Queue'}</h2>
                <p className="text-xs text-[#635b50] dark:text-[#948b7e] mt-0.5">{aq.subtitle || 'Auto-detected suspicious tenant behavior. Accounts are never auto-suspended; admin review is required.'}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'open', label: aq.statusOpen || 'Open' },
                  { id: 'dismissed', label: aq.statusDismissed || 'Dismissed' },
                  { id: 'throttled', label: aq.statusThrottled || 'Throttled' },
                  { id: 'suspended', label: aq.statusSuspended || 'Suspended' },
                  { id: 'all', label: aq.statusAll || 'All' }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAbuseStatusFilter(opt.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition-colors ${
                      abuseStatusFilter === opt.id
                        ? 'bg-[#1c1814] text-[#f3ede2] dark:bg-[#f3ede2] dark:text-[#1c1814] border-transparent'
                        : 'border-[#1c1814]/15 dark:border-[#f3ede2]/15 text-[#635b50] dark:text-[#948b7e]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            {loadingAbuse ? (
              <div className="p-8 text-center text-xs text-[#635b50] dark:text-[#948b7e]">{aq.loading || 'Loading abuse flags…'}</div>
            ) : abuseFlags.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#635b50] dark:text-[#948b7e]">{aq.empty || 'No abuse flags matching this filter.'}</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#f3ede2]/50 dark:bg-[#141210] text-[11px] text-[#635b50] dark:text-[#948b7e]">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">{aq.developer || 'Developer'}</th>
                      <th className="px-4 py-2.5 font-medium">{aq.project || 'Project'}</th>
                      <th className="px-4 py-2.5 font-medium">{aq.flagType || 'Flag'}</th>
                      <th className="px-4 py-2.5 font-medium">{aq.metrics || 'Evidence & Metrics'}</th>
                      <th className="px-4 py-2.5 font-medium">{aq.status || 'Status'}</th>
                      <th className="px-4 py-2.5 font-medium text-right">{aq.actions || 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1c1814]/10 dark:divide-[#f3ede2]/10">
                    {abuseFlags.map((flag) => (
                      <tr key={flag.id} className="hover:bg-[#f3ede2]/30 dark:hover:bg-[#141210]/40">
                        <td className="px-4 py-3">
                          <div className="font-medium">{flag.developerEmail || flag.developerId}</div>
                          <div className="text-[10px] text-[#635b50] dark:text-[#948b7e]">{formatDate(flag.createdAt)}</div>
                        </td>
                        <td className="px-4 py-3">{flag.projectName || flag.siteId || '—'}</td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-[11px]">{flag.flagType}</span>
                          <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300">
                            {flag.severity}
                          </span>
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          <div className="text-[11px] text-[#635b50] dark:text-[#948b7e] truncate" title={JSON.stringify(flag.evidence)}>
                            {flag.evidence?.reason || JSON.stringify(flag.evidence)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium border border-[#1c1814]/15 dark:border-[#f3ede2]/15">
                            {flag.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {flag.status === 'open' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => handleResolveAbuseFlag(flag.id, 'dismiss')}
                                className="px-2 py-1 rounded border border-[#1c1814]/20 dark:border-[#f3ede2]/20 text-[11px] hover:bg-[#1c1814]/5 cursor-pointer disabled:opacity-50"
                              >
                                {aq.dismiss || 'Dismiss'}
                              </button>
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => handleResolveAbuseFlag(flag.id, 'throttle')}
                                className="px-2 py-1 rounded border border-amber-500/40 text-amber-700 dark:text-amber-300 text-[11px] hover:bg-amber-500/10 cursor-pointer disabled:opacity-50"
                              >
                                {aq.throttle || 'Throttle'}
                              </button>
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => handleResolveAbuseFlag(flag.id, 'suspend')}
                                className="px-2 py-1 rounded bg-red-600 text-white text-[11px] hover:bg-red-700 cursor-pointer disabled:opacity-50"
                              >
                                {aq.suspend || 'Suspend'}
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#635b50] dark:text-[#948b7e]">{flag.resolvedBy || '—'}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : tab === 'accounts' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Accounts List */}
            <div className="lg:col-span-7 bg-[#fffdf9] dark:bg-[#1c1916] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 rounded-[14px] overflow-hidden">
              <div className="p-4 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 flex flex-col sm:flex-row gap-3">
                <form onSubmit={handleSearchSubmit} className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[#635b50] dark:text-[#948b7e] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id={searchInputId}
                    type="search"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search name, email, or account ID..."
                    className="w-full h-9 pl-9 pr-3 rounded-[9px] border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#141210] text-xs focus:outline-none focus:ring-2 focus:ring-[#1c1814]/20 dark:focus:ring-[#f3ede2]/20"
                  />
                </form>
                <div className="inline-flex rounded-[9px] bg-[#f3ede3] dark:bg-[#141210] p-0.5 border border-[#1c1814]/10 dark:border-[#f3ede2]/10">
                  {['all', 'active', 'suspended', 'deleting'].map(st => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-2.5 h-8 rounded-[7px] text-xs capitalize transition-colors cursor-pointer ${
                        statusFilter === st
                          ? 'bg-[#fffdf9] dark:bg-[#26221e] text-[#1c1814] dark:text-[#f3ede2] font-medium shadow-xs'
                          : 'text-[#635b50] dark:text-[#948b7e]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-[#1c1814]/8 dark:divide-[#f3ede2]/8 max-h-[640px] overflow-y-auto">
                {loadingList ? (
                  <div className="p-8 text-center text-xs font-mono text-[#635b50] dark:text-[#948b7e]">Loading accounts...</div>
                ) : developers.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#635b50] dark:text-[#948b7e]">No developer accounts match your filter.</div>
                ) : (
                  developers.map(dev => {
                    const isSelected = selectedDevId === dev.id;
                    const isSuspended = dev.status === 'suspended';
                    return (
                      <button
                        key={dev.id}
                        type="button"
                        onClick={() => loadDeveloperDetails(dev.id)}
                        className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                          isSelected
                            ? 'bg-[#f3ede3]/75 dark:bg-[#26221e]'
                            : 'hover:bg-[#faf7f2] dark:hover:bg-[#211e1a]/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium truncate">{dev.name}</span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono uppercase ${
                                isSuspended
                                  ? 'bg-[#b42318]/12 text-[#b42318] dark:bg-[#f87171]/15 dark:text-[#f87171]'
                                  : 'bg-[#1b6b45]/12 text-[#1b6b45] dark:bg-[#4ade80]/15 dark:text-[#4ade80]'
                              }`}
                            >
                              {isSuspended ? <Ban className="w-2.5 h-2.5" /> : <CheckCircle2 className="w-2.5 h-2.5" />}
                              {isSuspended ? 'Suspended' : 'Active'}
                            </span>
                            {dev.deleteScheduledAt && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-[#d97706]/15 text-[#b45309] dark:bg-[#fbbf24]/15 dark:text-[#fbbf24]">
                                <Trash2 className="w-2.5 h-2.5" />
                                {dev.deleteInitiatedBy === 'admin' ? 'Admin Delete' : 'Deleting'}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] truncate mt-0.5">{dev.email}</p>
                          {isSuspended && dev.suspendedReason && (
                            <p className="text-[11px] text-[#b42318] dark:text-[#f87171] truncate mt-1">
                              Reason: {dev.suspendedReason}
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0 text-[11px] font-mono text-[#635b50] dark:text-[#948b7e]">
                          <div>{dev.projectCount} proj</div>
                          <div>{dev.verificationCount} checks</div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right: Selected Account Inspector */}
            <div className="lg:col-span-5 bg-[#fffdf9] dark:bg-[#1c1916] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 rounded-[14px] p-5">
              {!selectedDevId ? (
                <div className="py-16 text-center text-xs text-[#635b50] dark:text-[#948b7e]">
                  Select a developer account to inspect projects or manage suspension.
                </div>
              ) : loadingDetails || !selectedDetails ? (
                <div className="py-16 text-center text-xs font-mono text-[#635b50] dark:text-[#948b7e]">
                  Loading account details...
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-serif text-xl leading-tight truncate">{selectedDetails.developer.name}</h2>
                      <p className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] break-all mt-0.5">
                        {selectedDetails.developer.email}
                      </p>
                      <p className="text-[11px] font-mono text-[#635b50] dark:text-[#948b7e] mt-1">
                        ID: {selectedDetails.developer.id}
                      </p>
                      <p className="text-[11px] text-[#635b50] dark:text-[#948b7e] mt-0.5">
                        Joined {formatDate(selectedDetails.developer.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono uppercase ${
                        selectedDetails.developer.status === 'suspended'
                          ? 'bg-[#b42318]/12 text-[#b42318] dark:bg-[#f87171]/15 dark:text-[#f87171]'
                          : 'bg-[#1b6b45]/12 text-[#1b6b45] dark:bg-[#4ade80]/15 dark:text-[#4ade80]'
                      }`}
                    >
                      {selectedDetails.developer.status === 'suspended' ? 'Suspended' : 'Active'}
                    </span>
                  </div>

                  {/* Suspension Controls */}
                  <div className="rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#faf7f2] dark:bg-[#141210] p-4 space-y-3">
                    {selectedDetails.developer.status === 'suspended' ? (
                      <>
                        <div className="flex items-start gap-2 text-xs text-[#b42318] dark:text-[#f87171]">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-medium">Account Suspended</p>
                            <p className="text-[11px] opacity-85 mt-0.5">
                              Since {formatDate(selectedDetails.developer.suspendedAt)}
                            </p>
                            {selectedDetails.developer.suspendedReason && (
                              <p className="text-[11px] mt-1">Reason: {selectedDetails.developer.suspendedReason}</p>
                            )}
                          </div>
                        </div>
                        <div>
                          <label htmlFor={reasonInputId} className="block text-[11px] font-medium text-[#574f45] dark:text-[#b8afa2] mb-1">
                            Restore Note (optional, logged in audit trail)
                          </label>
                          <input
                            id={reasonInputId}
                            type="text"
                            value={suspendReason}
                            onChange={e => setSuspendReason(e.target.value)}
                            placeholder="e.g., Compliance review cleared"
                            className="w-full h-9 px-3 rounded-[8px] border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#1c1916] text-xs"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => handleSuspendToggle(selectedDetails.developer, false)}
                          className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-[9px] bg-[#1b6b45] text-white text-xs font-medium hover:opacity-92 disabled:opacity-50 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          {actionLoading ? 'Restoring...' : 'Restore Account Access'}
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="space-y-2">
                          <label htmlFor={reasonInputId} className="block text-[11px] font-medium text-[#574f45] dark:text-[#b8afa2]">
                            Suspension Reason (synced with Terms / Privacy &amp; logged)
                          </label>
                          <CustomSelect
                            value={suspendReasonCode}
                            onChange={setSuspendReasonCode}
                            options={TOS_ENFORCEMENT_REASONS.map(item => ({ value: item.key, label: item.label }))}
                            aria-label="Suspension reason preset"
                          />
                          <input
                            id={reasonInputId}
                            type="text"
                            value={suspendReason}
                            onChange={e => setSuspendReason(e.target.value)}
                            placeholder="Optional detail note (appended to policy reason)"
                            className="w-full h-9 px-3 rounded-[8px] border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#1c1916] text-xs"
                          />
                          <p className="text-[11px] text-[#635b50] dark:text-[#948b7e]">
                            Policy link:{' '}
                            <a
                              href={(TOS_ENFORCEMENT_REASONS.find(r => r.key === suspendReasonCode) || TOS_ENFORCEMENT_REASONS[0]).policyPath}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline hover:text-[#1c1814] dark:hover:text-[#f3ede2]"
                            >
                              {(TOS_ENFORCEMENT_REASONS.find(r => r.key === suspendReasonCode) || TOS_ENFORCEMENT_REASONS[0]).policySection}
                            </a>
                          </p>
                        </div>
                        <p className="text-[11px] text-[#635b50] dark:text-[#948b7e]">
                          Suspending immediately invalidates active dashboard sessions, blocks sign-in, and halts all API &amp; site keys owned by this account.
                        </p>
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => handleSuspendToggle(selectedDetails.developer, true)}
                          className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-[9px] bg-[#b42318] text-white text-xs font-medium hover:opacity-92 disabled:opacity-50 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          {actionLoading ? 'Suspending...' : 'Suspend Account'}
                        </button>
                      </>
                    )}
                  </div>

                  {/* Scheduled Permanent Deletion (7 Days) */}
                  <div className="rounded-[12px] border border-[#b42318]/25 dark:border-[#f87171]/25 bg-[#b42318]/5 dark:bg-[#f87171]/8 p-4 space-y-3">
                    {selectedDetails.developer.deleteScheduledAt ? (
                      <>
                        <div className="flex items-start gap-2 text-xs text-[#b42318] dark:text-[#f87171]">
                          <Trash2 className="w-4 h-4 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-medium">
                              {selectedDetails.developer.deleteInitiatedBy === 'admin'
                                ? 'Mandatory Deletion Scheduled (Admin)'
                                : 'User-Requested Deletion Scheduled'}
                            </p>
                            <p className="text-[11px] opacity-85 mt-0.5">
                              Permanent deletion on {formatDate(selectedDetails.developer.deleteScheduledAt)}
                            </p>
                            {selectedDetails.developer.deleteReason && (
                              <p className="text-[11px] mt-1">Reason: {selectedDetails.developer.deleteReason}</p>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => handleAdminCancelDeletion(selectedDetails.developer)}
                          className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-[9px] border border-[#1c1814]/20 dark:border-[#f3ede2]/20 bg-[#fffdf9] dark:bg-[#1c1916] text-xs font-medium hover:bg-[#f3ede3] dark:hover:bg-[#26221e] disabled:opacity-50 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          {actionLoading ? 'Updating...' : 'Cancel Scheduled Deletion'}
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="space-y-2">
                          <label htmlFor={deleteReasonInputId} className="block text-[11px] font-medium text-[#912018] dark:text-[#fca5a5]">
                            Permanent Deletion Reason {silentDelete ? '(internal / profile notice)' : '(emailed via Resend)'}
                          </label>
                          <CustomSelect
                            value={deleteReasonCode}
                            onChange={setDeleteReasonCode}
                            options={TOS_ENFORCEMENT_REASONS.map(item => ({ value: item.key, label: item.label }))}
                            aria-label="Permanent deletion reason preset"
                          />
                          <input
                            id={deleteReasonInputId}
                            type="text"
                            value={deleteReason}
                            onChange={e => setDeleteReason(e.target.value)}
                            placeholder="Optional detail note (appended to policy reason)"
                            className="w-full h-9 px-3 rounded-[8px] border border-[#b42318]/25 dark:border-[#f87171]/25 bg-[#fffdf9] dark:bg-[#1c1916] text-xs"
                          />
                          <p className="text-[11px] text-[#635b50] dark:text-[#948b7e]">
                            Policy link:{' '}
                            <a
                              href={(TOS_ENFORCEMENT_REASONS.find(r => r.key === deleteReasonCode) || TOS_ENFORCEMENT_REASONS[0]).policyPath}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline hover:text-[#1c1814] dark:hover:text-[#f3ede2]"
                            >
                              {(TOS_ENFORCEMENT_REASONS.find(r => r.key === deleteReasonCode) || TOS_ENFORCEMENT_REASONS[0]).policySection}
                            </a>
                          </p>
                        </div>
                        <label className="flex items-center gap-2 text-xs text-[#574f45] dark:text-[#b8afa2] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={silentDelete}
                            onChange={e => setSilentDelete(e.target.checked)}
                            className="rounded border-[#1c1814]/30 dark:border-[#f3ede2]/30 accent-[#912018] cursor-pointer"
                          />
                          <span>Silent delete (do not send email notification)</span>
                        </label>
                        <p className="text-[11px] text-[#635b50] dark:text-[#948b7e]">
                          {silentDelete
                            ? 'Schedules permanent account & data deletion in 7 days silently without emailing the user. Cannot be cancelled by the user.'
                            : 'Schedules permanent account & data deletion in 7 days. The user is notified by email via Resend and cannot cancel it.'}
                        </p>
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => handleAdminScheduleDeletion(selectedDetails.developer)}
                          className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-[9px] bg-[#912018] text-white text-xs font-medium hover:opacity-92 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {actionLoading ? 'Scheduling...' : silentDelete ? 'Silent Delete (7 Days)' : 'Schedule Deletion (7 Days)'}
                        </button>
                      </>
                    )}

                    <details className="asterlyth-disclosure pt-3 border-t border-[#b42318]/20 dark:border-[#f87171]/20">
                      <summary className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#b42318] dark:text-[#f87171] py-1">
                        <span>Danger Zone</span>
                        <span className="text-[10px] opacity-75">Instant Permanent Delete</span>
                      </summary>
                      <div className="pt-2.5">
                        {!showInstantDelete ? (
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => { setShowInstantDelete(true); setInstantConfirmEmail(''); }}
                            className="w-full h-[38px] inline-flex items-center justify-center gap-1.5 rounded-[8px] border border-[#b42318]/40 dark:border-[#f87171]/40 text-[11px] font-medium text-[#b42318] dark:text-[#f87171] hover:bg-[#b42318]/10 disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            Instant Permanent Delete...
                          </button>
                        ) : (
                          <form onSubmit={e => handleAdminInstantDelete(e, selectedDetails.developer)} className="space-y-2.5">
                            <div className="text-[11px] text-[#912018] dark:text-[#fca5a5] leading-relaxed">
                              <span className="font-semibold">Irreversible action.</span> Immediately wipes this account, all projects, API keys, whitelists, and verification logs with no grace period.
                            </div>
                            <div>
                              <label htmlFor={instantConfirmInputId} className="block text-[11px] font-medium text-[#912018] dark:text-[#fca5a5] mb-1">
                                Type <span className="font-mono select-all">{selectedDetails.developer.email}</span> to confirm
                              </label>
                              <input
                                id={instantConfirmInputId}
                                type="text"
                                autoComplete="off"
                                value={instantConfirmEmail}
                                onChange={e => setInstantConfirmEmail(e.target.value)}
                                placeholder={selectedDetails.developer.email}
                                className="w-full h-[38px] px-3 rounded-[8px] border border-[#b42318]/40 dark:border-[#f87171]/40 bg-[#ffffff] dark:bg-[#141312] text-xs font-mono"
                              />
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => { setShowInstantDelete(false); setInstantConfirmEmail(''); }}
                                className="flex-1 h-[38px] rounded-[8px] border border-[#1c1814]/20 dark:border-[#f3ede2]/20 bg-[#ffffff] dark:bg-[#141312] text-xs font-medium cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={
                                  actionLoading ||
                                  instantConfirmEmail.trim().toLowerCase() !== selectedDetails.developer.email.toLowerCase()
                                }
                                className="flex-1 h-[38px] rounded-[8px] bg-[#b42318] text-white text-xs font-semibold hover:opacity-92 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                              >
                                {actionLoading ? 'Deleting...' : 'Delete Permanently'}
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    </details>
                  </div>

                  {/* Developer Projects / API Keys */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-mono uppercase tracking-wider text-[#635b50] dark:text-[#948b7e] flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5" />
                        Projects ({selectedDetails.projects.length})
                      </h3>
                    </div>

                    {selectedDetails.projects.length === 0 ? (
                      <p className="text-xs text-[#635b50] dark:text-[#948b7e]">No projects created yet.</p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                        {selectedDetails.projects.map(proj => (
                          <div
                            key={proj.id}
                            className="rounded-[10px] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#141210] p-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium truncate">{proj.siteName}</p>
                              <p className="text-[11px] font-mono text-[#635b50] dark:text-[#948b7e] mt-0.5">
                                {proj.verificationCount} checks · {proj.blockedCount} blocked
                              </p>
                              <span
                                className={`inline-block mt-1 text-[10px] font-mono uppercase ${
                                  proj.effectiveStatus === 'active'
                                    ? 'text-[#1b6b45] dark:text-[#4ade80]'
                                    : 'text-[#b42318] dark:text-[#f87171]'
                                }`}
                              >
                                {proj.effectiveStatus === 'suspended_by_account' ? 'Halted (Account Suspended)' : proj.status}
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() => handleKeyStatusToggle(proj)}
                              className="shrink-0 h-7 px-2.5 rounded-[7px] border border-[#1c1814]/18 dark:border-[#f3ede2]/18 bg-[#fffdf9] dark:bg-[#1c1916] text-[11px] font-medium hover:bg-[#f3ede3] dark:hover:bg-[#26221e] disabled:opacity-50 cursor-pointer"
                            >
                              {proj.status === 'active' ? 'Revoke' : 'Restore'}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Audit Log Tab */
          <div className="bg-[#fffdf9] dark:bg-[#1c1916] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 rounded-[14px] overflow-hidden">
            {loadingLogs ? (
              <div className="p-8 text-center text-xs font-mono text-[#635b50] dark:text-[#948b7e]">Loading audit trail...</div>
            ) : auditLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#635b50] dark:text-[#948b7e]">No administrative actions recorded yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#141210] text-[11px] font-mono uppercase text-[#635b50] dark:text-[#948b7e]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Time</th>
                      <th className="py-3 px-4 font-medium">Action</th>
                      <th className="py-3 px-4 font-medium">Target</th>
                      <th className="py-3 px-4 font-medium">Reason</th>
                      <th className="py-3 px-4 font-medium">IP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1c1814]/8 dark:divide-[#f3ede2]/8">
                    {auditLogs.map(log => (
                      <tr key={log.id}>
                        <td className="py-3 px-4 font-mono whitespace-nowrap text-[#635b50] dark:text-[#948b7e]">
                          {formatDate(log.createdAt)}
                        </td>
                        <td className="py-3 px-4 font-mono whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] uppercase ${
                              (log.action.includes('suspend') && !log.action.includes('unsuspend')) || log.action === 'revoke_key' || log.action.startsWith('schedule_deletion') || log.action === 'instant_delete_account'
                                ? 'bg-[#b42318]/12 text-[#b42318] dark:bg-[#f87171]/15 dark:text-[#f87171]'
                                : 'bg-[#1b6b45]/12 text-[#1b6b45] dark:bg-[#4ade80]/15 dark:text-[#4ade80]'
                            }`}
                          >
                            {log.action.replaceAll('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium">{log.targetLabel || log.targetId}</div>
                          <div className="text-[10px] font-mono text-[#635b50] dark:text-[#948b7e]">{log.targetId}</div>
                        </td>
                        <td className="py-3 px-4 text-[#574f45] dark:text-[#b8afa2] max-w-xs truncate">
                          {log.reason || '—'}
                        </td>
                        <td className="py-3 px-4 font-mono text-[#635b50] dark:text-[#948b7e] whitespace-nowrap">
                          {log.ipAddress || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
