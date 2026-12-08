import React from "react";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { BrandLogo } from "./BrandLogo";

const DISCORD_INVITE_URL = import.meta.env.VITE_DISCORD_INVITE_URL || 'https://discord.gg/76xB7SWkPA';

export function SiteFooter({ lang, setLang, t }) {
  const f = t.footer;

  return (
    <footer className="bg-[#141210] text-[#b8afa2] border-t border-[#f3ede2]/10">
      <div className="max-w-5xl mx-auto px-6 py-14 space-y-12">
        {/* Top Row: Brand + Dashboard CTA */}
        <div className="flex items-center justify-between gap-4">
          <a
            href="/"
            className="inline-flex items-center gap-2.5 text-[#f3ede2] font-medium tracking-tight rounded-md"
          >
            <BrandLogo size="md" />
            <span className="text-base font-medium">Asterlyth</span>
          </a>

          <a
            href="/dashboard"
            className="inline-flex items-center min-h-10 px-4 py-2 rounded-lg bg-[#f3ede2] hover:bg-white text-[#141210] text-sm font-medium transition-colors"
          >
            {f.dashboard}
          </a>
        </div>

        {/* Multi-column Link Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 text-sm">
          <div className="space-y-3">
            <h2 className="text-xs font-mono text-[#948b7e]">
              {f.columns.gettingStarted}
            </h2>
            <ul className="space-y-2.5">
              <li>
                <a
                  href="/dashboard"
                  className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors"
                >
                  {f.links.createAccount}
                </a>
              </li>
              <li>
                <a
                  href="/dashboard"
                  className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors"
                >
                  {f.links.signIn}
                </a>
              </li>
              <li>
                <a
                  href="/#features"
                  className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors"
                >
                  {f.links.features}
                </a>
              </li>
              <li>
                <a
                  href="/#how-it-works"
                  className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors"
                >
                  {f.links.howItWorks}
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-mono text-[#948b7e]">
              {f.columns.developers}
            </h2>
            <ul className="space-y-2.5">
              <li>
                <a
                  href="/docs"
                  className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors"
                >
                  {f.links.docs || 'Documentation'}
                </a>
              </li>
              <li>
                <a
                  href="/docs#api-reference"
                  className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors"
                >
                  {f.links.restApi}
                </a>
              </li>
              <li>
                <a
                  href="/security"
                  className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors"
                >
                  {f.links.security || 'Security'}
                </a>
              </li>
              <li>
                <a
                  href="/dashboard"
                  className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors"
                >
                  {f.links.hostedVerify}
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-mono text-[#948b7e]">
              {f.columns.legal}
            </h2>
            <ul className="space-y-2.5">
              <li>
                <a
                  href="/privacy"
                  className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors"
                >
                  {f.links.privacyPolicy}
                </a>
              </li>
              <li>
                <a
                  href="/terms"
                  className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors"
                >
                  {f.links.termsOfService}
                </a>
              </li>
              <li>
                <a
                  href="/privacy#data-protection"
                  className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors"
                >
                  {f.links.dataProtection}
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-mono text-[#948b7e]">
              {f.columns.resources}
            </h2>
            <ul className="space-y-2.5">
              <li>
                <a
                  href="/#quickstart"
                  className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors"
                >
                  {f.links.quickStart}
                </a>
              </li>
              <li>
                <a
                  href="/health"
                  className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors"
                >
                  {f.links.status}
                </a>
              </li>
              <li>
                <a
                  href={DISCORD_INVITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#d6cfc4] hover:text-[#f3ede2] transition-colors"
                >
                  {f.links.discord}
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal + Language Bar */}
        <div className="pt-6 border-t border-[#f3ede2]/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-[#948b7e]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span>
              © {new Date().getFullYear()} {f.copyright}
            </span>
            <a
              href="/docs"
              className="hover:text-[#f3ede2] transition-colors"
            >
              {f.links.docs || 'Docs'}
            </a>
            <a
              href="/security"
              className="hover:text-[#f3ede2] transition-colors"
            >
              {f.links.security || 'Security'}
            </a>
            <a
              href="/privacy"
              className="hover:text-[#f3ede2] transition-colors"
            >
              {f.links.privacyPolicy}
            </a>
            <a href="/terms" className="hover:text-[#f3ede2] transition-colors">
              {f.links.termsOfService}
            </a>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={f.links.discord}
              title={f.links.discord}
              className="inline-flex items-center justify-center w-8 h-8 rounded-md text-[#948b7e] hover:text-[#f3ede2] transition-colors"
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
              </svg>
            </a>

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
      </div>
    </footer>
  );
}
