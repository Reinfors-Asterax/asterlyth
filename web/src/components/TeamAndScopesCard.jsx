import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, Trash2, UserPlus, Users } from 'lucide-react';
import { TRANSLATIONS } from '../lib/i18n';
import { CustomSelect } from './ui/CustomSelect';
import { CheckBadge } from './ui/CheckBadge';

const SCOPE_OPTIONS = [
  { id: '*', key: 'scopeFull', descKey: 'scopeFullDesc' },
  { id: 'live_verify', key: 'scopeLiveVerify', descKey: 'scopeLiveVerifyDesc' },
  { id: 'read_only_analytics', key: 'scopeAnalytics', descKey: 'scopeAnalyticsDesc' },
  { id: 'erasure_only', key: 'scopeErasure', descKey: 'scopeErasureDesc' }
];

export function TeamAndScopesCard({ lang = 'en', activeProject, notify }) {
  const copy = (TRANSLATIONS[lang] || TRANSLATIONS.en).teamAndScopes || TRANSLATIONS.en.teamAndScopes;
  const projectRole = activeProject?.role || 'owner';
  const isOwner = projectRole === 'owner';

  const [scopes, setScopes] = useState(
    Array.isArray(activeProject?.scopes) && activeProject.scopes.length > 0 ? activeProject.scopes : ['*']
  );
  const [savingScopes, setSavingScopes] = useState(false);

  const [members, setMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('developer');
  const [inviteBusy, setInviteBusy] = useState(false);

  useEffect(() => {
    setScopes(
      Array.isArray(activeProject?.scopes) && activeProject.scopes.length > 0 ? activeProject.scopes : ['*']
    );
  }, [activeProject?.id, activeProject?.scopes]);

  const loadMembers = useCallback(async () => {
    if (!activeProject?.id) return;
    setMembersLoading(true);
    try {
      const res = await fetch(`/api/dashboard/projects/${encodeURIComponent(activeProject.id)}/members`, {
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.members)) {
        setMembers(data.members);
      }
    } catch {
      // ignore
    } finally {
      setMembersLoading(false);
    }
  }, [activeProject?.id]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  function toggleScope(scopeId) {
    if (!isOwner) return;
    if (scopeId === '*') {
      setScopes(['*']);
      return;
    }
    setScopes(prev => {
      const withoutStar = prev.filter(s => s !== '*');
      if (withoutStar.includes(scopeId)) {
        const next = withoutStar.filter(s => s !== scopeId);
        return next.length > 0 ? next : ['*'];
      }
      return [...withoutStar, scopeId];
    });
  }

  async function handleSaveScopes() {
    if (!activeProject?.id || !isOwner || savingScopes) return;
    setSavingScopes(true);
    try {
      const res = await fetch(`/api/dashboard/projects/${encodeURIComponent(activeProject.id)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scopes })
      });
      const data = await res.json();
      if (data.success) {
        notify?.(copy.scopesSaved);
      } else {
        notify?.(data.error || copy.scopesError);
      }
    } catch {
      notify?.(copy.scopesError);
    } finally {
      setSavingScopes(false);
    }
  }

  async function handleInviteMember(e) {
    e.preventDefault();
    if (!activeProject?.id || !isOwner || !inviteEmail.trim() || inviteBusy) return;
    setInviteBusy(true);
    try {
      const res = await fetch(`/api/dashboard/projects/${encodeURIComponent(activeProject.id)}/members`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole })
      });
      const data = await res.json();
      if (data.success) {
        setInviteEmail('');
        notify?.(copy.memberAdded);
        await loadMembers();
      } else {
        notify?.(data.error || copy.memberError);
      }
    } catch {
      notify?.(copy.memberError);
    } finally {
      setInviteBusy(false);
    }
  }

  async function handleChangeMemberRole(memberId, nextRole) {
    if (!activeProject?.id || !isOwner) return;
    try {
      const res = await fetch(`/api/dashboard/projects/${encodeURIComponent(activeProject.id)}/members/${encodeURIComponent(memberId)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: nextRole })
      });
      const data = await res.json();
      if (data.success) {
        notify?.(copy.roleUpdated);
        await loadMembers();
      } else {
        notify?.(data.error || copy.memberError);
      }
    } catch {
      notify?.(copy.memberError);
    }
  }

  async function handleRemoveMember(memberId) {
    if (!activeProject?.id || !isOwner) return;
    try {
      const res = await fetch(`/api/dashboard/projects/${encodeURIComponent(activeProject.id)}/members/${encodeURIComponent(memberId)}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success) {
        notify?.(copy.memberRemoved);
        await loadMembers();
      } else {
        notify?.(data.error || copy.memberError);
      }
    } catch {
      notify?.(copy.memberError);
    }
  }

  return (
    <div className="space-y-4">
      {/* API Key Scopes */}
      <section className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2] inline-flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-[#635b50] dark:text-[#948b7e]" />
            {copy.scopesTitle}
          </h3>
          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#f3ede3] dark:bg-[#26221e] text-[#574f45] dark:text-[#b8afa2]">
            {projectRole}
          </span>
        </div>
        <p className="text-xs text-[#635b50] dark:text-[#948b7e]">
          {copy.scopesDesc}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {SCOPE_OPTIONS.map(opt => {
            const active = scopes.includes(opt.id);
            const fullEnabled = scopes.includes('*');
            const dimmed = fullEnabled && opt.id !== '*';
            return (
              <label
                key={opt.id}
                className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs transition-colors ${
                  isOwner ? 'cursor-pointer' : 'opacity-70 cursor-not-allowed'
                } ${
                  dimmed ? 'opacity-50 ' : ''
                }${
                  active
                    ? 'border-emerald-500/40 bg-emerald-500/8 text-[#1c1814] dark:text-[#f3ede2]'
                    : 'border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#faf7f2] dark:bg-[#141210] text-[#574f45] dark:text-[#b8afa2]'
                }`}
              >
                <CheckBadge
                  checked={active}
                  disabled={!isOwner}
                  onChange={() => toggleScope(opt.id)}
                  className="mt-0.5"
                />
                <div className="min-w-0">
                  <div className="font-mono text-[11px] font-medium text-[#1c1814] dark:text-[#f3ede2]">{copy[opt.key]}</div>
                  <div className="text-[11px] text-[#635b50] dark:text-[#948b7e] leading-snug mt-0.5">{copy[opt.descKey]}</div>
                </div>
              </label>
            );
          })}
        </div>

        {isOwner && (
          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingScopes}
              onClick={handleSaveScopes}
              className="px-3 py-1.5 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] text-xs font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {savingScopes ? copy.saving : copy.saveScopes}
            </button>
          </div>
        )}
      </section>

      {/* Team Members */}
      <section className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-5 space-y-3">
        <h3 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2] inline-flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-[#635b50] dark:text-[#948b7e]" />
          {copy.teamTitle}
        </h3>
        <p className="text-xs text-[#635b50] dark:text-[#948b7e]">
          {copy.teamDesc}
        </p>

        {isOwner && (
          <form onSubmit={handleInviteMember} className="grid grid-cols-1 sm:grid-cols-[1fr_140px_auto] gap-2 items-center">
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={e => setInviteEmail(e.target.value)}
              placeholder={copy.emailPlaceholder}
              className="w-full min-w-0 h-9 px-3 text-xs bg-white dark:bg-zinc-900 border border-[#1c1814]/15 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] rounded-lg"
            />
            <CustomSelect
              value={inviteRole}
              onChange={setInviteRole}
              aria-label={copy.roleLabel}
              options={[
                { value: 'viewer', label: copy.roleViewer },
                { value: 'developer', label: copy.roleDeveloper },
                { value: 'owner', label: copy.roleOwner }
              ]}
            />
            <button
              type="submit"
              disabled={inviteBusy}
              className="h-9 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] text-xs font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {copy.addMember}
            </button>
          </form>
        )}

        {membersLoading ? (
          <p className="text-xs text-[#635b50] dark:text-[#948b7e]">{copy.loading}</p>
        ) : (
          <div className="divide-y divide-[#1c1814]/10 dark:divide-[#f3ede2]/10 border border-[#1c1814]/10 dark:border-[#f3ede2]/10 rounded-lg overflow-hidden">
            {members.map(m => (
              <div key={m.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs bg-[#faf7f2] dark:bg-[#141210]">
                <div className="min-w-0">
                  <div className="font-medium text-[#1c1814] dark:text-[#f3ede2] truncate">
                    {m.name || m.email || m.developerId}
                  </div>
                  {m.email && (
                    <div className="text-[11px] font-mono text-[#635b50] dark:text-[#948b7e] truncate">{m.email}</div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {m.isPrimaryOwner || !isOwner ? (
                    <span className="px-2 py-0.5 rounded bg-[#f3ede3] dark:bg-[#26221e] font-mono text-[10px] text-[#574f45] dark:text-[#b8afa2]">
                      {m.role}
                    </span>
                  ) : (
                    <>
                      <CustomSelect
                        value={m.role}
                        onChange={val => handleChangeMemberRole(m.id, val)}
                        aria-label={`Role for ${m.email || m.name}`}
                        className="w-32"
                        options={[
                          { value: 'viewer', label: copy.roleViewer },
                          { value: 'developer', label: copy.roleDeveloper },
                          { value: 'owner', label: copy.roleOwner }
                        ]}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(m.id)}
                        aria-label={`Remove ${m.email || m.name}`}
                        className="p-1 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
