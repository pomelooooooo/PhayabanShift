import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  CalendarClock,
  Clock,
  Eye,
  EyeOff,
  MapPin,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type {
  MediaGalleryItem,
  MonthStats,
  PayRates,
  ScheduleMap,
  UpcomingShiftInfo,
  UserProfile,
} from '../types';
import { resolveAvatarSrc } from '../data/avatars';
import type { NotificationPermissionState } from '../utils/pwa';
import {
  findUpcomingShift,
  fmtH,
  fmtMoney,
  THAI_DAYS,
  THAI_MONTHS_SHORT,
} from '../utils/schedule';
import { ShiftIcon } from './ShiftIcon';
import { AnimatedNumber } from './AnimatedNumber';
import { GlassSelect } from './GlassSelect';

export interface SidePanelProps {
  year: number;
  month: number;
  profile: UserProfile;
  avatarGallery: MediaGalleryItem[];
  schedule: ScheduleMap;
  stats: MonthStats;
  rates: PayRates;
  alarmOffset: number;
  hideIncome: boolean;
  notifPermission: NotificationPermissionState;
  notifStatusText?: string;
  onAlarmOffsetChange: (offset: number) => void;
  onToggleHideIncome: () => void;
  onRequestNotification: () => void;
  onTestNotification: () => void;
  onOpenDay?: (dateStr: string) => void;
}

const ALARM_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 0, label: 'ปิดการแจ้งเตือน' },
  { value: 30, label: 'เตือนล่วงหน้า 30 นาที' },
  { value: 60, label: 'เตือนล่วงหน้า 1 ชั่วโมง' },
  { value: 90, label: 'เตือนล่วงหน้า 1 ชม. 30 นาที' },
  { value: 120, label: 'เตือนล่วงหน้า 2 ชั่วโมง' },
];

function formatCountdown(upcoming: UpcomingShiftInfo, nowMs: number): string {
  const [sh, sm] = String(upcoming.shift.start || '00:00')
    .split(':')
    .map(Number);
  const target = new Date(
    upcoming.dt.getFullYear(),
    upcoming.dt.getMonth(),
    upcoming.dt.getDate(),
    sh || 0,
    sm || 0,
    0
  );
  const diffMin = Math.max(0, Math.round((target.getTime() - nowMs) / 60000));
  if (diffMin <= 0) return 'กำลังจะเริ่มเวร';
  const days = Math.floor(diffMin / 1440);
  const hours = Math.floor((diffMin % 1440) / 60);
  const mins = diffMin % 60;
  if (days > 0) {
    return hours > 0 ? `อีก ${days} วัน ${hours} ชม.` : `อีก ${days} วัน`;
  }
  if (hours > 0) {
    return mins > 0 ? `อีก ${hours} ชม. ${mins} นาที` : `อีก ${hours} ชม.`;
  }
  return `อีก ${mins} นาที`;
}

function getPermissionMeta(perm: NotificationPermissionState): {
  label: string;
  tone: 'ok' | 'warn' | 'muted';
} {
  switch (perm) {
    case 'granted':
      return { label: 'อนุญาตแจ้งเตือนแล้ว', tone: 'ok' };
    case 'denied':
      return { label: 'ถูกบล็อกในเบราว์เซอร์', tone: 'warn' };
    case 'unsupported':
      return { label: 'เบราว์เซอร์ไม่รองรับ', tone: 'muted' };
    default:
      return { label: 'ยังไม่ได้เปิดสิทธิ์', tone: 'muted' };
  }
}

export const SidePanel: React.FC<SidePanelProps> = ({
  year,
  month,
  profile,
  avatarGallery,
  schedule,
  stats,
  rates,
  alarmOffset,
  hideIncome,
  notifPermission,
  notifStatusText,
  onAlarmOffsetChange,
  onToggleHideIncome,
  onRequestNotification,
  onTestNotification,
  onOpenDay,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const avatarSrc = useMemo(
    () => resolveAvatarSrc(profile.avatar, avatarGallery),
    [profile.avatar, avatarGallery]
  );

  const upcoming = useMemo(() => findUpcomingShift(schedule), [schedule, nowMs]);
  const permMeta = getPermissionMeta(notifPermission);

  const totalCountForBar = stats.m + stats.a + stats.n + stats.ot + stats.off;
  const barSegments = useMemo(() => {
    if (totalCountForBar <= 0) return [];
    const items = [
      { key: 'morning', label: 'เช้า', count: stats.m },
      { key: 'afternoon', label: 'บ่าย', count: stats.a },
      { key: 'night', label: 'ดึก', count: stats.n },
      { key: 'ot', label: 'OT', count: stats.ot },
      { key: 'off', label: 'หยุด/ลา', count: stats.off },
    ];
    return items
      .filter((i) => i.count > 0)
      .map((i) => ({
        ...i,
        pct: Math.round((i.count / totalCountForBar) * 1000) / 10,
      }));
  }, [stats, totalCountForBar]);

  const upcomingDayText = useMemo(() => {
    if (!upcoming) return '';
    if (upcoming.offset === 0) return 'วันนี้';
    if (upcoming.offset === 1) return 'พรุ่งนี้';
    const d = upcoming.dt;
    return `${THAI_DAYS[d.getDay()]} ${d.getDate()} ${THAI_MONTHS_SHORT[d.getMonth()]}`;
  }, [upcoming]);

  return (
    <aside className="side-panel" aria-label="สรุปเวรถัดไปและรายได้ประจำเดือน">
      {/* Card 1: Next Shift & Real Notifications */}
      <section className="side-card glass-card next-shift-card">
        <div className="side-profile-row">
          <div className="kawaii-avatar-ring">
            <img
              src={avatarSrc}
              alt={profile.name || 'พยาบาล'}
              className="kawaii-avatar-img"
            />
          </div>
          <div className="side-profile-info">
            <div className="side-profile-name">{profile.name || 'พยาบาลคนเก่ง'}</div>
            <div className="side-profile-ward">
              <MapPin size={12} aria-hidden="true" />
              <span>{profile.ward || 'ยังไม่ระบุหอผู้ป่วย'}</span>
            </div>
          </div>
        </div>

        <div className="side-section-head">
          <CalendarClock size={15} className="accent-icon" aria-hidden="true" />
          <h3>เวรถัดไปของคุณ</h3>
        </div>

        {upcoming ? (
          <button
            type="button"
            className={`next-shift-box s-${upcoming.shift.colorKey || 'custom'}`}
            onClick={() => onOpenDay?.(upcoming.dateStr)}
            title="แตะเพื่อดูรายละเอียดวันนี้"
          >
            <div className="next-shift-top">
              <span className="next-shift-badge">
                <ShiftIcon name={upcoming.shift.icon} size={14} />
                <strong>เวร{upcoming.shift.label}</strong>
              </span>
              <span className="next-shift-countdown">
                {formatCountdown(upcoming, nowMs)}
              </span>
            </div>

            <div className="next-shift-meta">
              <span>{upcomingDayText}</span>
              <span aria-hidden="true">·</span>
              <span>
                <Clock size={12} aria-hidden="true" /> {upcoming.shift.start}–{upcoming.shift.end} น.
              </span>
            </div>

            {upcoming.shift.ward && (
              <div className="next-shift-ward">
                <MapPin size={12} aria-hidden="true" />
                <span>{upcoming.shift.ward}</span>
              </div>
            )}
          </button>
        ) : (
          <div className="next-shift-empty">
            <Sparkles size={18} aria-hidden="true" />
            <span>ยังไม่มีเวรทำงานในช่วง 30 วันข้างหน้า พักผ่อนให้เต็มที่นะ</span>
          </div>
        )}

        <div className="notif-panel">
          <div className="notif-header-row">
            <label htmlFor="side-alarm-select" className="notif-label">
              {alarmOffset > 0 ? (
                <BellRing size={14} aria-hidden="true" />
              ) : (
                <BellOff size={14} aria-hidden="true" />
              )}
              <span>แจ้งเตือนก่อนขึ้นเวร</span>
            </label>
            <span className={`notif-perm-pill tone-${permMeta.tone}`}>{permMeta.label}</span>
          </div>

          <GlassSelect
            id="side-alarm-select"
            value={String(alarmOffset)}
            onChange={(val) => onAlarmOffsetChange(Number(val) || 0)}
            icon={<BellRing size={14} />}
            title="แจ้งเตือนก่อนขึ้นเวร"
            options={ALARM_OPTIONS.map((opt) => ({
              value: String(opt.value),
              label: opt.label,
            }))}
          />

          {notifStatusText && <p className="notif-status-text">{notifStatusText}</p>}

          <div className="notif-actions">
            {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
              <button
                type="button"
                className="btn btn-primary btn-xs"
                onClick={onRequestNotification}
              >
                <Bell size={13} aria-hidden="true" />
                <span>เปิดสิทธิ์แจ้งเตือน</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-soft btn-xs"
              onClick={onTestNotification}
              disabled={notifPermission === 'unsupported'}
            >
              <BellRing size={13} aria-hidden="true" />
              <span>ทดสอบแจ้งเตือน</span>
            </button>
          </div>
        </div>
      </section>

      {/* Card 2: Monthly Summary & Income */}
      <section className="side-card glass-card summary-card">
        <div className="summary-head-row">
          <div className="side-section-head">
            <Wallet size={15} className="accent-icon" aria-hidden="true" />
            <h3>
              สรุปเดือน {THAI_MONTHS_SHORT[month]} {year + 543}
            </h3>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-xs privacy-toggle-btn"
            onClick={onToggleHideIncome}
            aria-pressed={hideIncome}
            title={hideIncome ? 'แสดงตัวเลขรายได้' : 'ซ่อนตัวเลขรายได้'}
          >
            {hideIncome ? (
              <>
                <Eye size={14} aria-hidden="true" />
                <span>แสดงรายได้</span>
              </>
            ) : (
              <>
                <EyeOff size={14} aria-hidden="true" />
                <span>ซ่อนรายได้</span>
              </>
            )}
          </button>
        </div>

        {/* Shift breakdown bar */}
        <div className="shift-bar-wrap" aria-label="สัดส่วนเวรประจำเดือน">
          {barSegments.length > 0 ? (
            <div className="shift-bar">
              {barSegments.map((seg) => (
                <div
                  key={seg.key}
                  className={`shift-bar-seg s-${seg.key}`}
                  style={{ width: `${seg.pct}%` }}
                  title={`${seg.label}: ${seg.count} เวร (${seg.pct}%)`}
                />
              ))}
            </div>
          ) : (
            <div className="shift-bar shift-bar-empty" />
          )}
        </div>

        {/* 6 mini stat boxes */}
        <div className="mini-stats-grid">
          <div className="mini-stat s-morning">
            <span className="mini-stat-label">เช้า</span>
            <strong className="mini-stat-val">{stats.m}</strong>
          </div>
          <div className="mini-stat s-afternoon">
            <span className="mini-stat-label">บ่าย</span>
            <strong className="mini-stat-val">{stats.a}</strong>
          </div>
          <div className="mini-stat s-night">
            <span className="mini-stat-label">ดึก</span>
            <strong className="mini-stat-val">{stats.n}</strong>
          </div>
          <div className="mini-stat s-ot">
            <span className="mini-stat-label">OT</span>
            <strong className="mini-stat-val">{stats.ot}</strong>
          </div>
          <div className="mini-stat s-off">
            <span className="mini-stat-label">หยุด/ลา</span>
            <strong className="mini-stat-val">{stats.off}</strong>
          </div>
          <div className="mini-stat mini-stat-hrs">
            <span className="mini-stat-label">ชั่วโมงรวม</span>
            <strong className="mini-stat-val">
              <AnimatedNumber value={stats.hrs} format={(v) => fmtH(v)} />
            </strong>
          </div>
        </div>

        {/* Income breakdown */}
        <div className="income-box">
          <div className="income-row">
            <span>เงินเดือนฐาน</span>
            <span className="income-val">
              <AnimatedNumber value={rates.baseSalary} format={(v) => fmtMoney(Math.round(v))} masked={hideIncome} />
            </span>
          </div>
          <div className="income-row">
            <span>เงินประจำตำแหน่ง / พ.ต.ส.</span>
            <span className="income-val">
              <AnimatedNumber value={rates.fixedAllowance} format={(v) => fmtMoney(Math.round(v))} masked={hideIncome} />
            </span>
          </div>
          <div className="income-row">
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
            <span className="income-val">
              <AnimatedNumber value={stats.payShift} format={(v) => fmtMoney(Math.round(v))} masked={hideIncome} />
            </span>
          </div>
          <div className="income-row">
            <span>
              ค่า OT ({rates.otUnit === 'shift' ? `${stats.ot} เวร` : `${fmtH(stats.otHrs)} ชม.`})
            </span>
            <span className="income-val">
              <AnimatedNumber value={stats.payOT} format={(v) => fmtMoney(Math.round(v))} masked={hideIncome} />
            </span>
          </div>
          {stats.payExtraIncome > 0 && (
            <div className="income-row is-extra-income">
              <span>รายรับอื่นๆ</span>
              <span className="income-val">
                +<AnimatedNumber value={stats.payExtraIncome} format={(v) => fmtMoney(Math.round(v))} masked={hideIncome} />
              </span>
            </div>
          )}
          {stats.payDeduction > 0 && (
            <div className="income-row is-deduct">
              <span>รายการหัก</span>
              <span className="income-val">
                -<AnimatedNumber value={stats.payDeduction} format={(v) => fmtMoney(Math.round(v))} masked={hideIncome} />
              </span>
            </div>
          )}
          <div className="income-divider" />
          <div className="income-row income-total">
            <span>รวมรายได้สุทธิเดือนนี้</span>
            <strong className="income-total-val">
              <AnimatedNumber value={stats.payTotal} format={(v) => fmtMoney(Math.round(v))} masked={hideIncome} />
            </strong>
          </div>
        </div>

        {/* Rest warning banner */}
        {stats.warnMsgs.length > 0 && (
          <div className="rest-warn-banner" role="alert">
            <div className="rest-warn-head">
              <AlertTriangle size={15} aria-hidden="true" />
              <strong>แจ้งเตือนเวลาพักผ่อน ({stats.warnMsgs.length})</strong>
            </div>
            <ul className="rest-warn-list">
              {stats.warnMsgs.slice(0, 4).map((msg, idx) => (
                <li key={idx}>{msg}</li>
              ))}
              {stats.warnMsgs.length > 4 && (
                <li>และอีก {stats.warnMsgs.length - 4} รายการ</li>
              )}
            </ul>
          </div>
        )}
      </section>
    </aside>
  );
};
