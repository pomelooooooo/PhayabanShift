import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  BellRing,
  CalendarPlus,
  ChevronDown,
  ChevronRight,
  Clock,
  Cloud,
  CloudOff,
  Download,
  LogIn,
  LogOut,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import type {
  BgConfig,
  CustomShiftRate,
  ExtraPayItem,
  MediaGalleryItem,
  PayRates,
  RateUnit,
  ShiftIconName,
  ShiftPreset,
  ThemeConfig,
  UserProfile,
} from '../types';
import type { CloudSyncStatus } from '../utils/cloudSync';
import type { NotificationPermissionState } from '../utils/pwa';
import { THEME_PRESETS } from '../data/themes';
import { resolveAvatarSrc } from '../data/avatars';
import { calcShiftHours, fmtH, fmtMoney, THAI_MONTHS } from '../utils/schedule';
import {
  compressCustomShiftIconFile,
  extractCustomEmoji,
  SHIFT_ICON_OPTIONS,
  ShiftIcon,
} from './ShiftIcon';
import { TimePicker } from './TimePicker';
import { GlassSelect } from './GlassSelect';
import { ThemeCustomizeView } from './ThemeCustomizeView';

export interface SettingsViewProps {
  year: number;
  month: number;
  initialSubView?: 'hub' | 'customize';
  resetSubViewSignal?: number;
  theme: ThemeConfig;
  onThemeChange: (next: ThemeConfig) => void;

  presets: ShiftPreset[];
  onUpdatePresetTime: (presetId: string, field: 'start' | 'end', value: string) => void;
  onUpdatePreset: (
    presetId: string,
    patch: Partial<
      Pick<ShiftPreset, 'label' | 'short' | 'start' | 'end' | 'hasTime' | 'colorKey' | 'icon'>
    >
  ) => void;
  onAddPreset: (
    label: string,
    short: string,
    start: string,
    end: string,
    rate?: CustomShiftRate,
    options?: { hasTime?: boolean; colorKey?: string; icon?: ShiftIconName }
  ) => void;
  onDeletePreset: (presetId: string) => void;
  onSyncPresetsToMonth: () => void;
  onResetPresets: () => void;

  bg: BgConfig;
  wallpaperGallery: MediaGalleryItem[];
  onBgChange: (next: BgConfig) => void;
  onUploadWallpapers: (files: FileList | File[]) => void;
  onAdjustWallpaper: () => void;
  onDeleteWallpaper: (id: string) => void;

  profile: UserProfile;
  avatarGallery: MediaGalleryItem[];
  onProfileChange: (next: UserProfile) => void;
  onUploadAvatars: (files: FileList | File[]) => void;
  onAdjustAvatar: () => void;
  onDeleteAvatar: (id: string) => void;

  rates: PayRates;
  onRatesChange: (next: PayRates) => void;

  alarmOffset: number;
  notifPermission: NotificationPermissionState;
  notifStatusText?: string;
  onAlarmOffsetChange: (minutes: number) => void;
  onRequestNotification: () => void;
  onTestNotification: () => void;

  onExportCsv: () => void;
  onExportIcsMonth: () => void;
  onExportIcsYear: () => void;
  onImportIcs: (file: File) => void;

  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  backupStatus?: { text: string; tone: 'idle' | 'ok' | 'err' };

  cloudEnabled?: boolean;
  authEmail?: string | null;
  syncStatus?: CloudSyncStatus;
  lastSyncedAt?: number;
  onOpenAuth?: () => void;
  onManualSync?: () => void;
  onSignOut?: (clearLocalData: boolean) => void;
}

const EXTRA_QUICK_PRESETS: Array<{ label: string; amount: number; kind: 'income' | 'deduction' }> = [
  { label: 'ค่าใบประกอบวิชาชีพ', amount: 1500, kind: 'income' },
  { label: 'ค่าหอผู้ป่วยพิเศษ', amount: 2000, kind: 'income' },
  { label: 'ไม่ทำเวชปฏิบัติ', amount: 5000, kind: 'income' },
  { label: 'เบี้ยขยัน', amount: 1000, kind: 'income' },
  { label: 'ค่าอาหาร / เดินทาง', amount: 800, kind: 'income' },
  { label: 'ประกันสังคม', amount: 750, kind: 'deduction' },
  { label: 'กบข. / กองทุนฯ', amount: 1000, kind: 'deduction' },
];

const ALARM_OPTIONS = [
  { value: '0', label: 'ปิดการแจ้งเตือน' },
  { value: '30', label: 'เตือนล่วงหน้า 30 นาที' },
  { value: '60', label: 'เตือนล่วงหน้า 1 ชั่วโมง' },
  { value: '90', label: 'เตือนล่วงหน้า 1 ชม. 30 นาที' },
  { value: '120', label: 'เตือนล่วงหน้า 2 ชั่วโมง' },
];

const SHIFT_COLOR_OPTIONS: Array<{ key: string; label: string }> = [
  { key: 'morning', label: 'พีช' },
  { key: 'afternoon', label: 'มิ้นต์' },
  { key: 'night', label: 'ลาเวนเดอร์' },
  { key: 'ot', label: 'กุหลาบ' },
  { key: 'off', label: 'เทา' },
  { key: 'leave', label: 'ม่วง' },
  { key: 'custom', label: 'ฟ้า' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  year,
  month,
  initialSubView = 'hub',
  resetSubViewSignal = 0,
  theme,
  onThemeChange,
  presets,
  onUpdatePresetTime,
  onUpdatePreset,
  onAddPreset,
  onDeletePreset,
  onSyncPresetsToMonth,
  onResetPresets,
  bg,
  wallpaperGallery,
  onBgChange,
  onUploadWallpapers,
  onAdjustWallpaper,
  onDeleteWallpaper,
  profile,
  avatarGallery,
  onProfileChange,
  onUploadAvatars,
  onAdjustAvatar,
  onDeleteAvatar,
  rates,
  onRatesChange,
  alarmOffset,
  notifPermission,
  notifStatusText,
  onAlarmOffsetChange,
  onRequestNotification,
  onTestNotification,
  onExportCsv,
  onExportIcsMonth,
  onExportIcsYear,
  onImportIcs,
  onExportBackup,
  onImportBackup,
  backupStatus,
  cloudEnabled = false,
  authEmail = null,
  syncStatus = 'local',
  lastSyncedAt = 0,
  onOpenAuth,
  onManualSync,
  onSignOut,
}) => {
  const [subView, setSubView] = useState<'hub' | 'customize'>(initialSubView);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);

  const handleSetSubView = (next: 'hub' | 'customize') => {
    setSubView(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  useEffect(() => {
    if (resetSubViewSignal > 0) {
      setSubView('hub');
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [resetSubViewSignal]);

  // Accordion panels for bottom utility groups
  const [openDrawer, setOpenDrawer] = useState<'none' | 'notif' | 'ics' | 'backup'>('none');

  // Shift Edit / Add Sheet state
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [addShiftOpen, setAddShiftOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newShort, setNewShort] = useState('');
  const [newStart, setNewStart] = useState('08:00');
  const [newEnd, setNewEnd] = useState('12:00');
  const [newHasTime, setNewHasTime] = useState(true);
  const [newColorKey, setNewColorKey] = useState('custom');
  const [newIcon, setNewIcon] = useState<ShiftIconName>('star');
  const [newRate, setNewRate] = useState('');
  const [newRateUnit, setNewRateUnit] = useState<RateUnit>('shift');

  const [isMobileSheet, setIsMobileSheet] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );
  useEffect(() => {
    const onResize = () => setIsMobileSheet(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Salary & Extra Pay Sheet state
  const [salarySheetOpen, setSalarySheetOpen] = useState<'base' | 'fixed' | 'addExtra' | null>(null);
  const [salaryDraft, setSalaryDraft] = useState('');
  const [extraKind, setExtraKind] = useState<'income' | 'deduction'>('income');
  const [extraLabel, setExtraLabel] = useState('');
  const [extraAmount, setExtraAmount] = useState('');

  if (subView === 'customize') {
    return (
      <ThemeCustomizeView
        onBack={() => handleSetSubView('hub')}
        theme={theme}
        onThemeChange={onThemeChange}
        profile={profile}
        avatarGallery={avatarGallery}
        onProfileChange={onProfileChange}
        onUploadAvatars={onUploadAvatars}
        onAdjustAvatar={onAdjustAvatar}
        onDeleteAvatar={onDeleteAvatar}
        bg={bg}
        wallpaperGallery={wallpaperGallery}
        onBgChange={onBgChange}
        onUploadWallpapers={onUploadWallpapers}
        onAdjustWallpaper={onAdjustWallpaper}
        onDeleteWallpaper={onDeleteWallpaper}
      />
    );
  }

  const currentAvatarSrc = resolveAvatarSrc(profile.avatar, avatarGallery);
  const extraItems = rates.extraItems || [];
  const activeThemeName =
    theme.preset === 'custom'
      ? theme.custom.toUpperCase()
      : THEME_PRESETS.find((t) => t.id === theme.preset)?.name || 'Peach Milk';

  const getPresetRateLabel = (p: ShiftPreset): string => {
    if (!p.hasTime) return 'เต็มวัน';
    if (p.id === 'morning') return `฿${(Number(rates.morning) || 0).toLocaleString('th-TH')}/เวร`;
    if (p.id === 'afternoon') return `+฿${(Number(rates.afternoon) || 0).toLocaleString('th-TH')}/เวร`;
    if (p.id === 'night') return `+฿${(Number(rates.night) || 0).toLocaleString('th-TH')}/เวร`;
    if (p.id === 'ot') {
      return `+฿${(Number(rates.ot) || 0).toLocaleString('th-TH')}${rates.otUnit === 'shift' ? '/เวร' : '/ชม.'}`;
    }
    const cr = rates.customShifts?.[p.id];
    if (cr && cr.amount > 0) {
      return `+฿${cr.amount.toLocaleString('th-TH')}${cr.unit === 'hour' ? '/ชม.' : '/เวร'}`;
    }
    return '฿0';
  };

  const getPresetRateVal = (p: ShiftPreset): { amount: number; unit: RateUnit; canToggleUnit: boolean } => {
    if (p.id === 'morning') return { amount: Number(rates.morning) || 0, unit: 'shift', canToggleUnit: false };
    if (p.id === 'afternoon') return { amount: Number(rates.afternoon) || 0, unit: 'shift', canToggleUnit: false };
    if (p.id === 'night') return { amount: Number(rates.night) || 0, unit: 'shift', canToggleUnit: false };
    if (p.id === 'ot') return { amount: Number(rates.ot) || 0, unit: rates.otUnit || 'hour', canToggleUnit: true };
    const cr = rates.customShifts?.[p.id] || { amount: 0, unit: 'shift' as RateUnit };
    return { amount: cr.amount, unit: cr.unit, canToggleUnit: true };
  };

  const updatePresetRate = (p: ShiftPreset, amount: number, unit?: RateUnit) => {
    const clean = Math.max(0, amount);
    if (p.id === 'morning') onRatesChange({ ...rates, morning: clean });
    else if (p.id === 'afternoon') onRatesChange({ ...rates, afternoon: clean });
    else if (p.id === 'night') onRatesChange({ ...rates, night: clean });
    else if (p.id === 'ot') onRatesChange({ ...rates, ot: clean, otUnit: unit || rates.otUnit || 'hour' });
    else {
      onRatesChange({
        ...rates,
        customShifts: {
          ...(rates.customShifts || {}),
          [p.id]: { amount: clean, unit: unit || rates.customShifts?.[p.id]?.unit || 'shift' },
        },
      });
    }
  };

  const handleCustomIconUpload = async (
    file: File,
    onApplyIcon: (dataUrl: string) => void
  ) => {
    if (!file.type.startsWith('image/')) return;
    try {
      const dataUrl = await compressCustomShiftIconFile(file);
      onApplyIcon(dataUrl);
    } catch {
      // Ignore invalid image file
    }
  };

  const handleAddCustomPreset = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    if (!label) return;
    const short = newShort.trim() || label.slice(0, 2);
    const rateNum = Math.max(0, Number(newRate) || 0);
    onAddPreset(
      label,
      short,
      newStart,
      newEnd,
      newHasTime && rateNum > 0 ? { amount: rateNum, unit: newRateUnit } : undefined,
      { hasTime: newHasTime, colorKey: newColorKey, icon: newIcon }
    );
    setNewLabel('');
    setNewShort('');
    setNewRate('');
    setNewHasTime(true);
    setNewColorKey('custom');
    setNewIcon('star');
    setAddShiftOpen(false);
  };

  const handleAddExtraItem = (label: string, amount: number, kind: 'income' | 'deduction') => {
    const clean = label.trim();
    if (!clean) return;
    const nextItem: ExtraPayItem = {
      id: `ext_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: clean,
      amount: Math.max(0, amount),
      kind,
      enabled: true,
    };
    onRatesChange({ ...rates, extraItems: [...extraItems, nextItem] });
  };

  const handleSubmitExtraForm = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.max(0, Number(extraAmount) || 0);
    if (!extraLabel.trim() || amt <= 0) return;
    handleAddExtraItem(extraLabel, amt, extraKind);
    setExtraLabel('');
    setExtraAmount('');
    setSalarySheetOpen(null);
  };

  const handleUpdateExtraItem = (id: string, patch: Partial<ExtraPayItem>) => {
    onRatesChange({
      ...rates,
      extraItems: extraItems.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    });
  };

  const handleDeleteExtraItem = (id: string) => {
    onRatesChange({
      ...rates,
      extraItems: extraItems.filter((it) => it.id !== id),
    });
  };

  const monthlyFixedNet =
    (Number(rates.baseSalary) || 0) +
    (Number(rates.fixedAllowance) || 0) +
    extraItems.reduce((sum, it) => {
      if (!it.enabled) return sum;
      return sum + (it.kind === 'deduction' ? -it.amount : it.amount);
    }, 0);

  const fmtLastSynced = (ts: number) => {
    if (!ts) return 'ยังไม่เคยซิงค์';
    try {
      return new Date(ts).toLocaleString('th-TH', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const editingPreset = editingPresetId
    ? presets.find((p) => p.id === editingPresetId) || null
    : null;

  const alarmLabel =
    ALARM_OPTIONS.find((o) => Number(o.value) === alarmOffset)?.label || 'ปิดการแจ้งเตือน';

  return (
    <section className="v5-settings-hub" aria-label="ตั้งค่าระบบและโปรไฟล์">
      {/* 1. Profile Summary Hub Row -> opens ThemeCustomizeView */}
      <article className="side-card glass-card v5-profile-hub-card">
        <div className="v5-profile-hub-row">
          <div className="v5-hub-left">
            <span className="avatar-circle avatar-lg" style={{ width: 48, height: 48 }}>
              <img src={currentAvatarSrc} alt="รูปโปรไฟล์" className="avatar-img" />
            </span>
            <div style={{ minWidth: 0 }}>
              <strong className="v5-profile-hub-name">
                {profile.name || 'พยาบาลคนเก่ง'}
              </strong>
              <div className="card-sub">
                {[profile.ward || 'ICU', profile.position, 'แก้ไข Avatar & พื้นหลัง']
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => handleSetSubView('customize')}
          >
            <span>แก้ไข</span>
            <ChevronRight size={14} />
          </button>
        </div>
      </article>

      {/* 2. Cloud Account & Multi-Device Sync */}
      {cloudEnabled && (
        <article className="side-card glass-card cloud-sync-card">
          <div className="card-head">
            <div className="card-title-row">
              {syncStatus === 'offline' ? (
                <CloudOff size={16} className="accent-icon" />
              ) : (
                <Cloud size={16} className="accent-icon" />
              )}
              <h2 className="card-title">บัญชีผู้ใช้ &amp; ซิงค์คลาวด์ข้ามเครื่อง</h2>
            </div>
            <span className="card-sub">
              {authEmail
                ? `ซิงค์ล่าสุด: ${fmtLastSynced(lastSyncedAt)}`
                : 'ข้อมูลไม่หายแม้เปลี่ยนมือถือ'}
            </span>
          </div>

          {!authEmail ? (
            <div className="cloud-sync-guest">
              <p className="cloud-sync-desc">
                ตอนนี้ข้อมูลเก็บเฉพาะในเครื่องนี้ — เข้าสู่ระบบด้วย Google หรืออีเมลเพื่อซิงค์ขึ้นคลาวด์ (<strong>ข้อมูลเดิมในเครื่องไม่หาย</strong>)
              </p>
              <button
                type="button"
                className="btn-primary cloud-login-btn"
                onClick={onOpenAuth}
              >
                <LogIn size={15} />
                <span>เข้าสู่ระบบ / สมัครสมาชิก</span>
              </button>
            </div>
          ) : (
            <div className="cloud-sync-signed">
              <div className="cloud-account-meta">
                <div className="cloud-email-row">
                  <span className={`cloud-dot dot-${syncStatus}`} />
                  <strong>{authEmail}</strong>
                  <span className={`cloud-status-badge status-${syncStatus}`}>
                    {syncStatus === 'syncing'
                      ? 'กำลังซิงค์...'
                      : syncStatus === 'synced'
                        ? 'ซิงค์แล้ว'
                        : syncStatus === 'offline'
                          ? 'ออฟไลน์'
                          : 'พร้อมซิงค์'}
                  </span>
                </div>
                <span className="card-sub">ซิงค์อัตโนมัติทั้งตารางเวร เรทค่าเวร ธีม และรูปภาพ</span>
              </div>

              <div className="cloud-account-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={syncStatus === 'syncing'}
                  onClick={onManualSync}
                >
                  <RefreshCw size={14} className={syncStatus === 'syncing' ? 'spin-icon' : ''} />
                  <span>ซิงค์ตอนนี้</span>
                </button>
                <button
                  type="button"
                  className="btn-ghost danger"
                  onClick={() => setConfirmLogoutOpen((v) => !v)}
                >
                  <LogOut size={14} />
                  <span>ออกจากระบบ</span>
                </button>
              </div>

              {confirmLogoutOpen && (
                <div className="cloud-logout-panel">
                  <span className="cloud-logout-title">
                    ต้องการเก็บข้อมูลตารางเวรไว้ในเครื่องนี้ด้วยหรือไม่?
                  </span>
                  <div className="cloud-logout-btns">
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      onClick={() => {
                        setConfirmLogoutOpen(false);
                        onSignOut?.(false);
                      }}
                    >
                      ออกจากระบบ (เก็บข้อมูลในเครื่องนี้ไว้)
                    </button>
                    <button
                      type="button"
                      className="btn-ghost danger btn-sm"
                      onClick={() => {
                        setConfirmLogoutOpen(false);
                        onSignOut?.(true);
                      }}
                    >
                      ออกจากระบบและล้างข้อมูลในเครื่องนี้
                    </button>
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => setConfirmLogoutOpen(false)}
                    >
                      ยกเลิก
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </article>
      )}

      {/* 3. Main 2-Column Grid on Desktop / Stacked Hub on Mobile */}
      <div className="v5-hub-2col">
        {/* Section A: Compact Shift Presets, Times & Rates */}
        <article className="side-card glass-card">
          <div className="v5-hub-section-head">
            <div>
              <div className="card-title-row">
                <Clock size={16} className="accent-icon" />
                <h2 className="card-title">ตั้งค่าเวร เวลา และค่าเวร</h2>
              </div>
              <span className="card-sub">แตะปุ่มดินสอเพื่อแก้เวลาและค่าตอบแทนแต่ละกะ</span>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setAddShiftOpen(true)}
            >
              <Plus size={14} />
              <span>เพิ่มเวร</span>
            </button>
          </div>

          <div className="v5-hub-list">
            {presets.map((p) => {
              const hrs = p.hasTime ? calcShiftHours(p) : 0;
              return (
                <div key={p.id} className="v5-hub-row">
                  <div className="v5-hub-left">
                    <span className={`v5-shift-dot s-${p.colorKey || 'custom'}`}>
                      <ShiftIcon name={p.icon} size={16} />
                    </span>
                    <div className="v5-hub-text">
                      <strong>
                        {p.label} ({p.short})
                      </strong>
                      <span>
                        {p.hasTime
                          ? `${p.start} – ${p.end} (${fmtH(hrs)} ชม.) · ${getPresetRateLabel(p)}`
                          : 'เต็มวัน (ไม่นับชั่วโมง)'}
                      </span>
                    </div>
                  </div>
                  <div className="v5-hub-actions">
                    <button
                      type="button"
                      className="btn-icon btn-icon-xs v5-edit-btn"
                      onClick={() => setEditingPresetId(p.id)}
                      aria-label={`แก้ไขเวร ${p.label}`}
                      title="แก้ไขชื่อ ไอคอน สี เวลา และค่าเวร"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon btn-icon-xs btn-danger-ghost"
                      disabled={presets.length <= 1}
                      onClick={() => onDeletePreset(p.id)}
                      aria-label={`ลบเวร ${p.label}`}
                      title={presets.length <= 1 ? 'ต้องมีประเภทเวรอย่างน้อย 1 รายการ' : 'ลบเวรนี้'}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="settings-foot-row" style={{ marginTop: 4 }}>
            <button type="button" className="btn-ghost" onClick={onSyncPresetsToMonth}>
              <RefreshCw size={14} />
              <span>อัปเดตเวลาให้เวรเดิมในเดือนนี้</span>
            </button>
            <button type="button" className="btn-ghost danger" onClick={onResetPresets}>
              <RotateCcw size={14} />
              <span>รีเซ็ตค่าเริ่มต้น</span>
            </button>
          </div>
        </article>

        {/* Section B: Salary, Fixed Allowances & Monthly Deductions */}
        <article className="side-card glass-card">
          <div className="v5-hub-section-head">
            <div>
              <div className="card-title-row">
                <Wallet size={16} className="accent-icon" />
                <h2 className="card-title">เงินเดือน รายรับ และรายการหักประจำ</h2>
              </div>
              <span className="card-sub">คำนวณรวมในสลิปรายเดือนและสถิติปีอัตโนมัติ</span>
            </div>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => {
                setExtraKind('income');
                setExtraLabel('');
                setExtraAmount('');
                setSalarySheetOpen('addExtra');
              }}
            >
              <Plus size={14} />
              <span>เพิ่มรายการ</span>
            </button>
          </div>

          <div className="v5-hub-list">
            <div className="v5-hub-row">
              <div className="v5-hub-text">
                <strong>เงินเดือนฐาน</strong>
                <span>คำนวณรวมในสรุปรายเดือน</span>
              </div>
              <div className="v5-hub-actions">
                <strong className="v5-money-inline">{fmtMoney(rates.baseSalary)}</strong>
                <button
                  type="button"
                  className="btn-icon btn-icon-xs v5-edit-btn"
                  onClick={() => {
                    setSalaryDraft(String(rates.baseSalary || ''));
                    setSalarySheetOpen('base');
                  }}
                  aria-label="แก้ไขเงินเดือนฐาน"
                >
                  <Pencil size={14} />
                </button>
              </div>
            </div>

            <div className="v5-hub-row">
              <div className="v5-hub-text">
                <strong>เงินประจำตำแหน่ง / พ.ต.ส.</strong>
                <span>ค่าตอบแทนวิชาชีพประจำเดือน</span>
              </div>
              <div className="v5-hub-actions">
                <strong className="v5-money-inline">{fmtMoney(rates.fixedAllowance)}</strong>
                <button
                  type="button"
                  className="btn-icon btn-icon-xs v5-edit-btn"
                  onClick={() => {
                    setSalaryDraft(String(rates.fixedAllowance || ''));
                    setSalarySheetOpen('fixed');
                  }}
                  aria-label="แก้ไขค่าประจำตำแหน่ง"
                >
                  <Pencil size={14} />
                </button>
              </div>
            </div>

            {extraItems.map((item) => (
              <div
                key={item.id}
                className={`v5-hub-row${!item.enabled ? ' is-muted' : ''}`}
              >
                <div className="v5-hub-text">
                  <strong>{item.label}</strong>
                  <span className={item.kind === 'deduction' ? 'is-danger-text' : ''}>
                    {item.kind === 'deduction' ? 'รายการหักประจำเดือน' : 'รายรับเพิ่มประจำเดือน'}
                  </span>
                </div>
                <div className="v5-hub-actions">
                  <strong
                    className={`v5-money-inline${item.kind === 'deduction' ? ' is-danger-text' : ''}`}
                  >
                    {item.kind === 'deduction' ? '−' : '+'}
                    {fmtMoney(item.amount)}
                  </strong>
                  <label
                    className="ios-switch"
                    title={item.enabled ? 'ปิดการนำมาคำนวณชั่วคราว' : 'เปิดการนำมาคำนวณ'}
                  >
                    <input
                      type="checkbox"
                      checked={item.enabled}
                      onChange={(e) =>
                        handleUpdateExtraItem(item.id, { enabled: e.target.checked })
                      }
                    />
                    <span className="ios-switch-track" />
                  </label>
                  <button
                    type="button"
                    className="btn-icon btn-icon-xs btn-danger-ghost"
                    onClick={() => handleDeleteExtraItem(item.id)}
                    aria-label={`ลบรายการ ${item.label}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="v5-hub-total-row">
            <span>รวมรายรับประจำสุทธิต่อเดือน</span>
            <strong>{fmtMoney(monthlyFixedNet)}</strong>
          </div>
        </article>
      </div>

      {/* 4. Theme, Notifications, External Calendar & Backup Hub Rows */}
      <article className="side-card glass-card">
        <div className="card-head">
          <h2 className="card-title">ธีม พื้นหลัง แจ้งเตือน และการสำรองข้อมูล</h2>
        </div>

        <div className="v5-hub-list">
          {/* Open ThemeCustomizeView */}
          <button
            type="button"
            className="v5-hub-row v5-hub-clickable"
            onClick={() => handleSetSubView('customize')}
          >
            <div className="v5-hub-left">
              <Palette size={17} className="accent-icon" />
              <div className="v5-hub-text">
                <strong>ธีมพาสเทล Avatar &amp; พื้นหลัง</strong>
                <span>6 ธีมพาสเทล, โหมดมืด, รูปโปรไฟล์ และพื้นหลังปฏิทิน</span>
              </div>
            </div>
            <div className="v5-hub-actions">
              <span className="v5-modal-badge">{activeThemeName}</span>
              <ChevronRight size={16} />
            </div>
          </button>

          {/* Notifications Accordion */}
          <div className="v5-hub-accordion">
            <button
              type="button"
              className="v5-hub-row v5-hub-clickable"
              onClick={() => setOpenDrawer((d) => (d === 'notif' ? 'none' : 'notif'))}
              aria-expanded={openDrawer === 'notif'}
            >
              <div className="v5-hub-left">
                <BellRing size={17} className="accent-icon" />
                <div className="v5-hub-text">
                  <strong>การแจ้งเตือนก่อนขึ้นเวร</strong>
                  <span>{alarmLabel}</span>
                </div>
              </div>
              <ChevronDown
                size={16}
                className={`v5-formula-chev${openDrawer === 'notif' ? ' open' : ''}`}
              />
            </button>
            {openDrawer === 'notif' && (
              <div className="v5-hub-drawer">
                <GlassSelect
                  value={String(alarmOffset)}
                  onChange={(val) => onAlarmOffsetChange(Number(val) || 0)}
                  icon={<BellRing size={14} />}
                  title="ตั้งเวลาแจ้งเตือนก่อนขึ้นเวร"
                  options={ALARM_OPTIONS}
                />
                {notifStatusText && <p className="notif-status-text">{notifStatusText}</p>}
                <div className="notif-actions">
                  {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={onRequestNotification}
                    >
                      <Bell size={14} />
                      <span>เปิดสิทธิ์แจ้งเตือน</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={onTestNotification}
                    disabled={notifPermission === 'unsupported'}
                  >
                    <BellRing size={14} />
                    <span>ทดสอบแจ้งเตือน</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* External Calendar (.ics) Accordion */}
          <div className="v5-hub-accordion">
            <button
              type="button"
              className="v5-hub-row v5-hub-clickable"
              onClick={() => setOpenDrawer((d) => (d === 'ics' ? 'none' : 'ics'))}
              aria-expanded={openDrawer === 'ics'}
            >
              <div className="v5-hub-left">
                <CalendarPlus size={17} className="accent-icon" />
                <div className="v5-hub-text">
                  <strong>เชื่อมต่อปฏิทินภายนอก (.ics)</strong>
                  <span>Apple Calendar · Google Calendar · Outlook</span>
                </div>
              </div>
              <ChevronDown
                size={16}
                className={`v5-formula-chev${openDrawer === 'ics' ? ' open' : ''}`}
              />
            </button>
            {openDrawer === 'ics' && (
              <div className="v5-hub-drawer">
                <div className="backup-actions">
                  <button type="button" className="btn-primary" onClick={onExportIcsMonth}>
                    <Download size={14} />
                    <span>ส่งออก .ics เดือน{THAI_MONTHS[month]}</span>
                  </button>
                  <button type="button" className="btn-ghost" onClick={onExportIcsYear}>
                    <Download size={14} />
                    <span>ส่งออกทั้งปี พ.ศ. {year + 543}</span>
                  </button>
                  <label className="btn-ghost" style={{ cursor: 'pointer' }}>
                    <Upload size={14} />
                    <span>นำเข้าไฟล์ .ics</span>
                    <input
                      type="file"
                      accept=".ics,text/calendar"
                      className="sr-file-input"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          onImportIcs(file);
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* CSV / JSON Backup Accordion */}
          <div className="v5-hub-accordion">
            <button
              type="button"
              className="v5-hub-row v5-hub-clickable"
              onClick={() => setOpenDrawer((d) => (d === 'backup' ? 'none' : 'backup'))}
              aria-expanded={openDrawer === 'backup'}
            >
              <div className="v5-hub-left">
                <ShieldCheck size={17} className="accent-icon" />
                <div className="v5-hub-text">
                  <strong>ส่งออก CSV &amp; สำรอง/กู้คืนข้อมูล (JSON)</strong>
                  <span>ส่งออก Excel (UTF-8) หรือไฟล์สำรองข้อมูลส่วนตัว</span>
                </div>
              </div>
              <ChevronDown
                size={16}
                className={`v5-formula-chev${openDrawer === 'backup' ? ' open' : ''}`}
              />
            </button>
            {openDrawer === 'backup' && (
              <div className="v5-hub-drawer">
                <div className="backup-actions">
                  <button type="button" className="btn-primary" onClick={onExportBackup}>
                    <Download size={14} />
                    <span>ดาวน์โหลดไฟล์สำรอง (.json)</span>
                  </button>
                  <label className="btn-ghost" style={{ cursor: 'pointer' }}>
                    <Upload size={14} />
                    <span>กู้คืนข้อมูลจากไฟล์</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      className="sr-file-input"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          onImportBackup(file);
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                  <button type="button" className="btn-ghost" onClick={onExportCsv}>
                    <Download size={14} />
                    <span>ส่งออก CSV (Excel)</span>
                  </button>
                </div>
                {backupStatus?.text && (
                  <div
                    className={`backup-meta${backupStatus.tone === 'ok' ? ' ok' : backupStatus.tone === 'err' ? ' err' : ''}`}
                  >
                    {backupStatus.text}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </article>

      {/* Portal Sheet 1: Edit Existing Shift (Name, Icon, Color, Time & Pay Rate) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {editingPreset && (
              <motion.div
                key="settings-edit-preset-backdrop"
                className="modal-backdrop"
                role="dialog"
                aria-modal="true"
                aria-label={`แก้ไขเวร ${editingPreset.label}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.16, ease: 'easeOut' } }}
                exit={{ opacity: 0, transition: { duration: 0.16, ease: 'easeIn' } }}
                onMouseDown={(e) => {
                  if (e.target === e.currentTarget) setEditingPresetId(null);
                }}
              >
                <motion.div
                  className="modal-sheet glass-modal v5-edit-sheet"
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
                >
                  <div className="modal-grab-handle" aria-hidden="true" />
                  <div className="modal-head">
                    <div className="v5-hub-left">
                      <span className={`v5-shift-dot s-${editingPreset.colorKey || 'custom'}`}>
                        <ShiftIcon name={editingPreset.icon} size={15} />
                      </span>
                      <div>
                        <h3>แก้ไขเวร {editingPreset.label}</h3>
                        <p className="modal-sub">ปรับชื่อ ไอคอน สีป้าย โหมดเวลา และค่าเวรได้อิสระ</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-icon"
                      onClick={() => setEditingPresetId(null)}
                      aria-label="ปิดหน้าต่าง"
                    >
                      <X size={18} />
                    </button>
                  </div>
                  <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div className="field">
                      <label>ชื่อเวร &amp; ตัวย่อ</label>
                      <div className="add-shift-names">
                        <input
                          type="text"
                          className="input-sm"
                          placeholder="ชื่อเวร"
                          value={editingPreset.label}
                          onChange={(e) =>
                            onUpdatePreset(editingPreset.id, { label: e.target.value })
                          }
                        />
                        <input
                          type="text"
                          className="input-sm"
                          placeholder="ย่อ"
                          maxLength={4}
                          value={editingPreset.short}
                          onChange={(e) =>
                            onUpdatePreset(editingPreset.id, { short: e.target.value })
                          }
                        />
                      </div>
                    </div>

                    <div className="field">
                      <label>ไอคอนเวร</label>
                      <div className="v5-icon-picker-grid">
                        {SHIFT_ICON_OPTIONS.map((ic) => {
                          const active = (editingPreset.icon || 'star') === ic.name;
                          return (
                            <button
                              key={ic.name}
                              type="button"
                              className={`v5-icon-pick-btn${active ? ` active s-${editingPreset.colorKey || 'custom'}` : ''}`}
                              onClick={() =>
                                onUpdatePreset(editingPreset.id, { icon: ic.name })
                              }
                              title={ic.label}
                              aria-label={`เลือกไอคอน ${ic.label}`}
                              aria-pressed={active}
                            >
                              <ShiftIcon name={ic.name} size={16} />
                            </button>
                          );
                        })}
                      </div>
                      <div className="v5-custom-icon-row">
                        <input
                          type="text"
                          className="input-sm v5-custom-emoji-input"
                          placeholder="หรือพิมพ์ Emoji เอง เช่น 💉 🎀 🏥"
                          maxLength={8}
                          value={extractCustomEmoji(editingPreset.icon)}
                          onChange={(e) => {
                            const val = e.target.value.trim();
                            onUpdatePreset(editingPreset.id, {
                              icon: val ? `emoji:${val}` : 'star',
                            });
                          }}
                        />
                        <label className="btn btn-soft btn-sm v5-icon-upload-btn">
                          <Upload size={13} />
                          <span>อัปโหลดรูป</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-file-input"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleCustomIconUpload(file, (dataUrl) =>
                                  onUpdatePreset(editingPreset.id, { icon: dataUrl })
                                );
                                e.target.value = '';
                              }
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    <div className="field">
                      <label>สีป้ายเวร</label>
                      <div className="v5-color-picker-row">
                        {SHIFT_COLOR_OPTIONS.map((c) => {
                          const active = (editingPreset.colorKey || 'custom') === c.key;
                          return (
                            <button
                              key={c.key}
                              type="button"
                              className={`v5-color-dot-btn s-${c.key}${active ? ' active' : ''}`}
                              onClick={() =>
                                onUpdatePreset(editingPreset.id, { colorKey: c.key })
                              }
                            >
                              {c.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="field">
                      <label>ประเภทการนับเวลา</label>
                      <div className="v5-mode-segmented" role="group" aria-label="ประเภทการนับเวลา">
                        <button
                          type="button"
                          className={`v5-mode-btn${editingPreset.hasTime ? ' active' : ''}`}
                          onClick={() =>
                            onUpdatePreset(editingPreset.id, { hasTime: true })
                          }
                        >
                          มีเวลา (นับชั่วโมง)
                        </button>
                        <button
                          type="button"
                          className={`v5-mode-btn${!editingPreset.hasTime ? ' active' : ''}`}
                          onClick={() =>
                            onUpdatePreset(editingPreset.id, { hasTime: false })
                          }
                        >
                          เต็มวัน (ไม่นับชั่วโมง)
                        </button>
                      </div>
                    </div>

                    {editingPreset.hasTime && (
                      <>
                        <div className="field">
                          <label>เวลาเริ่ม – เลิกเวร ({fmtH(calcShiftHours(editingPreset))} ชม.)</label>
                          <div className="preset-times-wrap">
                            <span className="preset-time-lbl">ตั้งแต่</span>
                            <TimePicker
                              value={editingPreset.start || '08:00'}
                              onChange={(v) => onUpdatePresetTime(editingPreset.id, 'start', v)}
                              ariaLabel={`เวลาเริ่มเวร ${editingPreset.label}`}
                            />
                            <span className="preset-time-sep" aria-hidden="true">–</span>
                            <span className="preset-time-lbl">ถึง</span>
                            <TimePicker
                              value={editingPreset.end || '16:00'}
                              onChange={(v) => onUpdatePresetTime(editingPreset.id, 'end', v)}
                              ariaLabel={`เวลาเลิกเวร ${editingPreset.label}`}
                            />
                          </div>
                        </div>

                        {(() => {
                          const rv = getPresetRateVal(editingPreset);
                          return (
                            <div className="field">
                              <label htmlFor="editShiftRateInput">อัตราค่าเวร</label>
                              <div className="input-group">
                                <span className="input-adorn input-currency">฿</span>
                                <input
                                  id="editShiftRateInput"
                                  type="number"
                                  min={0}
                                  step={10}
                                  className="input-group-control input-num"
                                  value={rv.amount}
                                  onChange={(e) =>
                                    updatePresetRate(editingPreset, Number(e.target.value) || 0, rv.unit)
                                  }
                                />
                                {rv.canToggleUnit ? (
                                  <button
                                    type="button"
                                    className="unit-toggle-pill"
                                    onClick={() =>
                                      updatePresetRate(
                                        editingPreset,
                                        rv.amount,
                                        rv.unit === 'hour' ? 'shift' : 'hour'
                                      )
                                    }
                                  >
                                    {rv.unit === 'hour' ? '/ชม.' : '/เวร'}
                                  </button>
                                ) : (
                                  <span className="input-adorn input-unit">/เวร</span>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </>
                    )}
                  </div>
                  <div className={`modal-footer${presets.length > 1 ? ' img-adjust-footer' : ''}`}>
                    {presets.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-danger-soft"
                        onClick={() => {
                          const idToDelete = editingPreset.id;
                          setEditingPresetId(null);
                          onDeletePreset(idToDelete);
                        }}
                      >
                        <Trash2 size={14} />
                        <span>ลบเวรนี้</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={presets.length <= 1 ? { width: '100%', justifyContent: 'center' } : undefined}
                      onClick={() => setEditingPresetId(null)}
                    >
                      เสร็จสิ้น
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Portal Sheet 2: Add Custom Shift Preset */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {addShiftOpen && (
              <motion.div
                key="settings-add-preset-backdrop"
                className="modal-backdrop"
                role="dialog"
                aria-modal="true"
                aria-label="เพิ่มประเภทเวรใหม่"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.16, ease: 'easeOut' } }}
                exit={{ opacity: 0, transition: { duration: 0.16, ease: 'easeIn' } }}
                onMouseDown={(e) => {
                  if (e.target === e.currentTarget) setAddShiftOpen(false);
                }}
              >
                <motion.div
                  className="modal-sheet glass-modal v5-edit-sheet"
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
                >
                  <div className="modal-grab-handle" aria-hidden="true" />
                  <div className="modal-head">
                    <div className="v5-hub-left">
                      <span className={`v5-shift-dot s-${newColorKey}`}>
                        <ShiftIcon name={newIcon} size={15} />
                      </span>
                      <div>
                        <h3>เพิ่มประเภทเวรใหม่</h3>
                        <p className="modal-sub">เช่น เวรครึ่งวัน, ควงบ่าย, On-call หรืออบรม</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-icon"
                      onClick={() => setAddShiftOpen(false)}
                      aria-label="ปิดหน้าต่าง"
                    >
                      <X size={18} />
                    </button>
                  </div>
                  <form onSubmit={handleAddCustomPreset}>
                    <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div className="add-shift-names">
                        <input
                          type="text"
                          className="input-sm add-shift-label"
                          placeholder="ชื่อเวร (เช่น ควงบ่าย, อบรม)"
                          value={newLabel}
                          onChange={(e) => setNewLabel(e.target.value)}
                          required
                        />
                        <input
                          type="text"
                          className="input-sm add-shift-short"
                          placeholder="ย่อ"
                          maxLength={4}
                          value={newShort}
                          onChange={(e) => setNewShort(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label>ไอคอนเวร</label>
                        <div className="v5-icon-picker-grid">
                          {SHIFT_ICON_OPTIONS.map((ic) => {
                            const active = newIcon === ic.name;
                            return (
                              <button
                                key={ic.name}
                                type="button"
                                className={`v5-icon-pick-btn${active ? ` active s-${newColorKey}` : ''}`}
                                onClick={() => setNewIcon(ic.name)}
                                title={ic.label}
                                aria-label={`เลือกไอคอน ${ic.label}`}
                                aria-pressed={active}
                              >
                                <ShiftIcon name={ic.name} size={16} />
                              </button>
                            );
                          })}
                        </div>
                        <div className="v5-custom-icon-row">
                          <input
                            type="text"
                            className="input-sm v5-custom-emoji-input"
                            placeholder="หรือพิมพ์ Emoji เอง เช่น 💉 🎀 🏥"
                            maxLength={8}
                            value={extractCustomEmoji(newIcon)}
                            onChange={(e) => {
                              const val = e.target.value.trim();
                              setNewIcon(val ? `emoji:${val}` : 'star');
                            }}
                          />
                          <label className="btn btn-soft btn-sm v5-icon-upload-btn">
                            <Upload size={13} />
                            <span>อัปโหลดรูป</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-file-input"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  handleCustomIconUpload(file, (dataUrl) => setNewIcon(dataUrl));
                                  e.target.value = '';
                                }
                              }}
                            />
                          </label>
                        </div>
                      </div>
                      <div className="v5-color-picker-row">
                        {SHIFT_COLOR_OPTIONS.map((c) => (
                          <button
                            key={c.key}
                            type="button"
                            className={`v5-color-dot-btn s-${c.key}${newColorKey === c.key ? ' active' : ''}`}
                            onClick={() => setNewColorKey(c.key)}
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>
                      <div className="v5-mode-segmented" role="group" aria-label="ประเภทการนับเวลา">
                        <button
                          type="button"
                          className={`v5-mode-btn${newHasTime ? ' active' : ''}`}
                          onClick={() => setNewHasTime(true)}
                        >
                          มีเวลา (นับชั่วโมง)
                        </button>
                        <button
                          type="button"
                          className={`v5-mode-btn${!newHasTime ? ' active' : ''}`}
                          onClick={() => setNewHasTime(false)}
                        >
                          เต็มวัน (ไม่นับชั่วโมง)
                        </button>
                      </div>
                      {newHasTime && (
                        <>
                          <div className="add-shift-times">
                            <TimePicker
                              value={newStart}
                              onChange={setNewStart}
                              ariaLabel="เวลาเริ่มเวรใหม่"
                            />
                            <span className="preset-time-sep" aria-hidden="true">–</span>
                            <TimePicker
                              value={newEnd}
                              onChange={setNewEnd}
                              ariaLabel="เวลาเลิกเวรใหม่"
                            />
                          </div>
                          <div className="input-group">
                            <span className="input-adorn input-currency">฿</span>
                            <input
                              type="number"
                              min={0}
                              step={10}
                              className="input-group-control input-num"
                              placeholder="ค่าเวร (ถ้ามี)"
                              value={newRate}
                              onChange={(e) => setNewRate(e.target.value)}
                            />
                            <button
                              type="button"
                              className="unit-toggle-pill"
                              onClick={() => setNewRateUnit((u) => (u === 'shift' ? 'hour' : 'shift'))}
                            >
                              {newRateUnit === 'hour' ? '/ชม.' : '/เวร'}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                    <div className="modal-footer img-adjust-footer">
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => setAddShiftOpen(false)}
                      >
                        ยกเลิก
                      </button>
                      <button type="submit" className="btn btn-primary">
                        <Plus size={14} />
                        <span>เพิ่มเวร</span>
                      </button>
                    </div>
                  </form>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Portal Sheet 3: Edit Salary / Add Monthly Extra Allowance or Deduction */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {salarySheetOpen && (
              <motion.div
                key="settings-salary-sheet-backdrop"
                className="modal-backdrop"
                role="dialog"
                aria-modal="true"
                aria-label="แก้ไขเงินเดือนหรือเพิ่มรายการรายเดือน"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.16, ease: 'easeOut' } }}
                exit={{ opacity: 0, transition: { duration: 0.16, ease: 'easeIn' } }}
                onMouseDown={(e) => {
                  if (e.target === e.currentTarget) setSalarySheetOpen(null);
                }}
              >
                <motion.div
                  className="modal-sheet glass-modal v5-edit-sheet"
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
                >
                  <div className="modal-grab-handle" aria-hidden="true" />
                  <div className="modal-head">
                    <div>
                      <h3>
                        {salarySheetOpen === 'base'
                          ? 'แก้ไขเงินเดือนฐาน'
                          : salarySheetOpen === 'fixed'
                            ? 'แก้ไขค่าประจำตำแหน่ง / พ.ต.ส.'
                            : 'เพิ่มรายรับ / รายการหักรายเดือน'}
                      </h3>
                      <p className="modal-sub">อัปเดตสลิปรายเดือนและสถิติทั้งปีอัตโนมัติ</p>
                    </div>
                    <button
                      type="button"
                      className="btn-icon"
                      onClick={() => setSalarySheetOpen(null)}
                      aria-label="ปิดหน้าต่าง"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  {salarySheetOpen === 'base' || salarySheetOpen === 'fixed' ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const val = Math.max(0, Number(salaryDraft) || 0);
                        onRatesChange({
                          ...rates,
                          [salarySheetOpen === 'base' ? 'baseSalary' : 'fixedAllowance']: val,
                        });
                        setSalarySheetOpen(null);
                      }}
                    >
                      <div className="modal-body">
                        <div className="input-group">
                          <span className="input-adorn input-currency">฿</span>
                          <input
                            type="number"
                            min={0}
                            step={500}
                            autoFocus
                            className="input-group-control input-num"
                            value={salaryDraft}
                            onChange={(e) => setSalaryDraft(e.target.value)}
                            placeholder="0"
                          />
                          <span className="input-adorn input-unit">/เดือน</span>
                        </div>
                      </div>
                      <div className="modal-footer img-adjust-footer">
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => setSalarySheetOpen(null)}
                        >
                          ยกเลิก
                        </button>
                        <button type="submit" className="btn btn-primary">
                          บันทึก
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleSubmitExtraForm}>
                      <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <div className="extra-quick-chips">
                          {EXTRA_QUICK_PRESETS.map((qp) => (
                            <button
                              key={qp.label}
                              type="button"
                              className={`extra-quick-chip ${qp.kind}`}
                              onClick={() => {
                                handleAddExtraItem(qp.label, qp.amount, qp.kind);
                                setSalarySheetOpen(null);
                              }}
                            >
                              <span>{qp.kind === 'deduction' ? '−' : '+'}</span>
                              <span>{qp.label}</span>
                            </button>
                          ))}
                        </div>

                        <div className="extra-kind-switch" role="group" aria-label="ประเภทรายการ">
                          <button
                            type="button"
                            className={`extra-kind-btn income${extraKind === 'income' ? ' active' : ''}`}
                            onClick={() => setExtraKind('income')}
                          >
                            + รายรับ
                          </button>
                          <button
                            type="button"
                            className={`extra-kind-btn deduction${extraKind === 'deduction' ? ' active' : ''}`}
                            onClick={() => setExtraKind('deduction')}
                          >
                            − รายหัก
                          </button>
                        </div>

                        <input
                          type="text"
                          className="input-sm"
                          placeholder="ชื่อรายการ เช่น ค่าหอพิเศษ, ประกันสังคม..."
                          value={extraLabel}
                          onChange={(e) => setExtraLabel(e.target.value)}
                          required
                        />

                        <div className="input-group">
                          <span className="input-adorn input-currency">฿</span>
                          <input
                            type="number"
                            min={0}
                            step={50}
                            className="input-group-control input-num"
                            placeholder="จำนวนเงิน"
                            value={extraAmount}
                            onChange={(e) => setExtraAmount(e.target.value)}
                            required
                          />
                          <span className="input-adorn input-unit">/เดือน</span>
                        </div>
                      </div>
                      <div className="modal-footer img-adjust-footer">
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => setSalarySheetOpen(null)}
                        >
                          ยกเลิก
                        </button>
                        <button type="submit" className="btn btn-primary">
                          <Plus size={14} />
                          <span>เพิ่มรายการ</span>
                        </button>
                      </div>
                    </form>
                  )}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </section>
  );
};
