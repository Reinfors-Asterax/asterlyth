import React, { useId, useRef } from 'react';
import { ChevronDown, RotateCcw, Shield, Sliders } from 'lucide-react';
import { WEIGHT_GROUPS } from '../lib/api';
import { RangeSlider, ThresholdPreview, ToggleSwitch } from './PolicyControls';
import { PolicySimulator } from './PolicySimulator';

const COPY = {
  en: {
    unsaved: 'You have unsaved changes to your protection rules.',
    discard: 'Discard',
    saveChanges: 'Save Changes',
    presetsTitle: 'Quick Presets',
    presetsDesc: 'Pick a starting profile, then adjust individual rules below.',
    presetLow: 'Low Friction',
    presetBalanced: 'Balanced (Default)',
    presetStrict: 'Strict Anti-Alt',
    accessTitle: 'Access Policies',
    accessDesc: 'Rules that immediately allow, challenge, or block a session.',
    blockVpnTitle: 'Block VPN / Proxy / Tor',
    blockVpnDesc: 'Block traffic from VPNs, proxies, Tor exit nodes, and cloud datacenters.',
    desktopTitle: 'Require Desktop Browser',
    desktopDesc: 'Reject phones and tablets. Good for desktop-only apps, games, or admin panels.',
    capHardwareTitle: 'Prevent Same-Specs False Positives',
    capHardwareDesc: 'Cap hardware-only matches below Block Threshold when there is no shared cookie, IP, or /24 subnet.',
    powTitle: 'Proof-of-Work Challenge',
    powDesc: 'Run a short SHA-256 check in a background WebWorker to slow down bot floods.',
    powDifficulty: 'PoW Difficulty',
    zeroes: 'zeroes',
    powHints: {
      1: '~5 ms, very light check',
      2: '~20 ms, light spam filter',
      3: '~80 ms, good for busy forms',
      4: '~250 ms, recommended default',
      5: '~1.2 s, heavy bot defense'
    },
    reviewThreshold: 'Review Threshold',
    reviewDescPre: 'Scores at or above this return',
    reviewDescPost: 'so your app can ask for extra verification.',
    blockThreshold: 'Block Threshold',
    blockDescPre: 'Scores at or above this return',
    blockDescPost: 'and fail verification.',
    corsTitle: 'Allowed Domains (CORS)',
    corsDescPre: 'Limit which websites can use your public',
    corsDescPost: '. One domain per line (leave empty to allow all). Wildcards work, like',
    retentionSection: 'Data Retention & Masking',
    maskIpTitle: 'Mask IPs in Logs',
    maskIpDesc: 'Drop the last IPv4 octet (or IPv6 suffix) before saving logs.',
    retentionPeriod: 'Retention Period',
    days: 'days',
    purgeBtn: days => `Purge Logs Older Than ${days} Days`,
    signalsTitle: 'Detection Signals & Weights',
    signalsDesc: 'Turn any rule on or off. Enabled rules add their points to the risk score (max 100).',
    active: 'active',
    resetDefaults: 'Reset Defaults',
    enableAll: 'Enable all',
    disableAll: 'Disable all',
    off: 'Off',
    pts: 'pts',
    impactLow: 'Low',
    impactMed: 'Med',
    impactHigh: 'High'
  },
  id: {
    unsaved: 'Perubahan aturan proteksi belum disimpan.',
    discard: 'Batalkan',
    saveChanges: 'Simpan Perubahan',
    presetsTitle: 'Preset Cepat',
    presetsDesc: 'Pilih profil awal, lalu ubah aturan satu per satu di bawah.',
    presetLow: 'Ringan',
    presetBalanced: 'Seimbang (Default)',
    presetStrict: 'Anti-Alt Ketat',
    accessTitle: 'Kebijakan Akses',
    accessDesc: 'Aturan langsung untuk mengizinkan, menguji, atau memblokir sesi.',
    blockVpnTitle: 'Blokir VPN / Proxy / Tor',
    blockVpnDesc: 'Blokir trafik dari VPN, proxy, Tor, dan jaringan datacenter.',
    desktopTitle: 'Khusus Browser Desktop',
    desktopDesc: 'Tolak ponsel dan tablet. Cocok untuk game desktop, aplikasi PC, atau panel admin.',
    capHardwareTitle: 'Cegah Salah Blokir Spek Sama',
    capHardwareDesc: 'Batasi skor kecocokan hardware saja di bawah Batas Blokir jika tidak ada cookie, IP, atau subnet /24 yang sama.',
    powTitle: 'Tantangan Proof-of-Work',
    powDesc: 'Jalankan perhitungan SHA-256 singkat di background browser untuk menghambat spam bot.',
    powDifficulty: 'Tingkat PoW',
    zeroes: 'nol',
    powHints: {
      1: '~5 ms, pemeriksaan sangat ringan',
      2: '~20 ms, filter spam ringan',
      3: '~80 ms, cocok untuk form ramai',
      4: '~250 ms, rekomendasi default',
      5: '~1,2 dtk, perlindungan ketat terhadap bot'
    },
    reviewThreshold: 'Batas Tinjau',
    reviewDescPre: 'Skor di atas batas ini berstatus',
    reviewDescPost: 'agar aplikasi Anda bisa meminta verifikasi tambahan.',
    blockThreshold: 'Batas Blokir',
    blockDescPre: 'Skor di atas batas ini berstatus',
    blockDescPost: 'dan langsung ditolak.',
    corsTitle: 'Domain Diizinkan (CORS)',
    corsDescPre: 'Batasi situs yang boleh memakai',
    corsDescPost: 'publik Anda. Satu domain per baris (kosongkan untuk izinkan semua). Mendukung wildcard seperti',
    retentionSection: 'Penyimpanan Log & Masking IP',
    maskIpTitle: 'Samarkan IP di Log',
    maskIpDesc: 'Potong bagian akhir IPv4/IPv6 sebelum menyimpan log ke database.',
    retentionPeriod: 'Masa Simpan Log',
    days: 'hari',
    purgeBtn: days => `Hapus Log di Atas ${days} Hari`,
    signalsTitle: 'Sinyal Deteksi & Bobot',
    signalsDesc: 'Aktifkan atau matikan aturan sesuai kebutuhan. Aturan aktif menambah poin ke skor risiko (maksimal 100).',
    active: 'aktif',
    resetDefaults: 'Reset Default',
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
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full transition-colors duration-150 cursor-pointer ${
        checked ? 'bg-[#303090] dark:bg-[#303090] ring-1 ring-[#A0A0F0]/40' : 'bg-zinc-300 dark:bg-zinc-700'
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${
          checked ? 'translate-x-[16px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  );
}

export function ScoringTab({
  lang = 'en',
  policyForm,
  setPolicyForm,
  defaultWeights,
  hasUnsavedPolicy,
  onSavePolicy,
  onDiscardPolicy,
  onPurgeExpired
}) {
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

  const allRuleKeys = WEIGHT_GROUPS.flatMap(g => g.items.map(i => i.key));
  const enabledCount = allRuleKeys.filter(k => getWeight(k) > 0).length;

  return (
    <div className="space-y-4">
      {/* Unsaved Changes Banner */}
      {hasUnsavedPolicy && (
        <div
          role="status"
          className="sticky top-16 z-10 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/95 dark:bg-amber-950/90 backdrop-blur-sm text-xs shadow-sm"
        >
          <span className="font-medium text-amber-900 dark:text-amber-200">
            {c.unsaved}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDiscardPolicy}
              className="px-2.5 py-1 rounded-md border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 font-medium cursor-pointer"
            >
              {c.discard}
            </button>
            <button
              type="button"
              onClick={onSavePolicy}
              className="px-3 py-1 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold hover:bg-zinc-800 dark:hover:bg-white cursor-pointer"
            >
              {c.saveChanges}
            </button>
          </div>
        </div>
      )}

      {/* Quick Presets Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg bg-white dark:bg-[#000020] border border-zinc-200/80 dark:border-[#102060]">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-center shrink-0">
            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <div>
            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{c.presetsTitle}</div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              {c.presetsDesc}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyPreset('low-friction')}
            className="px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer"
          >
            {c.presetLow}
          </button>
          <button
            type="button"
            onClick={() => applyPreset('balanced')}
            className="px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer"
          >
            {c.presetBalanced}
          </button>
          <button
            type="button"
            onClick={() => applyPreset('strict')}
            className="px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer"
          >
            {c.presetStrict}
          </button>
        </div>
      </div>

      {/* Interactive Risk Simulator & Score Calculator */}
      <PolicySimulator
        lang={lang}
        policyForm={policyForm}
        setPolicyForm={setPolicyForm}
        defaultWeights={defaultWeights}
        hasUnsavedPolicy={hasUnsavedPolicy}
        onSavePolicy={onSavePolicy}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Left Column: Hard Policies & Thresholds */}
        <section className="bg-white dark:bg-[#000020] rounded-lg border border-zinc-200/80 dark:border-[#102060] p-4 sm:p-5 space-y-5">
          <div>
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{c.accessTitle}</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {c.accessDesc}
            </p>
          </div>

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

          <div className="space-y-4 pt-2 border-t border-zinc-200/70 dark:border-[#102060]">
            <div className={policyForm.powEnabled ? '' : 'opacity-45 pointer-events-none'}>
              <div className="flex justify-between items-center text-xs font-medium text-zinc-700 dark:text-zinc-200 mb-1">
                <span>{c.powDifficulty}</span>
                <span className="font-mono text-xs text-zinc-600 dark:text-zinc-300 tabular-nums">
                  {policyForm.powDifficulty ?? 4} {c.zeroes}
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-2">
                {c.powHints[policyForm.powDifficulty ?? 4] || c.powHints[4]}
              </p>
              <RangeSlider
                ariaLabel={c.powDifficulty}
                min={1}
                max={5}
                step={1}
                value={policyForm.powDifficulty ?? 4}
                onChange={val => setPolicyForm({ ...policyForm, powDifficulty: val })}
              />
            </div>

            <div>
              <div className="flex justify-between items-center text-xs font-medium text-zinc-700 dark:text-zinc-200 mb-1">
                <span>{c.reviewThreshold}</span>
                <span className="font-mono text-xs text-amber-600 dark:text-amber-400 tabular-nums">
                  {policyForm.reviewThreshold ?? 40}/100
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-2">
                {c.reviewDescPre} <code className="font-mono">review</code> {c.reviewDescPost}
              </p>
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
              <div className="flex justify-between items-center text-xs font-medium text-zinc-700 dark:text-zinc-200 mb-1">
                <span>{c.blockThreshold}</span>
                <span className="font-mono text-xs text-red-600 dark:text-red-400 tabular-nums">
                  {policyForm.blockThreshold ?? 70}/100
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-2">
                {c.blockDescPre} <code className="font-mono">blocked</code> {c.blockDescPost}
              </p>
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

            <ThresholdPreview
              reviewThreshold={policyForm.reviewThreshold ?? 40}
              blockThreshold={policyForm.blockThreshold ?? 70}
            />

            <details className="asterlyth-disclosure pt-4 border-t border-zinc-200/70 dark:border-[#102060]">
              <summary className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 rounded-md py-0.5">
                <ChevronDown className="disclosure-chevron w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span>{c.corsTitle}</span>
              </summary>
              <div className="mt-3 space-y-1.5">
                <label htmlFor={originsId} className="block text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  {c.corsDescPre} <code className="font-mono">siteKey</code>{c.corsDescPost} <code className="font-mono">*.myapp.com</code>.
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
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 rounded-md resize-y"
                />
              </div>
            </details>

            <details className="asterlyth-disclosure pt-4 border-t border-zinc-200/70 dark:border-[#102060]">
              <summary className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 rounded-md py-0.5">
                <ChevronDown className="disclosure-chevron w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span>{c.retentionSection}</span>
              </summary>

              <div className="mt-3 space-y-3">
                <ToggleSwitch
                  checked={Boolean(policyForm.maskIpInLogs)}
                  onChange={val => setPolicyForm({ ...policyForm, maskIpInLogs: val })}
                  title={c.maskIpTitle}
                  description={c.maskIpDesc}
                />
                <div>
                  <div className="flex justify-between items-center text-xs font-medium text-zinc-700 dark:text-zinc-200 mb-1.5">
                    <span>{c.retentionPeriod}</span>
                    <span className="font-mono text-xs text-zinc-600 dark:text-zinc-300 tabular-nums">
                      {policyForm.retentionDays ?? 90} {c.days}
                    </span>
                  </div>
                  <RangeSlider
                    ariaLabel={c.retentionPeriod}
                    min={7}
                    max={365}
                    step={1}
                    value={policyForm.retentionDays ?? 90}
                    onChange={val => setPolicyForm({ ...policyForm, retentionDays: val })}
                  />
                </div>
                <button
                  type="button"
                  onClick={onPurgeExpired}
                  className="w-full py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  {c.purgeBtn(policyForm.retentionDays ?? 90)}
                </button>
              </div>
            </details>
          </div>
        </section>

        {/* Right Column: Toggleable Detection Rules & Weights */}
        <section className="lg:col-span-2 bg-white dark:bg-[#000020] rounded-lg border border-zinc-200/80 dark:border-[#102060] p-4 sm:p-5 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-200/70 dark:border-[#102060]">
            <div className="flex items-start gap-2.5">
              <span className="w-7 h-7 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-center shrink-0 mt-0.5">
                <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{c.signalsTitle}</h2>
                  <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-xs font-mono text-zinc-600 dark:text-zinc-300 tabular-nums">
                    {enabledCount}/{allRuleKeys.length} {c.active}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {c.signalsDesc}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => applyPreset('balanced')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                {c.resetDefaults}
              </button>
              <button
                type="button"
                onClick={onSavePolicy}
                className="px-3.5 py-1.5 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-white cursor-pointer"
              >
                {c.saveChanges}
              </button>
            </div>
          </div>

          {WEIGHT_GROUPS.map(group => {
            const activeInGroup = group.items.filter(({ key }) => getWeight(key) > 0).length;
            const allEnabled = activeInGroup === group.items.length;
            const groupTitle = isId && group.titleId ? group.titleId : group.title;
            const groupDesc = isId && group.descriptionId ? group.descriptionId : group.description;

            return (
              <div key={group.title} className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                        {groupTitle}
                      </h3>
                      <span className="text-xs font-mono text-zinc-400 tabular-nums">
                        {activeInGroup}/{group.items.length}
                      </span>
                    </div>
                    {groupDesc && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {groupDesc}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleGroup(group, !allEnabled)}
                    className="text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    {allEnabled ? c.disableAll : c.enableAll}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {group.items.map(item => {
                    const { key } = item;
                    const label = isId && item.labelId ? item.labelId : item.label;
                    const description = isId && item.descriptionId ? item.descriptionId : item.description;
                    const val = getWeight(key);
                    const enabled = val > 0;
                    const color = val >= 40 ? 'bg-red-500' : val >= 20 ? 'bg-amber-500' : 'bg-emerald-600';

                    return (
                      <div
                        key={key}
                        className={`p-3.5 rounded-lg border transition-colors ${
                          enabled
                            ? 'bg-zinc-50/70 dark:bg-zinc-900/80 border-zinc-200/80 dark:border-[#102060]'
                            : 'bg-zinc-50/30 dark:bg-zinc-950/40 border-zinc-200/50 dark:border-[#102060]/50 opacity-65'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                {label}
                              </span>
                              <span
                                className={`font-mono text-xs font-semibold px-1.5 py-0.5 rounded tabular-nums ${
                                  enabled
                                    ? 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200'
                                    : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-400'
                                }`}
                              >
                                {enabled ? `+${val} ${c.pts}` : c.off}
                              </span>
                            </div>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed mt-1">
                              {description}
                            </p>
                          </div>
                          <MiniSwitch
                            checked={enabled}
                            onChange={next => toggleRule(key, next)}
                            label={label}
                          />
                        </div>

                        {enabled && (
                          <div className="mt-3 pt-2.5 border-t border-zinc-200/60 dark:border-[#102060]/80 space-y-2">
                            <RangeSlider
                              ariaLabel={`${label} weight`}
                              min={5}
                              max={100}
                              step={5}
                              value={val}
                              colorClass={color}
                              onChange={nextVal => setWeight(key, nextVal)}
                            />
                            <div className="flex items-center justify-end gap-1">
                              {[
                                { label: c.impactLow, pts: 10 },
                                { label: c.impactMed, pts: 25 },
                                { label: c.impactHigh, pts: 45 }
                              ].map(level => (
                                <button
                                  key={level.pts}
                                  type="button"
                                  onClick={() => setWeight(key, level.pts)}
                                  className={`px-1.5 py-0.5 rounded text-xs font-medium border cursor-pointer transition-colors ${
                                    val === level.pts
                                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
                                      : 'bg-white dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 border-zinc-200 dark:border-[#102060] hover:text-zinc-900 dark:hover:text-zinc-100'
                                  }`}
                                >
                                  {level.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}
