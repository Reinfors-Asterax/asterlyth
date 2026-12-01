import React, { useId, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Menu,
  Moon,
  RotateCcw,
  Sun
} from 'lucide-react';
import { useColorScheme } from '../lib/theme';
import { useLanguage } from '../lib/i18n';
import { SiteFooter } from '../components/SiteFooter';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { BrandLogo } from '../components/BrandLogo';

const FEATURE_META = [
  { index: '01', signal: 'WebGL · UA' },
  { index: '02', signal: 'SHA-256' },
  { index: '03', signal: 'HW-Hash' },
  { index: '04', signal: 'ASN · Tor' }
];

const CODE_SNIPPETS = {
  html: `<script src="https://asterlyth.vercel.app/sdk/asterlyth.js" defer></script>

<form action="/signup" method="POST">
  <input type="email" name="email" required />
  <div class="asterlyth-widget"
    data-sitekey="asterlyth_pk_your_site_key"
    data-mode="managed"
    data-theme="auto">
  </div>
  <button type="submit">Sign Up</button>
</form>`,
  node: `const { AsterlythClient } = require('./sdk/node');
const asterlyth = new AsterlythClient({
  apiKey: process.env.ASTERLYTH_API_KEY,
  baseUrl: 'https://asterlyth.vercel.app'
});

const check = await asterlyth.siteVerify({
  token: req.body['asterlyth-token'],
  userId: user.id
});

if (check.status === 'blocked') {
  return res.status(403).json({ error: 'Blocked' });
}`,
  curl: `curl -X POST https://asterlyth.vercel.app/api/v1/siteverify \\
  -H "Authorization: Bearer asterlyth_live_your_api_key" \\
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
            <BrandLogo size="sm" />
            <span className="text-sm tracking-wide">ASTERLYTH</span>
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
        <section className="bg-[#f7f4ee] text-[#1f1b16]">
          <div className="max-w-5xl mx-auto px-6 pt-16 pb-20 sm:pt-28 sm:pb-32">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start lg:items-center">
              <div className="lg:col-span-7 text-left">
                <h1 className="landing-hero-title font-serif font-normal text-[#1f1b16]">
                  {t.hero.title}
                </h1>

                <p className="landing-prose mt-6 text-base sm:text-lg text-[#5e554a] max-w-[46ch]">
                  {t.hero.subtitle}
                </p>

                <div className="flex flex-wrap items-center gap-3 mt-8">
                  <a
                    href="/dashboard"
                    onMouseEnter={preloadDashboard}
                    onFocus={preloadDashboard}
                    className="inline-flex items-center gap-2 min-h-11 px-5 py-2.5 rounded-[8px] bg-[#1f1b16] hover:bg-[#332d26] text-[#f7f4ee] text-sm font-medium transition-colors"
                  >
                    {t.hero.primaryCta}
                    <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  </a>
                  <a
                    href="#quickstart"
                    className="inline-flex items-center gap-2 min-h-11 px-5 py-2.5 rounded-[8px] border border-[#1f1b16]/45 bg-[#fdfbf7] hover:bg-[#efe9df] text-[#1f1b16] text-sm font-medium transition-colors"
                  >
                    {t.hero.secondaryCta}
                  </a>
                </div>
              </div>

              {/* Interactive Standalone Widget Demo (dark instrument on warm off-white) */}
              <div className="lg:col-span-5">
                <div className="rounded-[16px] border border-[#1f1b16]/15 bg-[#161513] text-[#efe9de] p-5 shadow-[0_12px_32px_rgba(31,27,22,0.12)] space-y-4">
                  <div className="flex items-center justify-between gap-3 text-xs font-mono text-[#8a847a]">
                    <span>{t.hero.demoLabel}</span>
                    {demoState === 'passed' && (
                      <button
                        type="button"
                        onClick={() => { setDemoState('idle'); setDemoMeta(null); }}
                        className="inline-flex items-center gap-1.5 text-[#aaa398] hover:text-[#efe9de] transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                        <span>{t.hero.demoReset}</span>
                      </button>
                    )}
                  </div>

                  {/* Standalone ASTGAT Widget Box */}
                  <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-[10px] border border-[#efe9de]/10 bg-[#1c1a18]">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        disabled={demoState === 'checking' || demoState === 'passed'}
                        onClick={handleDemoVerify}
                        aria-label={t.hero.demoIdle}
                        className={`w-7 h-7 rounded-[6px] border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          demoState === 'passed'
                            ? 'bg-[#1f6f4a] border-[#1f6f4a] text-[#fdfbf7] cursor-default'
                            : demoState === 'checking'
                              ? 'border-[#efe9de]/45 cursor-wait'
                              : 'border-[#efe9de]/50 hover:border-[#efe9de]/80'
                        }`}
                      >
                        {demoState === 'checking' && (
                          <span className="w-4 h-4 rounded-full border-2 border-[#aaa398] border-r-transparent animate-spin" aria-hidden="true" />
                        )}
                        {demoState === 'passed' && <Check className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />}
                      </button>
                      <span role="status" aria-live="polite" className="text-sm font-medium text-[#efe9de] truncate">
                        {demoState === 'idle' && t.hero.demoIdle}
                        {demoState === 'checking' && t.hero.demoChecking}
                        {demoState === 'passed' && t.hero.demoPassed}
                      </span>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#aaa398]">
                        <BrandLogo size="xs" className="w-4 h-4 rounded-[4px]" />
                        <span>Asterlyth</span>
                      </div>
                      <div className="text-xs text-[#8a847a]">
                        <a href="/privacy" className="hover:text-[#efe9de] hover:underline transition-colors">
                          {t.footer.links.privacyPolicy}
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Live output strip */}
                  <div className="rounded-[8px] bg-[#12110f] border border-[#efe9de]/8 px-4 py-3 font-mono text-xs text-[#aaa398]">
                    {demoState === 'passed' && demoMeta ? (
                      <div className="space-y-1 tabular-nums">
                        <div>
                          <span className="text-[#8a847a]">status:</span>{' '}
                          <span className="text-[#4cc38a]">&quot;passed&quot;</span>,{' '}
                          <span className="text-[#8a847a]">riskScore:</span>{' '}
                          <span className="text-[#efe9de]">0</span>
                        </div>
                        <div className="text-[#8a847a]">
                          pow: {demoMeta.iterations} hashes · {demoMeta.elapsedMs}ms
                        </div>
                      </div>
                    ) : (
                      <span className="text-[#8a847a]">{t.hero.demoHint}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-16 border-t border-[#1f1b16]/10 bg-[#f3efe7] text-[#1f1b16]">
          <div className="max-w-5xl mx-auto px-6 py-20 sm:py-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
              <div className="lg:col-span-4 lg:sticky lg:top-24 text-left space-y-4">
                <h2 className="landing-section-title font-serif font-normal text-[#1f1b16]">
                  {t.features.heading}
                </h2>
                <p className="landing-prose text-sm sm:text-base text-[#5e554a] max-w-[34ch]">
                  {t.features.subheading}
                </p>
              </div>

              <ol className="lg:col-span-8 divide-y divide-[#1f1b16]/10 border-t border-[#1f1b16]/10 lg:border-t-0">
                {t.features.items.map((item, idx) => {
                  const meta = FEATURE_META[idx] || { index: String(idx + 1).padStart(2, '0'), signal: '' };
                  return (
                    <li
                      key={item.title}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6 py-8 first:pt-6 lg:first:pt-0 last:pb-0 text-left"
                    >
                      <div className="sm:col-span-3 flex sm:flex-col items-baseline gap-3 sm:gap-1 font-mono text-xs tabular-nums text-[#635b50] pt-1">
                        <span>{meta.index}</span>
                        {meta.signal && <span>{meta.signal}</span>}
                      </div>
                      <div className="sm:col-span-9 space-y-2">
                        <h3 className="font-serif font-normal text-xl sm:text-2xl leading-[1.2] tracking-[-0.015em] text-[#1f1b16]">
                          {item.title}
                        </h3>
                        <p className="landing-prose text-sm sm:text-base text-[#5e554a]">
                          {item.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </section>

        {/* Accessible Tabbed SDK Quick Start */}
        <section id="quickstart" className="landing-section-auto scroll-mt-16 border-t border-zinc-200/80 dark:border-zinc-800">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 space-y-6">
            <div className="space-y-1.5">
              <h2 className="landing-section-title font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                {t.sdkTabs.heading}
              </h2>
              <p className="landing-prose text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                {t.sdkTabs.subheading}
              </p>
            </div>

            <div className="rounded-lg border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 overflow-hidden">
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
        <section id="how-it-works" className="landing-section-auto scroll-mt-16 border-t border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50">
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
                  className="bg-white dark:bg-zinc-900/50 rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-2"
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
        <section id="faq" className="landing-section-auto scroll-mt-16 border-t border-zinc-200/80 dark:border-zinc-800">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 space-y-10">
            <div className="space-y-6">
              <h2 className="landing-section-title font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                {t.faq.heading}
              </h2>

              <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800 border-y border-zinc-200/80 dark:border-zinc-800">
                {t.faq.items.map(item => (
                  <details key={item.q} className="asterlyth-disclosure py-4">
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
