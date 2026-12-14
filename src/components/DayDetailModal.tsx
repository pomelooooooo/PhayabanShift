import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import {
  Bell,
  CalendarPlus,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  Settings,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ChecklistItem,
  DayRecord,
  DayReminderValue,
  ShiftItem,
  ShiftPreset,
} from '../types';
import {
  calcDayHours,
  calcShiftHours,
  fmtH,
  makeShiftFromPreset,
  openGoogleCalendarForDay,
  parseDate,
  THAI_DAYS,
  THAI_MONTHS,
  toDateStr,
} from '../utils/schedule';
import { ShiftIcon } from './ShiftIcon';
import { TimePicker } from './TimePicker';
import { GlassSelect } from './GlassSelect';

export interface DayDetailModalProps {
  isOpen: boolean;
  dateStr: string | null;
  record: DayRecord;
  presets: ShiftPreset[];
  defaultWard: string;
  defaultAlarmOffset: number;
  onClose: () => void;
  onNavigateDay: (nextDateStr: string) => void;
  onSave: (dateStr: string, record: DayRecord) => void;
  onClearDay: (dateStr: string) => void;
  onOpenSettings: () => void;
  onToast?: (msg: string) => void;
}

const REMINDER_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'default', label: 'ใช้ค่าเริ่มต้นของแอป' },
  { value: '0', label: 'ปิดการแจ้งเตือนวันนี้' },
  { value: '30', label: 'เตือนล่วงหน้า 30 นาที' },
  { value: '60', label: 'เตือนล่วงหน้า 1 ชั่วโมง' },
  { value: '90', label: 'เตือนล่วงหน้า 1 ชั่วโมง 30 นาที' },
  { value: '120', label: 'เตือนล่วงหน้า 2 ชั่วโมง' },
];

export const DayDetailModal: React.FC<DayDetailModalProps> = ({
  isOpen,
  dateStr,
  record,
  presets,
  defaultWard,
  defaultAlarmOffset,
  onClose,
  onNavigateDay,
  onSave,
  onClearDay,
  onOpenSettings,
  onToast,
}) => {
  const [shifts, setShifts] = useState<ShiftItem[]>([]);
  const [note, setNote] = useState('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [reminder, setReminder] = useState<DayReminderValue>('default');
  const [newTaskText, setNewTaskText] = useState('');
  const dragControls = useDragControls();
  const isMobileSheet = typeof window !== 'undefined' && window.innerWidth <= 768;

  useEffect(() => {
    if (!isOpen || !dateStr) return;
    setShifts(record.shifts.map((s) => ({ ...s })));
    setNote(record.note || '');
    setChecklist(record.checklist.map((c) => ({ ...c })));
    setReminder(record.reminder !== undefined ? record.reminder : 'default');
    setNewTaskText('');
  }, [isOpen, dateStr, record]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const dateInfo = useMemo(() => {
    if (!dateStr) return null;
    const dt = parseDate(dateStr);
    return {
      dt,
      dowLabel: THAI_DAYS[dt.getDay()],
      day: dt.getDate(),
      monthLabel: THAI_MONTHS[dt.getMonth()],
      beYear: dt.getFullYear() + 543,
    };
  }, [dateStr]);

  const totalHours = useMemo(() => calcDayHours({ shifts }), [shifts]);
  const checkDone = useMemo(() => checklist.filter((c) => c.done).length, [checklist]);

  const shiftDateBy = (delta: number) => {
    if (!dateInfo) return;
    const next = new Date(dateInfo.dt);
    next.setDate(next.getDate() + delta);
    onNavigateDay(toDateStr(next.getFullYear(), next.getMonth(), next.getDate()));
  };

  const handleQuickAddShift = (presetId: string) => {
    const nextShift = makeShiftFromPreset(presets, presetId, defaultWard);
    setShifts((prev) => {
      if (presetId === 'off' || presetId === 'leave') {
        return [nextShift];
      }
      const filtered = prev.filter((s) => s.type !== 'off' && s.type !== 'leave');
      return [...filtered, nextShift];
    });
  };

  const handleUpdateShift = (idx: number, patch: Partial<ShiftItem>) => {
    setShifts((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const handleRemoveShift = (idx: number) => {
    setShifts((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAddChecklist = () => {
    const trimmed = newTaskText.trim();
    if (!trimmed) return;
    const item: ChecklistItem = {
      id: `chk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text: trimmed,
      done: false,
    };
    setChecklist((prev) => [...prev, item]);
    setNewTaskText('');
  };

  const handleToggleChecklist = (id: string) => {
    setChecklist((prev) =>
      prev.map((c) => (c.id === id ? { ...c, done: !c.done } : c))
    );
  };

  const handleDeleteChecklist = (id: string) => {
    setChecklist((prev) => prev.filter((c) => c.id !== id));
  };

  const handleReminderChange = (val: string) => {
    if (val === 'default') {
      setReminder('default');
    } else {
      setReminder(Number(val) || 0);
    }
  };

  const handleSave = () => {
    if (!dateStr) return;
    onSave(dateStr, {
      shifts,
      note: note.trim(),
      checklist,
      reminder,
    });
    onClose();
  };

  const handleClear = () => {
    if (!dateStr) return;
    setShifts([]);
    setNote('');
    setChecklist([]);
    setReminder('default');
    onClearDay(dateStr);
  };

  const handleGoogleCal = () => {
    if (!dateStr) return;
    const res = openGoogleCalendarForDay(dateStr, { shifts, note }, defaultWard);
    if (!res.ok && res.error) {
      onToast?.(res.error);
    } else {
      onToast?.('เปิดหน้าเพิ่มกิจกรรม Google Calendar แล้ว');
    }
  };

  const defaultOffsetText =
    defaultAlarmOffset > 0 ? `ล่วงหน้า ${defaultAlarmOffset} นาที` : 'ปิดอยู่';

  return (
    <AnimatePresence>
      {isOpen && dateStr && dateInfo && (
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
            className="modal-sheet day-detail-modal glass-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="day-modal-title"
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
          <div className="day-nav-header">
            <button
              type="button"
              className="btn-icon"
              onClick={() => shiftDateBy(-1)}
              aria-label="วันก่อนหน้า"
              title="วันก่อนหน้า"
            >
              <ChevronLeft size={18} />
            </button>

            <div className="day-title-group">
              <h3 id="day-modal-title" className="modal-title">
                วัน{dateInfo.dowLabel} ที่ {dateInfo.day} {dateInfo.monthLabel} {dateInfo.beYear}
              </h3>
              <div className="day-title-sub">
                <span className="day-hrs-pill">
                  <Clock size={12} aria-hidden="true" />
                  รวม {fmtH(totalHours)} ชม.
                </span>
              </div>
            </div>

            <button
              type="button"
              className="btn-icon"
              onClick={() => shiftDateBy(1)}
              aria-label="วันถัดไป"
              title="วันถัดไป"
            >
              <ChevronRight size={18} />
            </button>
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

        <div key={dateStr} className="modal-body">
          {/* Quick-add shift chips */}
          <div className="modal-section">
            <div className="modal-section-label">เพิ่มเวรด่วน</div>
            <div className="quick-shift-chips">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`quick-chip s-${p.colorKey || 'custom'}`}
                  onClick={() => handleQuickAddShift(p.id)}
                >
                  <Plus size={12} aria-hidden="true" />
                  <ShiftIcon name={p.icon} size={13} />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Editable shifts list */}
          <div className="modal-section">
            <div className="modal-section-label">
              <span>รายการเวรวันนี้ ({shifts.length})</span>
            </div>

            {shifts.length === 0 ? (
              <div className="empty-shifts-box">
                ยังไม่มีเวรในวันนี้ กดปุ่มเพิ่มเวรด่วนด้านบนได้เลย
              </div>
            ) : (
              <div className="day-shifts-editor">
                {shifts.map((s, idx) => {
                  const sHrs = calcShiftHours(s);
                  const hasTime = s.hasTime !== false && s.type !== 'off' && s.type !== 'leave';
                  return (
                    <div key={`${s.type}-${idx}`} className="shift-edit-card shift-row-enter">
                      <div className="shift-edit-top">
                        <span className={`shift-badge s-${s.colorKey || 'custom'}`}>
                          <ShiftIcon name={s.icon} size={13} />
                          <span>{s.label}</span>
                        </span>
                        {hasTime && sHrs > 0 && (
                          <span className="shift-edit-hrs">{fmtH(sHrs)} ชม.</span>
                        )}
                        <button
                          type="button"
                          className="btn-icon btn-icon-sm btn-danger-soft"
                          onClick={() => handleRemoveShift(idx)}
                          aria-label={`ลบเวร ${s.label}`}
                          title="ลบเวรนี้"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      {hasTime && (
                        <div className="shift-edit-controls">
                          <div className="shift-time-range">
                            <span className="shift-time-lbl">ตั้งแต่</span>
                            <TimePicker
                              value={s.start || '08:00'}
                              onChange={(val) => handleUpdateShift(idx, { start: val })}
                              ariaLabel={`เวลาเริ่มเวร ${s.label}`}
                            />
                            <span className="shift-time-sep" aria-hidden="true">–</span>
                            <span className="shift-time-lbl">ถึง</span>
                            <TimePicker
                              value={s.end || '16:00'}
                              onChange={(val) => handleUpdateShift(idx, { end: val })}
                              ariaLabel={`เวลาเลิกเวร ${s.label}`}
                            />
                          </div>

                          <div className="shift-ward-row">
                            <MapPin size={14} className="shift-ward-ico" aria-hidden="true" />
                            <input
                              type="text"
                              className="input-field shift-ward-input"
                              placeholder="หอผู้ป่วย / แผนก (เช่น ICU, ER)"
                              value={s.ward || ''}
                              onChange={(e) => handleUpdateShift(idx, { ward: e.target.value })}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Personal Note */}
          <div className="modal-section">
            <label htmlFor="day-note-input" className="modal-section-label">
              <StickyNote size={14} aria-hidden="true" />
              <span>หมายเหตุประจำวัน</span>
            </label>
            <textarea
              id="day-note-input"
              className="input-field day-note-textarea"
              rows={2}
              placeholder="จดบันทึก เช่น แลกเวรกับพี่เมย์, ประชุมหอผู้ป่วย, เตรียมเอกสาร..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {/* Per-day reminder override */}
          <div className="modal-section">
            <label htmlFor="day-reminder-select" className="modal-section-label">
              <Bell size={14} aria-hidden="true" />
              <span>แจ้งเตือนเฉพาะวันนี้</span>
            </label>
            <GlassSelect
              id="day-reminder-select"
              value={String(reminder)}
              onChange={handleReminderChange}
              icon={<Bell size={14} />}
              title="แจ้งเตือนเฉพาะวันนี้"
              options={REMINDER_OPTIONS.map((opt) => ({
                value: opt.value,
                label:
                  opt.value === 'default'
                    ? `${opt.label} (${defaultOffsetText})`
                    : opt.label,
              }))}
            />
          </div>

          {/* Daily Checklist */}
          <div className="modal-section">
            <div className="modal-section-label-row">
              <span className="modal-section-label">
                <CheckSquare size={14} aria-hidden="true" />
                <span>เช็กลิสต์ก่อนขึ้นเวร</span>
              </span>
              {checklist.length > 0 && (
                <span className={`checklist-progress-pill ${checkDone === checklist.length ? 'is-done' : ''}`}>
                  {checkDone}/{checklist.length}
                </span>
              )}
            </div>

            <div className="checklist-add-row">
              <input
                type="text"
                className="input-field"
                placeholder="เพิ่มรายการเช็กลิสต์ เช่น เตรียมชุดสครับ, ชาร์จมือถือ..."
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddChecklist();
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={handleAddChecklist}
                disabled={!newTaskText.trim()}
              >
                <Plus size={14} aria-hidden="true" />
                <span>เพิ่ม</span>
              </button>
            </div>

            {checklist.length > 0 && (
              <ul className="checklist-list">
                <AnimatePresence initial={false}>
                  {checklist.map((item) => (
                    <motion.li
                      key={item.id}
                      layout
                      initial={{ opacity: 0, y: 8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, x: -24, scale: 0.95 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className={`checklist-item ${item.done ? 'is-done' : ''}`}
                    >
                      <button
                        type="button"
                        className="checklist-toggle"
                        onClick={() => handleToggleChecklist(item.id)}
                        aria-pressed={item.done}
                      >
                        <span className={`checklist-box ${item.done ? 'checked' : ''}`}>
                          {item.done && <Check size={11} strokeWidth={3} aria-hidden="true" />}
                        </span>
                        <span className="checklist-text">{item.text}</span>
                      </button>
                      <button
                        type="button"
                        className="btn-icon btn-icon-xs"
                        onClick={() => handleDeleteChecklist(item.id)}
                        aria-label={`ลบรายการ ${item.text}`}
                      >
                        <X size={13} />
                      </button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </div>
        </div>

        <div className="modal-footer day-modal-footer">
          <div className="modal-footer-left">
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-danger-soft"
              onClick={handleClear}
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>ล้างวันนี้</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleGoogleCal}
              title="ส่งเวรวันนี้ไป Google Calendar"
            >
              <CalendarPlus size={14} aria-hidden="true" />
              <span>Google Cal</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              title="ตั้งค่าเวลาเวรและอัตราค่าตอบแทน"
            >
              <Settings size={14} aria-hidden="true" />
              <span>ตั้งค่าเวร</span>
            </button>
          </div>

          <div className="modal-footer-right">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              ปิด
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleSave}>
              บันทึกเวลา
            </button>
          </div>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
