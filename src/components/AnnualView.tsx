import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
} from 'lucide-react';
import type { PayRates, ScheduleMap } from '../types';
import { computeAnnualStats, fmtH, fmtMoney } from '../utils/schedule';
import { AnimatedNumber } from './AnimatedNumber';

export interface AnnualViewProps {
  year: number;
  onYearChange: (nextYear: number) => void;
  schedule: ScheduleMap;
  rates: PayRates;
  hideIncome: boolean;
  onToggleHideIncome: () => void;
  onJumpToMonth?: (year: number, monthIndex: number) => void;
}

const MASKED = '฿••,•••';

export const AnnualView: React.FC<AnnualViewProps> = ({
  year,
  onYearChange,
  schedule,
  rates,
  hideIncome,
  onToggleHideIncome,
  onJumpToMonth,
}) => {
  const stats = useMemo(
    () => computeAnnualStats(year, schedule, rates),
    [year, schedule, rates]
  );

  const [activeMonthIdx, setActiveMonthIdx] = useState<number>(
    () => new Date().getMonth()
  );
  const [formulaOpen, setFormulaOpen] = useState<boolean>(false);

  const money = (v: number) => (hideIncome ? MASKED : fmtMoney(v));

  const maxMetric = useMemo(
    () =>
      Math.max(
        1,
        ...stats.months.map((m) => (m.payGrand > 0 ? m.payGrand : m.hrs))
      ),
    [stats.months]
  );
  const useIncomeHeight = stats.months.some((m) => m.payGrand > 0);

  const selectedRow = stats.months[activeMonthIdx] || stats.months[0];
  const avgHrs =
    stats.activeMonths > 0
      ? Math.round((stats.totalHrs / stats.activeMonths) * 10) / 10
      : 0;

  return (
    <section className="v5-annual-page" aria-label="สถิติรายปี">
      {/* Compact Year Switcher Pill */}
      <div className="v5-annual-topbar glass-card">
        <div className="cal-nav-group">
          <button
            type="button"
            className="btn-icon cal-nav-btn"
            onClick={() => onYearChange(year - 1)}
            aria-label="ปีก่อนหน้า"
          >
            <ChevronLeft size={18} />
          </button>
          <h2 className="cal-month-title">พ.ศ. {stats.beYear}</h2>
          <button
            type="button"
            className="btn-icon cal-nav-btn"
            onClick={() => onYearChange(year + 1)}
            aria-label="ปีถัดไป"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onToggleHideIncome}
          aria-pressed={hideIncome}
        >
          {hideIncome ? <Eye size={14} /> : <EyeOff size={14} />}
          <span>{hideIncome ? 'แสดงรายได้' : 'ซ่อนรายได้'}</span>
        </button>
      </div>

      {/* Hero Annual Income & Hours Card */}
      <div className="v5-annual-hero glass-card">
        <div className="v5-slip-head">
          <div>
            <span className="v5-slip-sub">รายได้สุทธิรวมทั้งปี พ.ศ. {stats.beYear}</span>
            <div className="v5-slip-hero">
              <AnimatedNumber
                value={stats.totalGrandPay}
                format={(v) => fmtMoney(Math.round(v))}
                masked={hideIncome}
              />
            </div>
          </div>
          {stats.busiestMonth && (
            <span className="v5-busiest-pill">
              <Flame size={13} aria-hidden="true" />
              <span>สูงสุด {stats.busiestMonth.short}</span>
            </span>
          )}
        </div>

        <div className="v5-card-divider" />

        <div className="v5-annual-hero-meta">
          <span>
            รวม <strong>{fmtH(stats.totalHrs)} ชม.</strong> (เฉลี่ย {fmtH(avgHrs)} ชม./เดือน)
          </span>
          <span>
            {stats.totalWorkShifts} เวรทำงาน · {stats.activeMonths} เดือนที่มีเวร
          </span>
        </div>
      </div>

      {/* Interactive 12-Month Pastel Bar Chart Card */}
      <div className="v5-chart-card glass-card">
        <div className="v5-chart-head">
          <strong>รายเดือนทั้งปี (แตะแท่งเพื่อดู)</strong>
          <span className="v5-chart-readout">
            {selectedRow.short} · {money(selectedRow.payGrand)} ({fmtH(selectedRow.hrs)} ชม.)
          </span>
        </div>

        <div className="v5-bar-chart" role="list" aria-label="กราฟแท่ง 12 เดือน">
          {stats.months.map((m, idx) => {
            const val = useIncomeHeight ? m.payGrand : m.hrs;
            const pct = val > 0 ? Math.max(10, Math.round((val / maxMetric) * 100)) : 6;
            const isSelected = idx === activeMonthIdx;
            return (
              <button
                key={m.monthIndex}
                type="button"
                className={`v5-bar-col${isSelected ? ' active' : ''}${val === 0 ? ' is-zero' : ''}`}
                onClick={() => setActiveMonthIdx(idx)}
                title={`${m.name}: ${fmtH(m.hrs)} ชม. · ${money(m.payGrand)}`}
              >
                <span className="v5-bar-track">
                  <span
                    className="v5-bar-fill"
                    style={{ height: `${pct}%` }}
                  />
                </span>
                <span className="v5-bar-lbl">{idx + 1}</span>
              </button>
            );
          })}
        </div>

        <div className="v5-card-divider" />

        <div className="v5-chart-foot">
          <span className="v5-chart-foot-sub">
            {selectedRow.name} {stats.beYear} · {selectedRow.workShifts} เวร · {fmtH(selectedRow.hrs)} ชม.
          </span>
          {onJumpToMonth && (
            <button
              type="button"
              className="v5-link-btn"
              onClick={() => onJumpToMonth(year, selectedRow.monthIndex)}
            >
              <span>เปิดในปฏิทิน</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Net Income Formula Card */}
      <div className="v5-formula-card glass-card">
        <button
          type="button"
          className="v5-formula-toggle"
          onClick={() => setFormulaOpen((v) => !v)}
          aria-expanded={formulaOpen}
        >
          <strong>วิธีคำนวณรายได้สุทธิทั้งปี</strong>
          <ChevronDown
            size={16}
            className={`v5-formula-chev${formulaOpen ? ' open' : ''}`}
            aria-hidden="true"
          />
        </button>

        {formulaOpen && (
          <div className="v5-formula-body">
            <div className="v5-slip-row">
              <span>ฐานเงินเดือน + พ.ต.ส. ({stats.baseCountedMonths} เดือน)</span>
              <strong>{money(stats.totalPayBase)}</strong>
            </div>
            <div className="v5-slip-row">
              <span>ค่าเวรสะสม (เช้า + บ่าย + ดึก + เวรเพิ่ม)</span>
              <strong>{money(stats.totalPayShift)}</strong>
            </div>
            <div className="v5-slip-row">
              <span>ค่า OT สะสม ({fmtH(stats.totalOtHrs)} ชม.)</span>
              <strong>{money(stats.totalPayOT)}</strong>
            </div>
            {stats.totalPayDailyExtra > 0 && (
              <div className="v5-slip-row is-accent">
                <span>รายได้อื่นๆ รายวันสะสม</span>
                <strong>{hideIncome ? MASKED : `+${fmtMoney(stats.totalPayDailyExtra)}`}</strong>
              </div>
            )}
            {stats.totalPayExtraIncome > 0 && (
              <div className="v5-slip-row is-accent">
                <span>รายรับอื่นๆ รายเดือนสะสม</span>
                <strong>{hideIncome ? MASKED : `+${fmtMoney(stats.totalPayExtraIncome)}`}</strong>
              </div>
            )}
            {stats.totalPayDeduction > 0 && (
              <div className="v5-slip-row is-danger">
                <span>รายการหักรายเดือนสะสม</span>
                <strong>{hideIncome ? MASKED : `−${fmtMoney(stats.totalPayDeduction)}`}</strong>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Annual Shift Ratio Breakdown List */}
      <div className="v5-ratio-card glass-card">
        <strong className="v5-section-title">สัดส่วนเวรสะสมทั้งปี</strong>
        <div className="v5-hub-list">
          <div className="v5-hub-row">
            <div className="v5-hub-left">
              <span className="v5-shift-dot s-morning">ช</span>
              <strong>เวรเช้า</strong>
            </div>
            <span className="v5-ratio-val">
              {stats.totalMorning} เวร · {fmtH(stats.totalMorning * 8)} ชม.
            </span>
          </div>
          <div className="v5-hub-row">
            <div className="v5-hub-left">
              <span className="v5-shift-dot s-afternoon">บ</span>
              <strong>เวรบ่าย</strong>
            </div>
            <span className="v5-ratio-val">
              {stats.totalAfternoon} เวร · {fmtH(stats.totalAfternoon * 8)} ชม.
            </span>
          </div>
          <div className="v5-hub-row">
            <div className="v5-hub-left">
              <span className="v5-shift-dot s-night">ด</span>
              <strong>เวรดึก</strong>
            </div>
            <span className="v5-ratio-val">
              {stats.totalNight} เวร · {fmtH(stats.totalNight * 8)} ชม.
            </span>
          </div>
          <div className="v5-hub-row">
            <div className="v5-hub-left">
              <span className="v5-shift-dot s-ot">OT</span>
              <strong>ชั่วโมง OT สะสม</strong>
            </div>
            <span className="v5-ratio-val is-accent">
              {stats.totalOT} ครั้ง · {fmtH(stats.totalOtHrs)} ชม.
            </span>
          </div>
          <div className="v5-hub-row">
            <div className="v5-hub-left">
              <span className="v5-shift-dot s-off">X</span>
              <strong>วันหยุด / ลาสะสม</strong>
            </div>
            <span className="v5-ratio-val">{stats.totalOffLeave} วัน</span>
          </div>
        </div>
      </div>
    </section>
  );
};
