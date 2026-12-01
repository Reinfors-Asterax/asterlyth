import React from 'react';
import { LanguageSwitcher } from './LanguageSwitcher';
import { BrandLogo } from './BrandLogo';

export function SiteFooter({ lang, setLang, t }) {
  const f = t.footer;

  return (
    <footer className="bg-[#141210] text-[#b8afa2] border-t border-[#f3ede2]/10">
      <div className="max-w-5xl mx-auto px-6 py-14 space-y-12">
        {/* Top Row: Brand + Dashboard CTA */}
        <div className="flex items-center justify-between gap-4">
          <a
            href="/"
            className="inline-flex items-center gap-2.5 text-[#f3ede2] font-medium tracking-tight rounded-[6px]"
          >
            <BrandLogo size="md" />
            <span className="text-base font-medium">Asterlyth</span>
          </a>

          <a
            href="/dashboard"
            className="inline-flex items-center min-h-10 px-4 py-2 rounded-[8px] bg-[#f3ede2] hover:bg-white text-[#141210] text-sm font-medium transition-colors"
          >
            {f.dashboard}
          </a>
        </div>

        {/* Multi-column Link Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 text-sm">
          <div className="space-y-3">
            <h2 className="text-xs font-mono text-[#948b7e]">{f.columns.gettingStarted}</h2>
            <ul className="space-y-2.5">
              <li><a href="/dashboard" className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors">{f.links.createAccount}</a></li>
              <li><a href="/dashboard" className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors">{f.links.signIn}</a></li>
              <li><a href="/#features" className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors">{f.links.features}</a></li>
              <li><a href="/#how-it-works" className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors">{f.links.howItWorks}</a></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-mono text-[#948b7e]">{f.columns.developers}</h2>
            <ul className="space-y-2.5">
              <li><a href="/#quickstart" className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors">{f.links.sdkIntegration}</a></li>
              <li><a href="/#quickstart" className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors">{f.links.restApi}</a></li>
              <li><a href="/dashboard" className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors">{f.links.hostedVerify}</a></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-mono text-[#948b7e]">{f.columns.legal}</h2>
            <ul className="space-y-2.5">
              <li><a href="/privacy" className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors">{f.links.privacyPolicy}</a></li>
              <li><a href="/terms" className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors">{f.links.termsOfService}</a></li>
              <li><a href="/privacy#data-protection" className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors">{f.links.dataProtection}</a></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-mono text-[#948b7e]">{f.columns.resources}</h2>
            <ul className="space-y-2.5">
              <li><a href="/#quickstart" className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors">{f.links.quickStart}</a></li>
              <li><a href="/health" className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors">{f.links.status}</a></li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal + Language Bar */}
        <div className="pt-6 border-t border-[#f3ede2]/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-[#948b7e]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span>© {new Date().getFullYear()} {f.copyright}</span>
            <a href="/privacy" className="hover:text-[#f3ede2] transition-colors">{f.links.privacyPolicy}</a>
            <a href="/terms" className="hover:text-[#f3ede2] transition-colors">{f.links.termsOfService}</a>
          </div>

          <LanguageSwitcher
            lang={lang}
            setLang={setLang}
            label={f.languageLabel}
            placement="up"
            align="right"
            forceDark
            className="shrink-0"
          />
        </div>
      </div>
    </footer>
  );
}
