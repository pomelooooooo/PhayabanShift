import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  BarChart3,
  Calendar,
  Cloud,
  CloudOff,
  Download,
  List,
  Moon,
  Palette,
  Printer,
  RefreshCw,
  Repeat,
  Settings,
  Smartphone,
  Sun,
  Undo2,
} from 'lucide-react';
import type { MediaGalleryItem, ThemeConfig, ThemePresetId, UserProfile, ViewMode } from '../types';
import type { CloudSyncStatus } from '../utils/cloudSync';
import { THEME_PRESETS } from '../data/themes';
import { resolveAvatarSrc } from '../data/avatars';

export interface HeaderNavProps {
  view: ViewMode;
  onViewChange: (v: ViewMode) => void;
  profile: UserProfile;
  avatarGallery: MediaGalleryItem[];
  theme: ThemeConfig;
  onThemeChange: (next: ThemeConfig) => void;
  isOnline: boolean;
  installReady: boolean;
  onInstallClick: () => void;
  canUndo: boolean;
  onUndo: () => void;
  onOpenPattern: () => void;
  onExportCsv: () => void;
  onPrint: () => void;
  cloudEnabled?: boolean;
  authEmail?: string | null;
  syncStatus?: CloudSyncStatus;
  onOpenAuth?: () => void;
}

const NAV_TABS: { id: ViewMode; label: string; Icon: React.ComponentType<{ size?: number | string }> }[] = [
  { id: 'calendar', label: 'ปฏิทิน', Icon: Calendar },
  { id: 'agenda', label: 'รายการเวร', Icon: List },
  { id: 'annual', label: 'สถิติรายปี', Icon: BarChart3 },
  { id: 'settings', label: 'ตั้งค่า', Icon: Settings },
];

export const HeaderNav: React.FC<HeaderNavProps> = ({
  view,
  onViewChange,
  profile,
  avatarGallery,
  theme,
  onThemeChange,
  isOnline,
  installReady,
  onInstallClick,
  canUndo,
  onUndo,
  onOpenPattern,
  onExportCsv,
  onPrint,
  cloudEnabled = false,
  authEmail = null,
  syncStatus = 'local',
  onOpenAuth,
}) => {
  const [themeOpen, setThemeOpen] = useState(false);
  const themeWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!themeOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (themeWrapRef.current && !themeWrapRef.current.contains(e.target as Node)) {
        setThemeOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setThemeOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [themeOpen]);

  const avatarSrc = resolveAvatarSrc(profile.avatar, avatarGallery);
  const subtitle =
    [profile.name, profile.ward].filter(Boolean).join(' · ') || 'ตารางเวรส่วนตัว';

  const handleSelectPreset = (id: Exclude<ThemePresetId, 'custom'>) => {
    onThemeChange({ ...theme, preset: id });
  };

  const handleCustomColor = (hex: string) => {
    onThemeChange({ ...theme, preset: 'custom', custom: hex });
  };

  const handleToggleMode = () => {
    onThemeChange({ ...theme, mode: theme.mode === 'dark' ? 'light' : 'dark' });
  };

  const handleGlassPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--gx', `${e.clientX - rect.left}px`);
    el.style.setProperty('--gy', `${e.clientY - rect.top}px`);
    el.style.setProperty('--go', '1');
  };

  const handleGlassPointerLeave = (e: React.PointerEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty('--go', '0');
  };

  return (
    <header
      className="topbar glass-lensing"
      onPointerMove={handleGlassPointerMove}
      onPointerLeave={handleGlassPointerLeave}
    >
      <div className="topbar-left">
        <button
          type="button"
          className="brand brand-btn"
          onClick={() => onViewChange('settings')}
          title="แก้ไขข้อมูลส่วนตัว & รูปโปรไฟล์"
        >
          <span key={avatarSrc} className="avatar-circle avatar-topbar avatar-anim">
            <img src={avatarSrc} alt="รูปโปรไฟล์" className="avatar-img" />
          </span>
          <span className="brand-text">
            <span className="brand-title">PhayabanShift</span>
            <span className="brand-sub">{subtitle}</span>
          </span>
        </button>

        <nav
          className="segmented glass-lensing"
          aria-label="เมนูหลัก"
          onPointerMove={handleGlassPointerMove}
          onPointerLeave={handleGlassPointerLeave}
        >
          {NAV_TABS.map(({ id, label, Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                className={`seg-btn${active ? ' active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={() => onViewChange(id)}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active-capsule"
                    className="seg-active-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    aria-hidden="true"
                  />
                )}
                <Icon size={15} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="topbar-right">
        <span
          className={`net-pill ${isOnline ? 'online' : 'offline'}`}
          title={isOnline ? 'เชื่อมต่ออินเทอร์เน็ตแล้ว' : 'ทำงานแบบออฟไลน์'}
        >
          <span className="net-dot" />
          <span>{isOnline ? 'ออนไลน์' : 'ออฟไลน์'}</span>
        </span>

        {installReady && (
          <button
            type="button"
            className="btn-install"
            onClick={onInstallClick}
            title="ติดตั้งแอปลงหน้าจอหลัก"
          >
            <Smartphone size={14} />
            <span className="hide-xs">ติดตั้งแอป</span>
          </button>
        )}

        {cloudEnabled && (
          authEmail ? (
            <button
              type="button"
              className={`cloud-pill status-${syncStatus}`}
              onClick={() => onViewChange('settings')}
              title={`บัญชี: ${authEmail} (${
                syncStatus === 'synced'
                  ? 'ซิงค์คลาวด์แล้ว'
                  : syncStatus === 'syncing'
                    ? 'กำลังซิงค์...'
                    : syncStatus === 'offline'
                      ? 'ออฟไลน์ — รอซิงค์'
                      : 'ซิงค์คลาวด์'
              })`}
              aria-label="สถานะการซิงค์คลาวด์"
            >
              {syncStatus === 'syncing' ? (
                <RefreshCw size={13} className="spin-icon" />
              ) : syncStatus === 'offline' ? (
                <CloudOff size={13} />
              ) : (
                <Cloud size={13} />
              )}
              <span className={`cloud-dot dot-${syncStatus}`} />
              <span className="hide-xs">
                {syncStatus === 'syncing'
                  ? 'กำลังซิงค์'
                  : syncStatus === 'offline'
                    ? 'รอซิงค์'
                    : 'ซิงค์แล้ว'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              className="cloud-pill status-local"
              onClick={onOpenAuth}
              title="เข้าสู่ระบบเพื่อซิงค์ข้อมูลข้ามเครื่อง"
            >
              <Cloud size={14} />
              <span className="hide-xs">เข้าสู่ระบบ</span>
            </button>
          )
        )}

        <button
          type="button"
          className="btn-ghost topbar-pattern-btn"
          onClick={onOpenPattern}
          title="วนลูปเวรอัตโนมัติ"
        >
          <Repeat size={14} />
          <span>วนลูปเวร</span>
        </button>

        <button
          type="button"
          className="icon-btn"
          disabled={!canUndo}
          onClick={onUndo}
          title="ย้อนกลับ (Ctrl+Z)"
          aria-label="ย้อนกลับ"
        >
          <Undo2 size={16} />
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={onExportCsv}
          title="ส่งออก CSV เดือนนี้"
          aria-label="ส่งออก CSV"
        >
          <Download size={16} />
        </button>

        <button
          type="button"
          className="icon-btn topbar-print-btn"
          onClick={onPrint}
          title="พิมพ์ตารางเวร"
          aria-label="พิมพ์ตารางเวร"
        >
          <Printer size={16} />
        </button>

        <div className="theme-wrap" ref={themeWrapRef}>
          <button
            type="button"
            className="theme-btn"
            aria-expanded={themeOpen}
            aria-haspopup="dialog"
            onClick={() => setThemeOpen((o) => !o)}
            title="เปลี่ยนธีมสีและโหมดสว่าง/มืด"
          >
            <Palette size={15} />
            <span className="theme-btn-label">ธีม</span>
          </button>

          {themeOpen && (
            <div className="popover popover-anim" role="dialog" aria-label="เลือกธีมสี">
              <div className="pop-head">
                <span>ธีมสีพาสเทล</span>
                <button
                  type="button"
                  className="mode-pill"
                  onClick={handleToggleMode}
                  title="สลับโหมดสว่าง / โหมดมืด"
                >
                  {theme.mode === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
                  <span>{theme.mode === 'dark' ? 'โหมดสว่าง' : 'โหมดมืด'}</span>
                </button>
              </div>

              <div className="swatch-grid">
                {THEME_PRESETS.map((p) => {
                  const isActive = theme.preset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`swatch${isActive ? ' active' : ''}`}
                      onClick={() => handleSelectPreset(p.id)}
                    >
                      <i style={{ background: p.swatch }} />
                      <span>{p.name}</span>
                    </button>
                  );
                })}
              </div>

              <label className="custom-color">
                <span>สีที่กำหนดเอง</span>
                <span className="custom-color-right">
                  <span>{theme.custom.toUpperCase()}</span>
                  <input
                    type="color"
                    value={theme.custom}
                    onChange={(e) => handleCustomColor(e.target.value)}
                    aria-label="เลือกสีธีมเอง"
                  />
                </span>
              </label>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
