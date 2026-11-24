import React, { useId, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Moon, ShieldCheck, Sun } from 'lucide-react';

export function AuthScreen({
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
  onSubmit
}) {
  const [showPassword, setShowPassword] = useState(false);
  const nameId = useId();
  const emailId = useId();
  const passwordId = useId();

  const isRecovery = authMode === 'forgot' || authMode === 'reset';

  function switchMode(next) {
    setAuthMode(next);
    setAuthError('');
    setAuthNotice('');
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-100 dark:bg-neutral-950 p-4">
      <div className="w-full max-w-md bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 shadow-md p-7">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <a
              href="/"
              aria-label="Back to ASTGAT home"
              className="w-10 h-10 rounded-lg bg-neutral-900 dark:bg-emerald-600 text-white flex items-center justify-center shadow shrink-0"
            >
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </a>
            <div>
              <h1 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">ASTGAT Security Cloud</h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">Anti-Alt, Browser Integrity &amp; VPN Detection</p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="p-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-700 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        {!isRecovery ? (
          <div className="grid grid-cols-2 gap-1 bg-neutral-100 dark:bg-neutral-800 p-1 rounded-lg mb-5">
            <button
              type="button"
              aria-pressed={authMode === 'login'}
              onClick={() => switchMode('login')}
              className={`py-2 text-xs font-semibold rounded-md cursor-pointer ${authMode === 'login' ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-sm' : 'text-neutral-500 dark:text-neutral-400'}`}
            >
              Sign In
            </button>
            <button
              type="button"
              aria-pressed={authMode === 'register'}
              onClick={() => switchMode('register')}
              className={`py-2 text-xs font-semibold rounded-md cursor-pointer ${authMode === 'register' ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-sm' : 'text-neutral-500 dark:text-neutral-400'}`}
            >
              Create Account
            </button>
          </div>
        ) : (
          <div className="mb-5">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to Sign In
            </button>
            <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
              {authMode === 'forgot' ? 'Reset your password' : 'Choose a new password'}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              {authMode === 'forgot'
                ? 'Enter your developer email and we will send a one-time reset link.'
                : 'Enter a new password to regain access to your developer dashboard.'}
            </p>
          </div>
        )}

        {authError && (
          <div role="alert" className="mb-4 px-3 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
            {authError}
          </div>
        )}

        {authNotice && (
          <div role="status" className="mb-4 px-3 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-800 dark:text-emerald-200">
            {authNotice}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-3.5">
          {authMode === 'register' && (
            <div>
              <label htmlFor={nameId} className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Developer / Organization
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
                placeholder="Acme Corp"
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 focus:border-neutral-900 dark:focus:border-emerald-500"
              />
            </div>
          )}

          {authMode !== 'reset' && (
            <div>
              <label htmlFor={emailId} className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Email Address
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
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 focus:border-neutral-900 dark:focus:border-emerald-500"
              />
            </div>
          )}

          {authMode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor={passwordId} className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  {authMode === 'reset' ? 'New Password' : 'Password'}
                </label>
                {authMode === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs font-medium text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-emerald-400 cursor-pointer"
                  >
                    Forgot password?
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
                  placeholder="Minimum 6 characters"
                  className="w-full pl-3 pr-10 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 focus:border-neutral-900 dark:focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={authLoading}
            aria-busy={authLoading}
            className="w-full py-2.5 rounded-lg bg-neutral-900 dark:bg-emerald-600 hover:bg-neutral-800 dark:hover:bg-emerald-500 disabled:opacity-55 disabled:cursor-not-allowed text-white text-xs font-semibold uppercase tracking-wider shadow cursor-pointer"
          >
            {authMode === 'login' && (authLoading ? 'Signing In...' : 'Sign In')}
            {authMode === 'register' && (authLoading ? 'Creating Account...' : 'Create Developer Account')}
            {authMode === 'forgot' && (authLoading ? 'Sending Reset Link...' : 'Send Reset Link')}
            {authMode === 'reset' && (authLoading ? 'Updating Password...' : 'Update Password')}
          </button>
        </form>
      </div>
    </div>
  );
}
