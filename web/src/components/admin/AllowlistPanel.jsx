import React, { useState } from 'react';
import { Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { formatDate } from './adminApi';

export function AllowlistPanel({
  copy = {},
  entries = [],
  loading,
  actionLoading,
  onAddEntry,
  onRemoveEntry
}) {
  const [entryType, setEntryType] = useState('domain');
  const [value, setValue] = useState('');
  const [ttlHours, setTtlHours] = useState('');
  const [reason, setReason] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    if (!value.trim() || actionLoading) return;
    const ok = await onAddEntry({
      entryType,
      value: value.trim(),
      ttlHours: ttlHours.trim() ? Number(ttlHours.trim()) : null,
      reason: reason.trim() || null
    });
    if (ok) {
      setValue('');
      setTtlHours('');
      setReason('');
    }
  }

  return (
    <div className="bg-[#fffdf9] dark:bg-[#1c1916] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 rounded-[14px] overflow-hidden">
      <div className="p-4 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 space-y-3">
        <div>
          <h2 className="text-sm font-semibold inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#156946] dark:text-[#4cc38a]" />
            {copy.title || 'Allowlist / False Positives'}
          </h2>
          <p className="text-xs text-[#635b50] dark:text-[#948b7e] mt-0.5">
            {copy.subtitle || 'Bypass disposable-email blocks and signup velocity throttles for verified emails, domains, or IPs.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <select
            value={entryType}
            onChange={e => setEntryType(e.target.value)}
            aria-label={copy.typeLabel || 'Entry type'}
            className="sm:col-span-2 h-9 px-2.5 rounded-lg border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#141210] text-xs"
          >
            <option value="domain">{copy.typeDomain || 'domain'}</option>
            <option value="email">{copy.typeEmail || 'email'}</option>
            <option value="ip">{copy.typeIp || 'ip'}</option>
          </select>
          <input
            type="text"
            required
            value={value}
            onChange={e => setValue(e.target.value)}
            placeholder={
              entryType === 'email'
                ? (copy.placeholderEmail || 'founder@company.com')
                : entryType === 'ip'
                  ? (copy.placeholderIp || '203.0.113.10')
                  : (copy.placeholderDomain || 'company.com')
            }
            className="sm:col-span-3 h-9 px-3 rounded-lg border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#141210] text-xs font-mono"
          />
          <input
            type="number"
            min="1"
            step="1"
            value={ttlHours}
            onChange={e => setTtlHours(e.target.value)}
            placeholder={copy.ttlPlaceholder || 'TTL (hours, optional)'}
            className="sm:col-span-2 h-9 px-3 rounded-lg border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#141210] text-xs"
          />
          <input
            type="text"
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder={copy.reasonPlaceholder || 'Reason note (optional)'}
            className="sm:col-span-3 h-9 px-3 rounded-lg border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#141210] text-xs"
          />
          <button
            type="submit"
            disabled={actionLoading}
            className="sm:col-span-2 h-9 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] text-xs font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {copy.addBtn || 'Add Override'}
          </button>
        </form>
      </div>

      {loading ? (
        <div className="p-8 text-center text-xs text-[#635b50] dark:text-[#948b7e]">
          {copy.loading || 'Loading allowlist…'}
        </div>
      ) : entries.length === 0 ? (
        <div className="p-8 text-center text-xs text-[#635b50] dark:text-[#948b7e]">
          {copy.empty || 'No active allowlist overrides.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f3ede2]/50 dark:bg-[#141210] text-[11px] text-[#635b50] dark:text-[#948b7e]">
              <tr>
                <th className="px-4 py-2.5 font-medium">{copy.colType || 'Type'}</th>
                <th className="px-4 py-2.5 font-medium">{copy.colValue || 'Value'}</th>
                <th className="px-4 py-2.5 font-medium">{copy.colReason || 'Reason'}</th>
                <th className="px-4 py-2.5 font-medium">{copy.colExpires || 'Expires'}</th>
                <th className="px-4 py-2.5 font-medium text-right">{copy.colActions || 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1c1814]/10 dark:divide-[#f3ede2]/10">
              {entries.map(entry => (
                <tr key={entry.id} className="hover:bg-[#f3ede2]/30 dark:hover:bg-[#141210]/40">
                  <td className="px-4 py-3 font-mono text-[11px] uppercase">{entry.entryType}</td>
                  <td className="px-4 py-3 font-mono text-xs">{entry.value}</td>
                  <td className="px-4 py-3 text-[#574f45] dark:text-[#b8afa2] max-w-xs truncate">
                    {entry.reason || '—'}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#635b50] dark:text-[#948b7e]">
                    {entry.expiresAt ? formatDate(entry.expiresAt) : (copy.never || 'Never')}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => onRemoveEntry(entry.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-500/30 text-red-700 dark:text-red-300 text-[11px] hover:bg-red-500/10 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3 h-3" />
                      {copy.removeBtn || 'Remove'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
