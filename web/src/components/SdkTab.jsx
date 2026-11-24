import React, { useId, useState } from 'react';
import { ChevronDown, Copy, Eye, EyeOff } from 'lucide-react';

export function SdkTab({
  activeProject,
  origin,
  webhookInput,
  setWebhookInput,
  onSaveWebhook,
  onRotateKey,
  notify
}) {
  const [showSecret, setShowSecret] = useState(false);
  const [showWebhookSecret, setShowWebhookSecret] = useState(false);
  const [docTab, setDocTab] = useState('enterprise');

  const siteKeyId = useId();
  const apiKeyId = useId();
  const webhookSecretId = useId();
  const webhookUrlId = useId();

  const siteKey = activeProject.siteKey || 'astgat_pk_...';
  const displayedApiKey = showSecret ? activeProject.apiKey : 'astgat_live_••••••••••••••••••••••••';

  const browserSnippet = `<script src="${origin}/sdk/astgat.js" defer></script>
<!-- Drop inside your <form> (auto-fills input[name="astgat-token"]) -->
<div class="astgat-widget"
  data-sitekey="${siteKey}"
  data-baseurl="${origin}"
  data-mode="managed"
  data-theme="auto">
</div>`;

  const nodeSnippet = `const { AstgatClient } = require('./sdk/node');
const astgat = new AstgatClient({
  apiKey: '${displayedApiKey}',
  baseUrl: '${origin}'
});

// On Login / Signup form submit:
const check = await astgat.siteVerify({
  token: req.body['astgat-token'],
  userId: user.id // optional
});
if (check.status === 'blocked') throw new Error('Blocked');`;

  const realNodeSnippet = nodeSnippet.replace(displayedApiKey, activeProject.apiKey);

  const curlSnippet = `# 1. Check API key health
curl -H "Authorization: Bearer ${displayedApiKey}" \\
  ${origin}/api/v1/me

# 2. Verify form token on submit
curl -X POST ${origin}/api/v1/siteverify \\
  -H "Authorization: Bearer ${displayedApiKey}" \\
  -H "Content-Type: application/json" \\
  -d '{"token":"vtk_...","userId":"user_123"}'`;

  const realCurlSnippet = curlSnippet.replaceAll(displayedApiKey, activeProject.apiKey);

  const hostedSnippet = `// 1. Backend creates a hosted session
const session = await astgat.createSession({
  userId: 'user_123',
  redirectUrl: 'https://yoursite.com/auth/callback'
});
// Redirect user to: session.verifyUrl

// 2. Check result on callback
const result = await astgat.getSession(session.sessionId);`;

  const envBlock = `ASTGAT_BASE_URL=${origin}\nASTGAT_SITE_KEY=${siteKey}\nASTGAT_API_KEY=${activeProject.apiKey}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left 5/12: Credentials + Response Reference */}
      <div className="lg:col-span-5 space-y-5">
        <section className="bg-white dark:bg-zinc-900/50 rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">API Credentials</h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">Site Key for frontend, API Key for backend</p>
            </div>
            <button
              type="button"
              onClick={() => { navigator.clipboard?.writeText(envBlock); notify('.env variables copied'); }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
            >
              <Copy className="w-3 h-3 text-zinc-400" /> Copy .env
            </button>
          </div>

          <div>
            <label htmlFor={siteKeyId} className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300 mb-1">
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
            <label htmlFor={apiKeyId} className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              API Key (Secret)
            </label>
            <div className="flex gap-1.5">
              <input
                id={apiKeyId}
                readOnly
                value={showSecret ? activeProject.apiKey : '••••••••••••••••••••••••••••••••'}
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-md"
              />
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
              <button
                type="button"
                onClick={onRotateKey}
                className="px-2.5 py-1.5 border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 rounded-md text-xs font-medium hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
              >
                Rotate
              </button>
            </div>
          </div>

          <details
            className="astgat-disclosure pt-3 border-t border-zinc-200/70 dark:border-zinc-800"
            defaultOpen={Boolean(activeProject.webhookUrl)}
          >
            <summary className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 rounded-md py-0.5">
              <ChevronDown className="disclosure-chevron w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span>Webhooks (Optional — Hosted Redirect)</span>
            </summary>

            <div className="mt-3 space-y-3">
              <div>
                <label htmlFor={webhookSecretId} className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Webhook Secret (HMAC-SHA256)
                </label>
                <div className="flex gap-1.5">
                  <input
                    id={webhookSecretId}
                    readOnly
                    value={showWebhookSecret ? activeProject.webhookSecret : '••••••••••••••••••••••••••••••••'}
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-md"
                  />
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
                </div>
              </div>

              <div>
                <label htmlFor={webhookUrlId} className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300 mb-1">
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
                    placeholder="https://yourwebsite.com/webhooks/astgat"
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
            </div>
          </details>
        </section>

        <section className="bg-white dark:bg-zinc-900/50 rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-4 sm:p-5 space-y-3">
          <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">SiteVerify Response</h3>
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <div className="p-2.5 rounded-md border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900">
              <div className="inline-flex items-center gap-1.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                passed
              </div>
              <div className="text-zinc-500 dark:text-zinc-400 mt-0.5">Allow request</div>
            </div>
            <div className="p-2.5 rounded-md border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900">
              <div className="inline-flex items-center gap-1.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                review
              </div>
              <div className="text-zinc-500 dark:text-zinc-400 mt-0.5">Require 2FA</div>
            </div>
            <div className="p-2.5 rounded-md border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900">
              <div className="inline-flex items-center gap-1.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                blocked
              </div>
              <div className="text-zinc-500 dark:text-zinc-400 mt-0.5">Reject request</div>
            </div>
          </div>
          <pre className="p-3 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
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
      <section className="lg:col-span-7 bg-white dark:bg-zinc-900/50 rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">SDK Integration</h2>

          <div className="inline-flex rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-0.5 text-xs">
            {[
              { id: 'enterprise', label: '2-Step (Form)' },
              { id: 'curl', label: 'REST / cURL' },
              { id: 'hosted', label: 'Hosted Redirect' }
            ].map(item => (
              <button
                key={item.id}
                type="button"
                aria-pressed={docTab === item.id}
                onClick={() => setDocTab(item.id)}
                className={`px-2.5 py-1 rounded-sm font-medium cursor-pointer ${
                  docTab === item.id
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-2xs'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {docTab === 'enterprise' && (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">1. Frontend (Drop inside Login / Signup &lt;form&gt;)</p>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(browserSnippet); notify('Frontend snippet copied'); }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Copy
                </button>
              </div>
              <pre className="p-3.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                {browserSnippet}
              </pre>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">2. Backend (Verify on Form Submit)</p>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(realNodeSnippet); notify('Backend snippet copied'); }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Copy
                </button>
              </div>
              <pre className="p-3.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                {nodeSnippet}
              </pre>
            </div>
          </div>
        )}

        {docTab === 'curl' && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">REST API Endpoints</p>
              <button
                type="button"
                onClick={() => { navigator.clipboard?.writeText(realCurlSnippet); notify('cURL snippet copied'); }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
            </div>
            <pre className="p-3.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
              {curlSnippet}
            </pre>
          </div>
        )}

        {docTab === 'hosted' && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">Hosted Redirect (/verify)</p>
              <button
                type="button"
                onClick={() => { navigator.clipboard?.writeText(hostedSnippet); notify('Hosted snippet copied'); }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
            </div>
            <pre className="p-3.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
              {hostedSnippet}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
}
