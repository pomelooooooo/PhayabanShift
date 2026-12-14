import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Flame,
  Wallet,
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

  const [activeMonthIdx, setActiveMonthIdx] = useState<number | null>(null);

  const money = (v: number) => (hideIncome ? MASKED : fmtMoney(v));

  const maxHrs = useMemo(
    () => Math.max(1, ...stats.months.map((m) => m.hrs)),
    [stats.months]
  );

  const selectedRow =
    activeMonthIdx !== null
      ? stats.months[activeMonthIdx]
      : stats.busiestMonth || stats.months[new Date().getMonth()];

  // SVG chart geometry (scales cleanly to 100% width via viewBox — zero overflow)
  const svgW = 600;
  const svgH = 216;
  const padL = 14;
  const padR = 14;
  const padT = 26;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const slotW = plotW / 12;
  const barW = Math.min(28, slotW * 0.58);

  const avgHrs = stats.activeMonths > 0 ? Math.round((stats.totalHrs / stats.activeMonths) * 10) / 10 : 0;

  return (
    <section className="annual-page" aria-label="สถิติรายปี">
      {/* Header */}
      <div className="annual-header">
        <div className="annual-header-title">
          <div className="annual-kpi-ico" aria-hidden="true">
            <BarChart3 size={16} />
          </div>
          <div>
            <h2 className="annual-title">สถิติการทำงานรายปี</h2>
            <div className="annual-subtitle">
              ภาพรวมชั่วโมงทำงาน จำนวนเวร และประมาณการรายได้ตลอดปี พ.ศ. {stats.beYear}
            </div>
          </div>
        </div>

        <div className="annual-header-controls">
          <button
            type="button"
            className="btn-ghost btn-compact"
            onClick={onToggleHideIncome}
            title={hideIncome ? 'แสดงตัวเลขรายได้' : 'ซ่อนตัวเลขรายได้'}
          >
            {hideIncome ? <Eye size={14} /> : <EyeOff size={14} />}
            <span>{hideIncome ? 'แสดงรายได้' : 'ซ่อนรายได้'}</span>
          </button>

          <div className="annual-year-nav">
            <button
              type="button"
              className="arrow-btn"
              onClick={() => onYearChange(year - 1)}
              aria-label="ปีก่อนหน้า"
              title="ปีก่อนหน้า"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="annual-year-label">พ.ศ. {stats.beYear}</span>
            <button
              type="button"
              className="arrow-btn"
              onClick={() => onYearChange(year + 1)}
              aria-label="ปีถัดไป"
              title="ปีถัดไป"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Responsive KPI Grid */}
      <div className="annual-kpi-grid">
        <article className="annual-kpi-card">
          <div className="annual-kpi-top">
            <span className="annual-kpi-label">ชั่วโมงทำงานรวมทั้งปี</span>
            <span className="annual-kpi-ico">
              <Clock size={15} />
            </span>
          </div>
          <div className="annual-kpi-val">
            <AnimatedNumber value={stats.totalHrs} format={(v) => `${fmtH(v)} ชม.`} />
          </div>
          <div className="annual-kpi-sub">
            {stats.activeMonths > 0
              ? `เฉลี่ย ${fmtH(avgHrs)} ชม./เดือน (${stats.activeMonths} เดือนที่มีเวร)`
              : 'ยังไม่มีข้อมูลเวรในปีนี้'}
          </div>
        </article>

        <article className="annual-kpi-card">
          <div className="annual-kpi-top">
            <span className="annual-kpi-label">จำนวนเวรรวมทั้งปี</span>
            <span className="annual-kpi-ico">
              <CalendarDays size={15} />
            </span>
          </div>
          <div className="annual-kpi-val">
            <AnimatedNumber value={stats.totalWorkShifts} format={(v) => `${Math.round(v)} เวร`} />
          </div>
          <div className="annual-shift-chips">
            <span className="badge b-morning">ช {stats.totalMorning}</span>
            <span className="badge b-afternoon">บ {stats.totalAfternoon}</span>
            <span className="badge b-night">ด {stats.totalNight}</span>
            <span className="badge b-ot">OT {stats.totalOT}</span>
            <span className="badge b-off">หยุด/ลา {stats.totalOffLeave}</span>
          </div>
        </article>

        <article className="annual-kpi-card">
          <div className="annual-kpi-top">
            <span className="annual-kpi-label">ประมาณการรายได้ทั้งปี</span>
            <span className="annual-kpi-ico">
              <Wallet size={15} />
            </span>
          </div>
          <div className="annual-kpi-val annual-kpi-money">
            <AnimatedNumber value={stats.totalGrandPay} format={(v) => fmtMoney(Math.round(v))} masked={hideIncome} />
          </div>
          <div className="annual-kpi-sub">
            <div>
              เงินเดือน+ค่าอื่นๆ สุทธิ ({stats.baseCountedMonths} เดือน):{' '}
              <strong>
                <AnimatedNumber
                  value={stats.totalPayBase + stats.totalPayExtraIncome - stats.totalPayDeduction}
                  format={(v) => fmtMoney(Math.round(v))}
                  masked={hideIncome}
                />
              </strong>
            </div>
            <div>
              ค่าเวร+OT:{' '}
              <strong>
                <AnimatedNumber value={stats.totalPay} format={(v) => fmtMoney(Math.round(v))} masked={hideIncome} />
              </strong>
            </div>
          </div>
        </article>

        <article className="annual-kpi-card">
          <div className="annual-kpi-top">
            <span className="annual-kpi-label">เดือนที่งานหนักที่สุด</span>
            <span className="annual-kpi-ico">
              <Flame size={15} />
            </span>
          </div>
          <div className="annual-kpi-val annual-kpi-peak">
            {stats.busiestMonth ? stats.busiestMonth.name : '—'}
          </div>
          <div className="annual-kpi-sub">
            {stats.busiestMonth
              ? `${fmtH(stats.busiestMonth.hrs)} ชม. · ${stats.busiestMonth.workShifts} เวร`
              : 'ยังไม่มีข้อมูล'}
          </div>
          <span
            className={`annual-warn-pill ${stats.totalWarns > 0 ? 'is-warn' : 'is-ok'}`}
          >
            {stats.totalWarns > 0 ? (
              <>
                <AlertTriangle size={12} />
                <span>พักน้อย {stats.totalWarns} ครั้ง</span>
              </>
            ) : (
              <>
                <CheckCircle2 size={12} />
                <span>เวลาพักสมดุลดี</span>
              </>
            )}
          </span>
        </article>
      </div>

      {/* Responsive 12-month SVG Bar Chart (zero horizontal overflow) */}
      <div className="annual-chart-card">
        <div className="card-head annual-chart-head">
          <div>
            <h3 className="card-title">ชั่วโมงทำงานรายเดือน (ม.ค. – ธ.ค.)</h3>
            <span className="card-sub">แตะหรือวางเมาส์บนแท่งกราฟเพื่อดูรายละเอียดแต่ละเดือน</span>
          </div>
          {selectedRow && (
            <div className="annual-chart-tooltip">
              {selectedRow.name}: {fmtH(selectedRow.hrs)} ชม. · {selectedRow.workShifts} เวร ·{' '}
              {money(selectedRow.payGrand)}
            </div>
          )}
        </div>

        <div className="annual-chart-wrap">
          <svg
            className="annual-bar-svg"
            viewBox={`0 0 ${svgW} ${svgH}`}
            role="img"
            aria-label={`กราฟชั่วโมงทำงานรายเดือน ปี พ.ศ. ${stats.beYear}`}
          >
            {/* Subtle horizontal guide lines */}
            {[0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padT + plotH * (1 - ratio);
              return (
                <line
                  key={ratio}
                  x1={padL}
                  y1={y}
                  x2={svgW - padR}
                  y2={y}
                  stroke="var(--border)"
                  strokeDasharray="3 4"
                  strokeWidth={1}
                  opacity={0.7}
                />
              );
            })}

            {stats.months.map((row, i) => {
              const cx = padL + slotW * i + slotW / 2;
              const x = cx - barW / 2;
              const barH = row.hrs > 0 ? Math.max(8, (row.hrs / maxHrs) * plotH) : 4;
              const y = padT + plotH - barH;
              const isPeak = stats.busiestMonth?.monthIndex === i;
              const isActive = activeMonthIdx === i;

              return (
                <g
                  key={row.monthIndex}
                  className={`annual-bar-group${isPeak ? ' is-peak' : ''}${isActive ? ' is-active' : ''}`}
                  onMouseEnter={() => setActiveMonthIdx(i)}
                  onMouseLeave={() => setActiveMonthIdx(null)}
                  onClick={() => setActiveMonthIdx((prev) => (prev === i ? null : i))}
                  tabIndex={0}
                  role="button"
                  aria-label={`${row.name} ${fmtH(row.hrs)} ชั่วโมง`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveMonthIdx((prev) => (prev === i ? null : i));
                    }
                  }}
                >
                  {/* Full height invisible hit target */}
                  <rect
                    x={padL + slotW * i}
                    y={padT}
                    width={slotW}
                    height={plotH + padB}
                    fill="transparent"
                  />
                  {/* Track */}
                  <rect
                    x={x}
                    y={padT}
                    width={barW}
                    height={plotH}
                    rx={8}
                    fill="var(--surface-2)"
                    opacity={0.55}
                  />
                  {/* Bar */}
                  <rect
                    className="annual-bar-fill"
                    style={{ '--bar-i': i } as React.CSSProperties}
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={8}
                    fill={
                      row.hrs === 0
                        ? 'var(--border)'
                        : isPeak || isActive
                          ? 'var(--accent)'
                          : 'color-mix(in srgb, var(--accent) 68%, var(--surface))'
                    }
                  />
                  {/* Value label */}
                  {row.hrs > 0 && (
                    <text
                      className="annual-bar-val"
                      x={cx}
                      y={y - 6}
                      textAnchor="middle"
                    >
                      {fmtH(row.hrs)}
                    </text>
                  )}
                  {/* Month short label */}
                  <text
                    className="annual-bar-lbl"
                    x={cx}
                    y={svgH - 9}
                    textAnchor="middle"
                  >
                    {row.short}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Responsive Monthly Breakdown: Desktop/iPad Table + Mobile Compact Cards */}
      <div className="annual-table-card">
        <div className="card-head">
          <div>
            <h3 className="card-title">สรุปรายละเอียดทั้ง 12 เดือน</h3>
            <span className="card-sub">
              แยกจำนวนเวร ชั่วโมงทำงาน เงินเดือน+ประจำ และค่าเวร+OT
            </span>
          </div>
        </div>

        {/* Desktop & iPad Table */}
        <div className="annual-table-wrap annual-desktop-table">
          <table className="annual-table">
            <thead>
              <tr>
                <th>เดือน</th>
                <th>เช้า</th>
                <th>บ่าย</th>
                <th>ดึก</th>
                <th>OT</th>
                <th>หยุด/ลา</th>
                <th>ชม.รวม</th>
                <th>เงินเดือน+ประจำ</th>
                <th>ค่าเวร+OT</th>
                <th>รวมสุทธิ</th>
              </tr>
            </thead>
            <tbody>
              {stats.months.map((row) => {
                const isPeak = stats.busiestMonth?.monthIndex === row.monthIndex;
                const isEmpty = row.workShifts === 0 && row.offLeave === 0 && row.payBase === 0;
                return (
                  <tr
                    key={row.monthIndex}
                    className={`annual-tr${isEmpty ? ' is-empty' : ''}${isPeak ? ' is-peak' : ''}${onJumpToMonth ? ' is-clickable' : ''}`}
                    onClick={() => onJumpToMonth?.(year, row.monthIndex)}
                    title={onJumpToMonth ? `เปิดปฏิทินเดือน${row.name}` : undefined}
                  >
                    <td>
                      <span className="annual-td-month">
                        <span>{row.name}</span>
                        {isPeak && <span className="annual-peak-tag">สูงสุด</span>}
                      </span>
                    </td>
                    <td className="annual-td-num">{row.morning || '–'}</td>
                    <td className="annual-td-num">{row.afternoon || '–'}</td>
                    <td className="annual-td-num">{row.night || '–'}</td>
                    <td className="annual-td-num">{row.ot || '–'}</td>
                    <td className="annual-td-num">{row.offLeave || '–'}</td>
                    <td className="annual-td-hrs">{row.hrs > 0 ? `${fmtH(row.hrs)} ชม.` : '–'}</td>
                    <td className="annual-td-num">
                      {row.payBase > 0 ? money(row.payBase) : '–'}
                    </td>
                    <td className="annual-td-num">
                      {row.payTotal > 0 ? money(row.payTotal) : '–'}
                    </td>
                    <td className="annual-td-pay">
                      {row.payGrand > 0 ? money(row.payGrand) : '–'}
                    </td>
                  </tr>
                );
              })}
              <tr className="annual-tr-total">
                <td>รวมทั้งปี พ.ศ. {stats.beYear}</td>
                <td>{stats.totalMorning}</td>
                <td>{stats.totalAfternoon}</td>
                <td>{stats.totalNight}</td>
                <td>{stats.totalOT}</td>
                <td>{stats.totalOffLeave}</td>
                <td>{fmtH(stats.totalHrs)} ชม.</td>
                <td>{money(stats.totalPayBase)}</td>
                <td>{money(stats.totalPay)}</td>
                <td>{money(stats.totalGrandPay)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Mobile Compact Breakdown List (<= 768px — ZERO cut-off columns!) */}
        <div className="annual-mobile-list">
          {stats.months.map((row) => {
            const isPeak = stats.busiestMonth?.monthIndex === row.monthIndex;
            const isEmpty = row.workShifts === 0 && row.offLeave === 0 && row.payBase === 0;
            return (
              <div
                key={row.monthIndex}
                className={`annual-m-card${isEmpty ? ' is-empty' : ''}${isPeak ? ' is-peak' : ''}`}
                onClick={() => onJumpToMonth?.(year, row.monthIndex)}
                role={onJumpToMonth ? 'button' : undefined}
                tabIndex={onJumpToMonth ? 0 : undefined}
                onKeyDown={(e) => {
                  if (onJumpToMonth && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onJumpToMonth(year, row.monthIndex);
                  }
                }}
              >
                <div className="annual-m-top">
                  <div className="annual-td-month">
                    <strong>{row.name}</strong>
                    {isPeak && <span className="annual-peak-tag">สูงสุด</span>}
                  </div>
                  <div className="annual-m-hrs">
                    {row.hrs > 0 ? `${fmtH(row.hrs)} ชม.` : 'ไม่มีเวร'}
                  </div>
                </div>

                <div className="annual-m-chips">
                  <span className="badge b-morning">ช {row.morning}</span>
                  <span className="badge b-afternoon">บ {row.afternoon}</span>
                  <span className="badge b-night">ด {row.night}</span>
                  <span className="badge b-ot">OT {row.ot}</span>
                  <span className="badge b-off">หยุด {row.offLeave}</span>
                </div>

                <div className="annual-m-pay">
                  <span>
                    ประจำ {row.payBase > 0 ? money(row.payBase) : '–'} · เวร/OT{' '}
                    {row.payTotal > 0 ? money(row.payTotal) : '–'}
                  </span>
                  <strong className="annual-td-pay">
                    {row.payGrand > 0 ? money(row.payGrand) : '–'}
                  </strong>
                </div>
              </div>
            );
          })}

          <div className="annual-m-card annual-m-total">
            <div className="annual-m-top">
              <strong>รวมทั้งปี พ.ศ. {stats.beYear}</strong>
              <strong>{fmtH(stats.totalHrs)} ชม.</strong>
            </div>
            <div className="annual-m-pay">
              <span>
                ประจำ {money(stats.totalPayBase)} · เวร/OT {money(stats.totalPay)}
              </span>
              <strong className="annual-td-pay">{money(stats.totalGrandPay)}</strong>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
