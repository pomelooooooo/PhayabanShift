import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import {
  Bell,
  CalendarPlus,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  MapPin,
  Plus,
  Settings,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ChecklistItem,
  DailyExtraItem,
  DayRecord,
  DayReminderValue,
  ShiftItem,
  ShiftPreset,
} from '../types';
import {
  calcDayHours,
  calcShiftHours,
  fmtH,
  fmtMoney,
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
  onSave: (
    dateStr: string,
    record: DayRecord,
    options?: { silent?: boolean; skipUndo?: boolean }
  ) => void;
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

const QUICK_TIME_RANGES: Array<{ label: string; start: string; end: string }> = [
  { label: '08:00–16:00', start: '08:00', end: '16:00' },
  { label: '16:00–00:00', start: '16:00', end: '00:00' },
  { label: '00:00–08:00', start: '00:00', end: '08:00' },
];

const DAILY_EXTRA_PRESETS: Array<{ label: string; amount: number }> = [
  { label: 'ขึ้นเวรแทน', amount: 500 },
  { label: 'รับจ๊อบนอก', amount: 800 },
  { label: 'ค่าเดินทาง', amount: 200 },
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
  const [dailyExtras, setDailyExtras] = useState<DailyExtraItem[]>([]);
  const [newExtraLabel, setNewExtraLabel] = useState('');
  const [newExtraAmt, setNewExtraAmt] = useState('');
  const [newTaskText, setNewTaskText] = useState('');
  const [hasEdited, setHasEdited] = useState(false);
  const loadedKeyRef = useRef<string>('');
  const undoPushedKeyRef = useRef<string>('');
  const dragControls = useDragControls();
  const [isMobileSheet, setIsMobileSheet] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobileSheet(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!isOpen || !dateStr) {
      loadedKeyRef.current = '';
      undoPushedKeyRef.current = '';
      setHasEdited(false);
      return;
    }
    if (loadedKeyRef.current === dateStr) return;
    loadedKeyRef.current = dateStr;
    undoPushedKeyRef.current = '';
    setHasEdited(false);
    setShifts(record.shifts.map((s) => ({ ...s })));
    setNote(record.note || '');
    setChecklist(record.checklist.map((c) => ({ ...c })));
    setReminder(record.reminder !== undefined ? record.reminder : 'default');
    setDailyExtras((record.dailyExtras || []).map((x) => ({ ...x })));
    setNewExtraLabel('');
    setNewExtraAmt('');
    setNewTaskText('');
  }, [isOpen, dateStr, record]);

  const commitLive = (patch: Partial<DayRecord>) => {
    if (!dateStr) return;
    const nextRecord: DayRecord = {
      shifts: patch.shifts ?? shifts,
      note: patch.note ?? note,
      checklist: patch.checklist ?? checklist,
      reminder: patch.reminder !== undefined ? patch.reminder : reminder,
      dailyExtras: patch.dailyExtras ?? dailyExtras,
    };
    const skipUndo = undoPushedKeyRef.current === dateStr;
    if (!skipUndo) {
      undoPushedKeyRef.current = dateStr;
    }
    setHasEdited(true);
    onSave(dateStr, nextRecord, { silent: true, skipUndo });
  };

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
  const dailyExtraSum = useMemo(
    () => dailyExtras.reduce((sum, x) => sum + (Number(x.amount) || 0), 0),
    [dailyExtras]
  );

  const shiftDateBy = (delta: number) => {
    if (!dateInfo) return;
    const next = new Date(dateInfo.dt);
    next.setDate(next.getDate() + delta);
    onNavigateDay(toDateStr(next.getFullYear(), next.getMonth(), next.getDate()));
  };

  const handleTogglePresetShift = (presetId: string) => {
    const nextShift = makeShiftFromPreset(presets, presetId, defaultWard);
    const existingIdx = shifts.findIndex((s) => s.type === presetId);
    let nextShifts: ShiftItem[];
    if (existingIdx >= 0) {
      nextShifts = shifts.filter((_, i) => i !== existingIdx);
    } else if (!nextShift.hasTime) {
      nextShifts = [nextShift];
    } else {
      const cleaned = shifts.filter(
        (s) => s.hasTime !== false && s.type !== 'off' && s.type !== 'leave'
      );
      nextShifts = [...cleaned, nextShift];
    }
    setShifts(nextShifts);
    commitLive({ shifts: nextShifts });
  };

  const handleUpdateShift = (idx: number, patch: Partial<ShiftItem>) => {
    const nextShifts = shifts.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    setShifts(nextShifts);
    commitLive({ shifts: nextShifts });
  };

  const handleRemoveShift = (idx: number) => {
    const nextShifts = shifts.filter((_, i) => i !== idx);
    setShifts(nextShifts);
    commitLive({ shifts: nextShifts });
  };

  const handleAddDailyExtra = (label: string, amount: number) => {
    const clean = label.trim();
    const num = Math.max(0, Math.round(amount));
    if (!clean || num <= 0) return;
    const nextExtras: DailyExtraItem[] = [
      ...dailyExtras,
      {
        id: `dex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: clean,
        amount: num,
      },
    ];
    setDailyExtras(nextExtras);
    commitLive({ dailyExtras: nextExtras });
  };

  const handleCustomDailyExtraSubmit = () => {
    const amt = Number(newExtraAmt) || 0;
    if (!newExtraLabel.trim() || amt <= 0) return;
    handleAddDailyExtra(newExtraLabel, amt);
    setNewExtraLabel('');
    setNewExtraAmt('');
  };

  const handleRemoveDailyExtra = (id: string) => {
    const nextExtras = dailyExtras.filter((x) => x.id !== id);
    setDailyExtras(nextExtras);
    commitLive({ dailyExtras: nextExtras });
  };

  const handleAddChecklist = () => {
    const text = newTaskText.trim();
    if (!text) return;
    const nextChecklist: ChecklistItem[] = [
      ...checklist,
      { id: `chk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, text, done: false },
    ];
    setChecklist(nextChecklist);
    setNewTaskText('');
    commitLive({ checklist: nextChecklist });
  };

  const handleToggleChecklist = (id: string) => {
    const nextChecklist = checklist.map((c) => (c.id === id ? { ...c, done: !c.done } : c));
    setChecklist(nextChecklist);
    commitLive({ checklist: nextChecklist });
  };

  const handleRemoveChecklist = (id: string) => {
    const nextChecklist = checklist.filter((c) => c.id !== id);
    setChecklist(nextChecklist);
    commitLive({ checklist: nextChecklist });
  };

  const handleDoneAndClose = () => {
    if (dateStr && hasEdited) {
      const skipUndo = undoPushedKeyRef.current === dateStr;
      onSave(
        dateStr,
        {
          shifts,
          note: note.trim(),
          checklist,
          reminder,
          dailyExtras,
        },
        { silent: false, skipUndo }
      );
    }
    onClose();
  };

  const handleClear = () => {
    if (!dateStr) return;
    onClearDay(dateStr);
    onClose();
  };

  const handleGoogleCal = () => {
    if (!dateStr) return;
    const res = openGoogleCalendarForDay(
      dateStr,
      { shifts, note },
      defaultWard
    );
    if (!res.ok) {
      onToast?.(res.error || 'กรุณาเพิ่มเวรในวันนี้ก่อนส่งไป Google Calendar');
    } else {
      onToast?.('เปิด Google Calendar สำหรับวันนี้แล้ว');
    }
  };

  const defaultAlarmLabel =
    defaultAlarmOffset > 0
      ? `ใช้ค่าเริ่มต้นของแอป (ล่วงหน้า ${defaultAlarmOffset} นาที)`
      : 'ใช้ค่าเริ่มต้นของแอป (ปิดแจ้งเตือน)';

  const selectedTypes = useMemo(() => new Set(shifts.map((s) => s.type)), [shifts]);

  return (
    <AnimatePresence>
      {isOpen && dateStr && dateInfo && (
        <motion.div
          key="day-detail-backdrop"
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`รายละเอียดวัน ${dateInfo.dowLabel} ที่ ${dateInfo.day} ${dateInfo.monthLabel} ${dateInfo.beYear}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.16, ease: 'easeOut' } }}
          exit={{ opacity: 0, transition: { duration: 0.16, ease: 'easeIn' } }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className="modal-sheet glass-modal day-detail-modal"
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

            <div className="modal-head day-modal-head">
              <span className="day-head-spacer" aria-hidden="true" />
              <div className="day-nav-stepper">
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => shiftDateBy(-1)}
                  aria-label="วันก่อนหน้า"
                  title="วันก่อนหน้า"
                >
                  <ChevronLeft size={18} />
                </button>
                <div
                  className="day-head-title"
                  onPointerDown={(e) => {
                    if (isMobileSheet) dragControls.start(e);
                  }}
                >
                  <h3>
                    วัน{dateInfo.dowLabel} ที่ {dateInfo.day} {dateInfo.monthLabel} {dateInfo.beYear}
                  </h3>
                  <div className="day-head-meta">
                    <span className="day-hrs-pill">
                      <Clock size={12} aria-hidden="true" />
                      <span>รวม {fmtH(totalHours)} ชม.</span>
                    </span>
                    {dailyExtraSum > 0 && (
                      <span className="day-hrs-pill is-extra">
                        +{fmtMoney(dailyExtraSum)}
                      </span>
                    )}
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
                className="btn-icon"
                onClick={onClose}
                aria-label="ปิดหน้าต่าง"
              >
                <X size={18} />
              </button>
            </div>

            <div key={dateStr} className="modal-body day-modal-body modal-day-swap">
              {/* 1. Shift Type Toggle Grid (Stitch 3-col symmetrical selector) */}
              <div className="v5-modal-card">
                <div className="v5-modal-card-head">
                  <span className="modal-label">ประเภทเวรวันนี้</span>
                  <span className="v5-modal-badge">
                    {shifts.length > 0 ? `เลือกแล้ว ${shifts.length} เวร` : 'ยังไม่ได้เลือก'}
                  </span>
                </div>
                <div className="v5-shift-toggle-grid">
                  {presets.map((p) => {
                    const isSelected = selectedTypes.has(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className={`v5-shift-toggle s-${p.colorKey || 'custom'}${isSelected ? ' is-selected' : ''}`}
                        onClick={() => handleTogglePresetShift(p.id)}
                        aria-pressed={isSelected}
                      >
                        <ShiftIcon name={p.icon} size={13} />
                        <span>
                          {p.label} ({p.short})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Per-Shift Time Editor Cards (supports multiple shifts!) */}
              {shifts.length > 0 && (
                <div className="v5-modal-card">
                  <div className="v5-modal-card-head">
                    <span className="modal-label">เวลาขึ้น–ลงเวร (แยกทีละเวร)</span>
                    <span className="v5-modal-badge">{fmtH(totalHours)} ชม.</span>
                  </div>
                  <div className="day-shifts-list">
                    {shifts.map((s, idx) => {
                      const sh = calcShiftHours(s);
                      const showTimes = s.hasTime !== false && s.type !== 'off' && s.type !== 'leave';
                      return (
                        <div key={`${s.type}-${idx}`} className="day-shift-row shift-row-enter">
                          <div className="day-shift-row-head">
                            <span className={`shift-pill s-${s.colorKey || 'custom'}`}>
                              <ShiftIcon name={s.icon} size={12} />
                              <span>{s.label}</span>
                            </span>
                            <div className="day-shift-row-right">
                              {showTimes && <span className="shift-row-hrs">{fmtH(sh)} ชม.</span>}
                              <button
                                type="button"
                                className="btn-icon btn-icon-xs btn-danger-ghost"
                                onClick={() => handleRemoveShift(idx)}
                                aria-label={`ลบเวร ${s.label}`}
                                title="ลบเวรนี้"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>

                          {showTimes && (
                            <div className="day-shift-controls">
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

                              <div className="v5-quick-time-row">
                                {QUICK_TIME_RANGES.map((qr) => (
                                  <button
                                    key={qr.label}
                                    type="button"
                                    className={`v5-quick-time-chip${
                                      s.start === qr.start && s.end === qr.end ? ' active' : ''
                                    }`}
                                    onClick={() =>
                                      handleUpdateShift(idx, { start: qr.start, end: qr.end })
                                    }
                                  >
                                    {qr.label}
                                  </button>
                                ))}
                              </div>

                              <div className="input-group shift-ward-group">
                                <span className="input-adorn" aria-hidden="true">
                                  <MapPin size={14} />
                                </span>
                                <input
                                  type="text"
                                  className="input-group-control"
                                  value={s.ward || ''}
                                  onChange={(e) => handleUpdateShift(idx, { ward: e.target.value })}
                                  placeholder="หอผู้ป่วย / แผนก (เช่น ICU 2, ER)"
                                  aria-label={`วอร์ดของเวร ${s.label}`}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. NEW: Daily Extra Income (Stitch ShiftDetailEdit) */}
              <div className="v5-modal-card">
                <div className="v5-modal-card-head">
                  <span className="modal-label label-with-ico">
                    <Coins size={14} aria-hidden="true" />
                    <span>รายได้อื่นๆ ในวันนี้</span>
                  </span>
                  {dailyExtraSum > 0 && (
                    <strong className="v5-daily-extra-sum">+{fmtMoney(dailyExtraSum)}</strong>
                  )}
                </div>
                <p className="v5-modal-sub">เช่น ขึ้นเวรแทน รับจ๊อบนอก หรือค่าเดินทาง</p>

                <div className="v5-daily-extra-chips">
                  {DAILY_EXTRA_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      className="v5-extra-quick-chip"
                      onClick={() => handleAddDailyExtra(p.label, p.amount)}
                    >
                      + {p.label} {fmtMoney(p.amount)}
                    </button>
                  ))}
                </div>

                {dailyExtras.length > 0 && (
                  <div className="v5-daily-extra-list">
                    {dailyExtras.map((item) => (
                      <div key={item.id} className="v5-daily-extra-row">
                        <span>{item.label}</span>
                        <div className="v5-daily-extra-right">
                          <strong>+{fmtMoney(item.amount)}</strong>
                          <button
                            type="button"
                            className="btn-icon btn-icon-xs"
                            onClick={() => handleRemoveDailyExtra(item.id)}
                            aria-label={`ลบ ${item.label}`}
                          >
                            <X size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="v5-daily-extra-form">
                  <input
                    type="text"
                    className="input-field"
                    value={newExtraLabel}
                    onChange={(e) => setNewExtraLabel(e.target.value)}
                    placeholder="ชื่อรายการ (เช่น ค่าวิทยากร)"
                  />
                  <input
                    type="number"
                    min={0}
                    step={50}
                    className="input-field input-num"
                    value={newExtraAmt}
                    onChange={(e) => setNewExtraAmt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCustomDailyExtraSubmit();
                      }
                    }}
                    placeholder="฿ จำนวน"
                  />
                  <button
                    type="button"
                    className="btn btn-primary v5-daily-extra-add"
                    onClick={handleCustomDailyExtraSubmit}
                    aria-label="เพิ่มรายได้วันนี้"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>

              {/* 4. Daily Note */}
              <div className="modal-section">
                <label htmlFor="day-note-input" className="modal-label label-with-ico">
                  <StickyNote size={14} aria-hidden="true" />
                  <span>หมายเหตุประจำวัน</span>
                </label>
                <textarea
                  id="day-note-input"
                  className="input-field note-textarea"
                  rows={2}
                  value={note}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNote(val);
                    commitLive({ note: val });
                  }}
                  placeholder="บันทึกการส่งเวร นัดประชุม แลกเวร หรือเรื่องสำคัญวันนี้..."
                />
              </div>

              {/* 5. Per-day Reminder Override */}
              <div className="modal-section">
                <label htmlFor="day-reminder-select" className="modal-label label-with-ico">
                  <Bell size={14} aria-hidden="true" />
                  <span>แจ้งเตือนเฉพาะวันนี้</span>
                </label>
                <GlassSelect
                  id="day-reminder-select"
                  value={String(reminder)}
                  onChange={(val) => {
                    const nextRem: DayReminderValue = val === 'default' ? 'default' : Number(val) || 0;
                    setReminder(nextRem);
                    commitLive({ reminder: nextRem });
                  }}
                  icon={<Bell size={14} />}
                  title="แจ้งเตือนเฉพาะวันนี้"
                  options={REMINDER_OPTIONS.map((opt) => ({
                    value: opt.value,
                    label: opt.value === 'default' ? defaultAlarmLabel : opt.label,
                  }))}
                />
              </div>

              {/* 6. Daily Checklist */}
              <div className="modal-section">
                <div className="modal-section-head">
                  <span className="modal-label label-with-ico">
                    <CheckSquare size={14} aria-hidden="true" />
                    <span>เช็กลิสต์ก่อนขึ้นเวร</span>
                  </span>
                  {checklist.length > 0 && (
                    <span className="checklist-counter">
                      {checkDone}/{checklist.length}
                    </span>
                  )}
                </div>

                <div className="checklist-add-row">
                  <input
                    type="text"
                    className="input-field"
                    value={newTaskText}
                    onChange={(e) => setNewTaskText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddChecklist();
                      }
                    }}
                    placeholder="เพิ่มรายการเช็กลิสต์ เช่น เตรียมชุดสครับ, ชาร์จมือถือ..."
                  />
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={handleAddChecklist}
                  >
                    <Plus size={14} aria-hidden="true" />
                    <span>เพิ่ม</span>
                  </button>
                </div>

                {checklist.length > 0 && (
                  <ul className="checklist-items">
                    <AnimatePresence initial={false}>
                      {checklist.map((item) => (
                        <motion.li
                          key={item.id}
                          layout
                          initial={{ opacity: 0, y: -6, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, x: -16, height: 0, marginBottom: 0 }}
                          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                          className={`checklist-item ${item.done ? 'is-done' : ''}`}
                        >
                          <button
                            type="button"
                            className="checklist-toggle"
                            onClick={() => handleToggleChecklist(item.id)}
                            aria-pressed={item.done}
                          >
                            <span className="checklist-box">
                              {item.done && <Check size={12} aria-hidden="true" />}
                            </span>
                            <span className="checklist-text">{item.text}</span>
                          </button>
                          <button
                            type="button"
                            className="btn-icon btn-icon-xs"
                            onClick={() => handleRemoveChecklist(item.id)}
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
                  title="เพิ่มเวรวันนี้ลง Google Calendar"
                >
                  <CalendarPlus size={14} aria-hidden="true" />
                  <span>Google Cal</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onOpenSettings}
                  title="ตั้งค่าเวลาเวรมาตรฐาน"
                >
                  <Settings size={14} aria-hidden="true" />
                  <span>ตั้งค่าเวร</span>
                </button>
              </div>

              <div className="modal-footer-right">
                <button type="button" className="btn btn-ghost" onClick={onClose}>
                  ปิด
                </button>
                <button type="button" className="btn btn-primary" onClick={handleDoneAndClose}>
                  {hasEdited ? 'บันทึกแล้ว · เสร็จสิ้น' : 'เสร็จสิ้น'}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
