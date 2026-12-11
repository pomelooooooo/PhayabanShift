import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { Info, Plus, Repeat, RotateCcw, X } from 'lucide-react';
import type { ShiftPreset } from '../types';
import { THAI_MONTHS } from '../utils/schedule';
import { ShiftIcon } from './ShiftIcon';
import { GlassSelect } from './GlassSelect';

export interface PatternModalProps {
  isOpen: boolean;
  year: number;
  month: number;
  presets: ShiftPreset[];
  onClose: () => void;
  onApply: (sequence: string[], startDay: number) => void;
}

const EXAMPLE_PATTERNS: Array<{ label: string; ids: string[] }> = [
  {
    label: 'ช-ช-บ-บ-ด-ด-X-X',
    ids: ['morning', 'morning', 'afternoon', 'afternoon', 'night', 'night', 'off', 'off'],
  },
  {
    label: 'ช-บ-ด-X-X',
    ids: ['morning', 'afternoon', 'night', 'off', 'off'],
  },
  {
    label: 'ช-ช-ช-ช-ช-X-X',
    ids: ['morning', 'morning', 'morning', 'morning', 'morning', 'off', 'off'],
  },
];

export const PatternModal: React.FC<PatternModalProps> = ({
  isOpen,
  year,
  month,
  presets,
  onClose,
  onApply,
}) => {
  const [sequence, setSequence] = useState<string[]>([
    'morning',
    'morning',
    'afternoon',
    'afternoon',
    'night',
    'night',
    'off',
    'off',
  ]);
  const [startDay, setStartDay] = useState<number>(1);

  const daysInMonth = useMemo(
    () => new Date(year, month + 1, 0).getDate(),
    [year, month]
  );

  useEffect(() => {
    if (!isOpen) return;
    setStartDay((prev) => Math.min(Math.max(1, prev), daysInMonth));
  }, [isOpen, daysInMonth]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const presetMap = useMemo(() => {
    const map = new Map<string, ShiftPreset>();
    presets.forEach((p) => map.set(p.id, p));
    return map;
  }, [presets]);

  const dragControls = useDragControls();
  const isMobileSheet = typeof window !== 'undefined' && window.innerWidth <= 768;

  const daysToFill = Math.max(0, daysInMonth - startDay + 1);

  const handleAddPreset = (id: string) => {
    setSequence((prev) => [...prev, id]);
  };

  const handleRemoveAt = (idx: number) => {
    setSequence((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleApply = () => {
    if (sequence.length === 0) return;
    onApply(sequence, startDay);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="modal-backdrop"
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className="modal-sheet pattern-modal glass-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pattern-modal-title"
            initial={isMobileSheet ? { y: '100%' } : { opacity: 0, scale: 0.94, y: 14 }}
            animate={isMobileSheet ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
            exit={isMobileSheet ? { y: '100%' } : { opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            drag={isMobileSheet ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.06, bottom: 0.48 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 90 || info.velocity.y > 420) {
                onClose();
              }
            }}
          >
            <div
              className="modal-grab-handle"
              aria-hidden="true"
              onPointerDown={(e) => {
                if (isMobileSheet) dragControls.start(e);
              }}
            />

            <div
              className="modal-header"
              onPointerDown={(e) => {
                if (isMobileSheet && (e.target as HTMLElement).closest('button') === null) {
                  dragControls.start(e);
                }
              }}
            >
          <div className="pattern-title-wrap">
            <Repeat size={18} className="accent-icon" aria-hidden="true" />
            <h3 id="pattern-modal-title" className="modal-title">
              ลงเวรวนลูปอัตโนมัติ ({THAI_MONTHS[month]} {year + 543})
            </h3>
          </div>
          <button
            type="button"
            className="btn-icon modal-close-btn"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Quick templates */}
          <div className="modal-section">
            <div className="modal-section-label">สูตรวนเวรยอดนิยม</div>
            <div className="pattern-examples">
              {EXAMPLE_PATTERNS.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  className="btn btn-soft btn-xs"
                  onClick={() => setSequence(ex.ids.filter((id) => presetMap.has(id)))}
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>

          {/* Preset picker */}
          <div className="modal-section">
            <div className="modal-section-label">แตะเพื่อเพิ่มเวรเข้าลำดับวนลูป</div>
            <div className="quick-shift-chips">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`quick-chip s-${p.colorKey || 'custom'}`}
                  onClick={() => handleAddPreset(p.id)}
                >
                  <Plus size={12} aria-hidden="true" />
                  <ShiftIcon name={p.icon} size={13} />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Current sequence */}
          <div className="modal-section">
            <div className="modal-section-label-row">
              <span className="modal-section-label">
                ลำดับวนลูปของคุณ ({sequence.length} วัน/รอบ)
              </span>
              {sequence.length > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() => setSequence([])}
                >
                  <RotateCcw size={12} aria-hidden="true" />
                  <span>ล้างลำดับ</span>
                </button>
              )}
            </div>

            <div className="pattern-seq-box">
              {sequence.length === 0 ? (
                <span className="pattern-seq-empty">
                  ยังไม่มีลำดับเวร กรุณาแตะเลือกเวรด้านบนอย่างน้อย 1 รายการ
                </span>
              ) : (
                sequence.map((id, idx) => {
                  const p = presetMap.get(id);
                  if (!p) return null;
                  return (
                    <button
                      key={`${id}-${idx}`}
                      type="button"
                      className={`pattern-seq-pill s-${p.colorKey || 'custom'}`}
                      onClick={() => handleRemoveAt(idx)}
                      title="แตะเพื่อลบออกจากลำดับ"
                    >
                      <span className="pattern-seq-idx">{idx + 1}.</span>
                      <ShiftIcon name={p.icon} size={12} />
                      <span>{p.label}</span>
                      <X size={11} aria-hidden="true" />
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Start day */}
          <div className="modal-section">
            <label htmlFor="pattern-start-day" className="modal-section-label">
              เริ่มลงเวรตั้งแต่วันที่
            </label>
            <div className="pattern-start-row">
              <GlassSelect
                id="pattern-start-day"
                className="pattern-day-select"
                value={String(startDay)}
                onChange={(val) => setStartDay(Number(val) || 1)}
                title={`เลือกวันเริ่มต้น (${THAI_MONTHS[month]})`}
                gridColumns={7}
                options={Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => ({
                  value: String(d),
                  label: `วันที่ ${d} ${THAI_MONTHS[month]}`,
                  shortLabel: String(d),
                }))}
              />
              <span className="pattern-fill-hint">
                จะลงเวรอัตโนมัติ {daysToFill} วัน (วันที่ {startDay}–{daysInMonth})
              </span>
            </div>
          </div>

          <div className="pattern-info-note">
            <Info size={15} aria-hidden="true" />
            <span>
              ระบบจะลงเวรซ้ำตามลำดับจนจบเดือน โดย<strong>เก็บหมายเหตุ เช็กลิสต์ และการตั้งเตือนรายวัน</strong>เดิมไว้ครบถ้วน
            </span>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            ยกเลิก
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={sequence.length === 0}
            onClick={handleApply}
          >
            <Repeat size={14} aria-hidden="true" />
            <span>ลงตารางอัตโนมัติ</span>
          </button>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
