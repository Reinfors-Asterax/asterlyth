import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy, Eye, EyeOff, X } from 'lucide-react';
import { closeDialogWithAnimation, isPointerOutside } from '../lib/topLayer';

function useModalDialog(open, onClose, lightDismiss = true) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.removeAttribute('data-closing');
      dialog.showModal();
    } else if (!open && dialog.open) {
      closeDialogWithAnimation(dialog);
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (e) => {
      e.preventDefault();
      closeDialogWithAnimation(dialog);
    };

    const handleClose = () => {
      dialog.returnValue = '';
      if (open) onClose();
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);

    let cleanupLightDismiss;
    if (lightDismiss && !('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const onPointerDown = (e) => {
        pressedOutside = isPointerOutside(e, dialog);
      };
      const onPointerUp = (e) => {
        if (pressedOutside && isPointerOutside(e, dialog)) {
          closeDialogWithAnimation(dialog);
        }
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupLightDismiss = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
      cleanupLightDismiss?.();
    };
  }, [open, onClose, lightDismiss]);

  return dialogRef;
}

export function NewProjectModal({ open, onClose, newProj, setNewProj, onSubmit }) {
  const titleId = useId();
  const siteNameId = useId();
  const webhookId = useId();
  const dialogRef = useModalDialog(open, onClose, true);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' })}
      className="asterlyth-dialog"
      style={{ '--dialog-max-w': '28rem' }}
    >
      <div className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[14px] border border-[#1c1814]/15 dark:border-[#f3ede2]/12 shadow-lg w-full p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 id={titleId} className="text-base font-bold text-neutral-900 dark:text-neutral-100">
              New Website Project
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 mb-4">
              Each website gets an isolated fingerprint database, API key, and scoring policy.
            </p>
          </div>
          <button
            type="button"
            onClick={() => closeDialogWithAnimation(dialogRef.current)}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5">
          <div>
            <label htmlFor={siteNameId} className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
              Website / App Name
            </label>
            <input
              id={siteNameId}
              name="siteName"
              type="text"
              required
              autoFocus
              value={newProj.siteName}
              onChange={e => setNewProj({ ...newProj, siteName: e.target.value })}
              placeholder="My SaaS App"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor={webhookId} className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
              Webhook URL (Optional)
            </label>
            <input
              id={webhookId}
              name="webhookUrl"
              type="url"
              value={newProj.webhookUrl}
              onChange={e => setNewProj({ ...newProj, webhookUrl: e.target.value })}
              placeholder="https://myapp.com/webhooks/asterlyth"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => closeDialogWithAnimation(dialogRef.current)}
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
    </dialog>
  );
}

export function ConfirmDialog({ config, onClose }) {
  const titleId = useId();
  const descId = useId();
  const open = Boolean(config);
  const dialogRef = useModalDialog(open, onClose, false);

  function handleConfirm() {
    const action = config?.onConfirm;
    closeDialogWithAnimation(dialogRef.current);
    action?.();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="asterlyth-dialog"
      style={{ '--dialog-max-w': '26rem' }}
    >
      {config && (
        <div className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[14px] border border-[#1c1814]/15 dark:border-[#f3ede2]/12 shadow-lg w-full p-6 space-y-4">
          <div>
            <h1 id={titleId} className="text-base font-bold text-neutral-900 dark:text-neutral-100">
              {config.title}
            </h1>
            <p id={descId} className="text-xs text-neutral-600 dark:text-neutral-300 mt-1.5 leading-relaxed">
              {config.message}
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              autoFocus
              onClick={() => closeDialogWithAnimation(dialogRef.current)}
              className="px-3.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
            >
              {config.confirmLabel || 'Confirm'}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

export function SecretRevealModal({ config, onClose, onCopy }) {
  const titleId = useId();
  const descId = useId();
  const open = Boolean(config);
  const dialogRef = useModalDialog(open, onClose, false);

  function copySecret(value, label) {
    if (!value) return;
    navigator.clipboard?.writeText(value);
    onCopy?.(`${label} copied`);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="asterlyth-dialog"
      style={{ '--dialog-max-w': '30rem' }}
    >
      {config && (
        <div className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[14px] border border-[#1c1814]/15 dark:border-[#f3ede2]/12 shadow-lg w-full p-6 space-y-4">
          <div>
            <h1 id={titleId} className="text-base font-bold text-neutral-900 dark:text-neutral-100">
              {config.title}
            </h1>
            <p id={descId} className="text-xs text-amber-700 dark:text-amber-300 mt-1.5 leading-relaxed">
              {config.subtitle}
            </p>
          </div>

          <div className="space-y-3">
            {config.apiKey && (
              <div>
                <div className="text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  API Key (Secret)
                </div>
                <div className="flex gap-1.5">
                  <input
                    readOnly
                    value={config.apiKey}
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 rounded-md"
                  />
                  <button
                    type="button"
                    onClick={() => copySecret(config.apiKey, 'API Key')}
                    className="px-3 py-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    Copy
                  </button>
                </div>
              </div>
            )}

            {config.webhookSecret && (
              <div>
                <div className="text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Webhook Secret (HMAC-SHA256)
                </div>
                <div className="flex gap-1.5">
                  <input
                    readOnly
                    value={config.webhookSecret}
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 rounded-md"
                  />
                  <button
                    type="button"
                    onClick={() => copySecret(config.webhookSecret, 'Webhook secret')}
                    className="px-3 py-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    Copy
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              autoFocus
              onClick={() => closeDialogWithAnimation(dialogRef.current)}
              className="px-4 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

export function AuditLogModal({
  lang = 'en',
  selectedLog,
  onClose,
  onInspectIp,
  onAddWhitelist,
  onEraseUser
}) {
  const titleId = useId();
  const open = Boolean(selectedLog);
  const dialogRef = useModalDialog(open, onClose, true);
  const [revealIp, setRevealIp] = useState(false);
  const [copiedField, setCopiedField] = useState(null);
  const [clusterAccounts, setClusterAccounts] = useState([]);
  const [clusterLoading, setClusterLoading] = useState(false);
  const isId = lang === 'id';

  useEffect(() => {
    setRevealIp(false);
    setCopiedField(null);
    setClusterAccounts([]);
    if (!selectedLog?.user_id || !selectedLog?.site_id) return;
    let cancelled = false;
    setClusterLoading(true);
    fetch(`/api/dashboard/projects/${selectedLog.site_id}/cluster?userId=${encodeURIComponent(selectedLog.user_id)}`, {
      credentials: 'include'
    })
      .then(r => r.json())
      .then(data => {
        if (!cancelled && data?.success) {
          setClusterAccounts(data.linkedAccounts || []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setClusterLoading(false);
      });
    return () => { cancelled = true; };
  }, [selectedLog?.id, selectedLog?.user_id, selectedLog?.site_id]);

  function copyValue(field, value) {
    if (!value) return;
    navigator.clipboard?.writeText(String(value));
    setCopiedField(field);
    setTimeout(() => setCopiedField(prev => (prev === field ? null : prev)), 1500);
  }

  let riskSignals = [];
  let browserSignals = {};
  if (selectedLog) {
    try { riskSignals = JSON.parse(selectedLog.risk_signals_json || '[]'); } catch {}
    try { browserSignals = JSON.parse(selectedLog.browser_signals_json || '{}'); } catch {}
  }

  const statusTone =
    selectedLog?.status === 'passed'
      ? {
          dot: 'bg-[#156946] dark:bg-[#4cc38a]',
          text: 'text-[#156946] dark:text-[#4cc38a]',
          bg: 'bg-[#156946]/8 dark:bg-[#4cc38a]/10 border-[#156946]/25 dark:border-[#4cc38a]/25',
          label: isId ? 'Lolos' : 'Passed'
        }
      : selectedLog?.status === 'review'
        ? {
            dot: 'bg-[#b45309] dark:bg-[#e0a458]',
            text: 'text-[#b45309] dark:text-[#e0a458]',
            bg: 'bg-[#b45309]/8 dark:bg-[#e0a458]/10 border-[#b45309]/25 dark:border-[#e0a458]/25',
            label: isId ? 'Perlu Tinjauan' : 'Review'
          }
        : {
            dot: 'bg-[#b91c1c] dark:bg-[#e5484d]',
            text: 'text-[#b91c1c] dark:text-[#e5484d]',
            bg: 'bg-[#b91c1c]/8 dark:bg-[#e5484d]/10 border-[#b91c1c]/25 dark:border-[#e5484d]/25',
            label: isId ? 'Diblokir' : 'Blocked'
          };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' })}
      className="asterlyth-dialog"
      style={{ '--dialog-max-w': '44rem' }}
    >
      {selectedLog && (
        <div className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[16px] border border-[#1c1814]/15 dark:border-[#f3ede2]/12 shadow-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 text-[#1c1814] dark:text-[#f3ede2]">
          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 id={titleId} className="font-serif font-normal text-2xl leading-tight text-[#1c1814] dark:text-[#f3ede2]">
                {isId ? 'Detail Audit Verifikasi' : 'Verification Audit Details'}
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs font-mono text-[#635b50] dark:text-[#948b7e]">
                <button
                  type="button"
                  onClick={() => copyValue('user', selectedLog.user_id)}
                  className="inline-flex items-center gap-1.5 hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors cursor-pointer"
                  title={isId ? 'Salin User ID' : 'Copy User ID'}
                >
                  <span>{selectedLog.user_id}</span>
                  {copiedField === 'user'
                    ? <Check className="w-3.5 h-3.5 text-[#156946] dark:text-[#4cc38a]" strokeWidth={1.5} />
                    : <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />}
                </button>
                {selectedLog.verified_at && (
                  <span className="tabular-nums">· {new Date(selectedLog.verified_at).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US')}</span>
                )}
              </div>
            </div>
            <button
              type="button"
              autoFocus
              onClick={() => closeDialogWithAnimation(dialogRef.current)}
              aria-label={isId ? 'Tutup detail audit' : 'Close audit details'}
              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-[8px] hover:bg-[#f3ede3] dark:hover:bg-[#26221e] text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>

          {/* Verdict Banner */}
          <div className={`p-4 rounded-[12px] border text-xs space-y-1.5 ${statusTone.bg}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`inline-flex items-center gap-2 text-sm font-medium ${statusTone.text}`}>
                <span className={`w-2 h-2 rounded-full ${statusTone.dot}`} aria-hidden="true" />
                {statusTone.label}
              </span>
              <span className="font-mono text-sm font-medium text-[#1c1814] dark:text-[#f3ede2] tabular-nums">
                {isId ? 'Skor' : 'Risk'} {selectedLog.risk_score}/100
              </span>
            </div>
            <p className="text-xs text-[#574f45] dark:text-[#b8afa2] leading-relaxed">
              {selectedLog.outcome_reason || (isId ? 'Tidak ada alasan tambahan tercatat.' : 'No reason recorded.')}
            </p>
            {selectedLog.is_alt && selectedLog.matched_user_id && (
              <div className="pt-1 text-xs font-mono text-[#574f45] dark:text-[#b8afa2]">
                {isId ? 'Cocok dengan akun:' : 'Matched account:'}{' '}
                <span className="text-[#1c1814] dark:text-[#f3ede2] font-medium">{selectedLog.matched_user_id}</span>
              </div>
            )}
          </div>

          {/* Alt-Ring Cluster */}
          {(clusterLoading || clusterAccounts.length > 0) && (
            <div className="p-3 rounded-[8px] border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#faf7f2] dark:bg-[#191613] space-y-2">
              <div className="text-xs font-mono text-[#635b50] dark:text-[#948b7e]">
                {isId ? 'Klaster Alt-Ring Terkait' : 'Alt-Ring Cluster'} ({clusterAccounts.length})
              </div>
              {clusterLoading ? (
                <div className="text-xs text-[#635b50] dark:text-[#948b7e]">Loading cluster...</div>
              ) : (
                <div className="space-y-1.5">
                  {clusterAccounts.slice(0, 6).map(acc => (
                    <div key={acc.userId} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-[#1c1814] dark:text-[#f3ede2]">{acc.userId}</span>
                      <div className="flex flex-wrap items-center gap-1">
                        {acc.matchedBy.map(edge => (
                          <span key={edge} className="px-1.5 py-0.5 rounded bg-[#f3ede3] dark:bg-[#2a2621] font-mono text-[10px] text-[#574f45] dark:text-[#b8afa2]">
                            {edge}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Risk Signals */}
          <div>
            <h2 className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] mb-2">
              {isId ? 'Rincian sinyal risiko' : 'Risk signal breakdown'}
            </h2>
            {riskSignals.length === 0 ? (
              <p className="text-xs text-[#635b50] dark:text-[#948b7e] py-2">
                {isId ? 'Tidak ada sinyal risiko yang terpicu.' : 'No risk signals triggered.'}
              </p>
            ) : (
              <ul className="divide-y divide-[#1c1814]/8 dark:divide-[#f3ede2]/8 rounded-[10px] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#141210]/60 overflow-hidden">
                {riskSignals.map((sig, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                    <span className="text-[#1c1814] dark:text-[#f3ede2]">{sig.label}</span>
                    <span className="font-mono text-[#574f45] dark:text-[#b8afa2] tabular-nums shrink-0">
                      +{sig.points} {isId ? 'poin' : 'pts'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Telemetry */}
          <div>
            <h2 className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] mb-2">
              {isId ? 'Telemetri perangkat & browser' : 'Device & browser telemetry'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-[10px] bg-[#faf7f2] dark:bg-[#141210]/60 border border-[#1c1814]/10 dark:border-[#f3ede2]/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#635b50] dark:text-[#948b7e]">
                    {isId ? 'Hash perangkat' : 'Device fingerprint'}
                  </span>
                  {selectedLog.device_fingerprint && (
                    <button
                      type="button"
                      onClick={() => copyValue('fp', selectedLog.device_fingerprint)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer"
                    >
                      {copiedField === 'fp'
                        ? <Check className="w-3.5 h-3.5 text-[#156946] dark:text-[#4cc38a]" strokeWidth={1.5} />
                        : <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />}
                      <span>{copiedField === 'fp' ? (isId ? 'Disalin' : 'Copied') : (isId ? 'Salin' : 'Copy')}</span>
                    </button>
                  )}
                </div>
                <div className="font-mono text-[#1c1814] dark:text-[#f3ede2] truncate mt-1">
                  {selectedLog.device_fingerprint || '—'}
                </div>
              </div>

              <div className="p-3 rounded-[10px] bg-[#faf7f2] dark:bg-[#141210]/60 border border-[#1c1814]/10 dark:border-[#f3ede2]/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#635b50] dark:text-[#948b7e]">
                    {isId ? 'Alamat IP' : 'IP address'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRevealIp(v => !v)}
                    aria-pressed={revealIp}
                    aria-label={revealIp ? 'Blur IP address' : 'Reveal IP address'}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer"
                  >
                    {revealIp ? <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} /> : <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />}
                    {revealIp ? (isId ? 'Samarkan' : 'Hide') : (isId ? 'Lihat' : 'Reveal')}
                  </button>
                </div>
                <div
                  data-revealed={revealIp ? 'true' : 'false'}
                  className="font-mono text-[#1c1814] dark:text-[#f3ede2] ip-privacy-reveal mt-1"
                >
                  {selectedLog.ip_address}
                </div>
              </div>

              <div className="p-3 rounded-[10px] bg-[#faf7f2] dark:bg-[#141210]/60 border border-[#1c1814]/10 dark:border-[#f3ede2]/10">
                <div className="text-xs text-[#635b50] dark:text-[#948b7e]">Platform / Browser</div>
                <div className="text-[#1c1814] dark:text-[#f3ede2] mt-1">
                  {selectedLog.platform || (isId ? 'Tidak disimpan' : 'Not retained')} ({browserSignals.browserFamily || (isId ? 'Tidak disimpan' : 'Not retained')})
                </div>
              </div>

              <div className="p-3 rounded-[10px] bg-[#faf7f2] dark:bg-[#141210]/60 border border-[#1c1814]/10 dark:border-[#f3ede2]/10">
                <div className="text-xs text-[#635b50] dark:text-[#948b7e]">
                  {isId ? 'Layar / CPU' : 'Screen / CPU cores'}
                </div>
                <div className="text-[#1c1814] dark:text-[#f3ede2] mt-1 tabular-nums">
                  {selectedLog.screen_res || (isId ? 'Tidak disimpan' : 'Not retained')} · {selectedLog.cpu_cores || 0} cores
                </div>
              </div>

              <div className="sm:col-span-2 p-3 rounded-[10px] bg-[#faf7f2] dark:bg-[#141210]/60 border border-[#1c1814]/10 dark:border-[#f3ede2]/10">
                <div className="text-xs text-[#635b50] dark:text-[#948b7e]">GPU / WebGL Renderer</div>
                <div className="font-mono text-xs text-[#1c1814] dark:text-[#f3ede2] break-all mt-1">
                  {browserSignals.webglRenderer || selectedLog.gpu_model || (isId ? 'Tidak disimpan' : 'Not retained')}
                </div>
              </div>
            </div>
          </div>

          {/* Grouped Actions Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onInspectIp(selectedLog.ip_address)}
                className="min-h-8 px-3 py-1.5 rounded-[8px] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#211e1a] text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] transition-colors cursor-pointer"
              >
                {isId ? 'Cek IP' : 'Inspect IP'}
              </button>

              <div className="inline-flex items-center rounded-[8px] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#211e1a] divide-x divide-[#1c1814]/12 dark:divide-[#f3ede2]/12 overflow-hidden">
                <span className="px-2.5 py-1.5 text-xs font-mono text-[#635b50] dark:text-[#948b7e]">
                  {isId ? 'Izinkan:' : 'Allow:'}
                </span>
                <button
                  type="button"
                  onClick={() => onAddWhitelist({ type: 'ip', value: selectedLog.ip_address, note: `From log #${selectedLog.id}` })}
                  className="min-h-8 px-2.5 py-1.5 text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] transition-colors cursor-pointer"
                >
                  IP
                </button>
                <button
                  type="button"
                  onClick={() => onAddWhitelist({ type: 'device', value: selectedLog.device_fingerprint, note: `From log #${selectedLog.id}` })}
                  className="min-h-8 px-2.5 py-1.5 text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] transition-colors cursor-pointer"
                >
                  {isId ? 'Perangkat' : 'Device'}
                </button>
                <button
                  type="button"
                  onClick={() => onAddWhitelist({ type: 'user', value: selectedLog.user_id, note: `From log #${selectedLog.id}` })}
                  className="min-h-8 px-2.5 py-1.5 text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] transition-colors cursor-pointer"
                >
                  User
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onEraseUser(selectedLog.user_id)}
              className="min-h-8 px-3 py-1.5 rounded-[8px] border border-[#b91c1c]/30 dark:border-[#e5484d]/30 text-xs font-medium text-[#b91c1c] dark:text-[#e5484d] hover:bg-[#b91c1c]/8 dark:hover:bg-[#e5484d]/12 transition-colors cursor-pointer"
            >
              {isId ? 'Hapus Data User' : 'Erase User Data'}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

export function ProjectSettingsModal({ open, onClose, project, onSave, onDelete }) {
  const titleId = useId();
  const nameId = useId();
  const dialogRef = useModalDialog(open, onClose, true);
  const [siteName, setSiteName] = useState(project?.siteName || '');
  const [status, setStatus] = useState(project?.status || 'active');

  useEffect(() => {
    if (project) {
      setSiteName(project.siteName || '');
      setStatus(project.status || 'active');
    }
  }, [project?.id, open]);

  async function handleSubmit(e) {
    e.preventDefault();
    const ok = await onSave({ siteName: siteName.trim(), status });
    if (ok) closeDialogWithAnimation(dialogRef.current);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' })}
      className="asterlyth-dialog"
      style={{ '--dialog-max-w': '28rem' }}
    >
      {project && (
        <div className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[14px] border border-[#1c1814]/15 dark:border-[#f3ede2]/12 shadow-lg w-full p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 id={titleId} className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Project Settings
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-mono">{project.siteKey}</p>
            </div>
            <button
              type="button"
              onClick={() => closeDialogWithAnimation(dialogRef.current)}
              aria-label="Close project settings"
              className="p-1.5 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor={nameId} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Website Name
              </label>
              <input
                id={nameId}
                type="text"
                required
                minLength={2}
                value={siteName}
                onChange={e => setSiteName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 rounded-md"
              />
            </div>

            <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60">
              <div>
                <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">API Status</div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {status === 'active' ? 'Accepting verification requests' : 'Paused — API keys temporarily rejected'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStatus(s => (s === 'active' ? 'revoked' : 'active'))}
                className="px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {status === 'active' ? 'Pause Keys' : 'Resume Keys'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-200/70 dark:border-zinc-800">
              <button
                type="button"
                onClick={onDelete}
                className="px-3 py-1.5 rounded-md border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
              >
                Delete Project
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => closeDialogWithAnimation(dialogRef.current)}
                  className="px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-white cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </dialog>
  );
}

export function AccountSettingsModal({
  open,
  onClose,
  developer,
  onUpdateProfile,
  onChangePassword,
  onScheduleDeletion,
  onCancelDeletion
}) {
  const titleId = useId();
  const nameId = useId();
  const currentPwId = useId();
  const newPwId = useId();
  const deletePwId = useId();
  const dialogRef = useModalDialog(open, onClose, true);
  const [name, setName] = useState(developer?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [showDeleteForm, setShowDeleteForm] = useState(false);
  const [deletionBusy, setDeletionBusy] = useState(false);

  useEffect(() => {
    if (developer) setName(developer.name || '');
    setCurrentPassword('');
    setNewPassword('');
    setDeletePassword('');
    setShowDeleteForm(false);
  }, [developer?.name, open]);

  async function handleSaveName(e) {
    e.preventDefault();
    await onUpdateProfile(name.trim());
  }

  async function handleSavePassword(e) {
    e.preventDefault();
    const ok = await onChangePassword(currentPassword, newPassword);
    if (ok) {
      setCurrentPassword('');
      setNewPassword('');
    }
  }

  async function handleRequestDeletion(e) {
    e.preventDefault();
    if (!onScheduleDeletion || !deletePassword) return;
    setDeletionBusy(true);
    try {
      const ok = await onScheduleDeletion(deletePassword);
      if (ok) {
        setDeletePassword('');
        setShowDeleteForm(false);
      }
    } finally {
      setDeletionBusy(false);
    }
  }

  async function handleCancelScheduled() {
    if (!onCancelDeletion) return;
    setDeletionBusy(true);
    try {
      await onCancelDeletion();
    } finally {
      setDeletionBusy(false);
    }
  }

  const deletionDateLabel = developer?.deleteScheduledAt
    ? new Date(developer.deleteScheduledAt).toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      })
    : '';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' })}
      className="asterlyth-dialog"
      style={{ '--dialog-max-w': '28rem' }}
    >
      {developer && (
        <div className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[14px] border border-[#1c1814]/15 dark:border-[#f3ede2]/12 shadow-lg w-full p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 id={titleId} className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Account Settings
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{developer.email}</p>
            </div>
            <button
              type="button"
              onClick={() => closeDialogWithAnimation(dialogRef.current)}
              aria-label="Close account settings"
              className="p-1.5 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveName} className="space-y-2.5">
            <label htmlFor={nameId} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Display / Organization Name
            </label>
            <div className="flex gap-2">
              <input
                id={nameId}
                type="text"
                required
                minLength={2}
                value={name}
                onChange={e => setName(e.target.value)}
                className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 rounded-md"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-white cursor-pointer"
              >
                Save
              </button>
            </div>
          </form>

          <form onSubmit={handleSavePassword} className="space-y-3 pt-4 border-t border-zinc-200/70 dark:border-zinc-800">
            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Change Password</div>
            <div>
              <label htmlFor={currentPwId} className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Current Password
              </label>
              <input
                id={currentPwId}
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={e => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 rounded-md"
              />
            </div>
            <div>
              <label htmlFor={newPwId} className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                New Password
              </label>
              <input
                id={newPwId}
                type="password"
                autoComplete="new-password"
                minLength={6}
                required
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3 py-1.5 text-xs bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 rounded-md"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-md border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Update Password
            </button>
          </form>

          <div className="space-y-3 pt-4 border-t border-red-200/70 dark:border-red-900/40">
            <div className="text-xs font-semibold text-red-700 dark:text-red-400">Delete Account</div>

            {developer.deleteScheduledAt ? (
              <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 space-y-2.5">
                <p className="text-xs text-red-800 dark:text-red-300 leading-relaxed">
                  {developer.deleteInitiatedBy === 'admin'
                    ? `An administrator scheduled your account for permanent deletion on ${deletionDateLabel}.`
                    : `Your account is scheduled for permanent deletion on ${deletionDateLabel}.`}
                </p>
                {developer.deleteReason && (
                  <p className="text-[11px] text-red-700 dark:text-red-300/90">
                    Reason: {developer.deleteReason}
                  </p>
                )}
                {developer.deleteInitiatedBy === 'admin' ? (
                  <p className="text-[11px] font-medium text-red-700 dark:text-red-400">
                    This deletion was initiated by an administrator and cannot be cancelled from your profile.
                  </p>
                ) : (
                  <button
                    type="button"
                    disabled={deletionBusy}
                    onClick={handleCancelScheduled}
                    className="w-full py-2 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {deletionBusy ? 'Cancelling...' : 'Cancel Scheduled Deletion'}
                  </button>
                )}
              </div>
            ) : !showDeleteForm ? (
              <div className="space-y-2">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Permanently delete your account, projects, API keys, and verification logs after a 7-day grace period. You can cancel anytime within 7 days.
                </p>
                <button
                  type="button"
                  onClick={() => setShowDeleteForm(true)}
                  className="w-full py-2 rounded-md border border-red-300 dark:border-red-800/70 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  Delete Account (7-Day Grace Period)
                </button>
              </div>
            ) : (
              <form onSubmit={handleRequestDeletion} className="space-y-2.5 p-3 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20">
                <label htmlFor={deletePwId} className="block text-[11px] font-medium text-red-800 dark:text-red-300">
                  Confirm your password to schedule deletion in 7 days
                </label>
                <input
                  id={deletePwId}
                  type="password"
                  autoComplete="current-password"
                  required
                  value={deletePassword}
                  onChange={e => setDeletePassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full px-3 py-1.5 text-xs bg-white dark:bg-zinc-900 border border-red-300 dark:border-red-800 text-zinc-900 dark:text-zinc-100 rounded-md"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => { setShowDeleteForm(false); setDeletePassword(''); }}
                    className="flex-1 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={deletionBusy}
                    className="flex-1 py-1.5 rounded-md bg-red-700 hover:bg-red-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {deletionBusy ? 'Scheduling...' : 'Confirm 7-Day Deletion'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
