import React, { useEffect, useId, useRef, useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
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

export function AuditLogModal({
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

  useEffect(() => {
    setRevealIp(false);
  }, [selectedLog?.id]);

  let riskSignals = [];
  let browserSignals = {};
  if (selectedLog) {
    try { riskSignals = JSON.parse(selectedLog.risk_signals_json || '[]'); } catch {}
    try { browserSignals = JSON.parse(selectedLog.browser_signals_json || '{}'); } catch {}
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' })}
      className="asterlyth-dialog"
      style={{ '--dialog-max-w': '42rem' }}
    >
      {selectedLog && (
        <div className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[16px] border border-[#1c1814]/15 dark:border-[#f3ede2]/12 shadow-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 id={titleId} className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                Verification Audit Details
              </h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-mono">{selectedLog.user_id}</p>
            </div>
            <button
              type="button"
              autoFocus
              onClick={() => closeDialogWithAnimation(dialogRef.current)}
              aria-label="Close audit details"
              className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200/80 dark:border-neutral-700/80 text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-neutral-700 dark:text-neutral-300">Outcome</span>
              <span className="font-bold uppercase text-neutral-900 dark:text-neutral-100 tabular-nums">
                {selectedLog.status} ({selectedLog.risk_score}/100)
              </span>
            </div>
            <div className="text-neutral-600 dark:text-neutral-300">{selectedLog.outcome_reason || 'No reason recorded.'}</div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 mb-2">
              Risk Signal Breakdown
            </h2>
            {riskSignals.length === 0 ? (
              <p className="text-xs text-neutral-400 dark:text-neutral-500">No risk signals triggered.</p>
            ) : (
              <div className="space-y-1.5">
                {riskSignals.map((sig, i) => (
                  <div key={i} className="flex items-center justify-between px-3 py-2 rounded-lg bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200/60 dark:border-neutral-700/60 text-xs">
                    <span className="text-neutral-700 dark:text-neutral-200">{sig.label}</span>
                    <span className="font-mono font-bold text-neutral-900 dark:text-neutral-100 tabular-nums">+{sig.points} pts</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 mb-2">
              Device &amp; Browser Telemetry
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200/60 dark:border-neutral-700/60">
                <div className="text-[10px] text-neutral-400 dark:text-neutral-500">Device Fingerprint</div>
                <div className="font-mono text-neutral-800 dark:text-neutral-200 truncate">{selectedLog.device_fingerprint}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200/60 dark:border-neutral-700/60">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-neutral-400 dark:text-neutral-500">IP Address</span>
                  <button
                    type="button"
                    onClick={() => setRevealIp(v => !v)}
                    aria-pressed={revealIp}
                    aria-label={revealIp ? 'Blur IP address' : 'Reveal IP address'}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
                  >
                    {revealIp ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    {revealIp ? 'Hide' : 'Reveal'}
                  </button>
                </div>
                <div
                  data-revealed={revealIp ? 'true' : 'false'}
                  className="font-mono text-neutral-800 dark:text-neutral-200 ip-privacy-reveal mt-0.5"
                >
                  {selectedLog.ip_address}
                </div>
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

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-neutral-100 dark:border-zinc-800">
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

export function AccountSettingsModal({ open, onClose, developer, onUpdateProfile, onChangePassword }) {
  const titleId = useId();
  const nameId = useId();
  const currentPwId = useId();
  const newPwId = useId();
  const dialogRef = useModalDialog(open, onClose, true);
  const [name, setName] = useState(developer?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    if (developer) setName(developer.name || '');
    setCurrentPassword('');
    setNewPassword('');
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
        </div>
      )}
    </dialog>
  );
}
