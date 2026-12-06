import React, { useId, useState } from 'react';
import { ChevronDown, Copy, Eye, EyeOff, Send } from 'lucide-react';

export function SdkTab({
  lang = 'en',
  activeProject,
  origin,
  webhookInput,
  setWebhookInput,
  onSaveWebhook,
  onTestWebhook,
  webhookTesting,
  webhookTestResult,
  onRotateKey,
  onRotateWebhookSecret,
  notify
}) {
  const isId = lang === 'id';
  const [showSecret, setShowSecret] = useState(false);
  const [showWebhookSecret, setShowWebhookSecret] = useState(false);
  const [docTab, setDocTab] = useState('vibecoder');
  const [stack, setStack] = useState('nextjs');

  const siteKeyId = useId();
  const apiKeyId = useId();
  const webhookSecretId = useId();
  const webhookUrlId = useId();

  const siteKey = activeProject.siteKey || 'asterlyth_pk_...';
  const isApiKeyMasked = !activeProject.apiKey || activeProject.apiKey.includes('••••');
  const isWebhookSecretUnavailable = !activeProject.webhookSecret;
  const safeApiKey = isApiKeyMasked ? '<YOUR_API_KEY>' : activeProject.apiKey;
  const displayedApiKey = isApiKeyMasked ? '<YOUR_API_KEY>' : (showSecret ? activeProject.apiKey : 'asterlyth_live_••••••••••••••••••••••••');

  const browserSnippet = `<script src="${origin}/sdk/asterlyth.js" defer></script>
<!-- Drop inside your <form> (auto-fills input[name="asterlyth-token"]) -->
<!-- Use data-mode="interactive" for click-to-verify consent-first mode -->
<div class="asterlyth-widget"
  data-sitekey="${siteKey}"
  data-baseurl="${origin}"
  data-mode="managed"
  data-theme="auto"
  data-lang="auto">
</div>`;

  const nodeSnippet = `const { AsterlythClient } = require('./sdk/node');
const asterlyth = new AsterlythClient({
  apiKey: '${displayedApiKey}',
  baseUrl: '${origin}'
});

// On Login / Signup form submit:
const check = await asterlyth.siteVerify({
  token: req.body['asterlyth-token'],
  userId: user.id // optional
});
if (check.status === 'blocked') throw new Error('Blocked');

// On user account deletion (UU PDP / GDPR / CCPA erasure):
await asterlyth.deleteUser(user.id);`;

  const realNodeSnippet = nodeSnippet.replace(displayedApiKey, safeApiKey);

  const curlSnippet = `# 1. Check API key health
curl -H "Authorization: Bearer ${displayedApiKey}" \\
  ${origin}/api/v1/me

# 2. Verify form token on submit
curl -X POST ${origin}/api/v1/siteverify \\
  -H "Authorization: Bearer ${displayedApiKey}" \\
  -H "Content-Type: application/json" \\
  -d '{"token":"vtk_...","userId":"user_123"}'

# 3. Erase user verification & allowlist records (UU PDP / GDPR)
curl -X DELETE ${origin}/api/v1/users/user_123 \\
  -H "Authorization: Bearer ${displayedApiKey}"`;

  const realCurlSnippet = curlSnippet.replaceAll(displayedApiKey, safeApiKey);

  const hostedSnippet = `// 1. Backend creates a hosted session
const session = await asterlyth.createSession({
  userId: 'user_123',
  redirectUrl: 'https://yoursite.com/auth/callback'
});
// Redirect user to: session.verifyUrl

// 2. Check result on callback
const result = await asterlyth.getSession(session.sessionId);`;

  const stackGuide =
    stack === 'nextjs'
      ? 'My app uses Next.js / React. Load the script with next/script (strategy="afterInteractive") or in a client component, render the <div class="asterlyth-widget"> inside my signup form, read the hidden input[name="asterlyth-token"], and verify it inside my API route or Server Action.'
      : stack === 'express'
        ? 'My app uses Express / Node.js. Add the <script> and <div class="asterlyth-widget"> to my signup HTML form, then verify req.body["asterlyth-token"] on POST before creating the account.'
        : 'Add the <script> and <div class="asterlyth-widget"> to my signup form, then verify the submitted asterlyth-token field on my backend using standard HTTP POST.';

  const aiPrompt = `Integrate ASTERLYTH anti-alt, bot, and VPN verification into my signup forms.

${stackGuide}

1. Environment variables (add to .env, never expose ASTERLYTH_API_KEY to the browser):
ASTERLYTH_BASE_URL=${origin}
ASTERLYTH_SITE_KEY=${siteKey}
ASTERLYTH_API_KEY=<paste my secret API key from ASTERLYTH dashboard>

2. Frontend widget (renders a standalone verification box and auto-fills input[name="asterlyth-token"]):
<script src="${origin}/sdk/asterlyth.js" defer></script>
<div class="asterlyth-widget"
  data-sitekey="${siteKey}"
  data-baseurl="${origin}"
  data-mode="managed"
  data-theme="auto"
  data-lang="auto">
</div>

3. Backend verification before completing signup form:
Send POST ${origin}/api/v1/siteverify
Headers:
  Authorization: Bearer \${process.env.ASTERLYTH_API_KEY}
  Content-Type: application/json
Body:
  { "token": submittedToken, "userId": userIdOrEmailHash }

4. Handle the JSON response:
- If !res.ok or !data.valid or data.status === "blocked": reject with HTTP 403.
- If data.status === "review": require extra verification (e.g. email OTP / 2FA) or log for review.
- If data.status === "passed": allow signup form to proceed.`;

  const envBlock = `ASTERLYTH_BASE_URL=${origin}\nASTERLYTH_SITE_KEY=${siteKey}\nASTERLYTH_API_KEY=${safeApiKey}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left 5/12: Credentials + Response Reference */}
      <div className="lg:col-span-5 space-y-5">
        <section className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">API Credentials</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">Site Key for frontend, API Key for backend</p>
            </div>
            <button
              type="button"
              onClick={() => { navigator.clipboard?.writeText(envBlock); notify('.env variables copied'); }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
            >
              <Copy className="w-3 h-3 text-zinc-400" /> Copy .env
            </button>
          </div>

          <div>
            <label htmlFor={siteKeyId} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Site Key (Public)
            </label>
            <div className="flex gap-1.5">
              <input
                id={siteKeyId}
                readOnly
                value={siteKey}
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-md"
              />
              <button
                type="button"
                aria-label="Copy Site Key"
                onClick={() => { navigator.clipboard?.writeText(siteKey); notify('Site Key copied'); }}
                className="px-2.5 py-1.5 border border-zinc-200 dark:border-zinc-700 rounded-md text-xs text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <label htmlFor={apiKeyId} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              API Key (Secret)
            </label>
            <div className="flex gap-1.5">
              <input
                id={apiKeyId}
                readOnly
                value={isApiKeyMasked ? (activeProject.apiKey || 'Hidden for security — rotate to generate a new secret') : (showSecret ? activeProject.apiKey : '••••••••••••••••••••••••••••••••')}
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-md"
              />
              {!isApiKeyMasked && (
                <>
                  <button
                    type="button"
                    aria-label={showSecret ? 'Hide API Key' : 'Reveal API Key'}
                    aria-pressed={showSecret}
                    onClick={() => setShowSecret(s => !s)}
                    title={showSecret ? 'Hide API Key' : 'Reveal API Key'}
                    className="px-2 py-1.5 border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    {showSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    aria-label="Copy API Key"
                    onClick={() => { navigator.clipboard?.writeText(activeProject.apiKey); notify('API Key copied'); }}
                    className="px-2 py-1.5 border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onRotateKey}
                className="px-2.5 py-1.5 border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 rounded-md text-xs font-medium hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
              >
                Rotate
              </button>
            </div>
            {isApiKeyMasked && (
              <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                Hidden for security — rotate to generate a new secret
              </p>
            )}
          </div>

          <details
            className="asterlyth-disclosure pt-3 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10"
            open={Boolean(activeProject.webhookUrl)}
          >
            <summary className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 rounded-md py-0.5">
              <ChevronDown className="disclosure-chevron w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span>Webhooks (Optional)</span>
            </summary>

            <div className="mt-3 space-y-3">
              <div>
                <label htmlFor={webhookSecretId} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Webhook Secret (HMAC-SHA256)
                </label>
                <div className="flex gap-1.5">
                  <input
                    id={webhookSecretId}
                    readOnly
                    value={isWebhookSecretUnavailable ? 'Hidden for security — rotate to generate a new secret' : (showWebhookSecret ? activeProject.webhookSecret : '••••••••••••••••••••••••••••••••')}
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-md"
                  />
                  {!isWebhookSecretUnavailable && (
                    <>
                      <button
                        type="button"
                        aria-label={showWebhookSecret ? 'Hide Webhook Secret' : 'Reveal Webhook Secret'}
                        aria-pressed={showWebhookSecret}
                        onClick={() => setShowWebhookSecret(s => !s)}
                        className="px-2 py-1.5 border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        {showWebhookSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        aria-label="Copy Webhook Secret"
                        onClick={() => { navigator.clipboard?.writeText(activeProject.webhookSecret); notify('Webhook secret copied'); }}
                        className="px-2 py-1.5 border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={onRotateWebhookSecret}
                    className="px-2.5 py-1.5 border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 rounded-md text-xs font-medium hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    Rotate
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor={webhookUrlId} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Webhook URL
                </label>
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    onSaveWebhook();
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    id={webhookUrlId}
                    type="url"
                    value={webhookInput}
                    onChange={e => setWebhookInput(e.target.value)}
                    placeholder="https://yourwebsite.com/webhooks/asterlyth"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 rounded-md"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-md text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-white cursor-pointer"
                  >
                    Save
                  </button>
                </form>
              </div>

              {activeProject.webhookUrl && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={webhookTesting}
                    onClick={onTestWebhook}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-3 h-3 text-zinc-400" />
                    {webhookTesting ? 'Sending...' : 'Send Test Event'}
                  </button>
                  {webhookTestResult && (
                    <span className={`text-xs font-mono tabular-nums ${webhookTestResult.delivered ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {webhookTestResult.delivered
                        ? `HTTP ${webhookTestResult.status} · ${webhookTestResult.latencyMs}ms`
                        : webhookTestResult.error || `HTTP ${webhookTestResult.status}`}
                    </span>
                  )}
                </div>
              )}
            </div>
          </details>
        </section>

        <section className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-5 space-y-3">
          <h3 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
            {isId ? 'Respons SiteVerify' : 'SiteVerify Response'}
          </h3>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="p-2.5 rounded-[8px] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#211e1a]">
              <div className="inline-flex items-center gap-1.5 font-mono font-medium text-[#1c1814] dark:text-[#f3ede2]">
                <span className="w-2 h-2 rounded-full bg-[#156946] dark:bg-[#4cc38a]" />
                passed
              </div>
              <div className="text-[#635b50] dark:text-[#948b7e] mt-0.5">{isId ? 'Izinkan' : 'Allow request'}</div>
            </div>
            <div className="p-2.5 rounded-[8px] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#211e1a]">
              <div className="inline-flex items-center gap-1.5 font-mono font-medium text-[#1c1814] dark:text-[#f3ede2]">
                <span className="w-2 h-2 rounded-full bg-[#b45309] dark:bg-[#e0a458]" />
                review
              </div>
              <div className="text-[#635b50] dark:text-[#948b7e] mt-0.5">{isId ? 'Minta 2FA' : 'Require 2FA'}</div>
            </div>
            <div className="p-2.5 rounded-[8px] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#211e1a]">
              <div className="inline-flex items-center gap-1.5 font-mono font-medium text-[#1c1814] dark:text-[#f3ede2]">
                <span className="w-2 h-2 rounded-full bg-[#b91c1c] dark:bg-[#e5484d]" />
                blocked
              </div>
              <div className="text-[#635b50] dark:text-[#948b7e] mt-0.5">{isId ? 'Tolak' : 'Reject request'}</div>
            </div>
          </div>
          <pre className="p-3.5 rounded-[8px] bg-[#141210] border border-[#f3ede2]/10 text-[#e7dfd3] text-xs font-mono overflow-x-auto leading-relaxed">
{`{
  "success": true,
  "valid": true,
  "status": "passed",
  "riskScore": 0,
  "flags": { "isVpn": false, "isAlt": false, "isMobile": false }
}`}
          </pre>
        </section>
      </div>

      {/* Right 7/12: Tabbed SDK Integration */}
      <section className="lg:col-span-7 bg-[#fffdf9] dark:bg-[#1c1916] rounded-[12px] border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
            {isId ? 'Integrasi SDK' : 'SDK Integration'}
          </h2>

          <div className="inline-flex flex-wrap rounded-[8px] bg-[#f3ede3] dark:bg-[#141210] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 p-0.5 text-xs">
            {[
              { id: 'vibecoder', label: 'AI Prompt' },
              { id: 'enterprise', label: isId ? '2 Langkah (Form)' : '2-Step (Form)' },
              { id: 'curl', label: 'REST / cURL' },
              { id: 'hosted', label: isId ? 'Redirect' : 'Hosted Redirect' }
            ].map(item => (
              <button
                key={item.id}
                type="button"
                aria-pressed={docTab === item.id}
                onClick={() => setDocTab(item.id)}
                className={`inline-flex items-center gap-1 min-h-8 px-2.5 py-1 rounded-[6px] font-medium transition-colors cursor-pointer ${
                  docTab === item.id
                    ? 'bg-[#fffdf9] dark:bg-[#26221e] text-[#1c1814] dark:text-[#f3ede2] shadow-[0_1px_2px_rgba(28,24,20,0.06)]'
                    : 'text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {docTab === 'vibecoder' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#574f45] dark:text-[#b8afa2]">
                {isId
                  ? 'Tempel di Cursor, Claude Code, Antigravity, Bolt, atau Lovable untuk memasang Asterlyth otomatis.'
                  : 'Paste into Cursor, Claude Code, Antigravity, Bolt, or Lovable to integrate Asterlyth automatically.'}
              </p>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Target framework for AI prompt"
                  value={stack}
                  onChange={e => setStack(e.target.value)}
                  className="min-h-8 px-2.5 py-1 text-xs bg-[#faf7f2] dark:bg-[#211e1a] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] rounded-[8px]"
                >
                  <option value="nextjs">Next.js / React</option>
                  <option value="express">Express / Node.js</option>
                  <option value="html">Plain HTML / Any</option>
                </select>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(aiPrompt); notify(isId ? 'Prompt integrasi disalin' : 'AI integration prompt copied'); }}
                  className="inline-flex items-center gap-1.5 min-h-8 px-3 py-1 rounded-[8px] bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] text-xs font-medium hover:bg-[#312a22] dark:hover:bg-white transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {isId ? 'Salin Prompt' : 'Copy Prompt'}
                </button>
              </div>
            </div>
            <pre className="p-4 rounded-[8px] bg-[#141210] border border-[#f3ede2]/10 text-[#e7dfd3] text-xs font-mono overflow-x-auto leading-relaxed whitespace-pre-wrap">
              {aiPrompt}
            </pre>
          </div>
        )}

        {docTab === 'enterprise' && (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">1. Frontend (Drop inside Login / Signup &lt;form&gt;)</p>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(browserSnippet); notify('Frontend snippet copied'); }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Copy
                </button>
              </div>
              <pre className="p-3.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-xs font-mono overflow-x-auto leading-relaxed">
                {browserSnippet}
              </pre>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">2. Backend (Verify on Form Submit)</p>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(realNodeSnippet); notify('Backend snippet copied'); }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Copy
                </button>
              </div>
              <pre className="p-3.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-xs font-mono overflow-x-auto leading-relaxed">
                {nodeSnippet}
              </pre>
            </div>
          </div>
        )}

        {docTab === 'curl' && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">REST API Endpoints</p>
              <button
                type="button"
                onClick={() => { navigator.clipboard?.writeText(realCurlSnippet); notify('cURL snippet copied'); }}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
            </div>
            <pre className="p-3.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-xs font-mono overflow-x-auto leading-relaxed">
              {curlSnippet}
            </pre>
          </div>
        )}

        {docTab === 'hosted' && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Hosted Redirect (/verify)</p>
              <button
                type="button"
                onClick={() => { navigator.clipboard?.writeText(hostedSnippet); notify('Hosted snippet copied'); }}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
            </div>
            <pre className="p-3.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-xs font-mono overflow-x-auto leading-relaxed">
              {hostedSnippet}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
}
