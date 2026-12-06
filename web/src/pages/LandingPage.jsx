import React, { useEffect, useId, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Menu,
  Moon,
  RotateCcw,
  Sun,
  X
} from 'lucide-react';
import { useColorScheme } from '../lib/theme';
import { useLanguage } from '../lib/i18n';
import { SiteFooter } from '../components/SiteFooter';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { BrandLogo } from '../components/BrandLogo';

const CODE_SNIPPETS = {
  html: `<script src="https://asterlyth.asterax.xyz/sdk/asterlyth.js" defer></script>

<form action="/signup" method="POST"
  data-asterlyth-protect
  data-site-key="asterlyth_pk_your_site_key"
  data-asterlyth-action="register">
  <input type="email" name="email" required />
  <button type="submit">Sign Up</button>
</form>`,
  node: `const { AsterlythClient } = require('./sdk/node');
const asterlyth = new AsterlythClient({
  apiKey: process.env.ASTERLYTH_API_KEY,
  baseUrl: 'https://asterlyth.asterax.xyz'
});

const check = await asterlyth.siteVerify({
  token: req.body['asterlyth-token'],
  userId: user.id
});

if (check.status === 'blocked') {
  return res.status(403).json({ error: 'Blocked' });
}`,
  curl: `curl -X POST https://asterlyth.asterax.xyz/api/v1/siteverify \\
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
  const [demoScenario, setDemoScenario] = useState('clean_mobile');
  const [demoState, setDemoState] = useState('done'); // idle | checking | done
  const [demoMeta, setDemoMeta] = useState(() => ({ iterations: 184, elapsedMs: 18 }));
  const [publicStats, setPublicStats] = useState(null);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/public-stats')
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (active && data?.success) {
          setPublicStats({
            totalVerifications: Number(data.totalVerifications || 0),
            blockedCount: Number(data.blockedCount || 0)
          });
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);
  const menuId = useId();
  const tabBaseId = useId();
  const tabRefs = useRef([]);

  const activeSnippet = CODE_SNIPPETS[sdkTab] || CODE_SNIPPETS.html;
  const activeScenario =
    t.hero.demoScenarios.find(s => s.id === demoScenario) || t.hero.demoScenarios[0];

  function handleCopy() {
    navigator.clipboard?.writeText(activeSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function runScenarioCheck() {
    setDemoState('checking');
    const result = await runDemoPow();
    setDemoMeta(result);
    setDemoState('done');
  }

  async function handleDemoVerify(event) {
    if (!event.isTrusted || demoState === 'checking') return;
    await runScenarioCheck();
  }

  async function handleScenarioSelect(nextId) {
    if (demoState === 'checking') return;
    setDemoScenario(nextId);
    if (demoState === 'done') {
      await runScenarioCheck();
    }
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
    <div className="min-h-screen bg-[#faf7f2] dark:bg-[#141210] text-[#1c1814] dark:text-[#f3ede2] flex flex-col">
      {/* Top Navigation */}
      <header className="landing-header sticky top-0 z-30 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2]/92 dark:bg-[#141210]/92 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <a
            href="/"
            aria-current="page"
            className="inline-flex items-center gap-2.5 text-[#1c1814] dark:text-[#f3ede2] font-medium tracking-tight rounded-[6px]"
          >
            <BrandLogo size="sm" />
            <span className="text-base font-medium">Asterlyth</span>
          </a>

          <nav aria-label="Primary" className="flex items-center gap-1">
            <button
              type="button"
              {...({ popovertarget: menuId, popovertargetaction: 'toggle' })}
              aria-controls={menuId}
              className="landing-menu-trigger md:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#211e1a] text-xs font-medium text-[#1c1814] dark:text-[#f3ede2] cursor-pointer"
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
                  className="block px-3 py-1.5 rounded-[6px] text-sm font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors"
                >
                  {t.nav.features}
                </a>
              </li>
              <li>
                <a
                  href="#quickstart"
                  onClick={() => document.getElementById(menuId)?.hidePopover?.()}
                  className="block px-3 py-1.5 rounded-[6px] text-sm font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors"
                >
                  {t.nav.sdk}
                </a>
              </li>
              <li>
                <a
                  href="#how-it-works"
                  onClick={() => document.getElementById(menuId)?.hidePopover?.()}
                  className="block px-3 py-1.5 rounded-[6px] text-sm font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors"
                >
                  {t.nav.howItWorks}
                </a>
              </li>
              <li>
                <a
                  href="#faq"
                  onClick={() => document.getElementById(menuId)?.hidePopover?.()}
                  className="block px-3 py-1.5 rounded-[6px] text-sm font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors"
                >
                  {t.nav.faq}
                </a>
              </li>
              <li className="md:hidden pt-2 mt-2 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10">
                <a
                  href="/dashboard"
                  className="flex items-center justify-center gap-1.5 w-full min-h-10 px-3 py-2 rounded-[8px] bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] text-sm font-medium"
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
              className="p-2 rounded-[8px] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#211e1a] text-[#574f45] dark:text-[#e7dfd3] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] transition-colors cursor-pointer"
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
              className="hidden sm:inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-[8px] bg-[#1c1814] dark:bg-[#f3ede2] hover:bg-[#312a22] dark:hover:bg-white text-[#faf7f2] dark:text-[#141210] text-sm font-medium transition-colors"
            >
              {t.nav.dashboard}
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero + Live Standalone Widget Preview */}
        <section className="bg-[#faf7f2] dark:bg-[#141210] text-[#1c1814] dark:text-[#f3ede2]">
          <div className="max-w-5xl mx-auto px-6 pt-16 pb-20 sm:pt-24 sm:pb-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-start lg:items-center">
              <div className="lg:col-span-6 text-left">
                <p className="font-mono text-xs text-[#6b6257] dark:text-[#948b7e] mb-5">
                  {t.hero.eyebrow}
                </p>

                <h1 className="landing-hero-title font-serif font-normal text-[#1c1814] dark:text-[#f3ede2]">
                  {t.hero.title}
                </h1>

                <p className="landing-prose mt-6 text-base sm:text-lg text-[#574f45] dark:text-[#b8afa2] max-w-[46ch]">
                  {t.hero.subtitle}
                </p>

                <div className="flex flex-wrap items-center gap-3 mt-8">
                  <a
                    href="/dashboard"
                    onMouseEnter={preloadDashboard}
                    onFocus={preloadDashboard}
                    className="inline-flex items-center gap-2 min-h-11 px-5 py-2.5 rounded-[8px] bg-[#1c1814] dark:bg-[#f3ede2] hover:bg-[#312a22] dark:hover:bg-white text-[#faf7f2] dark:text-[#141210] text-sm font-medium transition-colors"
                  >
                    {t.hero.primaryCta}
                    <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  </a>
                  <a
                    href="#quickstart"
                    className="inline-flex items-center gap-2 min-h-11 px-5 py-2.5 rounded-[8px] border border-[#1c1814]/35 dark:border-[#f3ede2]/25 bg-[#fffdf9] dark:bg-[#211e1a] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] text-[#1c1814] dark:text-[#f3ede2] text-sm font-medium transition-colors"
                  >
                    {t.hero.secondaryCta}
                  </a>
                </div>

                {publicStats && (
                  <p className="mt-5 inline-flex items-center gap-2 font-mono text-xs text-[#6b6257] dark:text-[#948b7e]">
                    <span className="w-2 h-2 rounded-full bg-[#4cc38a]" aria-hidden="true" />
                    <span>
                      {t.hero.livePrefix} · {publicStats.totalVerifications.toLocaleString()} {t.hero.liveVerifications} · {publicStats.blockedCount.toLocaleString()} {t.hero.liveBlocked}
                    </span>
                  </p>
                )}
              </div>

              {/* Interactive Standalone Widget Demo (dark instrument) */}
              <div className="lg:col-span-6">
                <div className="rounded-[16px] border border-[#1c1814]/15 dark:border-[#f3ede2]/12 bg-[#171512] text-[#f3ede2] p-5 sm:p-6 shadow-[0_16px_40px_rgba(20,18,16,0.14)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.45)] space-y-4">
                  <div className="flex items-center justify-between gap-3 text-xs font-mono text-[#948b7e]">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          demoState !== 'done'
                            ? 'bg-[#6b6257]'
                            : activeScenario.status === 'passed'
                              ? 'bg-[#4cc38a]'
                              : activeScenario.status === 'review'
                                ? 'bg-[#e0a458]'
                                : 'bg-[#e5484d]'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{t.hero.demoLabel}</span>
                    </span>
                    {demoState === 'done' && (
                      <button
                        type="button"
                        onClick={() => { setDemoState('idle'); setDemoMeta(null); }}
                        className="inline-flex items-center gap-1.5 text-[#b8afa2] hover:text-[#f3ede2] transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                        <span>{t.hero.demoReset}</span>
                      </button>
                    )}
                  </div>

                  {/* Scenario selector (4 real traffic scenarios) */}
                  <div
                    role="group"
                    aria-label={t.hero.demoScenariosLabel}
                    className="grid grid-cols-2 gap-1.5 p-1 rounded-[8px] bg-[#0e0d0c] border border-[#f3ede2]/10"
                  >
                    {t.hero.demoScenarios.map(item => {
                      const active = item.id === demoScenario;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleScenarioSelect(item.id)}
                          className={`min-h-9 px-2.5 py-1.5 rounded-[6px] text-xs font-medium text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                            active
                              ? 'bg-[#1c1b19] text-[#f3ede2] border border-[#f3ede2]/15'
                              : 'text-[#948b7e] hover:text-[#e7dfd3] border border-transparent'
                          }`}
                        >
                          <span className="truncate">{item.label}</span>
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              item.status === 'passed'
                                ? 'bg-[#4cc38a]'
                                : item.status === 'review'
                                  ? 'bg-[#e0a458]'
                                  : 'bg-[#e5484d]'
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>

                  {/* Standalone Asterlyth Widget Box */}
                  <div className="rounded-[10px] border border-[#f3ede2]/12 bg-[#201d19] p-4 space-y-3">
                    <div className="flex items-center gap-3.5">
                      <button
                        type="button"
                        disabled={demoState === 'checking' || demoState === 'done'}
                        onClick={handleDemoVerify}
                        aria-label={t.hero.demoIdle}
                        className={`w-7 h-7 rounded-[6px] border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          demoState === 'done'
                            ? activeScenario.status === 'passed'
                              ? 'bg-[#156946] border-[#156946] text-[#faf7f2] cursor-default'
                              : activeScenario.status === 'review'
                                ? 'bg-[#b45309] border-[#b45309] text-[#faf7f2] cursor-default'
                                : 'bg-[#b91c1c] border-[#b91c1c] text-[#faf7f2] cursor-default'
                            : demoState === 'checking'
                              ? 'border-[#f3ede2]/45 cursor-wait'
                              : 'border-[#f3ede2]/50 hover:border-[#f3ede2]/85'
                        }`}
                      >
                        {demoState === 'checking' && (
                          <span className="w-4 h-4 rounded-full border-2 border-[#b8afa2] border-r-transparent animate-spin" aria-hidden="true" />
                        )}
                        {demoState === 'done' && activeScenario.status === 'passed' && (
                          <Check className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                        )}
                        {demoState === 'done' && activeScenario.status === 'review' && (
                          <AlertTriangle className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                        )}
                        {demoState === 'done' && activeScenario.status === 'blocked' && (
                          <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                        )}
                      </button>
                      <span role="status" aria-live="polite" className="text-sm font-medium text-[#f3ede2]">
                        {demoState === 'idle' && t.hero.demoIdle}
                        {demoState === 'checking' && t.hero.demoChecking}
                        {demoState === 'done' && activeScenario.status === 'passed' && t.hero.demoPassed}
                        {demoState === 'done' && activeScenario.status === 'review' && t.hero.demoReview}
                        {demoState === 'done' && activeScenario.status === 'blocked' && t.hero.demoBlocked}
                      </span>
                    </div>

                    <div className="pt-2.5 border-t border-[#f3ede2]/8 flex items-center justify-between gap-3 text-xs text-[#948b7e]">
                      <div className="inline-flex items-center gap-1.5 font-medium text-[#b8afa2]">
                        <BrandLogo size="xs" className="w-4 h-4 rounded-[4px]" />
                        <span>Asterlyth</span>
                      </div>
                      <a href="/privacy" className="hover:text-[#f3ede2] hover:underline transition-colors">
                        {t.footer.links.privacyPolicy}
                      </a>
                    </div>
                  </div>

                  {/* Live output strip */}
                  <div className="rounded-[8px] bg-[#0e0d0c] border border-[#f3ede2]/10 px-4 py-3 font-mono text-xs text-[#b8afa2]">
                    {demoState === 'done' && demoMeta ? (
                      <div className="space-y-2.5 tabular-nums">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <span className="text-[#948b7e]">verdict:</span>
                            <span
                              className={`px-2 py-0.5 rounded-[6px] text-[11px] font-medium border ${
                                activeScenario.status === 'passed'
                                  ? 'bg-[#156946]/20 border-[#4cc38a]/30 text-[#4cc38a]'
                                  : activeScenario.status === 'review'
                                    ? 'bg-[#b45309]/20 border-[#e0a458]/30 text-[#e0a458]'
                                    : 'bg-[#b91c1c]/20 border-[#e5484d]/30 text-[#e5484d]'
                              }`}
                            >
                              {activeScenario.verdictLabel}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#948b7e]">riskScore:</span>{' '}
                            <span className="text-[#f3ede2] font-semibold">{activeScenario.riskScore}/100</span>
                          </div>
                        </div>

                        <div className="h-1.5 w-full rounded-full bg-[#1c1b19] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              activeScenario.status === 'passed'
                                ? 'bg-[#4cc38a]'
                                : activeScenario.status === 'review'
                                  ? 'bg-[#e0a458]'
                                  : 'bg-[#e5484d]'
                            }`}
                            style={{ width: `${Math.max(4, activeScenario.riskScore)}%` }}
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {(activeScenario.reasonCodes || []).map(code => (
                            <span
                              key={code}
                              className="px-1.5 py-0.5 rounded-[4px] bg-[#1c1b19] border border-[#f3ede2]/10 text-[11px] text-[#e7dfd3]"
                            >
                              {code}
                            </span>
                          ))}
                        </div>

                        <div className="text-[11px] text-[#948b7e] flex flex-wrap items-center justify-between gap-2">
                          <span>token: <span className="text-[#e7dfd3]">vtk_live_9f8a2c4e1b7d...</span></span>
                          <span>pow: {demoMeta.iterations} hashes · {demoMeta.elapsedMs}ms</span>
                        </div>
                      </div>
                    ) : (
                      <span className="text-[#948b7e]">{t.hero.demoHint}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-16 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#f3ede3] dark:bg-[#1a1714] text-[#1c1814] dark:text-[#f3ede2]">
          <div className="max-w-5xl mx-auto px-6 py-20 sm:py-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
              <div className="lg:col-span-4 lg:sticky lg:top-24 text-left space-y-4">
                <h2 className="landing-section-title font-serif font-normal text-[#1c1814] dark:text-[#f3ede2]">
                  {t.features.heading}
                </h2>
                <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2] max-w-[34ch]">
                  {t.features.subheading}
                </p>
              </div>

              <ol className="lg:col-span-8 divide-y divide-[#1c1814]/12 dark:divide-[#f3ede2]/10 border-t border-[#1c1814]/12 dark:border-[#f3ede2]/10 lg:border-t-0">
                {t.features.items.map((item, idx) => (
                  <li
                    key={item.title}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6 py-8 first:pt-6 lg:first:pt-0 last:pb-0 text-left"
                  >
                    <div className="sm:col-span-3 flex sm:flex-col items-baseline gap-3 sm:gap-1 font-mono text-xs tabular-nums text-[#635b50] dark:text-[#948b7e] pt-1">
                      <span>{String(idx + 1).padStart(2, '0')}</span>
                      {item.tag && <span>{item.tag}</span>}
                    </div>
                    <div className="sm:col-span-9 space-y-2">
                      <h3 className="font-serif font-normal text-xl sm:text-2xl leading-[1.2] tracking-[-0.015em] text-[#1c1814] dark:text-[#f3ede2]">
                        {item.title}
                      </h3>
                      <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2]">
                        {item.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* Accessible Tabbed SDK Quick Start */}
        <section id="quickstart" className="landing-section-auto scroll-mt-16 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#141210]">
          <div className="max-w-5xl mx-auto px-6 py-20 sm:py-24 space-y-8">
            <div className="space-y-2">
              <h2 className="landing-section-title font-serif font-normal text-[#1c1814] dark:text-[#f3ede2]">
                {t.sdkTabs.heading}
              </h2>
              <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2]">
                {t.sdkTabs.subheading}
              </p>
            </div>

            <div className="rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#1c1916] overflow-hidden shadow-[0_2px_8px_rgba(28,24,20,0.04)]">
              <div className="flex items-center justify-between gap-2 px-4 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#f3ede3]/70 dark:bg-[#211e1a]">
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
                        className={`landing-tab px-3 py-3 text-xs font-mono whitespace-nowrap cursor-pointer transition-colors ${
                          selected
                            ? 'text-[#1c1814] dark:text-[#f3ede2] font-medium'
                            : 'text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#171512] text-xs font-mono text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#156946] dark:text-[#4cc38a]" strokeWidth={1.5} aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />}
                  <span>{copied ? t.hero.copied : t.hero.copy}</span>
                </button>
              </div>

              <div
                role="tabpanel"
                aria-labelledby={`${tabBaseId}-${sdkTab}`}
                tabIndex={0}
              >
                <pre className="p-5 sm:p-6 bg-[#141210] text-[#e7dfd3] text-xs sm:text-sm overflow-x-auto leading-relaxed font-mono">
                  <code>{activeSnippet}</code>
                </pre>
              </div>

              <div className="px-4 py-3 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#635b50] dark:text-[#948b7e]">
                <span>{t.hero.outcomes}</span>
                <div className="flex items-center gap-4 font-mono text-[#1c1814] dark:text-[#e7dfd3]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#156946] dark:bg-[#4cc38a]" aria-hidden="true" />passed
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#b45309] dark:bg-[#e0a458]" aria-hidden="true" />review
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#b91c1c] dark:bg-[#e5484d]" aria-hidden="true" />blocked
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="landing-section-auto scroll-mt-16 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#f3ede3] dark:bg-[#1a1714]">
          <div className="max-w-5xl mx-auto px-6 py-20 sm:py-24 space-y-10">
            <div className="space-y-2">
              <h2 className="landing-section-title font-serif font-normal text-[#1c1814] dark:text-[#f3ede2]">
                {t.steps.heading}
              </h2>
              <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2]">
                {t.steps.subheading}
              </p>
            </div>

            <ol className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {t.steps.items.map(item => (
                <li
                  key={item.step}
                  className="bg-[#fffdf9] dark:bg-[#211e1a] rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-6 space-y-3"
                >
                  <span className="inline-block text-xs font-mono text-[#635b50] dark:text-[#948b7e] tabular-nums">
                    {item.step}
                  </span>
                  <h3 className="font-serif font-normal text-xl text-[#1c1814] dark:text-[#f3ede2]">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#574f45] dark:text-[#b8afa2] leading-relaxed">
                    {item.description}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Zero-PII & Privacy Architecture Bento Grid */}
        <section className="landing-section-auto border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf8f5] dark:bg-[#0e0d0c]">
          <div className="max-w-5xl mx-auto px-6 py-20 sm:py-24 space-y-10">
            <div className="space-y-2 max-w-2xl">
              <p className="font-mono text-xs text-[#635b50] dark:text-[#948b7e]">
                {t.privacyBento.eyebrow}
              </p>
              <h2 className="landing-section-title font-serif font-normal text-[#1c1814] dark:text-[#f3ede2]">
                {t.privacyBento.heading}
              </h2>
              <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2]">
                {t.privacyBento.subheading}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {t.privacyBento.cards.map(card => (
                <article
                  key={card.tag}
                  className="rounded-[12px] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#ffffff] dark:bg-[#141312] p-6 space-y-3"
                >
                  <span className="inline-block px-2 py-0.5 rounded-[6px] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#f3efe9] dark:bg-[#1c1b19] font-mono text-[11px] text-[#574f45] dark:text-[#b8afa2]">
                    {card.tag}
                  </span>
                  <h3 className="font-serif font-normal text-xl text-[#1c1814] dark:text-[#f3ede2]">
                    {card.title}
                  </h3>
                  <p className="text-sm text-[#574f45] dark:text-[#b8afa2] leading-relaxed">
                    {card.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Native Animated FAQ Accordion + Bottom CTA */}
        <section id="faq" className="landing-section-auto scroll-mt-16 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#141210]">
          <div className="max-w-5xl mx-auto px-6 py-20 sm:py-24 space-y-12">
            <div className="space-y-6">
              <h2 className="landing-section-title font-serif font-normal text-[#1c1814] dark:text-[#f3ede2]">
                {t.faq.heading}
              </h2>

              <div className="divide-y divide-[#1c1814]/12 dark:divide-[#f3ede2]/10 border-y border-[#1c1814]/12 dark:border-[#f3ede2]/10">
                {t.faq.items.map(item => (
                  <details key={item.q} className="asterlyth-disclosure py-5">
                    <summary className="flex items-center justify-between gap-4 text-sm sm:text-base font-medium text-[#1c1814] dark:text-[#f3ede2] rounded-[6px]">
                      <span>{item.q}</span>
                      <ChevronDown className="disclosure-chevron w-4 h-4 text-[#635b50] dark:text-[#948b7e] shrink-0" strokeWidth={1.5} aria-hidden="true" />
                    </summary>
                    <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2] mt-3 pr-6">
                      {item.a}
                    </p>
                  </details>
                ))}
              </div>
            </div>

            <div className="rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#f3ede3] dark:bg-[#1c1916] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
              <div className="space-y-1">
                <h2 className="font-serif font-normal text-2xl text-[#1c1814] dark:text-[#f3ede2]">{t.steps.ctaTitle}</h2>
                <p className="text-sm text-[#574f45] dark:text-[#b8afa2]">
                  {t.steps.ctaSubtitle}
                </p>
              </div>
              <a
                href="/dashboard"
                onMouseEnter={preloadDashboard}
                onFocus={preloadDashboard}
                className="inline-flex items-center justify-center gap-2 min-h-11 px-5 py-2.5 rounded-[8px] bg-[#1c1814] dark:bg-[#f3ede2] hover:bg-[#312a22] dark:hover:bg-white text-[#faf7f2] dark:text-[#141210] text-sm font-medium shrink-0 transition-colors"
              >
                {t.nav.openDashboard}
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter lang={lang} setLang={setLang} t={t} />
    </div>
  );
}
