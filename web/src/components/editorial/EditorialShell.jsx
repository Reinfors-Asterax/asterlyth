import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, Moon, Sun } from 'lucide-react';
import { useColorScheme } from '../../lib/theme';
import { useLanguage } from '../../lib/i18n';
import { BrandLogo } from '../BrandLogo';
import { LanguageSwitcher } from '../LanguageSwitcher';
import { SiteFooter } from '../SiteFooter';

const RESOURCE_LINKS = [
  { href: '/docs', id: 'docs', label: 'Developer Docs' },
  { href: '/security', id: 'security', label: 'Security Architecture' },
  { href: '/privacy', id: 'privacy', label: 'Privacy Policy' },
  { href: '/terms', id: 'terms', label: 'Terms of Service' }
];

export function EditorialShell({
  activePage,
  eyebrow,
  title,
  intro,
  sections,
  sidebarNote = null,
  children
}) {
  const { theme, toggleTheme } = useColorScheme();
  const { lang, setLang, t } = useLanguage();
  const firstId = sections[0]?.id || 'section-1';
  const [activeId, setActiveId] = useState(firstId);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  useEffect(() => {
    setActiveId(sections[0]?.id || 'section-1');
    setMobileTocOpen(false);
  }, [activePage, sections]);

  useEffect(() => {
    const ids = sections.map(s => s.id).filter(Boolean);
    if (!ids.length || typeof window === 'undefined') return undefined;

    let rafId = 0;

    const updateActiveSection = () => {
      rafId = 0;
      const docEl = document.documentElement;
      if (window.innerHeight + window.scrollY >= docEl.scrollHeight - 24) {
        setActiveId(ids[ids.length - 1]);
        return;
      }

      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= 140) {
          current = id;
        }
      }
      setActiveId(current);
    };

    const onScrollOrResize = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateActiveSection);
    };

    updateActiveSection();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [activePage, sections]);

  return (
    <div className="min-h-screen bg-[#faf7f2] dark:bg-[#141210] text-[#1c1814] dark:text-[#f3ede2] font-sans flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2]/92 dark:bg-[#141210]/92 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <a
              href="/"
              className="inline-flex items-center gap-2.5 text-[#1c1814] dark:text-[#f3ede2] font-medium tracking-tight rounded-md shrink-0"
            >
              <BrandLogo size="sm" />
              <span className="text-base font-medium">Asterlyth</span>
            </a>

            <nav aria-label="Developer navigation" className="hidden md:flex items-center gap-1">
              <a
                href="/docs"
                aria-current={activePage === 'docs' ? 'page' : undefined}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  activePage === 'docs'
                    ? 'text-[#156946] dark:text-[#4cc38a] bg-[#156946]/8 dark:bg-[#4cc38a]/10'
                    : 'text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
                }`}
              >
                Docs
              </a>
              <a
                href="/security"
                aria-current={activePage === 'security' ? 'page' : undefined}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  activePage === 'security'
                    ? 'text-[#156946] dark:text-[#4cc38a] bg-[#156946]/8 dark:bg-[#4cc38a]/10'
                    : 'text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
                }`}
              >
                Security
              </a>
              <a
                href="/privacy"
                className="px-3 py-1.5 rounded-lg text-sm font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors"
              >
                Privacy
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg text-xs font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#211e1a] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden sm:inline">{t.nav.backHome}</span>
            </a>
            <LanguageSwitcher
              lang={lang}
              setLang={setLang}
              label={t.footer.languageLabel}
              compact
              placement="down"
              align="right"
            />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="min-h-9 min-w-9 inline-flex items-center justify-center rounded-lg border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#211e1a] text-[#574f45] dark:text-[#e7dfd3] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#e0a458]" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>
            <a
              href="/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] hover:bg-[#312a22] dark:hover:bg-white text-[#faf7f2] dark:text-[#141210] text-xs font-medium transition-colors"
            >
              <span>{t.nav.dashboard}</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-[224px_1fr] gap-12 items-start">
          {/* Sticky Left Sidebar */}
          <aside className="lg:sticky lg:top-24 space-y-6">
            <div>
              <div className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] mb-2">
                Developer Resources
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                {RESOURCE_LINKS.map(item => {
                  const isCurrent = item.id === activePage;
                  return (
                    <a
                      key={item.id}
                      href={item.href}
                      aria-current={isCurrent ? 'page' : undefined}
                      className={`min-h-9 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        isCurrent
                          ? 'bg-[#fffdf9] dark:bg-[#211e1a] text-[#1c1814] dark:text-[#f3ede2] border border-[#1c1814]/12 dark:border-[#f3ede2]/12 shadow-[0_1px_2px_rgba(28,24,20,0.04)]'
                          : 'text-[#574f45] dark:text-[#b8afa2] border border-transparent hover:bg-[#f3ede3]/70 dark:hover:bg-[#1a1714] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
                      }`}
                    >
                      {item.label}
                    </a>
                  );
                })}
              </div>
            </div>

            <nav
              aria-label="On this page"
              className="ast-toc-nav hidden lg:block pt-5 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10"
            >
              <div className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] mb-2.5">
                On this page
              </div>
              <ol className="space-y-1">
                {sections.map(section => {
                  const isActive = activeId === section.id;
                  return (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        onClick={() => setActiveId(section.id)}
                        aria-current={isActive ? 'location' : undefined}
                        className={`ast-toc-link relative block py-1 pl-3 text-xs transition-colors duration-200 leading-snug ${
                          isActive
                            ? 'text-[#156946] dark:text-[#4cc38a] font-medium'
                            : 'text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`ast-toc-indicator absolute left-0 top-1 bottom-1 w-[2px] rounded-full bg-[#156946] dark:bg-[#4cc38a] transition-all duration-200 origin-center ${
                            isActive ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-50'
                          }`}
                        />
                        {section.label}
                      </a>
                    </li>
                  );
                })}
              </ol>
            </nav>

            {sidebarNote}

            <div className="p-4 rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/10 bg-[#fffdf9] dark:bg-[#1c1916] space-y-2 text-xs">
              <div className="font-mono text-[#635b50] dark:text-[#948b7e]">Developer Support</div>
              <div className="font-medium text-[#1c1814] dark:text-[#f3ede2]">Operated by Asterax Studio</div>
              <p className="text-[#574f45] dark:text-[#b8afa2] leading-relaxed">
                Questions about integration, false-positive tuning, or security disclosures:
              </p>
              <div className="pt-1 space-y-1 font-mono">
                <a
                  href="mailto:support@asterax.xyz"
                  className="block text-[#156946] dark:text-[#4cc38a] hover:underline"
                >
                  support@asterax.xyz
                </a>
                <a
                  href="/signup"
                  className="block font-sans text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] hover:underline pt-1"
                >
                  Create developer account →
                </a>
              </div>
            </div>
          </aside>

          {/* Main Content Column */}
          <article className="min-w-0 space-y-8">
            <header className="ast-legal-enter space-y-3 pb-7 border-b border-[#1c1814]/12 dark:border-[#f3ede2]/12">
              <p className="text-xs font-mono text-[#156946] dark:text-[#4cc38a]">{eyebrow}</p>
              <h1 className="landing-section-title font-serif font-normal text-[#1c1814] dark:text-[#f3ede2]">
                {title}
              </h1>
              <p className="text-sm sm:text-base leading-7 text-[#574f45] dark:text-[#b8afa2] max-w-[65ch] pt-1">
                {intro}
              </p>
            </header>

            {/* Mobile Collapsible TOC */}
            <div className="lg:hidden rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#1c1916]">
              <button
                type="button"
                aria-expanded={mobileTocOpen}
                onClick={() => setMobileTocOpen(v => !v)}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] cursor-pointer"
              >
                <span className="font-mono text-[#635b50] dark:text-[#948b7e]">On this page</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#635b50] dark:text-[#948b7e] transition-transform duration-[180ms] ease-out ${
                    mobileTocOpen ? 'rotate-180' : ''
                  }`}
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </button>
              <div
                aria-hidden={!mobileTocOpen}
                className={`grid transition-[grid-template-rows,opacity] duration-[180ms] ease-out ${
                  mobileTocOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="overflow-hidden">
                  <ol className="px-4 pb-3 pt-1 space-y-1.5 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10">
                    {sections.map(section => (
                      <li key={section.id}>
                        <a
                          href={`#${section.id}`}
                          tabIndex={mobileTocOpen ? 0 : -1}
                          onClick={() => {
                            setActiveId(section.id);
                            setMobileTocOpen(false);
                          }}
                          className="block py-1 text-xs text-[#574f45] dark:text-[#b8afa2] hover:text-[#156946] dark:hover:text-[#4cc38a] transition-colors duration-200"
                        >
                          {section.label}
                        </a>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>

            {children}
          </article>
        </div>
      </main>

      <SiteFooter lang={lang} setLang={setLang} t={t} />
    </div>
  );
}
