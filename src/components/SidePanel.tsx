import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BellOff,
  BellRing,
  Clock,
  Eye,
  EyeOff,
  MapPin,
  Sparkles,
} from 'lucide-react';
import type {
  MediaGalleryItem,
  MonthStats,
  PayRates,
  ScheduleMap,
  UpcomingShiftInfo,
  UserProfile,
} from '../types';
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
  onOpenIncomeView?: () => void;
}

const ALARM_OPTIONS: Array<{ value: number; label: string; short: string }> = [
  { value: 0, label: 'ปิดการแจ้งเตือน', short: 'ปิดเตือน' },
  { value: 30, label: 'เตือนล่วงหน้า 30 นาที', short: 'เตือน 30 น.' },
  { value: 60, label: 'เตือนล่วงหน้า 1 ชั่วโมง', short: 'เตือน 1 ชม.' },
  { value: 90, label: 'เตือนล่วงหน้า 1 ชม. 30 นาที', short: 'เตือน 1.5 ชม.' },
  { value: 120, label: 'เตือนล่วงหน้า 2 ชั่วโมง', short: 'เตือน 2 ชม.' },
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

export const SidePanel: React.FC<SidePanelProps> = ({
  year,
  month,
  profile,
  schedule,
  stats,
  alarmOffset,
  hideIncome,
  notifPermission,
  notifStatusText,
  onAlarmOffsetChange,
  onToggleHideIncome,
  onRequestNotification,
  onTestNotification,
  onOpenDay,
  onOpenIncomeView,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [notifExpanded, setNotifExpanded] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const upcoming = useMemo(() => findUpcomingShift(schedule), [schedule, nowMs]);
  const workShifts = stats.m + stats.a + stats.n + stats.ot;
  const activeAlarm =
    ALARM_OPTIONS.find((o) => o.value === alarmOffset) || ALARM_OPTIONS[0];

  const upcomingDayText = useMemo(() => {
    if (!upcoming) return '';
    if (upcoming.offset === 0) return 'วันนี้';
    if (upcoming.offset === 1) return 'พรุ่งนี้';
    const d = upcoming.dt;
    return `${THAI_DAYS[d.getDay()]} ${d.getDate()} ${THAI_MONTHS_SHORT[d.getMonth()]}`;
  }, [upcoming]);

  return (
    <aside className="side-panel v5-side-panel" aria-label="สรุปเวรถัดไปและรายได้ประจำเดือน">
      {/* Card 1: Ultra-Clean Next Shift + 1-Tap Reminder Drawer */}
      <section className="side-card glass-card v5-next-card">
        {upcoming ? (
          <button
            type="button"
            className="v5-next-main-btn"
            onClick={() => onOpenDay?.(upcoming.dateStr)}
            title="แตะเพื่อดูรายละเอียดเวรถัดไป"
          >
            <div className="v5-next-head">
              <span className={`v5-next-pill s-${upcoming.shift.colorKey || 'custom'}`}>
                <ShiftIcon name={upcoming.shift.icon} size={13} />
                <span>เวรถัดไป · {upcoming.shift.label}</span>
              </span>
              {(upcoming.shift.ward || profile.ward) && (
                <span className="v5-next-ward">
                  <MapPin size={12} aria-hidden="true" />
                  <span>{upcoming.shift.ward || profile.ward}</span>
                </span>
              )}
            </div>

            <div className="v5-next-time">
              <span>{upcomingDayText}</span>
              <span className="v5-next-clock">
                <Clock size={14} aria-hidden="true" />
                {upcoming.shift.start} – {upcoming.shift.end} น.
              </span>
            </div>

            <div className="v5-next-countdown">{formatCountdown(upcoming, nowMs)}</div>
          </button>
        ) : (
          <div className="next-shift-empty">
            <Sparkles size={18} aria-hidden="true" />
            <span>ยังไม่มีเวรทำงานในช่วง 30 วันข้างหน้า พักผ่อนให้เต็มที่นะ</span>
          </div>
        )}

        <div className="v5-card-divider" />

        <div className="v5-notif-compact-row">
          <span className="v5-notif-compact-label">แจ้งเตือนก่อนขึ้นเวร</span>
          <button
            type="button"
            className={`v5-alarm-pill${alarmOffset > 0 ? ' is-on' : ''}`}
            onClick={() => setNotifExpanded((v) => !v)}
            aria-expanded={notifExpanded}
          >
            {alarmOffset > 0 ? <BellRing size={13} /> : <BellOff size={13} />}
            <span>{activeAlarm.short}</span>
          </button>
        </div>

        {notifExpanded && (
          <div className="v5-notif-drawer">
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
        )}
      </section>

      {/* Card 2: Compact Monthly Net Income Hero (Detailed breakdown lives in Tab 2 รายการ) */}
      <section className="side-card glass-card v5-income-card">
        <div className="v5-income-head">
          <span className="v5-income-label">
            รายได้สุทธิ · {THAI_MONTHS_SHORT[month]} {year + 543}
          </span>
          <button
            type="button"
            className="btn-icon v5-eye-btn"
            onClick={onToggleHideIncome}
            aria-pressed={hideIncome}
            aria-label={hideIncome ? 'แสดงตัวเลขรายได้' : 'ซ่อนตัวเลขรายได้'}
            title={hideIncome ? 'แสดงตัวเลขรายได้' : 'ซ่อนตัวเลขรายได้'}
          >
            {hideIncome ? <Eye size={16} /> : <EyeOff size={16} />}
          </button>
        </div>

        <div className="v5-income-hero">
          <AnimatedNumber
            value={stats.payTotal}
            format={(v) => fmtMoney(Math.round(v))}
            masked={hideIncome}
          />
        </div>

        <div className="v5-card-divider" />

        <div className="v5-income-foot">
          <span className="v5-income-meta">
            {workShifts} เวร · {fmtH(stats.hrs)} ชม.
            {stats.ot > 0 ? ` · OT ${stats.ot}` : ''}
          </span>
          {onOpenIncomeView && (
            <button
              type="button"
              className="v5-link-btn"
              onClick={onOpenIncomeView}
            >
              <span>ดูสลิปละเอียด</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
    </aside>
  );
};
