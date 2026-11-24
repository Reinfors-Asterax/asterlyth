import React from 'react';
import { ArrowLeft, Moon, Shield, Sun } from 'lucide-react';
import { useColorScheme } from '../lib/theme';
import { useLanguage } from '../lib/i18n';
import { SiteFooter } from '../components/SiteFooter';

export default function LegalPage({ doc = 'privacy' }) {
  const { theme, toggleTheme } = useColorScheme();
  const { lang, setLang, t } = useLanguage();
  const content = doc === 'terms' ? t.legal.terms : t.legal.privacy;

  return (
    <div className="min-h-screen bg-white dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/90 dark:bg-[#09090b]/90 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <a
            href="/"
            className="inline-flex items-center gap-2 text-zinc-900 dark:text-zinc-100 font-semibold tracking-tight rounded-md"
          >
            <span className="w-6 h-6 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center shrink-0">
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <span className="text-sm">ASTGAT</span>
          </a>

          <div className="flex items-center gap-2">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              {t.nav.backHome}
            </a>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-12 sm:py-16">
        <article className="space-y-8">
          <header className="space-y-2 pb-6 border-b border-zinc-200/80 dark:border-zinc-800">
            <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">{t.legal.lastUpdated}</p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {content.title}
            </h1>
            <p className="landing-prose text-sm text-zinc-600 dark:text-zinc-400 pt-1">
              {content.intro}
            </p>
          </header>

          <div className="space-y-7">
            {content.sections.map((section, idx) => (
              <section
                key={section.heading}
                id={doc === 'privacy' && idx === 3 ? 'data-protection' : undefined}
                className="space-y-2 scroll-mt-20"
              >
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {section.heading}
                </h2>
                <p className="landing-prose text-sm text-zinc-600 dark:text-zinc-400">
                  {section.body}
                </p>
              </section>
            ))}
          </div>
        </article>
      </main>

      <SiteFooter lang={lang} setLang={setLang} t={t} />
    </div>
  );
}
