import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useColorScheme } from '../lib/theme';
import { useLanguage } from '../lib/i18n';
import { SiteFooter } from '../components/SiteFooter';
import { LandingHeader } from '../components/landing/LandingHeader';
import { HeroSection } from '../components/landing/HeroSection';
import { FeaturesSection } from '../components/landing/FeaturesSection';
import { QuickstartSection } from '../components/landing/QuickstartSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { PrivacySection } from '../components/landing/PrivacySection';
import { FaqSection } from '../components/landing/FaqSection';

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
  repeat: 'vtk_live_7b3e1d0a',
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
  const [stats, setStats] = useState({ total: 0, passed: 0, review: 0, blocked: 0 });
  const [telemetryTick, setTelemetryTick] = useState({ total: 0, passed: 0, review: 0, blocked: 0 });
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
    void runScenarioCheck('normal', { countTelemetry: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
          total: Number(data.totalVerifications || 0),
          passed: Number(data.passedVerifications || 0),
          review: Number(data.reviewVerifications || 0),
          blocked: Number(data.blockedVerifications ?? data.blockedCount ?? 0)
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

  async function runScenarioCheck(targetId = demoScenario, { countTelemetry = true } = {}) {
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
    if (countTelemetry) {
      const bucket =
        targetScenario.status === 'blocked'
          ? 'blocked'
          : targetScenario.status === 'review'
            ? 'review'
            : 'passed';
      setStats(prev => ({
        ...prev,
        total: prev.total + 1,
        [bucket]: prev[bucket] + 1
      }));
      setTelemetryTick(prev => ({
        ...prev,
        total: prev.total + 1,
        [bucket]: prev[bucket] + 1
      }));
    }
  }

  async function handleDemoVerify(event) {
    if (!event.isTrusted || demoState === 'checking') return;
    await runScenarioCheck(demoScenario, { countTelemetry: true });
  }

  async function handleScenarioSelect(nextId) {
    if (demoState === 'checking') return;
    setDemoScenario(nextId);
    await runScenarioCheck(nextId, { countTelemetry: true });
  }

  function handleResetDemo() {
    setDemoState('idle');
    setDemoMeta(null);
    scoreFromRef.current = 0;
    setDisplayRiskScore(0);
    setDisplayToken(SCENARIO_TOKENS[demoScenario] || SCENARIO_TOKENS.normal);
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
      <LandingHeader
        lang={lang}
        setLang={setLang}
        theme={theme}
        toggleTheme={toggleTheme}
        t={t}
        preloadDashboard={preloadDashboard}
      />

      <main ref={mainRef} className="flex-1">
        <HeroSection
          lang={lang}
          t={t}
          heroEntered={heroEntered}
          heroTitle={heroTitle}
          heroTokens={heroTokens}
          charIndex={charIndex}
          preloadDashboard={preloadDashboard}
          numberFormatter={numberFormatter}
          stats={stats}
          telemetryTick={telemetryTick}
          handleStagePointerMove={handleStagePointerMove}
          demoState={demoState}
          demoScenario={demoScenario}
          activeScenario={activeScenario}
          demoMeta={demoMeta}
          displayRiskScore={displayRiskScore}
          displayToken={displayToken}
          onResetDemo={handleResetDemo}
          onScenarioSelect={handleScenarioSelect}
          onDemoVerify={handleDemoVerify}
        />

        <HowItWorksSection t={t} handleStagePointerMove={handleStagePointerMove} />

        <FeaturesSection t={t} />

        <QuickstartSection
          t={t}
          sdkTab={sdkTab}
          setSdkTab={setSdkTab}
          activeSnippet={activeSnippet}
          copied={copied}
          onCopy={handleCopy}
        />

        <PrivacySection
          t={t}
          privacyMode={privacyMode}
          setPrivacyMode={setPrivacyMode}
          handleStagePointerMove={handleStagePointerMove}
        />

        <FaqSection
          t={t}
          openFaqIndices={openFaqIndices}
          toggleFaq={toggleFaq}
        />

        <section className="border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf8f5] dark:bg-[#0e0d0c]">
          <div data-reveal-section className="landing-reveal max-w-6xl mx-auto px-6 py-20 sm:py-24">
            <div className="landing-cta-glow landing-glass-stage rounded-2xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#ffffff] dark:bg-[#1c1b19] p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
              <div className="space-y-1.5 max-w-xl">
                <h2 className="font-sans font-semibold text-xl sm:text-2xl tracking-tight text-[#1c1814] dark:text-[#f3ede2]">
                  {t.steps.ctaTitle}
                </h2>
                <p className="text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2]">
                  {t.steps.ctaSubtitle}
                </p>
              </div>
              <a
                href="/dashboard"
                onMouseEnter={preloadDashboard}
                onFocus={preloadDashboard}
                className="group inline-flex items-center justify-center gap-2 min-h-11 px-5 py-2.5 rounded-full bg-[#1c1814] dark:bg-[#f3ede2] hover:bg-[#312a22] dark:hover:bg-white active:scale-[0.98] text-[#faf8f5] dark:text-[#0e0d0c] text-sm font-medium shrink-0 transition-[background-color,transform] duration-150"
              >
                {t.nav.openDashboard}
                <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" strokeWidth={1.5} aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter lang={lang} setLang={setLang} t={t} />
    </div>
  );
}
