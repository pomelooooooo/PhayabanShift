import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';

export interface GlassSelectOption {
  value: string;
  label: string;
  shortLabel?: string;
  sublabel?: string;
}

export interface GlassSelectProps {
  id?: string;
  value: string;
  options: GlassSelectOption[];
  onChange: (value: string) => void;
  icon?: React.ReactNode;
  title?: string;
  ariaLabel?: string;
  gridColumns?: number;
  className?: string;
}

interface PopoverPos {
  top: number;
  left: number;
  width: number;
  placeAbove: boolean;
}

export const GlassSelect: React.FC<GlassSelectProps> = ({
  id,
  value,
  options,
  onChange,
  icon,
  title,
  ariaLabel,
  gridColumns,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );
  const [pos, setPos] = useState<PopoverPos>({ top: 0, left: 0, width: 240, placeAbove: false });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const dragControls = useDragControls();

  const selected = useMemo(
    () => options.find((o) => o.value === value) || options[0],
    [options, value]
  );

  const updatePos = useCallback(() => {
    const mobile = window.innerWidth <= 768;
    setIsMobile(mobile);
    if (mobile || !triggerRef.current) return;

    const rect = triggerRef.current.getBoundingClientRect();
    const width = Math.max(rect.width, gridColumns ? 276 : 220);
    const estHeight = gridColumns ? 260 : Math.min(options.length * 46 + 16, 290);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const placeAbove = spaceBelow < estHeight && rect.top > estHeight;
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    const top = placeAbove ? Math.max(12, rect.top - 6) : Math.min(rect.bottom + 6, window.innerHeight - 12);
    setPos({ top, left, width, placeAbove });
  }, [gridColumns, options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePos();
  }, [open, updatePos]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('resize', updatePos);
    window.addEventListener('scroll', updatePos, true);
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey, true);
    return () => {
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', updatePos, true);
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey, true);
    };
  }, [open, updatePos]);

  const handleSelect = (val: string) => {
    onChange(val);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const renderOptions = () => (
    <div
      className={gridColumns ? 'gs-grid' : 'gs-list'}
      style={gridColumns ? { gridTemplateColumns: `repeat(${gridColumns}, minmax(0, 1fr))` } : undefined}
      role="listbox"
      aria-label={ariaLabel || title || 'เลือกตัวเลือก'}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="option"
            aria-selected={active}
            className={`${gridColumns ? 'gs-grid-opt' : 'gs-opt'}${active ? ' active' : ''}`}
            onClick={() => handleSelect(opt.value)}
          >
            {gridColumns ? (
              <span>{opt.shortLabel || opt.label}</span>
            ) : (
              <>
                <span className="gs-opt-text">
                  <span className="gs-opt-label">{opt.label}</span>
                  {opt.sublabel && <span className="gs-opt-sub">{opt.sublabel}</span>}
                </span>
                {active && <Check size={15} className="gs-opt-check" aria-hidden="true" />}
              </>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`gs-trigger${open ? ' open' : ''}${className ? ` ${className}` : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="gs-trigger-left">
          {icon && <span className="gs-trigger-ico" aria-hidden="true">{icon}</span>}
          <span className="gs-trigger-val">{selected?.label || ''}</span>
        </span>
        <ChevronDown size={15} className="gs-trigger-chev" aria-hidden="true" />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open &&
              (isMobile ? (
                <motion.div
                  key="gs-mobile-backdrop"
                  className="gs-backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: { duration: 0.16, ease: 'easeOut' } }}
                  exit={{ opacity: 0, transition: { duration: 0.16, ease: 'easeIn' } }}
                  onMouseDown={(e) => {
                    if (e.target === e.currentTarget) setOpen(false);
                  }}
                >
                  <motion.div
                    ref={popoverRef}
                    className="gs-sheet glass-modal"
                    initial={{ y: '100%' }}
                    animate={{ y: 0, transition: { type: 'spring', stiffness: 420, damping: 36, mass: 0.85 } }}
                    exit={{ y: '100%', transition: { duration: 0.18, ease: [0.32, 0.72, 0, 1] } }}
                    drag="y"
                    dragControls={dragControls}
                    dragListener={false}
                    dragConstraints={{ top: 0, bottom: 0 }}
                    dragElastic={{ top: 0.05, bottom: 0.45 }}
                    onDragEnd={(_, info) => {
                      if (info.offset.y > 70 || info.velocity.y > 380) {
                        setOpen(false);
                      }
                    }}
                  >
                    <div
                      className="gs-sheet-handle-wrap"
                      onPointerDown={(e) => dragControls.start(e)}
                    >
                      <div className="modal-grab-handle" aria-hidden="true" />
                      {title && <div className="gs-sheet-title">{title}</div>}
                    </div>
                    <div className="gs-sheet-body">{renderOptions()}</div>
                  </motion.div>
                </motion.div>
              ) : (
                <motion.div
                  key="gs-desktop-popover"
                  ref={popoverRef}
                  className="gs-popover glass-modal"
                  style={{
                    top: pos.top,
                    left: pos.left,
                    width: pos.width,
                    transform: pos.placeAbove ? 'translateY(-100%)' : undefined,
                  }}
                  initial={{ opacity: 0, scale: 0.96, y: pos.placeAbove ? 6 : -6 }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    y: 0,
                    transition: { type: 'spring', stiffness: 460, damping: 34, mass: 0.75 },
                  }}
                  exit={{
                    opacity: 0,
                    scale: 0.96,
                    y: pos.placeAbove ? 4 : -4,
                    transition: { duration: 0.14, ease: [0.32, 0.72, 0, 1] },
                  }}
                >
                  {renderOptions()}
                </motion.div>
              ))}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};
