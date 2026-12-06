import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronDown, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useColorScheme } from '../lib/theme';
import { useLanguage } from '../lib/i18n';
import { SiteFooter } from '../components/SiteFooter';
import { BrandLogo } from '../components/BrandLogo';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

export default function LegalPage({ doc = 'privacy' }) {
  const { theme, toggleTheme } = useColorScheme();
  const { lang, setLang, t } = useLanguage();
  const content = doc === 'terms' ? t.legal.terms : t.legal.privacy;
  const firstId = content.sections[0]?.id || 'section-1';
  const [activeId, setActiveId] = useState(firstId);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  useEffect(() => {
    setActiveId(content.sections[0]?.id || 'section-1');
    setMobileTocOpen(false);
  }, [doc, lang, content.sections]);

  useEffect(() => {
    const ids = content.sections.map((s, idx) => s.id || `section-${idx + 1}`);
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
  }, [doc, lang, content.sections]);

  return (
    <div className="min-h-screen bg-[#faf7f2] dark:bg-[#141210] text-[#1c1814] dark:text-[#f3ede2] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2]/92 dark:bg-[#141210]/92 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <a
            href="/"
            className="inline-flex items-center gap-2.5 text-[#1c1814] dark:text-[#f3ede2] font-medium tracking-tight rounded-md"
          >
            <BrandLogo size="sm" />
            <span className="text-base font-medium">Asterlyth</span>
          </a>

          <div className="flex items-center gap-2">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg text-xs font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#211e1a] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>{t.nav.backHome}</span>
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
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#e0a458]" strokeWidth={1.5} /> : <Moon className="w-4 h-4" strokeWidth={1.5} />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-12 items-start">
          {/* Left Sticky Navigation: Document Switcher + Table of Contents */}
          <aside className="lg:sticky lg:top-24 space-y-6">
            <div>
              <div className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] mb-2">
                {t.legal.documentsLabel}
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                <a
                  href="/privacy"
                  aria-current={doc === 'privacy' ? 'page' : undefined}
                  className={`min-h-9 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    doc === 'privacy'
                      ? 'bg-[#fffdf9] dark:bg-[#211e1a] text-[#1c1814] dark:text-[#f3ede2] border border-[#1c1814]/12 dark:border-[#f3ede2]/12 shadow-[0_1px_2px_rgba(28,24,20,0.04)]'
                      : 'text-[#574f45] dark:text-[#b8afa2] border border-transparent hover:bg-[#f3ede3]/70 dark:hover:bg-[#1a1714] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
                  }`}
                >
                  {t.legal.privacy.title}
                </a>
                <a
                  href="/terms"
                  aria-current={doc === 'terms' ? 'page' : undefined}
                  className={`min-h-9 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    doc === 'terms'
                      ? 'bg-[#fffdf9] dark:bg-[#211e1a] text-[#1c1814] dark:text-[#f3ede2] border border-[#1c1814]/12 dark:border-[#f3ede2]/12 shadow-[0_1px_2px_rgba(28,24,20,0.04)]'
                      : 'text-[#574f45] dark:text-[#b8afa2] border border-transparent hover:bg-[#f3ede3]/70 dark:hover:bg-[#1a1714] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
                  }`}
                >
                  {t.legal.terms.title}
                </a>
              </div>
            </div>

            <nav aria-label={t.legal.tocLabel} className="hidden lg:block pt-5 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10">
              <div className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] mb-2.5">
                {t.legal.tocLabel}
              </div>
              <ol className="space-y-1">
                {content.sections.map((section, idx) => {
                  const anchor = section.id || `section-${idx + 1}`;
                  const isActive = activeId === anchor;
                  return (
                    <li key={anchor}>
                      <a
                        href={`#${anchor}`}
                        onClick={() => setActiveId(anchor)}
                        aria-current={isActive ? 'location' : undefined}
                        className={`relative block py-1 pl-3 text-xs transition-colors duration-200 leading-snug ${
                          isActive
                            ? 'text-[#156946] dark:text-[#4cc38a] font-medium'
                            : 'text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`absolute left-0 top-1 bottom-1 w-[2px] rounded-full bg-[#156946] dark:bg-[#4cc38a] transition-all duration-200 origin-center ${
                            isActive ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-50'
                          }`}
                        />
                        {section.heading}
                      </a>
                    </li>
                  );
                })}
              </ol>
            </nav>

            <div className="p-4 rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/10 bg-[#fffdf9] dark:bg-[#1c1916] space-y-2 text-xs">
              <div className="font-mono text-[#635b50] dark:text-[#948b7e]">{t.legal.contactHeading}</div>
              <div className="font-medium text-[#1c1814] dark:text-[#f3ede2]">{t.legal.contactOperator}</div>
              <p className="text-[#574f45] dark:text-[#b8afa2] leading-relaxed">{t.legal.contactNote}</p>
              <div className="pt-1 space-y-1 font-mono">
                <a
                  href="mailto:support@asterax.xyz"
                  className="block text-[#156946] dark:text-[#4cc38a] hover:underline"
                >
                  support@asterax.xyz
                </a>
                <a
                  href="https://asterax.xyz"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] hover:underline"
                >
                  asterax.xyz
                </a>
                <a
                  href={doc === 'terms' ? 'https://asterax.xyz/terms' : 'https://asterax.xyz/privacy-policy'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block font-sans text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] hover:underline pt-1"
                >
                  {t.legal.parentLegalLink} ↗
                </a>
              </div>
            </div>
          </aside>

          {/* Right Reading Column */}
          <article key={`${doc}-${lang}`} className="min-w-0 space-y-8">
            <header className="ast-legal-enter space-y-3 pb-7 border-b border-[#1c1814]/12 dark:border-[#f3ede2]/12">
              <p className="text-xs font-mono text-[#635b50] dark:text-[#948b7e]">{t.legal.lastUpdated}</p>
              <h1 className="landing-section-title font-serif font-normal text-[#1c1814] dark:text-[#f3ede2]">
                {content.title}
              </h1>
              <p className="text-sm sm:text-base leading-7 text-[#574f45] dark:text-[#b8afa2] max-w-[65ch] pt-1">
                {content.intro}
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
                <span className="font-mono text-[#635b50] dark:text-[#948b7e]">{t.legal.tocLabel}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#635b50] dark:text-[#948b7e] transition-transform duration-[180ms] ease-out ${mobileTocOpen ? 'rotate-180' : ''}`}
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
                    {content.sections.map((section, idx) => {
                      const anchor = section.id || `section-${idx + 1}`;
                      return (
                        <li key={anchor}>
                          <a
                            href={`#${anchor}`}
                            tabIndex={mobileTocOpen ? 0 : -1}
                            onClick={() => {
                              setActiveId(anchor);
                              setMobileTocOpen(false);
                            }}
                            className="block py-1 text-xs text-[#574f45] dark:text-[#b8afa2] hover:text-[#156946] dark:hover:text-[#4cc38a] transition-colors duration-200"
                          >
                            {section.heading}
                          </a>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>
            </div>

            {/* At a Glance Summary Card */}
            {Array.isArray(content.summaryItems) && content.summaryItems.length > 0 && (
              <section
                aria-label={content.summaryTitle}
                className="ast-legal-enter-delay-1 max-w-[65ch] rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#1c1916] p-5 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-mono text-[#156946] dark:text-[#4cc38a]">
                  <ShieldCheck className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>{content.summaryTitle}</span>
                </div>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {content.summaryItems.map((item, idx) => (
                    <div key={idx} className="space-y-0.5">
                      <dt className="text-xs font-semibold text-[#1c1814] dark:text-[#f3ede2]">{item.label}</dt>
                      <dd className="text-xs leading-5 text-[#574f45] dark:text-[#b8afa2]">{item.detail}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            <div className="ast-legal-enter-delay-2 max-w-[65ch]">
              {content.sections.map((section, idx) => {
                const anchor = section.id || `section-${idx + 1}`;
                return (
                  <section
                    key={anchor}
                    id={anchor}
                    className={`py-8 ${idx === 0 ? 'pt-0' : 'border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10'} last:pb-0 space-y-3 scroll-mt-28`}
                  >
                    <h2 className="font-serif font-normal text-xl sm:text-2xl leading-[1.2] text-[#1c1814] dark:text-[#f3ede2]">
                      {section.heading}
                    </h2>
                    <p className="text-sm sm:text-base leading-7 text-[#574f45] dark:text-[#b8afa2]">
                      {section.body}
                    </p>
                    {Array.isArray(section.bullets) && section.bullets.length > 0 && (
                      <ul className="space-y-2.5 pt-1 pl-5 list-disc marker:text-[#156946] dark:marker:text-[#4cc38a]">
                        {section.bullets.map((bullet, bIdx) => (
                          <li key={bIdx} className="text-sm sm:text-base leading-7 text-[#574f45] dark:text-[#b8afa2]">
                            {typeof bullet === 'string' ? (
                              bullet
                            ) : (
                              <>
                                <strong className="font-medium text-[#1c1814] dark:text-[#f3ede2]">
                                  {bullet.label || bullet.lead}:
                                </strong>{' '}
                                {bullet.text}
                              </>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
          </article>
        </div>
      </main>

      <SiteFooter lang={lang} setLang={setLang} t={t} />
    </div>
  );
}
