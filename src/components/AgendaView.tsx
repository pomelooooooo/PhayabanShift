import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  StickyNote,
  Trash2,
} from 'lucide-react';
import type {
  BgConfig,
  MediaGalleryItem,
  MonthStats,
  ScheduleMap,
} from '../types';
import {
  calcDayHours,
  fmtH,
  getDayRecord,
  parseDate,
  THAI_DAYS,
  THAI_MONTHS,
  toDateStr,
} from '../utils/schedule';
import { BgLayer, hasActiveBg } from './BgLayer';
import { ShiftIcon } from './ShiftIcon';

export interface AgendaViewProps {
  year: number;
  month: number;
  monthDir?: 'next' | 'prev' | 'none';
  schedule: ScheduleMap;
  stats: MonthStats;
  bg: BgConfig;
  wallpaperGallery: MediaGalleryItem[];
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onGoToday: () => void;
  onClearMonth: () => void;
  onOpenDay: (dateStr: string) => void;
}

export const AgendaView: React.FC<AgendaViewProps> = ({
  year,
  month,
  monthDir = 'none',
  schedule,
  stats,
  bg,
  wallpaperGallery,
  onPrevMonth,
  onNextMonth,
  onGoToday,
  onClearMonth,
  onOpenDay,
}) => {
  const todayStr = useMemo(() => {
    const now = new Date();
    return toDateStr(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const hasBg = useMemo(
    () => hasActiveBg(bg, wallpaperGallery),
    [bg, wallpaperGallery]
  );

  const agendaDays = useMemo(() => {
    const dim = new Date(year, month + 1, 0).getDate();
    const list: Array<{
      day: number;
      dateStr: string;
      dow: number;
      isToday: boolean;
      dh: number;
      rec: ReturnType<typeof getDayRecord>;
    }> = [];

    for (let d = 1; d <= dim; d++) {
      const ds = toDateStr(year, month, d);
      const rec = getDayRecord(schedule, ds);
      const isToday = ds === todayStr;
      const hasContent =
        rec.shifts.length > 0 || Boolean(rec.note.trim()) || rec.checklist.length > 0;
      if (hasContent || isToday) {
        list.push({
          day: d,
          dateStr: ds,
          dow: parseDate(ds).getDay(),
          isToday,
          dh: calcDayHours(rec),
          rec,
        });
      }
    }
    return list;
  }, [year, month, schedule, todayStr]);

  return (
    <section className={`cal-card agenda-card glass-card ${hasBg ? 'has-bg' : ''}`} aria-label="รายการตารางเวรแบบเรียงวัน">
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
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>ล้างเดือนนี้</span>
            </button>
          </div>
        </div>

        {agendaDays.length === 0 ? (
          <div className="agenda-empty">
            <CalendarDays size={34} strokeWidth={1.6} aria-hidden="true" />
            <p className="agenda-empty-title">ยังไม่มีรายการเวรในเดือน{THAI_MONTHS[month]}</p>
            <p className="agenda-empty-sub">
              กดเลือกวันที่ 1 เพื่อเริ่มลงเวร หรือสลับไปหน้าปฏิทินเพื่อแต้มเวรอย่างรวดเร็ว
            </p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onOpenDay(toDateStr(year, month, 1))}
            >
              เริ่มลงเวรวันที่ 1
            </button>
          </div>
        ) : (
          <div
            key={`${year}-${month}`}
            className={`agenda-list ${monthDir === 'next' ? 'cal-slide-next' : monthDir === 'prev' ? 'cal-slide-prev' : ''}`}
            role="list"
          >
            {agendaDays.map((item, idx) => {
              const { day, dateStr, dow, isToday, dh, rec } = item;
              const isWeekend = dow === 0 || dow === 6;
              const hasWarn = stats.warnDates.has(dateStr);
              const checkTotal = rec.checklist.length;
              const checkDone = rec.checklist.filter((c) => c.done).length;

              return (
                <button
                  key={dateStr}
                  type="button"
                  role="listitem"
                  style={{ '--stagger-i': idx } as React.CSSProperties}
                  className={`agenda-item agenda-item-anim ${isToday ? 'is-today' : ''} ${hasWarn ? 'has-warn' : ''}`}
                  onClick={() => onOpenDay(dateStr)}
                >
                  <div className={`agenda-date-box ${isWeekend ? 'is-weekend' : ''} ${isToday ? 'today-badge' : ''}`}>
                    <span className="agenda-dow">{THAI_DAYS[dow]}</span>
                    <span className="agenda-day">{day}</span>
                  </div>

                  <div className="agenda-body">
                    <div className="agenda-shifts-row">
                      {rec.shifts.length === 0 ? (
                        <span className="agenda-empty-day">ยังไม่ได้ลงเวร (แตะเพื่อเพิ่ม)</span>
                      ) : (
                        rec.shifts.map((s, idx) => (
                          <span
                            key={`${s.type}-${idx}`}
                            className={`agenda-shift-pill s-${s.colorKey || 'custom'}`}
                          >
                            <ShiftIcon name={s.icon} size={13} />
                            <strong>{s.label}</strong>
                            {s.start && s.end && (
                              <span className="agenda-shift-time">
                                {s.start}–{s.end} น.
                              </span>
                            )}
                            {s.ward && (
                              <span className="agenda-shift-ward">
                                <MapPin size={11} aria-hidden="true" />
                                {s.ward}
                              </span>
                            )}
                          </span>
                        ))
                      )}
                    </div>

                    {(rec.note.trim() || checkTotal > 0 || hasWarn) && (
                      <div className="agenda-meta-row">
                        {hasWarn && (
                          <span className="agenda-badge agenda-badge-warn">
                            <AlertTriangle size={12} aria-hidden="true" />
                            พักน้อย / ชม.สูง
                          </span>
                        )}
                        {checkTotal > 0 && (
                          <span
                            className={`agenda-badge ${checkDone === checkTotal ? 'is-done' : ''}`}
                          >
                            <CheckSquare size={12} aria-hidden="true" />
                            เช็กลิสต์ {checkDone}/{checkTotal}
                          </span>
                        )}
                        {rec.note.trim() && (
                          <span className="agenda-note-preview">
                            <StickyNote size={12} aria-hidden="true" />
                            <span>{rec.note.trim()}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="agenda-right">
                    {dh > 0 && (
                      <span className="agenda-hrs-pill">
                        <Clock size={12} aria-hidden="true" />
                        {fmtH(dh)} ชม.
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
