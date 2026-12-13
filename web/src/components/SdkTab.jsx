import React, { useCallback, useEffect, useId, useState } from 'react';
import { api } from '../lib/api';
import { ChevronDown, Copy, Eye, EyeOff, RefreshCw, Send } from 'lucide-react';
import { CustomSelect } from './ui/CustomSelect';
import { CheckBadge } from './ui/CheckBadge';
import { TRANSLATIONS } from '../lib/i18n';
import { TeamAndScopesCard } from './TeamAndScopesCard';
import { CommonSetupChecks } from './QuickstartGuide';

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
  onProjectUpdated,
  notify
}) {
  const isId = lang === 'id';
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const blindCopy = t.sdkBlindIds || TRANSLATIONS.en.sdkBlindIds;
  const sdkCopy = t.sdkTab || TRANSLATIONS.en.sdkTab;
  const [showSecret, setShowSecret] = useState(false);
  const [showWebhookSecret, setShowWebhookSecret] = useState(false);
  const [subTab, setSubTab] = useState('integration');
  const [docTab, setDocTab] = useState('enterprise');
  const [stack, setStack] = useState('nextjs');
  const [blindIdsMode, setBlindIdsMode] = useState(false);
  const [deliveries, setDeliveries] = useState([]);
  const [deliveriesLoading, setDeliveriesLoading] = useState(false);
  const [retryingId, setRetryingId] = useState(null);
  const [subKeys, setSubKeys] = useState([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyScope, setNewKeyScope] = useState('*');
  const [createdSubKey, setCreatedSubKey] = useState(null);

  const loadSubKeys = useCallback(async () => {
    if (!activeProject?.id) return;
    try {
      const data = await api(`/api/dashboard/projects/${encodeURIComponent(activeProject.id)}/keys`);
      if (data.success && Array.isArray(data.keys)) setSubKeys(data.keys);
    } catch {}
  }, [activeProject?.id]);

  useEffect(() => {
    loadSubKeys();
  }, [loadSubKeys]);

  const handleCreateSubKey = async (e) => {
    e.preventDefault();
    if (!activeProject?.id || !newKeyName.trim()) return;
    try {
      const data = await api(`/api/dashboard/projects/${encodeURIComponent(activeProject.id)}/keys`, {
        method: 'POST',
        body: JSON.stringify({ name: newKeyName.trim(), scopes: [newKeyScope] })
      });
      if (data.success && data.key) {
        setCreatedSubKey(data.key);
        setNewKeyName('');
        await loadSubKeys();
        notify?.(sdkCopy.scopedKeyCreated);
      } else {
        notify?.(data.error || sdkCopy.scopedKeyCreateError);
      }
    } catch (err) {
      notify?.(err?.message || sdkCopy.scopedKeyCreateError);
    }
  };

  const handleRevokeSubKey = async (keyId) => {
    if (!activeProject?.id) return;
    try {
      await api(`/api/dashboard/projects/${encodeURIComponent(activeProject.id)}/keys/${encodeURIComponent(keyId)}`, {
        method: 'DELETE'
      });
      await loadSubKeys();
      notify?.(sdkCopy.scopedKeyRevoked);
    } catch (err) {
      notify?.(err?.message || sdkCopy.scopedKeyRevokeError);
    }
  };

  const loadDeliveries = useCallback(async () => {
    if (!activeProject?.id) return;
    setDeliveriesLoading(true);
    try {
      const data = await api(`/api/dashboard/projects/${encodeURIComponent(activeProject.id)}/webhook-deliveries`);
      if (data.success && Array.isArray(data.deliveries)) {
        setDeliveries(data.deliveries);
      }
    } catch {
      // ignore
    } finally {
      setDeliveriesLoading(false);
    }
  }, [activeProject?.id]);

  useEffect(() => {
    loadDeliveries();
  }, [loadDeliveries, webhookTestResult]);

  const handleRetryDelivery = async (deliveryId) => {
    if (!activeProject?.id || retryingId) return;
    setRetryingId(deliveryId);
    try {
      const data = await api(`/api/dashboard/projects/${encodeURIComponent(activeProject.id)}/webhook-deliveries/${encodeURIComponent(deliveryId)}/retry`, {
        method: 'POST'
      });
      if (data.success) {
        notify?.(data.delivered ? sdkCopy.redelivered : sdkCopy.retryFailed(data.error || `HTTP ${data.status}`));
        await loadDeliveries();
      } else {
        notify?.(data.error || sdkCopy.retryFailedGeneric);
      }
    } catch (err) {
      notify?.(err?.message || sdkCopy.retryFailedGeneric);
    } finally {
      setRetryingId(null);
    }
  };

  const siteKeyId = useId();
  const apiKeyId = useId();
  const webhookSecretId = useId();
  const webhookUrlId = useId();

  const siteKey = activeProject.siteKey || 'asterlyth_pk_...';
  const isApiKeyMasked = !activeProject.apiKey || activeProject.apiKey.includes('••••');
  const isWebhookSecretUnavailable = !activeProject.webhookSecret;
  const safeApiKey = isApiKeyMasked ? '<YOUR_API_KEY>' : activeProject.apiKey;
  const displayedApiKey = isApiKeyMasked ? '<YOUR_API_KEY>' : (showSecret ? activeProject.apiKey : 'asterlyth_live_••••••••••••••••••••••••');

  const formGuardSnippet = `<script src="${origin}/sdk/asterlyth.js" defer></script>
<!-- Drop inside your <form> (auto-fills input[name="asterlyth-token"]) -->
<form action="/api/register" method="POST">
  <input type="email" name="email" required />
  <div
    class="asterlyth-widget"
    data-sitekey="${siteKey}"
    data-baseurl="${origin}"${blindIdsMode ? `\n    data-blind-ids="true"\n    data-user-id="user_123"` : ''}
    data-mode="managed"
    data-theme="auto"
    data-lang="auto">
  </div>
  <button type="submit">Create Account</button>
</form>`;

  const programmaticSnippet = `// Programmatic JS SDK (e.g. React / Next.js / SPA)
const { verificationToken } = await window.AsterlythVerify.verify({
  baseUrl: '${origin}',
  siteKey: '${siteKey}',${blindIdsMode ? `\n  userId: user.id,\n  blindIds: true, // sends bld_sha256(siteKey + ":" + userId)` : ''}
  action: 'register' // 'register' | 'login' | 'generic'
});`;

  const browserSnippet = `<script src="${origin}/sdk/asterlyth.js" defer></script>
<!-- Drop inside your <form> (auto-fills input[name="asterlyth-token"]) -->
<!-- Use data-mode="interactive" for click-to-verify consent-first mode -->
<div class="asterlyth-widget"
  data-sitekey="${siteKey}"
  data-baseurl="${origin}"${blindIdsMode ? `\n  data-blind-ids="true"\n  data-user-id="user_123"` : ''}
  data-mode="managed"
  data-theme="auto"
  data-lang="auto">
</div>`;

  const webhookVerifySnippet = `const crypto = require('crypto');

// Verify X-ASTERLYTH-Signature on raw JSON request body
const timestamp = req.headers['x-asterlyth-timestamp'];
const signature = req.headers['x-asterlyth-signature'];
const expected = 'sha256=' + crypto
  .createHmac('sha256', process.env.ASTERLYTH_WEBHOOK_SECRET)
  .update(\`\${timestamp}.\${rawBody}\`)
  .digest('hex');

const isValid = signature && crypto.timingSafeEqual(
  Buffer.from(signature),
  Buffer.from(expected)
);`;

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
curl -X GET ${origin}/api/v1/me \\
  -H "Authorization: Bearer ${displayedApiKey}"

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
      ? 'My app uses Next.js / React. Load /sdk/asterlyth.js with next/script (strategy="afterInteractive") or in a client component, mount <div class="asterlyth-widget" data-sitekey="..." data-baseurl="..."></div> (or call window.AsterlythVerify.verify({ baseUrl, siteKey, action: "register" })) on signup submit, and verify the token inside my API route or Server Action.'
      : stack === 'express'
        ? 'My app uses Express / Node.js. Add <script src="${origin}/sdk/asterlyth.js" defer></script> and <div class="asterlyth-widget" data-sitekey="..." data-baseurl="..."></div> inside my signup HTML form, then verify req.body["asterlyth-token"] (or req.body.asterlyth_token if using <form data-asterlyth-protect>) on POST before creating the account.'
        : 'Add <script src="${origin}/sdk/asterlyth.js" defer></script> and <div class="asterlyth-widget" data-sitekey="..." data-baseurl="..."></div> inside my signup form, then verify the submitted asterlyth-token field on my backend via POST /api/v1/siteverify.';

  const aiPrompt = `Integrate ASTERLYTH anti-alt, bot, and VPN verification into my signup forms.

${stackGuide}

1. Environment variables (add to .env, never expose ASTERLYTH_API_KEY to the browser):
ASTERLYTH_BASE_URL=${origin}
ASTERLYTH_SITE_KEY=${siteKey}
ASTERLYTH_API_KEY=<paste my secret API key from ASTERLYTH dashboard>

2. Frontend integration (choose one):
Option A — Embedded Widget (auto-injects input[name="asterlyth-token"] inside your <form>):
<script src="${origin}/sdk/asterlyth.js" defer></script>
<form action="/api/signup" method="POST">
  <input type="email" name="email" required />
  <div
    class="asterlyth-widget"
    data-sitekey="${siteKey}"
    data-baseurl="${origin}"
    data-mode="managed"
    data-theme="auto"
    data-lang="auto">
  </div>
  <button type="submit">Submit</button>
</form>

Option B — Programmatic JS SDK (SPA / React / Next.js):
const { verificationToken } = await window.AsterlythVerify.verify({
  baseUrl: '${origin}',
  siteKey: '${siteKey}',
  action: 'register' // 'register' | 'login' | 'generic'
});

3. Backend verification before completing signup:
Send POST ${origin}/api/v1/siteverify
Headers:
  Authorization: Bearer \${process.env.ASTERLYTH_API_KEY}
  Content-Type: application/json
Body:
  { "token": req.body['asterlyth-token'] || submittedToken, "userId": userIdOrEmailHash }

4. Handle the JSON response ({ success, valid, status, passed, riskScore, flags, reasons }):
- If !res.ok or !data.valid or data.status === "blocked": reject signup with HTTP 403.
- If data.status === "review": require extra verification (e.g. email OTP / 2FA) or log data.reasons for review.
- If data.status === "passed" (data.passed === true): allow signup to proceed.
- Note for login forms: if you also protect login with action: "login", prefer step-up 2FA/OTP on "review"/"blocked" instead of hard-locking out the account owner.`;

  const envBlock = `ASTERLYTH_BASE_URL=${origin}\nASTERLYTH_SITE_KEY=${siteKey}\nASTERLYTH_API_KEY=${safeApiKey}`;

  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-lg bg-[#f3ede3] dark:bg-[#141210] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 p-1 text-xs">
        {[
          { id: 'integration', label: sdkCopy.subTabIntegration },
          { id: 'access', label: sdkCopy.subTabAccess }
        ].map(item => (
          <button
            key={item.id}
            type="button"
            aria-pressed={subTab === item.id}
            onClick={() => setSubTab(item.id)}
            className={`min-h-8 px-3.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
              subTab === item.id
                ? 'bg-[#fffdf9] dark:bg-[#26221e] text-[#1c1814] dark:text-[#f3ede2] shadow-[0_1px_2px_rgba(28,24,20,0.06)]'
                : 'text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {subTab === 'integration' ? (
        <div className="space-y-5">
          {/* Top row: Balanced Credentials + Response Reference */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <section className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{sdkCopy.credentialsTitle}</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{sdkCopy.credentialsDesc}</p>
            </div>
            <button
              type="button"
              onClick={() => { navigator.clipboard?.writeText(envBlock); notify(sdkCopy.envCopied); }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
            >
              <Copy className="w-3 h-3 text-zinc-400" /> {sdkCopy.copyEnv}
            </button>
          </div>

          <div>
            <label htmlFor={siteKeyId} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              {sdkCopy.siteKeyLabel}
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
                aria-label={sdkCopy.copySiteKey}
                onClick={() => { navigator.clipboard?.writeText(siteKey); notify(sdkCopy.siteKeyCopied); }}
                className="px-2.5 py-1.5 border border-zinc-200 dark:border-zinc-700 rounded-md text-xs text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <label htmlFor={apiKeyId} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              {sdkCopy.apiKeyLabel}
            </label>
            <div className="flex gap-1.5">
              <input
                id={apiKeyId}
                readOnly
                value={isApiKeyMasked ? (activeProject.apiKey || sdkCopy.hiddenForSecurity) : (showSecret ? activeProject.apiKey : '••••••••••••••••••••••••••••••••')}
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-md"
              />
              {!isApiKeyMasked && (
                <>
                  <button
                    type="button"
                    aria-label={showSecret ? sdkCopy.hideApiKey : sdkCopy.revealApiKey}
                    aria-pressed={showSecret}
                    onClick={() => setShowSecret(s => !s)}
                    title={showSecret ? sdkCopy.hideApiKey : sdkCopy.revealApiKey}
                    className="px-2 py-1.5 border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    {showSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    aria-label={sdkCopy.copyApiKey}
                    onClick={() => { navigator.clipboard?.writeText(activeProject.apiKey); notify(sdkCopy.apiKeyCopied); }}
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
                {sdkCopy.rotate}
              </button>
            </div>
            {isApiKeyMasked && (
              <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                {sdkCopy.hiddenForSecurity}
              </p>
            )}
          </div>

          <details
            className="asterlyth-disclosure pt-3 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10"
            open={Boolean(activeProject.webhookUrl)}
          >
            <summary className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 rounded-md py-0.5">
              <ChevronDown className="disclosure-chevron w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span>{sdkCopy.webhooksOptional}</span>
            </summary>

            <div className="mt-3 space-y-3">
              <div>
                <label htmlFor={webhookSecretId} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {sdkCopy.webhookSecretLabel}
                </label>
                <div className="flex gap-1.5">
                  <input
                    id={webhookSecretId}
                    readOnly
                    value={isWebhookSecretUnavailable ? sdkCopy.hiddenForSecurity : (showWebhookSecret ? activeProject.webhookSecret : '••••••••••••••••••••••••••••••••')}
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 rounded-md"
                  />
                  {!isWebhookSecretUnavailable && (
                    <>
                      <button
                        type="button"
                        aria-label={showWebhookSecret ? sdkCopy.hideWebhookSecret : sdkCopy.revealWebhookSecret}
                        aria-pressed={showWebhookSecret}
                        onClick={() => setShowWebhookSecret(s => !s)}
                        className="px-2 py-1.5 border border-zinc-200 dark:border-zinc-700 rounded-md text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        {showWebhookSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        aria-label={sdkCopy.copyWebhookSecret}
                        onClick={() => { navigator.clipboard?.writeText(activeProject.webhookSecret); notify(sdkCopy.webhookSecretCopied); }}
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
                    {sdkCopy.rotate}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor={webhookUrlId} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {sdkCopy.webhookUrlLabel}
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
                    {sdkCopy.save}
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
                    {webhookTesting ? sdkCopy.sendingTest : sdkCopy.sendTestEvent}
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

              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    {isId ? 'Log Pengiriman Webhook' : 'Webhook Delivery Log'}
                  </span>
                  <button
                    type="button"
                    onClick={loadDeliveries}
                    disabled={deliveriesLoading}
                    className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${deliveriesLoading ? 'animate-spin' : ''}`} />
                    {isId ? 'Muat ulang' : 'Refresh'}
                  </button>
                </div>
                {deliveries.length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {isId
                      ? 'Belum ada pengiriman webhook. Simpan URL webhook di atas lalu klik Uji Webhook untuk melihat log pengiriman.'
                      : 'No webhook deliveries recorded yet. Save a webhook URL above and click Test Webhook to see delivery logs here.'}
                  </p>
                ) : (
                  <div className="overflow-x-auto max-h-60 overflow-y-auto rounded-md border border-zinc-200 dark:border-zinc-800">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-zinc-50 dark:bg-zinc-900/60 text-zinc-500 dark:text-zinc-400">
                        <tr>
                          <th className="px-2.5 py-1.5 font-medium">{sdkCopy.colEvent}</th>
                          <th className="px-2.5 py-1.5 font-medium">{sdkCopy.colStatus}</th>
                          <th className="px-2.5 py-1.5 font-medium">{sdkCopy.colLatency}</th>
                          <th className="px-2.5 py-1.5 font-medium text-right">{sdkCopy.colAction}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                        {deliveries.map((d) => (
                          <tr key={d.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                            <td className="px-2.5 py-1.5 font-mono text-zinc-700 dark:text-zinc-300">{d.event}</td>
                            <td className="px-2.5 py-1.5">
                              <span className={`inline-flex items-center px-1.5 py-0.5 rounded font-mono text-[10px] ${
                                d.success
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                              }`}>
                                {d.statusCode ? `HTTP ${d.statusCode}` : (d.errorMessage || sdkCopy.failed)}
                              </span>
                            </td>
                            <td className="px-2.5 py-1.5 font-mono tabular-nums text-zinc-500 dark:text-zinc-400">{d.latencyMs}ms</td>
                            <td className="px-2.5 py-1.5 text-right">
                              <button
                                type="button"
                                disabled={retryingId === d.id}
                                onClick={() => handleRetryDelivery(d.id)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 text-[10px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
                              >
                                <RefreshCw className={`w-2.5 h-2.5 ${retryingId === d.id ? 'animate-spin' : ''}`} />
                                {retryingId === d.id ? sdkCopy.retrying : sdkCopy.retry}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </details>
        </section>

          <section className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-5 space-y-3">
          <h3 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
            {isId ? 'Respons SiteVerify' : 'SiteVerify Response'}
          </h3>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="p-2.5 rounded-lg border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#211e1a]">
              <div className="inline-flex items-center gap-1.5 font-mono font-medium text-[#1c1814] dark:text-[#f3ede2]">
                <span className="w-2 h-2 rounded-full bg-[#156946] dark:bg-[#4cc38a]" />
                passed
              </div>
              <div className="text-[#635b50] dark:text-[#948b7e] mt-0.5">{isId ? 'Izinkan' : 'Allow request'}</div>
            </div>
            <div className="p-2.5 rounded-lg border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#211e1a]">
              <div className="inline-flex items-center gap-1.5 font-mono font-medium text-[#1c1814] dark:text-[#f3ede2]">
                <span className="w-2 h-2 rounded-full bg-[#b45309] dark:bg-[#e0a458]" />
                review
              </div>
              <div className="text-[#635b50] dark:text-[#948b7e] mt-0.5">{isId ? 'Minta 2FA' : 'Require 2FA'}</div>
            </div>
            <div className="p-2.5 rounded-lg border border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#211e1a]">
              <div className="inline-flex items-center gap-1.5 font-mono font-medium text-[#1c1814] dark:text-[#f3ede2]">
                <span className="w-2 h-2 rounded-full bg-[#b91c1c] dark:bg-[#e5484d]" />
                blocked
              </div>
              <div className="text-[#635b50] dark:text-[#948b7e] mt-0.5">{isId ? 'Tolak' : 'Reject request'}</div>
            </div>
          </div>
          <pre className="p-3.5 rounded-lg bg-[#141210] border border-[#f3ede2]/10 text-[#e7dfd3] text-xs font-mono whitespace-pre-wrap break-words leading-relaxed">
{`{
  "success": true,
  "valid": true,
  "status": "passed",
  "passed": true,
  "riskScore": 0,
  "flags": { "isVpn": false, "isAlt": false, "isMobile": false },
  "reasons": [] // e.g. ["impossible_travel", "synthetic_interaction"]
}`}
          </pre>
        </section>
      </div>

      {/* Full-width SDK Integration */}
      <section className="bg-[#fffdf9] dark:bg-[#1c1916] rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
            {isId ? 'Integrasi SDK' : 'SDK Integration'}
          </h2>

          <div className="inline-flex flex-wrap rounded-lg bg-[#f3ede3] dark:bg-[#141210] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 p-0.5 text-xs">
            {[
              { id: 'enterprise', label: isId ? '2 Langkah (Form)' : '2-Step (Form)' },
              { id: 'vibecoder', label: 'AI Prompt' },
              { id: 'curl', label: 'REST / cURL' },
              { id: 'hosted', label: isId ? 'Redirect' : 'Hosted Redirect' }
            ].map(item => (
              <button
                key={item.id}
                type="button"
                aria-pressed={docTab === item.id}
                onClick={() => setDocTab(item.id)}
                className={`inline-flex items-center gap-1 min-h-8 px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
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
          <div key="vibecoder" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#574f45] dark:text-[#b8afa2]">
                {isId
                  ? 'Tempel di Cursor, Claude Code, Antigravity, Bolt, atau Lovable untuk memasang Asterlyth otomatis.'
                  : 'Paste into Cursor, Claude Code, Antigravity, Bolt, or Lovable to integrate Asterlyth automatically.'}
              </p>
              <div className="flex items-center gap-2">
                <CustomSelect
                  aria-label={sdkCopy.aiPromptLabel}
                  value={stack}
                  onChange={setStack}
                  options={[
                    { value: 'nextjs', label: 'Next.js / React' },
                    { value: 'express', label: 'Express / Node.js' },
                    { value: 'html', label: 'Plain HTML / Any' },
                  ]}
                />
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(aiPrompt); notify(isId ? 'Prompt integrasi disalin' : 'AI integration prompt copied'); }}
                  className="inline-flex items-center gap-1.5 min-h-8 px-3 py-1 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] text-xs font-medium hover:bg-[#312a22] dark:hover:bg-white transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {isId ? 'Salin Prompt' : 'Copy Prompt'}
                </button>
              </div>
            </div>
            <pre className="p-4 rounded-lg bg-[#141210] border border-[#f3ede2]/10 text-[#e7dfd3] text-xs font-mono max-h-[580px] overflow-auto leading-relaxed whitespace-pre-wrap">
              {aiPrompt}
            </pre>
          </div>
        )}

        {docTab === 'enterprise' && (
          <div key="enterprise" className="space-y-4 max-h-[580px] overflow-y-auto pr-1.5">
            <label className="flex items-start gap-3 p-3.5 rounded-lg border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#faf7f2] dark:bg-[#141210] cursor-pointer">
              <CheckBadge
                checked={blindIdsMode}
                onChange={e => setBlindIdsMode(e.target.checked)}
                className="mt-0.5 shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-medium text-[#1c1814] dark:text-[#f3ede2]">
                    {blindCopy.toggleLabel}
                  </span>
                  <span className="shrink-0 px-2 py-0.5 rounded bg-[#156946]/12 dark:bg-[#4cc38a]/15 font-mono text-[11px] text-[#156946] dark:text-[#4cc38a]">
                    {blindCopy.badge}
                  </span>
                </div>
                <p className="text-xs text-[#635b50] dark:text-[#948b7e] leading-relaxed">
                  {blindCopy.toggleDesc}
                </p>
              </div>
            </label>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{sdkCopy.step1Title}</p>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(formGuardSnippet); notify(sdkCopy.step1Copied); }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> {sdkCopy.copy}
                </button>
              </div>
              <pre className="p-3.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-xs font-mono overflow-x-auto leading-relaxed">
                {formGuardSnippet}
              </pre>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{sdkCopy.step2Title}</p>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(programmaticSnippet); notify(sdkCopy.step2Copied); }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> {sdkCopy.copy}
                </button>
              </div>
              <pre className="p-3.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-xs font-mono overflow-x-auto leading-relaxed">
                {programmaticSnippet}
              </pre>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{sdkCopy.step3Title}</p>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(browserSnippet); notify(sdkCopy.step3Copied); }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> {sdkCopy.copy}
                </button>
              </div>
              <pre className="p-3.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-xs font-mono overflow-x-auto leading-relaxed">
                {browserSnippet}
              </pre>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{sdkCopy.step4Title}</p>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(realNodeSnippet); notify(sdkCopy.step4Copied); }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> {sdkCopy.copy}
                </button>
              </div>
              <pre className="p-3.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-xs font-mono overflow-x-auto leading-relaxed">
                {nodeSnippet}
              </pre>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{sdkCopy.step5Title}</p>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(webhookVerifySnippet); notify(sdkCopy.step5Copied); }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> {sdkCopy.copy}
                </button>
              </div>
              <pre className="p-3.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-xs font-mono overflow-x-auto leading-relaxed">
                {webhookVerifySnippet}
              </pre>
            </div>
          </div>
        )}

        {docTab === 'curl' && (
          <div key="curl">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{sdkCopy.restEndpointsTitle}</p>
              <button
                type="button"
                onClick={() => { navigator.clipboard?.writeText(realCurlSnippet); notify(sdkCopy.curlCopied); }}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> {sdkCopy.copy}
              </button>
            </div>
            <pre className="p-3.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-xs font-mono max-h-[580px] overflow-auto leading-relaxed">
              {curlSnippet}
            </pre>
          </div>
        )}

        {docTab === 'hosted' && (
          <div key="hosted">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{sdkCopy.hostedTitle}</p>
              <button
                type="button"
                onClick={() => { navigator.clipboard?.writeText(hostedSnippet); notify(sdkCopy.hostedCopied); }}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> {sdkCopy.copy}
              </button>
            </div>
            <pre className="p-3.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-100 text-xs font-mono max-h-[580px] overflow-auto leading-relaxed">
              {hostedSnippet}
            </pre>
          </div>
        )}
      </section>

      <CommonSetupChecks lang={lang} />
    </div>
      ) : (
        <div className="space-y-5">
          <TeamAndScopesCard lang={lang} activeProject={activeProject} onProjectUpdated={onProjectUpdated} notify={notify} />

          <section className="w-full min-w-0 rounded-xl border border-[#1c1814]/12 dark:border-[#f3ede2]/10 bg-[#fffdf9] dark:bg-[#1c1916] p-5 space-y-4">
            <div>
              <h3 className="text-sm font-medium text-[#1c1814] dark:text-[#f3ede2]">
                {isId ? 'Kunci API Terbatas (Scoped Keys)' : 'Named Scoped API Keys'}
              </h3>
              <p className="text-xs text-[#635b50] dark:text-[#948b7e] mt-0.5 leading-relaxed">
                {sdkCopy.scopedKeysDesc}
              </p>
            </div>

        <form onSubmit={handleCreateSubKey} className="flex flex-col sm:flex-row sm:items-center gap-2">
          <input
            type="text"
            value={newKeyName}
            onChange={e => setNewKeyName(e.target.value)}
            placeholder={isId ? 'Nama kunci (mis. Analytics Read)' : 'Key name (e.g. Analytics Read)'}
            className="w-full sm:flex-1 min-w-0 h-9 px-3 rounded-lg border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#1a1714] text-xs text-[#1c1814] dark:text-[#f3ede2]"
          />
          <select
            aria-label={isId ? 'Cakupan kunci' : 'Key scope'}
            value={newKeyScope}
            onChange={e => setNewKeyScope(e.target.value)}
            className="w-full sm:w-auto min-w-0 h-9 px-2.5 rounded-lg border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#1a1714] text-xs text-[#1c1814] dark:text-[#f3ede2]"
          >
            <option value="*">{sdkCopy.fullAccess}</option>
            <option value="live_verify">live_verify</option>
            <option value="read_only_analytics">read_only_analytics</option>
            <option value="erasure_only">erasure_only</option>
          </select>
          <button
            type="submit"
            className="shrink-0 h-9 px-3.5 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] text-xs font-medium cursor-pointer"
          >
            {isId ? 'Buat Kunci' : 'Create Key'}
          </button>
        </form>

        {createdSubKey && (
          <div className="p-3 rounded-lg border border-[#156946]/30 bg-[#156946]/10 text-xs flex items-center justify-between gap-2">
            <code className="font-mono text-[#156946] dark:text-[#4cc38a] break-all">{createdSubKey.apiKey}</code>
            <button
              type="button"
              onClick={() => { navigator.clipboard?.writeText(createdSubKey.apiKey); notify?.(sdkCopy.apiKeyCopied); }}
              className="px-2 py-1 rounded bg-[#156946] text-white text-[11px] cursor-pointer shrink-0"
            >
              {sdkCopy.copy}
            </button>
          </div>
        )}

        {subKeys.length > 0 && (
          <div className="divide-y divide-[#1c1814]/10 dark:divide-[#f3ede2]/10">
            {subKeys.map(k => (
              <div key={k.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-medium text-[#1c1814] dark:text-[#f3ede2]">{k.name}</span>
                  <span className="ml-2 font-mono text-[#635b50] dark:text-[#948b7e]">{k.apiKeyMasked}</span>
                  <span className="ml-2 text-[11px] text-[#635b50] dark:text-[#948b7e]">({(k.scopes || []).join(', ')})</span>
                </div>
                {k.status === 'active' ? (
                  <button
                    type="button"
                    onClick={() => handleRevokeSubKey(k.id)}
                    className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                  >
                    {isId ? 'Cabut' : 'Revoke'}
                  </button>
                ) : (
                  <span className="text-[#635b50] dark:text-[#948b7e]">{sdkCopy.revoked}</span>
                )}
              </div>
            ))}
          </div>
        )}
          </section>
        </div>
      )}
    </div>
  );
}
