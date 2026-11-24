import React, { useId, useState } from 'react';
import { Search, ShieldCheck, Trash2 } from 'lucide-react';

export function WhitelistTab({
  whitelist,
  wlForm,
  setWlForm,
  onAddWhitelist,
  onRemoveWhitelist
}) {
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const valueId = useId();
  const noteId = useId();

  const filtered = whitelist.filter(entry => {
    if (typeFilter !== 'all' && entry.type !== typeFilter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      String(entry.value || '').toLowerCase().includes(q) ||
      String(entry.note || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
      {/* Left 1/3: Add Rule Card */}
      <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5 space-y-4">
        <div>
          <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">Add Whitelist Rule</h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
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
            <span className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">Rule Type</span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 p-1">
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
                  className={`py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    wlForm.type === t.id
                      ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-xs'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor={valueId} className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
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
                  ? 'e.g. 203.0.113.10'
                  : wlForm.type === 'device'
                    ? 'e.g. hw_a1b2c3d4...'
                    : 'e.g. user_123'
              }
              className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg focus:border-neutral-900 dark:focus:border-emerald-500"
            />
          </div>

          <div>
            <label htmlFor={noteId} className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
              Reason / Note (Optional)
            </label>
            <input
              id={noteId}
              name="whitelistNote"
              type="text"
              value={wlForm.note}
              onChange={e => setWlForm({ ...wlForm, note: e.target.value })}
              placeholder="e.g. Office VPN, QA Engineer"
              className="w-full px-3 py-2 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg focus:border-neutral-900 dark:focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 bg-neutral-900 dark:bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-emerald-500 cursor-pointer"
          >
            Add Whitelist Rule
          </button>
        </form>
      </div>

      {/* Right 2/3: Active Whitelist Rules Table */}
      <div className="lg:col-span-2 bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">Active Allowlist Rules</h2>
            <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 tabular-nums">
              {whitelist.length} {whitelist.length === 1 ? 'rule' : 'rules'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter whitelist rules by type"
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 rounded-lg"
            >
              <option value="all">All Types</option>
              <option value="ip">IP</option>
              <option value="device">Device</option>
              <option value="user">User</option>
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search whitelist rules"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search value or note..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
              />
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-200 dark:border-neutral-800 p-8 text-center">
            <ShieldCheck className="w-6 h-6 text-neutral-400 dark:text-neutral-500 mx-auto mb-2" />
            <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-200">
              {whitelist.length === 0 ? 'No whitelist rules configured' : 'No rules match your filter'}
            </p>
            <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-1">
              {whitelist.length === 0
                ? 'Add a trusted IP, hardware ID, or user on the left, or whitelist directly from Audit Log details.'
                : 'Try clearing the search box or switching the type filter.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-neutral-800 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                  <th className="py-2.5 pr-4">Type</th>
                  <th className="py-2.5 pr-4">Value</th>
                  <th className="py-2.5 pr-4">Note</th>
                  <th className="py-2.5 pr-4">Added</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                {filtered.map(entry => (
                  <tr key={entry.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40">
                    <td className="py-3 pr-4">
                      <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold uppercase text-[10px]">
                        {entry.type}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-neutral-800 dark:text-neutral-100">{entry.value}</td>
                    <td className="py-3 pr-4 text-neutral-500 dark:text-neutral-400">{entry.note || '—'}</td>
                    <td className="py-3 pr-4 text-neutral-400 dark:text-neutral-500 tabular-nums">
                      {entry.created_at ? new Date(entry.created_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveWhitelist(entry.id)}
                        aria-label={`Remove whitelist rule for ${entry.value}`}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-neutral-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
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
      </div>
    </div>
  );
}
