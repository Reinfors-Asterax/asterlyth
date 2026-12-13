import React, { useEffect, useId, useState } from 'react';
import { api } from '../../lib/api';
import { Check, ChevronDown, Copy, Info, X } from 'lucide-react';
import { TRANSLATIONS } from '../../lib/i18n';
import { closeDialogWithAnimation } from '../../lib/topLayer';
import { useModalDialog } from './useModalDialog';

function formatCompactId(value) {
  const s = String(value || '');
  if (s.length <= 22) return s;
  return `${s.slice(0, 12)}…${s.slice(-6)}`;
}

const NETWORK_SIGNAL_CODES = new Set([
  'vpn_blocked',
  'soft_proxy',
  'historical_ip',
  'recent_ip',
  'subnet_velocity_carrier',
  'subnet_asn_velocity',
  'geo_velocity',
  'sec_fetch_dest_missing',
  'sec_fetch_dest_unusual',
  'edge_http1_anomaly',
  'edge_proto_mismatch',
  'edge_ja4h_missing_fetch_metadata',
  'edge_ja4h_anomaly',
  'edge_datacenter_as_org',
  'edge_legacy_tls',
  'mobile_blocked'
]);

const SUB_SIGNAL_CODES = new Set([
  'pow_core_throttling',
  'timezone_ip_mismatch',
  'sec_fetch_dest_unusual',
  'edge_ja4h_anomaly',
  'edge_legacy_tls'
]);

function getSignalRoleTag(sig, isId) {
  const pts = Number(sig?.points || 0);
  const code = String(sig?.code || '');
  const label = String(sig?.label || '').toLowerCase();
  if (pts === 0) {
    if (code.startsWith('edge_')) return isId ? 'Konteks Edge' : 'Edge Context';
    return isId ? 'Info / Konteks' : 'Context';
  }
  if (SUB_SIGNAL_CODES.has(code) || (code === 'device_collision' && (label.includes('combined') || label.includes('partial') || label.includes('hardware')))) {
    return isId ? 'Sub-sinyal / Kombinasi' : 'Sub-signal / Combined';
  }
  if (code.startsWith('edge_')) return isId ? 'Sinyal Edge' : 'Edge Signal';
  return isId ? 'Sinyal Utama' : 'Primary';
}

function groupRiskSignals(signals, isId) {
  const deviceItems = [];
  const networkItems = [];
  const contextItems = [];

  for (const sig of signals) {
    const pts = Number(sig?.points || 0);
    const code = String(sig?.code || '');
    if (pts === 0) {
      contextItems.push(sig);
    } else if (NETWORK_SIGNAL_CODES.has(code) || code.startsWith('edge_')) {
      networkItems.push(sig);
    } else {
      deviceItems.push(sig);
    }
  }

  return [
    {
      id: 'device',
      title: isId ? 'Perangkat, Rendering & Perilaku' : 'Device, Rendering & Behavior',
      items: deviceItems
    },
    {
      id: 'network',
      title: isId ? 'Jaringan, Edge & Kecepatan' : 'Network, Edge & Velocity',
      items: networkItems
    },
    {
      id: 'context',
      title: isId ? 'Konteks Koneksi & Informasi (+0 poin)' : 'Connection Context & Informational (+0 pts)',
      items: contextItems
    }
  ].filter(g => g.items.length > 0);
}

function getClusterEdgeLabel(edge, isId) {
  if (edge === 'hardware_hash') return isId ? 'Perangkat (hardware)' : 'Device (hardware)';
  if (edge === 'render_hash') return 'Rendering';
  if (edge === 'ip_subnet') return 'Subnet (/24)';
  return edge;
}

const ID_SIGNAL_LABELS = {
  vpn_blocked: 'Koneksi VPN, proxy, atau Tor terdeteksi',
  soft_proxy: 'Proxy risiko rendah / WARP terdeteksi',
  historical_ip: 'Cocok dengan riwayat subnet IP sebelumnya',
  recent_ip: 'Cocok dengan subnet IP terbaru',
  subnet_velocity_carrier: 'Lonjakan pendaftaran pada subnet/carrier',
  subnet_asn_velocity: 'Kecepatan subnet/ASN melebihi ambang wajar',
  geo_velocity: 'Perpindahan lokasi geografis terlalu cepat',
  sec_fetch_dest_missing: 'Metadata Sec-Fetch-* tidak ada pada Chromium modern',
  sec_fetch_dest_unusual: 'Metadata Sec-Fetch-Dest tidak lazim',
  edge_ja4_verified: 'Sinyal TLS/JA4 terverifikasi di edge',
  edge_legacy_tls: 'Versi TLS lama terdeteksi di edge',
  edge_http1_anomaly: 'Anomali HTTP/1.1 pada koneksi edge',
  edge_proto_mismatch: 'Ketidakcocokan protokol edge dengan browser',
  edge_ja4h_missing_fetch_metadata: 'Header Sec-Fetch-* hilang pada JA4H di edge',
  edge_ja4h_anomaly: 'Anomali sidik jari HTTP JA4H di edge',
  edge_datacenter_as_org: 'Koneksi berasal dari ASN datacenter/hosting',
  engine_spoof_mismatch: 'Ketidakcocokan engine rendering atau Client Hints',
  declared_ai_agent: 'Agen browser AI terdeteksi',
  canvas_randomized: 'Output Canvas berubah dalam sesi yang sama (toleransi privasi)',
  audio_randomized: 'Output Audio berubah dalam sesi yang sama (toleransi privasi)',
  timezone_offset_mismatch: 'Zona waktu tidak cocok dengan offset UTC',
  timezone_ip_mismatch: 'Zona waktu browser tidak cocok dengan geolokasi IP',
  pow_solve_too_fast: 'Proof-of-Work diselesaikan lebih cepat dari eksekusi wajar',
  pow_core_throttling: 'Durasi Proof-of-Work tidak sesuai dengan jumlah inti CPU',
  render_tuple_replay_burst: 'Lonjakan pengulangan pasangan (canvas_hash, render_hash) lintas subnet',
  browser_integrity_anomaly: 'Anomali integritas browser',
  browser_tamper: 'Manipulasi lingkungan browser terdeteksi',
  synthetic_interaction: 'Interaksi sintetis / otomasi terdeteksi',
  mobile_blocked: 'Perangkat seluler atau tablet ditolak oleh kebijakan desktop-only',
  login_form_bypass: 'Form login terdeteksi; penalti alt-ring satu perangkat dilewati',
  unconfigured_login_form: 'Form login terdeteksi otomatis tanpa action="login"; cek alt-ring tetap aktif',
  whitelisted: 'Diizinkan oleh daftar izin (allowlist)'
};

function getLocalizedSignalLabel(sig, isId) {
  if (!isId) return sig?.label || '';
  const code = String(sig?.code || '');
  return ID_SIGNAL_LABELS[code] || sig?.label || '';
}

export function AuditLogModal({
  lang = 'en',
  selectedLog,
  onClose,
  onAddWhitelist,
  onEraseUser
}) {
  const titleId = useId();
  const open = Boolean(selectedLog);
  const dialogRef = useModalDialog(open, onClose, true);
  const [copiedField, setCopiedField] = useState(null);
  const [clusterAccounts, setClusterAccounts] = useState([]);
  const [clusterLoading, setClusterLoading] = useState(false);
  const [expandedClusterIds, setExpandedClusterIds] = useState(() => new Set());
  const [expandedSignalKeys, setExpandedSignalKeys] = useState(() => new Set());
  const isId = lang === 'id';
  const signalCopy = (TRANSLATIONS[lang] || TRANSLATIONS.en).auditSignals || TRANSLATIONS.en.auditSignals;

  useEffect(() => {
    setCopiedField(null);
    setClusterAccounts([]);
    setExpandedClusterIds(new Set());
    setExpandedSignalKeys(new Set());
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
      style={{ '--dialog-max-w': '50rem' }}
    >
      {selectedLog && (
        <div className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-2xl border border-[#1c1814]/15 dark:border-[#f3ede2]/12 shadow-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 space-y-6 text-[#1c1814] dark:text-[#f3ede2]">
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
            <div className="p-4 rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#faf7f2] dark:bg-[#191613] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[13px] font-mono font-medium text-[#574f45] dark:text-[#b8afa2]">
                  {isId ? 'Klaster Alt-Ring Terkait' : 'Alt-Ring Cluster'} ({clusterAccounts.length})
                </div>
              </div>
              {clusterLoading ? (
                <div className="text-[13px] text-[#574f45] dark:text-[#b8afa2]">
                  {isId ? 'Memuat klaster…' : 'Loading cluster…'}
                </div>
              ) : (
                <>
                  <div className="divide-y divide-[#1c1814]/8 dark:divide-[#f3ede2]/8 rounded-lg border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#fffdf9] dark:bg-[#141210]/60 overflow-hidden">
                    {clusterAccounts.slice(0, 6).map(acc => {
                      const isExpanded = expandedClusterIds.has(acc.userId);
                      const isLong = String(acc.userId || '').length > 22;
                      return (
                        <div key={acc.userId} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-[13px] leading-relaxed">
                          <div className="inline-flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (!isLong) return;
                                setExpandedClusterIds(prev => {
                                  const next = new Set(prev);
                                  if (next.has(acc.userId)) next.delete(acc.userId);
                                  else next.add(acc.userId);
                                  return next;
                                });
                              }}
                              title={acc.userId}
                              className={`font-mono text-left text-[#1c1814] dark:text-[#f3ede2] ${isLong ? 'hover:underline decoration-dotted underline-offset-2 cursor-pointer break-all' : ''}`}
                            >
                              {isExpanded ? acc.userId : formatCompactId(acc.userId)}
                            </button>
                            <button
                              type="button"
                              onClick={() => copyValue(`cluster-${acc.userId}`, acc.userId)}
                              aria-label={isId ? 'Salin ID akun klaster' : 'Copy cluster account ID'}
                              title={isId ? 'Salin ID penuh' : 'Copy full ID'}
                              className="p-1 rounded text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer shrink-0"
                            >
                              {copiedField === `cluster-${acc.userId}`
                                ? <Check className="w-3.5 h-3.5 text-[#156946] dark:text-[#4cc38a]" strokeWidth={1.75} />
                                : <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />}
                            </button>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {acc.matchedBy.map(edge => (
                              <span
                                key={edge}
                                title={getClusterEdgeLabel(edge, isId)}
                                className="px-2 py-0.5 rounded bg-[#f3ede3] dark:bg-[#2a2621] font-mono text-xs text-[#574f45] dark:text-[#c7beb1]"
                              >
                                {edge}
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {clusterAccounts.length > 6 && (
                    <div className="text-xs font-mono text-[#574f45] dark:text-[#b8afa2]">
                      {isId
                        ? `+${clusterAccounts.length - 6} akun terkait lainnya`
                        : `+${clusterAccounts.length - 6} more linked accounts`}
                    </div>
                  )}
                  <p className="flex items-start gap-2 text-xs text-[#574f45] dark:text-[#b8afa2] leading-relaxed">
                    <Info className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} aria-hidden="true" />
                    <span>
                      {isId
                        ? 'Kecocokan subnet, perangkat, atau rendering merupakan indikator korelasi (bukan vonis tunggal), terutama pada jaringan bersama seperti ISP/NAT, kampus, atau kantor.'
                        : 'Subnet, device, or rendering matches are correlation indicators (not a standalone verdict), especially on shared networks such as ISP/NAT, campus, or office Wi-Fi.'}
                    </span>
                  </p>
                </>
              )}
            </div>
          )}

          {/* Risk Signals */}
          <div>
            <h2 className="text-[13px] font-mono font-medium text-[#574f45] dark:text-[#b8afa2] mb-2.5">
              {isId ? 'Rincian sinyal risiko' : 'Risk signal breakdown'}
            </h2>
            {riskSignals.length === 0 ? (
              <p className="text-[13px] text-[#574f45] dark:text-[#b8afa2] py-2">
                {isId ? 'Tidak ada sinyal risiko yang terpicu.' : 'No risk signals triggered.'}
              </p>
            ) : (
              <div className="space-y-3">
                {groupRiskSignals(riskSignals, isId).map(group => {
                  const groupPoints = group.items.reduce((sum, s) => sum + Number(s.points || 0), 0);
                  return (
                    <div
                      key={group.id}
                      className="rounded-[10px] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#141210]/60 overflow-hidden"
                    >
                      <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[#f3ede3]/70 dark:bg-[#1c1916] border-b border-[#1c1814]/8 dark:border-[#f3ede2]/8 text-xs">
                        <span className="font-medium text-[#1c1814] dark:text-[#f3ede2]">
                          {group.title}
                        </span>
                        <span className="font-mono text-[#574f45] dark:text-[#c7beb1] tabular-nums">
                          +{groupPoints} {isId ? 'poin' : 'pts'}
                        </span>
                      </div>
                      <ul className="divide-y divide-[#1c1814]/8 dark:divide-[#f3ede2]/8">
                        {group.items.map((sig, i) => {
                          const pts = Number(sig.points || 0);
                          const roleTag = getSignalRoleTag(sig, isId);
                          const sigKey = `${group.id}-${sig.code || 'sig'}-${i}`;
                          const isExpanded = expandedSignalKeys.has(sigKey);
                          const code = String(sig.code || '');
                          const entry = signalCopy.byCode?.[code];
                          const whatText = entry?.what || signalCopy.fallbackWhat(getLocalizedSignalLabel(sig, isId), code);
                          const caveatText = entry?.caveat || signalCopy.fallbackCaveat;
                          const extraDetail = sig.detail || sig.reason || null;
                          const toggleSignal = () => {
                            setExpandedSignalKeys(prev => {
                              const next = new Set(prev);
                              if (next.has(sigKey)) next.delete(sigKey);
                              else next.add(sigKey);
                              return next;
                            });
                          };
                          return (
                            <li key={sigKey} className="text-[13px]">
                              <button
                                type="button"
                                aria-expanded={isExpanded}
                                onClick={toggleSignal}
                                className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-[#f3ede3]/55 dark:hover:bg-[#1c1916]/80 transition-colors cursor-pointer"
                              >
                                <span className="inline-flex items-center gap-2 min-w-0 text-[#1c1814] dark:text-[#f3ede2] leading-relaxed">
                                  <ChevronDown
                                    className={`w-4 h-4 shrink-0 text-[#635b50] dark:text-[#948b7e] transition-transform duration-150 ${isExpanded ? 'rotate-180' : ''}`}
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                  />
                                  <span className="min-w-0">{getLocalizedSignalLabel(sig, isId)}</span>
                                </span>
                                <span
                                  className={`font-mono text-[13px] tabular-nums shrink-0 ${
                                    pts > 0
                                      ? 'font-medium text-[#1c1814] dark:text-[#f3ede2]'
                                      : 'text-[#635b50] dark:text-[#948b7e]'
                                  }`}
                                >
                                  +{pts} {isId ? 'poin' : 'pts'}
                                </span>
                              </button>
                              {isExpanded && (
                                <div className="px-4 pb-3.5 pt-1 pl-10 space-y-2 text-xs bg-[#f3ede3]/35 dark:bg-[#191613]/70 border-t border-[#1c1814]/6 dark:border-[#f3ede2]/6">
                                  <p className="text-[#1c1814] dark:text-[#f3ede2] leading-relaxed">
                                    {whatText}
                                  </p>
                                  <p className="text-[#574f45] dark:text-[#b8afa2] leading-relaxed">
                                    <span className="font-medium">{signalCopy.caveatLabel}:</span> {caveatText}
                                  </p>
                                  {extraDetail && (
                                    <p className="font-mono text-[#574f45] dark:text-[#b8afa2] break-words">
                                      {signalCopy.detailLabel}: {String(extraDetail)}
                                    </p>
                                  )}
                                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                    <span className="px-2 py-0.5 rounded bg-[#f3ede3] dark:bg-[#26221e] text-xs font-medium text-[#574f45] dark:text-[#c7beb1]">
                                      {signalCopy.roleLabel}: {roleTag}
                                    </span>
                                    {sig.code && (
                                      <span className="font-mono text-xs text-[#574f45] dark:text-[#b8afa2]">
                                        {signalCopy.codeLabel}: {sig.code}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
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
              <div className="inline-flex items-center rounded-lg border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#211e1a] divide-x divide-[#1c1814]/12 dark:divide-[#f3ede2]/12 overflow-hidden">
                <span className="px-2.5 py-1.5 text-xs font-mono text-[#635b50] dark:text-[#948b7e]">
                  {isId ? 'Izinkan:' : 'Allow:'}
                </span>
                <button
                  type="button"
                  disabled={!selectedLog.device_fingerprint}
                  onClick={() => onAddWhitelist({ type: 'device', value: selectedLog.device_fingerprint, note: `From log #${selectedLog.id}` })}
                  className="min-h-8 px-2.5 py-1.5 text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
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
