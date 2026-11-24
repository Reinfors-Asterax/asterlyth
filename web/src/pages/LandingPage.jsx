import React, { useId, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Cpu,
  Fingerprint,
  Globe,
  GlobeLock,
  Menu,
  Moon,
  Shield,
  ShieldCheck,
  Sun,
  Terminal
} from 'lucide-react';
import { useColorScheme } from '../lib/theme';
import { LANGUAGES, useLanguage } from '../lib/i18n';
import { SiteFooter } from '../components/SiteFooter';

const FEATURE_ICONS = [ShieldCheck, Cpu, Fingerprint, GlobeLock];

const SNIPPET = `const check = await astgat.siteVerify({
  token: req.body['astgat-token'],
  userId: user.id
});

if (check.status === 'blocked') {
  return res.status(403).json({ error: 'Blocked' });
}`;

const preloadDashboard = () => {
  void import('../App.jsx');
};

export default function LandingPage() {
  const { theme, toggleTheme } = useColorScheme();
  const { lang, setLang, t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const menuId = useId();

  function handleCopy() {
    navigator.clipboard?.writeText(SNIPPET);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="min-h-screen bg-white dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 flex flex-col">
      {/* Top Navigation */}
      <header className="landing-header sticky top-0 z-30 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/90 dark:bg-[#09090b]/90 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <a
            href="/"
            aria-current="page"
            className="inline-flex items-center gap-2 text-zinc-900 dark:text-zinc-100 font-semibold tracking-tight rounded-md"
          >
            <span className="w-6 h-6 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center shrink-0">
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <span className="text-sm">ASTGAT</span>
          </a>

          <nav aria-label="Primary" className="flex items-center gap-1">
            <button
              type="button"
              {...({ popovertarget: menuId, popovertargetaction: 'toggle' })}
              aria-controls={menuId}
              className="landing-menu-trigger md:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer"
            >
              <Menu className="w-3.5 h-3.5" aria-hidden="true" />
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
                  className="block px-3 py-1.5 rounded-md text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                >
                  {t.nav.features}
                </a>
              </li>
              <li>
                <a
                  href="#how-it-works"
                  onClick={() => document.getElementById(menuId)?.hidePopover?.()}
                  className="block px-3 py-1.5 rounded-md text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                >
                  {t.nav.howItWorks}
                </a>
              </li>
              <li>
                <a
                  href="#quickstart"
                  onClick={() => document.getElementById(menuId)?.hidePopover?.()}
                  className="block px-3 py-1.5 rounded-md text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                >
                  {t.nav.sdk}
                </a>
              </li>
              <li className="md:hidden pt-2 mt-2 border-t border-zinc-200 dark:border-zinc-800">
                <a
                  href="/dashboard"
                  className="flex items-center justify-center gap-1.5 w-full px-3 py-1.5 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold"
                >
                  {t.nav.openDashboard}
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </nav>

          <div className="flex items-center gap-2">
            <label className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 text-xs">
              <Globe className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
              <span className="sr-only">{t.footer.languageLabel}</span>
              <select
                aria-label={t.footer.languageLabel}
                value={lang}
                onChange={e => setLang(e.target.value)}
                className="bg-transparent text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer focus:outline-none"
              >
                {LANGUAGES.map(item => (
                  <option key={item.code} value={item.code} className="bg-white dark:bg-zinc-900">
                    {item.code.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
            <a
              href="/dashboard"
              onMouseEnter={preloadDashboard}
              onFocus={preloadDashboard}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold transition-colors"
            >
              {t.nav.dashboard}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-16 pb-20 sm:pt-24 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-5">
              <h1 className="landing-hero-title font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                {t.hero.title}
              </h1>

              <p className="landing-prose text-sm sm:text-base text-zinc-600 dark:text-zinc-400">
                {t.hero.subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <a
                  href="/dashboard"
                  onMouseEnter={preloadDashboard}
                  onFocus={preloadDashboard}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold transition-colors"
                >
                  {t.hero.primaryCta}
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
                <a
                  href="#quickstart"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-medium transition-colors"
                >
                  <Terminal className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                  {t.hero.secondaryCta}
                </a>
              </div>
            </div>

            {/* Code Preview */}
            <div id="quickstart" className="lg:col-span-5 scroll-mt-24">
              <div className="rounded-lg border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden">
                <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900">
                  <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">verify.js</span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    {copied ? <Check className="w-3 h-3 text-emerald-500" aria-hidden="true" /> : <Copy className="w-3 h-3" aria-hidden="true" />}
                    <span>{copied ? t.hero.copied : t.hero.copy}</span>
                  </button>
                </div>
                <pre className="p-4 bg-zinc-950 text-zinc-100 text-xs overflow-x-auto leading-relaxed font-mono">
                  <code>{SNIPPET}</code>
                </pre>
                <div className="px-3.5 py-2.5 border-t border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between gap-3 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span>{t.hero.outcomes}</span>
                  <div className="flex items-center gap-3 font-mono text-zinc-700 dark:text-zinc-300">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />passed
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />review
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500" />blocked
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-16 border-t border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-950/60">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 space-y-8">
            <div className="space-y-1.5">
              <h2 className="landing-section-title font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                {t.features.heading}
              </h2>
              <p className="landing-prose text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                {t.features.subheading}
              </p>
            </div>

            <div className="landing-card-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {t.features.items.map((item, idx) => {
                const Icon = FEATURE_ICONS[idx] || ShieldCheck;
                return (
                  <article
                    key={item.title}
                    className="landing-card bg-white dark:bg-zinc-900/60 rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-4"
                  >
                    <Icon className="w-4 h-4 text-zinc-700 dark:text-emerald-400" aria-hidden="true" />
                    <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {item.title}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                      {item.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-16 border-t border-zinc-200/80 dark:border-zinc-800/80">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 space-y-8">
            <div className="space-y-1.5">
              <h2 className="landing-section-title font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                {t.steps.heading}
              </h2>
              <p className="landing-prose text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                {t.steps.subheading}
              </p>
            </div>

            <ol className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {t.steps.items.map(item => (
                <li
                  key={item.step}
                  className="bg-white dark:bg-zinc-900/60 rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-2"
                >
                  <span className="inline-block text-[11px] font-mono font-semibold text-zinc-400 dark:text-zinc-500 tabular-nums">
                    {item.step}
                  </span>
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {item.title}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    {item.description}
                  </p>
                </li>
              ))}
            </ol>

            {/* Compact CTA */}
            <div className="rounded-lg border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{t.steps.ctaTitle}</h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {t.steps.ctaSubtitle}
                </p>
              </div>
              <a
                href="/dashboard"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold shrink-0 transition-colors"
              >
                {t.nav.openDashboard}
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter lang={lang} setLang={setLang} t={t} />
    </div>
  );
}
