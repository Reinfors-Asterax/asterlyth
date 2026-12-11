import React, { useEffect, useId, useState } from 'react';
import { api } from '../../lib/api';
import { Check, Copy, Eye, EyeOff, X } from 'lucide-react';
import { closeDialogWithAnimation } from '../../lib/topLayer';
import { useModalDialog } from './useModalDialog';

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
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    setClusterLoading(true);
    api(
      `/api/dashboard/projects/${selectedLog.site_id}/cluster?userId=${encodeURIComponent(selectedLog.user_id)}`,
      controller ? { signal: controller.signal } : {}
    )
      .then(data => {
        if (!cancelled && data?.success) {
          setClusterAccounts(data.linkedAccounts || []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setClusterLoading(false);
      });
    return () => {
      cancelled = true;
      if (controller) controller.abort();
    };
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
        <div className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-2xl border border-[#1c1814]/15 dark:border-[#f3ede2]/12 shadow-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 text-[#1c1814] dark:text-[#f3ede2]">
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
              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg hover:bg-[#f3ede3] dark:hover:bg-[#26221e] text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>

          {/* Verdict Banner */}
          <div className={`p-4 rounded-xl border text-xs space-y-1.5 ${statusTone.bg}`}>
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
            <div className="p-3 rounded-lg border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#faf7f2] dark:bg-[#191613] space-y-2">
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
                className="min-h-8 px-3 py-1.5 rounded-lg border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#211e1a] text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] transition-colors cursor-pointer"
              >
                {isId ? 'Cek IP' : 'Inspect IP'}
              </button>

              <div className="inline-flex items-center rounded-lg border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#211e1a] divide-x divide-[#1c1814]/12 dark:divide-[#f3ede2]/12 overflow-hidden">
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
              className="min-h-8 px-3 py-1.5 rounded-lg border border-[#b91c1c]/30 dark:border-[#e5484d]/30 text-xs font-medium text-[#b91c1c] dark:text-[#e5484d] hover:bg-[#b91c1c]/8 dark:hover:bg-[#e5484d]/12 transition-colors cursor-pointer"
            >
              {isId ? 'Hapus Data User' : 'Erase User Data'}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
