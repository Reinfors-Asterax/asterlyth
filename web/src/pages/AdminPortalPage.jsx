import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  History,
  LogOut,
  Moon,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Users,
  X
} from 'lucide-react';
import { useColorScheme } from '../lib/theme';
import { useLanguage } from '../lib/i18n';
import { getEnforcementReasonPayload } from '../lib/enforcementReasons';
import { adminApiFetch } from '../components/admin/adminApi';
import { AdminAuthGate } from '../components/admin/AdminAuthGate';
import { AbuseQueuePanel } from '../components/admin/AbuseQueuePanel';
import { AccountsListPanel } from '../components/admin/AccountsListPanel';
import { DeveloperInspectorPanel } from '../components/admin/DeveloperInspectorPanel';
import { AdminAuditLogPanel } from '../components/admin/AdminAuditLogPanel';
import { AllowlistPanel } from '../components/admin/AllowlistPanel';

export default function AdminPortalPage() {
  const { theme, toggleTheme } = useColorScheme();
  const { t } = useLanguage();
  const aq = t.admin?.abuseQueue || {};
  const al = t.admin?.allowlist || {};
  const ap = t.admin?.portal || {};
  const ac = t.admin?.accounts || {};
  const ai = t.admin?.inspector || {};
  const au = t.admin?.audit || {};
  const ag = t.admin?.gate || {};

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

  const [allowlistEntries, setAllowlistEntries] = useState([]);
  const [loadingAllowlist, setLoadingAllowlist] = useState(false);

  const devListAbortRef = useRef(null);
  const abuseAbortRef = useRef(null);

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
    devListAbortRef.current?.abort();
    const controller = new AbortController();
    devListAbortRef.current = controller;
    setLoadingList(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('search', q.trim());
      if (st && st !== 'all') params.set('status', st);
      params.set('limit', '100');
      const data = await adminApiFetch(`/developers?${params.toString()}`, {
        signal: controller.signal
      });
      setDevelopers(data.developers || []);
      setTotalDevelopers(Number(data.total || 0));
    } catch (err) {
      if (err?.name === 'AbortError') return;
      if (err.status === 401) {
        setAuthenticated(false);
      } else {
        showNotice('error', err.message);
      }
    } finally {
      if (devListAbortRef.current === controller) {
        setLoadingList(false);
      }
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
    abuseAbortRef.current?.abort();
    const controller = new AbortController();
    abuseAbortRef.current = controller;
    setLoadingAbuse(true);
    try {
      const data = await adminApiFetch(`/abuse-flags?status=${encodeURIComponent(st)}&limit=100`, {
        signal: controller.signal
      });
      setAbuseFlags(data.flags || []);
      setOpenAbuseCount(Number(data.openCount || 0));
    } catch (err) {
      if (err?.name === 'AbortError') return;
      if (err.status === 401) {
        setAuthenticated(false);
      } else {
        showNotice('error', err.message);
      }
    } finally {
      if (abuseAbortRef.current === controller) {
        setLoadingAbuse(false);
      }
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

  const loadAllowlist = useCallback(async () => {
    setLoadingAllowlist(true);
    try {
      const data = await adminApiFetch('/allowlist?limit=100');
      setAllowlistEntries(data.entries || []);
    } catch (err) {
      if (err.status === 401) {
        setAuthenticated(false);
      } else {
        showNotice('error', err.message);
      }
    } finally {
      setLoadingAllowlist(false);
    }
  }, [showNotice]);

  const handleWhitelistAbuseFlag = useCallback(async (flagId) => {
    setActionLoading(true);
    try {
      await adminApiFetch(`/abuse-flags/${flagId}/whitelist`, {
        method: 'POST',
        body: JSON.stringify({})
      });
      showNotice('success', aq.whitelistSuccess || 'Marked false positive and added to allowlist.');
      await Promise.all([loadAbuseFlags(), loadAllowlist(), loadOverview(), loadDevelopers()]);
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setActionLoading(false);
    }
  }, [aq.whitelistSuccess, loadAbuseFlags, loadAllowlist, loadOverview, loadDevelopers, showNotice]);

  const handleAddAllowlistEntry = useCallback(async (payload) => {
    setActionLoading(true);
    try {
      await adminApiFetch('/allowlist', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      showNotice('success', al.addedSuccess || 'Allowlist override added.');
      await loadAllowlist();
      return true;
    } catch (err) {
      showNotice('error', err.message);
      return false;
    } finally {
      setActionLoading(false);
    }
  }, [al.addedSuccess, loadAllowlist, showNotice]);

  const handleRemoveAllowlistEntry = useCallback(async (entryId) => {
    setActionLoading(true);
    try {
      await adminApiFetch(`/allowlist/${encodeURIComponent(entryId)}`, {
        method: 'DELETE'
      });
      showNotice('success', al.removedSuccess || 'Allowlist override removed.');
      await loadAllowlist();
    } catch (err) {
      showNotice('error', err.message);
    } finally {
      setActionLoading(false);
    }
  }, [al.removedSuccess, loadAllowlist, showNotice]);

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
      devListAbortRef.current?.abort();
      abuseAbortRef.current?.abort();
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
    if (authenticated && tab === 'allowlist') {
      loadAllowlist();
    }
  }, [authenticated, tab, loadAuditLogs, loadAllowlist]);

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
    return <AdminAuthGate theme={theme} toggleTheme={toggleTheme} copy={ag} />;
  }

  return (
    <div className="min-h-screen bg-[#faf7f2] dark:bg-[#141210] text-[#1c1814] dark:text-[#f3ede2]">
      <header className="sticky top-0 z-20 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2]/92 dark:bg-[#141210]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h1 className="font-serif font-normal text-lg leading-none truncate">{ap.title || 'Asterlyth Operations'}</h1>
              <p className="text-[11px] font-mono text-[#635b50] dark:text-[#948b7e] truncate">
                {ap.subtitle || 'Internal Account Governance'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={refreshAll}
              aria-label={ap.refresh || 'Refresh data'}
              className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#1c1916] text-xs text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span className="hidden sm:inline">{ap.refresh || 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? (ag.lightTheme || 'Switch to light theme') : (ag.darkTheme || 'Switch to dark theme')}
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#1c1916] text-[#574f45] dark:text-[#e7dfd3] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#e0a458]" strokeWidth={1.5} /> : <Moon className="w-4 h-4" strokeWidth={1.5} />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="h-8 px-3 inline-flex items-center gap-1.5 rounded-lg border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#1c1916] text-xs font-medium text-[#b42318] dark:text-[#f87171] hover:bg-[#b42318]/8 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>{ap.signOut || 'Lock'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {feedback && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs ${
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
            { label: ap.statDevelopers || 'Total Accounts', value: stats?.totalDevelopers ?? '—', sub: `${stats?.activeDevelopers ?? 0} ${ap.statActive || 'active'}` },
            { label: ap.statSuspended || 'Suspended Accounts', value: stats?.suspendedDevelopers ?? '—', sub: `${stats?.deletingDevelopers ?? 0} ${ap.statDeleting || 'deleting'}`, danger: (stats?.suspendedDevelopers || 0) > 0 },
            { label: ap.statProjects || 'API Projects', value: stats?.totalProjects ?? '—', sub: `${stats?.activeProjects ?? 0} ${ap.statActive || 'active'} · ${stats?.revokedProjects ?? 0}` },
            { label: ap.statChecks || 'Verifications', value: stats?.totalVerifications ?? '—', sub: `${stats?.blockedVerifications ?? 0}` }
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
            {ap.tabAccounts || 'Accounts'} ({totalDevelopers})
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
            onClick={() => setTab('allowlist')}
            className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 -mb-px transition-colors cursor-pointer ${
              tab === 'allowlist'
                ? 'border-[#1c1814] dark:border-[#f3ede2] text-[#1c1814] dark:text-[#f3ede2]'
                : 'border-transparent text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
            {al.tab || 'Allowlist / False Positives'}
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
            {ap.tabAudit || 'Audit Log'}
          </button>
        </div>

        {tab === 'abuse' ? (
          <AbuseQueuePanel
            aq={aq}
            abuseStatusFilter={abuseStatusFilter}
            setAbuseStatusFilter={setAbuseStatusFilter}
            loadingAbuse={loadingAbuse}
            abuseFlags={abuseFlags}
            actionLoading={actionLoading}
            onResolveAbuseFlag={handleResolveAbuseFlag}
            onWhitelistAbuseFlag={handleWhitelistAbuseFlag}
          />
        ) : tab === 'allowlist' ? (
          <AllowlistPanel
            copy={al}
            entries={allowlistEntries}
            loading={loadingAllowlist}
            actionLoading={actionLoading}
            onAddEntry={handleAddAllowlistEntry}
            onRemoveEntry={handleRemoveAllowlistEntry}
          />
        ) : tab === 'accounts' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <AccountsListPanel
              copy={ac}
              search={search}
              setSearch={setSearch}
              onSearchSubmit={handleSearchSubmit}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              loadingList={loadingList}
              developers={developers}
              selectedDevId={selectedDevId}
              onSelectDeveloper={loadDeveloperDetails}
            />
            <DeveloperInspectorPanel
              copy={ai}
              selectedDevId={selectedDevId}
              loadingDetails={loadingDetails}
              selectedDetails={selectedDetails}
              actionLoading={actionLoading}
              suspendReasonCode={suspendReasonCode}
              setSuspendReasonCode={setSuspendReasonCode}
              suspendReason={suspendReason}
              setSuspendReason={setSuspendReason}
              deleteReasonCode={deleteReasonCode}
              setDeleteReasonCode={setDeleteReasonCode}
              deleteReason={deleteReason}
              setDeleteReason={setDeleteReason}
              silentDelete={silentDelete}
              setSilentDelete={setSilentDelete}
              showInstantDelete={showInstantDelete}
              setShowInstantDelete={setShowInstantDelete}
              instantConfirmEmail={instantConfirmEmail}
              setInstantConfirmEmail={setInstantConfirmEmail}
              onSuspendToggle={handleSuspendToggle}
              onScheduleDeletion={handleAdminScheduleDeletion}
              onCancelDeletion={handleAdminCancelDeletion}
              onInstantDelete={handleAdminInstantDelete}
              onKeyStatusToggle={handleKeyStatusToggle}
            />
          </div>
        ) : (
          <AdminAuditLogPanel copy={au} loadingLogs={loadingLogs} auditLogs={auditLogs} />
        )}
      </main>
    </div>
  );
}
