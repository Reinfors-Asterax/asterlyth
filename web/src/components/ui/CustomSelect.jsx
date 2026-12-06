import { useState, useRef, useEffect, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';

export function CustomSelect({
  value,
  onChange,
  options = [],
  placeholder,
  disabled = false,
  className = '',
  id,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
}) {
  const { lang } = useLanguage();
  const isId = lang === 'id';
  const resolvedPlaceholder = placeholder ?? (isId ? 'Pilih...' : 'Select...');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [coords, setCoords] = useState({ top: 0, left: 0, minWidth: 160 });

  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value);

  const computePlacement = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const estimatedHeight = Math.min(options.length * 40 + 16, 240);
    const openUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const top = openUp ? Math.max(8, rect.top - estimatedHeight - 6) : rect.bottom + 6;
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 200) - 8));
    setCoords({ top, left, minWidth: rect.width });
  }, [options.length]);

  useEffect(() => {
    if (!open) return;
    computePlacement();

    const handlePointerDown = (e) => {
      if (
        containerRef.current && !containerRef.current.contains(e.target) &&
        (!listRef.current || !listRef.current.contains(e.target))
      ) {
        setOpen(false);
      }
    };
    const handleScrollOrResize = () => computePlacement();

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, computePlacement]);

  const openMenu = (initialIndex) => {
    if (disabled || options.length === 0) return;
    const currentIdx = options.findIndex((opt) => opt.value === value);
    setActiveIndex(initialIndex !== undefined ? initialIndex : (currentIdx >= 0 ? currentIdx : 0));
    setOpen(true);
  };

  const selectIndex = (idx) => {
    const opt = options[idx];
    if (!opt) return;
    onChange?.(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        openMenu(e.key === 'ArrowUp' ? options.length - 1 : undefined);
      }
      return;
    }

    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
        break;
      case 'ArrowDown':
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % options.length);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + options.length) % options.length);
        break;
      case 'Home':
        e.preventDefault();
        setActiveIndex(0);
        break;
      case 'End':
        e.preventDefault();
        setActiveIndex(options.length - 1);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (activeIndex >= 0 && activeIndex < options.length) {
          selectIndex(activeIndex);
        }
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
        break;
    }
  };

  useEffect(() => {
    if (!open || activeIndex < 0 || !listRef.current) return;
    const item = listRef.current.children[activeIndex];
    if (item && typeof item.scrollIntoView === 'function') {
      item.scrollIntoView({ block: 'nearest' });
    }
  }, [open, activeIndex]);

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className="w-full h-[38px] px-3 py-1.5 inline-flex items-center justify-between gap-2 text-left text-xs bg-[#faf7f2] dark:bg-[#141312] border border-[#1c1814]/20 dark:border-[#f3ede2]/15 text-[#1c1814] dark:text-[#f3ede2] rounded-[8px] hover:border-[#1c1814]/35 dark:hover:border-[#f3ede2]/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#156946] dark:focus-visible:outline-[#4cc38a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        <span className="truncate">
          {selectedOption ? selectedOption.label : <span className="text-[#635b50] dark:text-[#948b7e]">{resolvedPlaceholder}</span>}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-[#635b50] dark:text-[#948b7e] transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          style={{ position: 'fixed', top: `${coords.top}px`, left: `${coords.left}px`, minWidth: `${coords.minWidth}px`, zIndex: 9999 }}
          className="w-max max-w-[min(320px,calc(100vw-2rem))] max-h-60 overflow-y-auto p-1 rounded-[10px] bg-[#fffdf9] dark:bg-[#1c1b19] border border-[#1c1814]/15 dark:border-[#f3ede2]/15 shadow-[0_12px_32px_rgba(0,0,0,0.22)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.55)]"
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isActive = idx === activeIndex;
            return (
              <li
                key={opt.value}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => selectIndex(idx)}
                className={`flex items-start justify-between gap-2.5 px-2.5 py-2 rounded-[7px] text-xs cursor-pointer select-none transition-colors ${
                  isActive
                    ? 'bg-[#f3ede3] dark:bg-[#2a2723] text-[#1c1814] dark:text-[#f3ede2]'
                    : 'text-[#1c1814] dark:text-[#e7dfd3] hover:bg-[#f3ede3]/70 dark:hover:bg-[#2a2723]/70'
                }`}
              >
                <div className="min-w-0">
                  <div className={`truncate ${isSelected ? 'font-medium text-[#156946] dark:text-[#4cc38a]' : ''}`}>
                    {opt.label}
                  </div>
                  {opt.description && (
                    <div className="mt-0.5 text-[11px] text-[#635b50] dark:text-[#948b7e] leading-snug">
                      {opt.description}
                    </div>
                  )}
                </div>
                {isSelected && (
                  <Check className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#156946] dark:text-[#4cc38a]" aria-hidden="true" />
                )}
              </li>
            );
          })}
        </ul>,
        document.body
      )}
    </div>
  );
}
