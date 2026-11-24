import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, Globe, Lock, ShieldCheck, XCircle } from 'lucide-react';
import { LANGUAGES, useLanguage } from '../lib/i18n';
import '../../../sdk/browser/astgat.js';

export default function VerifyPage() {
  const params = new URLSearchParams(window.location.search);
  const sessionId = params.get('session') || '';
  const isPopup = params.get('embed') === 'popup';

  const { lang, setLang, t } = useLanguage();
  const v = t.verify;

  const [context, setContext] = useState(null);
  const [signals, setSignals] = useState(null);
  const [powSolution, setPowSolution] = useState('');
  const [consent, setConsent] = useState(false);
  const [stage, setStage] = useState('init'); // init | ready | submitting | done | error
  const [errorMsg, setErrorMsg] = useState('');
  const [resultData, setResultData] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        const ctxUrl = `/api/gateway/context${sessionId ? `?session=${encodeURIComponent(sessionId)}` : ''}`;
        const res = await fetch(ctxUrl, { credentials: 'include' });
        const ctx = await res.json();
        if (!res.ok || !ctx.success) {
          throw new Error(ctx.error || v.errInvalidSession);
        }
        if (cancelled) return;
        setContext(ctx);

        const [collected, solved] = await Promise.all([
          window.AstgatVerify.collectSignals(ctx.nonce),
          ctx.powChallenge
            ? window.AstgatVerify.solvePoW(ctx.powChallenge, ctx.powDifficulty || 4)
            : Promise.resolve('')
        ]);

        if (cancelled) return;
        setSignals(collected);
        setPowSolution(solved);
        setStage('ready');
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(err.message || v.errInit);
        setStage('error');
      }
    }

    boot();
    return () => { cancelled = true; };
  }, [sessionId]);

  const canSubmit = stage === 'ready' && Boolean(signals) && consent;

  async function handleVerify() {
    if (!canSubmit) return;
    setStage('submitting');
    setErrorMsg('');

    try {
      const res = await fetch('/api/gateway/verify', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...signals,
          csrf_nonce: context.nonce,
          pow_solution: powSolution,
          device_token: context.deviceToken
        })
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
        window.opener.postMessage({ type: 'astgat:verified', payload: data }, targetOrigin);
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
    <main className="min-h-screen bg-zinc-50 dark:bg-[#09090b] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm p-6 sm:p-7">
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 truncate">
                {context?.siteName || 'ASTGAT Security'}
              </span>
              <h1 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 leading-tight">
                {v.title}
              </h1>
            </div>
          </div>

          <label className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-300 text-[11px] shrink-0">
            <Globe className="w-3 h-3 text-zinc-400" aria-hidden="true" />
            <span className="sr-only">{t.footer.languageLabel}</span>
            <select
              aria-label={t.footer.languageLabel}
              value={lang}
              onChange={e => setLang(e.target.value)}
              className="bg-transparent text-[11px] font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer focus:outline-none"
            >
              {LANGUAGES.map(item => (
                <option key={item.code} value={item.code} className="bg-white dark:bg-zinc-900">
                  {item.code.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed mb-4">
          {v.subtitle}
        </p>

        <div className="rounded-lg bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200/80 dark:border-zinc-800 p-3.5 text-xs text-zinc-600 dark:text-zinc-300 mb-4 space-y-1">
          <div className="font-semibold text-zinc-800 dark:text-zinc-100">{v.checksHeading}</div>
          <div>• {v.check1}</div>
          <div>• {v.check2}</div>
        </div>

        {stage !== 'done' && (
          <>
            <label className="flex items-start gap-2.5 text-xs text-zinc-600 dark:text-zinc-300 mb-5 cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={e => setConsent(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-zinc-900 dark:accent-emerald-500"
              />
              <span>{v.consent}</span>
            </label>

            <button
              type="button"
              disabled={!canSubmit}
              onClick={handleVerify}
              className="w-full py-2.5 px-4 rounded-lg bg-zinc-900 dark:bg-emerald-500 hover:bg-zinc-800 dark:hover:bg-emerald-400 disabled:opacity-45 disabled:cursor-not-allowed text-white dark:text-zinc-950 text-xs font-semibold tracking-wide cursor-pointer flex items-center justify-center gap-2"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              {stage === 'init' && v.btnInit}
              {stage === 'ready' && v.btnReady}
              {stage === 'submitting' && v.btnSubmitting}
              {stage === 'error' && v.btnError}
            </button>
          </>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
          >
            <XCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {stage === 'done' && resultData?.result && (
          <div
            role="status"
            className={`mt-4 p-4 rounded-lg border text-xs flex items-start gap-2.5 ${
              resultStatus === 'passed'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-200'
                : resultStatus === 'review'
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-200'
                  : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60 text-red-800 dark:text-red-200'
            }`}
          >
            {resultStatus === 'passed' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : resultStatus === 'review' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" aria-hidden="true" />
            )}
            <div>
              <div className="font-bold uppercase tracking-wide tabular-nums">
                {resultStatus} ({v.riskScore}: {resultData.result.riskScore}/100)
              </div>
              <div className="mt-1">{resultData.result.reason}</div>
            </div>
          </div>
        )}

        <details className="astgat-disclosure mt-5 pt-4 border-t border-zinc-200/70 dark:border-zinc-800">
          <summary className="flex items-center justify-between text-[11px] text-zinc-400 rounded-md py-0.5">
            <span>{v.footerNote}</span>
            <span className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-300 font-medium hover:underline">
              <ChevronDown className="disclosure-chevron w-3.5 h-3.5" aria-hidden="true" />
              {v.privacySummary}
            </span>
          </summary>

          <div className="mt-3 p-3.5 rounded-lg bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200/80 dark:border-zinc-800 text-[11px] text-zinc-600 dark:text-zinc-300 space-y-2 leading-relaxed">
            <div>
              <strong className="text-zinc-800 dark:text-zinc-100">{v.privacyProcessedLabel}</strong> {v.privacyProcessed}
            </div>
            <div>
              <strong className="text-zinc-800 dark:text-zinc-100">{v.privacyNeverLabel}</strong> {v.privacyNever}
            </div>
            <div>
              <strong className="text-zinc-800 dark:text-zinc-100">{v.privacyRetentionLabel}</strong> {v.privacyRetention}
            </div>
          </div>
        </details>
      </div>
    </main>
  );
}
