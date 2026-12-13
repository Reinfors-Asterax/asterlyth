import React from 'react';
import { Lock, Moon, Sun } from 'lucide-react';

export function AdminAuthGate({ theme, toggleTheme, copy = {} }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#faf7f2] dark:bg-[#141210] text-[#1c1814] dark:text-[#f3ede2] p-4">
      <div className="w-full max-w-sm bg-[#fffdf9] dark:bg-[#1c1916] rounded-2xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 shadow-[0_12px_32px_rgba(20,18,16,0.08)] p-7">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[10px] bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] flex items-center justify-center">
              <Lock className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h1 className="font-serif font-normal text-xl leading-none">{copy.title || 'Operations Console'}</h1>
              <p className="text-[11px] font-mono text-[#635b50] dark:text-[#948b7e] mt-1">
                {copy.subtitle || 'Restricted Administrator Access'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? (copy.lightTheme || 'Switch to light theme') : (copy.darkTheme || 'Switch to dark theme')}
            className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-lg border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#faf7f2] dark:bg-[#211e1a] text-[#574f45] dark:text-[#e7dfd3] hover:bg-[#f3ede3] dark:hover:bg-[#2a2621] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-[#e0a458]" strokeWidth={1.5} /> : <Moon className="w-4 h-4" strokeWidth={1.5} />}
          </button>
        </div>

        <p className="text-sm text-[#635b50] dark:text-[#b8afa2] mb-4">
          {copy.body || 'Sign in to your dashboard as usual. Open the operations console only when you choose it from the dashboard.'}
        </p>
        <a
          href="/dashboard"
          className="w-full h-10 rounded-[10px] bg-[#1c1814] dark:bg-[#f3ede2] text-[#faf7f2] dark:text-[#141210] text-xs font-medium tracking-wide flex items-center justify-center hover:opacity-92 transition-opacity"
        >
          {copy.backBtn || 'Return to dashboard'}
        </a>
      </div>
    </div>
  );
}
