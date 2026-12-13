import React, { useDeferredValue, useId, useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { CustomSelect } from './ui/CustomSelect';

export function WhitelistTab({
  lang = 'en',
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
  const isId = lang === 'id';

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
      <section className="bg-[#ffffff] dark:bg-[#141312] rounded-xl border border-[#1c1814]/10 dark:border-[#f3ede2]/10 p-5 space-y-4">
        <div>
          <h2 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
            {isId ? 'Tambah Aturan Daftar Izin' : 'Add Allowlist Rule'}
          </h2>
          <p className="text-xs text-[#635b50] dark:text-[#948b7e] mt-1 leading-relaxed">
            {isId
              ? 'Lewati cek VPN, akun ganda, dan skor risiko untuk IP, perangkat, atau pengguna tepercaya.'
              : 'Bypass VPN, alt-account, and risk checks for trusted IPs, devices, or users.'}
          </p>
        </div>

        <form
          onSubmit={e => {
            e.preventDefault();
            onAddWhitelist(wlForm);
            setWlForm({ ...wlForm, value: '', note: '' });
          }}
          className="space-y-4"
        >
          <div>
            <span className="block text-xs font-medium text-[#574f45] dark:text-[#b8afa2] mb-1.5">
              {isId ? 'Jenis Aturan' : 'Rule Type'}
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#f3ede3] dark:bg-[#141210] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 p-1">
              {[
                { id: 'ip', label: isId ? 'Alamat IP' : 'IP Address' },
                { id: 'device', label: isId ? 'Perangkat' : 'Device ID' },
                { id: 'user', label: 'User ID' }
              ].map(t => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={wlForm.type === t.id}
                  onClick={() => setWlForm({ ...wlForm, type: t.id })}
                  className={`min-h-8 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    wlForm.type === t.id
                      ? 'bg-[#fffdf9] dark:bg-[#26221e] text-[#1c1814] dark:text-[#f3ede2] shadow-[0_1px_2px_rgba(28,24,20,0.06)]'
                      : 'text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor={valueId} className="block text-xs font-medium text-[#574f45] dark:text-[#b8afa2] mb-1.5">
              {wlForm.type === 'ip'
                ? (isId ? 'Alamat IP' : 'IP Address')
                : wlForm.type === 'device'
                  ? (isId ? 'Hash Perangkat' : 'Hardware Fingerprint')
                  : 'User ID'}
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
              className="w-full h-9.5 px-3 text-xs font-mono bg-[#faf8f5] dark:bg-[#0e0d0c] border border-[#1c1814]/18 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] placeholder-[#635b50]/60 dark:placeholder-[#948b7e]/60 rounded-lg"
            />
          </div>

          <div>
            <label htmlFor={noteId} className="block text-xs font-medium text-[#574f45] dark:text-[#b8afa2] mb-1.5">
              {isId ? 'Catatan (Opsional)' : 'Reason / Note (Optional)'}
            </label>
            <input
              id={noteId}
              name="whitelistNote"
              type="text"
              value={wlForm.note}
              onChange={e => setWlForm({ ...wlForm, note: e.target.value })}
              placeholder={isId ? 'VPN kantor, tim QA' : 'Office VPN, QA Engineer'}
              className="w-full min-h-9 px-3 py-1.5 text-xs bg-[#faf7f2] dark:bg-[#141210] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] placeholder-[#635b50]/60 dark:placeholder-[#948b7e]/60 rounded-lg"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-10 py-2 bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] rounded-lg text-xs font-medium hover:bg-[#312a22] dark:hover:bg-white transition-colors cursor-pointer"
          >
            {isId ? 'Tambah Aturan' : 'Add Rule'}
          </button>
        </form>
      </section>

      {/* Right 2/3: Active Allowlist Rules */}
      <section className="lg:col-span-2 bg-[#fffdf9] dark:bg-[#1c1916] rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/10 overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
              {isId ? 'Aturan Aktif' : 'Active Rules'}
            </h2>
            <span className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] tabular-nums">
              ({whitelist.length})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CustomSelect
              aria-label={isId ? 'Filter aturan berdasarkan jenis' : 'Filter whitelist rules by type'}
              value={typeFilter}
              onChange={setTypeFilter}
              options={[
                { value: 'all', label: isId ? 'Semua Jenis' : 'All Types' },
                { value: 'ip', label: 'IP' },
                { value: 'device', label: isId ? 'Perangkat' : 'Device' },
                { value: 'user', label: 'User' },
              ]}
            />
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#635b50] dark:text-[#948b7e] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
              <input
                type="search"
                aria-label={isId ? 'Cari aturan daftar izin' : 'Search whitelist rules'}
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={isId ? 'Cari nilai atau catatan...' : 'Search value or note...'}
                className="min-h-9 pl-8 pr-3 py-1.5 text-xs bg-[#faf7f2] dark:bg-[#211e1a] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] placeholder-[#635b50]/60 dark:placeholder-[#948b7e]/60 rounded-lg"
              />
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 px-5 text-center">
            <p className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
              {whitelist.length === 0
                ? (isId ? 'Belum ada aturan daftar izin' : 'No allowlist rules configured')
                : (isId ? 'Tidak ada aturan yang cocok' : 'No rules match your filter')}
            </p>
            <p className="text-xs text-[#635b50] dark:text-[#948b7e] mt-1">
              {whitelist.length === 0
                ? (isId
                    ? 'Tambahkan IP, ID perangkat, atau pengguna di panel kiri, atau langsung dari detail Log Aktivitas.'
                    : 'Add a trusted IP, hardware ID, or user on the left, or allowlist directly from Audit Log details.')
                : (isId ? 'Coba hapus kata pencarian atau ganti filter jenis.' : 'Try clearing the search box or switching the type filter.')}
            </p>
          </div>
        ) : (
          <div tabIndex={0} role="region" aria-label={isId ? 'Tabel aturan daftar izin aktif' : 'Active allowlist rules table'} className="table-wrapper">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#f3ede3]/70 dark:bg-[#211e1a] text-xs font-medium text-[#635b50] dark:text-[#948b7e] border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10">
                  <th className="py-2.5 px-5 font-medium">{isId ? 'Jenis' : 'Type'}</th>
                  <th className="py-2.5 px-4 font-medium">{isId ? 'Nilai' : 'Value'}</th>
                  <th className="py-2.5 px-4 font-medium">{isId ? 'Catatan' : 'Note'}</th>
                  <th className="py-2.5 px-4 font-medium">{isId ? 'Ditambahkan' : 'Added'}</th>
                  <th className="py-2.5 px-5 font-medium text-right">{isId ? 'Aksi' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1c1814]/8 dark:divide-[#f3ede2]/8">
                {filtered.map(entry => (
                  <tr key={entry.id} className="hover:bg-[#f3ede3]/40 dark:hover:bg-[#26221e]/60 transition-colors">
                    <td className="py-3 px-5">
                      <span className="px-2 py-0.5 rounded bg-[#f3ede3] dark:bg-[#26221e] text-[#574f45] dark:text-[#b8afa2] font-mono text-xs">
                        {entry.type}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[#1c1814] dark:text-[#f3ede2]">{entry.value}</td>
                    <td className="py-3 px-4 text-[#574f45] dark:text-[#b8afa2]">{entry.note || '—'}</td>
                    <td className="py-3 px-4 text-[#635b50] dark:text-[#948b7e] tabular-nums">
                      {entry.created_at ? new Date(entry.created_at).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US') : '—'}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveWhitelist(entry.id)}
                        aria-label={`${isId ? 'Hapus aturan daftar izin untuk' : 'Remove allowlist rule for'} ${entry.value}`}
                        className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-md text-[#635b50] dark:text-[#948b7e] hover:text-[#b91c1c] dark:hover:text-[#e5484d] hover:bg-[#b91c1c]/8 dark:hover:bg-[#e5484d]/12 transition-colors cursor-pointer"
                        title={isId ? 'Hapus aturan' : 'Remove rule'}
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {filtered.length < 4 && (
          <div className="px-5 py-4 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2]/70 dark:bg-[#141210]/50">
            <p className="text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] mb-2">
              {isId ? 'Panduan memilih jenis aturan' : 'When to use each allowlist type'}
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-[#574f45] dark:text-[#b8afa2] leading-relaxed">
              <li className="rounded-lg border border-[#1c1814]/8 dark:border-[#f3ede2]/8 bg-[#fffdf9] dark:bg-[#1c1916] p-3">
                <span className="block font-medium text-[#1c1814] dark:text-[#f3ede2] mb-0.5">
                  {isId ? 'Alamat IP' : 'IP Address'}
                </span>
                {isId
                  ? 'Cocok untuk VPN kantor tetap, server webhook, atau IP pengujian QA.'
                  : 'Best for static office VPNs, internal NAT gateways, or QA test IPs.'}
              </li>
              <li className="rounded-lg border border-[#1c1814]/8 dark:border-[#f3ede2]/8 bg-[#fffdf9] dark:bg-[#1c1916] p-3">
                <span className="block font-medium text-[#1c1814] dark:text-[#f3ede2] mb-0.5">
                  {isId ? 'Perangkat' : 'Device'}
                </span>
                {isId
                  ? 'Lewati cek akun ganda untuk perangkat bersama seperti kios, lab, atau tim QA.'
                  : 'Bypass alt-account checks on shared hardware like kiosks, labs, or QA devices.'}
              </li>
              <li className="rounded-lg border border-[#1c1814]/8 dark:border-[#f3ede2]/8 bg-[#fffdf9] dark:bg-[#1c1916] p-3">
                <span className="block font-medium text-[#1c1814] dark:text-[#f3ede2] mb-0.5">
                  User ID
                </span>
                {isId
                  ? 'Izinkan akun spesifik (mis. admin atau pengguna terverifikasi) melewati penalti risiko.'
                  : 'Allow a specific trusted account (e.g. verified VIP or admin) across any device.'}
              </li>
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
