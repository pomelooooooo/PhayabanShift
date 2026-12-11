import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Clock } from 'lucide-react';
import { pad2 } from '../utils/schedule';

export interface TimePickerProps {
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}

const QUICK_TIMES = ['08:00', '12:00', '16:00', '20:00', '00:00'];
const HOURS = Array.from({ length: 24 }, (_, i) => pad2(i));
const BASE_MINUTES = ['00', '15', '30', '45'];

function parseHHMM(val: string): { hh: string; mm: string } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(val || '').trim());
  if (!match) return { hh: '08', mm: '00' };
  const h = Math.max(0, Math.min(23, Number(match[1]) || 0));
  const m = Math.max(0, Math.min(59, Number(match[2]) || 0));
  return { hh: pad2(h), mm: pad2(m) };
}

export const TimePicker: React.FC<TimePickerProps> = ({
  value,
  onChange,
  ariaLabel = 'เลือกเวลา',
  disabled = false,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 10,
    width: 268,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const hourColRef = useRef<HTMLDivElement>(null);
  const minColRef = useRef<HTMLDivElement>(null);

  const { hh, mm } = useMemo(() => parseHHMM(value), [value]);

  const minuteOptions = useMemo(() => {
    if (BASE_MINUTES.includes(mm)) return BASE_MINUTES;
    return [...BASE_MINUTES, mm].sort((a, b) => Number(a) - Number(b));
  }, [mm]);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 10;
    const popW = Math.min(276, vw - margin * 2);
    const popH = popoverRef.current?.offsetHeight || 296;

    let left: number;
    if (vw <= 480) {
      left = Math.max(margin, Math.round((vw - popW) / 2));
    } else {
      left = Math.max(margin, Math.min(rect.left, vw - popW - margin));
    }

    let top = rect.bottom + 8;
    if (top + popH > vh - margin) {
      const above = rect.top - popH - 8;
      if (above >= margin) {
        top = above;
      } else {
        top = Math.max(margin, vh - popH - margin);
      }
    }

    setPos({ top: Math.round(top), left: Math.round(left), width: Math.round(popW) });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const raf = requestAnimationFrame(updatePosition);
    return () => cancelAnimationFrame(raf);
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const scrollActiveIntoView = () => {
      const activeHour = hourColRef.current?.querySelector<HTMLElement>('.tp-opt.active');
      if (activeHour) {
        activeHour.scrollIntoView({ block: 'center', behavior: 'auto' });
      }
      const activeMin = minColRef.current?.querySelector<HTMLElement>('.tp-opt.active');
      if (activeMin) {
        activeMin.scrollIntoView({ block: 'center', behavior: 'auto' });
      }
    };
    const raf = requestAnimationFrame(scrollActiveIntoView);

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleReposition = () => updatePosition();

    document.addEventListener('mousedown', handleOutside, true);
    document.addEventListener('touchstart', handleOutside, true);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('mousedown', handleOutside, true);
      document.removeEventListener('touchstart', handleOutside, true);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  const handleSelectHour = (nextH: string) => {
    onChange(`${nextH}:${mm}`);
  };

  const handleSelectMinute = (nextM: string) => {
    onChange(`${hh}:${nextM}`);
  };

  const handleQuickPick = (timeStr: string) => {
    onChange(timeStr);
    setOpen(false);
  };

  const displayText = value ? `${hh}:${mm} น.` : '--:-- น.';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`tp-trigger ${open ? 'open' : ''} ${className}`.trim()}
        onClick={() => !disabled && setOpen((prev) => !prev)}
      >
        <span className="tp-trigger-val">{displayText}</span>
        <ChevronDown size={14} className="tp-trigger-caret" aria-hidden="true" />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={ariaLabel}
            className="tp-popover glass-popover"
            style={{
              position: 'fixed',
              top: `${pos.top}px`,
              left: `${pos.left}px`,
              width: `${pos.width}px`,
              zIndex: 1400,
            }}
          >
            <div className="tp-head">
              <span className="tp-head-title">
                <Clock size={14} aria-hidden="true" />
                <span>เลือกเวลา</span>
              </span>
              <span className="tp-head-preview">{hh}:{mm} น.</span>
            </div>

            <div className="tp-quick-row" role="group" aria-label="เวลาด่วน">
              {QUICK_TIMES.map((qt) => (
                <button
                  key={qt}
                  type="button"
                  className={`tp-quick-chip ${`${hh}:${mm}` === qt ? 'active' : ''}`}
                  onClick={() => handleQuickPick(qt)}
                >
                  {qt}
                </button>
              ))}
            </div>

            <div className="tp-cols">
              <div className="tp-col">
                <div className="tp-col-label">ชั่วโมง</div>
                <div ref={hourColRef} className="tp-col-list" role="listbox" aria-label="ชั่วโมง">
                  {HOURS.map((h) => (
                    <button
                      key={h}
                      type="button"
                      role="option"
                      aria-selected={h === hh}
                      className={`tp-opt ${h === hh ? 'active' : ''}`}
                      onClick={() => handleSelectHour(h)}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>

              <div className="tp-col">
                <div className="tp-col-label">นาที</div>
                <div ref={minColRef} className="tp-col-list" role="listbox" aria-label="นาที">
                  {minuteOptions.map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="option"
                      aria-selected={m === mm}
                      className={`tp-opt ${m === mm ? 'active' : ''}`}
                      onClick={() => handleSelectMinute(m)}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="tp-foot">
              <button
                type="button"
                className="btn btn-primary btn-sm tp-done-btn"
                onClick={() => setOpen(false)}
              >
                ตกลง
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
