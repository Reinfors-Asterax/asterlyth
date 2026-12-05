import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Check,
  ChevronDown,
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
import { BrandLogo } from './BrandLogo';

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

function ProjectSwitcher({ projects, activeId, setActiveId, label }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const active = projects.find(p => p.id === activeId) || projects[0];

  useEffect(() => {
    if (!open) return undefined;
    function onPointerDown(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    }
    function onKeyDown(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative flex-1 min-w-0">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
        className="w-full min-h-9 px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs font-medium bg-[#fffdf9] dark:bg-[#211e1a] text-[#1c1814] dark:text-[#f3ede2] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 hover:bg-[#faf7f2] dark:hover:bg-[#2a2621] rounded-[8px] transition-colors cursor-pointer select-none"
      >
        <span className="truncate">{active?.siteName || ''}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#635b50] dark:text-[#948b7e] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={label}
          className="asterlyth-menu-in absolute left-0 right-0 top-full mt-1.5 z-50 max-h-60 overflow-y-auto rounded-[10px] border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#1c1916] p-1 shadow-[0_10px_28px_rgba(20,18,16,0.22)]"
        >
          {projects.map(p => {
            const selected = p.id === active?.id;
            return (
              <li key={p.id} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    setActiveId(p.id);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[7px] text-xs text-left cursor-pointer transition-colors ${
                    selected
                      ? 'bg-[#f3ede3] dark:bg-[#2a2621] text-[#1c1814] dark:text-[#f3ede2] font-medium'
                      : 'text-[#574f45] dark:text-[#b8afa2] hover:bg-[#f3ede3]/70 dark:hover:bg-[#26221e] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
                  }`}
                >
                  <span className="truncate">{p.siteName}</span>
                  {selected && (
                    <Check className="w-3.5 h-3.5 text-[#156946] dark:text-[#4cc38a] shrink-0" strokeWidth={2} aria-hidden="true" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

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
  onOpenAdmin,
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
    const isId = lang === 'id';
    return (
      <div className="flex flex-col h-full bg-[#f3ede3] dark:bg-[#1a1714] border-r border-[#1c1814]/10 dark:border-[#f3ede2]/10">
        {/* Brand */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 shrink-0">
          <a href="/" className="inline-flex items-center gap-2.5 text-[#1c1814] dark:text-[#f3ede2] rounded-[6px]">
            <BrandLogo size="sm" />
            <span className="text-base font-medium tracking-tight">Asterlyth</span>
          </a>
          {isMobile && (
            <button
              type="button"
              autoFocus
              onClick={() => setDrawerOpen(false)}
              aria-label={isId ? 'Tutup menu navigasi' : 'Close navigation menu'}
              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-[6px] text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2] hover:bg-[#1c1814]/6 dark:hover:bg-[#f3ede2]/8 cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          )}
        </div>

        {/* Project Switcher */}
        <div className="p-3.5 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10">
          <div className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] px-1 mb-2">
            {isId ? 'Proyek' : 'Project'}
          </div>
          <div className="flex items-center gap-1.5">
            {projects.length > 0 ? (
              <ProjectSwitcher
                projects={projects}
                activeId={activeId}
                setActiveId={setActiveId}
                label={isId ? 'Proyek situs aktif' : 'Active website project'}
              />
            ) : (
              <span className="flex-1 text-xs text-[#635b50] dark:text-[#948b7e] px-1">
                {isId ? 'Belum ada proyek' : 'No projects yet'}
              </span>
            )}
            {activeProject && (
              <button
                type="button"
                onClick={() => { setDrawerOpen(false); onOpenProjectSettings(); }}
                aria-label={isId ? 'Pengaturan proyek' : 'Project settings'}
                title={isId ? 'Pengaturan proyek' : 'Project settings'}
                className="min-h-9 min-w-9 inline-flex items-center justify-center rounded-[8px] bg-[#fffdf9] dark:bg-[#211e1a] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#574f45] dark:text-[#b8afa2] hover:bg-[#faf7f2] dark:hover:bg-[#2a2621] transition-colors cursor-pointer shrink-0"
              >
                <Settings className="w-4 h-4" strokeWidth={1.5} />
              </button>
            )}
            <button
              type="button"
              onClick={() => { setDrawerOpen(false); onNewProject(); }}
              aria-label={isId ? 'Proyek situs baru' : 'New website project'}
              title={isId ? 'Proyek situs baru' : 'New website project'}
              className="min-h-9 min-w-9 inline-flex items-center justify-center rounded-[8px] bg-[#fffdf9] dark:bg-[#211e1a] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#faf7f2] dark:hover:bg-[#2a2621] transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Grouped Navigation */}
        <nav aria-label={isId ? 'Bagian dasbor' : 'Dashboard sections'} className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {activeProject ? (
            NAV_GROUPS.map(group => (
              <div key={group.label}>
                <div className="px-2.5 mb-2 text-xs font-mono text-[#635b50] dark:text-[#948b7e]">
                  {isId ? group.labelId : group.label}
                </div>
                <ul className="space-y-1">
                  {group.items.map(item => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-current={active ? 'page' : undefined}
                          onClick={() => handleNavClick(item.id)}
                          className={`w-full min-h-9 flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] text-sm font-medium cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#fffdf9] dark:bg-[#26221e] text-[#1c1814] dark:text-[#f3ede2] border border-[#1c1814]/12 dark:border-[#f3ede2]/12 shadow-[0_1px_2px_rgba(28,24,20,0.04)]'
                              : 'text-[#574f45] dark:text-[#b8afa2] border border-transparent hover:bg-[#1c1814]/5 dark:hover:bg-[#f3ede2]/6 hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              active ? 'text-[#156946] dark:text-[#4cc38a]' : 'text-[#635b50] dark:text-[#948b7e]'
                            }`}
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          <span>{isId ? item.labelId : item.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          ) : (
            <p className="px-2.5 text-xs text-[#635b50] dark:text-[#948b7e] leading-relaxed">
              {isId
                ? 'Buat proyek situs pertama untuk membuka pantauan dan aturan proteksi.'
                : 'Create your first website project to unlock monitoring and policies.'}
            </p>
          )}
        </nav>

        {/* Account Footer */}
        <div className="p-3.5 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 space-y-2.5 shrink-0">
          {developer?.role === 'superadmin' && (
            <button
              type="button"
              onClick={() => { setDrawerOpen(false); onOpenAdmin(); }}
              className="w-full min-h-9 inline-flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#211e1a] text-sm font-medium text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#faf7f2] dark:hover:bg-[#2a2621] transition-colors cursor-pointer"
            >
              <Shield className="w-4 h-4 text-[#156946] dark:text-[#4cc38a]" strokeWidth={1.5} />
              <span>{isId ? 'Konsol Operasi' : 'Operations Console'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => { setDrawerOpen(false); onOpenAccountSettings(); }}
            className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-[8px] hover:bg-[#1c1814]/5 dark:hover:bg-[#f3ede2]/6 text-left transition-colors cursor-pointer"
            title={isId ? 'Pengaturan akun' : 'Account settings'}
          >
            <span className="w-8 h-8 rounded-full bg-[#1c1814] dark:bg-[#2a2621] text-[#faf7f2] dark:text-[#f3ede2] text-xs font-medium flex items-center justify-center shrink-0">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] truncate">{developer.name}</div>
              <div className="text-xs text-[#635b50] dark:text-[#948b7e] truncate">{developer.email}</div>
            </div>
          </button>
          <div className="flex items-center gap-1.5">
            <LanguageSwitcher
              lang={lang}
              setLang={setLang}
              label={isId ? 'Bahasa' : 'Language'}
              compact
              placement="up"
              align="left"
            />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="flex-1 min-h-8 inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-[8px] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#211e1a] hover:bg-[#faf7f2] dark:hover:bg-[#2a2621] text-xs font-medium text-[#1c1814] dark:text-[#e7dfd3] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-[#e0a458]" strokeWidth={1.5} /> : <Moon className="w-3.5 h-3.5" strokeWidth={1.5} />}
              <span>{theme === 'dark' ? (isId ? 'Terang' : 'Light') : (isId ? 'Gelap' : 'Dark')}</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              aria-label={isId ? 'Keluar' : 'Sign out'}
              title={isId ? 'Keluar' : 'Sign out'}
              className="min-h-8 min-w-8 inline-flex items-center justify-center px-2 py-1.5 rounded-[8px] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#211e1a] hover:bg-[#faf7f2] dark:hover:bg-[#2a2621] text-xs font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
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
