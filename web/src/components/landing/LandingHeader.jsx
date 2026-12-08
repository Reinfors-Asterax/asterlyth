import React, { useId } from 'react';
import { ArrowRight, Menu, Moon, Sun } from 'lucide-react';
import { LanguageSwitcher } from '../LanguageSwitcher';
import { BrandLogo } from '../BrandLogo';

export function LandingHeader({ lang, setLang, theme, toggleTheme, t, preloadDashboard }) {
  const menuId = useId();

  return (
    <header className="landing-header sticky top-0 z-30 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf8f5]/90 dark:bg-[#0e0d0c]/90 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
        <a
          href="/"
          aria-current="page"
          className="inline-flex items-center gap-2.5 text-[#1c1814] dark:text-[#f3ede2] font-semibold tracking-[-0.02em] rounded-lg"
        >
          <BrandLogo size="sm" />
          <span className="text-base">Asterlyth</span>
        </a>

        <nav aria-label="Primary" className="flex items-center gap-1">
          <button
            type="button"
            {...({ popovertarget: menuId, popovertargetaction: 'toggle' })}
            aria-controls={menuId}
            className="landing-menu-trigger md:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#ffffff] dark:bg-[#141312] text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] cursor-pointer"
          >
            <Menu className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>{t.nav.menu}</span>
          </button>

          <ul
            id={menuId}
            {...({ popover: 'auto' })}
            className="landing-nav-menu"
          >
            <li>
              <a
                href="#features"
                onClick={() => document.getElementById(menuId)?.hidePopover?.()}
                className="block px-3 py-1.5 rounded-lg text-sm font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors"
              >
                {t.nav.features}
              </a>
            </li>
            <li>
              <a
                href="#quickstart"
                onClick={() => document.getElementById(menuId)?.hidePopover?.()}
                className="block px-3 py-1.5 rounded-lg text-sm font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors"
              >
                {t.nav.sdk}
              </a>
            </li>
            <li>
              <a
                href="#how-it-works"
                onClick={() => document.getElementById(menuId)?.hidePopover?.()}
                className="block px-3 py-1.5 rounded-lg text-sm font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors"
              >
                {t.nav.howItWorks}
              </a>
            </li>
            <li>
              <a
                href="#faq"
                onClick={() => document.getElementById(menuId)?.hidePopover?.()}
                className="block px-3 py-1.5 rounded-lg text-sm font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors"
              >
                {t.nav.faq}
              </a>
            </li>
            <li>
              <a
                href="/docs"
                onClick={() => document.getElementById(menuId)?.hidePopover?.()}
                className="block px-3 py-1.5 rounded-lg text-sm font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors"
              >
                {t.nav.docs || 'Docs'}
              </a>
            </li>
            <li>
              <a
                href="/security"
                onClick={() => document.getElementById(menuId)?.hidePopover?.()}
                className="block px-3 py-1.5 rounded-lg text-sm font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors"
              >
                {t.nav.security || 'Security'}
              </a>
            </li>
            <li className="md:hidden pt-2 mt-2 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10">
              <a
                href="/dashboard"
                className="flex items-center justify-center gap-1.5 w-full min-h-10 px-3 py-2 rounded-full bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf8f5] dark:text-[#0e0d0c] text-sm font-medium"
              >
                {t.nav.openDashboard}
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              </a>
            </li>
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSwitcher
            lang={lang}
            setLang={setLang}
            label={t.footer.languageLabel}
            compact
            placement="down"
            align="right"
            className="hidden sm:inline-block"
          />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 rounded-full border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#ffffff] dark:bg-[#141312] text-[#574f45] dark:text-[#e7dfd3] hover:bg-[#f3efe9] dark:hover:bg-[#1c1b19] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#e0a458]" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
          <a
            href="/dashboard"
            onMouseEnter={preloadDashboard}
            onFocus={preloadDashboard}
            className="hidden sm:inline-flex items-center gap-1.5 min-h-9 px-4 py-1.5 rounded-full bg-[#1c1814] dark:bg-[#f3ede2] hover:bg-[#312a22] dark:hover:bg-white text-[#faf8f5] dark:text-[#0e0d0c] text-sm font-medium transition-colors"
          >
            {t.nav.dashboard}
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </a>
        </div>
      </div>
    </header>
  );
}
