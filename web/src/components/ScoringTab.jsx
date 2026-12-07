import React, { useId, useRef, useState } from 'react';
import { ChevronDown, FlaskConical, RotateCcw } from 'lucide-react';
import { WEIGHT_GROUPS } from '../lib/api';
import { PolicyModeToggle, RangeSlider, ThresholdPreview, ToggleSwitch } from './PolicyControls';
import { PolicySimulator } from './PolicySimulator';

const COPY = {
  en: {
    unsaved: 'Unsaved changes to protection rules.',
    discard: 'Discard',
    saveChanges: 'Save Changes',
    presetsTitle: 'Profile',
    presetLow: 'Low Friction',
    presetBalanced: 'Balanced',
    presetStrict: 'Strict',
    testRules: 'Test Rules',
    accessTitle: 'Core Policies',
    blockVpnTitle: 'Block VPN / Proxy / Tor',
    blockVpnDesc: 'Reject VPN, Tor, and datacenter IPs.',
    desktopTitle: 'Desktop only',
    desktopDesc: 'Block phones and tablets.',
    capHardwareTitle: 'Cap hardware-only matches',
    capHardwareDesc: 'Avoid false blocks when only specs match.',
    powTitle: 'Proof-of-Work',
    powDesc: 'Short SHA-256 check to slow down bots.',
    powDifficulty: 'PoW difficulty',
    zeroes: 'zeroes',
    powHints: {
      1: '~5 ms',
      2: '~20 ms',
      3: '~80 ms',
      4: '~250 ms (default)',
      5: '~1.2 s'
    },
    thresholdsTitle: 'Score Thresholds',
    reviewThreshold: 'Review',
    blockThreshold: 'Block',
    reviewPolicyLabel: 'Review Band Action',
    reviewPolicyAllow: 'Allow (Flag)',
    reviewPolicyStepUp: 'Step-Up',
    reviewPolicyBlock: 'Block',
    corsTitle: 'Allowed Domains (CORS)',
    corsDesc: 'One domain per line (empty = allow all). Supports *.domain.com.',
    retentionSection: 'Data Privacy & Retention',
    zeroRetentionTitle: 'Zero-Retention Mode',
    zeroRetentionDesc: 'Store zero user verification logs in Asterlyth. Real-time checks, tokens, and webhooks still run, but historical alt-ring and geo-velocity matching are disabled.',
    maskIpTitle: 'Mask IPs in logs',
    maskIpDesc: 'Truncate the IP before it is saved; scoring still uses the request IP.',
    detailSignalsTitle: 'Retain detailed device signals',
    detailSignalsDesc: 'Off by default. When enabled, raw GPU, platform, screen, audio, and browser signal details appear in logs.',
    externalIpTitle: 'Allow external IP lookups',
    externalIpDesc: 'Off uses the local IP database only. When enabled, the full IP may be sent to configured IP intelligence providers, including ProxyCheck.',
    retentionPeriod: 'Verification log retention',
    days: 'days',
    purgeBtn: days => `Purge logs older than ${days}d`,
    signalsTitle: 'Detection Signals',
    signalsHint: 'Click any row to edit weight or read details.',
    active: 'active',
    resetDefaults: 'Reset',
    enableAll: 'All on',
    disableAll: 'All off',
    off: 'Off',
    pts: 'pts',
    impactLow: 'Low',
    impactMed: 'Med',
    impactHigh: 'High'
  },
  id: {
    unsaved: 'Perubahan aturan belum disimpan.',
    discard: 'Batalkan',
    saveChanges: 'Simpan',
    presetsTitle: 'Profil',
    presetLow: 'Ringan',
    presetBalanced: 'Seimbang',
    presetStrict: 'Ketat',
    testRules: 'Uji Aturan',
    accessTitle: 'Kebijakan Utama',
    blockVpnTitle: 'Blokir VPN / Proxy / Tor',
    blockVpnDesc: 'Tolak koneksi VPN, Tor, dan IP datacenter.',
    desktopTitle: 'Khusus Desktop',
    desktopDesc: 'Tolak akses dari HP dan tablet.',
    capHardwareTitle: 'Cegah salah blokir spek sama',
    capHardwareDesc: 'Batasi skor jika hanya hardware yang cocok.',
    powTitle: 'Proof-of-Work',
    powDesc: 'Cek SHA-256 singkat untuk memperlambat bot.',
    powDifficulty: 'Tingkat PoW',
    zeroes: 'nol',
    powHints: {
      1: '~5 ms',
      2: '~20 ms',
      3: '~80 ms',
      4: '~250 ms (default)',
      5: '~1,2 dtk'
    },
    thresholdsTitle: 'Ambang Skor',
    reviewThreshold: 'Tinjau',
    blockThreshold: 'Blokir',
    reviewPolicyLabel: 'Aksi Zona Tinjau',
    reviewPolicyAllow: 'Izinkan (Tandai)',
    reviewPolicyStepUp: 'Step-Up',
    reviewPolicyBlock: 'Blokir',
    corsTitle: 'Domain Diizinkan (CORS)',
    corsDesc: 'Satu domain per baris (kosong = izinkan semua). Mendukung *.domain.com.',
    retentionSection: 'Privasi & Retensi Data',
    zeroRetentionTitle: 'Mode Tanpa Retensi (Zero-Retention)',
    zeroRetentionDesc: 'Tidak menyimpan log verifikasi pengguna di Asterlyth. Pemeriksaan real-time, token, dan webhook tetap berjalan, namun pencocokan alt-ring dan geo-velocity historis dinonaktifkan.',
    maskIpTitle: 'Samarkan IP di log',
    maskIpDesc: 'Potong alamat IP sebelum disimpan; penilaian tetap memakai IP permintaan.',
    detailSignalsTitle: 'Simpan rincian sinyal perangkat',
    detailSignalsDesc: 'Nonaktif secara bawaan. Jika aktif, GPU, platform, layar, audio, dan rincian browser disimpan di log.',
    externalIpTitle: 'Izinkan pemeriksaan IP eksternal',
    externalIpDesc: 'Jika nonaktif, hanya database IP lokal yang dipakai. Jika aktif, IP lengkap dapat dikirim ke penyedia intelijen IP yang dikonfigurasi, termasuk ProxyCheck.',
    retentionPeriod: 'Masa simpan',
    days: 'hari',
    purgeBtn: days => `Hapus log > ${days} hari`,
    signalsTitle: 'Sinyal Deteksi',
    signalsHint: 'Klik baris mana saja untuk ubah bobot atau lihat detail.',
    active: 'aktif',
    resetDefaults: 'Reset',
    enableAll: 'Aktifkan semua',
    disableAll: 'Matikan semua',
    off: 'Mati',
    pts: 'poin',
    impactLow: 'Rendah',
    impactMed: 'Sedang',
    impactHigh: 'Tinggi'
  }
};

function MiniSwitch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={`Toggle ${label}`}
      onClick={e => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-150 cursor-pointer ${
        checked ? 'bg-[#156946] dark:bg-[#4cc38a]' : 'bg-[#1c1814]/20 dark:bg-[#f3ede2]/20'
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#fffdf9] shadow-sm transition-transform duration-150 ${
          checked ? 'translate-x-4.5' : 'translate-x-0.75'
        }`}
      />
    </button>
  );
}

export function ScoringTab({
  lang = 'en',
  activeProjectId,
  policyForm,
  setPolicyForm,
  defaultWeights,
  hasUnsavedPolicy,
  onSavePolicy,
  onDiscardPolicy,
  onPurgeExpired
}) {
  const [showSimulator, setShowSimulator] = useState(false);
  const [expandedRule, setExpandedRule] = useState(null);
  const [simulatingRules, setSimulatingRules] = useState(false);
  const [simDiff, setSimDiff] = useState(null);
  const [simError, setSimError] = useState('');

  async function handleSimulateChanges() {
    if (!activeProjectId) return;
    setSimulatingRules(true);
    setSimError('');
    try {
      const res = await fetch(`/api/dashboard/projects/${activeProjectId}/simulate-rules`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          reviewThreshold: policyForm.reviewThreshold,
          blockThreshold: policyForm.blockThreshold
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Simulation failed');
      setSimDiff(data);
    } catch (err) {
      setSimError(err.message || 'Simulation failed');
    } finally {
      setSimulatingRules(false);
    }
  }
  const originsId = useId();
  const savedWeightsRef = useRef({});
  const c = COPY[lang] || COPY.en;
  const isId = lang === 'id';

  if (!policyForm) return null;

  const originsText = Array.isArray(policyForm.allowedOrigins)
    ? policyForm.allowedOrigins.join('\n')
    : '';

  const currentWeights = policyForm.weights || {};

  function getWeight(key) {
    return currentWeights[key] ?? defaultWeights[key] ?? 0;
  }

  function setWeight(key, nextVal) {
    if (nextVal > 0) savedWeightsRef.current[key] = nextVal;
    setPolicyForm({
      ...policyForm,
      weights: { ...currentWeights, [key]: nextVal }
    });
  }

  function toggleRule(key, enable) {
    if (enable) {
      const restored = savedWeightsRef.current[key] || defaultWeights[key] || 15;
      setWeight(key, restored);
    } else {
      const prev = getWeight(key);
      if (prev > 0) savedWeightsRef.current[key] = prev;
      setWeight(key, 0);
    }
  }

  function toggleGroup(group, enable) {
    const nextWeights = { ...currentWeights };
    for (const { key } of group.items) {
      if (enable) {
        nextWeights[key] = savedWeightsRef.current[key] || defaultWeights[key] || 15;
      } else {
        const prev = getWeight(key);
        if (prev > 0) savedWeightsRef.current[key] = prev;
        nextWeights[key] = 0;
      }
    }
    setPolicyForm({ ...policyForm, weights: nextWeights });
  }

  function applyPreset(preset) {
    if (preset === 'balanced') {
      setPolicyForm({
        ...policyForm,
        blockVpn: true,
        requireDesktop: false,
        capHardwareOnly: true,
        powEnabled: true,
        powDifficulty: 4,
        reviewThreshold: 40,
        blockThreshold: 70,
        weights: { ...defaultWeights }
      });
    } else if (preset === 'strict') {
      setPolicyForm({
        ...policyForm,
        blockVpn: true,
        requireDesktop: false,
        capHardwareOnly: true,
        powEnabled: true,
        powDifficulty: 4,
        reviewThreshold: 30,
        blockThreshold: 55,
        weights: { ...defaultWeights, recentIp: 30, deviceFingerprint: 55, browserTamper: 35 }
      });
    } else if (preset === 'low-friction') {
      setPolicyForm({
        ...policyForm,
        blockVpn: false,
        requireDesktop: false,
        capHardwareOnly: true,
        powEnabled: true,
        powDifficulty: 2,
        reviewThreshold: 55,
        blockThreshold: 85,
        weights: {
          ...defaultWeights,
          historicalIp: 0,
          softwareGpu: 0,
          wasmUnavailable: 0,
          mediaCapabilitiesHash: 0
        }
      });
    }
  }

  const activePreset =
    policyForm.reviewThreshold === 55 && policyForm.blockThreshold === 85 && !policyForm.blockVpn
      ? 'low-friction'
      : policyForm.reviewThreshold === 30 && policyForm.blockThreshold === 55
        ? 'strict'
        : policyForm.reviewThreshold === 40 && policyForm.blockThreshold === 70
          ? 'balanced'
          : null;

  const allRuleKeys = WEIGHT_GROUPS.flatMap(g => g.items.map(i => i.key));
  const enabledCount = allRuleKeys.filter(k => getWeight(k) > 0).length;
  const invalidThresholds = (policyForm.blockThreshold ?? 70) <= (policyForm.reviewThreshold ?? 40);

  return (
    <div className="space-y-5">
      {/* Unsaved Changes Banner */}
      {hasUnsavedPolicy && (
        <div
          role="status"
          className="sticky top-16 z-10 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-[10px] border border-[#b45309]/30 dark:border-[#e0a458]/30 bg-[#faf7f2]/95 dark:bg-[#211e1a]/95 backdrop-blur-sm text-xs shadow-sm"
        >
          <span className="font-medium text-[#b45309] dark:text-[#e0a458]">
            {c.unsaved}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSimulateChanges}
              disabled={simulatingRules || !activeProjectId}
              className="min-h-8 px-3 py-1 rounded-md border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              {simulatingRules ? 'Simulating...' : 'Simulate Changes'}
            </button>
            <button
              type="button"
              onClick={onDiscardPolicy}
              className="min-h-8 px-3 py-1 rounded-md border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] font-medium transition-colors cursor-pointer"
            >
              {c.discard}
            </button>
            <button
              type="button"
              disabled={invalidThresholds}
              onClick={onSavePolicy}
              className="min-h-8 px-3.5 py-1 rounded-md bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] font-medium hover:bg-[#312a22] dark:hover:bg-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {c.saveChanges}
            </button>
          </div>
        </div>
      )}

      {(simDiff || simError) && (
        <div className="px-4 py-3 rounded-[10px] border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#1c1916] text-xs space-y-2">
          {simError ? (
            <div className="text-[#dc2626] dark:text-[#f87171]">{simError}</div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[#1c1814] dark:text-[#f3ede2]">
                  Rule Simulation Preview (last {simDiff.total} logs · Review {simDiff.reviewThreshold} / Block {simDiff.blockThreshold})
                </span>
                <button
                  type="button"
                  onClick={() => setSimDiff(null)}
                  className="text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2]"
                >
                  Dismiss
                </button>
              </div>
              <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                <span className="px-2 py-0.5 rounded bg-[#f3ede3] dark:bg-[#2a2621]">Passed → Review: {simDiff.changes?.passedToReview || 0}</span>
                <span className="px-2 py-0.5 rounded bg-[#f3ede3] dark:bg-[#2a2621]">Passed → Blocked: {simDiff.changes?.passedToBlocked || 0}</span>
                <span className="px-2 py-0.5 rounded bg-[#f3ede3] dark:bg-[#2a2621]">Review → Blocked: {simDiff.changes?.reviewToBlocked || 0}</span>
                <span className="px-2 py-0.5 rounded bg-[#f3ede3] dark:bg-[#2a2621]">Review → Passed: {simDiff.changes?.reviewToPassed || 0}</span>
                <span className="px-2 py-0.5 rounded bg-[#f3ede3] dark:bg-[#2a2621]">Blocked → Review: {simDiff.changes?.blockedToReview || 0}</span>
                <span className="px-2 py-0.5 rounded bg-[#f3ede3] dark:bg-[#2a2621]">Blocked → Passed: {simDiff.changes?.blockedToPassed || 0}</span>
              </div>
            </>
          )}
        </div>
      )}

      {/* Compact Top Bar: Profile Presets + On-demand Simulator Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#fffdf9] dark:bg-[#1c1916] border border-[#1c1814]/12 dark:border-[#f3ede2]/10">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] mr-1">
            {c.presetsTitle}
          </span>
          <div className="inline-flex rounded-lg bg-[#f3ede3] dark:bg-[#141210] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 p-0.5">
            {[
              { id: 'low-friction', label: c.presetLow },
              { id: 'balanced', label: c.presetBalanced },
              { id: 'strict', label: c.presetStrict }
            ].map(item => (
              <button
                key={item.id}
                type="button"
                aria-pressed={activePreset === item.id}
                onClick={() => applyPreset(item.id)}
                className={`min-h-8 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  activePreset === item.id
                    ? 'bg-[#fffdf9] dark:bg-[#26221e] text-[#1c1814] dark:text-[#f3ede2] shadow-[0_1px_2px_rgba(28,24,20,0.06)]'
                    : 'text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-expanded={showSimulator}
            onClick={() => setShowSimulator(v => !v)}
            className={`inline-flex items-center gap-1.5 min-h-8 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              showSimulator
                ? 'border-[#156946]/40 dark:border-[#4cc38a]/40 bg-[#156946]/8 dark:bg-[#4cc38a]/10 text-[#156946] dark:text-[#4cc38a]'
                : 'border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#211e1a] text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621]'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>{c.testRules}</span>
          </button>
          <button
            type="button"
            onClick={onSavePolicy}
            className="min-h-8 px-3.5 py-1.5 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] text-xs font-medium hover:bg-[#312a22] dark:hover:bg-white transition-colors cursor-pointer"
          >
            {c.saveChanges}
          </button>
        </div>
      </div>

      {/* On-demand Risk Simulator */}
      {showSimulator && (
        <div className="asterlyth-animate-in">
          <PolicySimulator
            lang={lang}
            activeProjectId={activeProjectId}
            policyForm={policyForm}
            setPolicyForm={setPolicyForm}
            defaultWeights={defaultWeights}
            hasUnsavedPolicy={hasUnsavedPolicy}
            onSavePolicy={onSavePolicy}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 5/12: Core Policies & Thresholds */}
        <section className="lg:col-span-5 bg-[#fffdf9] dark:bg-[#1c1916] rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-5 space-y-5">
          <h2 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">{c.accessTitle}</h2>

          <PolicyModeToggle
            value={policyForm.policyMode || 'enforce'}
            onChange={val => setPolicyForm({ ...policyForm, policyMode: val })}
          />

          <div>
            <ToggleSwitch
              checked={Boolean(policyForm.blockVpn)}
              onChange={val => setPolicyForm({ ...policyForm, blockVpn: val })}
              title={c.blockVpnTitle}
              description={c.blockVpnDesc}
            />
            <ToggleSwitch
              checked={Boolean(policyForm.requireDesktop)}
              onChange={val => setPolicyForm({ ...policyForm, requireDesktop: val })}
              title={c.desktopTitle}
              description={c.desktopDesc}
            />
            <ToggleSwitch
              checked={policyForm.capHardwareOnly !== false}
              onChange={val => setPolicyForm({ ...policyForm, capHardwareOnly: val })}
              title={c.capHardwareTitle}
              description={c.capHardwareDesc}
            />
            <ToggleSwitch
              checked={Boolean(policyForm.powEnabled)}
              onChange={val => setPolicyForm({ ...policyForm, powEnabled: val })}
              title={c.powTitle}
              description={c.powDesc}
            />
          </div>

          <div className="space-y-4 pt-4 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10">
            <div className={policyForm.powEnabled ? '' : 'opacity-45 pointer-events-none'}>
              <div className="flex justify-between items-center text-xs mb-1.5">
                <span className="font-medium text-[#1c1814] dark:text-[#f3ede2]">{c.powDifficulty}</span>
                <span className="font-mono text-[#635b50] dark:text-[#948b7e] tabular-nums">
                  {policyForm.powDifficulty ?? 4} {c.zeroes} · {c.powHints[policyForm.powDifficulty ?? 4] || c.powHints[4]}
                </span>
              </div>
              <RangeSlider
                ariaLabel={c.powDifficulty}
                min={1}
                max={5}
                step={1}
                value={policyForm.powDifficulty ?? 4}
                onChange={val => setPolicyForm({ ...policyForm, powDifficulty: val })}
              />
            </div>

            <div className="pt-2 space-y-3">
              <div className="text-xs font-mono text-[#635b50] dark:text-[#948b7e]">{c.thresholdsTitle}</div>
              <ThresholdPreview
                reviewThreshold={policyForm.reviewThreshold ?? 40}
                blockThreshold={policyForm.blockThreshold ?? 70}
              />

              <div className="grid grid-cols-2 gap-4 pt-1">
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <span className="text-[#574f45] dark:text-[#b8afa2]">{c.reviewThreshold}</span>
                    <span className="font-mono text-[#b45309] dark:text-[#e0a458] tabular-nums">
                      {policyForm.reviewThreshold ?? 40}
                    </span>
                  </div>
                  <RangeSlider
                    ariaLabel={c.reviewThreshold}
                    min={0}
                    max={100}
                    step={5}
                    value={policyForm.reviewThreshold ?? 40}
                    colorClass="bg-amber-500"
                    onChange={val => setPolicyForm({
                      ...policyForm,
                      reviewThreshold: val,
                      blockThreshold: Math.max(val, policyForm.blockThreshold ?? 70)
                    })}
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <span className="text-[#574f45] dark:text-[#b8afa2]">{c.blockThreshold}</span>
                    <span className="font-mono text-[#b91c1c] dark:text-[#e5484d] tabular-nums">
                      {policyForm.blockThreshold ?? 70}
                    </span>
                  </div>
                  <RangeSlider
                    ariaLabel={c.blockThreshold}
                    min={0}
                    max={100}
                    step={5}
                    value={policyForm.blockThreshold ?? 70}
                    colorClass="bg-red-500"
                    onChange={val => setPolicyForm({
                      ...policyForm,
                      blockThreshold: Math.max(val, policyForm.reviewThreshold ?? 40)
                    })}
                  />
                </div>
              </div>

              {invalidThresholds && (
                <p role="alert" className="text-xs text-[#b91c1c] dark:text-[#f87171] bg-[#b91c1c]/8 dark:bg-[#e5484d]/10 border border-[#b91c1c]/20 dark:border-[#e5484d]/25 rounded-md px-2.5 py-1.5">
                  {isId
                    ? 'Ambang batas Blokir harus lebih tinggi dari ambang batas Tinjau.'
                    : 'Block threshold must be higher than Review threshold.'}
                </p>
              )}

              <div className="pt-2">
                <div className="text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] mb-1.5">{c.reviewPolicyLabel}</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'allow', label: c.reviewPolicyAllow },
                    { id: 'step_up', label: c.reviewPolicyStepUp },
                    { id: 'block', label: c.reviewPolicyBlock }
                  ].map(opt => {
                    const active = (policyForm.reviewPolicy || 'allow') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPolicyForm({ ...policyForm, reviewPolicy: opt.id })}
                        className={`py-1.5 px-2 text-xs rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1c1814] text-[#faf7f2] border-[#1c1814] dark:bg-[#f3ede2] dark:text-[#1c1814] dark:border-[#f3ede2]'
                            : 'bg-[#faf7f2] dark:bg-[#141210] text-[#1c1814] dark:text-[#f3ede2] border-[#1c1814]/20 dark:border-[#f3ede2]/15 hover:bg-[#f3ede3] dark:hover:bg-[#26221e]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="pt-2">
                <div className="text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] mb-1.5">
                  {isId ? 'Kebijakan Agen AI' : 'Declared AI Agent Policy'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'allow', label: isId ? 'Izinkan' : 'Allow' },
                    { id: 'review', label: isId ? 'Tinjau' : 'Review' },
                    { id: 'block', label: isId ? 'Blokir' : 'Block' }
                  ].map(opt => {
                    const active = (policyForm.aiAgentPolicy || 'review') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPolicyForm({ ...policyForm, aiAgentPolicy: opt.id })}
                        className={`py-1.5 px-2 text-xs rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1c1814] text-[#faf7f2] border-[#1c1814] dark:bg-[#f3ede2] dark:text-[#1c1414] dark:border-[#f3ede2]'
                            : 'bg-[#faf7f2] dark:bg-[#141210] text-[#1c1814] dark:text-[#f3ede2] border-[#1c1814]/20 dark:border-[#f3ede2]/15 hover:bg-[#f3ede3] dark:hover:bg-[#26221e]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <details className="asterlyth-disclosure pt-4 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10">
              <summary className="flex items-center gap-2 text-xs font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] rounded py-0.5">
                <ChevronDown className="disclosure-chevron w-3.5 h-3.5 text-[#635b50] dark:text-[#948b7e] shrink-0" strokeWidth={1.5} />
                <span>{c.corsTitle}</span>
              </summary>
              <div className="mt-3 space-y-2">
                <label htmlFor={originsId} className="block text-xs text-[#635b50] dark:text-[#948b7e]">
                  {c.corsDesc}
                </label>
                <textarea
                  id={originsId}
                  rows={3}
                  spellCheck={false}
                  value={originsText}
                  onChange={e => setPolicyForm({
                    ...policyForm,
                    allowedOrigins: e.target.value.split('\n').map(v => v.trim()).filter(Boolean)
                  })}
                  placeholder={'myapp.com\n*.myapp.com'}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#faf7f2] dark:bg-[#141210] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] placeholder-[#635b50]/60 rounded-lg resize-y"
                />
              </div>
            </details>

            <details className="asterlyth-disclosure pt-4 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10">
              <summary className="flex items-center gap-2 text-xs font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] rounded py-0.5">
                <ChevronDown className="disclosure-chevron w-3.5 h-3.5 text-[#635b50] dark:text-[#948b7e] shrink-0" strokeWidth={1.5} />
                <span>{c.retentionSection}</span>
              </summary>

              <div className="mt-3 space-y-3">
                <ToggleSwitch
                  checked={Boolean(policyForm.zeroRetention)}
                  onChange={val => setPolicyForm({ ...policyForm, zeroRetention: val })}
                  title={c.zeroRetentionTitle}
                  description={c.zeroRetentionDesc}
                />
                <ToggleSwitch
                  checked={policyForm.maskIpInLogs !== false}
                  onChange={val => setPolicyForm({ ...policyForm, maskIpInLogs: val })}
                  title={c.maskIpTitle}
                  description={c.maskIpDesc}
                />
                <ToggleSwitch
                  checked={Boolean(policyForm.anonymizeIp)}
                  onChange={val => setPolicyForm({ ...policyForm, anonymizeIp: val })}
                  title={isId ? 'Anonimkan IP di database' : 'Anonymize IP at rest'}
                  description={isId ? 'Simpan hanya prefix subnet (/24 or /48) atau hash IP, bukan IP mentah.' : 'Store only the subnet prefix (/24 or /48) or IP hash instead of raw IPs.'}
                />
                <ToggleSwitch
                  checked={Boolean(policyForm.minimalWebhooks)}
                  onChange={val => setPolicyForm({ ...policyForm, minimalWebhooks: val })}
                  title={isId ? 'Payload webhook minimal' : 'Minimal webhook payloads'}
                  description={isId ? 'Hapus sidik jari perangkat & metadata dari webhook keluar dan log pengiriman.' : 'Omit device fingerprints & metadata from outbound webhooks and delivery logs.'}
                />
                <ToggleSwitch
                  checked={Boolean(policyForm.storeDetailedSignals)}
                  onChange={val => setPolicyForm({ ...policyForm, storeDetailedSignals: val })}
                  title={c.detailSignalsTitle}
                  description={c.detailSignalsDesc}
                />
                <ToggleSwitch
                  checked={Boolean(policyForm.allowExternalIpLookup)}
                  onChange={val => setPolicyForm({ ...policyForm, allowExternalIpLookup: val })}
                  title={c.externalIpTitle}
                  description={c.externalIpDesc}
                />
                <div className="pt-2 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 space-y-2">
                  <div className="text-xs font-medium text-[#1c1814] dark:text-[#f3ede2]">
                    Real-Time Attack Spike Alerts (Discord / Slack)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="url"
                      value={policyForm.alertWebhookUrl || ''}
                      onChange={e => setPolicyForm({ ...policyForm, alertWebhookUrl: e.target.value })}
                      placeholder="https://discord.com/api/webhooks/..."
                      className="sm:col-span-2 px-2.5 py-1.5 rounded-md border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-transparent text-xs text-[#1c1814] dark:text-[#f3ede2]"
                    />
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={policyForm.spikeAlertThresholdPercent ?? 30}
                      onChange={e => setPolicyForm({ ...policyForm, spikeAlertThresholdPercent: Number(e.target.value) })}
                      placeholder="30%"
                      className="px-2.5 py-1.5 rounded-md border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-transparent text-xs text-[#1c1814] dark:text-[#f3ede2]"
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between items-center text-xs mb-1.5">
                    <span className="font-medium text-[#1c1814] dark:text-[#f3ede2]">{c.retentionPeriod}</span>
                    <span className="font-mono text-[#635b50] dark:text-[#948b7e] tabular-nums">
                      {policyForm.retentionDays ?? 30} {c.days}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[7, 14, 30, 90].map(days => {
                      const active = (policyForm.retentionDays ?? 30) === days;
                      return (
                        <button
                          key={days}
                          type="button"
                          onClick={() => setPolicyForm({ ...policyForm, retentionDays: days })}
                          className={`py-1.5 text-xs font-mono rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1c1814] text-[#faf7f2] border-[#1c1814] dark:bg-[#f3ede2] dark:text-[#1c1814] dark:border-[#f3ede2]'
                              : 'bg-[#faf7f2] dark:bg-[#141210] text-[#1c1814] dark:text-[#f3ede2] border-[#1c1814]/20 dark:border-[#f3ede2]/15 hover:bg-[#f3ede3] dark:hover:bg-[#26221e]'
                          }`}
                        >
                          {days}d
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onPurgeExpired}
                  className="w-full min-h-9 py-1.5 rounded-lg border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#26221e] transition-colors cursor-pointer"
                >
                  {c.purgeBtn(policyForm.retentionDays ?? 30)}
                </button>
              </div>
            </details>
          </div>
        </section>

        {/* Right 7/12: Compact Expand-on-Click Detection Rules */}
        <section className="lg:col-span-7 bg-[#fffdf9] dark:bg-[#1c1916] rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/10 overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">{c.signalsTitle}</h2>
                <span className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] tabular-nums">
                  {enabledCount}/{allRuleKeys.length} {c.active}
                </span>
              </div>
              <p className="text-xs text-[#635b50] dark:text-[#948b7e] mt-0.5">{c.signalsHint}</p>
            </div>
            <button
              type="button"
              onClick={() => applyPreset('balanced')}
              className="inline-flex items-center gap-1.5 min-h-8 px-2.5 py-1 rounded-lg border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-xs font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#26221e] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              {c.resetDefaults}
            </button>
          </div>

          <div className="divide-y divide-[#1c1814]/10 dark:divide-[#f3ede2]/10">
            {WEIGHT_GROUPS.map((group, groupIdx) => {
              const activeInGroup = group.items.filter(({ key }) => getWeight(key) > 0).length;
              const allEnabled = activeInGroup === group.items.length;
              const groupTitle = isId && group.titleId ? group.titleId : group.title;

              return (
                <details
                  key={group.title}
                  className="asterlyth-disclosure"
                  open={groupIdx < 2}
                >
                  <summary className="px-5 py-3.5 bg-[#f3ede3]/55 dark:bg-[#211e1a]/70 flex items-center justify-between gap-3 hover:bg-[#f3ede3]/80 dark:hover:bg-[#211e1a] transition-colors">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-[#1c1814] dark:text-[#f3ede2]">
                      <ChevronDown className="disclosure-chevron w-4 h-4 text-[#635b50] dark:text-[#948b7e]" strokeWidth={1.5} />
                      <span>{groupTitle}</span>
                      <span className="font-mono text-[#635b50] dark:text-[#948b7e] tabular-nums">
                        {activeInGroup}/{group.items.length}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={e => {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleGroup(group, !allEnabled);
                      }}
                      className="text-xs font-medium text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer"
                    >
                      {allEnabled ? c.disableAll : c.enableAll}
                    </button>
                  </summary>

                  <ul className="divide-y divide-[#1c1814]/8 dark:divide-[#f3ede2]/8">
                    {group.items.map(item => {
                      const { key } = item;
                      const label = isId && item.labelId ? item.labelId : item.label;
                      const description = isId && item.descriptionId ? item.descriptionId : item.description;
                      const val = getWeight(key);
                      const enabled = val > 0;
                      const isExpanded = expandedRule === key;
                      const color = val >= 40 ? 'bg-red-500' : val >= 20 ? 'bg-amber-500' : 'bg-emerald-600';

                      return (
                        <li key={key} className="bg-[#fffdf9] dark:bg-[#1c1916]">
                          <div
                            onClick={() => setExpandedRule(isExpanded ? null : key)}
                            className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#f3ede3]/35 dark:hover:bg-[#26221e]/50 transition-colors cursor-pointer"
                          >
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              onClick={e => {
                                e.stopPropagation();
                                setExpandedRule(isExpanded ? null : key);
                              }}
                              className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                            >
                              <ChevronDown
                                className={`w-3.5 h-3.5 text-[#635b50] dark:text-[#948b7e] shrink-0 transition-transform duration-150 ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                              <span className={`text-xs font-medium truncate ${enabled ? 'text-[#1c1814] dark:text-[#f3ede2]' : 'text-[#635b50] dark:text-[#948b7e]'}`}>
                                {label}
                              </span>
                            </button>

                            <div className="flex items-center gap-3 shrink-0">
                              <span
                                className={`font-mono text-xs tabular-nums ${
                                  enabled ? 'text-[#574f45] dark:text-[#b8afa2]' : 'text-[#635b50]/70 dark:text-[#948b7e]/70'
                                }`}
                              >
                                {enabled ? `+${val} ${c.pts}` : c.off}
                              </span>
                              <MiniSwitch
                                checked={enabled}
                                onChange={next => toggleRule(key, next)}
                                label={label}
                              />
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="px-5 pb-4 pt-1 pl-10 space-y-3 bg-[#faf7f2]/60 dark:bg-[#141210]/40 border-t border-[#1c1814]/6 dark:border-[#f3ede2]/6">
                              <p className="text-xs text-[#574f45] dark:text-[#b8afa2] leading-relaxed">
                                {description}
                              </p>
                              {enabled && (
                                <div className="space-y-2 max-w-md">
                                  <RangeSlider
                                    ariaLabel={`${label} weight`}
                                    min={5}
                                    max={100}
                                    step={5}
                                    value={val}
                                    colorClass={color}
                                    onChange={nextVal => setWeight(key, nextVal)}
                                  />
                                  <div className="flex items-center gap-1.5">
                                    {[
                                      { label: c.impactLow, pts: 10 },
                                      { label: c.impactMed, pts: 25 },
                                      { label: c.impactHigh, pts: 45 }
                                    ].map(level => (
                                      <button
                                        key={level.pts}
                                        type="button"
                                        onClick={() => setWeight(key, level.pts)}
                                        className={`min-h-7 px-2.5 py-0.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                                          val === level.pts
                                            ? 'bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] border-[#1c1814] dark:border-[#f3ede2]'
                                            : 'bg-[#fffdf9] dark:bg-[#211e1a] text-[#574f45] dark:text-[#b8afa2] border-[#1c1814]/20 dark:border-[#f3ede2]/15 hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
                                        }`}
                                      >
                                        {level.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </details>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
