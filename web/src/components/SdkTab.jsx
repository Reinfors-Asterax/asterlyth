import React from 'react';
import { Copy, Terminal } from 'lucide-react';

export function SdkTab({
  activeProject,
  origin,
  webhookInput,
  setWebhookInput,
  onSaveWebhook,
  onRotateKey,
  notify
}) {
  const siteKey = activeProject.siteKey || 'astgat_pk_...';

  const browserSnippet = `<script src="${origin}/sdk/astgat.js"></script>
<!-- Drop inside your <form> (auto-fills input[name="astgat-token"]) -->
<div class="astgat-widget"
  data-sitekey="${siteKey}"
  data-baseurl="${origin}">
</div>

<!-- Or call programmatically -->
<script>
  const { verificationToken } = await AstgatVerify.verify({
    baseUrl: '${origin}',
    siteKey: '${siteKey}'
  });
</script>`;

  const nodeSnippet = `const { AstgatClient } = require('./sdk/node');
const astgat = new AstgatClient({
  apiKey: '${activeProject.apiKey}',
  baseUrl: '${origin}'
});

// On Login / Signup form submit:
const check = await astgat.siteVerify({
  token: req.body['astgat-token'],
  userId: user.id // optional
});
if (check.status === 'blocked') throw new Error('Blocked');`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5 space-y-4">
        <div>
          <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">API Credentials &amp; Webhook</h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Use Site Key in your frontend forms and API Key in your backend</p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">Site Key (Public — Safe for HTML/Frontend)</label>
          <div className="flex gap-2">
            <input readOnly value={siteKey} className="flex-1 px-3 py-2 text-xs font-mono bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 rounded-lg" />
            <button
              onClick={() => { navigator.clipboard?.writeText(siteKey); notify('Site Key copied'); }}
              className="px-3 py-2 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">API Key (Secret — Backend Only)</label>
          <div className="flex gap-2">
            <input readOnly value={activeProject.apiKey} className="flex-1 px-3 py-2 text-xs font-mono bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 rounded-lg" />
            <button
              onClick={() => { navigator.clipboard?.writeText(activeProject.apiKey); notify('API Key copied'); }}
              className="px-3 py-2 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onRotateKey}
              className="px-3 py-2 border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 rounded-lg text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
            >
              Rotate
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">Webhook Secret (HMAC-SHA256)</label>
          <div className="flex gap-2">
            <input readOnly value={activeProject.webhookSecret} className="flex-1 px-3 py-2 text-xs font-mono bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 rounded-lg" />
            <button
              onClick={() => { navigator.clipboard?.writeText(activeProject.webhookSecret); notify('Webhook secret copied'); }}
              className="px-3 py-2 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">Webhook URL</label>
          <div className="flex gap-2">
            <input
              type="url"
              value={webhookInput}
              onChange={e => setWebhookInput(e.target.value)}
              placeholder="https://yourwebsite.com/webhooks/astgat"
              className="flex-1 px-3 py-2 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 rounded-lg"
            />
            <button
              onClick={onSaveWebhook}
              className="px-4 py-2 bg-neutral-900 dark:bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-emerald-500 cursor-pointer"
            >
              Save
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 shadow-sm p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
          <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">2-Step Enterprise Integration</h2>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">1. Frontend (Login / Signup Form)</p>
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
              onClick={() => { navigator.clipboard?.writeText(nodeSnippet); notify('Backend snippet copied'); }}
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
    </div>
  );
}
