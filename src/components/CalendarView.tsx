import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Eraser,
  MousePointerClick,
  StickyNote,
  Trash2,
} from 'lucide-react';
import type {
  BgConfig,
  MediaGalleryItem,
  MonthStats,
  ScheduleMap,
  ShiftPreset,
} from '../types';
import {
  calcDayDailyExtra,
  calcDayHours,
  fmtH,
  getDayRecord,
  THAI_DAYS,
  THAI_MONTHS,
  toDateStr,
} from '../utils/schedule';
import { ShiftIcon } from './ShiftIcon';
import { BgLayer, hasActiveBg } from './BgLayer';

export interface CalendarViewProps {
  year: number;
  month: number;
  monthDir?: 'next' | 'prev' | 'none';
  schedule: ScheduleMap;
  presets: ShiftPreset[];
  stats: MonthStats;
  bg: BgConfig;
  wallpaperGallery: MediaGalleryItem[];
  activeBrush: string;
  onBrushChange: (brush: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onGoToday: () => void;
  onClearMonth: () => void;
  onOpenDay: (dateStr: string) => void;
  onPaintDay: (dateStr: string, brush: string, mode?: 'toggle' | 'add' | 'remove') => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  year,
  month,
  monthDir = 'none',
  schedule,
  presets,
  stats,
  bg,
  wallpaperGallery,
  activeBrush,
  onBrushChange,
  onPrevMonth,
  onNextMonth,
  onGoToday,
  onClearMonth,
  onOpenDay,
  onPaintDay,
}) => {
  const isPaintingRef = useRef(false);
  const lastPaintedRef = useRef<string | null>(null);
  const dragModeRef = useRef<'add' | 'remove'>('add');
  const [recentPaintedDate, setRecentPaintedDate] = useState<string | null>(null);
  const paintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerPaintPop = (dateStr: string) => {
    setRecentPaintedDate(dateStr);
    if (paintTimerRef.current) clearTimeout(paintTimerRef.current);
    paintTimerRef.current = setTimeout(() => {
      setRecentPaintedDate(null);
      paintTimerRef.current = null;
    }, 360);
  };

  useEffect(() => {
    const stopPainting = () => {
      isPaintingRef.current = false;
      lastPaintedRef.current = null;
    };
    window.addEventListener('pointerup', stopPainting);
    window.addEventListener('pointercancel', stopPainting);
    return () => {
      window.removeEventListener('pointerup', stopPainting);
      window.removeEventListener('pointercancel', stopPainting);
      if (paintTimerRef.current) clearTimeout(paintTimerRef.current);
    };
  }, []);

  const todayStr = useMemo(() => {
    const now = new Date();
    return toDateStr(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const hasBg = useMemo(
    () => hasActiveBg(bg, wallpaperGallery),
    [bg, wallpaperGallery]
  );

  const calendarCells = useMemo(() => {
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; dateStr: string | null; dow: number }> = [];

    for (let i = 0; i < firstDow; i++) {
      cells.push({ day: null, dateStr: null, dow: i });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dow = (firstDow + d - 1) % 7;
      cells.push({ day: d, dateStr: toDateStr(year, month, d), dow });
    }
    const rem = cells.length % 7;
    if (rem !== 0) {
      for (let i = rem; i < 7; i++) {
        cells.push({ day: null, dateStr: null, dow: i });
      }
    }
    return cells;
  }, [year, month]);

  const handleCellPointerDown = (e: React.PointerEvent, dateStr: string) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (activeBrush === 'select') return;
    e.preventDefault();
    isPaintingRef.current = true;
    lastPaintedRef.current = dateStr;
    const rec = getDayRecord(schedule, dateStr);
    const alreadyHas = rec.shifts.some((s) => s.type === activeBrush);
    const action: 'add' | 'remove' =
      activeBrush === 'erase' || alreadyHas ? 'remove' : 'add';
    dragModeRef.current = action;
    triggerPaintPop(dateStr);
    onPaintDay(dateStr, activeBrush, action);
  };

  const handleCellPointerEnter = (dateStr: string) => {
    if (!isPaintingRef.current || activeBrush === 'select') return;
    if (lastPaintedRef.current === dateStr) return;
    lastPaintedRef.current = dateStr;
    triggerPaintPop(dateStr);
    onPaintDay(dateStr, activeBrush, dragModeRef.current);
  };

  const handleCellClick = (dateStr: string) => {
    if (activeBrush === 'select') {
      onOpenDay(dateStr);
    }
  };

  const handleCellKeyDown = (e: React.KeyboardEvent, dateStr: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (activeBrush === 'select') {
        onOpenDay(dateStr);
      } else {
        triggerPaintPop(dateStr);
        onPaintDay(dateStr, activeBrush, 'toggle');
      }
    }
  };

  return (
    <section className={`cal-card glass-card ${hasBg ? 'has-bg' : ''}`} aria-label="ปฏิทินตารางเวรรายเดือน">
      {hasBg && (
        <BgLayer bg={bg} wallpaperGallery={wallpaperGallery} className="cal-bg-layer" />
      )}

      <div className="cal-inner">
        <div className="cal-topbar">
          <div className="cal-nav-group">
            <button
              type="button"
              className="btn-icon cal-nav-btn"
              onClick={onPrevMonth}
              aria-label="เดือนก่อนหน้า"
              title="เดือนก่อนหน้า"
            >
              <ChevronLeft size={18} />
            </button>
            <h2 className="cal-month-title">
              {THAI_MONTHS[month]} {year + 543}
            </h2>
            <button
              type="button"
              className="btn-icon cal-nav-btn"
              onClick={onNextMonth}
              aria-label="เดือนถัดไป"
              title="เดือนถัดไป"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="cal-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onGoToday}>
              วันนี้
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-danger-soft"
              onClick={onClearMonth}
              title="ล้างตารางเวรเดือนนี้"
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>ล้างเดือนนี้</span>
            </button>
          </div>
        </div>

        {/* Fatigue Risk Top Alert Banner (Stitch v5 Upgrade) */}
        {stats.warnItems.length > 0 && (
          <div className="fatigue-top-banner" role="alert">
            <div className="fatigue-top-left">
              <AlertTriangle size={16} className="fatigue-top-ico" aria-hidden="true" />
              <div className="fatigue-top-text">
                <strong>พบความเสี่ยงล้า ({stats.warnItems.length} วัน)</strong>
                <span>
                  {stats.warnItems
                    .slice(0, 2)
                    .map((w) => w.text)
                    .join(' · ')}
                  {stats.warnItems.length > 2 ? ` และอีก ${stats.warnItems.length - 2} วัน` : ''}
                </span>
              </div>
            </div>
            <button
              type="button"
              className="fatigue-top-jump"
              onClick={() => onOpenDay(stats.warnItems[0].dateStr)}
            >
              ดูวันที่ {stats.warnItems[0].day}
            </button>
          </div>
        )}

        <div className="paint-toolbar-wrap">
          <div className="paint-toolbar" role="toolbar" aria-label="แถบเครื่องมือแต้มเวรด่วน">
            <button
              type="button"
              className={`paint-chip ${activeBrush === 'select' ? 'active' : ''}`}
              onClick={() => onBrushChange('select')}
            >
              {activeBrush === 'select' && (
                <motion.span
                  layoutId="brush-active-pill"
                  className="paint-active-pill"
                  transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                  aria-hidden="true"
                />
              )}
              <MousePointerClick size={14} aria-hidden="true" />
              <span>เลือก / แก้เวลา</span>
            </button>

            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`paint-chip s-${p.colorKey || 'custom'} ${activeBrush === p.id ? 'active' : ''}`}
                onClick={() => onBrushChange(p.id)}
              >
                {activeBrush === p.id && (
                  <motion.span
                    layoutId="brush-active-pill"
                    className="paint-active-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    aria-hidden="true"
                  />
                )}
                <ShiftIcon name={p.icon} size={14} />
                <span>{p.label}</span>
              </button>
            ))}

            <button
              type="button"
              className={`paint-chip paint-chip-erase ${activeBrush === 'erase' ? 'active' : ''}`}
              onClick={() => onBrushChange('erase')}
            >
              {activeBrush === 'erase' && (
                <motion.span
                  layoutId="brush-active-pill"
                  className="paint-active-pill"
                  transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                  aria-hidden="true"
                />
              )}
              <Eraser size={14} aria-hidden="true" />
              <span>ลบ</span>
            </button>
          </div>
          <p className="paint-inline-hint">
            {activeBrush === 'select'
              ? 'แตะวันที่เพื่อดูรายละเอียด แก้เวลา หรือเพิ่มรายได้รายวัน'
              : activeBrush === 'erase'
                ? 'โหมดลบเวร: แตะหรือลากผ่านวันที่ต้องการล้างเวร'
                : 'โหมดลงเวรเร็ว: แตะหรือลากเพื่อเพิ่มเวร (ลงซ้อนได้หลายเวร/วัน · แตะซ้ำเพื่อเอาออก)'}
          </p>
        </div>

        <div className="cal-weekdays" role="row">
          {THAI_DAYS.map((dayName, idx) => (
            <div
              key={dayName}
              role="columnheader"
              className={`cal-weekday ${idx === 0 || idx === 6 ? 'is-weekend' : ''}`}
            >
              {dayName}
            </div>
          ))}
        </div>

        <motion.div
          key={`${year}-${month}`}
          className={`cal-grid ${activeBrush !== 'select' ? 'is-brush-mode' : ''} ${monthDir === 'next' ? 'cal-slide-next' : monthDir === 'prev' ? 'cal-slide-prev' : ''}`}
          role="grid"
          aria-label={`ตารางเวรเดือน ${THAI_MONTHS[month]} ${year + 543}`}
          drag={activeBrush === 'select' ? 'x' : false}
          dragDirectionLock
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.18}
          onDragEnd={(_, info) => {
            if (activeBrush !== 'select') return;
            if (info.offset.x < -65 || info.velocity.x < -420) {
              onNextMonth();
            } else if (info.offset.x > 65 || info.velocity.x > 420) {
              onPrevMonth();
            }
          }}
        >
          {calendarCells.map((cell, idx) => {
            if (!cell.day || !cell.dateStr) {
              return <div key={`empty-${idx}`} className="cal-cell is-empty" aria-hidden="true" />;
            }

            const ds = cell.dateStr;
            const rec = getDayRecord(schedule, ds);
            const dh = calcDayHours(rec);
            const isToday = ds === todayStr;
            const isWeekend = cell.dow === 0 || cell.dow === 6;
            const hasWarn = stats.warnDates.has(ds);
            const checkTotal = rec.checklist.length;
            const checkDone = rec.checklist.filter((c) => c.done).length;
            const hasNote = Boolean(rec.note && rec.note.trim());
            const dayExtraTotal = calcDayDailyExtra(rec);

            return (
              <div
                key={ds}
                role="gridcell"
                tabIndex={0}
                className={[
                  'cal-cell',
                  isToday ? 'is-today' : '',
                  isWeekend ? 'is-weekend' : '',
                  hasWarn ? 'has-warn' : '',
                  rec.shifts.length > 0 ? 'has-shifts' : '',
                  recentPaintedDate === ds ? 'just-painted' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onPointerDown={(e) => handleCellPointerDown(e, ds)}
                onPointerEnter={() => handleCellPointerEnter(ds)}
                onClick={() => handleCellClick(ds)}
                onDoubleClick={() => onOpenDay(ds)}
                onKeyDown={(e) => handleCellKeyDown(e, ds)}
                aria-label={`วันที่ ${cell.day} ${THAI_MONTHS[month]} ${
                  rec.shifts.length ? rec.shifts.map((s) => s.label).join(', ') : 'ว่าง'
                }`}
              >
                <div className="cal-cell-head">
                  <span className={`cal-day-num ${isToday ? 'today-badge' : ''}`}>
                    {cell.day}
                  </span>
                  <div className="cal-cell-badges">
                    {hasWarn && (
                      <span className="cal-warn-dot" title="พักน้อยกว่า 8 ชม. หรือทำงานเกิน 16 ชม.">
                        <AlertTriangle size={12} aria-hidden="true" />
                      </span>
                    )}
                    {dh > 0 && <span className="cal-hrs-badge">{fmtH(dh)}ช.</span>}
                  </div>
                </div>

                <div className="cal-shifts">
                  {rec.shifts.map((s, sIdx) => (
                    <div
                      key={`${s.type}-${sIdx}`}
                      className={`shift-pill s-${s.colorKey || 'custom'}`}
                      title={`${s.label}${s.start && s.end ? ` (${s.start}–${s.end})` : ''}${s.ward ? ` · ${s.ward}` : ''}`}
                    >
                      <ShiftIcon name={s.icon} size={11} className="shift-pill-ico" />
                      <span className="shift-pill-label">{s.label}</span>
                      <span className="shift-pill-short">{s.short}</span>
                      {s.start && <span className="shift-pill-time">{s.start}</span>}
                    </div>
                  ))}
                </div>

                {(hasNote || checkTotal > 0 || dayExtraTotal > 0) && (
                  <div className="cal-cell-foot">
                    {dayExtraTotal > 0 && (
                      <span
                        className="cal-meta-pill is-extra"
                        title={`รายได้อื่นๆ ในวันนี้ +฿${dayExtraTotal.toLocaleString('th-TH')}`}
                      >
                        +฿
                      </span>
                    )}
                    {hasNote && (
                      <span className="cal-meta-pill" title={rec.note}>
                        <StickyNote size={10} aria-hidden="true" />
                      </span>
                    )}
                    {checkTotal > 0 && (
                      <span
                        className={`cal-meta-pill ${checkDone === checkTotal ? 'is-done' : ''}`}
                        title={`เช็กลิสต์เสร็จ ${checkDone}/${checkTotal}`}
                      >
                        <CheckSquare size={10} aria-hidden="true" />
                        <span>
                          {checkDone}/{checkTotal}
                        </span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
};
