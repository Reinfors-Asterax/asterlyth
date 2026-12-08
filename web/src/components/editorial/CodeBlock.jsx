import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

function legacyCopy(text) {
  const previousFocus = document.activeElement;
  const field = Object.assign(document.createElement('textarea'), { value: text });
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus?.({ preventScroll: true });
  }
}

export function CodeBlock({
  code,
  label = '',
  filename = '',
  copyLabel = 'Copy snippet',
  className = ''
}) {
  const [status, setStatus] = useState('idle'); // idle | copied | failed
  const timerRef = useRef(null);
  const codeId = useId();

  useEffect(() => () => clearTimeout(timerRef.current), []);

  async function handleCopy() {
    const text = String(code || '').trim();
    if (!text) return;
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      } else {
        ok = legacyCopy(text);
      }
    } catch {
      ok = legacyCopy(text);
    }

    clearTimeout(timerRef.current);
    setStatus(ok ? 'copied' : 'failed');
    timerRef.current = setTimeout(() => setStatus('idle'), 1800);
  }

  return (
    <div
      className={`rounded-xl border border-[#1c1814]/14 dark:border-[#f3ede2]/12 bg-[#141210] text-[#f3ede2] overflow-hidden ${className}`}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[#f3ede2]/10 bg-[#1a1714]">
        <div className="flex items-center gap-2 min-w-0">
          {label ? (
            <span className="text-xs font-mono text-[#b8afa2] truncate">{label}</span>
          ) : null}
          {filename ? (
            <span className="text-xs font-mono text-[#948b7e] truncate">{filename}</span>
          ) : null}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            aria-label={copyLabel}
            data-copied={status === 'copied' ? '' : undefined}
            data-failed={status === 'failed' ? '' : undefined}
            className="inline-flex items-center justify-center gap-1.5 min-h-7 min-w-7 px-2.5 py-1 rounded-md border border-[#f3ede2]/15 bg-[#24201c] hover:bg-[#2d2823] text-xs font-mono text-[#e7dfd3] cursor-pointer transition-colors"
          >
            <span className="relative w-3.5 h-3.5 shrink-0" aria-hidden="true">
              <Copy
                className={`absolute inset-0 w-3.5 h-3.5 transition-[opacity,transform] duration-150 ${
                  status === 'copied' ? 'opacity-0 scale-75' : 'opacity-100 scale-100'
                }`}
                strokeWidth={1.5}
              />
              <Check
                className={`absolute inset-0 w-3.5 h-3.5 text-[#4cc38a] transition-[opacity,transform] duration-150 ${
                  status === 'copied' ? 'opacity-100 scale-100' : 'opacity-0 scale-75'
                }`}
                strokeWidth={1.75}
              />
            </span>
            <span>{status === 'copied' ? 'Copied' : status === 'failed' ? 'Failed' : 'Copy'}</span>
          </button>
          <span role="status" className="sr-only">
            {status === 'copied' ? 'Copied to clipboard' : status === 'failed' ? 'Copy failed' : ''}
          </span>
        </div>
      </div>
      <pre
        id={codeId}
        tabIndex={0}
        className="p-4 sm:p-5 text-xs sm:text-[13px] font-mono leading-relaxed overflow-x-auto text-[#f3ede2]"
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}
