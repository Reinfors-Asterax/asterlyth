import React, { useId } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';

export function FaqSection({ t, openFaqIndices, toggleFaq, preloadDashboard }) {
  const faqBaseId = useId();

  return (
    <section id="faq" className="scroll-mt-16 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#f3efe9] dark:bg-[#141312]">
      <div data-reveal-section className="landing-reveal max-w-6xl mx-auto px-6 py-24 sm:py-28 space-y-16">
        <div className="space-y-6">
          <h2 className="landing-section-title font-sans font-semibold text-[#1c1814] dark:text-[#f3ede2]">
            {t.faq.heading}
          </h2>

          <div className="divide-y divide-[#1c1814]/10 dark:divide-[#f3ede2]/10 border-y border-[#1c1814]/10 dark:border-[#f3ede2]/10">
            {t.faq.items.map((item, idx) => {
              const isOpen = openFaqIndices.has(idx);
              const btnId = `${faqBaseId}-btn-${idx}`;
              const panelId = `${faqBaseId}-panel-${idx}`;
              return (
                <div key={item.q} className="py-5">
                  <button
                    id={btnId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleFaq(idx)}
                    className="w-full flex items-center justify-between gap-4 text-left text-sm sm:text-base font-medium text-[#1c1814] dark:text-[#f3ede2] rounded-lg cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      data-open={isOpen}
                      className="landing-faq-chevron w-4 h-4 text-[#6b6257] dark:text-[#948b7e] shrink-0"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  </button>
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={btnId}
                    aria-hidden={!isOpen}
                    data-open={isOpen}
                    className="landing-faq-panel"
                  >
                    <div className="overflow-hidden">
                      <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2] pt-3 pr-6">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="landing-cta-glow landing-glass-stage rounded-2xl border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#ffffff] dark:bg-[#1c1b19] p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="font-sans font-semibold text-xl sm:text-2xl tracking-tight text-[#1c1814] dark:text-[#f3ede2]">
              {t.steps.ctaTitle}
            </h2>
            <p className="text-sm text-[#574f45] dark:text-[#b8afa2]">
              {t.steps.ctaSubtitle}
            </p>
          </div>
          <a
            href="/dashboard"
            onMouseEnter={preloadDashboard}
            onFocus={preloadDashboard}
            className="inline-flex items-center justify-center gap-2 min-h-11 px-5 py-2.5 rounded-full bg-[#1c1814] dark:bg-[#f3ede2] hover:bg-[#312a22] dark:hover:bg-white text-[#faf8f5] dark:text-[#0e0d0c] text-sm font-medium shrink-0 transition-colors"
          >
            {t.nav.openDashboard}
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
