// Central state and API actions for the developer dashboard.
// Handles auth session bootstrap, project switching, paginated logs, 7d/30d analytics,
// dirty-state tracking for protection rules, allowlist CRUD, and webhook/account actions.
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api';
import { TRANSLATIONS } from '../lib/i18n';

const PAGE_SIZE = 50;
const AUTH_POW_MAX_ITERATIONS = 2_000_000;
const AUTH_POW_TIMEOUT_MS = 60_000;

function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (typeof a !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, key) || !deepEqual(a[key], b[key])) {
      return false;
    }
  }
  return true;
}

async function solvePowMainThread(challenge, difficulty) {
  const prefix = '0'.repeat(difficulty);
  const encoder = new TextEncoder();
  let counter = 0;
  while (counter < AUTH_POW_MAX_ITERATIONS) {
    const buf = await crypto.subtle.digest('SHA-256', encoder.encode(`${challenge}:${counter}`));
    const hex = Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
    if (hex.startsWith(prefix)) return String(counter);
    counter += 1;
    if (counter % 500 === 0) {
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }
  return null;
}

function solvePowInWorker(challenge, difficulty) {
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL?.createObjectURL !== 'function') {
    return solvePowMainThread(challenge, difficulty);
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    let worker = null;
    let workerUrl = null;
    let timeoutId = null;

    const cleanup = () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      if (worker) {
        worker.terminate();
        worker = null;
      }
      if (workerUrl) {
        URL.revokeObjectURL(workerUrl);
        workerUrl = null;
      }
    };

    const finish = (solution) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(solution);
    };

    const fallback = () => {
      if (settled) return;
      cleanup();
      solvePowMainThread(challenge, difficulty).then(
        sol => {
          if (!settled) {
            settled = true;
            resolve(sol);
          }
        },
        err => {
          if (!settled) {
            settled = true;
            reject(err);
          }
        }
      );
    };

    try {
      const workerSource = `
        self.onmessage = async (e) => {
          const { challenge, difficulty, maxIterations } = e.data;
          const encoder = new TextEncoder();
          const fullBytes = Math.floor(difficulty / 2);
          const hasOddNibble = difficulty % 2 === 1;
          let counter = 0;
          while (counter < maxIterations) {
            const buf = await crypto.subtle.digest('SHA-256', encoder.encode(challenge + ':' + counter));
            const u8 = new Uint8Array(buf);
            let match = true;
            for (let b = 0; b < fullBytes; b++) {
              if (u8[b] !== 0) { match = false; break; }
            }
            if (match && hasOddNibble && (u8[fullBytes] & 0xF0) !== 0) match = false;
            if (match) { self.postMessage({ solution: String(counter) }); return; }
            counter += 1;
          }
          self.postMessage({ solution: null });
        };
      `;
      workerUrl = URL.createObjectURL(new Blob([workerSource], { type: 'application/javascript' }));
      worker = new Worker(workerUrl);
      timeoutId = setTimeout(() => finish(null), AUTH_POW_TIMEOUT_MS);
      worker.onmessage = (e) => finish(e.data?.solution ?? null);
      worker.onerror = () => fallback();
      worker.postMessage({ challenge, difficulty, maxIterations: AUTH_POW_MAX_ITERATIONS });
    } catch {
      fallback();
    }
  });
}

async function solveDashboardAuthPow(powFailedMsg = 'Could not complete security check. Please try again.') {
  const ctx = await api('/api/dashboard/auth/challenge');
  if (!ctx?.required || !ctx.challenge || !ctx.powToken) return {};
  const difficulty = Math.max(1, Math.min(5, Number(ctx.difficulty) || 3));
  const powSolution = await solvePowInWorker(ctx.challenge, difficulty);
  if (powSolution === null || powSolution === undefined) {
    throw new Error(powFailedMsg);
  }
  return { powToken: ctx.powToken, powSolution };
}

export function useDashboard({ tab = 'overview', lang = 'en' } = {}) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const dc = t.dashboard || TRANSLATIONS.en.dashboard;
  const ev = t.emailVerification || TRANSLATIONS.en.emailVerification;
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
  const logsLengthRef = useRef(0);
  const projectLoadGenRef = useRef(0);
  const analyticsGenRef = useRef(0);
  logsLengthRef.current = logs.length;
  const liveInFlightRef = useRef(false);

  const hasUnsavedPolicy = useMemo(() => {
    if (!activeProject || !policyForm) return false;
    return !deepEqual(policyForm, activeProject.settings || {});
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

  async function loadProjectLogs(projectId, search = '', { status = statusFilter, filters = logFilters, offset = 0, beforeId = null, append = false, silent = false, signal = undefined, generation = null } = {}) {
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
      const res = await api(`/api/dashboard/projects/${projectId}/verifications?${params.toString()}`, signal ? { signal } : {});
      if (signal?.aborted || (generation !== null && generation !== projectLoadGenRef.current)) return;
      const nextRows = res.verifications || [];
      setLogs(prev => (append ? [...prev, ...nextRows] : nextRows));
      setHasMoreLogs(Boolean(res.hasMore));
      setProjects(prev => prev.map(p => (p.id === projectId ? { ...p, stats: res.stats } : p)));
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted || (generation !== null && generation !== projectLoadGenRef.current)) return;
      if (!silent) notify(err.message);
    } finally {
      if (!silent && !signal?.aborted && (generation === null || generation === projectLoadGenRef.current)) setLogsLoading(false);
    }
  }

  async function loadAnalytics(projectId, days = analyticsDays, { signal = undefined, generation = null } = {}) {
    if (!projectId) return;
    try {
      const res = await api(`/api/dashboard/projects/${projectId}/analytics?days=${days}`, signal ? { signal } : {});
      if (signal?.aborted || (generation !== null && generation !== analyticsGenRef.current)) return;
      setAnalytics(res.series || []);
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted || (generation !== null && generation !== analyticsGenRef.current)) return;
      setAnalytics([]);
    }
  }

  async function loadWhitelist(projectId, { signal = undefined, generation = null } = {}) {
    if (!projectId) return;
    try {
      const res = await api(`/api/dashboard/projects/${projectId}/whitelist`, signal ? { signal } : {});
      if (signal?.aborted || (generation !== null && generation !== projectLoadGenRef.current)) return;
      setWhitelist(res.entries || []);
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted) return;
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
        notify(ev.verifySuccess);
      } catch (err) {
        notify(err.message || ev.verifyInvalid);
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
    if (!activeProject) return undefined;
    const gen = ++projectLoadGenRef.current;
    const analyticsGen = ++analyticsGenRef.current;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const signal = controller?.signal;
    const cleanFilters = { minRiskScore: 'all', flag: 'all', from: '', to: '' };
    setPolicyForm(structuredClone(activeProject.settings || {}));
    setWebhookInput(activeProject.webhookUrl || '');
    setWebhookTestResult(null);
    setUserFilter('');
    setStatusFilter('all');
    setLogFilters(cleanFilters);
    setIpInput('');
    setIpResult(null);
    setSelectedLog(null);
    setProjectLoading(true);
    Promise.all([
      loadProjectLogs(activeProject.id, '', { status: 'all', filters: cleanFilters, offset: 0, append: false, signal, generation: gen }),
      loadWhitelist(activeProject.id, { signal, generation: gen }),
      loadAnalytics(activeProject.id, analyticsDays, { signal, generation: analyticsGen })
    ]).finally(() => {
      if (gen === projectLoadGenRef.current) setProjectLoading(false);
    });
    return () => {
      controller?.abort();
    };
  }, [activeId]);

  useEffect(() => {
    if (!activeProject) return undefined;
    const analyticsGen = ++analyticsGenRef.current;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    loadAnalytics(activeProject.id, analyticsDays, { signal: controller?.signal, generation: analyticsGen });
    return () => {
      controller?.abort();
    };
  }, [analyticsDays]);

  // Live-refresh overview stats, chart analytics, and activity logs every 5s while tab is visible
  useEffect(() => {
    if (!developer || !activeProject?.id) return;
    if (tab !== 'overview' && tab !== 'logs') return;
    const projectId = activeProject.id;
    let controller = null;

    const refreshLive = async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (liveInFlightRef.current) return;
      liveInFlightRef.current = true;
      controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const signal = controller?.signal;
      const projectGen = projectLoadGenRef.current;
      const analyticsGen = analyticsGenRef.current;
      try {
        const tasks = [];
        if (tab === 'overview') {
          tasks.push(loadAnalytics(projectId, analyticsDays, { signal, generation: analyticsGen }));
        }
        if (logsLengthRef.current <= PAGE_SIZE) {
          tasks.push(loadProjectLogs(projectId, userFilter, { status: statusFilter, filters: logFilters, silent: true, signal, generation: projectGen }));
        }
        await Promise.all(tasks);
      } finally {
        liveInFlightRef.current = false;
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
      if (controller) controller.abort();
      liveInFlightRef.current = false;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
    };
  }, [developer?.id, activeProject?.id, tab, analyticsDays, userFilter, statusFilter, logFilters]);

  function handleLoadMoreLogs() {
    if (!activeProject || logsLoading || !hasMoreLogs) return;
    loadProjectLogs(activeProject.id, userFilter, { status: statusFilter, filters: logFilters, beforeId: logs.at(-1)?.id, append: true });
  }

  async function refreshProjectStatus() {
    if (!activeProject?.id) return false;
    const projectId = activeProject.id;
    const projectGen = projectLoadGenRef.current;
    const analyticsGen = analyticsGenRef.current;
    await Promise.all([
      loadProjectLogs(projectId, userFilter, { status: statusFilter, filters: logFilters, silent: true, generation: projectGen }),
      loadAnalytics(projectId, analyticsDays, { generation: analyticsGen })
    ]);
    return true;
  }

  async function handleAddWhitelist({ type, value, note }) {
    if (!activeProject || !value?.trim()) return;
    try {
      const res = await api(`/api/dashboard/projects/${activeProject.id}/whitelist`, {
        method: 'POST',
        body: JSON.stringify({ type, value: value.trim(), note: note?.trim() || '' })
      });
      setWhitelist(prev => [res.entry, ...prev.filter(e => e.id !== res.entry.id)]);
      notify(dc.allowlisted(type, value.trim()));
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleRemoveWhitelist(entryId) {
    if (!activeProject) return;
    try {
      await api(`/api/dashboard/projects/${activeProject.id}/whitelist/${entryId}`, { method: 'DELETE' });
      setWhitelist(prev => prev.filter(e => e.id !== entryId));
      notify(dc.removedAllowlist);
    } catch (err) {
      notify(err.message);
    }
  }

  function handleEraseUser(userId) {
    if (!activeProject || !userId) return;
    setSelectedLog(null);
    setConfirmState({
      title: dc.eraseTitle,
      message: dc.eraseMessage(userId),
      confirmLabel: dc.eraseConfirm,
      onConfirm: async () => {
        try {
          const res = await api(`/api/dashboard/projects/${activeProject.id}/verifications?userId=${encodeURIComponent(userId)}`, {
            method: 'DELETE'
          });
          await Promise.all([
            loadProjectLogs(activeProject.id, userFilter, { status: statusFilter }),
            loadAnalytics(activeProject.id, analyticsDays)
          ]);
          notify(dc.erasedToast(res.deletedCount, userId));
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
      notify(dc.purgedToast(res.deletedCount));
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
        const pow = await solveDashboardAuthPow(dc.powFailed);
        const res = await api('/api/dashboard/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email: authForm.email, verificationToken, ...pow })
        });
        setAuthNotice(res.message || dc.forgotSentFallback);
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
        notify(dc.passwordUpdated);
        return;
      }

      const pow = await solveDashboardAuthPow(dc.powFailed);
      const endpoint = authMode === 'login' ? '/api/dashboard/auth/login' : '/api/dashboard/auth/register';
      const fallbackName = authForm.email ? authForm.email.split('@')[0] : 'Developer';
      await api(endpoint, {
        method: 'POST',
        body: JSON.stringify(
          authMode === 'login'
            ? { email: authForm.email, password: authForm.password, ...pow }
            : { ...authForm, name: authForm.name || fallbackName, verificationToken, ...pow }
        )
      });
      const nextParam = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('next') : '';
      if (nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')) {
        window.location.assign(nextParam);
        return;
      }
      await loadDashboard();
    } catch (err) {
      if (authMode === 'login' && (!err.status || err.status === 401 || err.status === 400 || err.status === 404)) {
        setAuthError(dc.invalidCredentials);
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
      notify(res.message || ev.resendSuccess);
    } catch (err) {
      notify(err.message || dc.resendFailed);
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
    const adminSecret = window.prompt(dc.adminPrompt);
    if (!adminSecret) return;
    try {
      const result = await api('/api/dashboard/auth/admin-session', {
        method: 'POST',
        body: JSON.stringify({ adminSecret })
      });
      if (result.redirectTo) window.location.assign(result.redirectTo);
    } catch (err) {
      notify(err.message || dc.adminOpenFailed);
    }
  }

  async function handleUpdateProfile(name) {
    try {
      const res = await api('/api/dashboard/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name })
      });
      setDeveloper(res.developer);
      notify(dc.profileUpdated);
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
      notify(dc.passwordUpdated);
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
      notify(dc.deletionScheduled);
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
      notify(dc.deletionCancelled);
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
        title: dc.secretsCreateTitle,
        subtitle: dc.secretsCreateSubtitle,
        apiKey: res.project.apiKey,
        webhookSecret: res.project.webhookSecret
      });
      notify(dc.projectCreated);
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
      notify(dc.projectUpdated);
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
      title: dc.deleteProjectTitle,
      message: dc.deleteProjectMessage(target.siteName),
      confirmLabel: dc.deleteProjectConfirm,
      onConfirm: async () => {
        try {
          await api(`/api/dashboard/projects/${target.id}`, { method: 'DELETE' });
          setProjects(prev => {
            const next = prev.filter(p => p.id !== target.id);
            setActiveId(next[0]?.id || null);
            return next;
          });
          notify(dc.deletedProject(target.siteName));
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
      notify(dc.policySaved);
    } catch (err) {
      notify(err.message);
    }
  }

  function syncProject(updatedProject) {
    if (!updatedProject?.id) return;
    setProjects(prev => prev.map(p => (p.id === updatedProject.id ? updatedProject : p)));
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
      notify(dc.webhookSaved);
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
      notify(res.delivered ? dc.webhookDelivered(res.status) : dc.webhookFailed);
    } catch (err) {
      notify(err.message);
    } finally {
      setWebhookTesting(false);
    }
  }

  function handleRotateKey() {
    if (!activeProject) return;
    setConfirmState({
      title: dc.rotateKeyTitle,
      message: dc.rotateKeyMessage,
      confirmLabel: dc.rotateKeyConfirm,
      onConfirm: async () => {
        try {
          const res = await api(`/api/dashboard/projects/${activeProject.id}/rotate-key`, { method: 'POST' });
          setProjects(prev => prev.map(p => (p.id === res.project.id ? res.project : p)));
          setSecretReveal({
            title: dc.newApiKeyTitle,
            subtitle: dc.newApiKeySubtitle,
            apiKey: res.project.apiKey
          });
          notify(dc.apiKeyRotated);
        } catch (err) {
          notify(err.message);
        }
      }
    });
  }

  function handleRotateWebhookSecret() {
    if (!activeProject) return;
    setConfirmState({
      title: dc.rotateWebhookTitle,
      message: dc.rotateWebhookMessage,
      confirmLabel: dc.rotateWebhookConfirm,
      onConfirm: async () => {
        try {
          const res = await api(`/api/dashboard/projects/${activeProject.id}/rotate-webhook-secret`, { method: 'POST' });
          setProjects(prev => prev.map(p => (p.id === res.project.id ? res.project : p)));
          setSecretReveal({
            title: dc.newWebhookTitle,
            subtitle: dc.newWebhookSubtitle,
            webhookSecret: res.project.webhookSecret
          });
          notify(dc.webhookRotated);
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
        throw new Error(data.error || dc.exportFailed);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `asterlyth-logs-${activeProject.siteName.replace(/[^a-z0-9_-]/gi, '-')}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify(dc.logsExported);
    } catch (err) {
      notify(err.message || dc.exportFailed);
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
    refreshProjectStatus,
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
    syncProject,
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
