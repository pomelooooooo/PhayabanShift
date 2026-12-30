import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  CalendarPlus,
  Clock,
  Cloud,
  CloudOff,
  Crop,
  Download,
  Image as ImageIcon,
  LogIn,
  LogOut,
  MapPin,
  Maximize2,
  Minimize2,
  Move,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  UserCircle2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CloudSyncStatus } from '../utils/cloudSync';
import type {
  BgConfig,
  BgFitMode,
  BgPosition,
  CustomShiftRate,
  ExtraPayItem,
  MediaGalleryItem,
  PayRates,
  RateUnit,
  ShiftPreset,
  UserProfile,
} from '../types';
import { BG_PRESETS } from '../data/themes';
import { KAWAII_AVATARS, resolveAvatarSrc } from '../data/avatars';
import { calcShiftHours, fmtH, fmtMoney, THAI_MONTHS } from '../utils/schedule';
import { ShiftIcon } from './ShiftIcon';
import { TimePicker } from './TimePicker';
import { BgLayer, getBgPosYDefault, hasActiveBg } from './BgLayer';

export interface SettingsViewProps {
  year: number;
  month: number;
  presets: ShiftPreset[];
  onUpdatePresetTime: (presetId: string, field: 'start' | 'end', value: string) => void;
  onAddPreset: (
    label: string,
    short: string,
    start: string,
    end: string,
    rate?: CustomShiftRate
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

const BG_PRESET_ITEMS: { id: string; label: string; isPastel: boolean }[] = [
  { id: 'none', label: 'ไม่มีพื้นหลัง', isPastel: false },
  { id: 'sakuraCloud', label: 'Sakura', isPastel: true },
  { id: 'peachCream', label: 'Peach', isPastel: true },
  { id: 'lilacDream', label: 'Lilac', isPastel: true },
];

const BG_POS_ITEMS: { id: BgPosition; label: string }[] = [
  { id: 'top', label: 'ด้านบน' },
  { id: 'center', label: 'กึ่งกลาง' },
  { id: 'bottom', label: 'ด้านล่าง' },
];

const EXTRA_QUICK_PRESETS: Array<{ label: string; amount: number; kind: 'income' | 'deduction' }> = [
  { label: 'ค่าใบประกอบวิชาชีพ', amount: 1500, kind: 'income' },
  { label: 'ค่าหอผู้ป่วยพิเศษ', amount: 2000, kind: 'income' },
  { label: 'ไม่ทำเวชปฏิบัติ', amount: 5000, kind: 'income' },
  { label: 'เบี้ยขยัน', amount: 1000, kind: 'income' },
  { label: 'ค่าอาหาร / เดินทาง', amount: 800, kind: 'income' },
  { label: 'ประกันสังคม', amount: 750, kind: 'deduction' },
  { label: 'กบข. / กองทุนฯ', amount: 1000, kind: 'deduction' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  year,
  month,
  presets,
  onUpdatePresetTime,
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
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newShort, setNewShort] = useState('');
  const [newStart, setNewStart] = useState('08:00');
  const [newEnd, setNewEnd] = useState('12:00');
  const [newRate, setNewRate] = useState('');
  const [newRateUnit, setNewRateUnit] = useState<RateUnit>('shift');

  const [extraKind, setExtraKind] = useState<'income' | 'deduction'>('income');
  const [extraLabel, setExtraLabel] = useState('');
  const [extraAmount, setExtraAmount] = useState('');

  const [bgUrlInput, setBgUrlInput] = useState(
    bg.type === 'image' && bg.value && !bg.value.startsWith('data:') ? bg.value : ''
  );
  const [isDraggingBg, setIsDraggingBg] = useState(false);
  const previewPanRef = useRef<{ x: number; y: number } | null>(null);

  const hasBg = hasActiveBg(bg, wallpaperGallery);
  const isImageBg = (bg.type === 'gallery' || bg.type === 'image') && hasBg;
  const bgScalePct = Math.max(40, Math.min(250, Math.round(bg.scale ?? 100)));
  const bgFit: BgFitMode = bg.fit === 'contain' ? 'contain' : 'cover';
  const currentAvatarSrc = resolveAvatarSrc(profile.avatar, avatarGallery);
  const isCustomGalleryAvatar =
    profile.avatar?.type === 'gallery' &&
    Boolean(avatarGallery.find((item) => item.id === profile.avatar.value));

  const customWorkPresets = presets.filter((p) => !p.builtin && p.hasTime);
  const extraItems = rates.extraItems || [];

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
      rateNum > 0 ? { amount: rateNum, unit: newRateUnit } : undefined
    );
    setNewLabel('');
    setNewShort('');
    setNewRate('');
  };

  const handleApplyBgUrl = () => {
    const trimmed = bgUrlInput.trim();
    if (!trimmed) return;
    onBgChange({
      ...bg,
      type: 'image',
      value: trimmed,
      fit: 'cover',
      scale: 100,
      posX: 50,
      posY: 50,
    });
  };

  const handlePreviewPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isImageBg) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    previewPanRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePreviewPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isImageBg || !previewPanRef.current) return;
    const dx = e.clientX - previewPanRef.current.x;
    const dy = e.clientY - previewPanRef.current.y;
    previewPanRef.current = { x: e.clientX, y: e.clientY };
    const curX = bg.posX ?? 50;
    const curY = bg.posY ?? getBgPosYDefault(bg.position);
    const nextX = Math.max(0, Math.min(100, Math.round((curX - dx * 0.45) * 10) / 10));
    const nextY = Math.max(0, Math.min(100, Math.round((curY - dy * 0.45) * 10) / 10));
    const nextPos: BgPosition = nextY <= 25 ? 'top' : nextY >= 75 ? 'bottom' : 'center';
    onBgChange({ ...bg, posX: nextX, posY: nextY, position: nextPos });
  };

  const handlePreviewPointerUp = () => {
    previewPanRef.current = null;
  };

  const handleDropBg = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingBg(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadWallpapers(e.dataTransfer.files);
    }
  };

  const handleRateNum = (
    key: 'baseSalary' | 'fixedAllowance' | 'morning' | 'afternoon' | 'night' | 'ot',
    raw: string
  ) => {
    const val = Math.max(0, Number(raw) || 0);
    onRatesChange({ ...rates, [key]: val });
  };

  const handleCustomShiftRate = (presetId: string, patch: Partial<CustomShiftRate>) => {
    const current = rates.customShifts?.[presetId] || { amount: 0, unit: 'shift' as RateUnit };
    onRatesChange({
      ...rates,
      customShifts: {
        ...(rates.customShifts || {}),
        [presetId]: {
          amount: patch.amount !== undefined ? Math.max(0, patch.amount) : current.amount,
          unit: patch.unit || current.unit,
        },
      },
    });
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
    onRatesChange({
      ...rates,
      extraItems: [...extraItems, nextItem],
    });
  };

  const handleSubmitExtraItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraLabel.trim()) return;
    handleAddExtraItem(extraLabel, Number(extraAmount) || 0, extraKind);
    setExtraLabel('');
    setExtraAmount('');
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

  const extraNetMonthly = extraItems.reduce((sum, it) => {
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

  return (
    <section className="settings-page" aria-label="ตั้งค่าระบบและโปรไฟล์">
      {/* Row 0: Cloud Account & Multi-Device Sync */}
      {cloudEnabled && (
        <article className="side-card cloud-sync-card">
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
                : 'สำรองตารางเวรและรูปภาพอัตโนมัติ ไม่หายแม้เปลี่ยนมือถือ'}
            </span>
          </div>

          {!authEmail ? (
            <div className="cloud-sync-guest">
              <p className="cloud-sync-desc">
                ตอนนี้ข้อมูลถูกเก็บไว้เฉพาะในเครื่องนี้เท่านั้น — เข้าสู่ระบบหรือสมัครสมาชิกเพื่อซิงค์ข้อมูลทั้งหมดในเครื่องนี้ขึ้นคลาวด์อย่างปลอดภัย (<strong>ข้อมูลเดิมในเครื่องไม่หาย</strong>)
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
                          ? 'ออฟไลน์ (รอซิงค์)'
                          : syncStatus === 'error'
                            ? 'ซิงค์ไม่สำเร็จ'
                            : 'พร้อมซิงค์'}
                  </span>
                </div>
                <span className="card-sub">
                  ซิงค์อัตโนมัติทุกครั้งที่แก้ไขตารางเวร เรทค่าเวร ธีม และรูปภาพ
                </span>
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

      {/* Row 1: Shift Presets Manager + Calendar Background Studio */}
      <div className="settings-grid">
        {/* Shift Time Presets Manager */}
        <article className="side-card">
          <div className="card-head">
            <div className="card-title-row">
              <Clock size={16} className="accent-icon" />
              <h2 className="card-title">ตั้งค่าเวลาเวรมาตรฐาน</h2>
            </div>
            <span className="card-sub">ปรับเวลาเริ่มต้น–สิ้นสุดของแต่ละเวร</span>
          </div>

          <div className="preset-table">
            {presets.map((p) => {
              const hrs = p.hasTime ? calcShiftHours(p) : 0;
              return (
                <div key={p.id} className="preset-row">
                  <div className="preset-main">
                    <div className="preset-title-group">
                      <span className={`badge b-${p.colorKey || 'custom'}`}>
                        <ShiftIcon name={p.icon} size={12} />
                        <span>{p.short}</span>
                      </span>
                      <strong>{p.label}</strong>
                    </div>
                    <div className="preset-head-right">
                      {p.hasTime ? (
                        <span className="preset-hrs">{fmtH(hrs)} ชม.</span>
                      ) : (
                        <span className="card-sub">เต็มวัน</span>
                      )}
                      {!p.builtin && (
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => onDeletePreset(p.id)}
                          title={`ลบเวร ${p.label}`}
                          aria-label={`ลบเวร ${p.label}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {p.hasTime && (
                    <div className="preset-times-wrap">
                      <span className="preset-time-lbl">ตั้งแต่</span>
                      <TimePicker
                        value={p.start || '08:00'}
                        onChange={(v) => onUpdatePresetTime(p.id, 'start', v)}
                        ariaLabel={`เวลาเริ่มเวร${p.label}`}
                      />
                      <span className="preset-time-sep" aria-hidden="true">–</span>
                      <span className="preset-time-lbl">ถึง</span>
                      <TimePicker
                        value={p.end || '16:00'}
                        onChange={(v) => onUpdatePresetTime(p.id, 'end', v)}
                        ariaLabel={`เวลาเลิกเวร${p.label}`}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <form className="add-shift-box" onSubmit={handleAddCustomPreset}>
            <div className="add-shift-title">
              <Plus size={14} />
              <span>เพิ่มประเภทเวรใหม่ (เช่น เวรครึ่งวัน, On-call, อบรม)</span>
            </div>
            <div className="add-shift-row">
              <div className="add-shift-names">
                <input
                  type="text"
                  className="input-sm add-shift-label"
                  placeholder="ชื่อเวร (เช่น ควงบ่าย)"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  maxLength={18}
                />
                <input
                  type="text"
                  className="input-sm add-shift-short"
                  placeholder="ย่อ"
                  value={newShort}
                  onChange={(e) => setNewShort(e.target.value)}
                  maxLength={4}
                />
              </div>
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
              <div className="add-shift-action">
                <div className="input-group add-shift-rate-group">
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
                    title="สลับหน่วยค่าเวร (/เวร หรือ /ชม.)"
                  >
                    {newRateUnit === 'hour' ? '/ชม.' : '/เวร'}
                  </button>
                </div>
                <button type="submit" className="btn-primary add-shift-submit">
                  <Plus size={14} />
                  <span>เพิ่มเวร</span>
                </button>
              </div>
            </div>
          </form>

          <div className="settings-foot-row">
            <button
              type="button"
              className="btn-ghost"
              onClick={onSyncPresetsToMonth}
            >
              <RefreshCw size={14} />
              <span>อัปเดตเวลาให้เวรเดิมในเดือนนี้ด้วย</span>
            </button>
            <button
              type="button"
              className="btn-ghost danger"
              onClick={onResetPresets}
            >
              <RotateCcw size={14} />
              <span>รีเซ็ตค่าเริ่มต้น</span>
            </button>
          </div>
        </article>

        {/* Calendar Background Studio */}
        <article className="side-card">
          <div className="card-head">
            <div className="card-title-row">
              <ImageIcon size={16} className="accent-icon" />
              <h2 className="card-title">พื้นหลังปฏิทิน (Background Studio)</h2>
            </div>
            <span className="card-sub">ลากรูปมาวางหรือเลือกจากคลัง</span>
          </div>

          {/* Live Mini Preview with Drag & Drop + Pan */}
          <div
            className={`bg-preview-box${isDraggingBg ? ' drag-over' : ''}${isImageBg ? ' is-draggable' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingBg(true);
            }}
            onDragLeave={() => setIsDraggingBg(false)}
            onDrop={handleDropBg}
            onPointerDown={handlePreviewPointerDown}
            onPointerMove={handlePreviewPointerMove}
            onPointerUp={handlePreviewPointerUp}
            onPointerCancel={handlePreviewPointerUp}
          >
            {hasBg && (
              <BgLayer bg={bg} wallpaperGallery={wallpaperGallery} className="bg-layer" />
            )}
            <div className="bg-preview-sample">
              <div className="bg-preview-tile">
                <span>1</span>
                <span className="badge b-morning">เช้า</span>
              </div>
              <div className="bg-preview-tile">
                <span>2</span>
                <span className="badge b-afternoon">บ่าย</span>
              </div>
              <div className="bg-preview-tile">
                <span>3</span>
                <span className="badge b-night">ดึก</span>
              </div>
            </div>
            {isImageBg && (
              <span className="bg-preview-hint">
                <Move size={11} />
                <span>ลากเพื่อจัดตำแหน่ง</span>
              </span>
            )}
          </div>

          <div className="upload-row">
            <label className="file-label">
              <Upload size={14} />
              <span>อัปโหลดรูปจากคลังภาพ</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-file-input"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    onUploadWallpapers(e.target.files);
                    e.target.value = '';
                  }
                }}
              />
            </label>
            {isImageBg && (
              <button
                type="button"
                className="btn-ghost"
                onClick={onAdjustWallpaper}
              >
                <Crop size={14} />
                <span>ปรับขนาด / จัดตำแหน่ง</span>
              </button>
            )}
            {bg.type !== 'none' && (
              <button
                type="button"
                className="btn-ghost danger"
                onClick={() => onBgChange({ ...bg, type: 'none', value: '' })}
              >
                ล้างพื้นหลัง
              </button>
            )}
          </div>

          {/* Personal Background Gallery (IndexedDB) */}
          <div className="field">
            <label>คลังรูปพื้นหลังของฉัน ({wallpaperGallery.length})</label>
            <div className="bg-gallery-grid">
              {wallpaperGallery.length === 0 ? (
                <div className="bg-gallery-empty">
                  ยังไม่มีรูปในคลัง · อัปโหลดหรือลากรูปมาวางด้านบนเพื่อเก็บไว้ใช้ซ้ำได้ทันที
                </div>
              ) : (
                wallpaperGallery.map((item) => {
                  const isActive = bg.type === 'gallery' && bg.value === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`bg-gallery-item${isActive ? ' active' : ''}`}
                      onClick={() =>
                        onBgChange({ ...bg, type: 'gallery', value: item.id })
                      }
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onBgChange({ ...bg, type: 'gallery', value: item.id });
                        }
                      }}
                    >
                      <img src={item.dataUrl} alt="ภาพพื้นหลังที่บันทึกไว้" />
                      <button
                        type="button"
                        className="bg-gallery-del"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteWallpaper(item.id);
                        }}
                        aria-label="ลบรูปพื้นหลังนี้"
                        title="ลบรูปนี้"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* URL Input */}
          <div className="field">
            <label htmlFor="bgUrlField">หรือวางลิงก์รูปภาพ (URL)</label>
            <div className="url-row">
              <input
                id="bgUrlField"
                type="url"
                className="input-sm"
                placeholder="https://example.com/pastel-wallpaper.jpg"
                value={bgUrlInput}
                onChange={(e) => setBgUrlInput(e.target.value)}
              />
              <button type="button" className="btn-ghost" onClick={handleApplyBgUrl}>
                ใช้ลิงก์
              </button>
            </div>
          </div>

          {/* 4 Pastel Presets */}
          <div className="field">
            <label>พื้นหลังพาสเทลสำเร็จรูป</label>
            <div className="bg-presets-grid">
              {BG_PRESET_ITEMS.map((item) => {
                const isActive =
                  (item.id === 'none' && bg.type === 'none') ||
                  (bg.type === 'preset' && bg.value === item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`bg-preset-btn${item.isPastel ? ' is-pastel' : ''}${isActive ? ' active' : ''}`}
                    style={
                      item.id !== 'none'
                        ? { background: BG_PRESETS[item.id] }
                        : undefined
                    }
                    onClick={() =>
                      onBgChange({
                        ...bg,
                        type: item.id === 'none' ? 'none' : 'preset',
                        value: item.id === 'none' ? '' : item.id,
                      })
                    }
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Position Selector */}
          <div className="field">
            <label>ตำแหน่งรูปภาพ</label>
            <div className="bg-pos-segmented">
              {BG_POS_ITEMS.map((pos) => {
                const active = (bg.position || 'center') === pos.id;
                return (
                  <button
                    key={pos.id}
                    type="button"
                    className={`bg-pos-btn${active ? ' active' : ''}`}
                    onClick={() =>
                      onBgChange({
                        ...bg,
                        position: pos.id,
                        posX: 50,
                        posY: getBgPosYDefault(pos.id),
                      })
                    }
                  >
                    {active && (
                      <motion.span
                        layoutId="bg-pos-pill"
                        className="bg-pos-pill"
                        transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                        aria-hidden="true"
                      />
                    )}
                    <span>{pos.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Image Fit & Resize Controls (when using an image wallpaper) */}
          {isImageBg && (
            <>
              <div className="field">
                <label>การจัดวางรูปพื้นหลัง</label>
                <div className="bg-fit-segmented">
                  <button
                    type="button"
                    className={`bg-pos-btn${bgFit === 'cover' ? ' active' : ''}`}
                    onClick={() => onBgChange({ ...bg, fit: 'cover' })}
                  >
                    {bgFit === 'cover' && (
                      <motion.span
                        layoutId="bg-fit-pill"
                        className="bg-pos-pill"
                        transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                        aria-hidden="true"
                      />
                    )}
                    <Maximize2 size={12} />
                    <span>เต็มกรอบ</span>
                  </button>
                  <button
                    type="button"
                    className={`bg-pos-btn${bgFit === 'contain' ? ' active' : ''}`}
                    onClick={() => onBgChange({ ...bg, fit: 'contain' })}
                  >
                    {bgFit === 'contain' && (
                      <motion.span
                        layoutId="bg-fit-pill"
                        className="bg-pos-pill"
                        transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                        aria-hidden="true"
                      />
                    )}
                    <Minimize2 size={12} />
                    <span>พอดีรูป</span>
                  </button>
                </div>
              </div>

              <div className="slider-group">
                <div className="slider-head">
                  <span>ขนาดรูป (ย่อ / ขยาย)</span>
                  <div className="bg-scale-head-right">
                    {bgScalePct !== 100 && (
                      <button
                        type="button"
                        className="bg-scale-reset-btn"
                        onClick={() => onBgChange({ ...bg, scale: 100, posX: 50, posY: 50 })}
                      >
                        รีเซ็ต
                      </button>
                    )}
                    <span className="slider-badge">{bgScalePct}%</span>
                  </div>
                </div>
                <div className="img-adjust-zoom-row">
                  <button
                    type="button"
                    className="btn-icon img-adjust-step-btn"
                    onClick={() =>
                      onBgChange({ ...bg, scale: Math.max(40, bgScalePct - 10) })
                    }
                    aria-label="ย่อรูปพื้นหลัง"
                    title="ย่อรูป"
                  >
                    <ZoomOut size={14} />
                  </button>
                  <input
                    type="range"
                    className="slider-input"
                    min={40}
                    max={250}
                    value={bgScalePct}
                    aria-label="ปรับขนาดรูปพื้นหลัง"
                    style={
                      {
                        '--range-pct': `${Math.max(0, Math.min(100, ((bgScalePct - 40) / 210) * 100))}%`,
                      } as React.CSSProperties
                    }
                    onChange={(e) =>
                      onBgChange({ ...bg, scale: Number(e.target.value) })
                    }
                  />
                  <button
                    type="button"
                    className="btn-icon img-adjust-step-btn"
                    onClick={() =>
                      onBgChange({ ...bg, scale: Math.min(250, bgScalePct + 10) })
                    }
                    aria-label="ขยายรูปพื้นหลัง"
                    title="ขยายรูป"
                  >
                    <ZoomIn size={14} />
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Opacity & Blur Sliders */}
          <div className="slider-group">
            <div className="slider-head">
              <span>ความชัดพื้นหลัง</span>
              <span className="slider-badge">{bg.opacity}%</span>
            </div>
            <input
              type="range"
              className="slider-input"
              min={5}
              max={85}
              value={bg.opacity}
              style={{ '--range-pct': `${Math.max(0, Math.min(100, ((bg.opacity - 5) / 80) * 100))}%` } as React.CSSProperties}
              onChange={(e) =>
                onBgChange({ ...bg, opacity: Number(e.target.value) })
              }
            />
          </div>

          <div className="slider-group">
            <div className="slider-head">
              <span>ความเบลอพื้นหลัง</span>
              <span className="slider-badge">{bg.blur}px</span>
            </div>
            <input
              type="range"
              className="slider-input"
              min={0}
              max={14}
              value={bg.blur}
              style={{ '--range-pct': `${Math.max(0, Math.min(100, (bg.blur / 14) * 100))}%` } as React.CSSProperties}
              onChange={(e) =>
                onBgChange({ ...bg, blur: Number(e.target.value) })
              }
            />
          </div>
        </article>
      </div>

      {/* Row 2: Personal Info, Kawaii Avatar Studio & Salary/Rates */}
      <article className="side-card">
        <div className="card-head">
          <div className="card-title-row">
            <UserCircle2 size={16} className="accent-icon" />
            <h2 className="card-title">ข้อมูลส่วนตัว, รูปโปรไฟล์ และอัตราเงินเดือน/ค่าเวร</h2>
          </div>
          <span className="card-sub">ใช้คำนวณรายได้รายเดือนและสถิติรายปี</span>
        </div>

        {/* Kawaii Avatar Studio */}
        <div className="avatar-studio">
          <div className="avatar-studio-left">
            <span className="avatar-circle avatar-lg">
              <img src={currentAvatarSrc} alt="รูปโปรไฟล์ปัจจุบัน" className="avatar-img" />
            </span>
            <div className="avatar-studio-actions">
              <strong style={{ fontSize: 13 }}>รูปโปรไฟล์คาวาอี้ (Avatar Studio)</strong>
              <span className="card-sub">เลือกตัวละครน่ารัก หรืออัปโหลดรูปตัวเอง</span>
              <div className="avatar-studio-btn-row">
                <label className="file-label" style={{ padding: '6px 12px', fontSize: 12 }}>
                  <Upload size={13} />
                  <span>อัปโหลดรูปโปรไฟล์</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-file-input"
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        onUploadAvatars(e.target.files);
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
                {isCustomGalleryAvatar && (
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={onAdjustAvatar}
                  >
                    <Crop size={13} />
                    <span>ปรับขนาดรูปนี้</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="avatar-presets-grid">
            {KAWAII_AVATARS.map((av) => {
              const active =
                profile.avatar?.type === 'preset' && profile.avatar?.value === av.id;
              return (
                <button
                  key={av.id}
                  type="button"
                  className={`avatar-preset-btn${active ? ' active' : ''}`}
                  onClick={() =>
                    onProfileChange({
                      ...profile,
                      avatar: { type: 'preset', value: av.id },
                    })
                  }
                >
                  <span className="avatar-preset-thumb">
                    <img src={av.img} alt={av.name} />
                  </span>
                  <span>{av.name}</span>
                </button>
              );
            })}
          </div>

          <div className="avatar-my-gallery">
            <span className="card-sub" style={{ fontWeight: 600 }}>
              คลังรูปโปรไฟล์ของฉัน ({avatarGallery.length})
            </span>
            <div className="avatar-my-grid">
              {avatarGallery.length === 0 ? (
                <div className="avatar-my-empty">
                  ยังไม่มีรูปโปรไฟล์ที่อัปโหลดเอง · กด &ldquo;อัปโหลดรูปโปรไฟล์&rdquo; เพื่อเพิ่มได้หลายรูป
                </div>
              ) : (
                avatarGallery.map((item) => {
                  const active =
                    profile.avatar?.type === 'gallery' && profile.avatar?.value === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`avatar-my-item${active ? ' active' : ''}`}
                      onClick={() =>
                        onProfileChange({
                          ...profile,
                          avatar: { type: 'gallery', value: item.id },
                        })
                      }
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onProfileChange({
                            ...profile,
                            avatar: { type: 'gallery', value: item.id },
                          });
                        }
                      }}
                    >
                      <img src={item.dataUrl} alt="รูปโปรไฟล์ของฉัน" />
                      <button
                        type="button"
                        className="avatar-my-del"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteAvatar(item.id);
                        }}
                        aria-label="ลบรูปโปรไฟล์นี้"
                        title="ลบรูปนี้"
                      >
                        <X size={10} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Profile & Rates Form */}
        <div className="rate-grid">
          <div className="field field-full-sm">
            <label htmlFor="profName">ชื่อเล่น / ชื่อ</label>
            <div className="input-group">
              <span className="input-adorn" aria-hidden="true">
                <User size={14} />
              </span>
              <input
                id="profName"
                type="text"
                className="input-group-control"
                placeholder="เช่น พยาบาลพลอย"
                value={profile.name}
                onChange={(e) => onProfileChange({ ...profile, name: e.target.value })}
              />
            </div>
          </div>
          <div className="field field-full-sm">
            <label htmlFor="profWard">หอผู้ป่วย / วอร์ดหลัก</label>
            <div className="input-group">
              <span className="input-adorn" aria-hidden="true">
                <MapPin size={14} />
              </span>
              <input
                id="profWard"
                type="text"
                className="input-group-control"
                placeholder="เช่น ICU, ER, Med 1"
                value={profile.ward}
                onChange={(e) => onProfileChange({ ...profile, ward: e.target.value })}
              />
            </div>
          </div>
          <div className="field field-full-sm">
            <label htmlFor="rateBase">เงินเดือนประจำ</label>
            <div className="input-group">
              <span className="input-adorn input-currency">฿</span>
              <input
                id="rateBase"
                type="number"
                min={0}
                step={500}
                className="input-group-control input-num"
                value={rates.baseSalary}
                onChange={(e) => handleRateNum('baseSalary', e.target.value)}
              />
              <span className="input-suffix">/เดือน</span>
            </div>
          </div>
          <div className="field field-full-sm">
            <label htmlFor="rateFixed">ค่าประจำตำแหน่ง / พ.ต.ส.</label>
            <div className="input-group">
              <span className="input-adorn input-currency">฿</span>
              <input
                id="rateFixed"
                type="number"
                min={0}
                step={100}
                className="input-group-control input-num"
                value={rates.fixedAllowance}
                onChange={(e) => handleRateNum('fixedAllowance', e.target.value)}
              />
              <span className="input-suffix">/เดือน</span>
            </div>
          </div>
          <div className="field">
            <label htmlFor="rateMorning">ค่าเวรเช้า</label>
            <div className="input-group">
              <span className="input-adorn input-currency">฿</span>
              <input
                id="rateMorning"
                type="number"
                min={0}
                step={10}
                className="input-group-control input-num"
                value={rates.morning ?? 0}
                onChange={(e) => handleRateNum('morning', e.target.value)}
              />
              <span className="input-suffix">/เวร</span>
            </div>
          </div>
          <div className="field">
            <label htmlFor="rateAfternoon">ค่าเวรบ่าย</label>
            <div className="input-group">
              <span className="input-adorn input-currency">฿</span>
              <input
                id="rateAfternoon"
                type="number"
                min={0}
                step={10}
                className="input-group-control input-num"
                value={rates.afternoon}
                onChange={(e) => handleRateNum('afternoon', e.target.value)}
              />
              <span className="input-suffix">/เวร</span>
            </div>
          </div>
          <div className="field">
            <label htmlFor="rateNight">ค่าเวรดึก</label>
            <div className="input-group">
              <span className="input-adorn input-currency">฿</span>
              <input
                id="rateNight"
                type="number"
                min={0}
                step={10}
                className="input-group-control input-num"
                value={rates.night}
                onChange={(e) => handleRateNum('night', e.target.value)}
              />
              <span className="input-suffix">/เวร</span>
            </div>
          </div>
          <div className="field">
            <label htmlFor="rateOt">ค่า OT</label>
            <div className="input-group">
              <span className="input-adorn input-currency">฿</span>
              <input
                id="rateOt"
                type="number"
                min={0}
                step={10}
                className="input-group-control input-num"
                value={rates.ot}
                onChange={(e) => handleRateNum('ot', e.target.value)}
              />
              <button
                type="button"
                className="unit-toggle-pill"
                onClick={() =>
                  onRatesChange({
                    ...rates,
                    otUnit: rates.otUnit === 'shift' ? 'hour' : 'shift',
                  })
                }
                title="แตะเพื่อสลับหน่วยคิดค่า OT (/ชม. หรือ /เวร)"
              >
                {rates.otUnit === 'shift' ? '/เวร' : '/ชม.'}
              </button>
            </div>
          </div>

          {customWorkPresets.map((cp) => {
            const cr = rates.customShifts?.[cp.id] || { amount: 0, unit: 'shift' as RateUnit };
            return (
              <div key={cp.id} className="field">
                <label htmlFor={`rate-${cp.id}`}>ค่าเวร{cp.label}</label>
                <div className="input-group">
                  <span className="input-adorn input-currency">฿</span>
                  <input
                    id={`rate-${cp.id}`}
                    type="number"
                    min={0}
                    step={10}
                    className="input-group-control input-num"
                    value={cr.amount}
                    onChange={(e) =>
                      handleCustomShiftRate(cp.id, { amount: Number(e.target.value) || 0 })
                    }
                  />
                  <button
                    type="button"
                    className="unit-toggle-pill"
                    onClick={() =>
                      handleCustomShiftRate(cp.id, {
                        unit: cr.unit === 'hour' ? 'shift' : 'hour',
                      })
                    }
                    title="แตะเพื่อสลับหน่วย (/เวร หรือ /ชม.)"
                  >
                    {cr.unit === 'hour' ? '/ชม.' : '/เวร'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Custom Extra Monthly Allowances & Deductions */}
        <div className="extra-pay-section">
          <div className="extra-pay-head">
            <div>
              <h3 className="extra-pay-title">ค่าอื่นๆ รายเดือน (+ รายรับเพิ่ม / - รายการหัก)</h3>
              <p className="card-sub">เพิ่มค่าใบประกอบฯ ค่าหอพิเศษ เบี้ยขยัน หรือรายการหักต่างๆ ได้เอง</p>
            </div>
            {extraItems.length > 0 && (
              <span className={`extra-net-badge ${extraNetMonthly < 0 ? 'is-neg' : ''}`}>
                สุทธิ {extraNetMonthly >= 0 ? '+' : '-'}{fmtMoney(Math.abs(extraNetMonthly))}/เดือน
              </span>
            )}
          </div>

          <div className="extra-quick-chips" role="group" aria-label="ปุ่มลัดเพิ่มค่าอื่นๆ">
            {EXTRA_QUICK_PRESETS.map((qp) => (
              <button
                key={qp.label}
                type="button"
                className={`extra-qchip ${qp.kind === 'deduction' ? 'is-deduct' : 'is-income'}`}
                onClick={() => handleAddExtraItem(qp.label, qp.amount, qp.kind)}
              >
                <span>{qp.kind === 'deduction' ? '−' : '+'}</span>
                <span>{qp.label}</span>
              </button>
            ))}
          </div>

          <form className="extra-add-form" onSubmit={handleSubmitExtraItem}>
            <div className="extra-kind-switch" role="group" aria-label="ประเภทรายการ">
              <button
                type="button"
                className={`extra-kind-btn is-income${extraKind === 'income' ? ' active' : ''}`}
                onClick={() => setExtraKind('income')}
              >
                + รายรับ
              </button>
              <button
                type="button"
                className={`extra-kind-btn is-deduct${extraKind === 'deduction' ? ' active' : ''}`}
                onClick={() => setExtraKind('deduction')}
              >
                − รายหัก
              </button>
            </div>

            <input
              type="text"
              className="input-sm extra-label-input"
              placeholder="ชื่อรายการ เช่น ค่าเวรเสริม, ค่าหอ ICU, ประกันสังคม..."
              value={extraLabel}
              onChange={(e) => setExtraLabel(e.target.value)}
              maxLength={40}
            />

            <div className="input-group extra-amount-group">
              <span className="input-adorn input-currency">฿</span>
              <input
                type="number"
                min={0}
                step={50}
                className="input-group-control input-num"
                placeholder="จำนวนเงิน"
                value={extraAmount}
                onChange={(e) => setExtraAmount(e.target.value)}
              />
              <span className="input-suffix">/เดือน</span>
            </div>

            <button type="submit" className="btn-primary" disabled={!extraLabel.trim()}>
              <Plus size={14} />
              <span>เพิ่มรายการ</span>
            </button>
          </form>

          {extraItems.length > 0 && (
            <div className="extra-items-list">
              {extraItems.map((it) => (
                <div
                  key={it.id}
                  className={`extra-item-row${!it.enabled ? ' is-disabled' : ''}`}
                >
                  <button
                    type="button"
                    className={`kind-pill ${it.kind === 'deduction' ? 'is-deduct' : 'is-income'}`}
                    onClick={() =>
                      handleUpdateExtraItem(it.id, {
                        kind: it.kind === 'deduction' ? 'income' : 'deduction',
                      })
                    }
                    title="แตะเพื่อสลับ รายรับ (+) / รายหัก (−)"
                  >
                    {it.kind === 'deduction' ? '− หัก' : '+ รับ'}
                  </button>

                  <input
                    type="text"
                    className="input-sm extra-item-name"
                    value={it.label}
                    onChange={(e) => handleUpdateExtraItem(it.id, { label: e.target.value })}
                    aria-label="ชื่อรายการค่าอื่นๆ"
                  />

                  <div className="input-group extra-item-amt">
                    <span className="input-adorn input-currency">฿</span>
                    <input
                      type="number"
                      min={0}
                      step={50}
                      className="input-group-control input-num"
                      value={it.amount}
                      onChange={(e) =>
                        handleUpdateExtraItem(it.id, {
                          amount: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      aria-label={`จำนวนเงิน ${it.label}`}
                    />
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={it.enabled}
                    className={`ios-switch${it.enabled ? ' checked' : ''}`}
                    onClick={() => handleUpdateExtraItem(it.id, { enabled: !it.enabled })}
                    title={it.enabled ? 'รวมในการคำนวณ (แตะเพื่อปิดชั่วคราว)' : 'ปิดอยู่ (แตะเพื่อเปิด)'}
                    aria-label={`เปิด/ปิด ${it.label}`}
                  >
                    <span className="ios-switch-thumb" />
                  </button>

                  <button
                    type="button"
                    className="btn-icon-xs"
                    onClick={() => handleDeleteExtraItem(it.id)}
                    title={`ลบ ${it.label}`}
                    aria-label={`ลบ ${it.label}`}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </article>

      {/* Row 3: External Calendar Sync (.ics) + JSON Backup & Restore */}
      <div className="settings-grid">
        {/* External Calendar Sync */}
        <article className="side-card">
          <div className="card-head">
            <div className="card-title-row">
              <CalendarPlus size={16} className="accent-icon" />
              <h2 className="card-title">เชื่อมต่อปฏิทินภายนอก (.ics)</h2>
            </div>
            <span className="card-sub">Apple Calendar · Google Calendar · Outlook</span>
          </div>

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
                  const f = e.target.files?.[0];
                  if (f) {
                    onImportIcs(f);
                    e.target.value = '';
                  }
                }}
              />
            </label>
          </div>
          <div className="backup-meta">
            ไฟล์ .ics จะรวมชื่อเวร เวลาเข้า-ออก หอผู้ป่วย หมายเหตุ เช็กลิสต์ และเวลาแจ้งเตือนอัตโนมัติ
          </div>
        </article>

        {/* JSON Backup & Restore */}
        <article className="side-card backup-card">
          <div className="card-head">
            <div className="card-title-row">
              <ShieldCheck size={16} className="accent-icon" />
              <h2 className="card-title">สำรอง & กู้คืนข้อมูล (JSON Backup)</h2>
            </div>
            <span className="card-sub">เก็บข้อมูลตารางเวรส่วนตัวไว้ปลอดภัย</span>
          </div>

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
                  const f = e.target.files?.[0];
                  if (f) {
                    onImportBackup(f);
                    e.target.value = '';
                  }
                }}
              />
            </label>
          </div>

          <div
            className={`backup-meta${backupStatus?.tone === 'ok' ? ' ok' : backupStatus?.tone === 'err' ? ' err' : ''}`}
          >
            {backupStatus?.text ||
              'ข้อมูลตารางเวรทั้งหมดบันทึกในเครื่องอัตโนมัติ แนะนำให้สำรองไฟล์เก็บไว้เมื่อย้ายเครื่อง'}
          </div>
        </article>
      </div>
    </section>
  );
};
