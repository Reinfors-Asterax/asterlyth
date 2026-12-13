import React, { useId } from 'react';
import { AlertTriangle, Ban, KeyRound, RotateCcw, Trash2 } from 'lucide-react';
import { CustomSelect } from '../ui/CustomSelect';
import { CheckBadge } from '../ui/CheckBadge';
import { TOS_ENFORCEMENT_REASONS } from '../../lib/enforcementReasons';
import { formatDate } from './adminApi';

export function DeveloperInspectorPanel({
  copy = {},
  selectedDevId,
  loadingDetails,
  selectedDetails,
  actionLoading,
  suspendReasonCode,
  setSuspendReasonCode,
  suspendReason,
  setSuspendReason,
  deleteReasonCode,
  setDeleteReasonCode,
  deleteReason,
  setDeleteReason,
  silentDelete,
  setSilentDelete,
  showInstantDelete,
  setShowInstantDelete,
  instantConfirmEmail,
  setInstantConfirmEmail,
  onSuspendToggle,
  onScheduleDeletion,
  onCancelDeletion,
  onInstantDelete,
  onKeyStatusToggle
}) {
  const reasonInputId = useId();
  const deleteReasonInputId = useId();
  const instantConfirmInputId = useId();

  return (
    <div className="lg:col-span-5 bg-[#fffdf9] dark:bg-[#1c1916] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 rounded-[14px] p-5">
      {!selectedDevId ? (
        <div className="py-16 text-center text-xs text-[#635b50] dark:text-[#948b7e]">
          {copy.emptyPrompt || 'Select a developer account to inspect projects or manage suspension.'}
        </div>
      ) : loadingDetails || !selectedDetails ? (
        <div className="py-16 text-center text-xs font-mono text-[#635b50] dark:text-[#948b7e]">
          {copy.loading || 'Loading account details...'}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-serif text-xl leading-tight truncate">{selectedDetails.developer.name}</h2>
              <p className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] break-all mt-0.5">
                {selectedDetails.developer.email}
              </p>
              <p className="text-[11px] font-mono text-[#635b50] dark:text-[#948b7e] mt-1">
                ID: {selectedDetails.developer.id}
              </p>
              <p className="text-[11px] text-[#635b50] dark:text-[#948b7e] mt-0.5">
                {copy.joined || 'Joined'} {formatDate(selectedDetails.developer.createdAt)}
              </p>
            </div>
            <span
              className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono uppercase ${
                selectedDetails.developer.status === 'suspended'
                  ? 'bg-[#b42318]/12 text-[#b42318] dark:bg-[#f87171]/15 dark:text-[#f87171]'
                  : 'bg-[#1b6b45]/12 text-[#1b6b45] dark:bg-[#4ade80]/15 dark:text-[#4ade80]'
              }`}
            >
              {selectedDetails.developer.status === 'suspended' ? (copy.suspended || 'Suspended') : (copy.active || 'Active')}
            </span>
          </div>

          {/* Suspension Controls */}
          <div className="rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#faf7f2] dark:bg-[#141210] p-4 space-y-3">
            {selectedDetails.developer.status === 'suspended' ? (
              <>
                <div className="flex items-start gap-2 text-xs text-[#b42318] dark:text-[#f87171]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium">{copy.accountSuspended || 'Account Suspended'}</p>
                    <p className="text-[11px] opacity-85 mt-0.5">
                      {copy.since || 'Since'} {formatDate(selectedDetails.developer.suspendedAt)}
                    </p>
                    {selectedDetails.developer.suspendedReason && (
                      <p className="text-[11px] mt-1">{copy.reasonPrefix || 'Reason:'} {selectedDetails.developer.suspendedReason}</p>
                    )}
                  </div>
                </div>
                <div>
                  <label htmlFor={reasonInputId} className="block text-[11px] font-medium text-[#574f45] dark:text-[#b8afa2] mb-1">
                    {copy.restoreNoteLabel || 'Restore Note (optional, logged in audit trail)'}
                  </label>
                  <input
                    id={reasonInputId}
                    type="text"
                    value={suspendReason}
                    onChange={e => setSuspendReason(e.target.value)}
                    placeholder={copy.restoreNotePlaceholder || 'e.g., Compliance review cleared'}
                    className="w-full h-9 px-3 rounded-lg border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#1c1916] text-xs"
                  />
                </div>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => onSuspendToggle(selectedDetails.developer, false)}
                  className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-[9px] bg-[#1b6b45] text-white text-xs font-medium hover:opacity-92 disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {actionLoading ? (copy.restoring || 'Restoring...') : (copy.restoreBtn || 'Restore Account Access')}
                </button>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <label htmlFor={reasonInputId} className="block text-[11px] font-medium text-[#574f45] dark:text-[#b8afa2]">
                    {copy.suspendReasonLabel || 'Suspension Reason (synced with Terms / Privacy & logged)'}
                  </label>
                  <CustomSelect
                    value={suspendReasonCode}
                    onChange={setSuspendReasonCode}
                    options={TOS_ENFORCEMENT_REASONS.map(item => ({ value: item.key, label: item.label }))}
                    aria-label="Suspension reason preset"
                  />
                  <input
                    id={reasonInputId}
                    type="text"
                    value={suspendReason}
                    onChange={e => setSuspendReason(e.target.value)}
                    placeholder="Optional detail note (appended to policy reason)"
                    className="w-full h-9 px-3 rounded-lg border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#1c1916] text-xs"
                  />
                  <p className="text-[11px] text-[#635b50] dark:text-[#948b7e]">
                    Policy link:{' '}
                    <a
                      href={(TOS_ENFORCEMENT_REASONS.find(r => r.key === suspendReasonCode) || TOS_ENFORCEMENT_REASONS[0]).policyPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline hover:text-[#1c1814] dark:hover:text-[#f3ede2]"
                    >
                      {(TOS_ENFORCEMENT_REASONS.find(r => r.key === suspendReasonCode) || TOS_ENFORCEMENT_REASONS[0]).policySection}
                    </a>
                  </p>
                </div>
                <p className="text-[11px] text-[#635b50] dark:text-[#948b7e]">
                  Suspending immediately invalidates active dashboard sessions, blocks sign-in, and halts all API &amp; site keys owned by this account.
                </p>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => onSuspendToggle(selectedDetails.developer, true)}
                  className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-[9px] bg-[#b42318] text-white text-xs font-medium hover:opacity-92 disabled:opacity-50 cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  {actionLoading ? (copy.suspending || 'Suspending...') : (copy.suspendBtn || 'Suspend Account')}
                </button>
              </>
            )}
          </div>

          {/* Scheduled Permanent Deletion (7 Days) */}
          <div className="rounded-xl border border-[#b42318]/25 dark:border-[#f87171]/25 bg-[#b42318]/5 dark:bg-[#f87171]/8 p-4 space-y-3">
            {selectedDetails.developer.deleteScheduledAt ? (
              <>
                <div className="flex items-start gap-2 text-xs text-[#b42318] dark:text-[#f87171]">
                  <Trash2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium">
                      {selectedDetails.developer.deleteInitiatedBy === 'admin'
                        ? 'Mandatory Deletion Scheduled (Admin)'
                        : 'User-Requested Deletion Scheduled'}
                    </p>
                    <p className="text-[11px] opacity-85 mt-0.5">
                      Permanent deletion on {formatDate(selectedDetails.developer.deleteScheduledAt)}
                    </p>
                    {selectedDetails.developer.deleteReason && (
                      <p className="text-[11px] mt-1">Reason: {selectedDetails.developer.deleteReason}</p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => onCancelDeletion(selectedDetails.developer)}
                  className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-[9px] border border-[#1c1814]/20 dark:border-[#f3ede2]/20 bg-[#fffdf9] dark:bg-[#1c1916] text-xs font-medium hover:bg-[#f3ede3] dark:hover:bg-[#26221e] disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {actionLoading ? 'Updating...' : 'Cancel Scheduled Deletion'}
                </button>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <label htmlFor={deleteReasonInputId} className="block text-[11px] font-medium text-[#912018] dark:text-[#fca5a5]">
                    Permanent Deletion Reason {silentDelete ? '(internal / profile notice)' : '(emailed via Resend)'}
                  </label>
                  <CustomSelect
                    value={deleteReasonCode}
                    onChange={setDeleteReasonCode}
                    options={TOS_ENFORCEMENT_REASONS.map(item => ({ value: item.key, label: item.label }))}
                    aria-label="Permanent deletion reason preset"
                  />
                  <input
                    id={deleteReasonInputId}
                    type="text"
                    value={deleteReason}
                    onChange={e => setDeleteReason(e.target.value)}
                    placeholder="Optional detail note (appended to policy reason)"
                    className="w-full h-9 px-3 rounded-lg border border-[#b42318]/25 dark:border-[#f87171]/25 bg-[#fffdf9] dark:bg-[#1c1916] text-xs"
                  />
                  <p className="text-[11px] text-[#635b50] dark:text-[#948b7e]">
                    Policy link:{' '}
                    <a
                      href={(TOS_ENFORCEMENT_REASONS.find(r => r.key === deleteReasonCode) || TOS_ENFORCEMENT_REASONS[0]).policyPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline hover:text-[#1c1814] dark:hover:text-[#f3ede2]"
                    >
                      {(TOS_ENFORCEMENT_REASONS.find(r => r.key === deleteReasonCode) || TOS_ENFORCEMENT_REASONS[0]).policySection}
                    </a>
                  </p>
                </div>
                <label className="flex items-center gap-2 text-xs text-[#574f45] dark:text-[#b8afa2] cursor-pointer select-none">
                  <CheckBadge
                    checked={silentDelete}
                    onChange={e => setSilentDelete(e.target.checked)}
                  />
                  <span>Silent delete (do not send email notification)</span>
                </label>
                <p className="text-[11px] text-[#635b50] dark:text-[#948b7e]">
                  {silentDelete
                    ? 'Schedules permanent account & data deletion in 7 days silently without emailing the user. Cannot be cancelled by the user.'
                    : 'Schedules permanent account & data deletion in 7 days. The user is notified by email via Resend and cannot cancel it.'}
                </p>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => onScheduleDeletion(selectedDetails.developer)}
                  className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-[9px] bg-[#912018] text-white text-xs font-medium hover:opacity-92 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {actionLoading ? 'Scheduling...' : silentDelete ? 'Silent Delete (7 Days)' : 'Schedule Deletion (7 Days)'}
                </button>
              </>
            )}

            <details className="asterlyth-disclosure pt-3 border-t border-[#b42318]/20 dark:border-[#f87171]/20">
              <summary className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#b42318] dark:text-[#f87171] py-1">
                <span>Danger Zone</span>
                <span className="text-[10px] opacity-75">Instant Permanent Delete</span>
              </summary>
              <div className="pt-2.5">
                {!showInstantDelete ? (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => { setShowInstantDelete(true); setInstantConfirmEmail(''); }}
                    className="w-full h-9.5 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#b42318]/40 dark:border-[#f87171]/40 text-[11px] font-medium text-[#b42318] dark:text-[#f87171] hover:bg-[#b42318]/10 disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Instant Permanent Delete...
                  </button>
                ) : (
                  <form onSubmit={e => onInstantDelete(e, selectedDetails.developer)} className="space-y-2.5">
                    <div className="text-[11px] text-[#912018] dark:text-[#fca5a5] leading-relaxed">
                      <span className="font-semibold">Irreversible action.</span> Immediately wipes this account, all projects, API keys, whitelists, and verification logs with no grace period.
                    </div>
                    <div>
                      <label htmlFor={instantConfirmInputId} className="block text-[11px] font-medium text-[#912018] dark:text-[#fca5a5] mb-1">
                        Type <span className="font-mono select-all">{selectedDetails.developer.email}</span> to confirm
                      </label>
                      <input
                        id={instantConfirmInputId}
                        type="text"
                        autoComplete="off"
                        value={instantConfirmEmail}
                        onChange={e => setInstantConfirmEmail(e.target.value)}
                        placeholder={selectedDetails.developer.email}
                        className="w-full h-9.5 px-3 rounded-lg border border-[#b42318]/40 dark:border-[#f87171]/40 bg-[#ffffff] dark:bg-[#141312] text-xs font-mono"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => { setShowInstantDelete(false); setInstantConfirmEmail(''); }}
                        className="flex-1 h-9.5 rounded-lg border border-[#1c1814]/20 dark:border-[#f3ede2]/20 bg-[#ffffff] dark:bg-[#141312] text-xs font-medium cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={
                          actionLoading ||
                          instantConfirmEmail.trim().toLowerCase() !== selectedDetails.developer.email.toLowerCase()
                        }
                        className="flex-1 h-9.5 rounded-lg bg-[#b42318] text-white text-xs font-semibold hover:opacity-92 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {actionLoading ? 'Deleting...' : 'Delete Permanently'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </details>
          </div>

          {/* Developer Projects / API Keys */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-mono uppercase tracking-wider text-[#635b50] dark:text-[#948b7e] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                {copy.projectsHeading || 'Projects'} ({selectedDetails.projects.length})
              </h3>
            </div>

            {selectedDetails.projects.length === 0 ? (
              <p className="text-xs text-[#635b50] dark:text-[#948b7e]">{copy.noProjects || 'No projects created yet.'}</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                {selectedDetails.projects.map(proj => (
                  <div
                    key={proj.id}
                    className="rounded-[10px] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#141210] p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{proj.siteName}</p>
                      <p className="text-[11px] font-mono text-[#635b50] dark:text-[#948b7e] mt-0.5">
                        {proj.verificationCount} checks · {proj.blockedCount} blocked
                      </p>
                      <span
                        className={`inline-block mt-1 text-[10px] font-mono uppercase ${
                          proj.effectiveStatus === 'active'
                            ? 'text-[#1b6b45] dark:text-[#4ade80]'
                            : 'text-[#b42318] dark:text-[#f87171]'
                        }`}
                      >
                        {proj.effectiveStatus === 'suspended_by_account' ? 'Halted (Account Suspended)' : proj.status}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => onKeyStatusToggle(proj)}
                      className="shrink-0 h-7 px-2.5 rounded-[7px] border border-[#1c1814]/18 dark:border-[#f3ede2]/18 bg-[#fffdf9] dark:bg-[#1c1916] text-[11px] font-medium hover:bg-[#f3ede3] dark:hover:bg-[#26221e] disabled:opacity-50 cursor-pointer"
                    >
                      {proj.status === 'active' ? (copy.pauseKey || 'Revoke') : (copy.resumeKey || 'Restore')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
