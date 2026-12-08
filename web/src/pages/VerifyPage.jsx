import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, Lock, XCircle } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { BrandLogo } from '../components/BrandLogo';
import { CheckBadge } from '../components/ui/CheckBadge';

function loadAstgatSdk() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.AsterlythVerify) return Promise.resolve(window.AsterlythVerify);
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-astgat-sdk="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.AsterlythVerify), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load verification SDK')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = '/sdk/asterlyth.js';
    script.async = true;
    script.dataset.astgatSdk = 'true';
    script.onload = () => resolve(window.AsterlythVerify);
    script.onerror = () => reject(new Error('Failed to load verification SDK'));
    document.head.appendChild(script);
  });
}

export default function VerifyPage() {
  const params = new URLSearchParams(window.location.search);
  const sessionId = params.get('session') || '';
  const isPopup = params.get('embed') === 'popup';

  const { lang, setLang, t } = useLanguage();
  const v = t.verify;

  const [siteName, setSiteName] = useState('Asterlyth');
  const [consent, setConsent] = useState(false);
  const [stage, setStage] = useState('idle'); // idle | submitting | done | error
  const [errorMsg, setErrorMsg] = useState('');
  const [resultData, setResultData] = useState(null);

  const canSubmit = consent && stage !== 'submitting' && stage !== 'done';

  async function handleVerify() {
    if (!canSubmit) return;
    setStage('submitting');
    setErrorMsg('');

    try {
      // Only request context cookie and collect browser/hardware signals after explicit user consent
      const ctxUrl = `/api/gateway/context${sessionId ? `?session=${encodeURIComponent(sessionId)}` : ''}`;
      const ctxRes = await fetch(ctxUrl, { credentials: 'include' });
      const ctx = await ctxRes.json();
      if (!ctxRes.ok || !ctx.success) {
        throw new Error(ctx.error || v.errInvalidSession);
      }
      if (ctx.siteName) setSiteName(ctx.siteName);

      const sdk = await loadAstgatSdk();
      const [signals, powSolution] = await Promise.all([
        sdk.collectSignals(ctx.nonce),
        ctx.powChallenge
          ? sdk.solvePoW(ctx.powChallenge, ctx.powDifficulty || 4)
          : Promise.resolve('')
      ]);

      const packed = sdk.packPayload({
        signals,
        csrfNonce: ctx.nonce,
        powSolution,
        deviceToken: ctx.deviceToken
      });
      const envelope = await sdk.encryptEnvelope(packed, ctx.nonce);
      const res = await fetch('/api/gateway/verify', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(envelope)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || v.errRejected);
      }

      setResultData(data);
      setStage('done');

      if (isPopup && window.opener) {
        let targetOrigin = window.location.origin;
        if (data.redirectUrl) {
          try {
            const parsed = new URL(data.redirectUrl);
            if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
              targetOrigin = parsed.origin;
            }
          } catch {}
        }
        window.opener.postMessage({ type: 'asterlyth:verified', payload: data }, targetOrigin);
        setTimeout(() => window.close(), 900);
      } else if (data.redirectUrl) {
        const target = new URL(data.redirectUrl);
        if (target.protocol === 'http:' || target.protocol === 'https:') {
          if (data.verificationToken) target.searchParams.set('verification_token', data.verificationToken);
          if (data.result?.sessionId) target.searchParams.set('session_id', data.result.sessionId);
          target.searchParams.set('status', data.result?.status || '');
          setTimeout(() => { window.location.href = target.toString(); }, 900);
        }
      }
    } catch (err) {
      setErrorMsg(err.message || v.errNetwork);
      setStage('error');
    }
  }

  const resultStatus = resultData?.result?.status;

  return (
    <main className="min-h-screen bg-[#faf8f5] dark:bg-[#0e0d0c] text-[#1c1814] dark:text-[#f3ede2] flex items-center justify-center p-4">
      <div className="asterlyth-animate-in w-full max-w-md bg-[#ffffff] dark:bg-[#141312] rounded-xl border border-[#1c1814]/10 dark:border-[#f3ede2]/10 shadow-[0_12px_32px_rgba(20,18,16,0.08)] p-6 sm:p-7">
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="lg" />
            <div className="min-w-0">
              <span className="inline-block text-xs font-mono text-[#635b50] dark:text-[#948b7e] truncate">
                {siteName}
              </span>
              <h1 className="font-serif font-normal text-xl text-[#1c1814] dark:text-[#f3ede2] leading-tight mt-0.5">
                {v.title}
              </h1>
            </div>
          </div>

          <LanguageSwitcher
            lang={lang}
            setLang={setLang}
            label={t.footer.languageLabel}
            compact
            placement="down"
            align="right"
            className="shrink-0"
          />
        </div>

        <p className="text-xs text-[#574f45] dark:text-[#b8afa2] leading-relaxed mb-4">
          {v.subtitle}
        </p>

        <div className="rounded-[10px] bg-[#faf7f2] dark:bg-[#141210]/70 border border-[#1c1814]/10 dark:border-[#f3ede2]/10 p-3.5 text-xs text-[#574f45] dark:text-[#b8afa2] mb-4 space-y-1">
          <div className="font-medium text-[#1c1814] dark:text-[#f3ede2]">{v.checksHeading}</div>
          <div>· {v.check1}</div>
          <div>· {v.check2}</div>
        </div>

        {stage !== 'done' && (
          <>
            <label className="flex items-start gap-2.5 text-xs text-[#574f45] dark:text-[#b8afa2] mb-5 cursor-pointer">
              <CheckBadge
                checked={consent}
                disabled={stage === 'submitting'}
                onChange={e => setConsent(e.target.checked)}
                className="mt-0.5"
              />
              <span>{v.consent}</span>
            </label>

            <button
              type="button"
              disabled={!canSubmit}
              aria-busy={stage === 'submitting'}
              onClick={handleVerify}
              className="w-full h-9.5 px-4 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] hover:bg-[#312a22] dark:hover:bg-white disabled:opacity-45 disabled:cursor-not-allowed text-[#faf7f2] dark:text-[#141210] text-sm font-medium transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              {stage === 'submitting' ? v.btnSubmitting : v.btnReady}
            </button>
          </>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-lg bg-[#b91c1c]/8 dark:bg-[#e5484d]/12 border border-[#b91c1c]/25 dark:border-[#e5484d]/30 text-xs text-[#991b1b] dark:text-[#fca5a5] flex items-start gap-2"
          >
            <XCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {stage === 'done' && resultData?.result && (
          <div
            role="status"
            className={`mt-4 p-4 rounded-[10px] border text-xs flex items-start gap-2.5 ${
              resultStatus === 'passed'
                ? 'bg-[#156946]/8 dark:bg-[#4cc38a]/12 border-[#156946]/25 dark:border-[#4cc38a]/30 text-[#156946] dark:text-[#86efac]'
                : resultStatus === 'review'
                  ? 'bg-[#b45309]/8 dark:bg-[#e0a458]/12 border-[#b45309]/25 dark:border-[#e0a458]/30 text-[#b45309] dark:text-[#fcd34d]'
                  : 'bg-[#b91c1c]/8 dark:bg-[#e5484d]/12 border-[#b91c1c]/25 dark:border-[#e5484d]/30 text-[#991b1b] dark:text-[#fca5a5]'
            }`}
          >
            {resultStatus === 'passed' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} aria-hidden="true" />
            ) : resultStatus === 'review' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} aria-hidden="true" />
            )}
            <div>
              <div className="font-mono font-medium tabular-nums">
                {resultStatus} ({v.riskScore}: {resultData.result.riskScore}/100)
              </div>
              <div className="mt-1 text-[#574f45] dark:text-[#b8afa2]">{resultData.result.reason}</div>
            </div>
          </div>
        )}

        <details className="asterlyth-disclosure mt-5 pt-4 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10">
          <summary className="flex items-center justify-between text-xs text-[#635b50] dark:text-[#948b7e] rounded py-0.5">
            <span className="inline-flex items-center gap-1.5 text-[#574f45] dark:text-[#b8afa2] font-medium hover:underline">
              <ChevronDown className="disclosure-chevron w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              {v.privacySummary}
            </span>
            <a href="/privacy" target="_blank" rel="noopener" className="hover:underline">
              {t.footer.links.privacyPolicy}
            </a>
          </summary>

          <div className="mt-3 p-3.5 rounded-[10px] bg-[#faf7f2] dark:bg-[#141210]/70 border border-[#1c1814]/10 dark:border-[#f3ede2]/10 text-xs text-[#574f45] dark:text-[#b8afa2] space-y-2 leading-relaxed">
            <div>
              <strong className="text-[#1c1814] dark:text-[#f3ede2] font-medium">{v.privacyProcessedLabel}</strong> {v.privacyProcessed}
            </div>
            <div>
              <strong className="text-[#1c1814] dark:text-[#f3ede2] font-medium">{v.privacyNeverLabel}</strong> {v.privacyNever}
            </div>
            <div>
              <strong className="text-[#1c1814] dark:text-[#f3ede2] font-medium">{v.privacyRetentionLabel}</strong> {v.privacyRetention}
            </div>
          </div>
        </details>
      </div>
    </main>
  );
}
