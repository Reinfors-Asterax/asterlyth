import React from 'react';
import { Cpu, Database, KeyRound, Lock, Network, ShieldCheck } from 'lucide-react';
import { EditorialShell } from '../components/editorial/EditorialShell';
import { CodeBlock } from '../components/editorial/CodeBlock';

const SECURITY_SECTIONS = [
  { id: 'edge-transport', label: 'Edge & Transport' },
  { id: 'browser-anti-replay', label: 'Integrity & Anti-Replay' },
  { id: 'credentials-isolation', label: 'Cryptography & Access' },
  { id: 'data-minimization', label: 'Data & Deletion' }
];

const SECURITY_HEADERS_SNIPPET = `Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`;

export default function SecurityPage() {
  return (
    <EditorialShell
      activePage="security"
      eyebrow="SECURITY · PRIVACY"
      title="Security Controls"
      intro="How Asterlyth protects traffic, tokens, credentials, and user data."
      sections={SECURITY_SECTIONS}
    >
      <section
        aria-label="Security controls summary"
        className="ast-legal-enter-delay-1 max-w-[68ch] rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#1c1916] p-5 space-y-3"
      >
        <div className="flex items-center gap-2 text-xs font-mono text-[#156946] dark:text-[#4cc38a]">
          <ShieldCheck className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Core Guarantees</span>
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
          <div className="space-y-0.5">
            <dt className="font-semibold text-[#1c1814] dark:text-[#f3ede2]">Transport &amp; Edge</dt>
            <dd className="text-[#574f45] dark:text-[#b8afa2]">
              HTTPS with HSTS, strict CSP, and signed edge auth.
            </dd>
          </div>
          <div className="space-y-0.5">
            <dt className="font-semibold text-[#1c1814] dark:text-[#f3ede2]">Replay Defense</dt>
            <dd className="text-[#574f45] dark:text-[#b8afa2]">
              Single-use tokens, Origin allowlists, and <code className="font-mono">explicitAction</code> binding.
            </dd>
          </div>
          <div className="space-y-0.5">
            <dt className="font-semibold text-[#1c1814] dark:text-[#f3ede2]">Cryptography</dt>
            <dd className="text-[#574f45] dark:text-[#b8afa2]">
              Hashed keys and passwords with constant-time checks.
            </dd>
          </div>
          <div className="space-y-0.5">
            <dt className="font-semibold text-[#1c1814] dark:text-[#f3ede2]">Privacy</dt>
            <dd className="text-[#574f45] dark:text-[#b8afa2]">
              Zero ad trackers, no data sales, one-click deletion.
            </dd>
          </div>
        </dl>
      </section>

      <div className="ast-legal-enter-delay-2 max-w-[68ch]">
        {/* Section 1: Edge & Transport */}
        <section id="edge-transport" tabIndex={-1} className="pb-10 space-y-5 scroll-mt-28 focus:outline-none">
          <div className="inline-flex items-center gap-2 font-mono text-xs text-[#156946] dark:text-[#4cc38a]">
            <Network className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Transport</span>
          </div>
          <h2 className="font-serif font-normal text-2xl sm:text-[1.75rem] leading-[1.2] text-[#1c1814] dark:text-[#f3ede2]">
            1. Edge &amp; Transport
          </h2>

          <ul className="space-y-2.5 pl-5 list-disc marker:text-[#156946] dark:marker:text-[#4cc38a] text-sm sm:text-base leading-7 text-[#574f45] dark:text-[#b8afa2]">
            <li>All production traffic requires modern encrypted HTTPS with HSTS.</li>
            <li>HTML routes enforce strict Content-Security-Policy, <code className="font-mono text-xs">X-Frame-Options: DENY</code>, and <code className="font-mono text-xs">no-referrer</code>.</li>
            <li>Edge-to-origin requests carry cryptographic authentication verified in constant time.</li>
          </ul>

          <CodeBlock
            code={SECURITY_HEADERS_SNIPPET}
            label="HTTP Security Headers"
            copyLabel="Copy baseline HTTP security headers"
          />
        </section>

        {/* Section 2: Integrity & Anti-Replay */}
        <section
          id="browser-anti-replay"
          tabIndex={-1}
          className="py-10 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 space-y-5 scroll-mt-28 focus:outline-none"
        >
          <div className="inline-flex items-center gap-2 font-mono text-xs text-[#156946] dark:text-[#4cc38a]">
            <Cpu className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Integrity</span>
          </div>
          <h2 className="font-serif font-normal text-2xl sm:text-[1.75rem] leading-[1.2] text-[#1c1814] dark:text-[#f3ede2]">
            2. Integrity &amp; Anti-Replay
          </h2>

          <ul className="space-y-2.5 pl-5 list-disc marker:text-[#156946] dark:marker:text-[#4cc38a] text-sm sm:text-base leading-7 text-[#574f45] dark:text-[#b8afa2]">
            <li>Multi-signal browser checks catch automated bots without image puzzles.</li>
            <li>Zero third-party ad pixels or cross-site tracking cookies.</li>
            <li>Verification tokens are single-use and invalidated on first check.</li>
            <li>Strict <code className="font-mono text-xs">Origin</code> allowlists and <code className="font-mono text-xs">explicitAction</code> prevent cross-site token replay.</li>
          </ul>
        </section>

        {/* Section 3: Cryptography & Access */}
        <section
          id="credentials-isolation"
          tabIndex={-1}
          className="py-10 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 space-y-5 scroll-mt-28 focus:outline-none"
        >
          <div className="inline-flex items-center gap-2 font-mono text-xs text-[#156946] dark:text-[#4cc38a]">
            <KeyRound className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Cryptography</span>
          </div>
          <h2 className="font-serif font-normal text-2xl sm:text-[1.75rem] leading-[1.2] text-[#1c1814] dark:text-[#f3ede2]">
            3. Cryptography &amp; Access
          </h2>

          <ul className="space-y-2.5 pl-5 list-disc marker:text-[#156946] dark:marker:text-[#4cc38a] text-sm sm:text-base leading-7 text-[#574f45] dark:text-[#b8afa2]">
            <li>Passwords and secret tokens are hashed, never stored in plaintext.</li>
            <li>Keys, tokens, and webhooks verify with constant-time comparisons.</li>
            <li>Workspaces stay isolated with role-based permissions and scoped API keys.</li>
            <li>Keyed rate limiters protect every public and auth endpoint.</li>
          </ul>
        </section>

        {/* Section 4: Data & Deletion */}
        <section
          id="data-minimization"
          tabIndex={-1}
          className="pt-10 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 space-y-5 scroll-mt-28 focus:outline-none"
        >
          <div className="inline-flex items-center gap-2 font-mono text-xs text-[#156946] dark:text-[#4cc38a]">
            <Database className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Privacy</span>
          </div>
          <h2 className="font-serif font-normal text-2xl sm:text-[1.75rem] leading-[1.2] text-[#1c1814] dark:text-[#f3ede2]">
            4. Data &amp; Deletion
          </h2>

          <div
            tabIndex={0}
            role="region"
            aria-label="Metadata handling summary table"
            className="table-wrapper rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#1c1916]"
          >
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#f3ede3] dark:bg-[#211e1a] text-[#1c1814] dark:text-[#f3ede2]">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">Data</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Policy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1c1814]/10 dark:divide-[#f3ede2]/10 text-[#574f45] dark:text-[#b8afa2]">
                <tr>
                  <th scope="row" className="px-4 py-2.5 font-medium text-[#1c1814] dark:text-[#f3ede2] whitespace-nowrap bg-[#fffdf9] dark:bg-[#1c1916]">
                    IPs
                  </th>
                  <td className="px-4 py-2.5">Masked by default, or omitted in Zero-Retention mode.</td>
                </tr>
                <tr>
                  <th scope="row" className="px-4 py-2.5 font-medium text-[#1c1814] dark:text-[#f3ede2] whitespace-nowrap bg-[#fffdf9] dark:bg-[#1c1916]">
                    IDs
                  </th>
                  <td className="px-4 py-2.5">Pseudonymized per workspace; optional client-side blinding.</td>
                </tr>
                <tr>
                  <th scope="row" className="px-4 py-2.5 font-medium text-[#1c1814] dark:text-[#f3ede2] whitespace-nowrap bg-[#fffdf9] dark:bg-[#1c1916]">
                    Sharing
                  </th>
                  <td className="px-4 py-2.5">Never sold or shared with ad networks or brokers.</td>
                </tr>
                <tr>
                  <th scope="row" className="px-4 py-2.5 font-medium text-[#1c1814] dark:text-[#f3ede2] whitespace-nowrap bg-[#fffdf9] dark:bg-[#1c1916]">
                    Deletion
                  </th>
                  <td className="px-4 py-2.5">One-click workspace deletion and per-user record erasure.</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="text-sm leading-7 text-[#574f45] dark:text-[#b8afa2]">
            Security or privacy reports:{' '}
            <a href="mailto:support@asterax.xyz" className="font-mono text-xs text-[#156946] dark:text-[#4cc38a] underline underline-offset-2">
              support@asterax.xyz
            </a>
          </p>

          <div className="rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#1c1916] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#156946] dark:text-[#4cc38a]">
                <Lock className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Quickstart</span>
              </div>
              <p className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
                Add the widget and verify tokens in 3 minutes.
              </p>
            </div>
            <a
              href="/docs"
              className="shrink-0 inline-flex items-center justify-center min-h-9 px-4 py-2 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] text-xs font-medium hover:bg-[#312a22] dark:hover:bg-white transition-colors"
            >
              Developer Docs &rarr;
            </a>
          </div>
        </section>
      </div>
    </EditorialShell>
  );
}
