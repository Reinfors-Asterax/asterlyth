import React, { useId, useRef } from 'react';
import { Check, Copy } from 'lucide-react';

export function QuickstartSection({ t, sdkTab, setSdkTab, activeSnippet, copied, onCopy }) {
  const tabBaseId = useId();
  const tabRefs = useRef([]);

  function handleTabKeyDown(event, index) {
    const tabs = t.sdkTabs.tabs;
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setSdkTab(tabs[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <section id="quickstart" className="scroll-mt-16 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf8f5] dark:bg-[#0e0d0c]">
      <div data-reveal-section className="landing-reveal max-w-6xl mx-auto px-6 py-24 sm:py-28 space-y-10">
        <div className="space-y-2.5 max-w-2xl">
          <h2 className="landing-section-title font-sans font-semibold text-[#1c1814] dark:text-[#f3ede2]">
            {t.sdkTabs.heading}
          </h2>
          <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2]">
            {t.sdkTabs.subheading}
          </p>
        </div>

        <div className="landing-glass-stage rounded-2xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#ffffff] dark:bg-[#141312] overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-4 sm:px-5 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#f3efe9] dark:bg-[#1c1b19]">
            <div className="flex items-center gap-4 overflow-x-auto">
              <div className="hidden sm:flex items-center gap-1.5 shrink-0" aria-hidden="true">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1c1814]/15 dark:bg-[#f3ede2]/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#1c1814]/15 dark:bg-[#f3ede2]/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#1c1814]/15 dark:bg-[#f3ede2]/15" />
              </div>
              <div
                role="tablist"
                aria-label={t.sdkTabs.tablistLabel}
                className="flex items-center gap-1"
              >
                {t.sdkTabs.tabs.map((item, idx) => {
                  const selected = sdkTab === item.id;
                  return (
                    <button
                      key={item.id}
                      ref={el => { tabRefs.current[idx] = el; }}
                      id={`${tabBaseId}-${item.id}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setSdkTab(item.id)}
                      onKeyDown={e => handleTabKeyDown(e, idx)}
                      className={`landing-tab px-3 py-3.5 text-xs font-mono whitespace-nowrap cursor-pointer transition-colors ${
                        selected
                          ? 'text-[#1c1814] dark:text-[#f3ede2] font-medium'
                          : 'text-[#6b6257] dark:text-[#948b7e] hover:text-[#1c1814] dark:hover:text-[#f3ede2]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={onCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#1c1814]/15 dark:border-[#f3ede2]/15 bg-[#ffffff] dark:bg-[#141312] text-xs font-mono text-[#574f45] dark:text-[#b8afa2] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer shrink-0 transition-colors"
            >
              <span className="relative w-3.5 h-3.5 shrink-0" aria-hidden="true">
                <Copy
                  className={`absolute inset-0 w-3.5 h-3.5 transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    copied ? 'opacity-0 scale-75' : 'opacity-100 scale-100'
                  }`}
                  strokeWidth={1.5}
                />
                <Check
                  className={`absolute inset-0 w-3.5 h-3.5 text-[#156946] dark:text-[#4cc38a] transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    copied ? 'opacity-100 scale-100' : 'opacity-0 scale-75'
                  }`}
                  strokeWidth={1.75}
                />
              </span>
              <span>{copied ? t.hero.copied : t.hero.copy}</span>
            </button>
          </div>

          <div
            role="tabpanel"
            aria-labelledby={`${tabBaseId}-${sdkTab}`}
            tabIndex={0}
          >
            <pre className="p-5 sm:p-6 bg-[#141312] text-[#f3ede2] text-xs sm:text-sm overflow-x-auto leading-relaxed font-mono">
              <code>{activeSnippet}</code>
            </pre>
          </div>

          <div className="px-5 py-3.5 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6b6257] dark:text-[#948b7e]">
            <span>{t.hero.outcomes}</span>
            <div className="flex items-center gap-4 font-mono text-[#1c1814] dark:text-[#e7dfd3]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#156946] dark:bg-[#4cc38a]" aria-hidden="true" />passed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#b45309] dark:bg-[#e0a458]" aria-hidden="true" />review
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#b91c1c] dark:bg-[#e5484d]" aria-hidden="true" />blocked
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
