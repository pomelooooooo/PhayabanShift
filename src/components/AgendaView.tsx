import React, { useMemo } from 'react';
import {
  AlertTriangle,
  BellRing,
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  MapPin,
  StickyNote,
  Trash2,
} from 'lucide-react';
import type {
  BgConfig,
  MediaGalleryItem,
  MonthStats,
  PayRates,
  ScheduleMap,
} from '../types';
import {
  calcDayDailyExtra,
  calcDayEarnings,
  calcDayHours,
  computeAnnualStats,
  fmtH,
  fmtMoney,
  getDayRecord,
  parseDate,
  THAI_DAYS,
  THAI_MONTHS,
  THAI_MONTHS_SHORT,
  toDateStr,
} from '../utils/schedule';
import { BgLayer, hasActiveBg } from './BgLayer';
import { ShiftIcon } from './ShiftIcon';
import { AnimatedNumber } from './AnimatedNumber';

export interface AgendaViewProps {
  year: number;
  month: number;
  monthDir?: 'next' | 'prev' | 'none';
  schedule: ScheduleMap;
  stats: MonthStats;
  rates: PayRates;
  hideIncome: boolean;
  bg: BgConfig;
  wallpaperGallery: MediaGalleryItem[];
  onToggleHideIncome: () => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onGoToday: () => void;
  onClearMonth: () => void;
  onOpenDay: (dateStr: string) => void;
}

const MASKED = '฿••,•••';

export const AgendaView: React.FC<AgendaViewProps> = ({
  year,
  month,
  monthDir = 'none',
  schedule,
  stats,
  rates,
  hideIncome,
  bg,
  wallpaperGallery,
  onToggleHideIncome,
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

  const annualSummary = useMemo(
    () => computeAnnualStats(year, schedule, rates),
    [year, schedule, rates]
  );

  const workShifts = stats.m + stats.a + stats.n + stats.ot;

  const agendaDays = useMemo(() => {
    const dim = new Date(year, month + 1, 0).getDate();
    const list: Array<{
      day: number;
      dateStr: string;
      dow: number;
      isToday: boolean;
      dh: number;
      earn: number;
      dailyExtraAmt: number;
      rec: ReturnType<typeof getDayRecord>;
    }> = [];

    for (let d = 1; d <= dim; d++) {
      const ds = toDateStr(year, month, d);
      const rec = getDayRecord(schedule, ds);
      const isToday = ds === todayStr;
      const dailyExtraAmt = calcDayDailyExtra(rec);
      const hasContent =
        rec.shifts.length > 0 ||
        Boolean(rec.note.trim()) ||
        rec.checklist.length > 0 ||
        dailyExtraAmt > 0;
      if (hasContent || isToday) {
        list.push({
          day: d,
          dateStr: ds,
          dow: parseDate(ds).getDay(),
          isToday,
          dh: calcDayHours(rec),
          earn: calcDayEarnings(rec, rates),
          dailyExtraAmt,
          rec,
        });
      }
    }
    return list;
  }, [year, month, schedule, rates, todayStr]);

  return (
    <section
      className="v5-income-page"
      aria-label="รายการเวรและสรุปรายได้ประจำเดือน"
    >
      {/* Top Month Navigation Card */}
      <div className="v5-page-topbar glass-card">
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

      {/* Card 1: Monthly Income Slip + Annual Comparison (Stitch Shift & Income) */}
      <div className="v5-slip-card glass-card">
        <div className="v5-slip-head">
          <div>
            <span className="v5-slip-sub">
              รายได้สุทธิ · {THAI_MONTHS_SHORT[month]} {year + 543}
            </span>
            <div className="v5-slip-hero">
              <AnimatedNumber
                value={stats.payTotal}
                format={(v) => fmtMoney(Math.round(v))}
                masked={hideIncome}
              />
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onToggleHideIncome}
            aria-pressed={hideIncome}
          >
            {hideIncome ? <Eye size={14} /> : <EyeOff size={14} />}
            <span>{hideIncome ? 'แสดง' : 'ซ่อน'}</span>
          </button>
        </div>

        <div className="v5-compare-grid">
          <div className="v5-compare-box">
            <span className="v5-compare-lbl">รายได้เดือนนี้</span>
            <strong className="v5-compare-val">
              {hideIncome ? MASKED : fmtMoney(stats.payTotal)}
            </strong>
          </div>
          <div className="v5-compare-box is-accent">
            <span className="v5-compare-lbl">รวมทั้งปี พ.ศ. {year + 543}</span>
            <strong className="v5-compare-val">
              {hideIncome ? MASKED : fmtMoney(annualSummary.totalGrandPay)}
            </strong>
          </div>
        </div>

        <div className="v5-slip-rows">
          <div className="v5-slip-row">
            <span>เงินเดือนฐาน + พ.ต.ส.</span>
            <strong>{hideIncome ? MASKED : fmtMoney(stats.payBase)}</strong>
          </div>
          <div className="v5-slip-row">
            <span>
              ค่าเวร (
              {[
                (Number(rates.morning) || 0) > 0 ? `เช้า ${stats.m}` : null,
                `บ่าย ${stats.a}`,
                `ดึก ${stats.n}`,
                stats.payCustomShifts > 0 ? 'เวรเพิ่ม' : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              )
            </span>
            <strong>{hideIncome ? MASKED : fmtMoney(stats.payShift)}</strong>
          </div>
          <div className="v5-slip-row">
            <span>
              ค่า OT ({rates.otUnit === 'shift' ? `${stats.ot} เวร` : `${fmtH(stats.otHrs)} ชม.`})
            </span>
            <strong>{hideIncome ? MASKED : fmtMoney(stats.payOT)}</strong>
          </div>
          {stats.payDailyExtra > 0 && (
            <div className="v5-slip-row is-accent">
              <span>รายได้อื่นๆ (รายวัน)</span>
              <strong>{hideIncome ? MASKED : `+${fmtMoney(stats.payDailyExtra)}`}</strong>
            </div>
          )}
          {stats.payExtraIncome > 0 && (
            <div className="v5-slip-row is-accent">
              <span>รายรับอื่นๆ (รายเดือน)</span>
              <strong>{hideIncome ? MASKED : `+${fmtMoney(stats.payExtraIncome)}`}</strong>
            </div>
          )}
          {stats.payDeduction > 0 && (
            <div className="v5-slip-row is-danger">
              <span>รายการหัก (รายเดือน)</span>
              <strong>{hideIncome ? MASKED : `−${fmtMoney(stats.payDeduction)}`}</strong>
            </div>
          )}
        </div>
      </div>

      {/* Card 2: Shift Hours & 6-Type Pastel Count Grid */}
      <div className="v5-hours-card glass-card">
        <div className="v5-hours-head">
          <strong>สรุปชั่วโมงเวรเดือนนี้</strong>
          <span className="v5-hours-total">
            {workShifts} เวร · {fmtH(stats.hrs)} ชม.
          </span>
        </div>
        <div className="v5-shift-count-grid">
          <div className="v5-count-pill s-morning">
            <span>เช้า</span>
            <strong>{stats.m}</strong>
          </div>
          <div className="v5-count-pill s-afternoon">
            <span>บ่าย</span>
            <strong>{stats.a}</strong>
          </div>
          <div className="v5-count-pill s-night">
            <span>ดึก</span>
            <strong>{stats.n}</strong>
          </div>
          <div className="v5-count-pill s-ot">
            <span>OT</span>
            <strong>{stats.ot}</strong>
          </div>
          <div className="v5-count-pill s-off">
            <span>หยุด</span>
            <strong>{stats.offOnly}</strong>
          </div>
          <div className="v5-count-pill s-leave">
            <span>ลา</span>
            <strong>{stats.leave}</strong>
          </div>
        </div>
      </div>

      {/* Card 3: Daily Shift List (with BgLayer support + per-day +฿ earnings) */}
      <div className={`cal-card agenda-card glass-card ${hasBg ? 'has-bg' : ''}`}>
        {hasBg && (
          <BgLayer bg={bg} wallpaperGallery={wallpaperGallery} className="cal-bg-layer" />
        )}
        <div className="cal-inner">
          <div className="v5-agenda-list-head">
            <strong>รายการเวร (เฉพาะวันที่มีเวร/โน้ต)</strong>
            <span>แตะเพื่อแก้เวลา</span>
          </div>

          <div
            key={`agenda-${year}-${month}`}
            className={`agenda-list ${monthDir === 'next' ? 'cal-slide-next' : monthDir === 'prev' ? 'cal-slide-prev' : ''}`}
          >
            {agendaDays.length === 0 ? (
              <div className="agenda-empty">
                <CalendarDays size={28} aria-hidden="true" />
                <p>ยังไม่มีรายการเวรในเดือน{THAI_MONTHS[month]}</p>
                <span>สลับไปที่แท็บปฏิทินเพื่อแต้มเวร หรือกดปุ่มวนลูปเวรด้านบน</span>
              </div>
            ) : (
              agendaDays.map((item, idx) => {
                const hasWarn = stats.warnDates.has(item.dateStr);
                const checkTotal = item.rec.checklist.length;
                const checkDone = item.rec.checklist.filter((c) => c.done).length;
                const hasCustomReminder =
                  item.rec.reminder !== undefined && item.rec.reminder !== 'default';
                const primaryShift = item.rec.shifts.find((s) => s.start && s.end);
                const wardText = primaryShift?.ward;

                return (
                  <button
                    key={item.dateStr}
                    type="button"
                    style={{ '--stagger': Math.min(idx, 12) } as React.CSSProperties}
                    className={`v5-agenda-row agenda-item-anim ${item.isToday ? 'is-today' : ''} ${hasWarn ? 'has-warn' : ''}`}
                    onClick={() => onOpenDay(item.dateStr)}
                  >
                    <div className={`v5-agenda-date ${item.isToday ? 'is-today' : ''}`}>
                      <span className="v5-agenda-num">{item.day}</span>
                      <span className="v5-agenda-dow">{THAI_DAYS[item.dow]}</span>
                    </div>

                    <div className="v5-agenda-main">
                      <div className="v5-agenda-pills">
                        {item.rec.shifts.length > 0 ? (
                          item.rec.shifts.map((s, sIdx) => (
                            <span
                              key={`${s.type}-${sIdx}`}
                              className={`shift-pill s-${s.colorKey || 'custom'}`}
                            >
                              <ShiftIcon name={s.icon} size={11} />
                              <span>{s.label}</span>
                            </span>
                          ))
                        ) : (
                          <span className="agenda-no-shift">ยังไม่ได้ลงเวร</span>
                        )}
                        {item.isToday && <span className="v5-today-tag">วันนี้</span>}
                        {hasWarn && (
                          <span className="v5-warn-tag" title="เวลาพักน้อยกว่า 8 ชม. หรือเกิน 16 ชม.">
                            <AlertTriangle size={11} /> เสี่ยงล้า
                          </span>
                        )}
                      </div>

                      <div className="v5-agenda-sub">
                        {primaryShift && (
                          <span>
                            <Clock size={11} aria-hidden="true" /> {primaryShift.start}–{primaryShift.end}
                          </span>
                        )}
                        {item.dh > 0 && <span>{fmtH(item.dh)} ชม.</span>}
                        {wardText && (
                          <span>
                            <MapPin size={11} aria-hidden="true" /> {wardText}
                          </span>
                        )}
                        {checkTotal > 0 && (
                          <span className={checkDone === checkTotal ? 'is-done' : ''}>
                            <CheckSquare size={11} aria-hidden="true" /> {checkDone}/{checkTotal} เช็กลิสต์
                          </span>
                        )}
                        {item.rec.dailyExtras && item.rec.dailyExtras.length > 0 && (
                          <span className="v5-extra-inline">
                            {item.rec.dailyExtras.map((e) => e.label).join(', ')}
                          </span>
                        )}
                      </div>

                      {item.rec.note.trim() && (
                        <div className="v5-agenda-note">
                          <StickyNote size={11} aria-hidden="true" />
                          <span>{item.rec.note}</span>
                        </div>
                      )}
                    </div>

                    <div className="v5-agenda-trail">
                      {hasCustomReminder && (
                        <BellRing size={13} className="v5-agenda-bell" aria-hidden="true" />
                      )}
                      {item.earn > 0 && (
                        <strong className="v5-agenda-earn">
                          {hideIncome ? '฿•••' : `+${fmtMoney(item.earn)}`}
                        </strong>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
