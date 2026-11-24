import React, { useDeferredValue, useId, useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';

export function WhitelistTab({
  whitelist,
  wlForm,
  setWlForm,
  onAddWhitelist,
  onRemoveWhitelist
}) {
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const valueId = useId();
  const noteId = useId();

  const filtered = useMemo(() => whitelist.filter(entry => {
    if (typeFilter !== 'all' && entry.type !== typeFilter) return false;
    if (!deferredSearch.trim()) return true;
    const q = deferredSearch.trim().toLowerCase();
    return (
      String(entry.value || '').toLowerCase().includes(q) ||
      String(entry.note || '').toLowerCase().includes(q)
    );
  }), [whitelist, typeFilter, deferredSearch]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
      {/* Left 1/3: Add Rule */}
      <section className="bg-white dark:bg-zinc-900/50 rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Add Allowlist Rule</h2>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            Bypass VPN, alt-account, and risk checks for trusted IPs, devices, or users.
          </p>
        </div>

        <form
          onSubmit={e => {
            e.preventDefault();
            onAddWhitelist(wlForm);
            setWlForm({ ...wlForm, value: '', note: '' });
          }}
          className="space-y-3.5"
        >
          <div>
            <span className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">Rule Type</span>
            <div className="grid grid-cols-3 gap-1 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-0.5">
              {[
                { id: 'ip', label: 'IP Address' },
                { id: 'device', label: 'Device ID' },
                { id: 'user', label: 'User ID' }
              ].map(t => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={wlForm.type === t.id}
                  onClick={() => setWlForm({ ...wlForm, type: t.id })}
                  className={`py-1.5 text-xs font-medium rounded-sm cursor-pointer ${
                    wlForm.type === t.id
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-2xs'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor={valueId} className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              {wlForm.type === 'ip' ? 'IP Address' : wlForm.type === 'device' ? 'Hardware Fingerprint' : 'User ID'}
            </label>
            <input
              id={valueId}
              name="whitelistValue"
              type="text"
              spellCheck={false}
              required
              value={wlForm.value}
              onChange={e => setWlForm({ ...wlForm, value: e.target.value })}
              placeholder={
                wlForm.type === 'ip'
                  ? '203.0.113.10'
                  : wlForm.type === 'device'
                    ? 'hw_a1b2c3d4...'
                    : 'user_123'
              }
              className="w-full px-3 py-1.5 text-xs font-mono bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 rounded-md"
            />
          </div>

          <div>
            <label htmlFor={noteId} className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Reason / Note (Optional)
            </label>
            <input
              id={noteId}
              name="whitelistNote"
              type="text"
              value={wlForm.note}
              onChange={e => setWlForm({ ...wlForm, note: e.target.value })}
              placeholder="Office VPN, QA Engineer"
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 rounded-md"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-md text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-white cursor-pointer"
          >
            Add Rule
          </button>
        </form>
      </section>

      {/* Right 2/3: Active Allowlist Rules */}
      <section className="lg:col-span-2 bg-white dark:bg-zinc-900/50 rounded-lg border border-zinc-200/80 dark:border-zinc-800 overflow-hidden">
        <div className="px-4 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Active Rules</h2>
            <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
              ({whitelist.length})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter whitelist rules by type"
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 rounded-md"
            >
              <option value="all">All Types</option>
              <option value="ip">IP</option>
              <option value="device">Device</option>
              <option value="user">User</option>
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search whitelist rules"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search value or note..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 rounded-md"
              />
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              {whitelist.length === 0 ? 'No allowlist rules configured' : 'No rules match your filter'}
            </p>
            <p className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-1">
              {whitelist.length === 0
                ? 'Add a trusted IP, hardware ID, or user on the left, or allowlist directly from Audit Log details.'
                : 'Try clearing the search box or switching the type filter.'}
            </p>
          </div>
        ) : (
          <div tabIndex={0} role="region" aria-label="Active allowlist rules table" className="table-wrapper">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-zinc-50 dark:bg-zinc-900 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 border-b border-zinc-200/80 dark:border-zinc-800">
                  <th className="py-2.5 px-4 font-medium">Type</th>
                  <th className="py-2.5 px-4 font-medium">Value</th>
                  <th className="py-2.5 px-4 font-medium">Note</th>
                  <th className="py-2.5 px-4 font-medium">Added</th>
                  <th className="py-2.5 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                {filtered.map(entry => (
                  <tr key={entry.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/35">
                    <td className="py-2.5 px-4">
                      <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-mono uppercase text-[10px]">
                        {entry.type}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-zinc-900 dark:text-zinc-100">{entry.value}</td>
                    <td className="py-2.5 px-4 text-zinc-500 dark:text-zinc-400">{entry.note || '—'}</td>
                    <td className="py-2.5 px-4 text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {entry.created_at ? new Date(entry.created_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveWhitelist(entry.id)}
                        aria-label={`Remove allowlist rule for ${entry.value}`}
                        className="inline-flex items-center p-1 rounded-md text-zinc-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        title="Remove rule"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
