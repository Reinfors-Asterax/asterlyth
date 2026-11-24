import React, { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { WEIGHT_GROUPS } from '../lib/api';
import { RangeSlider, ThresholdPreview, ToggleSwitch } from './PolicyControls';

export function ScoringTab({
  policyForm,
  setPolicyForm,
  defaultWeights,
  hasUnsavedPolicy,
  onSavePolicy,
  onDiscardPolicy,
  onPurgeExpired
}) {
  const originsId = useId();
  if (!policyForm) return null;

  const originsText = Array.isArray(policyForm.allowedOrigins)
    ? policyForm.allowedOrigins.join('\n')
    : '';

  return (
    <div className="space-y-4">
      {hasUnsavedPolicy && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/40 text-xs"
        >
          <span className="font-medium text-amber-900 dark:text-amber-200">
            You have unsaved changes to your protection rules.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDiscardPolicy}
              className="px-2.5 py-1 rounded-md border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 font-medium cursor-pointer"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={onSavePolicy}
              className="px-3 py-1 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold hover:bg-zinc-800 dark:hover:bg-white cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
      <section className="bg-white dark:bg-zinc-900/50 rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-4 sm:p-5 space-y-5">
        <div>
          <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Security Policies</h2>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">Thresholds &amp; automated gatekeeping</p>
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
            <div className="flex justify-between items-center text-xs font-medium text-zinc-700 dark:text-zinc-200 mb-1.5">
              <span>PoW Difficulty</span>
              <span className="font-mono text-[11px] text-zinc-600 dark:text-zinc-300 tabular-nums">
                {policyForm.powDifficulty ?? 4} zeroes
              </span>
            </div>
            <RangeSlider
              ariaLabel="PoW Difficulty"
              min={1}
              max={5}
              step={1}
              value={policyForm.powDifficulty ?? 4}
              onChange={val => setPolicyForm({ ...policyForm, powDifficulty: val })}
            />
          </div>

          <div>
            <div className="flex justify-between items-center text-xs font-medium text-zinc-700 dark:text-zinc-200 mb-1.5">
              <span>Review Threshold</span>
              <span className="font-mono text-[11px] text-amber-600 dark:text-amber-400 tabular-nums">
                {policyForm.reviewThreshold ?? 40}/100
              </span>
            </div>
            <RangeSlider
              ariaLabel="Review Threshold"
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
            <div className="flex justify-between items-center text-xs font-medium text-zinc-700 dark:text-zinc-200 mb-1.5">
              <span>Block Threshold</span>
              <span className="font-mono text-[11px] text-red-600 dark:text-red-400 tabular-nums">
                {policyForm.blockThreshold ?? 70}/100
              </span>
            </div>
            <RangeSlider
              ariaLabel="Block Threshold"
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

          <details className="astgat-disclosure pt-4 border-t border-zinc-200/70 dark:border-zinc-800">
            <summary className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 rounded-md py-0.5">
              <ChevronDown className="disclosure-chevron w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span>Allowed Domains (CORS)</span>
            </summary>
            <div className="mt-3 space-y-1.5">
              <label htmlFor={originsId} className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                One domain per line (leave empty to allow any origin). Supports wildcards like <code className="font-mono">*.myapp.com</code>.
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

          <details className="astgat-disclosure pt-4 border-t border-zinc-200/70 dark:border-zinc-800">
            <summary className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 rounded-md py-0.5">
              <ChevronDown className="disclosure-chevron w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span>Data Retention &amp; Masking</span>
            </summary>

            <div className="mt-3 space-y-3">
              <ToggleSwitch
                checked={Boolean(policyForm.maskIpInLogs)}
                onChange={val => setPolicyForm({ ...policyForm, maskIpInLogs: val })}
                title="Mask IPs in Logs"
                description="Truncate last IP octet when storing records"
              />
              <div>
                <div className="flex justify-between items-center text-xs font-medium text-zinc-700 dark:text-zinc-200 mb-1.5">
                  <span>Retention Period</span>
                  <span className="font-mono text-[11px] text-zinc-600 dark:text-zinc-300 tabular-nums">
                    {policyForm.retentionDays ?? 90} days
                  </span>
                </div>
                <RangeSlider
                  ariaLabel="Log Retention Period"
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
                Purge Logs Older Than {policyForm.retentionDays ?? 90} Days
              </button>
            </div>
          </details>
        </div>
      </section>

      <section className="lg:col-span-2 bg-white dark:bg-zinc-900/50 rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-4 sm:p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-200/70 dark:border-zinc-800">
          <div>
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Risk Scoring Weights</h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">Fine-tune points added for each hardware &amp; integrity signal</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPolicyForm({
                blockVpn: true,
                requireDesktop: false,
                powEnabled: true,
                powDifficulty: 4,
                reviewThreshold: 40,
                blockThreshold: 70,
                weights: { ...defaultWeights }
              })}
              className="px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Reset Defaults
            </button>
            <button
              type="button"
              onClick={onSavePolicy}
              className="px-3.5 py-1.5 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-white cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </div>

        {WEIGHT_GROUPS.map(group => (
          <div key={group.title} className="space-y-2.5">
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              {group.title}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {group.items.map(({ key, label }) => {
                const val = policyForm.weights?.[key] ?? defaultWeights[key] ?? 0;
                const color = val >= 40 ? 'bg-red-500' : val >= 20 ? 'bg-amber-500' : 'bg-emerald-600';
                return (
                  <div key={key} className="p-3 rounded-md bg-zinc-50/70 dark:bg-zinc-900/80 border border-zinc-200/70 dark:border-zinc-800">
                    <div className="flex justify-between items-center mb-2 gap-2">
                      <span className="text-xs font-medium text-zinc-700 dark:text-zinc-200">{label}</span>
                      <span className="font-mono text-[11px] font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                        {val} pts
                      </span>
                    </div>
                    <RangeSlider
                      ariaLabel={`${label} weight`}
                      min={0}
                      max={100}
                      step={5}
                      value={val}
                      colorClass={color}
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
      </section>
      </div>
    </div>
  );
}
