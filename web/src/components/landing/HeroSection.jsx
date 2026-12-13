import React from 'react';
import { AlertTriangle, ArrowRight, Check, RotateCcw, X } from 'lucide-react';
import { BrandLogo } from '../BrandLogo';

export function HeroSection({
  lang,
  t,
  heroEntered,
  heroTitle,
  heroTokens,
  charIndex,
  preloadDashboard,
  numberFormatter,
  stats,
  telemetryTick,
  handleStagePointerMove,
  demoState,
  demoScenario,
  activeScenario,
  demoMeta,
  displayRiskScore,
  displayToken,
  onResetDemo,
  onScenarioSelect,
  onDemoVerify
}) {
  return (
    <section className="landing-ambient-glow relative overflow-x-clip bg-[#faf8f5] dark:bg-[#0e0d0c] text-[#1c1814] dark:text-[#f3ede2]">
      <div aria-hidden="true" className="landing-hero-noise" />
      <div className="relative z-10 max-w-6xl mx-auto px-6 pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
          {/* Left Column: Value Prop + Pill CTAs + Live Telemetry */}
          <div className="lg:col-span-6 text-left">
            <p
              data-entered={heroEntered}
              style={{ transitionDelay: '0ms' }}
              className="landing-hero-enter inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#ffffff] dark:bg-[#141312] font-mono text-xs text-[#574f45] dark:text-[#b8afa2] mb-6"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#156946] dark:bg-[#4cc38a]" aria-hidden="true" />
              <span>{t.hero.eyebrow}</span>
            </p>

            <h1
              aria-label={heroTitle}
              data-entered={heroEntered}
              style={{ transitionDelay: '60ms' }}
              className="landing-hero-enter landing-hero-title landing-hero-gradient font-sans font-semibold"
            >
              <span aria-hidden="true">
                {charIndex === 0 && (
                  <span className="landing-caret-blink inline-block w-0.5 h-[0.88em] align-[-0.08em] mr-0.5 bg-[#156946] dark:bg-emerald-400" />
                )}
                {heroTokens.map(token => {
                  const localTyped = Math.max(0, Math.min(token.text.length, charIndex - token.start));
                  const typedPart = token.text.slice(0, localTyped);
                  const untypedPart = token.text.slice(localTyped);
                  const caretHere = charIndex > token.start && charIndex <= token.start + token.text.length;
                  const content = (
                    <>
                      {typedPart}
                      {caretHere && (
                        <span className="landing-caret-blink inline-block w-0.5 h-[0.88em] align-[-0.08em] ml-0.5 bg-[#156946] dark:bg-emerald-400" />
                      )}
                      {untypedPart && (
                        <span className="invisible select-none">{untypedPart}</span>
                      )}
                    </>
                  );
                  return token.isSpace ? (
                    <React.Fragment key={token.start}>{content}</React.Fragment>
                  ) : (
                    <span key={token.start} className="inline-block whitespace-nowrap">
                      {content}
                    </span>
                  );
                })}
              </span>
            </h1>

            <p
              data-entered={heroEntered}
              style={{ transitionDelay: '140ms' }}
              className="landing-hero-enter landing-prose mt-5 text-base sm:text-lg text-[#574f45] dark:text-[#b8afa2] max-w-[46ch]"
            >
              {t.hero.subtitle}
            </p>

            <div
              data-entered={heroEntered}
              style={{ transitionDelay: '210ms' }}
              className="landing-hero-enter flex flex-wrap items-center gap-3 mt-8"
            >
              <a
                href="/dashboard"
                onMouseEnter={preloadDashboard}
                onFocus={preloadDashboard}
                className="group inline-flex items-center gap-2 min-h-11 px-5 py-2.5 rounded-full bg-[#1c1814] dark:bg-[#f3ede2] hover:bg-[#312a22] dark:hover:bg-white active:scale-[0.98] text-[#faf8f5] dark:text-[#0e0d0c] text-sm font-medium transition-[background-color,transform] duration-150"
              >
                {t.hero.primaryCta}
                <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" strokeWidth={1.5} aria-hidden="true" />
              </a>
              <a
                href="#quickstart"
                className="inline-flex items-center gap-2 min-h-11 px-5 py-2.5 rounded-full border border-[#1c1814]/18 dark:border-[#f3ede2]/18 bg-[#ffffff] dark:bg-[#141312] hover:bg-[#f3efe9] dark:hover:bg-[#1c1b19] active:scale-[0.98] text-[#1c1814] dark:text-[#f3ede2] text-sm font-medium transition-[background-color,transform] duration-150"
              >
                {t.hero.secondaryCta}
              </a>
            </div>

            {/* Live Gateway Telemetry */}
            <p
              data-entered={heroEntered}
              style={{ transitionDelay: '280ms' }}
              className="landing-hero-enter mt-8 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs text-[#6b6257] dark:text-[#948b7e] tabular-nums"
            >
              <span className="inline-flex items-center gap-1.5">
                <span className="landing-status-pulse w-1.5 h-1.5 rounded-full bg-[#6b6257] dark:bg-[#948b7e]" aria-hidden="true" />
                <span
                  key={`t-${telemetryTick.total}`}
                  className={`text-[#1c1814] dark:text-[#f3ede2] font-medium ${telemetryTick.total > 0 ? 'landing-telemetry-tick' : ''}`}
                >
                  {numberFormatter.format(stats.total)}
                </span>{' '}
                <span className="lowercase">{t.hero.telemetryTotal}</span>
              </span>
              <span className="text-[#1c1814]/25 dark:text-[#f3ede2]/25" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="landing-status-pulse w-1.5 h-1.5 rounded-full bg-[#156946] dark:bg-[#4cc38a]" aria-hidden="true" />
                <span
                  key={`p-${telemetryTick.passed}`}
                  className={`text-[#1c1814] dark:text-[#f3ede2] font-medium ${telemetryTick.passed > 0 ? 'landing-telemetry-tick' : ''}`}
                >
                  {numberFormatter.format(stats.passed)}
                </span>{' '}
                <span className="lowercase">{t.hero.telemetryPassed}</span>
              </span>
              <span className="text-[#1c1814]/25 dark:text-[#f3ede2]/25" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="landing-status-pulse w-1.5 h-1.5 rounded-full bg-[#b45309] dark:bg-[#e0a458]" aria-hidden="true" />
                <span
                  key={`r-${telemetryTick.review}`}
                  className={`text-[#1c1814] dark:text-[#f3ede2] font-medium ${telemetryTick.review > 0 ? 'landing-telemetry-tick' : ''}`}
                >
                  {numberFormatter.format(stats.review)}
                </span>{' '}
                <span className="lowercase">{t.hero.telemetryReview}</span>
              </span>
              <span className="text-[#1c1814]/25 dark:text-[#f3ede2]/25" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="landing-status-pulse w-1.5 h-1.5 rounded-full bg-[#b91c1c] dark:bg-[#e5484d]" aria-hidden="true" />
                <span
                  key={`b-${telemetryTick.blocked}`}
                  className={`text-[#1c1814] dark:text-[#f3ede2] font-medium ${telemetryTick.blocked > 0 ? 'landing-telemetry-tick' : ''}`}
                >
                  {numberFormatter.format(stats.blocked)}
                </span>{' '}
                <span className="lowercase">{t.hero.telemetryBlocked}</span>
              </span>
              <span className="text-[#1c1814]/25 dark:text-[#f3ede2]/25" aria-hidden="true">·</span>
              <span>
                {t.hero.telemetryPrivacyValue} {t.hero.telemetryPrivacy}
              </span>
            </p>
          </div>

          {/* Right Column: Interactive Standalone Widget Demo */}
          <div data-entered={heroEntered} style={{ transitionDelay: '160ms' }} className="landing-hero-enter lg:col-span-6">
            <div
              onPointerMove={handleStagePointerMove}
              className="landing-spot-stage overflow-hidden rounded-2xl border border-[#1c1814]/15 dark:border-white/8 bg-[#141312] text-[#f3ede2] shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_20px_50px_-16px_rgba(28,24,20,0.32)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_24px_64px_-20px_rgba(0,0,0,0.75)] p-5 sm:p-6 space-y-4"
            >
              <span aria-hidden="true" className="landing-bezel-top" />
              <div className="flex items-center justify-between gap-3 text-xs font-mono text-[#948b7e]">
                <span className="inline-flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full transition-colors duration-150 ${
                      demoState !== 'done'
                        ? `bg-[#6b6257] ${demoState === 'checking' ? 'landing-status-pulse' : ''}`
                        : activeScenario.status === 'passed'
                          ? 'bg-[#4cc38a] landing-status-pulse'
                          : activeScenario.status === 'review'
                            ? 'bg-[#e0a458] landing-status-pulse'
                            : 'bg-[#e5484d] landing-status-pulse'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{t.hero.demoLabel}</span>
                </span>
                {demoState === 'done' && (
                  <button
                    type="button"
                    onClick={onResetDemo}
                    className="inline-flex items-center gap-1.5 text-[#b8afa2] hover:text-[#f3ede2] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                    <span>{t.hero.demoReset}</span>
                  </button>
                )}
              </div>

              {/* Scenario selector */}
              <div
                role="group"
                aria-label={t.hero.demoScenariosLabel}
                className="grid grid-cols-3 gap-1.5 p-1 rounded-[10px] bg-[#0e0d0c] border border-[#f3ede2]/10"
              >
                {t.hero.demoScenarios.map(item => {
                  const active = item.id === demoScenario;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onScenarioSelect(item.id)}
                      className={`min-h-8 px-2.5 py-1.5 rounded-[7px] text-xs font-medium transition-colors duration-150 ease-out cursor-pointer ${
                        active
                          ? 'bg-[#1c1b19] text-[#f3ede2] border border-[#f3ede2]/14 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]'
                          : 'text-[#948b7e] hover:text-[#e7dfd3] border border-transparent'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {/* Standalone Asterlyth Widget Box (matches sdk/browser/asterlyth.js) */}
              <div className="rounded-[10px] border border-[#f3ede2]/14 bg-[#1c1b19] px-3.5 py-3 min-h-16 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    disabled={demoState === 'checking' || demoState === 'done'}
                    onClick={onDemoVerify}
                    aria-label={t.hero.demoIdle}
                    className={`w-7 h-7 rounded-md border-[1.5px] flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      demoState === 'done'
                        ? activeScenario.status === 'passed'
                          ? 'bg-[#156946] border-[#156946] text-[#faf8f5] cursor-default'
                          : activeScenario.status === 'review'
                            ? 'bg-[#b45309]/15 border-[#b45309] text-[#e0a458] cursor-default'
                            : 'bg-[#b91c1c]/15 border-[#b91c1c] text-[#e5484d] cursor-default'
                        : demoState === 'checking'
                          ? 'border-transparent text-[#4cc38a] cursor-wait'
                          : 'border-[#f3ede2]/45 hover:border-[#f3ede2]/80'
                    }`}
                  >
                    {demoState === 'checking' && (
                      <span className="w-5 h-5 rounded-full border-2 border-[#4cc38a] border-r-transparent animate-spin" aria-hidden="true" />
                    )}
                    {demoState === 'done' && activeScenario.status === 'passed' && (
                      <Check key={`icon-${demoScenario}-${demoMeta?.iterations ?? 0}`} className="w-4 h-4 landing-icon-snap" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    {demoState === 'done' && activeScenario.status === 'review' && (
                      <AlertTriangle key={`icon-${demoScenario}-${demoMeta?.iterations ?? 0}`} className="w-4 h-4 landing-icon-snap" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    {demoState === 'done' && activeScenario.status === 'blocked' && (
                      <X key={`icon-${demoScenario}-${demoMeta?.iterations ?? 0}`} className="w-4 h-4 landing-icon-snap" strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </button>
                  <span role="status" aria-live="polite" className="text-[13px] font-medium leading-[1.3] text-[#f3ede2]">
                    {demoState === 'idle' && t.hero.demoIdle}
                    {demoState === 'checking' && t.hero.demoChecking}
                    {demoState === 'done' && activeScenario.status === 'passed' && t.hero.demoPassed}
                    {demoState === 'done' && activeScenario.status === 'review' && t.hero.demoReview}
                    {demoState === 'done' && activeScenario.status === 'blocked' && t.hero.demoBlocked}
                  </span>
                </div>

                <div className="flex flex-col items-end gap-0.5 shrink-0 text-right">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#f3ede2]/85">
                    <BrandLogo size="xs" className="w-3.5 h-3.5 rounded-[3px]" />
                    <span>Asterlyth</span>
                  </span>
                  <span className="text-[10px] text-[#b8afa2]/70">
                    <a href="/privacy" className="hover:text-[#f3ede2] hover:underline transition-colors">
                      {lang === 'id' ? 'Privasi' : 'Privacy'}
                    </a>
                    {' · '}
                    <a href="/terms" className="hover:text-[#f3ede2] hover:underline transition-colors">
                      {lang === 'id' ? 'Ketentuan' : 'Terms'}
                    </a>
                  </span>
                </div>
              </div>

              {/* Live output strip */}
              <div className="rounded-[10px] bg-[#0e0d0c] border border-[#f3ede2]/10 px-4 py-3 font-mono text-xs text-[#b8afa2]">
                {demoState === 'checking' || (demoState === 'done' && demoMeta) ? (
                  <div className="space-y-2 tabular-nums">
                    <div className="space-y-1">
                      <div>
                        <span className="text-[#948b7e]">status:</span>{' '}
                        {demoState === 'checking' ? (
                          <span className="text-[#b8afa2]">&quot;verifying&quot;</span>
                        ) : (
                          <span
                            className={
                              activeScenario.status === 'passed'
                                ? 'text-[#4cc38a]'
                                : activeScenario.status === 'review'
                                  ? 'text-[#e0a458]'
                                  : 'text-[#e5484d]'
                            }
                          >
                            &quot;{activeScenario.status}&quot;
                          </span>
                        )}
                        ,{' '}
                        <span className="text-[#948b7e]">riskScore:</span>{' '}
                        <span className="text-[#f3ede2]">{displayRiskScore}</span>
                      </div>
                      <div className="text-[#948b7e]">
                        token: <span className="text-[#e7dfd3]">&quot;{displayToken}&quot;</span>
                      </div>
                      {demoState === 'done' && demoMeta ? (
                        <div key={`${demoScenario}-${demoMeta.iterations}-${demoMeta.elapsedMs}`} className="landing-value-swap space-y-1">
                          <div className="text-[#948b7e]">
                            signals: [{activeScenario.signals}]
                          </div>
                          <div className="text-[#948b7e]">
                            pow: {demoMeta.iterations} hashes · {demoMeta.elapsedMs}ms
                          </div>
                        </div>
                      ) : (
                        <div className="text-[#948b7e]">
                          pow: computing sha256...
                        </div>
                      )}
                    </div>
                    <div
                      className="h-1 w-full rounded-full bg-white/6 overflow-hidden"
                      aria-hidden="true"
                    >
                      <div
                        className={`landing-risk-fill h-full rounded-full ${
                          demoState === 'checking'
                            ? 'bg-[#948b7e]'
                            : activeScenario.status === 'passed'
                              ? 'bg-[#4cc38a]'
                              : activeScenario.status === 'review'
                                ? 'bg-[#e0a458]'
                                : 'bg-[#e5484d]'
                        }`}
                        style={{ width: `${Math.max(4, Math.min(100, displayRiskScore))}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <span className="text-[#948b7e]">{t.hero.demoHint}</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
