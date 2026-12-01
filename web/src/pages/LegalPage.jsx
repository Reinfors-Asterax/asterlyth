import React from 'react';
import { ArrowLeft, Moon, Sun } from 'lucide-react';
import { useColorScheme } from '../lib/theme';
import { useLanguage } from '../lib/i18n';
import { SiteFooter } from '../components/SiteFooter';
import { BrandLogo } from '../components/BrandLogo';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

export default function LegalPage({ doc = 'privacy' }) {
  const { theme, toggleTheme } = useColorScheme();
  const { lang, setLang, t } = useLanguage();
  const content = doc === 'terms' ? t.legal.terms : t.legal.privacy;

  return (
    <div className="min-h-screen bg-[#faf7f2] dark:bg-[#141210] text-[#1c1814] dark:text-[#f3ede2] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2]/92 dark:bg-[#141210]/92 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <a
            href="/"
            className="inline-flex items-center gap-2.5 text-[#1c1814] dark:text-[#f3ede2] font-medium tracking-tight rounded-[6px]"
          >
            <BrandLogo size="sm" />
            <span className="text-base font-medium">Asterlyth</span>
          </a>

          <div className="flex items-center gap-2">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-[8px] text-xs font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#211e1a] transition-colors"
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
              className="min-h-9 min-w-9 inline-flex items-center justify-center rounded-[8px] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#211e1a] text-[#574f45] dark:text-[#e7dfd3] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#e0a458]" strokeWidth={1.5} /> : <Moon className="w-4 h-4" strokeWidth={1.5} />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left Sticky Navigation: Document Switcher + Table of Contents */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
            <div>
              <div className="text-xs font-mono text-[#635b50] dark:text-[#948b7e] mb-2">
                {t.legal.documentsLabel}
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                <a
                  href="/privacy"
                  aria-current={doc === 'privacy' ? 'page' : undefined}
                  className={`min-h-9 px-3 py-2 rounded-[8px] text-sm font-medium transition-colors ${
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
                  className={`min-h-9 px-3 py-2 rounded-[8px] text-sm font-medium transition-colors ${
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
              <ol className="space-y-1.5">
                {content.sections.map((section, idx) => {
                  const anchor = section.id || `section-${idx + 1}`;
                  return (
                    <li key={anchor}>
                      <a
                        href={`#${anchor}`}
                        className="block py-1 text-xs text-[#574f45] dark:text-[#b8afa2] hover:text-[#156946] dark:hover:text-[#4cc38a] transition-colors leading-snug"
                      >
                        {section.heading}
                      </a>
                    </li>
                  );
                })}
              </ol>
            </nav>

            <div className="p-4 rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 bg-[#fffdf9] dark:bg-[#1c1916] space-y-2 text-xs">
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
          <article className="lg:col-span-8 space-y-8">
            <header className="space-y-3 pb-7 border-b border-[#1c1814]/12 dark:border-[#f3ede2]/12">
              <p className="text-xs font-mono text-[#635b50] dark:text-[#948b7e]">{t.legal.lastUpdated}</p>
              <h1 className="landing-section-title font-serif font-normal text-[#1c1814] dark:text-[#f3ede2]">
                {content.title}
              </h1>
              <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2] max-w-[65ch] pt-1">
                {content.intro}
              </p>
            </header>

            <div className="divide-y divide-[#1c1814]/10 dark:divide-[#f3ede2]/10">
              {content.sections.map((section, idx) => {
                const anchor = section.id || `section-${idx + 1}`;
                return (
                  <section
                    key={anchor}
                    id={anchor}
                    className="py-7 first:pt-0 last:pb-0 space-y-2.5 scroll-mt-24"
                  >
                    <h2 className="font-serif font-normal text-xl sm:text-2xl leading-[1.2] text-[#1c1814] dark:text-[#f3ede2]">
                      {section.heading}
                    </h2>
                    <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2] max-w-[65ch]">
                      {section.body}
                    </p>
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
