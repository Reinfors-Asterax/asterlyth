import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, Lock, ShieldCheck, XCircle } from 'lucide-react';
import { getEffectiveTheme } from '../lib/theme';
import '../../../sdk/browser/astgat.js';

export default function VerifyPage() {
  const params = new URLSearchParams(window.location.search);
  const sessionId = params.get('session') || '';
  const isPopup = params.get('embed') === 'popup';

  const [context, setContext] = useState(null);
  const [signals, setSignals] = useState(null);
  const [powSolution, setPowSolution] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [consent, setConsent] = useState(false);
  const [stage, setStage] = useState('init'); // init | ready | submitting | done | error
  const [errorMsg, setErrorMsg] = useState('');
  const [resultData, setResultData] = useState(null);

  const turnstileRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        const ctxUrl = `/api/gateway/context${sessionId ? `?session=${encodeURIComponent(sessionId)}` : ''}`;
        const res = await fetch(ctxUrl, { credentials: 'include' });
        const ctx = await res.json();
        if (!res.ok || !ctx.success) {
          throw new Error(ctx.error || 'Verification session is invalid or expired.');
        }
        if (cancelled) return;
        setContext(ctx);

        if (ctx.turnstileSiteKey) {
          const script = document.createElement('script');
          script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
          script.async = true;
          script.onload = () => {
            if (!turnstileRef.current || !window.turnstile) return;
            window.turnstile.render(turnstileRef.current, {
              sitekey: ctx.turnstileSiteKey,
              theme: getEffectiveTheme(),
              callback: token => setTurnstileToken(token),
              'expired-callback': () => setTurnstileToken('')
            });
          };
          document.head.appendChild(script);
        }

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
        setErrorMsg(err.message || 'Could not initialize verification.');
        setStage('error');
      }
    }

    boot();
    return () => { cancelled = true; };
  }, [sessionId]);

  const turnstileReady = !context?.turnstileSiteKey || Boolean(turnstileToken);
  const canSubmit = stage === 'ready' && Boolean(signals) && consent && turnstileReady;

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
          device_token: context.deviceToken,
          'cf-turnstile-response': turnstileToken
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Verification rejected.');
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
      setErrorMsg(err.message || 'Network error during verification.');
      setStage('error');
    }
  }

  const resultStatus = resultData?.result?.status;

  return (
    <main className="min-h-screen bg-neutral-100 dark:bg-neutral-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 shadow-md p-7">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-lg bg-neutral-900 dark:bg-emerald-500 text-white flex items-center justify-center shadow">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              {context?.siteName || 'ASTGAT Security'}
            </span>
            <h1 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 leading-tight">
              Device &amp; Network Verification
            </h1>
          </div>
        </div>

        <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed mb-4">
          We perform an automated browser integrity, anti-bot Proof-of-Work, and VPN/Proxy check before granting access.
        </p>

        <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200/80 dark:border-neutral-800 p-3.5 text-xs text-neutral-600 dark:text-neutral-300 mb-4 space-y-1">
          <div className="font-semibold text-neutral-800 dark:text-neutral-100">Checks performed:</div>
          <div>• SHA-256 Proof-of-Work &amp; browser API integrity</div>
          <div>• Hardware consistency &amp; VPN / Proxy detection</div>
        </div>

        {context?.turnstileSiteKey && (
          <div ref={turnstileRef} className="flex justify-center mb-4" />
        )}

        {stage !== 'done' && (
          <>
            <label className="flex items-start gap-2.5 text-xs text-neutral-600 dark:text-neutral-300 mb-5 cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={e => setConsent(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-neutral-900 dark:accent-emerald-500"
              />
              <span>I consent to automated device integrity and network security verification for this session.</span>
            </label>

            <button
              type="button"
              disabled={!canSubmit}
              onClick={handleVerify}
              className="w-full py-2.5 px-4 rounded-lg bg-neutral-900 dark:bg-emerald-500 hover:bg-neutral-800 dark:hover:bg-emerald-400 disabled:opacity-45 disabled:cursor-not-allowed text-white dark:text-neutral-950 text-xs font-semibold uppercase tracking-wider shadow cursor-pointer flex items-center justify-center gap-2"
            >
              <Lock className="w-3.5 h-3.5" />
              {stage === 'init' && 'Solving Security Challenge...'}
              {stage === 'ready' && 'Verify Device'}
              {stage === 'submitting' && 'Verifying...'}
              {stage === 'error' && 'Verification Unavailable'}
            </button>
          </>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
          >
            <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {stage === 'done' && resultData?.result && (
          <div
            role="status"
            className={`mt-4 p-4 rounded-xl border text-xs flex items-start gap-2.5 ${
              resultStatus === 'passed'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-200'
                : resultStatus === 'review'
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-200'
                  : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60 text-red-800 dark:text-red-200'
            }`}
          >
            {resultStatus === 'passed' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            ) : resultStatus === 'review' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
            )}
            <div>
              <div className="font-bold uppercase tracking-wide tabular-nums">
                {resultStatus} (Risk Score: {resultData.result.riskScore}/100)
              </div>
              <div className="mt-1">{resultData.result.reason}</div>
            </div>
          </div>
        )}

        <details className="astgat-disclosure mt-5 pt-4 border-t border-neutral-100 dark:border-neutral-800">
          <summary className="flex items-center justify-between text-[11px] text-neutral-400 rounded-md py-0.5">
            <span>Data Minimized • Zero Ad Tracking</span>
            <span className="inline-flex items-center gap-1 text-neutral-600 dark:text-neutral-300 font-semibold hover:underline">
              <ChevronDown className="disclosure-chevron w-3.5 h-3.5" />
              Privacy &amp; Data Policy
            </span>
          </summary>

          <div className="mt-3 p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200/80 dark:border-neutral-800 text-[11px] text-neutral-600 dark:text-neutral-300 space-y-2 leading-relaxed">
            <div>
              <strong className="text-neutral-800 dark:text-neutral-100">What we process:</strong> One-way cryptographic hashes of browser/hardware capabilities (WebGL, Canvas, Audio, CPU count) and your IP address solely to detect automated bots, VPNs/proxies, and duplicate accounts.
            </div>
            <div>
              <strong className="text-neutral-800 dark:text-neutral-100">Never collected:</strong> Passwords, personal files, browsing history, contacts, or cross-site advertising identifiers.
            </div>
            <div>
              <strong className="text-neutral-800 dark:text-neutral-100">Retention &amp; Rights (GDPR/CCPA):</strong> Verification records are retained only per the site owner&apos;s retention policy and can be erased upon request through the website administrator.
            </div>
          </div>
        </details>
      </div>
    </main>
  );
}
