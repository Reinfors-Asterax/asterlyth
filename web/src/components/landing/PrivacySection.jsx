import React from 'react';
import { ArrowRight, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';

export function PrivacySection({ t, privacyMode, setPrivacyMode, handleStagePointerMove }) {
  return (
    <section className="border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10 bg-[#faf8f5] dark:bg-[#0e0d0c]">
      <div data-reveal-section className="landing-reveal max-w-6xl mx-auto px-6 py-24 sm:py-28 space-y-10">
        <div className="space-y-2.5 max-w-2xl">
          <p className="font-mono text-xs text-[#6b6257] dark:text-[#948b7e]">
            {t.privacyBento.eyebrow}
          </p>
          <h2 className="landing-section-title font-sans font-semibold text-[#1c1814] dark:text-[#f3ede2]">
            {t.privacyBento.heading}
          </h2>
          <p className="landing-prose text-sm sm:text-base text-[#574f45] dark:text-[#b8afa2]">
            {t.privacyBento.subheading}
          </p>
        </div>

        <div
          onPointerMove={handleStagePointerMove}
          className="landing-spot-stage rounded-2xl border border-[#1c1814]/10 dark:border-white/8 bg-[#ffffff] dark:bg-[#0c0d0f]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_12px_32px_-12px_rgba(28,24,20,0.08)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_20px_48px_-16px_rgba(0,0,0,0.65)] overflow-hidden"
        >
          <span aria-hidden="true" className="landing-bezel-top" />
          {/* Top Row: Interactive Storage Pipeline */}
          <div className="border-b border-[#1c1814]/10 dark:border-white/6 p-6 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full transition-colors duration-150 landing-status-pulse ${
                    privacyMode === 'hmac'
                      ? 'bg-[#156946] dark:bg-[#4cc38a]'
                      : 'bg-[#b45309] dark:bg-[#e0a458]'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-mono text-xs text-[#574f45] dark:text-[#a1a1aa]">
                  {t.privacyBento.pipeline.label}
                </span>
              </div>

              <div
                role="group"
                aria-label={t.privacyBento.pipeline.label}
                className="inline-flex self-start sm:self-auto rounded-lg border border-[#1c1814]/10 dark:border-white/8 bg-[#f5f2ed] dark:bg-white/3 p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={privacyMode === 'hmac'}
                  onClick={() => setPrivacyMode('hmac')}
                  className={`px-3 py-1.5 rounded-md font-mono text-xs transition-colors duration-150 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1c1814]/40 dark:focus-visible:ring-white/40 ${
                    privacyMode === 'hmac'
                      ? 'bg-[#ffffff] dark:bg-white/10 text-[#1c1814] dark:text-[#f4f4f5] shadow-[0_1px_2px_rgba(28,24,20,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                      : 'text-[#6b6257] dark:text-[#8e8e93] hover:text-[#1c1814] dark:hover:text-[#e4e4e7]'
                  }`}
                >
                  {t.privacyBento.pipeline.modeHmac}
                </button>
                <button
                  type="button"
                  aria-pressed={privacyMode === 'zero'}
                  onClick={() => setPrivacyMode('zero')}
                  className={`px-3 py-1.5 rounded-md font-mono text-xs transition-colors duration-150 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1c1814]/40 dark:focus-visible:ring-white/40 ${
                    privacyMode === 'zero'
                      ? 'bg-[#ffffff] dark:bg-white/10 text-[#1c1814] dark:text-[#f4f4f5] shadow-[0_1px_2px_rgba(28,24,20,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                      : 'text-[#6b6257] dark:text-[#8e8e93] hover:text-[#1c1814] dark:hover:text-[#e4e4e7]'
                  }`}
                >
                  {t.privacyBento.pipeline.modeZero}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-4 items-stretch">
              {/* Raw Incoming Signals */}
              <div className="rounded-xl border border-[#1c1814]/10 dark:border-white/6 bg-[#faf8f5] dark:bg-white/2 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#6b6257] dark:text-[#8e8e93]">
                    {t.privacyBento.pipeline.incomingLabel}
                  </span>
                  <span className="font-mono text-[11px] text-[#6b6257]/80 dark:text-[#71717a]">
                    POST /api/v1/siteverify
                  </span>
                </div>
                <dl className="space-y-2 font-mono text-xs">
                  <div className="flex items-center justify-between gap-4 py-1 border-b border-[#1c1814]/6 dark:border-white/5">
                    <dt className="text-[#6b6257] dark:text-[#8e8e93]">ip</dt>
                    <dd className="text-[#1c1814] dark:text-[#e4e4e7] truncate">203.0.xxx.xx</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-1 border-b border-[#1c1814]/6 dark:border-white/5">
                    <dt className="text-[#6b6257] dark:text-[#8e8e93]">userId</dt>
                    <dd className="text-[#1c1814] dark:text-[#e4e4e7] truncate">usr_9k2m8x4p</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-1">
                    <dt className="text-[#6b6257] dark:text-[#8e8e93]">deviceFp</dt>
                    <dd className="text-[#1c1814] dark:text-[#e4e4e7] truncate">fp_a7c9e2f104d8</dd>
                  </div>
                </dl>
              </div>

              {/* Pipeline Transform Connector */}
              <div className="flex lg:flex-col items-center justify-center gap-2 py-1 lg:px-2">
                <span
                  key={privacyMode}
                  className="landing-value-swap font-mono text-[11px] px-2.5 py-1 rounded-md border border-[#1c1814]/10 dark:border-white/8 bg-[#faf8f5] dark:bg-white/3 text-[#574f45] dark:text-[#a1a1aa] whitespace-nowrap transition-colors duration-150"
                >
                  {privacyMode === 'hmac'
                    ? t.privacyBento.pipeline.hmacBadge
                    : t.privacyBento.pipeline.zeroBadge}
                </span>
                <div className="flex lg:flex-col items-center gap-1.5" aria-hidden="true">
                  <div className="relative h-6 w-0.5 lg:h-0.5 lg:w-14 rounded-full bg-[#1c1814]/14 dark:bg-white/12 overflow-hidden">
                    <span
                      className={`landing-signal-pulse absolute inset-x-0 top-0 h-3 lg:inset-y-0 lg:left-0 lg:h-full lg:w-6 rounded-full transition-colors duration-150 ${
                        privacyMode === 'hmac'
                          ? 'bg-[#156946] dark:bg-[#4cc38a] shadow-[0_0_8px_rgba(76,195,138,0.6)]'
                          : 'bg-[#b45309]/80 dark:bg-[#e0a458]/80'
                      }`}
                    />
                  </div>
                  <ArrowRight
                    className="w-4 h-4 text-[#6b6257] dark:text-[#71717a] rotate-90 lg:rotate-0 shrink-0"
                    strokeWidth={1.5}
                  />
                </div>
              </div>

              {/* Persisted Output */}
              <div
                aria-live="polite"
                className="rounded-xl border border-[#1c1814]/10 dark:border-white/6 bg-[#faf8f5] dark:bg-white/2 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] p-4 flex flex-col justify-between space-y-3 transition-colors duration-150"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-[#6b6257] dark:text-[#8e8e93]">
                      {t.privacyBento.pipeline.persistedLabel}
                    </span>
                    <span key={`count-${privacyMode}`} className="landing-value-swap font-mono text-[11px] text-[#1c1814] dark:text-[#d4d4d8]">
                      {privacyMode === 'hmac' ? 'verifications' : '0 rows persisted'}
                    </span>
                  </div>
                  <dl key={`rows-${privacyMode}`} className="landing-value-swap space-y-2 font-mono text-xs">
                    <div className="flex items-center justify-between gap-4 py-1 border-b border-[#1c1814]/6 dark:border-white/5">
                      <dt className="text-[#6b6257] dark:text-[#8e8e93]">ip_subnet</dt>
                      <dd className={privacyMode === 'hmac' ? 'text-[#1c1814] dark:text-[#e4e4e7] truncate' : 'text-[#6b6257] dark:text-[#71717a] italic'}>
                        {privacyMode === 'hmac' ? '203.0.xxx.0/24' : t.privacyBento.pipeline.omitted}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-1 border-b border-[#1c1814]/6 dark:border-white/5">
                      <dt className="text-[#6b6257] dark:text-[#8e8e93]">user_hash</dt>
                      <dd className={privacyMode === 'hmac' ? 'text-[#1c1814] dark:text-[#e4e4e7] truncate' : 'text-[#6b6257] dark:text-[#71717a] italic'}>
                        {privacyMode === 'hmac' ? 'hmac_sha256(9f4a...c81e)' : t.privacyBento.pipeline.omitted}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-1">
                      <dt className="text-[#6b6257] dark:text-[#8e8e93]">device_hash</dt>
                      <dd className={privacyMode === 'hmac' ? 'text-[#1c1814] dark:text-[#e4e4e7] truncate' : 'text-[#6b6257] dark:text-[#71717a] italic'}>
                        {privacyMode === 'hmac' ? 'hmac_sha256(3b1d...72a0)' : t.privacyBento.pipeline.omitted}
                      </dd>
                    </div>
                  </dl>
                </div>
                <p key={`status-${privacyMode}`} className="landing-value-swap pt-2 border-t border-[#1c1814]/6 dark:border-white/5 font-mono text-[11px] text-[#574f45] dark:text-[#a1a1aa]">
                  {privacyMode === 'hmac'
                    ? t.privacyBento.pipeline.hmacStatus
                    : t.privacyBento.pipeline.zeroStatus}
                </p>
              </div>
            </div>
          </div>

          {/* Bottom Row: 3 Flush Columns */}
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#1c1814]/10 dark:divide-white/6">
            {t.privacyBento.cards.map((card, idx) => {
              const PillarIcon = idx === 0 ? EyeOff : idx === 1 ? KeyRound : ShieldCheck;
              return (
                <article key={card.tag} className="p-6 sm:p-7 space-y-3">
                  <div className="flex items-center gap-2 text-[#6b6257] dark:text-[#8e8e93]">
                    <PillarIcon className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                    <span className="font-mono text-[11px]">
                      {card.tag}
                    </span>
                  </div>
                  <h3 className="font-sans font-semibold text-base sm:text-lg tracking-[-0.02em] text-[#1c1814] dark:text-[#f3ede2]">
                    {card.title}
                  </h3>
                  <p className="text-sm text-[#574f45] dark:text-[#b8afa2] leading-relaxed">
                    {card.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
