import React from 'react';
import { formatDate } from './adminApi';

export function AbuseQueuePanel({
  aq,
  abuseStatusFilter,
  setAbuseStatusFilter,
  loadingAbuse,
  abuseFlags,
  actionLoading,
  onResolveAbuseFlag,
  onWhitelistAbuseFlag
}) {
  return (
    <div className="bg-[#fffdf9] dark:bg-[#1c1916] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 rounded-[14px] overflow-hidden">
      <div className="p-4 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">{aq.title || 'Platform Abuse Review Queue'}</h2>
          <p className="text-xs text-[#635b50] dark:text-[#948b7e] mt-0.5">{aq.subtitle || 'Auto-detected suspicious tenant behavior. Accounts are never auto-suspended; admin review is required.'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'open', label: aq.statusOpen || 'Open' },
            { id: 'dismissed', label: aq.statusDismissed || 'Dismissed' },
            { id: 'throttled', label: aq.statusThrottled || 'Throttled' },
            { id: 'suspended', label: aq.statusSuspended || 'Suspended' },
            { id: 'all', label: aq.statusAll || 'All' }
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setAbuseStatusFilter(opt.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition-colors ${
                abuseStatusFilter === opt.id
                  ? 'bg-[#1c1814] text-[#f3ede2] dark:bg-[#f3ede2] dark:text-[#1c1814] border-transparent'
                  : 'border-[#1c1814]/15 dark:border-[#f3ede2]/15 text-[#635b50] dark:text-[#948b7e]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      {loadingAbuse ? (
        <div className="p-8 text-center text-xs text-[#635b50] dark:text-[#948b7e]">{aq.loading || 'Loading abuse flags…'}</div>
      ) : abuseFlags.length === 0 ? (
        <div className="p-8 text-center text-xs text-[#635b50] dark:text-[#948b7e]">{aq.empty || 'No abuse flags matching this filter.'}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f3ede2]/50 dark:bg-[#141210] text-[11px] text-[#635b50] dark:text-[#948b7e]">
              <tr>
                <th className="px-4 py-2.5 font-medium">{aq.developer || 'Developer'}</th>
                <th className="px-4 py-2.5 font-medium">{aq.project || 'Project'}</th>
                <th className="px-4 py-2.5 font-medium">{aq.flagType || 'Flag'}</th>
                <th className="px-4 py-2.5 font-medium">{aq.metrics || 'Evidence & Metrics'}</th>
                <th className="px-4 py-2.5 font-medium">{aq.status || 'Status'}</th>
                <th className="px-4 py-2.5 font-medium text-right">{aq.actions || 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1c1814]/10 dark:divide-[#f3ede2]/10">
              {abuseFlags.map((flag) => (
                <tr key={flag.id} className="hover:bg-[#f3ede2]/30 dark:hover:bg-[#141210]/40">
                  <td className="px-4 py-3">
                    <div className="font-medium">{flag.developerEmail || flag.developerId}</div>
                    <div className="text-[10px] text-[#635b50] dark:text-[#948b7e]">{formatDate(flag.createdAt)}</div>
                  </td>
                  <td className="px-4 py-3">{flag.projectName || flag.siteId || '—'}</td>
                  <td className="px-4 py-3">
                    <span className="font-mono text-[11px]">{flag.flagType}</span>
                    <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300">
                      {flag.severity}
                    </span>
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    <div className="text-[11px] text-[#635b50] dark:text-[#948b7e] truncate" title={JSON.stringify(flag.evidence)}>
                      {flag.evidence?.reason || JSON.stringify(flag.evidence)}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium border border-[#1c1814]/15 dark:border-[#f3ede2]/15">
                      {flag.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {flag.status === 'open' ? (
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {onWhitelistAbuseFlag && (
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => onWhitelistAbuseFlag(flag.id)}
                            className="px-2 py-1 rounded border border-emerald-600/40 text-emerald-700 dark:text-emerald-300 text-[11px] hover:bg-emerald-500/10 cursor-pointer disabled:opacity-50"
                          >
                            {aq.markFalsePositive || 'Mark False Positive & Whitelist'}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => onResolveAbuseFlag(flag.id, 'dismiss')}
                          className="px-2 py-1 rounded border border-[#1c1814]/20 dark:border-[#f3ede2]/20 text-[11px] hover:bg-[#1c1814]/5 cursor-pointer disabled:opacity-50"
                        >
                          {aq.dismiss || 'Dismiss'}
                        </button>
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => onResolveAbuseFlag(flag.id, 'throttle')}
                          className="px-2 py-1 rounded border border-amber-500/40 text-amber-700 dark:text-amber-300 text-[11px] hover:bg-amber-500/10 cursor-pointer disabled:opacity-50"
                        >
                          {aq.throttle || 'Throttle'}
                        </button>
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => onResolveAbuseFlag(flag.id, 'suspend')}
                          className="px-2 py-1 rounded bg-red-600 text-white text-[11px] hover:bg-red-700 cursor-pointer disabled:opacity-50"
                        >
                          {aq.suspend || 'Suspend'}
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-[#635b50] dark:text-[#948b7e]">{flag.resolvedBy || '—'}</span>
                    )}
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
