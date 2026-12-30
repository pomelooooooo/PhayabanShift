import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Briefcase,
  Crop,
  Image as ImageIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Moon,
  Move,
  Palette,
  Sun,
  Trash2,
  Upload,
  User,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  BgConfig,
  BgFitMode,
  BgPosition,
  MediaGalleryItem,
  ThemeConfig,
  ThemePresetId,
  UserProfile,
} from '../types';
import { BG_PRESETS, THEME_PRESETS } from '../data/themes';
import { KAWAII_AVATARS, resolveAvatarSrc } from '../data/avatars';
import { BgLayer, getBgPosYDefault, hasActiveBg } from './BgLayer';

export interface ThemeCustomizeViewProps {
  onBack: () => void;
  theme: ThemeConfig;
  onThemeChange: (next: ThemeConfig) => void;
  profile: UserProfile;
  avatarGallery: MediaGalleryItem[];
  onProfileChange: (next: UserProfile) => void;
  onUploadAvatars: (files: FileList | File[]) => void;
  onAdjustAvatar: () => void;
  onDeleteAvatar: (id: string) => void;
  bg: BgConfig;
  wallpaperGallery: MediaGalleryItem[];
  onBgChange: (next: BgConfig) => void;
  onUploadWallpapers: (files: FileList | File[]) => void;
  onAdjustWallpaper: () => void;
  onDeleteWallpaper: (id: string) => void;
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

export const ThemeCustomizeView: React.FC<ThemeCustomizeViewProps> = ({
  onBack,
  theme,
  onThemeChange,
  profile,
  avatarGallery,
  onProfileChange,
  onUploadAvatars,
  onAdjustAvatar,
  onDeleteAvatar,
  bg,
  wallpaperGallery,
  onBgChange,
  onUploadWallpapers,
  onAdjustWallpaper,
  onDeleteWallpaper,
}) => {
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

  const handleDropBg = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingBg(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadWallpapers(e.dataTransfer.files);
    }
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

  const activeThemeName =
    theme.preset === 'custom'
      ? `สีเอง (${theme.custom.toUpperCase()})`
      : THEME_PRESETS.find((t) => t.id === theme.preset)?.name || 'Peach Milk';

  return (
    <section className="v5-customize-page view-enter" aria-label="ปรับแต่งธีม Avatar และพื้นหลัง">
      {/* Sticky Sub-view Header — stays visible while scrolling so Back is always 1 tap away */}
      <div className="v5-subview-header glass-card">
        <div className="v5-subview-left">
          <button
            type="button"
            className="btn btn-soft btn-sm v5-back-pill"
            onClick={onBack}
            aria-label="กลับไปหน้าตั้งค่า"
            title="กลับไปหน้าตั้งค่า"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>กลับ</span>
          </button>
          <div className="v5-subview-heading">
            <h2 className="v5-subview-title">ธีม Avatar และพื้นหลัง</h2>
            <p className="card-sub">บันทึกอัตโนมัติทันที · สวยคมชัดทั้งโหมดสว่างและมืด</p>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() =>
            onThemeChange({ ...theme, mode: theme.mode === 'dark' ? 'light' : 'dark' })
          }
        >
          {theme.mode === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          <span>{theme.mode === 'dark' ? 'โหมดสว่าง' : 'โหมดมืด'}</span>
        </button>
      </div>

      {/* Card 1: 6 Pastel Themes + Custom WCAG Color */}
      <article className="side-card glass-card">
        <div className="card-head">
          <div className="card-title-row">
            <Palette size={16} className="accent-icon" />
            <h3 className="card-title">ธีมสีพาสเทล</h3>
          </div>
          <span className="v5-modal-badge">{activeThemeName}</span>
        </div>

        <div className="v5-theme-pill-grid">
          {THEME_PRESETS.map((p) => {
            const active = theme.preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                className={`v5-theme-pill-btn${active ? ' active' : ''}`}
                onClick={() =>
                  onThemeChange({ ...theme, preset: p.id as Exclude<ThemePresetId, 'custom'> })
                }
              >
                <span className="v5-theme-swatch" style={{ background: p.swatch }} />
                <span>{p.name}</span>
              </button>
            );
          })}
        </div>

        <label className="custom-color" style={{ marginTop: 4 }}>
          <span>หรือกำหนดสีธีมเอง (คำนวณคอนทราสต์ WCAG อัตโนมัติ)</span>
          <span className="custom-color-right">
            <span>{theme.custom.toUpperCase()}</span>
            <input
              type="color"
              value={theme.custom}
              onChange={(e) =>
                onThemeChange({ ...theme, preset: 'custom', custom: e.target.value })
              }
              aria-label="เลือกสีธีมเอง"
            />
          </span>
        </label>
      </article>

      {/* Card 2: Kawaii Avatar Studio + Profile Info (Name / Ward / Position) */}
      <article className="side-card glass-card">
        <div className="avatar-studio">
          <div className="avatar-studio-left">
            <span className="avatar-circle avatar-lg">
              <img src={currentAvatarSrc} alt="รูปโปรไฟล์ปัจจุบัน" className="avatar-img" />
            </span>
            <div className="avatar-studio-actions">
              <span className="card-sub">เลือกตัวละครพาสเทล 6 แบบ หรืออัปโหลดรูปตัวเอง</span>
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

          <div className="v5-avatar-circle-grid" role="group" aria-label="อวาตาร์พาสเทลเริ่มต้น">
            {KAWAII_AVATARS.map((av) => {
              const active =
                profile.avatar?.type === 'preset' && profile.avatar?.value === av.id;
              return (
                <button
                  key={av.id}
                  type="button"
                  className={`v5-avatar-circle-btn${active ? ' active' : ''}`}
                  title={av.name}
                  aria-label={av.name}
                  aria-pressed={active}
                  onClick={() =>
                    onProfileChange({
                      ...profile,
                      avatar: { type: 'preset', value: av.id },
                    })
                  }
                >
                  <img src={av.img} alt={av.name} />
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

        {/* Personal Identity Fields */}
        <div className="v5-profile-fields">
          <div className="field field-full-sm">
            <label htmlFor="profName">ชื่อที่แสดง / ชื่อเล่น</label>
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
          <div className="field">
            <label htmlFor="profWard">หอผู้ป่วย / วอร์ดหลัก</label>
            <div className="input-group">
              <span className="input-adorn" aria-hidden="true">
                <MapPin size={14} />
              </span>
              <input
                id="profWard"
                type="text"
                className="input-group-control"
                placeholder="เช่น ICU 2, ER"
                value={profile.ward}
                onChange={(e) => onProfileChange({ ...profile, ward: e.target.value })}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="profPosition">ตำแหน่ง</label>
            <div className="input-group">
              <span className="input-adorn" aria-hidden="true">
                <Briefcase size={14} />
              </span>
              <input
                id="profPosition"
                type="text"
                className="input-group-control"
                placeholder="เช่น พยาบาลวิชาชีพ"
                value={profile.position || ''}
                onChange={(e) => onProfileChange({ ...profile, position: e.target.value })}
              />
            </div>
          </div>
        </div>
      </article>

      {/* Card 3: Background Studio */}
      <article className="side-card glass-card">
        <div className="card-head">
          <div className="card-title-row">
            <ImageIcon size={16} className="accent-icon" />
            <h3 className="card-title">Background Studio (พื้นหลังปฏิทิน)</h3>
          </div>
          <span className="card-sub">อัปโหลด ย่อ–ขยาย หรือเลือกจากคลัง</span>
        </div>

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
            <button type="button" className="btn-ghost" onClick={onAdjustWallpaper}>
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
              <Trash2 size={14} aria-hidden="true" />
              <span>ล้างพื้นหลัง</span>
            </button>
          )}
        </div>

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
                    onClick={() => onBgChange({ ...bg, type: 'gallery', value: item.id })}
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
                    item.id !== 'none' ? { background: BG_PRESETS[item.id] } : undefined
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
                  onClick={() => onBgChange({ ...bg, scale: Math.max(40, bgScalePct - 10) })}
                  aria-label="ย่อรูปพื้นหลัง"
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
                  onChange={(e) => onBgChange({ ...bg, scale: Number(e.target.value) })}
                />
                <button
                  type="button"
                  className="btn-icon img-adjust-step-btn"
                  onClick={() => onBgChange({ ...bg, scale: Math.min(250, bgScalePct + 10) })}
                  aria-label="ขยายรูปพื้นหลัง"
                >
                  <ZoomIn size={14} />
                </button>
              </div>
            </div>
          </>
        )}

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
            style={
              {
                '--range-pct': `${Math.max(0, Math.min(100, ((bg.opacity - 5) / 80) * 100))}%`,
              } as React.CSSProperties
            }
            onChange={(e) => onBgChange({ ...bg, opacity: Number(e.target.value) })}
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
            style={
              {
                '--range-pct': `${Math.max(0, Math.min(100, (bg.blur / 14) * 100))}%`,
              } as React.CSSProperties
            }
            onChange={(e) => onBgChange({ ...bg, blur: Number(e.target.value) })}
          />
        </div>
      </article>
    </section>
  );
};
