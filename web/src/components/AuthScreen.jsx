import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Moon,
  ShieldCheck,
  Sun,
  X
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { TRANSLATIONS } from '../lib/i18n';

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

function getPasswordStrength(password) {
  if (!password) return { score: 0, label: '', color: 'bg-[#1c1814]/15 dark:bg-[#f3ede2]/15' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-[#b91c1c] dark:bg-[#e5484d]' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-[#d97706] dark:bg-[#e0a458]' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-[#156946] dark:bg-[#4cc38a]' };
  return { score: 4, label: 'Strong', color: 'bg-[#156946] dark:bg-[#4cc38a]' };
}

function buildAuthUrl(targetPath, email) {
  if (typeof window === 'undefined') return targetPath;
  const params = new URLSearchParams(window.location.search);
  if (email) params.set('email', email);
  else params.delete('email');
  const qs = params.toString();
  return qs ? `${targetPath}?${qs}` : targetPath;
}

export function AuthScreen({
  lang = 'en',
  setLang,
  theme,
  toggleTheme,
  authMode,
  setAuthMode,
  authForm,
  setAuthForm,
  authError,
  setAuthError,
  authNotice,
  setAuthNotice,
  authLoading,
  authSiteKey = '',
  verificationRequired = true,
  onSubmit
}) {
  const [showPassword, setShowPassword] = useState(false);
  const [widgetState, setWidgetState] = useState('idle');
  const [verificationToken, setVerificationToken] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(60);
  const [otpSubmitting, setOtpSubmitting] = useState(false);

  const otpId = useId();
  const otpHintId = useId();
  const passwordHintId = useId();
  const emailId = useId();
  const passwordId = useId();
  const isId = lang === 'id';
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const needsWidget = (authMode === 'register' || authMode === 'forgot') && verificationRequired;
  const isRecovery = authMode === 'forgot' || authMode === 'reset';
  const isOtp = authMode === 'otp';

  const strength = useMemo(() => getPasswordStrength(authForm.password), [authForm.password]);

  useEffect(() => {
    setWidgetState('idle');
    setVerificationToken('');
  }, [authMode]);

  useEffect(() => {
    if (!isOtp || otpCooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setOtpCooldown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOtp, otpCooldown]);

  function switchMode(next) {
    setAuthMode(next);
    setAuthError('');
    setAuthNotice('');
    if (typeof window !== 'undefined' && (next === 'login' || next === 'register')) {
      const targetPath = next === 'register' ? '/signup' : '/login';
      window.history.replaceState({}, '', buildAuthUrl(targetPath, authForm.email));
    }
  }

  async function runWidgetVerification() {
    if (widgetState === 'checking' || widgetState === 'verified') return;
    setWidgetState('checking');
    setAuthError('');
    try {
      const sdk = await loadAstgatSdk();
      if (!sdk?.verify) throw new Error('Verification widget unavailable');
      const res = await sdk.verify({
        baseUrl: '',
        siteKey: authSiteKey || undefined,
        action: authMode === 'register' ? 'register' : 'login'
      });
      if (!res?.verificationToken || res.status === 'blocked') {
        setWidgetState('error');
        setVerificationToken('');
        setAuthError(t.emailVerification.widgetBlocked);
        return;
      }
      setVerificationToken(res.verificationToken);
      setWidgetState('verified');
    } catch (err) {
      setWidgetState('error');
      setVerificationToken('');
      setAuthError(err?.message || t.emailVerification.widgetBlocked);
    }
  }

  function handleFormSubmit(e) {
    if (needsWidget && !verificationToken) {
      e.preventDefault();
      setAuthError(t.emailVerification.widgetRequired);
      return;
    }
    onSubmit(e, { verificationToken });
  }

  async function handleOtpSubmit(e) {
    e.preventDefault();
    const code = otpCode.replace(/\D/g, '');
    if (code.length < 6 || otpSubmitting) return;
    setOtpSubmitting(true);
    setAuthError('');
    try {
      const res = await fetch('/api/dashboard/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token: code, email: authForm.email })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Invalid or expired verification code');
      const nextParam = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('next') : '';
      if (nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')) {
        window.location.assign(nextParam);
        return;
      }
      window.location.assign('/dashboard');
    } catch (err) {
      setAuthError(err?.message || 'Invalid or expired verification code');
    } finally {
      setOtpSubmitting(false);
    }
  }

  async function handleOtpResend() {
    if (otpCooldown > 0) return;
    setAuthError('');
    setAuthNotice('');
    try {
      const res = await fetch('/api/dashboard/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: authForm.email })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Unable to resend code');
      setOtpCooldown(60);
      setAuthNotice(isId ? 'Kode verifikasi baru telah dikirim.' : 'A new 6-digit code has been sent.');
    } catch (err) {
      setAuthError(err?.message || 'Unable to resend code');
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#faf7f2] dark:bg-[#141210] text-[#1c1814] dark:text-[#f3ede2]">
      {/* Left Column: 48% Auth Panel */}
      <div className="w-full lg:w-[48%] min-h-screen flex flex-col justify-between px-6 sm:px-10 lg:px-14 py-7 border-b lg:border-b-0 lg:border-r border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf7f2] dark:bg-[#141210]">
        {/* Top bar */}
        <div className="w-full max-w-[400px] mx-auto flex items-center justify-between gap-3">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>{isId ? 'Kembali ke beranda' : 'Back to Asterlyth'}</span>
          </a>

          <div className="flex items-center gap-1.5">
            {setLang && (
              <LanguageSwitcher
                lang={lang}
                setLang={setLang}
                label={isId ? 'Bahasa' : 'Language'}
                compact
                placement="down"
                align="right"
              />
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#fffdf9] dark:bg-[#1c1916] text-[#574f45] dark:text-[#e7dfd3] hover:bg-[#f3ede3] dark:hover:bg-[#26221e] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#e0a458]" strokeWidth={1.5} /> : <Moon className="w-4 h-4" strokeWidth={1.5} />}
            </button>
          </div>
        </div>

        {/* Focused Auth Card */}
        <div className="w-full max-w-[400px] mx-auto my-auto py-8">
          <div className="flex items-center gap-3 mb-6">
            <BrandLogo size="lg" />
            <div>
              <h1 className="font-serif font-normal text-2xl leading-none text-[#1c1814] dark:text-[#f3ede2]">
                {isOtp && (isId ? 'Verifikasi email' : 'Verify your email')}
                {authMode === 'login' && (isId ? 'Masuk ke Asterlyth' : 'Sign in to Asterlyth')}
                {authMode === 'register' && (isId ? 'Buat akun developer' : 'Create developer account')}
                {authMode === 'forgot' && (isId ? 'Reset kata sandi' : 'Reset your password')}
                {authMode === 'reset' && (isId ? 'Kata sandi baru' : 'Choose a new password')}
              </h1>
              <p className="text-xs text-[#635b50] dark:text-[#948b7e] mt-1.5">
                {isOtp && (isId ? `Masukkan 6 digit kode untuk ${authForm.email || 'email Anda'}` : `Enter the 6-digit code sent to ${authForm.email || 'your email'}`)}
                {authMode === 'login' && (isId ? 'Akses dasbor verifikasi & kunci API Anda' : 'Access your verification dashboard and API keys')}
                {authMode === 'register' && (isId ? 'Buat akun dengan email dan kata sandi' : 'Create an account with your email and a password')}
                {authMode === 'forgot' && (isId ? 'Kami akan mengirim tautan reset sekali pakai' : 'We will send a one-time reset link')}
                {authMode === 'reset' && (isId ? 'Perbarui kata sandi untuk melanjutkan' : 'Update your password to continue')}
              </p>
            </div>
          </div>

          {authError && (
            <div role="alert" className="mb-4 px-3.5 py-2.5 rounded-lg bg-[#b91c1c]/8 dark:bg-[#e5484d]/12 border border-[#b91c1c]/25 dark:border-[#e5484d]/30 text-xs text-[#991b1b] dark:text-[#fca5a5]">
              {authError}
            </div>
          )}

          {authNotice && (
            <div role="status" className="mb-4 px-3.5 py-2.5 rounded-lg bg-[#156946]/8 dark:bg-[#4cc38a]/12 border border-[#156946]/25 dark:border-[#4cc38a]/30 text-xs text-[#156946] dark:text-[#86efac]">
              {authNotice}
            </div>
          )}

          {isOtp ? (
            <form method="POST" onSubmit={handleOtpSubmit} className="space-y-4">
              <div>
                <label htmlFor={otpId} className="block text-xs font-medium text-[#574f45] dark:text-[#b8afa2] mb-1">
                  {isId ? 'Kode verifikasi' : 'Verification code'}
                </label>
                <p id={otpHintId} className="text-xs text-[#635b50] dark:text-[#948b7e] mb-2">
                  {isId ? 'Masukkan 6 digit kode numerik dari email Anda' : 'Enter the 6-digit numeric code from your email'}
                </p>
                <input
                  id={otpId}
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  aria-describedby={otpHintId}
                  enterKeyHint="done"
                  required
                  value={otpCode}
                  onChange={e => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full min-h-12 px-4 text-center font-mono text-xl tracking-[0.45em] rounded-lg border border-[#1c1814]/20 dark:border-[#f3ede2]/20 bg-[#fffdf9] dark:bg-[#1c1916] text-[#1c1814] dark:text-[#f3ede2] placeholder-[#635b50]/35 dark:placeholder-[#948b7e]/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#156946] dark:focus-visible:outline-[#4cc38a]"
                />
              </div>

              <button
                type="submit"
                disabled={otpSubmitting || otpCode.length < 6}
                className="w-full min-h-11 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] hover:bg-[#312a22] dark:hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed text-[#faf7f2] dark:text-[#141210] text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#156946] dark:focus-visible:outline-[#4cc38a]"
              >
                {otpSubmitting ? (isId ? 'Memverifikasi...' : 'Verifying...') : (isId ? 'Verifikasi Kode' : 'Verify Code')}
              </button>

              <div className="flex items-center justify-between text-xs text-[#635b50] dark:text-[#948b7e] pt-1">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="min-h-9 hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer"
                >
                  {isId ? 'Kembali ke masuk' : 'Back to sign in'}
                </button>
                <button
                  type="button"
                  disabled={otpCooldown > 0}
                  onClick={handleOtpResend}
                  className="min-h-9 font-medium text-[#156946] dark:text-[#4cc38a] disabled:text-[#635b50]/60 dark:disabled:text-[#948b7e]/60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {otpCooldown > 0
                    ? (isId ? `Kirim ulang (${otpCooldown}d)` : `Resend in ${otpCooldown}s`)
                    : (isId ? 'Kirim ulang kode' : 'Resend code')}
                </button>
              </div>
            </form>
          ) : (
            <form method="POST" onSubmit={handleFormSubmit} className="space-y-4">
              {authMode !== 'reset' && (
                <div>
                  <label htmlFor={emailId} className="block text-xs font-medium text-[#574f45] dark:text-[#b8afa2] mb-1.5">
                    {isId ? 'Alamat Email' : 'Email Address'}
                  </label>
                  <input
                    id={emailId}
                    name="email"
                    type="email"
                    autoComplete="username"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint={authMode === 'forgot' ? 'done' : 'next'}
                    required
                    value={authForm.email}
                    onChange={e => setAuthForm({ ...authForm, email: e.target.value })}
                    placeholder="dev@company.com"
                    className="w-full min-h-11 px-3 text-base sm:text-sm rounded-lg border border-[#1c1814]/18 dark:border-[#f3ede2]/18 bg-[#fffdf9] dark:bg-[#1c1916] text-[#1c1814] dark:text-[#f3ede2] placeholder-[#635b50]/55 dark:placeholder-[#948b7e]/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#156946] dark:focus-visible:outline-[#4cc38a]"
                  />
                </div>
              )}

              {authMode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor={passwordId} className="block text-xs font-medium text-[#574f45] dark:text-[#b8afa2]">
                      {authMode === 'reset'
                        ? (isId ? 'Kata Sandi Baru' : 'New Password')
                        : (isId ? 'Kata Sandi' : 'Password')}
                    </label>
                    {authMode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-xs font-medium text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer"
                      >
                        {isId ? 'Lupa kata sandi?' : 'Forgot password?'}
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id={passwordId}
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                      enterKeyHint="done"
                      minLength={authMode === 'register' ? 8 : 6}
                      aria-describedby={authMode === 'register' ? passwordHintId : undefined}
                      required
                      value={authForm.password}
                      onChange={e => setAuthForm({ ...authForm, password: e.target.value })}
                      placeholder={
                        authMode === 'login'
                          ? '••••••••••••'
                          : (isId ? 'Minimal 8 karakter' : 'Minimum 8 characters')
                      }
                      className="w-full min-h-11 pl-3 pr-11 text-base sm:text-sm rounded-lg border border-[#1c1814]/18 dark:border-[#f3ede2]/18 bg-[#fffdf9] dark:bg-[#1c1916] text-[#1c1814] dark:text-[#f3ede2] placeholder-[#635b50]/55 dark:placeholder-[#948b7e]/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#156946] dark:focus-visible:outline-[#4cc38a]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(v => !v)}
                      aria-label={showPassword ? (isId ? 'Sembunyikan kata sandi' : 'Hide password') : (isId ? 'Tampilkan kata sandi' : 'Show password')}
                      aria-pressed={showPassword}
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-h-9 min-w-9 inline-flex items-center justify-center rounded-md text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#156946] dark:focus-visible:outline-[#4cc38a]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.5} /> : <Eye className="w-4 h-4" strokeWidth={1.5} />}
                    </button>
                  </div>

                  {authMode === 'register' && (
                    <div id={passwordHintId} aria-live="polite" className="mt-2">
                      {authForm.password.length > 0 && (
                        <div className="grid grid-cols-4 gap-1.5 mb-1">
                          {[1, 2, 3, 4].map(level => (
                            <div
                              key={level}
                              className={`h-1 rounded-full transition-colors ${
                                strength.score >= level ? strength.color : 'bg-[#1c1814]/10 dark:bg-[#f3ede2]/10'
                              }`}
                            />
                          ))}
                        </div>
                      )}
                      <p className="text-xs text-[#635b50] dark:text-[#948b7e]">
                        {authForm.password.length > 0
                          ? (
                            <>
                              {isId ? 'Kekuatan:' : 'Strength:'}{' '}
                              <span className="font-medium text-[#1c1814] dark:text-[#f3ede2]">{strength.label}</span>
                            </>
                          )
                          : (isId ? 'Minimal 8 karakter' : 'Minimum 8 characters')}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {needsWidget && (
                <div
                  role="group"
                  aria-label={t.emailVerification.widgetTitle}
                  className="min-h-16 px-3.5 py-3 rounded-[10px] border border-[#1c1814]/14 dark:border-[#f3ede2]/14 bg-[#fffdf9] dark:bg-[#1c1916] text-[#1c1814] dark:text-[#f3ede2] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={runWidgetVerification}
                      disabled={widgetState === 'checking' || widgetState === 'verified'}
                      aria-label={
                        widgetState === 'checking'
                          ? t.emailVerification.widgetChecking
                          : widgetState === 'verified'
                            ? t.emailVerification.widgetVerified
                            : t.emailVerification.widgetPrompt
                      }
                      className={`w-7 h-7 rounded-[6px] border-[1.5px] inline-flex items-center justify-center shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#156946] dark:focus-visible:outline-[#4cc38a] ${
                        widgetState === 'verified'
                          ? 'border-[#156946] bg-[#156946] text-[#faf7f2] cursor-default'
                          : widgetState === 'checking'
                            ? 'border-transparent text-[#156946] dark:text-[#4cc38a] cursor-wait'
                            : widgetState === 'error'
                              ? 'border-[#b91c1c] bg-[#b91c1c]/12 text-[#b91c1c] dark:text-[#e5484d] cursor-pointer'
                              : 'border-[#1c1814]/38 dark:border-[#f3ede2]/45 hover:border-[#1c1814]/70 dark:hover:border-[#f3ede2]/75 bg-transparent cursor-pointer'
                      }`}
                    >
                      {widgetState === 'checking' && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
                      {widgetState === 'verified' && <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />}
                      {widgetState === 'error' && <X className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />}
                    </button>
                    <span
                      role="status"
                      aria-live="polite"
                      className="text-[13px] font-medium leading-[1.3] text-[#1c1814] dark:text-[#f3ede2]"
                    >
                      {widgetState === 'idle' && t.emailVerification.widgetPrompt}
                      {widgetState === 'checking' && t.emailVerification.widgetChecking}
                      {widgetState === 'verified' && t.emailVerification.widgetVerified}
                      {widgetState === 'error' && t.emailVerification.widgetPrompt}
                    </span>
                  </div>

                  <div className="flex flex-col items-end gap-0.5 shrink-0 text-right">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium opacity-85">
                      <img
                        src="/logo.webp"
                        alt=""
                        width={14}
                        height={14}
                        className="rounded-[3px] object-cover bg-[#141210]"
                      />
                      Asterlyth
                    </span>
                    <span className="text-[10px] opacity-65">
                      <a href="/privacy" target="_blank" rel="noopener" className="hover:underline">
                        {isId ? 'Privasi' : 'Privacy'}
                      </a>
                      {' · '}
                      <a href="/terms" target="_blank" rel="noopener" className="hover:underline">
                        {isId ? 'Ketentuan' : 'Terms'}
                      </a>
                    </span>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                aria-busy={authLoading}
                className="w-full min-h-11 rounded-lg bg-[#1c1814] dark:bg-[#f3ede2] hover:bg-[#312a22] dark:hover:bg-white disabled:opacity-55 disabled:cursor-not-allowed text-[#faf7f2] dark:text-[#141210] text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#156946] dark:focus-visible:outline-[#4cc38a]"
              >
                {authMode === 'login' && (authLoading ? (isId ? 'Masuk...' : 'Signing In...') : (isId ? 'Masuk' : 'Sign In'))}
                {authMode === 'register' && (authLoading ? (isId ? 'Membuat Akun...' : 'Creating Account...') : (isId ? 'Buat Akun' : 'Create Account'))}
                {authMode === 'forgot' && (authLoading ? (isId ? 'Mengirim Tautan...' : 'Sending Reset Link...') : (isId ? 'Kirim Tautan Reset' : 'Send Reset Link'))}
                {authMode === 'reset' && (authLoading ? (isId ? 'Memperbarui...' : 'Updating Password...') : (isId ? 'Perbarui Kata Sandi' : 'Update Password'))}
              </button>

              {!isRecovery ? (
                <p className="text-center text-xs text-[#635b50] dark:text-[#948b7e] pt-1">
                  {authMode === 'login' ? (
                    <>
                      {isId ? 'Belum punya akun?' : 'New to Asterlyth?'}{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('register')}
                        className="font-medium text-[#156946] dark:text-[#4cc38a] hover:underline cursor-pointer"
                      >
                        {isId ? 'Buat akun' : 'Create an account'}
                      </button>
                    </>
                  ) : (
                    <>
                      {isId ? 'Sudah punya akun?' : 'Already have an account?'}{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className="font-medium text-[#156946] dark:text-[#4cc38a] hover:underline cursor-pointer"
                      >
                        {isId ? 'Masuk' : 'Sign in'}
                      </button>
                    </>
                  )}
                </p>
              ) : (
                <p className="text-center text-xs text-[#635b50] dark:text-[#948b7e] pt-1">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-medium text-[#156946] dark:text-[#4cc38a] hover:underline cursor-pointer"
                  >
                    {isId ? 'Kembali ke halaman masuk' : 'Back to sign in'}
                  </button>
                </p>
              )}
            </form>
          )}
        </div>

        {/* High-Trust Footer */}
        <footer className="w-full max-w-[400px] mx-auto pt-4 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#574f45] dark:text-[#b8afa2]">
          <div className="flex flex-wrap items-center gap-3">
            <a href="/docs" className="hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors">Docs</a>
            <a href="/security" className="hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors">Security</a>
            <a href="/changelog" className="hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors">Changelog</a>
            <a href="mailto:support@asterax.xyz" className="hover:text-[#1c1814] dark:hover:text-[#f3ede2] transition-colors">support@asterax.xyz</a>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-xs px-2.5 py-1 rounded-full border border-[#156946]/25 dark:border-[#4cc38a]/25 bg-[#156946]/8 dark:bg-[#4cc38a]/10 text-[#156946] dark:text-[#4cc38a]">
            <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            Protected by Asterlyth
          </span>
        </footer>
      </div>

      {/* Right Column: 52% Minimal Architectural Canvas (Desktop only) */}
      <aside className="hidden lg:flex lg:w-[52%] relative overflow-hidden flex-col justify-between px-12 xl:px-16 py-10 bg-[#f4efe6] dark:bg-[#100e0d]">
        {/* Subtle dot-grid pattern */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-40 dark:opacity-20 bg-[radial-gradient(#1c1814_0.75px,transparent_0.75px)] dark:bg-[radial-gradient(#f3ede2_0.75px,transparent_0.75px)] [background-size:20px_20px]"
        />

        <div aria-hidden="true" className="h-4" />

        {/* Centerpiece Emblem & Editorial Headline */}
        <div className="relative max-w-md mx-auto w-full text-center flex flex-col items-center">
          <div className="relative flex items-center justify-center w-28 h-28 mb-8">
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-full border border-[#1c1814]/10 dark:border-[#f3ede2]/10"
            />
            <span
              aria-hidden="true"
              className="absolute inset-3 rounded-full border border-[#156946]/25 dark:border-[#4cc38a]/25"
            />
            <div className="relative w-14 h-14 rounded-2xl border border-[#1c1814]/12 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#141210] flex items-center justify-center">
              <BrandLogo size="lg" />
            </div>
          </div>

          <h2 className="font-serif font-normal text-3xl tracking-tight text-[#1c1814] dark:text-[#f3ede2]">
            {isId ? 'Tahan bot dan akun ganda' : 'Stop bots and alt accounts'}
          </h2>
          <p className="text-sm text-[#574f45] dark:text-[#948b7e] mt-3 leading-relaxed max-w-sm">
            {isId
              ? 'Saring pendaftaran palsu tanpa menghambat pengguna asli.'
              : 'Block fake signups without slowing real users.'}
          </p>
        </div>

        {/* Minimal Horizontal Metadata Strip */}
        <div className="relative text-center">
          <p className="font-mono text-xs tracking-wide text-[#635b50] dark:text-[#948b7e]">
            Fast checks · Zero trackers · Fail-open safe
          </p>
        </div>
      </aside>
    </div>
  );
}
