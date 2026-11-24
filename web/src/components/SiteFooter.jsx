import React from 'react';
import { Globe, Shield } from 'lucide-react';
import { LANGUAGES } from '../lib/i18n';

export function SiteFooter({ lang, setLang, t }) {
  const f = t.footer;

  return (
    <footer className="bg-zinc-950 text-zinc-300 border-t-2 border-emerald-500/80">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
        {/* Top Row: Brand + Dashboard CTA (Cloudflare style) */}
        <div className="flex items-center justify-between gap-4">
          <a
            href="/"
            className="inline-flex items-center gap-2.5 text-white font-semibold tracking-tight rounded-md"
          >
            <span className="w-7 h-7 rounded-md bg-emerald-500 text-zinc-950 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="text-sm uppercase tracking-wider font-bold">ASTGAT</span>
          </a>

          <a
            href="/dashboard"
            className="inline-flex items-center px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold transition-colors"
          >
            {f.dashboard}
          </a>
        </div>

        {/* Multi-column Link Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 text-xs">
          <div className="space-y-3">
            <h2 className="text-[11px] font-medium text-zinc-500">{f.columns.gettingStarted}</h2>
            <ul className="space-y-2.5">
              <li><a href="/dashboard" className="text-zinc-200 hover:text-white transition-colors">{f.links.createAccount}</a></li>
              <li><a href="/dashboard" className="text-zinc-200 hover:text-white transition-colors">{f.links.signIn}</a></li>
              <li><a href="/#features" className="text-zinc-200 hover:text-white transition-colors">{f.links.features}</a></li>
              <li><a href="/#how-it-works" className="text-zinc-200 hover:text-white transition-colors">{f.links.howItWorks}</a></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-[11px] font-medium text-zinc-500">{f.columns.developers}</h2>
            <ul className="space-y-2.5">
              <li><a href="/#quickstart" className="text-zinc-200 hover:text-white transition-colors">{f.links.sdkIntegration}</a></li>
              <li><a href="/#quickstart" className="text-zinc-200 hover:text-white transition-colors">{f.links.restApi}</a></li>
              <li><a href="/dashboard" className="text-zinc-200 hover:text-white transition-colors">{f.links.hostedVerify}</a></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-[11px] font-medium text-zinc-500">{f.columns.legal}</h2>
            <ul className="space-y-2.5">
              <li><a href="/privacy" className="text-zinc-200 hover:text-white transition-colors">{f.links.privacyPolicy}</a></li>
              <li><a href="/terms" className="text-zinc-200 hover:text-white transition-colors">{f.links.termsOfService}</a></li>
              <li><a href="/privacy#data-protection" className="text-zinc-200 hover:text-white transition-colors">{f.links.dataProtection}</a></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-[11px] font-medium text-zinc-500">{f.columns.resources}</h2>
            <ul className="space-y-2.5">
              <li><a href="/#quickstart" className="text-zinc-200 hover:text-white transition-colors">{f.links.quickStart}</a></li>
              <li><a href="/health" className="text-zinc-200 hover:text-white transition-colors">{f.links.status}</a></li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal + Language Bar */}
        <div className="pt-6 border-t border-zinc-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-zinc-400">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span>© {new Date().getFullYear()} {f.copyright}</span>
            <a href="/privacy" className="hover:text-white transition-colors">{f.links.privacyPolicy}</a>
            <a href="/terms" className="hover:text-white transition-colors">{f.links.termsOfService}</a>
          </div>

          <label className="inline-flex items-center gap-2 text-zinc-300 shrink-0">
            <Globe className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
            <span className="sr-only">{f.languageLabel}</span>
            <select
              aria-label={f.languageLabel}
              value={lang}
              onChange={e => setLang(e.target.value)}
              className="bg-zinc-900 border border-zinc-800 text-zinc-200 text-xs rounded-md px-2.5 py-1.5 cursor-pointer"
            >
              {LANGUAGES.map(item => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </footer>
  );
}
