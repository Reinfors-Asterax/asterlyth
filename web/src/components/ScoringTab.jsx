import React from 'react';
import { WEIGHT_GROUPS } from '../lib/api';
import { RangeSlider, ThresholdPreview, ToggleSwitch } from './PolicyControls';

export function ScoringTab({
  policyForm,
  setPolicyForm,
  defaultWeights,
  onSavePolicy,
  onPurgeExpired
}) {
  if (!policyForm) return null;

  return (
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
              ariaLabel="PoW Difficulty"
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
              <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-mono text-[11px] tabular-nums">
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
            <div className="flex justify-between items-center text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1.5">
              <span>Block Threshold</span>
              <span className="px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 font-mono text-[11px] tabular-nums">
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
              onClick={onSavePolicy}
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
      </div>
    </div>
  );
}
