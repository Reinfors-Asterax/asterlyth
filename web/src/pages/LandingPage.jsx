import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  EyeOff,
  KeyRound,
  Menu,
  Moon,
  RotateCcw,
  ShieldCheck,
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

const SCENARIO_TOKENS = {
  normal: 'vtk_live_9f4a2c8e',
  suspicious: 'vtk_live_7b3e1d0a',
  bot: 'vtk_live_e5484d19'
};

const HEX_CHARS = '0123456789abcdef';

function randomHexToken() {
  let out = 'vtk_live_';
  for (let i = 0; i < 8; i += 1) {
    out += HEX_CHARS[Math.floor(Math.random() * 16)];
  }
  return out;
}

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
  const [demoScenario, setDemoScenario] = useState('normal');
  const [demoState, setDemoState] = useState('idle'); // idle | checking | done
  const [demoMeta, setDemoMeta] = useState(null);
  const [displayToken, setDisplayToken] = useState(SCENARIO_TOKENS.normal);
  const [displayRiskScore, setDisplayRiskScore] = useState(0);
  const [privacyMode, setPrivacyMode] = useState('hmac'); // hmac | zero
  const [heroEntered, setHeroEntered] = useState(false);
  const [charIndex, setCharIndex] = useState(0);
  const [openFaqIndices, setOpenFaqIndices] = useState(() => new Set());
  const [stats, setStats] = useState({ verified: 0, blocked: 0 });
  const [telemetryTick, setTelemetryTick] = useState({ verified: 0, blocked: 0 });
  const menuId = useId();
  const tabBaseId = useId();
  const faqBaseId = useId();
  const tabRefs = useRef([]);
  const mainRef = useRef(null);
  const copyTimerRef = useRef(null);
  const scoreFromRef = useRef(0);

  useEffect(() => {
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setHeroEntered(true));
    });

    const root = mainRef.current;
    if (!root) {
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }
    const targets = Array.from(root.querySelectorAll('[data-reveal-section]'));

    let revealObserver = null;
    if (targets.length > 0) {
      if (typeof IntersectionObserver === 'undefined') {
        targets.forEach(el => {
          el.dataset.revealed = 'true';
        });
      } else {
        revealObserver = new IntersectionObserver(
          entries => {
            entries.forEach(entry => {
              if (entry.isIntersecting) {
                entry.target.dataset.revealed = 'true';
                revealObserver.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.12, rootMargin: '0px 0px -48px 0px' }
        );
        targets.forEach(el => revealObserver.observe(el));
      }
    }

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      revealObserver?.disconnect();
      clearTimeout(copyTimerRef.current);
    };
  }, []);

  const heroTitle = t.hero.title || '';

  const heroTokens = useMemo(() => {
    let offset = 0;
    return heroTitle
      .split(/(\s+)/)
      .filter(Boolean)
      .map(text => {
        const start = offset;
        offset += text.length;
        return { text, start, isSpace: /^\s+$/.test(text) };
      });
  }, [heroTitle]);

  useEffect(() => {
    setCharIndex(0);
  }, [heroTitle]);

  useEffect(() => {
    if (charIndex >= heroTitle.length) return undefined;
    const id = setTimeout(() => {
      setCharIndex(prev => prev + 1);
    }, 38);
    return () => clearTimeout(id);
  }, [charIndex, heroTitle.length]);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/v1/public-stats', { signal: controller.signal })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!data) return;
        setStats({
          verified: Number(data.totalVerifications || 0),
          blocked: Number(data.blockedCount || 0)
        });
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const numberFormatter = useMemo(
    () => new Intl.NumberFormat(lang === 'id' ? 'id-ID' : 'en-US'),
    [lang]
  );
  const activeSnippet = CODE_SNIPPETS[sdkTab] || CODE_SNIPPETS.html;
  const activeScenario =
    t.hero.demoScenarios.find(s => s.id === demoScenario) || t.hero.demoScenarios[0];

  function handleCopy() {
    navigator.clipboard?.writeText(activeSnippet);
    setCopied(true);
    clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 1500);
  }

  function handleStagePointerMove(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
  }

  async function runScenarioCheck(targetId = demoScenario) {
    const targetScenario =
      t.hero.demoScenarios.find(s => s.id === targetId) || t.hero.demoScenarios[0];
    const targetScore = Number(targetScenario.riskScore) || 0;
    const fromScore = scoreFromRef.current;
    const durationMs = 220;
    const startedAt = performance.now();

    setDemoState('checking');
    const scrambleTimer = setInterval(() => {
      setDisplayToken(randomHexToken());
    }, 36);

    let scoreRaf = 0;
    const tickScore = now => {
      const progress = Math.min(1, (now - startedAt) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayRiskScore(Math.round(fromScore + (targetScore - fromScore) * eased));
      if (progress < 1) {
        scoreRaf = requestAnimationFrame(tickScore);
      }
    };
    scoreRaf = requestAnimationFrame(tickScore);

    const [result] = await Promise.all([
      runDemoPow(),
      new Promise(resolve => setTimeout(resolve, durationMs))
    ]);

    clearInterval(scrambleTimer);
    cancelAnimationFrame(scoreRaf);
    scoreFromRef.current = targetScore;
    setDisplayRiskScore(targetScore);
    setDisplayToken(SCENARIO_TOKENS[targetId] || SCENARIO_TOKENS.normal);
    setDemoMeta(result);
    setDemoState('done');
    if (targetScenario.status === 'blocked') {
      setStats(prev => ({ ...prev, blocked: prev.blocked + 1 }));
      setTelemetryTick(prev => ({ ...prev, blocked: prev.blocked + 1 }));
    } else {
      setStats(prev => ({ ...prev, verified: prev.verified + 1 }));
      setTelemetryTick(prev => ({ ...prev, verified: prev.verified + 1 }));
    }
  }

  async function handleDemoVerify(event) {
    if (!event.isTrusted || demoState === 'checking') return;
    await runScenarioCheck(demoScenario);
  }

  async function handleScenarioSelect(nextId) {
    if (demoState === 'checking') return;
    setDemoScenario(nextId);
    if (demoState === 'done') {
      await runScenarioCheck(nextId);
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

  function toggleFaq(index) {
    setOpenFaqIndices(prev => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  return (
    <div className="min-h-screen bg-[#faf8f5] dark:bg-[#0e0d0c] text-[#1c1814] dark:text-[#f3ede2] font-sans flex flex-col">
      {/* Top Navigation */}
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

      <main ref={mainRef} className="flex-1">
        {/* Hero + Live Standalone Widget Preview */}
        <section className="landing-ambient-glow relative overflow-x-clip bg-[#faf8f5] dark:bg-[#0e0d0c] text-[#1c1814] dark:text-[#f3ede2]">
          <div aria-hidden="true" className="landing-hero-noise" />
          <div className="relative z-10 max-w-6xl mx-auto px-6 pt-16 pb-20 sm:pt-24 sm:pb-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
              {/* Left Column: Value Prop + Pill CTAs + Live Telemetry */}
              <div className="lg:col-span-6 text-left">
                <p
                  data-entered={heroEntered}
                  style={{ transitionDelay: '0ms' }}
                  className="landing-hero-enter inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#ffffff] dark:bg-[#141312] font-mono text-xs text-[#574f45] dark:text-[#b8afa2] mb-6"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#156946] dark:bg-[#4cc38a]" aria-hidden="true" />
                  <span>{t.hero.eyebrow}</span>
                </p>

                <h1
                  aria-label={heroTitle}
                  data-entered={heroEntered}
                  style={{ transitionDelay: '60ms' }}
                  className="landing-hero-enter landing-hero-title landing-hero-gradient font-sans font-semibold"
                >
                  <span aria-hidden="true">
                    {charIndex === 0 && (
                      <span className="landing-caret-blink inline-block w-[2px] h-[0.88em] align-[-0.08em] mr-0.5 bg-[#156946] dark:bg-emerald-400" />
                    )}
                    {heroTokens.map(token => {
                      const localTyped = Math.max(0, Math.min(token.text.length, charIndex - token.start));
                      const typedPart = token.text.slice(0, localTyped);
                      const untypedPart = token.text.slice(localTyped);
                      const caretHere = charIndex > token.start && charIndex <= token.start + token.text.length;
                      const content = (
                        <>
                          {typedPart}
                          {caretHere && (
                            <span className="landing-caret-blink inline-block w-[2px] h-[0.88em] align-[-0.08em] ml-0.5 bg-[#156946] dark:bg-emerald-400" />
                          )}
                          {untypedPart && (
                            <span className="invisible select-none">{untypedPart}</span>
                          )}
                        </>
                      );
                      return token.isSpace ? (
                        <React.Fragment key={token.start}>{content}</React.Fragment>
                      ) : (
                        <span key={token.start} className="inline-block whitespace-nowrap">
                          {content}
                        </span>
                      );
                    })}
                  </span>
                </h1>

                <p
                  data-entered={heroEntered}
                  style={{ transitionDelay: '140ms' }}
                  className="landing-hero-enter landing-prose mt-5 text-base sm:text-lg text-[#574f45] dark:text-[#b8afa2] max-w-[46ch]"
                >
                  {t.hero.subtitle}
                </p>

                <div
                  data-entered={heroEntered}
                  style={{ transitionDelay: '210ms' }}
                  className="landing-hero-enter flex flex-wrap items-center gap-3 mt-8"
                >
                  <a
                    href="/dashboard"
                    onMouseEnter={preloadDashboard}
                    onFocus={preloadDashboard}
                    className="group inline-flex items-center gap-2 min-h-11 px-5 py-2.5 rounded-full bg-[#1c1814] dark:bg-[#f3ede2] hover:bg-[#312a22] dark:hover:bg-white active:scale-[0.98] text-[#faf8f5] dark:text-[#0e0d0c] text-sm font-medium transition-[background-color,transform] duration-150"
                  >
                    {t.hero.primaryCta}
                    <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" strokeWidth={1.5} aria-hidden="true" />
                  </a>
                  <a
                    href="#quickstart"
                    className="inline-flex items-center gap-2 min-h-11 px-5 py-2.5 rounded-full border border-[#1c1814]/18 dark:border-[#f3ede2]/18 bg-[#ffffff] dark:bg-[#141312] hover:bg-[#f3efe9] dark:hover:bg-[#1c1b19] active:scale-[0.98] text-[#1c1814] dark:text-[#f3ede2] text-sm font-medium transition-[background-color,transform] duration-150"
                  >
                    {t.hero.secondaryCta}
                  </a>
                </div>

                {/* Live Gateway Telemetry */}
                <p
                  data-entered={heroEntered}
                  style={{ transitionDelay: '280ms' }}
                  className="landing-hero-enter mt-8 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs text-[#6b6257] dark:text-[#948b7e] tabular-nums"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span className="landing-status-pulse w-1.5 h-1.5 rounded-full bg-[#156946] dark:bg-[#4cc38a]" aria-hidden="true" />
                    <span
                      key={`v-${telemetryTick.verified}`}
                      className={`text-[#1c1814] dark:text-[#f3ede2] font-medium ${telemetryTick.verified > 0 ? 'landing-telemetry-tick' : ''}`}
                    >
                      {numberFormatter.format(stats.verified)}
                    </span>{' '}
                    <span className="lowercase">{t.hero.telemetryVerified}</span>
                  </span>
                  <span className="text-[#1c1814]/25 dark:text-[#f3ede2]/25" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="landing-status-pulse w-1.5 h-1.5 rounded-full bg-[#b91c1c] dark:bg-[#e5484d]" aria-hidden="true" />
                    <span
                      key={`b-${telemetryTick.blocked}`}
                      className={`text-[#1c1814] dark:text-[#f3ede2] font-medium ${telemetryTick.blocked > 0 ? 'landing-telemetry-tick' : ''}`}
                    >
                      {numberFormatter.format(stats.blocked)}
                    </span>{' '}
                    <span className="lowercase">{t.hero.telemetryBlocked}</span>
                  </span>
                  <span className="text-[#1c1814]/25 dark:text-[#f3ede2]/25" aria-hidden="true">·</span>
                  <span>
                    {t.hero.telemetryPrivacyValue} {t.hero.telemetryPrivacy}
                  </span>
                </p>
              </div>

              {/* Right Column: Interactive Standalone Widget Demo */}
              <div data-entered={heroEntered} style={{ transitionDelay: '160ms' }} className="landing-hero-enter lg:col-span-6">
                <div
                  onPointerMove={handleStagePointerMove}
                  className="landing-spot-stage overflow-hidden rounded-2xl border border-[#1c1814]/15 dark:border-white/[0.08] bg-[#141312] text-[#f3ede2] shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_20px_50px_-16px_rgba(28,24,20,0.32)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_24px_64px_-20px_rgba(0,0,0,0.75)] p-5 sm:p-6 space-y-4"
                >
                  <span aria-hidden="true" className="landing-bezel-top" />
                  <div className="flex items-center justify-between gap-3 text-xs font-mono text-[#948b7e]">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full transition-colors duration-150 ${
                          demoState !== 'done'
                            ? `bg-[#6b6257] ${demoState === 'checking' ? 'landing-status-pulse' : ''}`
                            : activeScenario.status === 'passed'
                              ? 'bg-[#4cc38a] landing-status-pulse'
                              : activeScenario.status === 'review'
                                ? 'bg-[#e0a458] landing-status-pulse'
                                : 'bg-[#e5484d] landing-status-pulse'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{t.hero.demoLabel}</span>
                    </span>
                    {demoState === 'done' && (
                      <button
                        type="button"
                        onClick={() => {
                          setDemoState('idle');
                          setDemoMeta(null);
                          scoreFromRef.current = 0;
                          setDisplayRiskScore(0);
                          setDisplayToken(SCENARIO_TOKENS[demoScenario] || SCENARIO_TOKENS.normal);
                        }}
                        className="inline-flex items-center gap-1.5 text-[#b8afa2] hover:text-[#f3ede2] transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                        <span>{t.hero.demoReset}</span>
                      </button>
                    )}
                  </div>

                  {/* Scenario selector */}
                  <div
                    role="group"
                    aria-label={t.hero.demoScenariosLabel}
                    className="grid grid-cols-3 gap-1.5 p-1 rounded-[10px] bg-[#0e0d0c] border border-[#f3ede2]/10"
                  >
                    {t.hero.demoScenarios.map(item => {
                      const active = item.id === demoScenario;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleScenarioSelect(item.id)}
                          className={`min-h-8 px-2.5 py-1.5 rounded-[7px] text-xs font-medium transition-colors duration-150 ease-out cursor-pointer ${
                            active
                              ? 'bg-[#1c1b19] text-[#f3ede2] border border-[#f3ede2]/14 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]'
                              : 'text-[#948b7e] hover:text-[#e7dfd3] border border-transparent'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Standalone Asterlyth Widget Box (matches sdk/browser/asterlyth.js) */}
                  <div className="rounded-[10px] border border-[#f3ede2]/14 bg-[#1c1b19] px-3.5 py-3 min-h-16 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        disabled={demoState === 'checking' || demoState === 'done'}
                        onClick={handleDemoVerify}
                        aria-label={t.hero.demoIdle}
                        className={`w-7 h-7 rounded-[6px] border-[1.5px] flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          demoState === 'done'
                            ? activeScenario.status === 'passed'
                              ? 'bg-[#156946] border-[#156946] text-[#faf8f5] cursor-default'
                              : activeScenario.status === 'review'
                                ? 'bg-[#b45309]/15 border-[#b45309] text-[#e0a458] cursor-default'
                                : 'bg-[#b91c1c]/15 border-[#b91c1c] text-[#e5484d] cursor-default'
                            : demoState === 'checking'
                              ? 'border-transparent text-[#4cc38a] cursor-wait'
                              : 'border-[#f3ede2]/45 hover:border-[#f3ede2]/80'
                        }`}
                      >
                        {demoState === 'checking' && (
                          <span className="w-5 h-5 rounded-full border-2 border-[#4cc38a] border-r-transparent animate-spin" aria-hidden="true" />
                        )}
                        {demoState === 'done' && activeScenario.status === 'passed' && (
                          <Check key={`icon-${demoScenario}-${demoMeta?.iterations ?? 0}`} className="w-4 h-4 landing-icon-snap" strokeWidth={1.75} aria-hidden="true" />
                        )}
                        {demoState === 'done' && activeScenario.status === 'review' && (
                          <AlertTriangle key={`icon-${demoScenario}-${demoMeta?.iterations ?? 0}`} className="w-4 h-4 landing-icon-snap" strokeWidth={1.75} aria-hidden="true" />
                        )}
                        {demoState === 'done' && activeScenario.status === 'blocked' && (
                          <X key={`icon-${demoScenario}-${demoMeta?.iterations ?? 0}`} className="w-4 h-4 landing-icon-snap" strokeWidth={1.75} aria-hidden="true" />
                        )}
                      </button>
                      <span role="status" aria-live="polite" className="text-[13px] font-medium leading-[1.3] text-[#f3ede2]">
                        {demoState === 'idle' && t.hero.demoIdle}
                        {demoState === 'checking' && t.hero.demoChecking}
                        {demoState === 'done' && activeScenario.status === 'passed' && t.hero.demoPassed}
                        {demoState === 'done' && activeScenario.status === 'review' && t.hero.demoReview}
                        {demoState === 'done' && activeScenario.status === 'blocked' && t.hero.demoBlocked}
                      </span>
                    </div>

                    <div className="flex flex-col items-end gap-0.5 shrink-0 text-right">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#f3ede2]/85">
                        <BrandLogo size="xs" className="w-3.5 h-3.5 rounded-[3px]" />
                        <span>Asterlyth</span>
                      </span>
                      <span className="text-[10px] text-[#b8afa2]/70">
                        <a href="/privacy" className="hover:text-[#f3ede2] hover:underline transition-colors">
                          {lang === 'id' ? 'Privasi' : 'Privacy'}
                        </a>
                        {' · '}
                        <a href="/terms" className="hover:text-[#f3ede2] hover:underline transition-colors">
                          {lang === 'id' ? 'Ketentuan' : 'Terms'}
                        </a>
                      </span>
                    </div>
                  </div>

                  {/* Live output strip */}
                  <div className="rounded-[10px] bg-[#0e0d0c] border border-[#f3ede2]/10 px-4 py-3 font-mono text-xs text-[#b8afa2]">
                    {demoState === 'checking' || (demoState === 'done' && demoMeta) ? (
                      <div className="space-y-2 tabular-nums">
                        <div className="space-y-1">
                          <div>
                            <span className="text-[#948b7e]">status:</span>{' '}
                            {demoState === 'checking' ? (
                              <span className="text-[#b8afa2]">&quot;verifying&quot;</span>
                            ) : (
                              <span
                                className={
                                  activeScenario.status === 'passed'
                                    ? 'text-[#4cc38a]'
                                    : activeScenario.status === 'review'
                                      ? 'text-[#e0a458]'
                                      : 'text-[#e5484d]'
                                }
                              >
                                &quot;{activeScenario.status}&quot;
                              </span>
                            )}
                            ,{' '}
                            <span className="text-[#948b7e]">riskScore:</span>{' '}
                            <span className="text-[#f3ede2]">{displayRiskScore}</span>
                          </div>
                          <div className="text-[#948b7e]">
                            token: <span className="text-[#e7dfd3]">&quot;{displayToken}&quot;</span>
                          </div>
                          {demoState === 'done' && demoMeta ? (
                            <div key={`${demoScenario}-${demoMeta.iterations}-${demoMeta.elapsedMs}`} className="landing-value-swap space-y-1">
                              <div className="text-[#948b7e]">
                                signals: [{activeScenario.signals}]
                              </div>
                              <div className="text-[#948b7e]">
                                pow: {demoMeta.iterations} hashes · {demoMeta.elapsedMs}ms
                              </div>
                            </div>
                          ) : (
                            <div className="text-[#948b7e]">
                              pow: computing sha256...
                            </div>
                          )}
                        </div>
                        <div
                          className="h-1 w-full rounded-full bg-white/[0.06] overflow-hidden"
                          aria-hidden="true"
                        >
                          <div
                            className={`landing-risk-fill h-full rounded-full ${
                              demoState === 'checking'
                                ? 'bg-[#948b7e]'
                                : activeScenario.status === 'passed'
                                  ? 'bg-[#4cc38a]'
                                  : activeScenario.status === 'review'
                                    ? 'bg-[#e0a458]'
                                    : 'bg-[#e5484d]'
                            }`}
                            style={{ width: `${Math.max(4, Math.min(100, displayRiskScore))}%` }}
                          />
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
        <section id="features" className="scroll-mt-16 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#f3efe9] dark:bg-[#141312] text-[#1c1814] dark:text-[#f3ede2]">
          <div data-reveal-section className="landing-reveal max-w-6xl mx-auto px-6 py-24 sm:py-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
              <div className="lg:col-span-4 lg:sticky lg:top-24 text-left space-y-3">
                <h2 className="landing-section-title font-sans font-semibold text-[#1c1814] dark:text-[#f3ede2]">
                  {t.features.heading}
                </h2>
                <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2] max-w-[34ch]">
                  {t.features.subheading}
                </p>
              </div>

              <ol className="lg:col-span-8 divide-y divide-[#1c1814]/10 dark:divide-white/[0.08] border-t border-[#1c1814]/10 dark:border-white/[0.08] lg:border-t-0">
                {t.features.items.map((item, idx) => (
                  <li
                    key={item.title}
                    className="group grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6 py-7 first:pt-6 lg:first:pt-0 last:pb-0 text-left"
                  >
                    <div className="sm:col-span-3 flex sm:flex-col items-baseline gap-3 sm:gap-1 font-mono text-xs tabular-nums text-[#6b6257] dark:text-[#948b7e] group-hover:text-[#1c1814] dark:group-hover:text-[#e7dfd3] transition-colors duration-150 pt-1">
                      <span>{String(idx + 1).padStart(2, '0')}</span>
                      {item.tag && <span>{item.tag}</span>}
                    </div>
                    <div className="sm:col-span-9 space-y-1.5">
                      <h3 className="font-sans font-semibold text-lg sm:text-xl leading-[1.25] tracking-[-0.02em] text-[#1c1814] dark:text-[#f3ede2] group-hover:text-[#0e0d0c] dark:group-hover:text-white transition-colors duration-150">
                        {item.title}
                      </h3>
                      <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2] group-hover:text-[#1c1814] dark:group-hover:text-[#e7dfd3] transition-colors duration-150">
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
        <section id="quickstart" className="scroll-mt-16 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf8f5] dark:bg-[#0e0d0c]">
          <div data-reveal-section className="landing-reveal max-w-6xl mx-auto px-6 py-24 sm:py-28 space-y-10">
            <div className="space-y-2.5 max-w-2xl">
              <h2 className="landing-section-title font-sans font-semibold text-[#1c1814] dark:text-[#f3ede2]">
                {t.sdkTabs.heading}
              </h2>
              <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2]">
                {t.sdkTabs.subheading}
              </p>
            </div>

            <div className="landing-glass-stage rounded-2xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#ffffff] dark:bg-[#141312] overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-4 sm:px-5 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#f3efe9] dark:bg-[#1c1b19]">
                <div className="flex items-center gap-4 overflow-x-auto">
                  <div className="hidden sm:flex items-center gap-1.5 shrink-0" aria-hidden="true">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#1c1814]/15 dark:bg-[#f3ede2]/15" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#1c1814]/15 dark:bg-[#f3ede2]/15" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#1c1814]/15 dark:bg-[#f3ede2]/15" />
                  </div>
                  <div
                    role="tablist"
                    aria-label={t.sdkTabs.tablistLabel}
                    className="flex items-center gap-1"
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
                          className={`landing-tab px-3 py-3.5 text-xs font-mono whitespace-nowrap cursor-pointer transition-colors ${
                            selected
                              ? 'text-[#1c1814] dark:text-[#f3ede2] font-medium'
                              : 'text-[#6b6257] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#ffffff] dark:bg-[#141312] text-xs font-mono text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer shrink-0 transition-colors"
                >
                  <span className="relative w-3.5 h-3.5 shrink-0" aria-hidden="true">
                    <Copy
                      className={`absolute inset-0 w-3.5 h-3.5 transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                        copied ? 'opacity-0 scale-75' : 'opacity-100 scale-100'
                      }`}
                      strokeWidth={1.5}
                    />
                    <Check
                      className={`absolute inset-0 w-3.5 h-3.5 text-[#156946] dark:text-[#4cc38a] transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                        copied ? 'opacity-100 scale-100' : 'opacity-0 scale-75'
                      }`}
                      strokeWidth={1.75}
                    />
                  </span>
                  <span>{copied ? t.hero.copied : t.hero.copy}</span>
                </button>
              </div>

              <div
                role="tabpanel"
                aria-labelledby={`${tabBaseId}-${sdkTab}`}
                tabIndex={0}
              >
                <pre className="p-5 sm:p-6 bg-[#141312] text-[#f3ede2] text-xs sm:text-sm overflow-x-auto leading-relaxed font-mono">
                  <code>{activeSnippet}</code>
                </pre>
              </div>

              <div className="px-5 py-3.5 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6b6257] dark:text-[#948b7e]">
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
        <section id="how-it-works" className="scroll-mt-16 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#f3efe9] dark:bg-[#141312]">
          <div data-reveal-section className="landing-reveal max-w-6xl mx-auto px-6 py-24 sm:py-28 space-y-10">
            <div className="space-y-2.5">
              <h2 className="landing-section-title font-sans font-semibold text-[#1c1814] dark:text-[#f3ede2]">
                {t.steps.heading}
              </h2>
              <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2]">
                {t.steps.subheading}
              </p>
            </div>

            <ol
              onPointerMove={handleStagePointerMove}
              className="landing-spot-stage grid grid-cols-1 md:grid-cols-3 rounded-2xl border border-[#1c1814]/10 dark:border-white/[0.08] bg-[#ffffff] dark:bg-[#0c0d0f]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_12px_32px_-12px_rgba(28,24,20,0.08)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_20px_48px_-16px_rgba(0,0,0,0.65)] divide-y md:divide-y-0 md:divide-x divide-[#1c1814]/10 dark:divide-white/[0.06] overflow-hidden"
            >
              {t.steps.items.map(item => (
                <li key={item.step} className="p-6 sm:p-8 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-mono text-[#6b6257] dark:text-[#948b7e] tabular-nums">
                      {item.step}
                    </span>
                    <span className="inline-flex items-center rounded-md border border-[#1c1814]/10 dark:border-white/[0.08] bg-[#faf8f5] dark:bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] text-[#574f45] dark:text-[#a1a1aa] truncate max-w-full">
                      {item.badge}
                    </span>
                  </div>
                  <h3 className="font-sans font-semibold text-lg tracking-[-0.02em] text-[#1c1814] dark:text-[#f3ede2]">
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

        {/* Zero-PII & Privacy Architecture */}
        <section className="border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf8f5] dark:bg-[#0e0d0c]">
          <div data-reveal-section className="landing-reveal max-w-6xl mx-auto px-6 py-24 sm:py-28 space-y-10">
            <div className="space-y-2.5 max-w-2xl">
              <p className="font-mono text-xs text-[#6b6257] dark:text-[#948b7e]">
                {t.privacyBento.eyebrow}
              </p>
              <h2 className="landing-section-title font-sans font-semibold text-[#1c1814] dark:text-[#f3ede2]">
                {t.privacyBento.heading}
              </h2>
              <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2]">
                {t.privacyBento.subheading}
              </p>
            </div>

            <div
              onPointerMove={handleStagePointerMove}
              className="landing-spot-stage rounded-2xl border border-[#1c1814]/10 dark:border-white/[0.08] bg-[#ffffff] dark:bg-[#0c0d0f]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_12px_32px_-12px_rgba(28,24,20,0.08)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_20px_48px_-16px_rgba(0,0,0,0.65)] overflow-hidden"
            >
              <span aria-hidden="true" className="landing-bezel-top" />
              {/* Top Row: Interactive Storage Pipeline */}
              <div className="border-b border-[#1c1814]/10 dark:border-white/[0.06] p-6 sm:p-8 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`h-1.5 w-1.5 rounded-full transition-colors duration-150 landing-status-pulse ${
                        privacyMode === 'hmac'
                          ? 'bg-[#156946] dark:bg-[#4cc38a]'
                          : 'bg-[#b45309] dark:bg-[#e0a458]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="font-mono text-xs text-[#574f45] dark:text-[#a1a1aa]">
                      {t.privacyBento.pipeline.label}
                    </span>
                  </div>

                  <div
                    role="group"
                    aria-label={t.privacyBento.pipeline.label}
                    className="inline-flex self-start sm:self-auto rounded-lg border border-[#1c1814]/10 dark:border-white/[0.08] bg-[#f5f2ed] dark:bg-white/[0.03] p-0.5"
                  >
                    <button
                      type="button"
                      aria-pressed={privacyMode === 'hmac'}
                      onClick={() => setPrivacyMode('hmac')}
                      className={`px-3 py-1.5 rounded-md font-mono text-xs transition-colors duration-150 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1c1814]/40 dark:focus-visible:ring-white/40 ${
                        privacyMode === 'hmac'
                          ? 'bg-[#ffffff] dark:bg-white/[0.1] text-[#1c1814] dark:text-[#f4f4f5] shadow-[0_1px_2px_rgba(28,24,20,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                          : 'text-[#6b6257] dark:text-[#8e8e93] hover:text-[#1c1814] dark:hover:text-[#e4e4e7]'
                      }`}
                    >
                      {t.privacyBento.pipeline.modeHmac}
                    </button>
                    <button
                      type="button"
                      aria-pressed={privacyMode === 'zero'}
                      onClick={() => setPrivacyMode('zero')}
                      className={`px-3 py-1.5 rounded-md font-mono text-xs transition-colors duration-150 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1c1814]/40 dark:focus-visible:ring-white/40 ${
                        privacyMode === 'zero'
                          ? 'bg-[#ffffff] dark:bg-white/[0.1] text-[#1c1814] dark:text-[#f4f4f5] shadow-[0_1px_2px_rgba(28,24,20,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                          : 'text-[#6b6257] dark:text-[#8e8e93] hover:text-[#1c1814] dark:hover:text-[#e4e4e7]'
                      }`}
                    >
                      {t.privacyBento.pipeline.modeZero}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-4 items-stretch">
                  {/* Raw Incoming Signals */}
                  <div className="rounded-xl border border-[#1c1814]/10 dark:border-white/[0.06] bg-[#faf8f5] dark:bg-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] text-[#6b6257] dark:text-[#8e8e93]">
                        {t.privacyBento.pipeline.incomingLabel}
                      </span>
                      <span className="font-mono text-[11px] text-[#6b6257]/80 dark:text-[#71717a]">
                        POST /api/v1/siteverify
                      </span>
                    </div>
                    <dl className="space-y-2 font-mono text-xs">
                      <div className="flex items-center justify-between gap-4 py-1 border-b border-[#1c1814]/[0.06] dark:border-white/[0.05]">
                        <dt className="text-[#6b6257] dark:text-[#8e8e93]">ip</dt>
                        <dd className="text-[#1c1814] dark:text-[#e4e4e7] truncate">203.0.xxx.xx</dd>
                      </div>
                      <div className="flex items-center justify-between gap-4 py-1 border-b border-[#1c1814]/[0.06] dark:border-white/[0.05]">
                        <dt className="text-[#6b6257] dark:text-[#8e8e93]">userId</dt>
                        <dd className="text-[#1c1814] dark:text-[#e4e4e7] truncate">usr_9k2m8x4p</dd>
                      </div>
                      <div className="flex items-center justify-between gap-4 py-1">
                        <dt className="text-[#6b6257] dark:text-[#8e8e93]">deviceFp</dt>
                        <dd className="text-[#1c1814] dark:text-[#e4e4e7] truncate">fp_a7c9e2f104d8</dd>
                      </div>
                    </dl>
                  </div>

                  {/* Pipeline Transform Connector */}
                  <div className="flex lg:flex-col items-center justify-center gap-2 py-1 lg:px-2">
                    <span
                      key={privacyMode}
                      className="landing-value-swap font-mono text-[11px] px-2.5 py-1 rounded-md border border-[#1c1814]/10 dark:border-white/[0.08] bg-[#faf8f5] dark:bg-white/[0.03] text-[#574f45] dark:text-[#a1a1aa] whitespace-nowrap transition-colors duration-150"
                    >
                      {privacyMode === 'hmac'
                        ? t.privacyBento.pipeline.hmacBadge
                        : t.privacyBento.pipeline.zeroBadge}
                    </span>
                    <div className="flex lg:flex-col items-center gap-1.5" aria-hidden="true">
                      <div className="relative h-6 w-[2px] lg:h-[2px] lg:w-14 rounded-full bg-[#1c1814]/14 dark:bg-white/[0.12] overflow-hidden">
                        <span
                          className={`landing-signal-pulse absolute inset-x-0 top-0 h-3 lg:inset-y-0 lg:left-0 lg:h-full lg:w-6 rounded-full transition-colors duration-150 ${
                            privacyMode === 'hmac'
                              ? 'bg-[#156946] dark:bg-[#4cc38a] shadow-[0_0_8px_rgba(76,195,138,0.6)]'
                              : 'bg-[#b45309]/80 dark:bg-[#e0a458]/80'
                          }`}
                        />
                      </div>
                      <ArrowRight
                        className="w-4 h-4 text-[#6b6257] dark:text-[#71717a] rotate-90 lg:rotate-0 shrink-0"
                        strokeWidth={1.5}
                      />
                    </div>
                  </div>

                  {/* Persisted Output */}
                  <div
                    aria-live="polite"
                    className="rounded-xl border border-[#1c1814]/10 dark:border-white/[0.06] bg-[#faf8f5] dark:bg-white/[0.02] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] p-4 flex flex-col justify-between space-y-3 transition-colors duration-150"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] text-[#6b6257] dark:text-[#8e8e93]">
                          {t.privacyBento.pipeline.persistedLabel}
                        </span>
                        <span key={`count-${privacyMode}`} className="landing-value-swap font-mono text-[11px] text-[#1c1814] dark:text-[#d4d4d8]">
                          {privacyMode === 'hmac' ? 'verifications' : '0 rows persisted'}
                        </span>
                      </div>
                      <dl key={`rows-${privacyMode}`} className="landing-value-swap space-y-2 font-mono text-xs">
                        <div className="flex items-center justify-between gap-4 py-1 border-b border-[#1c1814]/[0.06] dark:border-white/[0.05]">
                          <dt className="text-[#6b6257] dark:text-[#8e8e93]">ip_subnet</dt>
                          <dd className={privacyMode === 'hmac' ? 'text-[#1c1814] dark:text-[#e4e4e7] truncate' : 'text-[#6b6257] dark:text-[#71717a] italic'}>
                            {privacyMode === 'hmac' ? '203.0.xxx.0/24' : t.privacyBento.pipeline.omitted}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-4 py-1 border-b border-[#1c1814]/[0.06] dark:border-white/[0.05]">
                          <dt className="text-[#6b6257] dark:text-[#8e8e93]">user_hash</dt>
                          <dd className={privacyMode === 'hmac' ? 'text-[#1c1814] dark:text-[#e4e4e7] truncate' : 'text-[#6b6257] dark:text-[#71717a] italic'}>
                            {privacyMode === 'hmac' ? 'hmac_sha256(9f4a...c81e)' : t.privacyBento.pipeline.omitted}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-4 py-1">
                          <dt className="text-[#6b6257] dark:text-[#8e8e93]">device_hash</dt>
                          <dd className={privacyMode === 'hmac' ? 'text-[#1c1814] dark:text-[#e4e4e7] truncate' : 'text-[#6b6257] dark:text-[#71717a] italic'}>
                            {privacyMode === 'hmac' ? 'hmac_sha256(3b1d...72a0)' : t.privacyBento.pipeline.omitted}
                          </dd>
                        </div>
                      </dl>
                    </div>
                    <p key={`status-${privacyMode}`} className="landing-value-swap pt-2 border-t border-[#1c1814]/[0.06] dark:border-white/[0.05] font-mono text-[11px] text-[#574f45] dark:text-[#a1a1aa]">
                      {privacyMode === 'hmac'
                        ? t.privacyBento.pipeline.hmacStatus
                        : t.privacyBento.pipeline.zeroStatus}
                    </p>
                  </div>
                </div>
              </div>

              {/* Bottom Row: 3 Flush Columns */}
              <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#1c1814]/10 dark:divide-white/[0.06]">
                {t.privacyBento.cards.map((card, idx) => {
                  const PillarIcon = idx === 0 ? EyeOff : idx === 1 ? KeyRound : ShieldCheck;
                  return (
                    <article key={card.tag} className="p-6 sm:p-7 space-y-3">
                      <div className="flex items-center gap-2 text-[#6b6257] dark:text-[#8e8e93]">
                        <PillarIcon className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                        <span className="font-mono text-[11px]">
                          {card.tag}
                        </span>
                      </div>
                      <h3 className="font-sans font-semibold text-base sm:text-lg tracking-[-0.02em] text-[#1c1814] dark:text-[#f3ede2]">
                        {card.title}
                      </h3>
                      <p className="text-sm text-[#574f45] dark:text-[#b8afa2] leading-relaxed">
                        {card.description}
                      </p>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Native Animated FAQ Accordion + Bottom CTA */}
        <section id="faq" className="scroll-mt-16 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#f3efe9] dark:bg-[#141312]">
          <div data-reveal-section className="landing-reveal max-w-6xl mx-auto px-6 py-24 sm:py-28 space-y-16">
            <div className="space-y-6">
              <h2 className="landing-section-title font-sans font-semibold text-[#1c1814] dark:text-[#f3ede2]">
                {t.faq.heading}
              </h2>

              <div className="divide-y divide-[#1c1814]/10 dark:divide-[#f3ede2]/10 border-y border-[#1c1814]/10 dark:border-[#f3ede2]/10">
                {t.faq.items.map((item, idx) => {
                  const isOpen = openFaqIndices.has(idx);
                  const btnId = `${faqBaseId}-btn-${idx}`;
                  const panelId = `${faqBaseId}-panel-${idx}`;
                  return (
                    <div key={item.q} className="py-5">
                      <button
                        id={btnId}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleFaq(idx)}
                        className="w-full flex items-center justify-between gap-4 text-left text-sm sm:text-base font-medium text-[#1c1814] dark:text-[#f3ede2] rounded-lg cursor-pointer"
                      >
                        <span>{item.q}</span>
                        <ChevronDown
                          data-open={isOpen}
                          className="landing-faq-chevron w-4 h-4 text-[#6b6257] dark:text-[#948b7e] shrink-0"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      </button>
                      <div
                        id={panelId}
                        role="region"
                        aria-labelledby={btnId}
                        aria-hidden={!isOpen}
                        data-open={isOpen}
                        className="landing-faq-panel"
                      >
                        <div className="overflow-hidden">
                          <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2] pt-3 pr-6">
                            {item.a}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="landing-cta-glow landing-glass-stage rounded-2xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#ffffff] dark:bg-[#1c1b19] p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
              <div className="space-y-1.5">
                <h2 className="font-sans font-semibold text-xl sm:text-2xl tracking-[-0.025em] text-[#1c1814] dark:text-[#f3ede2]">
                  {t.steps.ctaTitle}
                </h2>
                <p className="text-sm text-[#574f45] dark:text-[#b8afa2]">
                  {t.steps.ctaSubtitle}
                </p>
              </div>
              <a
                href="/dashboard"
                onMouseEnter={preloadDashboard}
                onFocus={preloadDashboard}
                className="inline-flex items-center justify-center gap-2 min-h-11 px-5 py-2.5 rounded-full bg-[#1c1814] dark:bg-[#f3ede2] hover:bg-[#312a22] dark:hover:bg-white text-[#faf8f5] dark:text-[#0e0d0c] text-sm font-medium shrink-0 transition-colors"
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
