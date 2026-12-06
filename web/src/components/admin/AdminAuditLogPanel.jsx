import React from 'react';
import { formatDate } from './adminApi';

export function AdminAuditLogPanel({ loadingLogs, auditLogs }) {
  return (
    <div className="bg-[#fffdf9] dark:bg-[#1c1916] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 rounded-[14px] overflow-hidden">
      {loadingLogs ? (
        <div className="p-8 text-center text-xs font-mono text-[#635b50] dark:text-[#948b7e]">Loading audit trail...</div>
      ) : auditLogs.length === 0 ? (
        <div className="p-8 text-center text-xs text-[#635b50] dark:text-[#948b7e]">No administrative actions recorded yet.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#141210] text-[11px] font-mono uppercase text-[#635b50] dark:text-[#948b7e]">
              <tr>
                <th className="py-3 px-4 font-medium">Time</th>
                <th className="py-3 px-4 font-medium">Action</th>
                <th className="py-3 px-4 font-medium">Target</th>
                <th className="py-3 px-4 font-medium">Reason</th>
                <th className="py-3 px-4 font-medium">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1c1814]/8 dark:divide-[#f3ede2]/8">
              {auditLogs.map(log => (
                <tr key={log.id}>
                  <td className="py-3 px-4 font-mono whitespace-nowrap text-[#635b50] dark:text-[#948b7e]">
                    {formatDate(log.createdAt)}
                  </td>
                  <td className="py-3 px-4 font-mono whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] uppercase ${
                        (log.action.includes('suspend') && !log.action.includes('unsuspend')) || log.action === 'revoke_key' || log.action.startsWith('schedule_deletion') || log.action === 'instant_delete_account'
                          ? 'bg-[#b42318]/12 text-[#b42318] dark:bg-[#f87171]/15 dark:text-[#f87171]'
                          : 'bg-[#1b6b45]/12 text-[#1b6b45] dark:bg-[#4ade80]/15 dark:text-[#4ade80]'
                      }`}
                    >
                      {log.action.replaceAll('_', ' ')}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium">{log.targetLabel || log.targetId}</div>
                    <div className="text-[10px] font-mono text-[#635b50] dark:text-[#948b7e]">{log.targetId}</div>
                  </td>
                  <td className="py-3 px-4 text-[#574f45] dark:text-[#b8afa2] max-w-xs truncate">
                    {log.reason || '—'}
                  </td>
                  <td className="py-3 px-4 font-mono text-[#635b50] dark:text-[#948b7e] whitespace-nowrap">
                    {log.ipAddress || '—'}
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
