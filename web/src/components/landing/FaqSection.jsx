import React, { useId } from 'react';
import { ChevronDown } from 'lucide-react';

export function FaqSection({ t, openFaqIndices, toggleFaq }) {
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
      </div>
    </section>
  );
}
