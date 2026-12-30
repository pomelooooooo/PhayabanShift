import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { CalendarRange, Plus, Repeat, RotateCcw, ShieldCheck, X } from 'lucide-react';
import type { LoopDurationMode, ShiftPreset } from '../types';
import { THAI_MONTHS, THAI_MONTHS_SHORT } from '../utils/schedule';
import { ShiftIcon } from './ShiftIcon';
import { GlassSelect } from './GlassSelect';

export interface PatternModalProps {
  isOpen: boolean;
  year: number;
  month: number;
  presets: ShiftPreset[];
  onClose: () => void;
  onApply: (sequence: string[], startDay: number, duration: LoopDurationMode) => void;
}

const EXAMPLE_PATTERNS: Array<{ title: string; subtitle: string; code: string; ids: string[] }> = [
  {
    title: 'ลูปมาตรฐาน 8 วัน',
    subtitle: 'เช้า 2 · บ่าย 2 · ดึก 2 · หยุด 2',
    code: 'ช-ช-บ-บ-ด-ด-X-X',
    ids: ['morning', 'morning', 'afternoon', 'afternoon', 'night', 'night', 'off', 'off'],
  },
  {
    title: 'ลูปหมุนเร็ว 5 วัน',
    subtitle: 'เช้า · บ่าย · ดึก · หยุด 2 วัน',
    code: 'ช-บ-ด-X-X',
    ids: ['morning', 'afternoon', 'night', 'off', 'off'],
  },
  {
    title: 'เวรเช้า จันทร์–ศุกร์',
    subtitle: 'เช้า 5 วัน · หยุดเสาร์–อาทิตย์',
    code: 'ช-ช-ช-ช-ช-X-X',
    ids: ['morning', 'morning', 'morning', 'morning', 'morning', 'off', 'off'],
  },
];

const DURATION_OPTIONS: Array<{ value: LoopDurationMode; label: string }> = [
  { value: 'endOfMonth', label: 'ถึงสิ้นเดือนนี้' },
  { value: '14days', label: '2 สัปดาห์ (14 วัน)' },
  { value: '30days', label: '1 เดือน (30 วัน)' },
  { value: '90days', label: '3 เดือน (90 วัน)' },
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
  const [duration, setDuration] = useState<LoopDurationMode>('endOfMonth');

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

  const availableExamples = useMemo(
    () => EXAMPLE_PATTERNS.filter((ex) => ex.ids.every((id) => presetMap.has(id))),
    [presetMap]
  );

  useEffect(() => {
    if (!isOpen) return;
    setSequence((prev) => prev.filter((id) => presetMap.has(id)));
  }, [isOpen, presetMap]);

  const dragControls = useDragControls();
  const [isMobileSheet, setIsMobileSheet] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobileSheet(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const daysToFill = useMemo(() => {
    if (duration === '14days') return 14;
    if (duration === '30days') return 30;
    if (duration === '90days') return 90;
    return Math.max(0, daysInMonth - startDay + 1);
  }, [duration, daysInMonth, startDay]);

  const handleAddPreset = (id: string) => {
    setSequence((prev) => [...prev, id]);
  };

  const handleRemoveAt = (idx: number) => {
    setSequence((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = () => {
    if (sequence.length === 0) return;
    onApply(sequence, startDay, duration);
    onClose();
  };

  const seqKey = sequence.join(',');

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="pattern-modal-backdrop"
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="วนลูปเวรอัตโนมัติ"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.16, ease: 'easeOut' } }}
          exit={{ opacity: 0, transition: { duration: 0.16, ease: 'easeIn' } }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className="modal-sheet glass-modal pattern-modal"
            initial={isMobileSheet ? { y: '100%' } : { opacity: 0, scale: 0.95, y: 12 }}
            animate={
              isMobileSheet
                ? { y: 0, transition: { type: 'spring', stiffness: 420, damping: 36, mass: 0.85 } }
                : { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', stiffness: 440, damping: 34, mass: 0.8 } }
            }
            exit={
              isMobileSheet
                ? { y: '100%', transition: { duration: 0.18, ease: [0.32, 0.72, 0, 1] } }
                : { opacity: 0, scale: 0.96, y: 8, transition: { duration: 0.16, ease: [0.32, 0.72, 0, 1] } }
            }
            drag={isMobileSheet ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.45 }}
            onDragEnd={(_, info) => {
              if (isMobileSheet && (info.offset.y > 90 || info.velocity.y > 420)) {
                onClose();
              }
            }}
          >
            <div
              className="modal-sheet-handle-area"
              onPointerDown={(e) => {
                if (isMobileSheet) dragControls.start(e);
              }}
            >
              <div className="modal-grab-handle" aria-hidden="true" />
            </div>

            <div className="modal-head">
              <div
                className="modal-head-title"
                onPointerDown={(e) => {
                  if (isMobileSheet) dragControls.start(e);
                }}
              >
                <Repeat size={18} className="accent-icon" aria-hidden="true" />
                <div>
                  <h3>วนลูปเวรอัตโนมัติ ({THAI_MONTHS[month]} {year + 543})</h3>
                  <p className="modal-sub">ตั้งค่ารอบเวรครั้งเดียว ลงปฏิทินให้ครบตามช่วงเวลา</p>
                </div>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={onClose}
                aria-label="ปิดหน้าต่าง"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body pattern-body">
              {/* 1. Preset Loop Cards */}
              {availableExamples.length > 0 && (
                <div className="modal-section">
                  <span className="modal-label">1. เลือกลูปยอดนิยม หรือจัดเอง</span>
                  <div className="v5-loop-presets">
                    {availableExamples.map((ex) => {
                      const isActive = seqKey === ex.ids.join(',');
                      return (
                        <button
                          key={ex.code}
                          type="button"
                          className={`v5-loop-preset-card${isActive ? ' active' : ''}`}
                          onClick={() => setSequence([...ex.ids])}
                        >
                          <div className="v5-loop-preset-left">
                            <strong>{ex.title}</strong>
                            <span>{ex.subtitle}</span>
                          </div>
                          <span className="v5-loop-code">{ex.code}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 2. Sequence Builder */}
              <div className="v5-modal-card">
                <div className="v5-modal-card-head">
                  <span className="modal-label">
                    2. ลำดับเวรที่จะวนซ้ำ ({sequence.length} วัน/รอบ)
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    onClick={() => setSequence([])}
                    disabled={sequence.length === 0}
                  >
                    <RotateCcw size={12} aria-hidden="true" />
                    <span>ล้างลำดับ</span>
                  </button>
                </div>

                {sequence.length === 0 ? (
                  <div className="pattern-empty">
                    แตะปุ่มเวรด้านล่างเพื่อเริ่มสร้างลำดับวนลูปของคุณ
                  </div>
                ) : (
                  <div className="pattern-sequence-list">
                    {sequence.map((id, idx) => {
                      const p = presetMap.get(id);
                      if (!p) return null;
                      return (
                        <button
                          key={`${id}-${idx}`}
                          type="button"
                          className={`pattern-seq-item s-${p.colorKey || 'custom'}`}
                          onClick={() => handleRemoveAt(idx)}
                          title="แตะเพื่อลบออกจากลำดับ"
                        >
                          <span className="seq-idx">{idx + 1}.</span>
                          <ShiftIcon name={p.icon} size={12} />
                          <span>{p.short}</span>
                          <X size={11} aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="pattern-picker-row">
                  {presets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`pattern-pick-btn s-${p.colorKey || 'custom'}`}
                      onClick={() => handleAddPreset(p.id)}
                    >
                      <Plus size={12} aria-hidden="true" />
                      <ShiftIcon name={p.icon} size={12} />
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Start Date & Duration (Multi-Duration Loop NEW!) */}
              <div className="v5-modal-card">
                <span className="modal-label">3. เริ่มใช้วันไหน และนานเท่าไร</span>
                <div className="v5-loop-time-grid">
                  <div className="field">
                    <label htmlFor="pattern-start-day">วันเริ่มต้น</label>
                    <GlassSelect
                      id="pattern-start-day"
                      value={String(startDay)}
                      onChange={(val) => setStartDay(Number(val) || 1)}
                      title={`เลือกวันเริ่มต้น (${THAI_MONTHS[month]})`}
                      gridColumns={7}
                      className="pattern-day-select"
                      options={Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => ({
                        value: String(d),
                        label: `${d} ${THAI_MONTHS_SHORT[month]} ${year + 543}`,
                        shortLabel: String(d),
                      }))}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pattern-duration">ระยะเวลา</label>
                    <GlassSelect
                      id="pattern-duration"
                      value={duration}
                      onChange={(val) => setDuration(val as LoopDurationMode)}
                      icon={<CalendarRange size={14} />}
                      title="เลือกระยะเวลาวนลูป"
                      options={DURATION_OPTIONS}
                    />
                  </div>
                </div>
                <p className="v5-modal-sub" style={{ marginTop: 6 }}>
                  จะลงเวรอัตโนมัติรวม <strong>{daysToFill} วัน</strong> เริ่มตั้งแต่ {startDay}{' '}
                  {THAI_MONTHS_SHORT[month]} {year + 543}
                </p>
              </div>

              <div className="v5-loop-safe-pill">
                <ShieldCheck size={15} aria-hidden="true" />
                <span>
                  เก็บหมายเหตุ เช็กลิสต์ รายได้รายวัน และการตั้งเตือนเดิมไว้ครบถ้วน
                </span>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                ยกเลิก
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={sequence.length === 0 || daysToFill === 0}
                onClick={handleSubmit}
              >
                <Repeat size={15} aria-hidden="true" />
                <span>ลงเวรอัตโนมัติลงปฏิทิน</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
