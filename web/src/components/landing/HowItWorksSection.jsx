import React from 'react';

export function HowItWorksSection({ t, handleStagePointerMove }) {
  return (
    <section id="how-it-works" className="scroll-mt-16 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#f3efe9] dark:bg-[#141312]">
      <div data-reveal-section className="landing-reveal max-w-6xl mx-auto px-6 py-24 sm:py-28 space-y-10">
        <div className="space-y-2.5">
          <h2 className="landing-section-title font-sans font-semibold text-[#1c1814] dark:text-[#f3ede2]">
            {t.steps.heading}
          </h2>
          <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2]">
            {t.steps.subheading}
          </p>
        </div>

        <ol
          onPointerMove={handleStagePointerMove}
          className="landing-spot-stage grid grid-cols-1 md:grid-cols-3 rounded-2xl border border-[#1c1814]/10 dark:border-white/8 bg-[#ffffff] dark:bg-[#0c0d0f]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_12px_32px_-12px_rgba(28,24,20,0.08)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_20px_48px_-16px_rgba(0,0,0,0.65)] divide-y md:divide-y-0 md:divide-x divide-[#1c1814]/10 dark:divide-white/6 overflow-hidden"
        >
          {t.steps.items.map(item => (
            <li key={item.step} className="p-6 sm:p-8 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-mono text-[#6b6257] dark:text-[#948b7e] tabular-nums">
                  {item.step}
                </span>
                <span className="inline-flex items-center rounded-md border border-[#1c1814]/10 dark:border-white/8 bg-[#faf8f5] dark:bg-white/3 px-2 py-0.5 font-mono text-[11px] text-[#574f45] dark:text-[#a1a1aa] truncate max-w-full">
                  {item.badge}
                </span>
              </div>
              <h3 className="font-sans font-semibold text-lg tracking-[-0.02em] text-[#1c1814] dark:text-[#f3ede2]">
                {item.title}
              </h3>
              <p className="text-sm text-[#574f45] dark:text-[#b8afa2] leading-relaxed">
                {item.description}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
