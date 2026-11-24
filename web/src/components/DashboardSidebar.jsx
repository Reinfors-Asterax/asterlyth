import React, { useEffect, useRef } from 'react';
import {
  Activity,
  KeyRound,
  LogOut,
  Moon,
  Plus,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sliders,
  Sun,
  X
} from 'lucide-react';
import { closeDialogWithAnimation, isPointerOutside } from '../lib/topLayer';
import { LanguageSwitcher } from './LanguageSwitcher';

export const NAV_GROUPS = [
  {
    label: 'Monitor',
    labelId: 'Pantau',
    items: [
      {
        id: 'overview',
        label: 'Overview',
        labelId: 'Ringkasan',
        icon: Activity,
        subtitle: 'Traffic, pass rate, and recent verification activity.',
        subtitleId: 'Trafik, rasio lolos, dan aktivitas verifikasi terbaru.'
      },
      {
        id: 'logs',
        label: 'Activity Logs',
        labelId: 'Log Aktivitas',
        icon: Search,
        subtitle: 'Review verification records and inspect individual sessions.',
        subtitleId: 'Tinjau catatan verifikasi dan periksa detail setiap sesi.'
      }
    ]
  },
  {
    label: 'Protection',
    labelId: 'Perlindungan',
    items: [
      {
        id: 'scoring',
        label: 'Protection Rules',
        labelId: 'Aturan Proteksi',
        icon: Sliders,
        subtitle: 'Configure thresholds, PoW difficulty, and signal weights.',
        subtitleId: 'Atur ambang batas, tingkat PoW, dan bobot sinyal deteksi.'
      },
      {
        id: 'whitelist',
        label: 'Allowlist',
        labelId: 'Daftar Izin',
        icon: ShieldCheck,
        subtitle: 'Bypass checks for trusted IPs, devices, and user IDs.',
        subtitleId: 'Lewati pemeriksaan untuk IP, perangkat, dan ID pengguna tepercaya.'
      }
    ]
  },
  {
    label: 'Developers',
    labelId: 'Developer',
    items: [
      {
        id: 'sdk',
        label: 'API Keys & SDK',
        labelId: 'API Key & SDK',
        icon: KeyRound,
        subtitle: 'Manage credentials, webhooks, and integration snippets.',
        subtitleId: 'Kelola kredensial, webhook, dan cuplikan integrasi SDK.'
      }
    ]
  }
];

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap(g => g.items);

export function DashboardSidebar({
  developer,
  projects,
  activeId,
  setActiveId,
  activeProject,
  tab,
  onSelectTab,
  onNewProject,
  onOpenProjectSettings,
  onOpenAccountSettings,
  theme,
  toggleTheme,
  lang,
  setLang,
  onLogout,
  drawerOpen,
  setDrawerOpen
}) {
  const drawerRef = useRef(null);

  const initials = (developer?.name || 'D')
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('');

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) return;
    if (drawerOpen && !dialog.open) {
      dialog.removeAttribute('data-closing');
      dialog.showModal();
    } else if (!drawerOpen && dialog.open) {
      closeDialogWithAnimation(dialog);
    }
  }, [drawerOpen]);

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) return;
    const onCancel = e => {
      e.preventDefault();
      closeDialogWithAnimation(dialog);
    };
    const onClose = () => {
      dialog.returnValue = '';
      setDrawerOpen(false);
    };
    let pressedOutside = false;
    const onPointerDown = e => { pressedOutside = isPointerOutside(e, dialog); };
    const onPointerUp = e => {
      if (pressedOutside && isPointerOutside(e, dialog)) closeDialogWithAnimation(dialog);
      pressedOutside = false;
    };
    dialog.addEventListener('cancel', onCancel);
    dialog.addEventListener('close', onClose);
    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('close', onClose);
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, [setDrawerOpen]);

  function handleNavClick(nextTab) {
    onSelectTab(nextTab);
    if (drawerOpen) setDrawerOpen(false);
  }

  function renderContent(isMobile = false) {
    return (
      <div className="flex flex-col h-full bg-zinc-50 dark:bg-zinc-950 border-r border-zinc-200/80 dark:border-zinc-800/80">
        {/* Brand */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-zinc-200/80 dark:border-zinc-800/80 shrink-0">
          <a href="/" className="inline-flex items-center gap-2 text-zinc-900 dark:text-zinc-100 rounded-md">
            <span className="w-6 h-6 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center shrink-0">
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold tracking-tight">ASTGAT</span>
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
              Cloud
            </span>
          </a>
          {isMobile && (
            <button
              type="button"
              autoFocus
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Project Switcher */}
        <div className="p-3 border-b border-zinc-200/80 dark:border-zinc-800/80">
          <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-1 mb-1.5">
            Project
          </div>
          <div className="flex items-center gap-1.5">
            {projects.length > 0 ? (
              <select
                aria-label="Active website project"
                value={activeId || ''}
                onChange={e => setActiveId(e.target.value)}
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-800 rounded-md"
              >
                {projects.map(p => (
                  <option key={p.id} value={p.id}>{p.siteName}</option>
                ))}
              </select>
            ) : (
              <span className="flex-1 text-xs text-zinc-500 dark:text-zinc-400 px-1">No projects yet</span>
            )}
            {activeProject && (
              <button
                type="button"
                onClick={() => { setDrawerOpen(false); onOpenProjectSettings(); }}
                aria-label="Project settings"
                title="Project settings"
                className="p-1.5 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => { setDrawerOpen(false); onNewProject(); }}
              aria-label="New website project"
              title="New website project"
              className="p-1.5 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Grouped Navigation */}
        <nav aria-label="Dashboard sections" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {activeProject ? (
            NAV_GROUPS.map(group => (
              <div key={group.label}>
                <div className="px-2 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  {lang === 'id' ? group.labelId : group.label}
                </div>
                <ul className="space-y-0.5">
                  {group.items.map(item => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-current={active ? 'page' : undefined}
                          onClick={() => handleNavClick(item.id)}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                            active
                              ? 'bg-zinc-200/80 dark:bg-zinc-800/90 text-zinc-950 dark:text-zinc-50 font-semibold'
                              : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-200'
                          }`}
                        >
                          <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-zinc-900 dark:text-emerald-400' : 'text-zinc-400 dark:text-zinc-500'}`} aria-hidden="true" />
                          <span>{lang === 'id' ? item.labelId : item.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          ) : (
            <p className="px-2 text-xs text-zinc-500 dark:text-zinc-400">
              Create your first website project to unlock monitoring and policies.
            </p>
          )}
        </nav>

        {/* Account Footer */}
        <div className="p-3 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-2 shrink-0">
          <button
            type="button"
            onClick={() => { setDrawerOpen(false); onOpenAccountSettings(); }}
            className="w-full flex items-center gap-2.5 px-1.5 py-1 rounded-md hover:bg-zinc-200/60 dark:hover:bg-zinc-900 text-left cursor-pointer"
            title="Account settings"
          >
            <span className="w-7 h-7 rounded-full bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-[11px] font-semibold flex items-center justify-center shrink-0">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">{developer.name}</div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">{developer.email}</div>
            </div>
          </button>
          <div className="flex items-center gap-1.5 pt-1">
            <LanguageSwitcher
              lang={lang}
              setLang={setLang}
              label="Language"
              compact
              placement="up"
              align="left"
            />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {renderContent(false)}
      </aside>
      <dialog
        ref={drawerRef}
        aria-label="Dashboard navigation"
        className="dashboard-drawer lg:hidden"
      >
        {renderContent(true)}
      </dialog>
    </>
  );
}
