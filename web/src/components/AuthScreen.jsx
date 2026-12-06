import React, { useEffect, useId, useState } from 'react';
import { ArrowLeft, Check, Eye, EyeOff, Loader2, Moon, ShieldCheck, Sun, X } from 'lucide-react';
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
  const [widgetState, setWidgetState] = useState('idle'); // idle | checking | verified | error
  const [verificationToken, setVerificationToken] = useState('');
  const nameId = useId();
  const emailId = useId();
  const passwordId = useId();
  const isId = lang === 'id';
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const needsWidget = (authMode === 'register' || authMode === 'forgot') && verificationRequired;

  useEffect(() => {
    setWidgetState('idle');
    setVerificationToken('');
  }, [authMode]);

  const isRecovery = authMode === 'forgot' || authMode === 'reset';

  function switchMode(next) {
    setAuthMode(next);
    setAuthError('');
    setAuthNotice('');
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

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#faf8f5] dark:bg-[#0e0d0c] text-[#1c1814] dark:text-[#f3ede2] p-4">
      <div className="asterlyth-animate-in w-full max-w-md bg-[#ffffff] dark:bg-[#141312] rounded-[12px] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 shadow-[0_12px_32px_rgba(20,18,16,0.08)] p-7">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3 min-w-0">
            <a
              href="/"
              aria-label={isId ? 'Kembali ke beranda Asterlyth' : 'Back to Asterlyth home'}
              className="shrink-0 rounded-[10px]"
            >
              <BrandLogo size="xl" />
            </a>
            <div className="min-w-0">
              <h1 className="font-serif font-normal text-2xl leading-none text-[#1c1814] dark:text-[#f3ede2]">Asterlyth</h1>
              <p className="text-xs text-[#635b50] dark:text-[#948b7e] mt-1">
                {isId ? 'Dasbor developer & verifikasi perangkat' : 'Developer dashboard & device verification'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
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
              className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-[8px] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#211e1a] text-[#574f45] dark:text-[#e7dfd3] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#e0a458]" strokeWidth={1.5} /> : <Moon className="w-4 h-4" strokeWidth={1.5} />}
            </button>
          </div>
        </div>

        {!isRecovery ? (
          <div className="grid grid-cols-2 gap-1 bg-[#f3ede3] dark:bg-[#141210] border border-[#1c1814]/10 dark:border-[#f3ede2]/10 p-1 rounded-[10px] mb-5">
            <button
              type="button"
              aria-pressed={authMode === 'login'}
              onClick={() => switchMode('login')}
              className={`min-h-9 py-2 text-xs font-medium rounded-[8px] transition-colors cursor-pointer ${
                authMode === 'login'
                  ? 'bg-[#fffdf9] dark:bg-[#26221e] text-[#1c1814] dark:text-[#f3ede2] shadow-[0_1px_2px_rgba(28,24,20,0.06)]'
                  : 'text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
              }`}
            >
              {isId ? 'Masuk' : 'Sign In'}
            </button>
            <button
              type="button"
              aria-pressed={authMode === 'register'}
              onClick={() => switchMode('register')}
              className={`min-h-9 py-2 text-xs font-medium rounded-[8px] transition-colors cursor-pointer ${
                authMode === 'register'
                  ? 'bg-[#fffdf9] dark:bg-[#26221e] text-[#1c1814] dark:text-[#f3ede2] shadow-[0_1px_2px_rgba(28,24,20,0.06)]'
                  : 'text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
              }`}
            >
              {isId ? 'Buat Akun' : 'Create Account'}
            </button>
          </div>
        ) : (
          <div className="mb-5">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              {isId ? 'Kembali ke Masuk' : 'Back to Sign In'}
            </button>
            <h2 className="font-serif font-normal text-xl text-[#1c1814] dark:text-[#f3ede2]">
              {authMode === 'forgot'
                ? (isId ? 'Reset kata sandi' : 'Reset your password')
                : (isId ? 'Buat kata sandi baru' : 'Choose a new password')}
            </h2>
            <p className="text-xs text-[#574f45] dark:text-[#b8afa2] mt-1">
              {authMode === 'forgot'
                ? (isId ? 'Masukkan email developer Anda untuk menerima tautan reset sekali pakai.' : 'Enter your developer email and we will send a one-time reset link.')
                : (isId ? 'Masukkan kata sandi baru untuk kembali mengakses dasbor.' : 'Enter a new password to regain access to your developer dashboard.')}
            </p>
          </div>
        )}

        {authError && (
          <div role="alert" className="mb-4 px-3.5 py-2.5 rounded-[8px] bg-[#b91c1c]/8 dark:bg-[#e5484d]/12 border border-[#b91c1c]/25 dark:border-[#e5484d]/30 text-xs text-[#991b1b] dark:text-[#fca5a5]">
            {authError}
          </div>
        )}

        {authNotice && (
          <div role="status" className="mb-4 px-3.5 py-2.5 rounded-[8px] bg-[#156946]/8 dark:bg-[#4cc38a]/12 border border-[#156946]/25 dark:border-[#4cc38a]/30 text-xs text-[#156946] dark:text-[#86efac]">
            {authNotice}
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="space-y-4">
          {authMode === 'register' && (
            <div>
              <label htmlFor={nameId} className="block text-xs font-medium text-[#574f45] dark:text-[#b8afa2] mb-1.5">
                {isId ? 'Nama Developer / Organisasi' : 'Developer / Organization'}
              </label>
              <input
                id={nameId}
                name="name"
                type="text"
                autoComplete="name"
                enterKeyHint="next"
                required
                value={authForm.name}
                onChange={e => setAuthForm({ ...authForm, name: e.target.value })}
                placeholder="Asterax Studio"
                className="w-full h-[38px] px-3 text-sm rounded-[8px] border border-[#1c1814]/18 dark:border-[#f3ede2]/18 bg-[#faf8f5] dark:bg-[#0e0d0c] text-[#1c1814] dark:text-[#f3ede2] placeholder-[#635b50]/60 dark:placeholder-[#948b7e]/60"
              />
            </div>
          )}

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
                spellCheck={false}
                enterKeyHint={authMode === 'forgot' ? 'done' : 'next'}
                required
                value={authForm.email}
                onChange={e => setAuthForm({ ...authForm, email: e.target.value })}
                placeholder="dev@example.com"
                className="w-full h-[38px] px-3 text-sm rounded-[8px] border border-[#1c1814]/18 dark:border-[#f3ede2]/18 bg-[#faf8f5] dark:bg-[#0e0d0c] text-[#1c1814] dark:text-[#f3ede2] placeholder-[#635b50]/60 dark:placeholder-[#948b7e]/60"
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
                  minLength={6}
                  required
                  value={authForm.password}
                  onChange={e => setAuthForm({ ...authForm, password: e.target.value })}
                  placeholder={isId ? 'Minimal 6 karakter' : 'Minimum 6 characters'}
                  className="w-full h-[38px] pl-3 pr-10 text-sm rounded-[8px] border border-[#1c1814]/18 dark:border-[#f3ede2]/18 bg-[#faf8f5] dark:bg-[#0e0d0c] text-[#1c1814] dark:text-[#f3ede2] placeholder-[#635b50]/60 dark:placeholder-[#948b7e]/60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? (isId ? 'Sembunyikan kata sandi' : 'Hide password') : (isId ? 'Tampilkan kata sandi' : 'Show password')}
                  aria-pressed={showPassword}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-[6px] text-[#635b50] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.5} /> : <Eye className="w-4 h-4" strokeWidth={1.5} />}
                </button>
              </div>
            </div>
          )}

          {needsWidget && (
            <div className="rounded-[10px] border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#faf8f5] dark:bg-[#0e0d0c] p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-medium text-[#635b50] dark:text-[#948b7e]">
                  {t.emailVerification.widgetTitle}
                </span>
                <ShieldCheck className="w-3.5 h-3.5 text-[#156946] dark:text-[#4cc38a]" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <button
                type="button"
                onClick={runWidgetVerification}
                disabled={widgetState === 'checking' || widgetState === 'verified'}
                className={`w-full min-h-[38px] px-3 rounded-[8px] border text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                  widgetState === 'verified'
                    ? 'border-[#156946]/35 bg-[#156946]/10 text-[#156946] dark:text-[#4cc38a] cursor-default'
                    : widgetState === 'error'
                      ? 'border-[#b91c1c]/35 bg-[#b91c1c]/8 text-[#991b1b] dark:text-[#fca5a5]'
                      : 'border-[#1c1814]/18 dark:border-[#f3ede2]/18 bg-[#ffffff] dark:bg-[#171513] text-[#1c1814] dark:text-[#f3ede2] hover:bg-[#f3ede3] dark:hover:bg-[#211e1a]'
                }`}
              >
                <span className="flex items-center gap-2">
                  {widgetState === 'checking' && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  {widgetState === 'verified' && <Check className="w-4 h-4" strokeWidth={2} aria-hidden="true" />}
                  {widgetState === 'error' && <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />}
                  <span>
                    {widgetState === 'idle' && t.emailVerification.widgetPrompt}
                    {widgetState === 'checking' && t.emailVerification.widgetChecking}
                    {widgetState === 'verified' && t.emailVerification.widgetVerified}
                    {widgetState === 'error' && t.emailVerification.widgetPrompt}
                  </span>
                </span>
                <span className="text-[10px] font-mono opacity-65">ASTGAT</span>
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={authLoading}
            aria-busy={authLoading}
            className="w-full h-[38px] rounded-[8px] bg-[#1c1814] dark:bg-[#f3ede2] hover:bg-[#312a22] dark:hover:bg-white disabled:opacity-55 disabled:cursor-not-allowed text-[#faf7f2] dark:text-[#141210] text-sm font-medium transition-colors cursor-pointer"
          >
            {authMode === 'login' && (authLoading ? (isId ? 'Masuk...' : 'Signing In...') : (isId ? 'Masuk' : 'Sign In'))}
            {authMode === 'register' && (authLoading ? (isId ? 'Membuat Akun...' : 'Creating Account...') : (isId ? 'Buat Akun Developer' : 'Create Developer Account'))}
            {authMode === 'forgot' && (authLoading ? (isId ? 'Mengirim Tautan...' : 'Sending Reset Link...') : (isId ? 'Kirim Tautan Reset' : 'Send Reset Link'))}
            {authMode === 'reset' && (authLoading ? (isId ? 'Memperbarui...' : 'Updating Password...') : (isId ? 'Perbarui Kata Sandi' : 'Update Password'))}
          </button>
        </form>
      </div>
    </div>
  );
}
