import React, { useId, useRef, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, Globe, Lock, ShieldCheck, Terminal } from 'lucide-react';
import { EditorialShell } from '../components/editorial/EditorialShell';
import { CodeBlock } from '../components/editorial/CodeBlock';

const DOCS_SECTIONS = [
  { id: 'quickstart', label: '3-Minute Quickstart' },
  { id: 'api-reference', label: 'Verification API' },
  { id: 'fail-open', label: 'Fail-Open & Timeouts' },
  { id: 'action-origin', label: 'Actions & Origins' }
];

const STEP1_TABS = [
  { id: 'html', label: 'HTML / Vanilla JS' },
  { id: 'react', label: 'React / Next.js' },
  { id: 'node', label: 'Node.js / Express' }
];

const STEP1_SNIPPETS = {
  html: {
    filename: 'signup.html',
    label: 'HTML / Vanilla JS',
    code: `<script src="https://asterlyth.asterax.xyz/sdk/asterlyth.js" defer></script>

<!-- Option A: Drop-in Form Guard (injects asterlyth_token on submit) -->
<form
  action="/api/signup"
  method="POST"
  data-asterlyth-protect
  data-site-key="asterlyth_pk_your_site_key"
  data-base-url="https://asterlyth.asterax.xyz"
  data-asterlyth-action="register"
>
  <input type="email" name="email" required />
  <button type="submit">Create Account</button>
</form>

<!-- Option B: Embedded Widget (injects asterlyth-token) -->
<div
  class="asterlyth-widget"
  data-sitekey="asterlyth_pk_your_site_key"
  data-baseurl="https://asterlyth.asterax.xyz"
  data-mode="managed"
  data-theme="auto"
></div>`
  },
  react: {
    filename: 'SignupForm.jsx',
    label: 'React / Next.js',
    code: `// Load https://asterlyth.asterax.xyz/sdk/asterlyth.js first
async function handleSignupSubmit(event) {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);

  const check = await window.AsterlythVerify.verify({
    baseUrl: 'https://asterlyth.asterax.xyz',
    siteKey: process.env.NEXT_PUBLIC_ASTERLYTH_SITE_KEY,
    action: 'register' // 'register' | 'login'
  });

  if (!check?.verificationToken || check.result?.status === 'blocked') {
    throw new Error('Verification blocked');
  }

  await fetch('/api/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: formData.get('email'),
      asterlythToken: check.verificationToken
    })
  });
}`
  },
  node: {
    filename: 'routes/signup.js',
    label: 'Node.js / Express',
    code: `import express from 'express';

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.post('/api/signup', async (req, res) => {
  const token =
    req.body.asterlythToken ||
    req.body.asterlyth_token ||
    req.body['asterlyth-token'];

  if (!token) {
    return res.status(400).json({ error: 'Missing verification token' });
  }

  const verifyRes = await fetch('https://asterlyth.asterax.xyz/api/v1/siteverify', {
    method: 'POST',
    headers: {
      Authorization: \`Bearer \${process.env.ASTERLYTH_API_KEY}\`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ token }),
    signal: AbortSignal.timeout(1500)
  });

  const verdict = await verifyRes.json();
  if (!verifyRes.ok || !verdict.valid || verdict.status === 'blocked') {
    return res.status(403).json({ error: 'Signup blocked', reasons: verdict.reasons || [] });
  }

  // verdict.status === 'review' -> prompt for email OTP or 2FA
  return res.status(201).json({ ok: true, riskScore: verdict.riskScore });
});`
  }
};

const STEP2_SNIPPET = `const response = await fetch('https://asterlyth.asterax.xyz/api/v1/siteverify', {
  method: 'POST',
  headers: {
    Authorization: \`Bearer \${process.env.ASTERLYTH_API_KEY}\`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    token: submittedToken,
    userId: user.id // optional
  }),
  signal: AbortSignal.timeout(1500)
});

const data = await response.json();`;

const CURL_SNIPPET = `curl -X POST https://asterlyth.asterax.xyz/api/v1/siteverify \\
  -H "Authorization: Bearer asterlyth_live_your_secret_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "token": "vtk_eyJqdGkiOi...",
    "userId": "user_123"
  }'`;

const RESPONSE_EXAMPLE = `{
  "success": true,
  "valid": true,
  "status": "passed",
  "passed": true,
  "blinded": false,
  "riskScore": 0,
  "flags": {
    "isVpn": false,
    "isAlt": false,
    "isMobile": false
  },
  "reason": "Verification passed.",
  "reasons": [],
  "userId": "usr_8f4c2b91...",
  "result": {
    "sessionId": null,
    "status": "passed",
    "passed": true,
    "riskScore": 0,
    "flags": { "isVpn": false, "isAlt": false, "isMobile": false },
    "completedAt": "2026-12-08T03:15:00.000Z"
  }
}`;

const FAIL_OPEN_SNIPPET = `export async function verifyAsterlythFailOpen(token, userId) {
  if (!token) {
    return { allow: false, status: 'blocked', reason: 'missing_token' };
  }

  try {
    const res = await fetch('https://asterlyth.asterax.xyz/api/v1/siteverify', {
      method: 'POST',
      headers: {
        Authorization: \`Bearer \${process.env.ASTERLYTH_API_KEY}\`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ token, userId }),
      signal: AbortSignal.timeout(1500)
    });

    if (res.status >= 500 || res.status === 429) {
      return { allow: true, status: 'degraded', degraded: true };
    }

    const data = await res.json();
    if (!res.ok || !data.valid) {
      return { allow: false, status: 'blocked', reason: data.error || 'invalid_token' };
    }

    return {
      allow: data.status !== 'blocked',
      passed: Boolean(data.passed),
      status: data.status, // 'passed' | 'review' | 'blocked'
      riskScore: data.riskScore ?? 0,
      reasons: data.reasons || []
    };
  } catch {
    return { allow: true, status: 'degraded', degraded: true };
  }
}`;

export default function DocsPage() {
  const [activeTab, setActiveTab] = useState('html');
  const tabBaseId = useId();
  const tabRefs = useRef([]);
  const activeSnippet = STEP1_SNIPPETS[activeTab] || STEP1_SNIPPETS.html;

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % STEP1_TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + STEP1_TABS.length) % STEP1_TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = STEP1_TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(STEP1_TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <EditorialShell
      activePage="docs"
      eyebrow="API V1 · QUICKSTART"
      title="Quickstart & Verification API"
      intro="Add the widget, then redeem tokens on your backend."
      sections={DOCS_SECTIONS}
    >
      <section
        aria-label="API endpoints summary"
        className="ast-legal-enter-delay-1 max-w-[68ch] rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#1c1916] p-5 space-y-3"
      >
        <div className="flex items-center gap-2 text-xs font-mono text-[#156946] dark:text-[#4cc38a]">
          <BookOpen className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Endpoints &amp; Keys</span>
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
          <div className="space-y-0.5">
            <dt className="font-semibold text-[#1c1814] dark:text-[#f3ede2]">Client Script</dt>
            <dd className="font-mono text-[#574f45] dark:text-[#b8afa2] break-all">
              https://asterlyth.asterax.xyz/sdk/asterlyth.js
            </dd>
          </div>
          <div className="space-y-0.5">
            <dt className="font-semibold text-[#1c1814] dark:text-[#f3ede2]">Verify Endpoint</dt>
            <dd className="font-mono text-[#574f45] dark:text-[#b8afa2] break-all">
              POST https://asterlyth.asterax.xyz/api/v1/siteverify
            </dd>
          </div>
          <div className="space-y-0.5">
            <dt className="font-semibold text-[#1c1814] dark:text-[#f3ede2]">Public Key</dt>
            <dd className="font-mono text-[#574f45] dark:text-[#b8afa2]">
              asterlyth_pk_... (safe in browser)
            </dd>
          </div>
          <div className="space-y-0.5">
            <dt className="font-semibold text-[#1c1814] dark:text-[#f3ede2]">Secret Key</dt>
            <dd className="font-mono text-[#574f45] dark:text-[#b8afa2]">
              asterlyth_live_... (server Bearer only)
            </dd>
          </div>
        </dl>
      </section>

      <div className="ast-legal-enter-delay-2 max-w-[68ch]">
        {/* Section 1: 3-Minute Quickstart */}
        <section id="quickstart" tabIndex={-1} className="pb-10 space-y-6 scroll-mt-28 focus:outline-none">
          <h2 className="font-serif font-normal text-2xl sm:text-[1.75rem] leading-[1.2] text-[#1c1814] dark:text-[#f3ede2]">
            1. 3-Minute Quickstart
          </h2>

          <div className="space-y-3">
            <p className="text-sm leading-7 text-[#574f45] dark:text-[#b8afa2]">
              Step 1: Embed the widget with your public{' '}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[#f3ede3] dark:bg-[#211e1a]">siteKey</code>.
            </p>

            <div className="rounded-xl border border-[#1c1814]/14 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#1c1916] overflow-hidden">
              <div className="px-4 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#f3ede3]/60 dark:bg-[#1a1714]">
                <div
                  role="tablist"
                  aria-label="Quickstart framework examples"
                  className="flex items-center gap-1 overflow-x-auto"
                >
                  {STEP1_TABS.map((item, idx) => {
                    const selected = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        ref={el => { tabRefs.current[idx] = el; }}
                        id={`${tabBaseId}-${item.id}`}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        tabIndex={selected ? 0 : -1}
                        onClick={() => setActiveTab(item.id)}
                        onKeyDown={e => handleTabKeyDown(e, idx)}
                        className={`landing-tab flex-none px-3 py-3 text-xs font-mono whitespace-nowrap cursor-pointer transition-colors ${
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
              </div>

              <div role="tabpanel" aria-labelledby={`${tabBaseId}-${activeTab}`} tabIndex={0}>
                <CodeBlock
                  code={activeSnippet.code}
                  label={activeSnippet.label}
                  filename={activeSnippet.filename}
                  copyLabel={`Copy ${activeSnippet.label} snippet`}
                  className="border-0 rounded-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <p className="text-sm leading-7 text-[#574f45] dark:text-[#b8afa2]">
              Step 2: Verify the token server-side with your secret key.
            </p>
            <CodeBlock
              code={STEP2_SNIPPET}
              label="Server verification"
              filename="verify.js"
              copyLabel="Copy server verification snippet"
            />
          </div>
        </section>

        {/* Section 2: Verification API Reference */}
        <section
          id="api-reference"
          tabIndex={-1}
          className="py-10 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 space-y-6 scroll-mt-28 focus:outline-none"
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 font-mono text-xs text-[#156946] dark:text-[#4cc38a]">
              <Terminal className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>POST https://asterlyth.asterax.xyz/api/v1/siteverify</span>
            </div>
            <h2 className="font-serif font-normal text-2xl sm:text-[1.75rem] leading-[1.2] text-[#1c1814] dark:text-[#f3ede2]">
              2. Verification API
            </h2>
            <p className="text-sm sm:text-base leading-7 text-[#574f45] dark:text-[#b8afa2]">
              Redeem a single-use token (alias:{' '}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[#f3ede3] dark:bg-[#211e1a]">POST /api/v1/verify/token</code>).
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-[#1c1814] dark:text-[#f3ede2]">Headers</h3>
            <div
              tabIndex={0}
              role="region"
              aria-label="Request headers table"
              className="table-wrapper rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#1c1916]"
            >
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#f3ede3] dark:bg-[#211e1a] text-[#1c1814] dark:text-[#f3ede2]">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-mono font-medium">Header</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Required</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1c1814]/10 dark:divide-[#f3ede2]/10 text-[#574f45] dark:text-[#b8afa2]">
                  <tr>
                    <th scope="row" className="px-4 py-2.5 font-mono text-xs text-[#1c1814] dark:text-[#f3ede2] font-normal whitespace-nowrap bg-[#fffdf9] dark:bg-[#1c1916]">
                      Authorization
                    </th>
                    <td className="px-4 py-2.5 font-mono text-xs">Yes*</td>
                    <td className="px-4 py-2.5">
                      <code className="font-mono text-xs">Bearer asterlyth_live_...</code>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-4 py-2.5 font-mono text-xs text-[#1c1814] dark:text-[#f3ede2] font-normal whitespace-nowrap bg-[#fffdf9] dark:bg-[#1c1916]">
                      X-API-Key
                    </th>
                    <td className="px-4 py-2.5 font-mono text-xs">Alt</td>
                    <td className="px-4 py-2.5">Alternative secret key header.</td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-4 py-2.5 font-mono text-xs text-[#1c1814] dark:text-[#f3ede2] font-normal whitespace-nowrap bg-[#fffdf9] dark:bg-[#1c1916]">
                      Content-Type
                    </th>
                    <td className="px-4 py-2.5 font-mono text-xs">Yes</td>
                    <td className="px-4 py-2.5">
                      <code className="font-mono text-xs">application/json</code>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-[#1c1814] dark:text-[#f3ede2]">Body Parameters</h3>
            <div
              tabIndex={0}
              role="region"
              aria-label="JSON body parameters table"
              className="table-wrapper rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#1c1916]"
            >
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#f3ede3] dark:bg-[#211e1a] text-[#1c1814] dark:text-[#f3ede2]">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-mono font-medium">Field</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Type</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1c1814]/10 dark:divide-[#f3ede2]/10 text-[#574f45] dark:text-[#b8afa2]">
                  <tr>
                    <th scope="row" className="px-4 py-2.5 font-mono text-xs text-[#1c1814] dark:text-[#f3ede2] font-normal whitespace-nowrap bg-[#fffdf9] dark:bg-[#1c1916]">
                      token
                    </th>
                    <td className="px-4 py-2.5 font-mono text-xs">string (req)</td>
                    <td className="px-4 py-2.5">
                      Client <code className="font-mono text-xs">vtk_...</code> token (<code className="font-mono text-xs">response</code> also accepted).
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-4 py-2.5 font-mono text-xs text-[#1c1814] dark:text-[#f3ede2] font-normal whitespace-nowrap bg-[#fffdf9] dark:bg-[#1c1916]">
                      userId
                    </th>
                    <td className="px-4 py-2.5 font-mono text-xs">string (opt)</td>
                    <td className="px-4 py-2.5">
                      App user ID or blinded <code className="font-mono text-xs">bld_...</code> ID.
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-4 py-2.5 font-mono text-xs text-[#1c1814] dark:text-[#f3ede2] font-normal whitespace-nowrap bg-[#fffdf9] dark:bg-[#1c1916]">
                      secret
                    </th>
                    <td className="px-4 py-2.5 font-mono text-xs">string (opt)</td>
                    <td className="px-4 py-2.5">
                      Secret key fallback if headers are omitted.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-[#1c1814] dark:text-[#f3ede2]">Response Schema</h3>
            <p className="text-sm leading-7 text-[#574f45] dark:text-[#b8afa2]">
              Check <code className="font-mono text-xs">status</code> and <code className="font-mono text-xs">passed</code> before allowing the action.
            </p>
            <CodeBlock
              code={RESPONSE_EXAMPLE}
              label="200 OK"
              copyLabel="Copy response JSON example"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
              <div className="rounded-lg border border-[#156946]/25 dark:border-[#4cc38a]/25 bg-[#fffdf9] dark:bg-[#1c1916] p-3 space-y-1">
                <div className="font-mono font-medium text-[#156946] dark:text-[#4cc38a]">passed</div>
                <p className="text-[#574f45] dark:text-[#b8afa2]">Allow signup or login.</p>
              </div>
              <div className="rounded-lg border border-[#b45309]/25 dark:border-[#e0a458]/25 bg-[#fffdf9] dark:bg-[#1c1916] p-3 space-y-1">
                <div className="font-mono font-medium text-[#b45309] dark:text-[#e0a458]">review</div>
                <p className="text-[#574f45] dark:text-[#b8afa2]">Prompt for 2FA or OTP.</p>
              </div>
              <div className="rounded-lg border border-[#b91c1c]/25 dark:border-[#e5484d]/25 bg-[#fffdf9] dark:bg-[#1c1916] p-3 space-y-1">
                <div className="font-mono font-medium text-[#b91c1c] dark:text-[#e5484d]">blocked</div>
                <p className="text-[#574f45] dark:text-[#b8afa2]">Reject with HTTP 403.</p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-[#1c1814] dark:text-[#f3ede2]">Status Codes</h3>
            <div
              tabIndex={0}
              role="region"
              aria-label="HTTP status codes table"
              className="table-wrapper rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#1c1916]"
            >
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#f3ede3] dark:bg-[#211e1a] text-[#1c1814] dark:text-[#f3ede2]">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-mono font-medium">Status</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Meaning</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1c1814]/10 dark:divide-[#f3ede2]/10 text-[#574f45] dark:text-[#b8afa2]">
                  <tr>
                    <th scope="row" className="px-4 py-2.5 font-mono text-xs text-[#156946] dark:text-[#4cc38a] font-medium whitespace-nowrap bg-[#fffdf9] dark:bg-[#1c1916]">
                      200
                    </th>
                    <td className="px-4 py-2.5">Token redeemed; read <code className="font-mono text-xs">status</code> and <code className="font-mono text-xs">passed</code>.</td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-4 py-2.5 font-mono text-xs text-[#1c1814] dark:text-[#f3ede2] font-medium whitespace-nowrap bg-[#fffdf9] dark:bg-[#1c1916]">
                      400
                    </th>
                    <td className="px-4 py-2.5">Missing, expired, mismatched, or already-used token.</td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-4 py-2.5 font-mono text-xs text-[#1c1814] dark:text-[#f3ede2] font-medium whitespace-nowrap bg-[#fffdf9] dark:bg-[#1c1916]">
                      401
                    </th>
                    <td className="px-4 py-2.5">Missing, invalid, or revoked API key.</td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-4 py-2.5 font-mono text-xs text-[#1c1814] dark:text-[#f3ede2] font-medium whitespace-nowrap bg-[#fffdf9] dark:bg-[#1c1916]">
                      403
                    </th>
                    <td className="px-4 py-2.5">API key lacks <code className="font-mono text-xs">live_verify</code> scope.</td>
                  </tr>
                  <tr>
                    <th scope="row" className="px-4 py-2.5 font-mono text-xs text-[#b45309] dark:text-[#e0a458] font-medium whitespace-nowrap bg-[#fffdf9] dark:bg-[#1c1916]">
                      429
                    </th>
                    <td className="px-4 py-2.5">Rate limit hit; back off per <code className="font-mono text-xs">Retry-After</code>.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-[#1c1814] dark:text-[#f3ede2]">cURL</h3>
            <CodeBlock
              code={CURL_SNIPPET}
              label="cURL"
              copyLabel="Copy cURL example"
            />
          </div>
        </section>

        {/* Section 3: Fail-Open Reliability & Timeouts */}
        <section
          id="fail-open"
          tabIndex={-1}
          className="py-10 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 space-y-5 scroll-mt-28 focus:outline-none"
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 font-mono text-xs text-[#156946] dark:text-[#4cc38a]">
              <Clock className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>AbortSignal.timeout(1500)</span>
            </div>
            <h2 className="font-serif font-normal text-2xl sm:text-[1.75rem] leading-[1.2] text-[#1c1814] dark:text-[#f3ede2]">
              3. Fail-Open &amp; Timeouts
            </h2>
            <p className="text-sm sm:text-base leading-7 text-[#574f45] dark:text-[#b8afa2]">
              Cap verify calls at 1500ms so network hiccups never block signups.
            </p>
          </div>

          <CodeBlock
            code={FAIL_OPEN_SNIPPET}
            label="1500ms fail-open wrapper"
            filename="asterlythGuard.js"
            copyLabel="Copy fail-open timeout snippet"
          />
        </section>

        {/* Section 4: Actions & Origins */}
        <section
          id="action-origin"
          tabIndex={-1}
          className="pt-10 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 space-y-6 scroll-mt-28 focus:outline-none"
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 font-mono text-xs text-[#156946] dark:text-[#4cc38a]">
              <Lock className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>explicitAction &amp; allowedOrigins</span>
            </div>
            <h2 className="font-serif font-normal text-2xl sm:text-[1.75rem] leading-[1.2] text-[#1c1814] dark:text-[#f3ede2]">
              4. Actions &amp; Origins
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#1c1916] p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-mono text-[#156946] dark:text-[#4cc38a]">
                <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>explicitAction &amp; userId</span>
              </div>
              <ul className="space-y-1.5 text-xs text-[#574f45] dark:text-[#b8afa2] pl-4 list-disc marker:text-[#156946] dark:marker:text-[#4cc38a]">
                <li>Separate signup and login checks with <code className="font-mono">explicitAction</code>.</li>
                <li>Tokens redeem once and lock to your <code className="font-mono">userId</code>.</li>
              </ul>
            </div>

            <div className="rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#1c1916] p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-mono text-[#156946] dark:text-[#4cc38a]">
                <Globe className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>allowedOrigins</span>
              </div>
              <ul className="space-y-1.5 text-xs text-[#574f45] dark:text-[#b8afa2] pl-4 list-disc marker:text-[#156946] dark:marker:text-[#4cc38a]">
                <li>Restrict widget usage to exact or <code className="font-mono">*.domain.com</code> hosts.</li>
                <li>Unlisted origins fail with <code className="font-mono">403 ORIGIN_NOT_ALLOWED</code>.</li>
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#1c1916] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#156946] dark:text-[#4cc38a]">
                <ShieldCheck className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Security</span>
              </div>
              <p className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
                Read how we protect transport, keys, and user data.
              </p>
            </div>
            <a
              href="/security"
              className="shrink-0 inline-flex items-center justify-center min-h-9 px-4 py-2 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] text-xs font-medium hover:bg-[#312a22] dark:hover:bg-white transition-colors"
            >
              Security Page &rarr;
            </a>
          </div>
        </section>
      </div>
    </EditorialShell>
  );
}
