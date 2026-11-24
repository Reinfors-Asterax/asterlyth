import React, { useId, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Cpu,
  Fingerprint,
  GlobeLock,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  Terminal
} from 'lucide-react';
import { useColorScheme } from '../lib/theme';

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Browser Integrity & Anti-Tamper',
    description:
      'Validates Canvas stability, WebGL renderer, AudioContext, WebAssembly, font profile, and native API integrity.'
  },
  {
    icon: Cpu,
    title: 'Anti-Bot Proof-of-Work',
    description:
      'Configurable SHA-256 CPU challenge with optional Cloudflare Turnstile verification before form submission.'
  },
  {
    icon: Fingerprint,
    title: 'Multi-Account / Alt Detection',
    description:
      'Scores device fingerprints, signed server cookies, hardware hashes, and IP history per website project.'
  },
  {
    icon: GlobeLock,
    title: 'Offline VPN, Proxy & Tor',
    description:
      'Instant local MaxMind MMDB lookups for VPNs, proxies, Tor exits, and datacenter ASNs with zero third-party latency.'
  }
];

const STEPS = [
  {
    step: '01',
    title: 'Create a project',
    description: 'Generate an isolated Site Key, API Key, and custom risk scoring weights in the dashboard.'
  },
  {
    step: '02',
    title: 'Drop in the widget',
    description: 'Add one script tag inside your login or signup form to collect hardware and PoW signals automatically.'
  },
  {
    step: '03',
    title: 'Verify & enforce',
    description: 'Call siteVerify on your backend and allow, challenge with 2FA, or block based on the returned risk score.'
  }
];

const SNIPPET = `// Backend: verify form token on login or signup
const check = await astgat.siteVerify({
  token: req.body['astgat-token'],
  userId: user.id
});

if (check.status === 'blocked') {
  throw new Error('Verification blocked');
}`;

export default function LandingPage() {
  const { theme, toggleTheme } = useColorScheme();
  const [copied, setCopied] = useState(false);
  const menuId = useId();

  function handleCopy() {
    navigator.clipboard?.writeText(SNIPPET);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="min-h-screen bg-neutral-100 dark:bg-neutral-950 text-neutral-800 dark:text-neutral-100 flex flex-col">
      {/* Sticky Navigation */}
      <header className="landing-header sticky top-0 z-30 border-b border-neutral-200/80 dark:border-neutral-800/80 bg-neutral-100/85 dark:bg-neutral-950/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-4">
          <a
            href="/"
            aria-current="page"
            className="inline-flex items-center gap-2.5 text-neutral-900 dark:text-neutral-100 font-bold tracking-tight rounded-lg"
          >
            <span className="w-8 h-8 rounded-lg bg-neutral-900 dark:bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="text-sm">ASTGAT</span>
          </a>

          <nav aria-label="Primary" className="flex items-center gap-2">
            <button
              type="button"
              {...({ popovertarget: menuId, popovertargetaction: 'toggle' })}
              aria-controls={menuId}
              className="landing-menu-trigger md:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-xs font-semibold text-neutral-700 dark:text-neutral-200 cursor-pointer"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
              <span>Menu</span>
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
                  className="block px-3 py-2 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-neutral-800/70 transition-colors"
                >
                  Features
                </a>
              </li>
              <li>
                <a
                  href="#how-it-works"
                  onClick={() => document.getElementById(menuId)?.hidePopover?.()}
                  className="block px-3 py-2 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-neutral-800/70 transition-colors"
                >
                  How it works
                </a>
              </li>
              <li>
                <a
                  href="#quickstart"
                  onClick={() => document.getElementById(menuId)?.hidePopover?.()}
                  className="block px-3 py-2 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-neutral-800/70 transition-colors"
                >
                  Quick Start
                </a>
              </li>
              <li className="md:hidden pt-2 mt-2 border-t border-neutral-200 dark:border-neutral-800">
                <a
                  href="/dashboard"
                  className="flex items-center justify-center gap-1.5 w-full px-3.5 py-2 rounded-lg bg-neutral-900 dark:bg-emerald-600 text-white text-xs font-semibold"
                >
                  Open Dashboard
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <a
              href="/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-neutral-900 dark:bg-emerald-600 hover:bg-neutral-800 dark:hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              Open Dashboard
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 sm:pt-24 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <p className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-700 dark:text-neutral-300 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
                Self-hosted Anti-Alt &amp; VPN Verification
              </p>

              <h1 className="landing-hero-title font-bold tracking-tight text-neutral-900 dark:text-neutral-50">
                Stop alt accounts, bots, and VPN abuse before signup.
              </h1>

              <p className="landing-prose text-base text-neutral-600 dark:text-neutral-300">
                ASTGAT combines browser integrity checks, SHA-256 Proof-of-Work, hardware fingerprinting,
                and offline VPN/Proxy/Tor detection behind one lightweight SDK and API.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="/dashboard"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-neutral-900 dark:bg-emerald-600 hover:bg-neutral-800 dark:hover:bg-emerald-500 text-white text-sm font-semibold shadow-sm transition-colors"
                >
                  Get Started
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>
                <a
                  href="#quickstart"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-100 text-sm font-semibold transition-colors"
                >
                  <Terminal className="w-4 h-4" aria-hidden="true" />
                  View SDK Snippet
                </a>
              </div>

              <dl className="grid grid-cols-3 gap-4 pt-6 border-t border-neutral-200/80 dark:border-neutral-800/80 max-w-lg">
                <div>
                  <dt className="text-xs text-neutral-500 dark:text-neutral-400">IP Lookup</dt>
                  <dd className="text-sm font-bold text-neutral-900 dark:text-neutral-100 mt-0.5">Offline MMDB</dd>
                </div>
                <div>
                  <dt className="text-xs text-neutral-500 dark:text-neutral-400">Scoring</dt>
                  <dd className="text-sm font-bold text-neutral-900 dark:text-neutral-100 mt-0.5 tabular-nums">0–100 Risk</dd>
                </div>
                <div>
                  <dt className="text-xs text-neutral-500 dark:text-neutral-400">Privacy</dt>
                  <dd className="text-sm font-bold text-neutral-900 dark:text-neutral-100 mt-0.5">GDPR Ready</dd>
                </div>
              </dl>
            </div>

            {/* Code Preview Card */}
            <div id="quickstart" className="lg:col-span-5 scroll-mt-24">
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 shadow-md overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/80">
                  <div className="flex items-center gap-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    <Terminal className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span>server.js</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="p-5 bg-neutral-900 dark:bg-neutral-950 text-neutral-100 text-xs overflow-x-auto leading-relaxed font-mono">
                  <code>{SNIPPET}</code>
                </pre>
                <div className="px-5 py-3.5 border-t border-neutral-200/80 dark:border-neutral-800 flex items-center justify-between gap-3 text-xs">
                  <span className="text-neutral-500 dark:text-neutral-400">Returns</span>
                  <div className="flex items-center gap-1.5 font-mono font-semibold">
                    <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">passed</span>
                    <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">review</span>
                    <span className="px-2 py-0.5 rounded bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300">blocked</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-20 border-t border-neutral-200/80 dark:border-neutral-800/80 bg-white/60 dark:bg-neutral-900/40">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
            <div className="space-y-2">
              <h2 className="landing-section-title font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
                Built for practical fraud defense
              </h2>
              <p className="landing-prose text-sm text-neutral-600 dark:text-neutral-400">
                Four layered signals work together per website so you can tune strictness without hurting genuine users.
              </p>
            </div>

            <div className="landing-card-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {FEATURES.map(item => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.title}
                    className="landing-card bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-xs p-5"
                  >
                    <div className="w-9 h-9 rounded-lg bg-neutral-900 dark:bg-emerald-600/15 text-white dark:text-emerald-400 flex items-center justify-center">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                      {item.title}
                    </h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      {item.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-20 border-t border-neutral-200/80 dark:border-neutral-800/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
            <div className="space-y-2">
              <h2 className="landing-section-title font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
                Integrate in three steps
              </h2>
              <p className="landing-prose text-sm text-neutral-600 dark:text-neutral-400">
                Works with any form or redirect flow—no external SaaS lock-in required.
              </p>
            </div>

            <ol className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {STEPS.map(item => (
                <li
                  key={item.step}
                  className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-xs p-5 space-y-2.5"
                >
                  <span className="inline-block text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {item.step}
                  </span>
                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    {item.title}
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {item.description}
                  </p>
                </li>
              ))}
            </ol>

            {/* Bottom CTA */}
            <div className="rounded-2xl bg-neutral-900 dark:bg-neutral-900 border border-neutral-800 p-7 sm:p-9 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-white">Ready to protect your forms?</h2>
                <p className="landing-prose text-xs sm:text-sm text-neutral-300">
                  Open the developer dashboard to create your first website project and API key.
                </p>
              </div>
              <a
                href="/dashboard"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-sm font-semibold shrink-0 transition-colors"
              >
                Open Dashboard
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-neutral-200/80 dark:border-neutral-800/80 py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-500 dark:text-neutral-400">
          <span>ASTGAT Security Cloud • Data Minimized, Zero Ad Tracking</span>
          <div className="flex items-center gap-4">
            <a href="/dashboard" className="hover:text-neutral-900 dark:hover:text-neutral-100">Dashboard</a>
            <a href="/health" className="hover:text-neutral-900 dark:hover:text-neutral-100">API Health</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
