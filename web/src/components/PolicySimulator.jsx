import React, { useMemo, useState } from 'react';
import { AlertTriangle, Calculator, CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import { WEIGHT_GROUPS } from '../lib/api';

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
    signals: ['browserTamper', 'softwareGpu', 'wasmUnavailable']
  }
];

const COPY = {
  en: {
    title: 'Rule Simulator & Score Calculator',
    subtitle: 'See how your current weights and thresholds score common visitor cases before saving.',
    pickScenario: 'Test case:',
    customSignals: 'Or click signals below to test a custom mix:',
    scoreLabel: 'Simulated Risk Score',
    pass: 'PASS',
    review: 'REVIEW',
    blocked: 'BLOCKED',
    noSignals: 'No signals triggered',
    disabledSignal: 'off',
    warnWifiBlocked: 'A normal user on Shared Wi-Fi would be BLOCKED. Lower "Same IP" weight or raise Block Threshold.',
    warnAltPasses: 'An Alt Account on the same PC would currently PASS. Enable more hardware signals or lower thresholds.',
    warnNoRules: 'All detection signals are off. Only VPN or Desktop hard policies will block traffic.',
    healthy: 'Clean visitors and shared Wi-Fi pass, while alt accounts are caught.'
  },
  id: {
    title: 'Simulator Aturan & Kalkulator Skor',
    subtitle: 'Cek hasil penilaian bobot dan batas skor Anda pada kasus nyata sebelum disimpan.',
    pickScenario: 'Coba kasus:',
    customSignals: 'Atau pilih sinyal di bawah untuk simulasi bebas:',
    scoreLabel: 'Skor Risiko Simulasi',
    pass: 'LOLOS',
    review: 'TINJAU',
    blocked: 'DIBLOKIR',
    noSignals: 'Tidak ada sinyal terpicu',
    disabledSignal: 'mati',
    warnWifiBlocked: 'Pengguna biasa di Wi-Fi bersama akan DIBLOKIR. Turunkan bobot "IP Sama" atau naikkan Batas Blokir.',
    warnAltPasses: 'Akun alt di PC yang sama saat ini masih LOLOS. Aktifkan lebih banyak sinyal perangkat atau turunkan batas skor.',
    warnNoRules: 'Semua sinyal deteksi sedang mati. Hanya aturan VPN atau Khusus Desktop yang aktif memblokir.',
    healthy: 'Pengguna normal dan Wi-Fi bersama lolos, sementara akun alt tetap tertangkap.'
  }
};

export function PolicySimulator({ lang = 'en', policyForm, defaultWeights }) {
  const [selectedSignals, setSelectedSignals] = useState(['deviceFingerprint', 'gpuHash', 'cpuHash', 'recentIp']);
  const [activeScenario, setActiveScenario] = useState('alt');
  const c = COPY[lang] || COPY.en;
  const isId = lang === 'id';

  const reviewThreshold = policyForm.reviewThreshold ?? 40;
  const blockThreshold = policyForm.blockThreshold ?? 70;
  const capHardwareOnly = policyForm.capHardwareOnly !== false;
  const hardwareOnlyCap = Math.max(0, Math.min(45, blockThreshold - 5));
  const weights = policyForm.weights || {};

  const getWeight = key => weights[key] ?? defaultWeights[key] ?? 0;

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
    const hasStrongLink = selectedSignals.some(k => (
      k === 'serverDeviceId' || k === 'recentIp' || k === 'historicalIp'
    ));
    const hasIntegritySignal = selectedSignals.some(k => (
      ['browserTamper', 'osRendererMismatch', 'platformUaMismatch', 'softwareGpu', 'wasmUnavailable', 'canvasRandomized'].includes(k)
    ));
    const rawTotal = Math.min(100, items.reduce((acc, item) => acc + item.points, 0));
    const shouldCap = capHardwareOnly && !hasStrongLink && !hasIntegritySignal && rawTotal > hardwareOnlyCap;
    const total = shouldCap ? hardwareOnlyCap : rawTotal;
    const status = total >= blockThreshold ? 'blocked' : total >= reviewThreshold ? 'review' : 'passed';
    return { score: total, outcome: status, breakdown: items, capped: shouldCap };
  }, [selectedSignals, weights, defaultWeights, reviewThreshold, blockThreshold, capHardwareOnly, hardwareOnlyCap, isId]);

  const warnings = useMemo(() => {
    const list = [];
    const anyEnabled = ALL_SIGNALS.some(s => getWeight(s.key) > 0);
    if (!anyEnabled) {
      list.push(c.warnNoRules);
      return list;
    }
    const wifiScore = getWeight('recentIp');
    if (wifiScore >= blockThreshold && blockThreshold > 0) {
      list.push(c.warnWifiBlocked);
    }
    const altScore = Math.min(
      100,
      getWeight('deviceFingerprint') + getWeight('gpuHash') + getWeight('cpuHash') + getWeight('recentIp')
    );
    if (altScore < reviewThreshold) {
      list.push(c.warnAltPasses);
    }
    return list;
  }, [weights, defaultWeights, reviewThreshold, blockThreshold, c]);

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
    <section className="bg-white dark:bg-zinc-900/50 rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="w-7 h-7 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-center shrink-0 mt-0.5">
            <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{c.title}</h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">{c.subtitle}</p>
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
        <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mr-1">{c.pickScenario}</span>
        {SCENARIOS.map(sc => {
          const isCurrent = activeScenario === sc.id;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => selectScenario(sc)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition-colors ${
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
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
          <div className="flex flex-wrap items-center gap-1.5">
            {breakdown.length === 0 ? (
              <span>{c.noSignals}</span>
            ) : (
              breakdown.map(item => (
                <span
                  key={item.key}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800/90 text-[10px] font-mono text-zinc-700 dark:text-zinc-300"
                >
                  {item.label}: {item.points > 0 ? `+${item.points}` : c.disabledSignal}
                </span>
              ))
            )}
          </div>
          <span className="font-mono text-[10px] tabular-nums shrink-0">
            {capped ? (isId ? `Dibatasi maks ${hardwareOnlyCap} · ` : `Capped at ${hardwareOnlyCap} · `) : ''}
            Review {reviewThreshold} · Block {blockThreshold}
          </span>
        </div>
      </div>

      {/* Clickable Signal Pills for Custom Mix-and-Match */}
      <div className="pt-2 border-t border-zinc-200/70 dark:border-zinc-800/80 space-y-2">
        <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{c.customSignals}</div>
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
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] border cursor-pointer transition-colors ${
                  active
                    ? 'bg-zinc-900 dark:bg-emerald-500/20 text-white dark:text-emerald-200 border-zinc-900 dark:border-emerald-500/40 font-medium'
                    : 'bg-zinc-50 dark:bg-zinc-950/60 text-zinc-600 dark:text-zinc-400 border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <span>{label}</span>
                <span className="font-mono text-[10px] opacity-75">
                  {pts > 0 ? `+${pts}` : '0'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Smart Config Guardrail */}
      {warnings.length > 0 ? (
        <div className="space-y-1.5">
          {warnings.map((msg, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2 px-3 py-2 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/60 text-[11px] text-amber-800 dark:text-amber-200"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span>{msg}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 text-[11px] text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>{c.healthy}</span>
        </div>
      )}
    </section>
  );
}
