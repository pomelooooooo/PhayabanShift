import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { Eye, EyeOff, Maximize2, Minimize2, RotateCcw, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { AvatarAdjustState, BgFitMode } from '../types';

export interface WallpaperAdjustResult {
  fit: BgFitMode;
  scale: number;
  posX: number;
  posY: number;
  rotation: number;
}

export interface ImageAdjustModalProps {
  isOpen: boolean;
  mode: 'wallpaper' | 'avatar';
  imageSrc: string;
  title?: string;
  initialWallpaper?: Partial<WallpaperAdjustResult>;
  initialAvatar?: Partial<AvatarAdjustState>;
  onClose: () => void;
  onSaveWallpaper?: (result: WallpaperAdjustResult) => void;
  onSaveAvatar?: (result: AvatarAdjustState) => void;
}

interface Pt {
  x: number;
  y: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export const ImageAdjustModal: React.FC<ImageAdjustModalProps> = ({
  isOpen,
  mode,
  imageSrc,
  title,
  initialWallpaper,
  initialAvatar,
  onClose,
  onSaveWallpaper,
  onSaveAvatar,
}) => {
  const isAvatar = mode === 'avatar';
  const minScale = isAvatar ? 50 : 40;
  const maxScale = isAvatar ? 300 : 250;

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );
  const dragControls = useDragControls();

  const [scalePct, setScalePct] = useState<number>(100);
  const [fit, setFit] = useState<BgFitMode>('cover');
  const [posX, setPosX] = useState<number>(50);
  const [posY, setPosY] = useState<number>(50);
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [rotation, setRotation] = useState<number>(0);
  const [showSampleGrid, setShowSampleGrid] = useState<boolean>(true);

  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 320, h: 220 });
  const [natSize, setNatSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const pointersRef = useRef<Map<number, Pt>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);
  const lastTapRef = useRef<number>(0);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    if (isAvatar) {
      setScalePct(
        clamp(Math.round((initialAvatar?.scale ?? 1) * 100), minScale, maxScale)
      );
      setOffsetX(clamp(initialAvatar?.offsetX ?? 0, -0.9, 0.9));
      setOffsetY(clamp(initialAvatar?.offsetY ?? 0, -0.9, 0.9));
      setRotation(((initialAvatar?.rotation ?? 0) % 360 + 360) % 360);
    } else {
      setFit(initialWallpaper?.fit === 'contain' ? 'contain' : 'cover');
      setScalePct(clamp(Math.round(initialWallpaper?.scale ?? 100), minScale, maxScale));
      setPosX(clamp(initialWallpaper?.posX ?? 50, 0, 100));
      setPosY(clamp(initialWallpaper?.posY ?? 50, 0, 100));
      setRotation(((initialWallpaper?.rotation ?? 0) % 360 + 360) % 360);
    }
    pointersRef.current.clear();
    pinchStartRef.current = null;
  }, [isOpen, isAvatar, imageSrc, initialAvatar, initialWallpaper, minScale, maxScale]);

  useEffect(() => {
    setNatSize({ w: 0, h: 0 });
  }, [imageSrc]);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!isOpen || !el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setStageSize({ w: r.width, h: r.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const metrics = useMemo(() => {
    const boxW = stageSize.w || 320;
    const boxH = stageSize.h || (isAvatar ? 280 : 210);
    const swap = rotation === 90 || rotation === 270;
    const effW = (swap ? natSize.h : natSize.w) || boxW;
    const effH = (swap ? natSize.w : natSize.h) || boxH;

    const baseScale = isAvatar
      ? Math.max(boxW / effW, boxH / effH)
      : fit === 'contain'
        ? Math.min(boxW / effW, boxH / effH)
        : Math.max(boxW / effW, boxH / effH);

    const totalScale = baseScale * (scalePct / 100);
    const renderedW = effW * totalScale;
    const renderedH = effH * totalScale;
    const rawW = (natSize.w || boxW) * totalScale;
    const rawH = (natSize.h || boxH) * totalScale;

    return { boxW, boxH, renderedW, renderedH, rawW, rawH };
  }, [stageSize, natSize, rotation, isAvatar, fit, scalePct]);

  const handleReset = () => {
    setScalePct(100);
    setFit('cover');
    setPosX(50);
    setPosY(50);
    setOffsetX(0);
    setOffsetY(0);
    setRotation(0);
  };

  const handleToggleDoubleZoom = () => {
    setScalePct((prev) => (prev > 115 ? 100 : Math.min(maxScale, 160)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        handleToggleDoubleZoom();
        lastTapRef.current = 0;
      } else {
        lastTapRef.current = now;
      }
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist: Math.max(1, dist), scale: scalePct };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prevPt = pointersRef.current.get(e.pointerId);
    if (!prevPt) return;

    const nextPt = { x: e.clientX, y: e.clientY };
    pointersRef.current.set(e.pointerId, nextPt);

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const ratio = dist / pinchStartRef.current.dist;
      setScalePct(clamp(Math.round(pinchStartRef.current.scale * ratio), minScale, maxScale));
      return;
    }

    if (pointersRef.current.size === 1) {
      const dx = nextPt.x - prevPt.x;
      const dy = nextPt.y - prevPt.y;
      if (isAvatar) {
        setOffsetX((ox) => clamp(ox + dx / metrics.boxW, -0.9, 0.9));
        setOffsetY((oy) => clamp(oy + dy / metrics.boxH, -0.9, 0.9));
      } else {
        const slackX = metrics.boxW - metrics.renderedW;
        const slackY = metrics.boxH - metrics.renderedH;
        if (Math.abs(slackX) > 2) {
          setPosX((px) => clamp(px + (dx / slackX) * 100, 0, 100));
        }
        if (Math.abs(slackY) > 2) {
          setPosY((py) => clamp(py + (dy / slackY) * 100, 0, 100));
        }
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 8 : -8;
    setScalePct((prev) => clamp(prev + delta, minScale, maxScale));
  };

  const handleSave = useCallback(() => {
    if (isAvatar) {
      onSaveAvatar?.({
        scale: scalePct / 100,
        offsetX,
        offsetY,
        rotation,
      });
    } else {
      onSaveWallpaper?.({
        fit,
        scale: scalePct,
        posX: Math.round(posX * 10) / 10,
        posY: Math.round(posY * 10) / 10,
        rotation,
      });
    }
  }, [isAvatar, onSaveAvatar, onSaveWallpaper, scalePct, offsetX, offsetY, rotation, fit, posX, posY]);

  const imgPositionStyle: React.CSSProperties = useMemo(() => {
    const cx = isAvatar
      ? metrics.boxW / 2 + offsetX * metrics.boxW
      : (metrics.boxW - metrics.renderedW) * (posX / 100) + metrics.renderedW / 2;
    const cy = isAvatar
      ? metrics.boxH / 2 + offsetY * metrics.boxH
      : (metrics.boxH - metrics.renderedH) * (posY / 100) + metrics.renderedH / 2;

    return {
      position: 'absolute',
      left: `${cx}px`,
      top: `${cy}px`,
      width: `${metrics.rawW}px`,
      height: `${metrics.rawH}px`,
      maxWidth: 'none',
      maxHeight: 'none',
      transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
      pointerEvents: 'none',
      userSelect: 'none',
    };
  }, [isAvatar, metrics, offsetX, offsetY, posX, posY, rotation]);

  const pctRange = ((scalePct - minScale) / (maxScale - minScale)) * 100;

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="img-adjust-backdrop"
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={title || (isAvatar ? 'ปรับขนาดรูปโปรไฟล์' : 'ปรับขนาดรูปพื้นหลัง')}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.16, ease: 'easeOut' } }}
          exit={{ opacity: 0, transition: { duration: 0.16, ease: 'easeIn' } }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className="modal-sheet glass-modal img-adjust-modal"
            initial={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.95, y: 12 }}
            animate={
              isMobile
                ? { y: 0, transition: { type: 'spring', stiffness: 420, damping: 36, mass: 0.85 } }
                : { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', stiffness: 440, damping: 34, mass: 0.8 } }
            }
            exit={
              isMobile
                ? { y: '100%', transition: { duration: 0.18, ease: [0.32, 0.72, 0, 1] } }
                : { opacity: 0, scale: 0.96, y: 8, transition: { duration: 0.16, ease: [0.32, 0.72, 0, 1] } }
            }
            drag={isMobile ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.45 }}
            onDragEnd={(_, info) => {
              if (isMobile && (info.offset.y > 90 || info.velocity.y > 420)) {
                onClose();
              }
            }}
          >
            <div
              className="modal-sheet-handle-area"
              onPointerDown={(e) => {
                if (isMobile) dragControls.start(e);
              }}
            >
              <div className="modal-grab-handle" aria-hidden="true" />
            </div>

            <div className="modal-head">
              <div
                className="modal-head-drag-zone"
                onPointerDown={(e) => {
                  if (isMobile) dragControls.start(e);
                }}
              >
                <h3>{title || (isAvatar ? 'ปรับขนาดรูปโปรไฟล์' : 'ปรับขนาดและตำแหน่งพื้นหลัง')}</h3>
                <p className="modal-sub">
                  ลากเพื่อจัดตำแหน่ง · ถ่าง 2 นิ้วหรือเลื่อนลูกกลิ้งเพื่อย่อ–ขยาย
                </p>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={onClose}
                aria-label="ปิดหน้าต่าง"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body img-adjust-body">
              <div
                ref={stageRef}
                className={`img-adjust-stage${isAvatar ? ' is-avatar' : ' is-wallpaper'}`}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onWheel={handleWheel}
              >
                {imageSrc && (
                  <img
                    src={imageSrc}
                    alt=""
                    draggable={false}
                    style={imgPositionStyle}
                    onLoad={(e) => {
                      const im = e.currentTarget;
                      if (im.naturalWidth && im.naturalHeight) {
                        setNatSize({ w: im.naturalWidth, h: im.naturalHeight });
                      }
                    }}
                  />
                )}

                {isAvatar ? (
                  <div className="img-adjust-avatar-mask" aria-hidden="true">
                    <div className="img-adjust-avatar-ring" />
                  </div>
                ) : (
                  showSampleGrid && (
                    <div className="img-adjust-cal-overlay" aria-hidden="true">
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
                    </div>
                  )
                )}
              </div>

              {/* Zoom Slider Row */}
              <div className="slider-group">
                <div className="slider-head">
                  <span>ขนาดรูป (ย่อ / ขยาย)</span>
                  <span className="slider-badge">{scalePct}%</span>
                </div>
                <div className="img-adjust-zoom-row">
                  <button
                    type="button"
                    className="btn-icon img-adjust-step-btn"
                    onClick={() => setScalePct((s) => clamp(s - 10, minScale, maxScale))}
                    aria-label="ย่อรูป"
                    title="ย่อรูป"
                  >
                    <ZoomOut size={15} />
                  </button>
                  <input
                    type="range"
                    className="slider-input"
                    min={minScale}
                    max={maxScale}
                    value={scalePct}
                    aria-label="ปรับขนาดรูปภาพ"
                    style={{ '--range-pct': `${clamp(pctRange, 0, 100)}%` } as React.CSSProperties}
                    onChange={(e) => setScalePct(Number(e.target.value))}
                  />
                  <button
                    type="button"
                    className="btn-icon img-adjust-step-btn"
                    onClick={() => setScalePct((s) => clamp(s + 10, minScale, maxScale))}
                    aria-label="ขยายรูป"
                    title="ขยายรูป"
                  >
                    <ZoomIn size={15} />
                  </button>
                </div>
              </div>

              {/* Tools Row */}
              <div className="img-adjust-tools">
                {!isAvatar && (
                  <div className="bg-fit-segmented" role="group" aria-label="โหมดการแสดงภาพ">
                    <button
                      type="button"
                      className={`bg-pos-btn${fit === 'cover' ? ' active' : ''}`}
                      onClick={() => setFit('cover')}
                    >
                      {fit === 'cover' && (
                        <span className="bg-pos-pill" aria-hidden="true" />
                      )}
                      <Maximize2 size={12} />
                      <span>เต็มกรอบ</span>
                    </button>
                    <button
                      type="button"
                      className={`bg-pos-btn${fit === 'contain' ? ' active' : ''}`}
                      onClick={() => setFit('contain')}
                    >
                      {fit === 'contain' && (
                        <span className="bg-pos-pill" aria-hidden="true" />
                      )}
                      <Minimize2 size={12} />
                      <span>พอดีรูป</span>
                    </button>
                  </div>
                )}

                <div className="img-adjust-action-btns">
                  {!isAvatar && (
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => setShowSampleGrid((v) => !v)}
                      title="ซ่อน/แสดงตัวอย่างช่องเวร"
                    >
                      {showSampleGrid ? <EyeOff size={13} /> : <Eye size={13} />}
                      <span>{showSampleGrid ? 'ซ่อนตาราง' : 'ดูตาราง'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                  >
                    <RotateCw size={13} />
                    <span>หมุน 90°</span>
                  </button>
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={handleReset}
                  >
                    <RotateCcw size={13} />
                    <span>รีเซ็ต</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="modal-footer img-adjust-footer">
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                ยกเลิก
              </button>
              <button type="button" className="btn btn-primary" onClick={handleSave}>
                บันทึกขนาดรูป
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
