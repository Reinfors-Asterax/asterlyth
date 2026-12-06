import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

export function ToastRegion({ toast, onDismiss }) {
  const { lang } = useLanguage();
  const isId = lang === 'id';
  const toastId = useId();
  const popoverRef = useRef(null);
  const timerRef = useRef(null);
  const focusedRef = useRef(false);
  const prevFocusRef = useRef(null);

  function clearTimer() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  function startTimer() {
    clearTimer();
    if (!toast || focusedRef.current) return;
    timerRef.current = setTimeout(() => {
      hideToast(false);
    }, 3500);
  }

  function hideToast(restoreFocus = false) {
    clearTimer();
    const el = popoverRef.current;
    try {
      if (el && el.matches?.(':popover-open')) {
        el.hidePopover?.();
      } else if (el?.classList?.contains(':popover-open')) {
        el.hidePopover?.();
      }
    } catch {
      // Ignore if popover not open
    }
    onDismiss();
    if (restoreFocus && prevFocusRef.current instanceof HTMLElement && prevFocusRef.current.isConnected) {
      prevFocusRef.current.focus();
    }
  }

  useEffect(() => {
    const el = popoverRef.current;
    if (!el) return;

    if (toast?.message) {
      prevFocusRef.current = document.activeElement;
      try {
        el.showPopover?.();
      } catch {
        // Already open or polyfill pending
      }
      if (typeof document.ariaNotify === 'function') {
        document.ariaNotify(toast.message);
      }
      startTimer();
    } else {
      clearTimer();
      try {
        el.hidePopover?.();
      } catch {
        // Ignore
      }
    }

    return clearTimer;
  }, [toast?.id]);

  return (
    <div role="region" aria-label="Notifications">
      <p className="sr-only">Screen reader notifications</p>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {typeof document !== 'undefined' && typeof document.ariaNotify === 'function'
          ? ''
          : toast?.message || ''}
      </div>

      <div
        id={toastId}
        ref={popoverRef}
        {...({ popover: 'manual' })}
        onFocus={() => {
          focusedRef.current = true;
          clearTimer();
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            focusedRef.current = false;
            startTimer();
          }
        }}
        onMouseEnter={clearTimer}
        onMouseLeave={startTimer}
        className="asterlyth-toast"
      >
        {toast?.message && (
          <div className="flex items-center gap-3 bg-[#1c1814] dark:bg-[#26221e] border border-[#f3ede2]/15 text-[#faf7f2] text-xs font-medium pl-4 pr-2.5 py-2.5 rounded-[10px] shadow-[0_12px_28px_rgba(20,18,16,0.28)]">
            <span>{toast.message}</span>
            <button
              type="button"
              {...({ popovertarget: toastId, popovertargetaction: 'hide' })}
              onClick={() => hideToast(true)}
              aria-label={isId ? 'Tutup notifikasi' : 'Dismiss notification'}
              className="p-1 rounded-[6px] text-[#948b7e] hover:text-[#faf7f2] hover:bg-[#f3ede2]/10 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
