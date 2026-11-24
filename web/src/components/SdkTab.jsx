import React, { useId, useState } from 'react';
import { ChevronDown, Copy, Eye, EyeOff, Terminal } from 'lucide-react';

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

  const browserSnippet = `<script src="${origin}/sdk/astgat.js"></script>
<!-- Drop inside your <form> (auto-fills input[name="astgat-token"]) -->
<div class="astgat-widget"
  data-sitekey="${siteKey}"
  data-baseurl="${origin}">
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
        <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">API Credentials</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Site Key for frontend, API Key for backend</p>
            </div>
            <button
              type="button"
              onClick={() => { navigator.clipboard?.writeText(envBlock); notify('.env variables copied'); }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-neutral-200 dark:border-neutral-700 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer shrink-0"
            >
              <Copy className="w-3 h-3" /> .env
            </button>
          </div>

          <div>
            <label htmlFor={siteKeyId} className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
              Site Key (Public)
            </label>
            <div className="flex gap-2">
              <input
                id={siteKeyId}
                readOnly
                value={siteKey}
                className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 rounded-lg"
              />
              <button
                type="button"
                aria-label="Copy Site Key"
                onClick={() => { navigator.clipboard?.writeText(siteKey); notify('Site Key copied'); }}
                className="px-3 py-2 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <label htmlFor={apiKeyId} className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
              API Key (Secret)
            </label>
            <div className="flex gap-2">
              <input
                id={apiKeyId}
                readOnly
                value={showSecret ? activeProject.apiKey : '••••••••••••••••••••••••••••••••'}
                className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 rounded-lg"
              />
              <button
                type="button"
                aria-label={showSecret ? 'Hide API Key' : 'Reveal API Key'}
                aria-pressed={showSecret}
                onClick={() => setShowSecret(s => !s)}
                title={showSecret ? 'Hide API Key' : 'Reveal API Key'}
                className="px-2.5 py-2 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
              >
                {showSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                aria-label="Copy API Key"
                onClick={() => { navigator.clipboard?.writeText(activeProject.apiKey); notify('API Key copied'); }}
                className="px-2.5 py-2 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onRotateKey}
                className="px-2.5 py-2 border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 rounded-lg text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
              >
                Rotate
              </button>
            </div>
          </div>

          <details
            className="astgat-disclosure pt-2 border-t border-neutral-100 dark:border-neutral-800"
            defaultOpen={Boolean(activeProject.webhookUrl)}
          >
            <summary className="flex items-center gap-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100 rounded-md py-1">
              <ChevronDown className="disclosure-chevron w-4 h-4 shrink-0" />
              <span>Webhooks (Optional — Hosted Redirect)</span>
            </summary>

            <div className="mt-3 space-y-3">
              <div>
                <label htmlFor={webhookSecretId} className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Webhook Secret (HMAC-SHA256)
                </label>
                <div className="flex gap-2">
                  <input
                    id={webhookSecretId}
                    readOnly
                    value={showWebhookSecret ? activeProject.webhookSecret : '••••••••••••••••••••••••••••••••'}
                    className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 rounded-lg"
                  />
                  <button
                    type="button"
                    aria-label={showWebhookSecret ? 'Hide Webhook Secret' : 'Reveal Webhook Secret'}
                    aria-pressed={showWebhookSecret}
                    onClick={() => setShowWebhookSecret(s => !s)}
                    className="px-2.5 py-2 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    {showWebhookSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    aria-label="Copy Webhook Secret"
                    onClick={() => { navigator.clipboard?.writeText(activeProject.webhookSecret); notify('Webhook secret copied'); }}
                    className="px-2.5 py-2 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor={webhookUrlId} className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Webhook URL
                </label>
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    onSaveWebhook();
                  }}
                  className="flex gap-2"
                >
                  <input
                    id={webhookUrlId}
                    type="url"
                    value={webhookInput}
                    onChange={e => setWebhookInput(e.target.value)}
                    placeholder="https://yourwebsite.com/webhooks/astgat"
                    className="flex-1 min-w-0 px-3 py-2 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 bg-neutral-900 dark:bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-emerald-500 cursor-pointer"
                  >
                    Save
                  </button>
                </form>
              </div>
            </div>
          </details>
        </div>

        <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5 space-y-3">
          <h3 className="text-[13px] font-semibold text-neutral-900 dark:text-neutral-100">SiteVerify Response</h3>
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/50">
              <div className="font-bold text-emerald-700 dark:text-emerald-300">passed</div>
              <div className="text-neutral-500 dark:text-neutral-400 mt-0.5">Allow login/signup</div>
            </div>
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900/50">
              <div className="font-bold text-amber-700 dark:text-amber-300">review</div>
              <div className="text-neutral-500 dark:text-neutral-400 mt-0.5">Require 2FA / OTP</div>
            </div>
            <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200/70 dark:border-red-900/50">
              <div className="font-bold text-red-700 dark:text-red-300">blocked</div>
              <div className="text-neutral-500 dark:text-neutral-400 mt-0.5">Reject request</div>
            </div>
          </div>
          <pre className="p-3 rounded-lg bg-neutral-900 dark:bg-neutral-950 border border-transparent dark:border-neutral-800 text-neutral-100 text-[11px] overflow-x-auto leading-relaxed">
{`{
  "success": true,
  "valid": true,
  "status": "passed",
  "riskScore": 0,
  "flags": { "isVpn": false, "isAlt": false, "isMobile": false }
}`}
          </pre>
        </div>
      </div>

      {/* Right 7/12: Tabbed SDK Integration */}
      <div className="lg:col-span-7 bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
            <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">SDK Integration</h2>
          </div>

          <div className="inline-flex rounded-lg bg-neutral-100 dark:bg-neutral-800 p-0.5 text-xs">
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
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  docTab === item.id
                    ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-xs'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200'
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
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">1. Frontend (Drop inside Login / Signup &lt;form&gt;)</p>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(browserSnippet); notify('Frontend snippet copied'); }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Copy
                </button>
              </div>
              <pre className="p-3.5 rounded-lg bg-neutral-900 dark:bg-neutral-950 border border-transparent dark:border-neutral-800 text-neutral-100 text-[11px] overflow-x-auto leading-relaxed">
                {browserSnippet}
              </pre>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">2. Backend (Verify on Form Submit)</p>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(realNodeSnippet); notify('Backend snippet copied'); }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Copy
                </button>
              </div>
              <pre className="p-3.5 rounded-lg bg-neutral-900 dark:bg-neutral-950 border border-transparent dark:border-neutral-800 text-neutral-100 text-[11px] overflow-x-auto leading-relaxed">
                {nodeSnippet}
              </pre>
            </div>
          </div>
        )}

        {docTab === 'curl' && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">REST API Endpoints</p>
              <button
                type="button"
                onClick={() => { navigator.clipboard?.writeText(realCurlSnippet); notify('cURL snippet copied'); }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
            </div>
            <pre className="p-3.5 rounded-lg bg-neutral-900 dark:bg-neutral-950 border border-transparent dark:border-neutral-800 text-neutral-100 text-[11px] overflow-x-auto leading-relaxed">
              {curlSnippet}
            </pre>
          </div>
        )}

        {docTab === 'hosted' && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">Hosted Redirect (/verify)</p>
              <button
                type="button"
                onClick={() => { navigator.clipboard?.writeText(hostedSnippet); notify('Hosted snippet copied'); }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
            </div>
            <pre className="p-3.5 rounded-lg bg-neutral-900 dark:bg-neutral-950 border border-transparent dark:border-neutral-800 text-neutral-100 text-[11px] overflow-x-auto leading-relaxed">
              {hostedSnippet}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
