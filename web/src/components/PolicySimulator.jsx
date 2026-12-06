import React, { useMemo, useState } from 'react';
import { AlertTriangle, Calculator, CheckCircle2, History, ShieldAlert, Sparkles, XCircle } from 'lucide-react';
import { WEIGHT_GROUPS } from '../lib/api';
import { useLanguage } from '../lib/i18n';

const ALL_SIGNALS = WEIGHT_GROUPS.flatMap(g => g.items);

const SCENARIOS = [
  {
    id: 'clean',
    label: 'Clean Visitor',
    labelId: 'Pengunjung Normal',
    signals: []
  },
  {
    id: 'wifi',
    label: 'Shared Wi-Fi',
    labelId: 'Wi-Fi Bersama',
    signals: ['recentIp']
  },
  {
    id: 'stranger-laptop',
    label: 'Same Specs (Stranger)',
    labelId: 'Spek Sama (Orang Lain)',
    signals: ['deviceFingerprint', 'gpuHash', 'cpuHash', 'environmentHash']
  },
  {
    id: 'alt',
    label: 'Alt Account (Same PC)',
    labelId: 'Akun Alt (PC Sama)',
    signals: ['deviceFingerprint', 'gpuHash', 'cpuHash', 'recentIp']
  },
  {
    id: 'bot',
    label: 'Headless Bot / VM',
    labelId: 'Bot Headless / VM',
    signals: ['browserTamper', 'platformUaMismatch', 'softwareGpu', 'wasmUnavailable']
  }
];

const COPY = {
  en: {
    title: 'Rule Simulator & Score Calculator',
    subtitle: 'Check how your rules score real cases, or pick the outcome you want directly.',
    pickScenario: 'Test case:',
    customSignals: 'Or pick signals below to test a custom mix:',
    pass: 'PASS',
    review: 'REVIEW',
    blocked: 'BLOCKED',
    noSignals: 'No signals triggered',
    disabledSignal: 'off',
    wantOutcome: 'Set outcome for this case:',
    makePass: 'Allow (Pass)',
    makeReview: 'Flag (Review)',
    makeBlock: 'Block',
    applyFix: 'Auto-fix',
    saveNow: 'Save Changes',
    warnWifiBlocked: 'A normal user on Shared Wi-Fi would be BLOCKED.',
    warnStrangerBlocked: 'Another user with the same device specs would be BLOCKED.',
    warnAltPasses: 'An Alt Account on the same PC would currently PASS.',
    warnBotPasses: 'A Headless Bot / VM would currently PASS.',
    warnNoRules: 'All detection signals are off. Only VPN or Desktop hard policies will block traffic.',
    healthy: 'Legitimate visitors and shared networks pass, while alts and bots are flagged.'
  },
  id: {
    title: 'Simulator Aturan & Kalkulator Skor',
    subtitle: 'Cek hasil penilaian aturan Anda pada kasus nyata, atau langsung pilih hasil yang diinginkan.',
    pickScenario: 'Coba kasus:',
    customSignals: 'Atau pilih sinyal di bawah untuk simulasi bebas:',
    pass: 'LOLOS',
    review: 'TINJAU',
    blocked: 'DIBLOKIR',
    noSignals: 'Tidak ada sinyal terpicu',
    disabledSignal: 'mati',
    wantOutcome: 'Atur hasil untuk kasus ini:',
    makePass: 'Izinkan (Lolos)',
    makeReview: 'Tandai (Tinjau)',
    makeBlock: 'Blokir',
    applyFix: 'Perbaiki otomatis',
    saveNow: 'Simpan Perubahan',
    warnWifiBlocked: 'Pengguna biasa di Wi-Fi bersama akan DIBLOKIR.',
    warnStrangerBlocked: 'Pengguna lain dengan spek perangkat sama akan DIBLOKIR.',
    warnAltPasses: 'Akun alt di PC yang sama saat ini masih LOLOS.',
    warnBotPasses: 'Bot headless / VM saat ini masih LOLOS.',
    warnNoRules: 'Semua sinyal deteksi sedang mati. Hanya aturan VPN atau Khusus Desktop yang aktif memblokir.',
    healthy: 'Pengguna normal dan jaringan bersama tetap lolos, sementara akun alt dan bot tertangkap.'
  }
};

const INTEGRITY_KEYS = new Set([
  'browserTamper',
  'osRendererMismatch',
  'platformUaMismatch',
  'softwareGpu',
  'wasmUnavailable',
  'canvasRandomized'
]);

const STRONG_LINK_KEYS = new Set(['serverDeviceId', 'recentIp', 'historicalIp']);

export function PolicySimulator({
  lang = 'en',
  activeProjectId,
  policyForm,
  setPolicyForm,
  defaultWeights,
  hasUnsavedPolicy,
  onSavePolicy
}) {
  const { t } = useLanguage();
  const [selectedSignals, setSelectedSignals] = useState(['deviceFingerprint', 'gpuHash', 'cpuHash', 'recentIp']);
  const [activeScenario, setActiveScenario] = useState('alt');
  const [replayLoading, setReplayLoading] = useState(false);
  const [replayResult, setReplayResult] = useState(null);
  const [replayError, setReplayError] = useState('');
  const c = COPY[lang] || COPY.en;
  const isId = lang === 'id';

  const reviewThreshold = policyForm.reviewThreshold ?? 40;
  const blockThreshold = policyForm.blockThreshold ?? 70;
  const capHardwareOnly = policyForm.capHardwareOnly !== false;
  const defaultHwCap = Math.max(0, Math.min(45, blockThreshold - 5));
  const hardwareOnlyCap = policyForm.hardwareOnlyCap !== undefined
    ? Math.max(0, Math.min(blockThreshold - 5, Number(policyForm.hardwareOnlyCap)))
    : defaultHwCap;
  const weights = policyForm.weights || {};

  const getWeight = key => weights[key] ?? defaultWeights[key] ?? 0;

  function evaluateSignals(sigList) {
    const hasStrongLink = sigList.some(k => STRONG_LINK_KEYS.has(k));
    const hasIntegrity = sigList.some(k => INTEGRITY_KEYS.has(k));
    const raw = Math.min(100, sigList.reduce((acc, k) => acc + getWeight(k), 0));
    const shouldCap = capHardwareOnly && !hasStrongLink && !hasIntegrity && raw > hardwareOnlyCap;
    const total = shouldCap ? hardwareOnlyCap : raw;
    const status = total >= blockThreshold ? 'blocked' : total >= reviewThreshold ? 'review' : 'passed';
    return { total, status, capped: shouldCap };
  }

  const { score, outcome, breakdown, capped } = useMemo(() => {
    const items = selectedSignals.map(key => {
      const meta = ALL_SIGNALS.find(s => s.key === key);
      const pts = getWeight(key);
      return {
        key,
        label: isId && meta?.labelId ? meta.labelId : (meta?.label || key),
        points: pts
      };
    });
    const res = evaluateSignals(selectedSignals);
    return { score: res.total, outcome: res.status, breakdown: items, capped: res.capped };
  }, [selectedSignals, weights, defaultWeights, reviewThreshold, blockThreshold, capHardwareOnly, hardwareOnlyCap, isId]);

  const warnings = useMemo(() => {
    const list = [];
    const anyEnabled = ALL_SIGNALS.some(s => getWeight(s.key) > 0);
    if (!anyEnabled) {
      list.push({
        id: 'no-rules',
        message: c.warnNoRules,
        fix: () => setPolicyForm({ ...policyForm, weights: { ...defaultWeights } })
      });
      return list;
    }

    const wifiEval = evaluateSignals(['recentIp']);
    if (wifiEval.status === 'blocked') {
      list.push({
        id: 'wifi-blocked',
        message: c.warnWifiBlocked,
        fix: () => setPolicyForm({
          ...policyForm,
          weights: { ...weights, recentIp: Math.max(5, Math.min(20, blockThreshold - 15)) }
        })
      });
    }

    const strangerEval = evaluateSignals(['deviceFingerprint', 'gpuHash', 'cpuHash', 'environmentHash']);
    if (strangerEval.status === 'blocked') {
      list.push({
        id: 'stranger-blocked',
        message: c.warnStrangerBlocked,
        fix: () => setPolicyForm({ ...policyForm, capHardwareOnly: true })
      });
    }

    const altEval = evaluateSignals(['deviceFingerprint', 'gpuHash', 'cpuHash', 'recentIp']);
    if (altEval.status === 'passed') {
      list.push({
        id: 'alt-passes',
        message: c.warnAltPasses,
        fix: () => setPolicyForm({
          ...policyForm,
          weights: {
            ...weights,
            deviceFingerprint: Math.max(getWeight('deviceFingerprint'), defaultWeights.deviceFingerprint || 45),
            gpuHash: Math.max(getWeight('gpuHash'), defaultWeights.gpuHash || 15),
            cpuHash: Math.max(getWeight('cpuHash'), defaultWeights.cpuHash || 15),
            recentIp: Math.max(getWeight('recentIp'), defaultWeights.recentIp || 20)
          }
        })
      });
    }

    const botEval = evaluateSignals(['browserTamper', 'platformUaMismatch', 'softwareGpu', 'wasmUnavailable']);
    if (botEval.status === 'passed') {
      list.push({
        id: 'bot-passes',
        message: c.warnBotPasses,
        fix: () => setPolicyForm({
          ...policyForm,
          weights: {
            ...weights,
            browserTamper: Math.max(getWeight('browserTamper'), defaultWeights.browserTamper || 25),
            platformUaMismatch: Math.max(getWeight('platformUaMismatch'), defaultWeights.platformUaMismatch || 20),
            softwareGpu: Math.max(getWeight('softwareGpu'), defaultWeights.softwareGpu || 5),
            wasmUnavailable: Math.max(getWeight('wasmUnavailable'), defaultWeights.wasmUnavailable || 5)
          }
        })
      });
    }

    return list;
  }, [weights, defaultWeights, reviewThreshold, blockThreshold, capHardwareOnly, c, policyForm]);

  function applyDesiredOutcome(target) {
    if (!selectedSignals.length || !setPolicyForm) return;
    const nextWeights = { ...weights };
    const hasStrongLink = selectedSignals.some(k => STRONG_LINK_KEYS.has(k));
    const hasIntegrity = selectedSignals.some(k => INTEGRITY_KEYS.has(k));
    const isHardwareOnlyCase = !hasStrongLink && !hasIntegrity;

    // For hardware-only cases (like "Same Specs (Stranger)"), adjust the hardware-only cap
    // instead of lowering hardware weights, so Alt Account (Same PC) detection stays strong.
    if (isHardwareOnlyCase) {
      if (target === 'passed') {
        setPolicyForm({
          ...policyForm,
          capHardwareOnly: true,
          hardwareOnlyCap: Math.max(0, reviewThreshold - 5)
        });
        return;
      }
      if (target === 'review') {
        const midReview = Math.min(blockThreshold - 5, Math.max(reviewThreshold, Math.round((reviewThreshold + blockThreshold) / 2)));
        setPolicyForm({
          ...policyForm,
          capHardwareOnly: true,
          hardwareOnlyCap: Math.max(reviewThreshold, midReview)
        });
        return;
      }
    }

    let nextCapHardwareOnly = capHardwareOnly;
    let targetPoints = 0;
    if (target === 'passed') {
      targetPoints = Math.max(0, reviewThreshold - 5);
    } else if (target === 'review') {
      targetPoints = Math.min(blockThreshold - 5, Math.max(reviewThreshold, Math.round((reviewThreshold + blockThreshold) / 2)));
      if (targetPoints < reviewThreshold) targetPoints = reviewThreshold;
    } else {
      targetPoints = Math.min(100, blockThreshold + 5);
      if (isHardwareOnlyCase) {
        nextCapHardwareOnly = false;
      }
    }

    const count = selectedSignals.length;
    const perSignal = Math.max(0, Math.min(100, Math.ceil(targetPoints / count / 5) * 5));
    const floorPerSignal = Math.max(0, Math.min(100, Math.floor(targetPoints / count / 5) * 5));

    if (target === 'passed') {
      for (const k of selectedSignals) nextWeights[k] = floorPerSignal;
    } else if (target === 'review') {
      for (const k of selectedSignals) nextWeights[k] = perSignal;
      let sum = selectedSignals.reduce((s, k) => s + nextWeights[k], 0);
      let idx = selectedSignals.length - 1;
      while (sum >= blockThreshold && idx >= 0) {
        const k = selectedSignals[idx];
        const reduced = Math.max(0, nextWeights[k] - 5);
        sum -= (nextWeights[k] - reduced);
        nextWeights[k] = reduced;
        idx -= 1;
      }
    } else {
      for (const k of selectedSignals) nextWeights[k] = Math.max(5, perSignal);
    }

    setPolicyForm({
      ...policyForm,
      capHardwareOnly: nextCapHardwareOnly,
      weights: nextWeights
    });
  }

  function selectScenario(scenario) {
    setActiveScenario(scenario.id);
    setSelectedSignals(scenario.signals);
  }

  function toggleSignal(key) {
    setActiveScenario('custom');
    setSelectedSignals(prev => (
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    ));
  }

  async function handleReplay24h() {
    if (!activeProjectId) return;
    setReplayLoading(true);
    setReplayError('');
    try {
      const res = await fetch(`/api/dashboard/projects/${activeProjectId}/replay-24h`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          reviewThreshold,
          blockThreshold
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || t('replay24h.error'));
      }
      setReplayResult(data);
    } catch (err) {
      setReplayError(err.message || t('replay24h.error'));
    } finally {
      setReplayLoading(false);
    }
  }

  const badgeStyle = outcome === 'blocked'
    ? 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30'
    : outcome === 'review'
      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30'
      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30';

  const barColor = outcome === 'blocked'
    ? 'bg-red-500'
    : outcome === 'review'
      ? 'bg-amber-500'
      : 'bg-emerald-500';

  const OutcomeIcon = outcome === 'blocked' ? XCircle : outcome === 'review' ? ShieldAlert : CheckCircle2;
  const outcomeText = outcome === 'blocked' ? c.blocked : outcome === 'review' ? c.review : c.pass;

  return (
    <section className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="w-7 h-7 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-center shrink-0 mt-0.5">
            <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{c.title}</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{c.subtitle}</p>
          </div>
        </div>

        {/* Live Outcome Badge */}
        <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs font-semibold tabular-nums ${badgeStyle}`}>
          <OutcomeIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{outcomeText}</span>
          <span className="font-mono">{score}/100</span>
        </div>
      </div>

      {/* Scenario Quick-Tests */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mr-1">{c.pickScenario}</span>
        {SCENARIOS.map(sc => {
          const isCurrent = activeScenario === sc.id;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => selectScenario(sc)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
                isCurrent
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
                  : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800'
              }`}
            >
              {isId ? sc.labelId : sc.label}
            </button>
          );
        })}
      </div>

      {/* Score Meter with Threshold Markers */}
      <div className="space-y-1.5">
        <div className="relative h-2.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
          <div
            className={`h-full transition-all duration-200 ${barColor}`}
            style={{ width: `${score}%` }}
          />
          <div
            title={`Review: ${reviewThreshold}`}
            className="absolute top-0 bottom-0 w-0.5 bg-amber-500/90"
            style={{ left: `${reviewThreshold}%` }}
          />
          <div
            title={`Block: ${blockThreshold}`}
            className="absolute top-0 bottom-0 w-0.5 bg-red-500/90"
            style={{ left: `${blockThreshold}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="flex flex-wrap items-center gap-1.5">
            {breakdown.length === 0 ? (
              <span>{c.noSignals}</span>
            ) : (
              breakdown.map(item => (
                <span
                  key={item.key}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800/90 text-xs font-mono text-zinc-700 dark:text-zinc-300"
                >
                  {item.label}: {item.points > 0 ? `+${item.points}` : c.disabledSignal}
                </span>
              ))
            )}
          </div>
          <span className="font-mono text-xs tabular-nums shrink-0">
            {capped ? (isId ? `Dibatasi maks ${hardwareOnlyCap} · ` : `Capped at ${hardwareOnlyCap} · `) : ''}
            Review {reviewThreshold} · Block {blockThreshold}
          </span>
        </div>
      </div>

      {/* Apply Target Outcome Directly from Calculator */}
      {selectedSignals.length > 0 && setPolicyForm && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 mr-1">
              <Sparkles className="w-3 h-3 text-emerald-500" aria-hidden="true" />
              {c.wantOutcome}
            </span>
            <button
              type="button"
              onClick={() => applyDesiredOutcome('passed')}
              disabled={outcome === 'passed'}
              className="px-2 py-1 rounded text-xs font-medium border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-40 disabled:cursor-default cursor-pointer"
            >
              {c.makePass}
            </button>
            <button
              type="button"
              onClick={() => applyDesiredOutcome('review')}
              disabled={outcome === 'review'}
              className="px-2 py-1 rounded text-xs font-medium border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 disabled:opacity-40 disabled:cursor-default cursor-pointer"
            >
              {c.makeReview}
            </button>
            <button
              type="button"
              onClick={() => applyDesiredOutcome('blocked')}
              disabled={outcome === 'blocked'}
              className="px-2 py-1 rounded text-xs font-medium border border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300 hover:bg-red-500/20 disabled:opacity-40 disabled:cursor-default cursor-pointer"
            >
              {c.makeBlock}
            </button>
          </div>
          {hasUnsavedPolicy && onSavePolicy && (
            <button
              type="button"
              onClick={onSavePolicy}
              className="px-2.5 py-1 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-white cursor-pointer"
            >
              {c.saveNow}
            </button>
          )}
        </div>
      )}

      {/* Clickable Signal Pills for Custom Mix-and-Match */}
      <div className="pt-2 border-t border-zinc-200/70 dark:border-zinc-800/80 space-y-2">
        <div className="text-xs text-zinc-500 dark:text-zinc-400">{c.customSignals}</div>
        <div className="flex flex-wrap gap-1.5">
          {ALL_SIGNALS.map(sig => {
            const active = selectedSignals.includes(sig.key);
            const pts = getWeight(sig.key);
            const label = isId && sig.labelId ? sig.labelId : sig.label;
            return (
              <button
                key={sig.key}
                type="button"
                onClick={() => toggleSignal(sig.key)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs border cursor-pointer transition-colors ${
                  active
                    ? 'bg-zinc-900 dark:bg-emerald-500/20 text-white dark:text-emerald-200 border-zinc-900 dark:border-emerald-500/40 font-medium'
                    : 'bg-zinc-50 dark:bg-zinc-950/60 text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <span>{label}</span>
                <span className="font-mono text-xs opacity-75">
                  {pts > 0 ? `+${pts}` : '0'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Historical 24h Traffic Replay */}
      {activeProjectId && (
        <div className="pt-3 border-t border-zinc-200/70 dark:border-zinc-800/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[#1c1814] dark:text-[#f3ede2]">
                {t('replay24h.title')}
              </div>
              <div className="text-xs text-[#635b50] dark:text-[#948b7e] mt-0.5">
                {t('replay24h.subtitle')}
              </div>
            </div>
            <button
              type="button"
              disabled={replayLoading}
              onClick={handleReplay24h}
              className="inline-flex items-center gap-1.5 min-h-8 px-3 py-1.5 rounded-lg border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#211e1a] text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
            >
              <History className={`w-3.5 h-3.5 ${replayLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{replayLoading ? t('replay24h.running') : t('replay24h.button')}</span>
            </button>
          </div>

          {replayError && (
            <div role="alert" className="px-3 py-2 rounded-lg bg-[#b91c1c]/10 border border-[#b91c1c]/25 text-xs text-[#b91c1c] dark:text-[#ff8585]">
              {replayError}
            </div>
          )}

          {replayResult && (
            <div className="rounded-lg border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#faf7f2] dark:bg-[#141210] p-3.5 space-y-2.5">
              {replayResult.totalEvaluated === 0 ? (
                <div className="text-xs text-[#635b50] dark:text-[#948b7e]">
                  {t('replay24h.empty')}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-md bg-[#fffdf9] dark:bg-[#1c1916] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 p-2.5">
                    <div className="text-[11px] text-[#635b50] dark:text-[#948b7e]">{t('replay24h.totalEvaluated')}</div>
                    <div className="text-base font-semibold font-mono tabular-nums text-[#1c1814] dark:text-[#f3ede2] mt-0.5">
                      {replayResult.totalEvaluated}
                    </div>
                  </div>
                  <div className="rounded-md bg-[#fffdf9] dark:bg-[#1c1916] border border-[#b91c1c]/20 dark:border-[#e5484d]/25 p-2.5">
                    <div className="text-[11px] text-[#b91c1c] dark:text-[#ff8585]">{t('replay24h.newlyBlocked')}</div>
                    <div className="text-base font-semibold font-mono tabular-nums text-[#b91c1c] dark:text-[#ff8585] mt-0.5">
                      {replayResult.newlyBlocked}
                    </div>
                  </div>
                  <div className="rounded-md bg-[#fffdf9] dark:bg-[#1c1916] border border-[#b45309]/20 dark:border-[#e0a458]/25 p-2.5">
                    <div className="text-[11px] text-[#9a4d05] dark:text-[#e0a458]">{t('replay24h.newlyChallenged')}</div>
                    <div className="text-base font-semibold font-mono tabular-nums text-[#9a4d05] dark:text-[#e0a458] mt-0.5">
                      {replayResult.newlyChallenged}
                    </div>
                  </div>
                  <div className="rounded-md bg-[#fffdf9] dark:bg-[#1c1916] border border-[#156946]/20 dark:border-[#4cc38a]/25 p-2.5">
                    <div className="text-[11px] text-[#156946] dark:text-[#4cc38a]">{t('replay24h.newlyAllowed')}</div>
                    <div className="text-base font-semibold font-mono tabular-nums text-[#156946] dark:text-[#4cc38a] mt-0.5">
                      {replayResult.newlyAllowed}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Smart Config Guardrails with 1-Click Auto-Fix */}
      {warnings.length > 0 ? (
        <div className="space-y-1.5 asterlyth-animate-in">
          {warnings.map(item => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-200"
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>{item.message}</span>
              </div>
              {setPolicyForm && item.fix && (
                <button
                  type="button"
                  onClick={item.fix}
                  className="px-2 py-0.5 rounded border border-amber-400/60 dark:border-amber-700 bg-white/80 dark:bg-amber-900/50 text-xs font-semibold text-amber-900 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-900 cursor-pointer shrink-0"
                >
                  {c.applyFix}
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 text-xs text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>{c.healthy}</span>
        </div>
      )}
    </section>
  );
}
