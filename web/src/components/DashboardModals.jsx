import React from 'react';
import { X } from 'lucide-react';

export function NewProjectModal({ open, onClose, newProj, setNewProj, onSubmit }) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 bg-neutral-900/50 dark:bg-black/70 flex items-center justify-center p-4 z-50"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200 dark:border-neutral-800 shadow-lg w-full max-w-md p-6">
        <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100">New Website Project</h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 mb-4">
          Each website gets an isolated fingerprint database, API key, and scoring policy.
        </p>
        <form onSubmit={onSubmit} className="space-y-3.5">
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
              onClick={onClose}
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
  );
}

export function AuditLogModal({
  selectedLog,
  onClose,
  onInspectIp,
  onAddWhitelist,
  onEraseUser
}) {
  if (!selectedLog) return null;

  let riskSignals = [];
  let browserSignals = {};
  try { riskSignals = JSON.parse(selectedLog.risk_signals_json || '[]'); } catch {}
  try { browserSignals = JSON.parse(selectedLog.browser_signals_json || '{}'); } catch {}

  return (
    <div
      className="fixed inset-0 bg-neutral-900/50 dark:bg-black/70 flex items-center justify-center p-4 z-50"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100">Verification Audit Details</h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-mono">{selectedLog.user_id}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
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
              onClick={() => onInspectIp(selectedLog.ip_address)}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              Inspect IP
            </button>
            <button
              type="button"
              onClick={() => onAddWhitelist({ type: 'ip', value: selectedLog.ip_address, note: `From log #${selectedLog.id}` })}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              Whitelist IP
            </button>
            <button
              type="button"
              onClick={() => onAddWhitelist({ type: 'device', value: selectedLog.device_fingerprint, note: `From log #${selectedLog.id}` })}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              Whitelist Device
            </button>
            <button
              type="button"
              onClick={() => onAddWhitelist({ type: 'user', value: selectedLog.user_id, note: `From log #${selectedLog.id}` })}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              Whitelist User
            </button>
          </div>
          <button
            type="button"
            onClick={() => onEraseUser(selectedLog.user_id)}
            className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
          >
            Erase User Data (GDPR)
          </button>
        </div>
      </div>
    </div>
  );
}
