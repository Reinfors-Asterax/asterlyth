import React, { useId, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Cpu,
  Fingerprint,
  Globe,
  GlobeLock,
  Menu,
  Moon,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sun,
  Terminal
} from 'lucide-react';
import { useColorScheme } from '../lib/theme';
import { LANGUAGES, useLanguage } from '../lib/i18n';
import { SiteFooter } from '../components/SiteFooter';

const FEATURE_ICONS = [ShieldCheck, Cpu, Fingerprint, GlobeLock];

const CODE_SNIPPETS = {
  html: `<script src="https://astgat.vercel.app/sdk/astgat.js" defer></script>

<form action="/signup" method="POST">
  <input type="email" name="email" required />
  <div class="astgat-widget"
    data-sitekey="astgat_pk_your_site_key"
    data-mode="managed"
    data-theme="auto">
  </div>
  <button type="submit">Sign Up</button>
</form>`,
  node: `const { AstgatClient } = require('./sdk/node');
const astgat = new AstgatClient({
  apiKey: process.env.ASTGAT_API_KEY,
  baseUrl: 'https://astgat.vercel.app'
});

const check = await astgat.siteVerify({
  token: req.body['astgat-token'],
  userId: user.id
});

if (check.status === 'blocked') {
  return res.status(403).json({ error: 'Blocked' });
}`,
  curl: `curl -X POST https://astgat.vercel.app/api/v1/siteverify \\
  -H "Authorization: Bearer astgat_live_your_api_key" \\
  -H "Content-Type: application/json" \\
  -d '{"token":"vtk_...","userId":"user_123"}'`
};

const preloadDashboard = () => {
  void import('../App.jsx');
};

async function runDemoPow() {
  const started = performance.now();
  const encoder = new TextEncoder();
  const seed = Math.random().toString(36).slice(2, 10);
  let counter = 0;
  // Light 2-hex-zero local SHA-256 demo (~10-40ms)
  while (counter < 4000) {
    const buf = await crypto.subtle.digest('SHA-256', encoder.encode(`${seed}:${counter}`));
    const u8 = new Uint8Array(buf);
    if (u8[0] === 0) break;
    counter += 1;
  }
  const elapsedMs = Math.max(12, Math.round(performance.now() - started));
  return { iterations: counter + 1, elapsedMs };
}

export default function LandingPage() {
  const { theme, toggleTheme } = useColorScheme();
  const { lang, setLang, t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [sdkTab, setSdkTab] = useState('html');
  const [demoState, setDemoState] = useState('idle'); // idle | checking | passed
  const [demoMeta, setDemoMeta] = useState(null);
  const menuId = useId();
  const tabBaseId = useId();
  const tabRefs = useRef([]);

  const activeSnippet = CODE_SNIPPETS[sdkTab] || CODE_SNIPPETS.html;

  function handleCopy() {
    navigator.clipboard?.writeText(activeSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleDemoVerify(event) {
    if (!event.isTrusted || demoState === 'checking') return;
    setDemoState('checking');
    const result = await runDemoPow();
    setDemoMeta(result);
    setDemoState('passed');
  }

  function handleTabKeyDown(event, index) {
    const tabs = t.sdkTabs.tabs;
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setSdkTab(tabs[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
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
                  href="#quickstart"
                  onClick={() => document.getElementById(menuId)?.hidePopover?.()}
                  className="block px-3 py-1.5 rounded-md text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                >
                  {t.nav.sdk}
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
                  href="#faq"
                  onClick={() => document.getElementById(menuId)?.hidePopover?.()}
                  className="block px-3 py-1.5 rounded-md text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                >
                  {t.nav.faq}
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
        {/* Hero + Live Standalone Widget Preview */}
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

            {/* Interactive Standalone Widget Demo */}
            <div className="lg:col-span-5">
              <div className="rounded-lg border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 p-5 space-y-4">
                <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span className="font-medium">{t.hero.demoLabel}</span>
                  {demoState === 'passed' && (
                    <button
                      type="button"
                      onClick={() => { setDemoState('idle'); setDemoMeta(null); }}
                      className="inline-flex items-center gap-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      {t.hero.demoReset}
                    </button>
                  )}
                </div>

                {/* Standalone ASTGAT Widget Box */}
                <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113]">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      disabled={demoState === 'checking' || demoState === 'passed'}
                      onClick={handleDemoVerify}
                      aria-label={t.hero.demoIdle}
                      className={`w-7 h-7 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        demoState === 'passed'
                          ? 'bg-emerald-500 border-emerald-500 text-white cursor-default'
                          : demoState === 'checking'
                            ? 'border-zinc-300 dark:border-zinc-700 cursor-wait'
                            : 'border-zinc-300 dark:border-zinc-600 hover:border-zinc-900 dark:hover:border-zinc-300'
                      }`}
                    >
                      {demoState === 'checking' && (
                        <span className="w-4 h-4 rounded-full border-2 border-zinc-500 border-r-transparent animate-spin" aria-hidden="true" />
                      )}
                      {demoState === 'passed' && <Check className="w-4 h-4" aria-hidden="true" />}
                    </button>
                    <span role="status" aria-live="polite" className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {demoState === 'idle' && t.hero.demoIdle}
                      {demoState === 'checking' && t.hero.demoChecking}
                      {demoState === 'passed' && t.hero.demoPassed}
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider text-zinc-700 dark:text-zinc-300">
                      <Shield className="w-3 h-3 text-emerald-500" aria-hidden="true" />
                      ASTGAT
                    </div>
                    <div className="text-[9px] text-zinc-400">
                      <a href="/privacy" className="hover:underline">{t.footer.links.privacyPolicy}</a>
                    </div>
                  </div>
                </div>

                {/* Live output strip */}
                <div className="rounded-md bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 font-mono text-[11px] text-zinc-300">
                  {demoState === 'passed' && demoMeta ? (
                    <div className="space-y-0.5 tabular-nums">
                      <div>
                        <span className="text-emerald-400">status:</span> &quot;passed&quot;,{' '}
                        <span className="text-emerald-400">riskScore:</span> 0
                      </div>
                      <div className="text-zinc-500">
                        pow: {demoMeta.iterations} hashes in {demoMeta.elapsedMs}ms
                      </div>
                    </div>
                  ) : (
                    <span className="text-zinc-500">{t.hero.demoHint}</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="landing-section-auto scroll-mt-16 border-t border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-950/60">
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

        {/* Accessible Tabbed SDK Quick Start */}
        <section id="quickstart" className="landing-section-auto scroll-mt-16 border-t border-zinc-200/80 dark:border-zinc-800/80">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 space-y-6">
            <div className="space-y-1.5">
              <h2 className="landing-section-title font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                {t.sdkTabs.heading}
              </h2>
              <p className="landing-prose text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                {t.sdkTabs.subheading}
              </p>
            </div>

            <div className="rounded-lg border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-3 border-b border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900">
                <div
                  role="tablist"
                  aria-label={t.sdkTabs.tablistLabel}
                  className="flex items-center gap-1 overflow-x-auto"
                >
                  {t.sdkTabs.tabs.map((item, idx) => {
                    const selected = sdkTab === item.id;
                    return (
                      <button
                        key={item.id}
                        ref={el => { tabRefs.current[idx] = el; }}
                        id={`${tabBaseId}-${item.id}`}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        tabIndex={selected ? 0 : -1}
                        onClick={() => setSdkTab(item.id)}
                        onKeyDown={e => handleTabKeyDown(e, idx)}
                        className={`landing-tab px-3 py-2.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          selected
                            ? 'text-zinc-900 dark:text-zinc-100'
                            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-500" aria-hidden="true" /> : <Copy className="w-3 h-3" aria-hidden="true" />}
                  <span>{copied ? t.hero.copied : t.hero.copy}</span>
                </button>
              </div>

              <div
                role="tabpanel"
                aria-labelledby={`${tabBaseId}-${sdkTab}`}
                tabIndex={0}
              >
                <pre className="p-4 sm:p-5 bg-zinc-950 text-zinc-100 text-xs overflow-x-auto leading-relaxed font-mono">
                  <code>{activeSnippet}</code>
                </pre>
              </div>

              <div className="px-4 py-2.5 border-t border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between gap-3 text-[11px] text-zinc-500 dark:text-zinc-400">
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
        </section>

        {/* How it works */}
        <section id="how-it-works" className="landing-section-auto scroll-mt-16 border-t border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-950/60">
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
          </div>
        </section>

        {/* Native Animated FAQ Accordion + Bottom CTA */}
        <section id="faq" className="landing-section-auto scroll-mt-16 border-t border-zinc-200/80 dark:border-zinc-800/80">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 space-y-10">
            <div className="space-y-6">
              <h2 className="landing-section-title font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                {t.faq.heading}
              </h2>

              <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800 border-y border-zinc-200/80 dark:border-zinc-800">
                {t.faq.items.map(item => (
                  <details key={item.q} className="astgat-disclosure py-4">
                    <summary className="flex items-center justify-between gap-4 text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 rounded-md">
                      <span>{item.q}</span>
                      <ChevronDown className="disclosure-chevron w-4 h-4 text-zinc-400 shrink-0" aria-hidden="true" />
                    </summary>
                    <p className="landing-prose text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-2.5 pr-6">
                      {item.a}
                    </p>
                  </details>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{t.steps.ctaTitle}</h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {t.steps.ctaSubtitle}
                </p>
              </div>
              <a
                href="/dashboard"
                onMouseEnter={preloadDashboard}
                onFocus={preloadDashboard}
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
