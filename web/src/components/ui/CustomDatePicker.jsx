import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toIsoDate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseIsoDate(str) {
  if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

const MONTH_NAMES_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTH_NAMES_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const WEEKDAYS_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const WEEKDAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export function CustomDatePicker({
  value = '',
  onChange,
  placeholder,
  disabled = false,
  className = '',
  id,
  'aria-label': ariaLabel,
}) {
  const { lang } = useLanguage();
  const isId = lang === 'id';
  const monthNames = isId ? MONTH_NAMES_ID : MONTH_NAMES_EN;
  const weekdays = isId ? WEEKDAYS_ID : WEEKDAYS_EN;
  const resolvedPlaceholder = placeholder ?? (isId ? 'TTTT-BB-HH' : 'YYYY-MM-DD');
  const [open, setOpen] = useState(false);
  const parsed = parseIsoDate(value);
  const initialDate = parsed || new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [coords, setCoords] = useState({ top: 0, left: 0 });

  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  useEffect(() => {
    const p = parseIsoDate(value);
    if (p) {
      setViewYear(p.getFullYear());
      setViewMonth(p.getMonth());
    }
  }, [value]);

  const computePlacement = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popoverWidth = 260;
    const popoverHeight = 320;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUp = spaceBelow < popoverHeight && spaceAbove > spaceBelow;
    const top = openUp ? Math.max(8, rect.top - popoverHeight - 6) : rect.bottom + 6;
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - popoverWidth - 8));
    setCoords({ top, left });
  }, []);

  useEffect(() => {
    if (!open) return;
    computePlacement();

    const handlePointerDown = (e) => {
      if (
        containerRef.current && !containerRef.current.contains(e.target) &&
        (!popoverRef.current || !popoverRef.current.contains(e.target))
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handleScrollOrResize = () => computePlacement();

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, computePlacement]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectDate = (iso) => {
    onChange?.(iso);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const applyPresetDays = (daysAgo) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    selectDate(toIsoDate(d));
  };

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const todayIso = toIsoDate(new Date());

  const cells = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(day);
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => !disabled && setOpen((o) => !o)}
        className="w-full h-[38px] px-3 py-1.5 inline-flex items-center justify-between gap-2 text-left text-xs bg-[#faf7f2] dark:bg-[#141312] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] rounded-[8px] hover:border-[#1c1814]/35 dark:hover:border-[#f3ede2]/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#156946] dark:focus-visible:outline-[#4cc38a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        <span className="inline-flex items-center gap-2 min-w-0 truncate tabular-nums">
          <Calendar className="w-3.5 h-3.5 shrink-0 text-[#635b50] dark:text-[#948b7e]" aria-hidden="true" />
          {value ? (
            <span>{value}</span>
          ) : (
            <span className="text-[#635b50] dark:text-[#948b7e]">{resolvedPlaceholder}</span>
          )}
        </span>
        {value && !disabled && (
          <span
            role="button"
            tabIndex={-1}
            aria-label={isId ? 'Hapus tanggal' : 'Clear date'}
            onClick={(e) => {
              e.stopPropagation();
              onChange?.('');
            }}
            className="p-0.5 rounded hover:bg-[#1c1814]/10 dark:hover:bg-[#f3ede2]/10 text-[#635b50] dark:text-[#948b7e] cursor-pointer"
          >
            <X className="w-3 h-3" aria-hidden="true" />
          </span>
        )}
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Choose date"
          style={{ position: 'fixed', top: `${coords.top}px`, left: `${coords.left}px`, zIndex: 9999 }}
          className="w-[260px] p-2.5 rounded-[10px] bg-[#fffdf9] dark:bg-[#1c1b19] border border-[#1c1814]/15 dark:border-[#f3ede2]/15 shadow-[0_12px_32px_rgba(0,0,0,0.22)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.55)]"
        >
          {/* Presets */}
          <div className="flex items-center gap-1.5 pb-2.5 mb-2.5 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10">
            <button
              type="button"
              onClick={() => applyPresetDays(1)}
              className="flex-1 py-1 px-2 rounded-[6px] text-[11px] font-medium bg-[#f3ede3] dark:bg-[#2a2723] text-[#1c1814] dark:text-[#e7dfd3] hover:bg-[#e8dfd1] dark:hover:bg-[#35312c] transition-colors cursor-pointer"
            >
              24h
            </button>
            <button
              type="button"
              onClick={() => applyPresetDays(7)}
              className="flex-1 py-1 px-2 rounded-[6px] text-[11px] font-medium bg-[#f3ede3] dark:bg-[#2a2723] text-[#1c1814] dark:text-[#e7dfd3] hover:bg-[#e8dfd1] dark:hover:bg-[#35312c] transition-colors cursor-pointer"
            >
              7d
            </button>
            <button
              type="button"
              onClick={() => applyPresetDays(30)}
              className="flex-1 py-1 px-2 rounded-[6px] text-[11px] font-medium bg-[#f3ede3] dark:bg-[#2a2723] text-[#1c1814] dark:text-[#e7dfd3] hover:bg-[#e8dfd1] dark:hover:bg-[#35312c] transition-colors cursor-pointer"
            >
              30d
            </button>
          </div>

          {/* Month navigation */}
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={prevMonth}
              aria-label={isId ? 'Bulan sebelumnya' : 'Previous month'}
              className="p-1.5 rounded-[6px] text-[#635b50] dark:text-[#948b7e] hover:bg-[#f3ede3] dark:hover:bg-[#2a2723] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="text-xs font-medium text-[#1c1814] dark:text-[#f3ede2]">
              {monthNames[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label={isId ? 'Bulan berikutnya' : 'Next month'}
              className="p-1.5 rounded-[6px] text-[#635b50] dark:text-[#948b7e] hover:bg-[#f3ede3] dark:hover:bg-[#2a2723] hover:text-[#1c1814] dark:hover:text-[#f3ede2] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Weekday headers */}
          <div className="grid grid-cols-7 gap-0.5 mb-1 text-center">
            {weekdays.map((wd) => (
              <div key={wd} className="py-1 text-[10px] font-medium text-[#635b50] dark:text-[#948b7e]">
                {wd}
              </div>
            ))}
          </div>

          {/* Day grid */}
          <div className="grid grid-cols-7 gap-0.5 text-center">
            {cells.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} />;
              }
              const iso = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
              const isSelected = value === iso;
              const isToday = todayIso === iso;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => selectDate(iso)}
                  className={`h-8 w-full rounded-[6px] text-xs tabular-nums transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#156946] dark:bg-[#4cc38a] text-white dark:text-[#141312] font-semibold'
                      : isToday
                        ? 'border border-[#156946]/50 dark:border-[#4cc38a]/50 text-[#156946] dark:text-[#4cc38a] font-medium hover:bg-[#f3ede3] dark:hover:bg-[#2a2723]'
                        : 'text-[#1c1814] dark:text-[#e7dfd3] hover:bg-[#f3ede3] dark:hover:bg-[#2a2723]'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-between pt-2.5 mt-2.5 border-t border-[#1c1814]/10 dark:border-[#f3ede2]/10">
            <button
              type="button"
              onClick={() => selectDate(todayIso)}
              className="px-2 py-1 rounded-[6px] text-[11px] font-medium text-[#156946] dark:text-[#4cc38a] hover:bg-[#156946]/10 dark:hover:bg-[#4cc38a]/10 cursor-pointer"
            >
              {isId ? 'Hari Ini' : 'Today'}
            </button>
            <button
              type="button"
              onClick={() => selectDate('')}
              className="px-2 py-1 rounded-[6px] text-[11px] text-[#635b50] dark:text-[#948b7e] hover:bg-[#f3ede3] dark:hover:bg-[#2a2723] cursor-pointer"
            >
              {isId ? 'Hapus' : 'Clear'}
            </button>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
