import React, { useId } from 'react';
import { Ban, CheckCircle2, Search, Trash2 } from 'lucide-react';

export function AccountsListPanel({
  copy = {},
  search,
  setSearch,
  onSearchSubmit,
  statusFilter,
  setStatusFilter,
  loadingList,
  developers,
  selectedDevId,
  onSelectDeveloper
}) {
  const searchInputId = useId();
  const statusLabels = {
    all: copy.statusAll || 'all',
    active: copy.statusActive || 'active',
    suspended: copy.statusSuspended || 'suspended',
    deleting: copy.statusDeleting || 'deleting'
  };

  return (
    <div className="lg:col-span-7 bg-[#fffdf9] dark:bg-[#1c1916] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 rounded-[14px] overflow-hidden">
      <div className="p-4 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 flex flex-col sm:flex-row gap-3">
        <form onSubmit={onSearchSubmit} className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-[#635b50] dark:text-[#948b7e] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id={searchInputId}
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={copy.searchPlaceholder || 'Search name, email, or account ID...'}
            className="w-full h-9 pl-9 pr-3 rounded-[9px] border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#141210] text-xs focus:outline-none focus:ring-2 focus:ring-[#1c1814]/20 dark:focus:ring-[#f3ede2]/20"
          />
        </form>
        <div className="inline-flex rounded-[9px] bg-[#f3ede3] dark:bg-[#141210] p-0.5 border border-[#1c1814]/10 dark:border-[#f3ede2]/10">
          {['all', 'active', 'suspended', 'deleting'].map(st => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 h-8 rounded-[7px] text-xs capitalize transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#fffdf9] dark:bg-[#26221e] text-[#1c1814] dark:text-[#f3ede2] font-medium shadow-xs'
                  : 'text-[#635b50] dark:text-[#948b7e]'
              }`}
            >
              {statusLabels[st] || st}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-[#1c1814]/8 dark:divide-[#f3ede2]/8 max-h-160 overflow-y-auto">
        {loadingList ? (
          <div className="p-8 text-center text-xs font-mono text-[#635b50] dark:text-[#948b7e]">{copy.loading || 'Loading accounts...'}</div>
        ) : developers.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#635b50] dark:text-[#948b7e]">{copy.empty || 'No developer accounts match your filter.'}</div>
        ) : (
          developers.map(dev => {
            const isSelected = selectedDevId === dev.id;
            const isSuspended = dev.status === 'suspended';
            return (
              <button
                key={dev.id}
                type="button"
                onClick={() => onSelectDeveloper(dev.id)}
                className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                  isSelected
                    ? 'bg-[#f3ede3]/75 dark:bg-[#26221e]'
                    : 'hover:bg-[#faf7f2] dark:hover:bg-[#211e1a]/60'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium truncate">{dev.name}</span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono uppercase ${
                        isSuspended
                          ? 'bg-[#b42318]/12 text-[#b42318] dark:bg-[#f87171]/15 dark:text-[#f87171]'
                          : 'bg-[#1b6b45]/12 text-[#1b6b45] dark:bg-[#4ade80]/15 dark:text-[#4ade80]'
                      }`}
                    >
                      {isSuspended ? <Ban className="w-2.5 h-2.5" /> : <CheckCircle2 className="w-2.5 h-2.5" />}
                      {isSuspended ? (copy.badgeSuspended || 'Suspended') : (copy.badgeActive || 'Active')}
                    </span>
                    {dev.deleteScheduledAt && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-[#d97706]/15 text-[#b45309] dark:bg-[#fbbf24]/15 dark:text-[#fbbf24]">
                        <Trash2 className="w-2.5 h-2.5" />
                        {dev.deleteInitiatedBy === 'admin' ? (copy.badgeAdminDelete || 'Admin Delete') : (copy.badgeDeleting || 'Deleting')}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] truncate mt-0.5">{dev.email}</p>
                  {isSuspended && dev.suspendedReason && (
                    <p className="text-[11px] text-[#b42318] dark:text-[#f87171] truncate mt-1">
                      {copy.reasonPrefix || 'Reason:'} {dev.suspendedReason}
                    </p>
                  )}
                </div>
                <div className="text-right shrink-0 text-[11px] font-mono text-[#635b50] dark:text-[#948b7e]">
                  <div>{dev.projectCount} {copy.projUnit || 'proj'}</div>
                  <div>{dev.verificationCount} {copy.checksUnit || 'checks'}</div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
