import React from 'react';

export function FeaturesSection({ t }) {
  return (
    <section id="features" className="scroll-mt-16 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#f3efe9] dark:bg-[#141312] text-[#1c1814] dark:text-[#f3ede2]">
      <div data-reveal-section className="landing-reveal max-w-6xl mx-auto px-6 py-24 sm:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          <div className="lg:col-span-4 lg:sticky lg:top-24 text-left space-y-3">
            <h2 className="landing-section-title font-sans font-semibold text-[#1c1814] dark:text-[#f3ede2]">
              {t.features.heading}
            </h2>
            <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2] max-w-[34ch]">
              {t.features.subheading}
            </p>
          </div>

          <ol className="lg:col-span-8 divide-y divide-[#1c1814]/10 dark:divide-white/8 border-t border-[#1c1814]/10 dark:border-white/8 lg:border-t-0">
            {t.features.items.map((item, idx) => (
              <li
                key={item.title}
                className="group grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6 py-7 first:pt-6 lg:first:pt-0 last:pb-0 text-left"
              >
                <div className="sm:col-span-3 flex sm:flex-col items-baseline gap-3 sm:gap-1 font-mono text-xs tabular-nums text-[#6b6257] dark:text-[#948b7e] group-hover:text-[#1c1814] dark:group-hover:text-[#e7dfd3] transition-colors duration-150 pt-1">
                  <span>{String(idx + 1).padStart(2, '0')}</span>
                  {item.tag && <span>{item.tag}</span>}
                </div>
                <div className="sm:col-span-9 space-y-1.5">
                  <h3 className="font-sans font-semibold text-lg sm:text-xl leading-tight tracking-[-0.02em] text-[#1c1814] dark:text-[#f3ede2] group-hover:text-[#0e0d0c] dark:group-hover:text-white transition-colors duration-150">
                    {item.title}
                  </h3>
                  <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2] group-hover:text-[#1c1814] dark:group-hover:text-[#e7dfd3] transition-colors duration-150">
                    {item.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
