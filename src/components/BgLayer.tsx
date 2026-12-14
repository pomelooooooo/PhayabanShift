import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { BgConfig, MediaGalleryItem } from '../types';
import { BG_PRESETS } from '../data/themes';

export function resolveBgImageSrc(
  bg: BgConfig,
  wallpaperGallery: MediaGalleryItem[]
): string | null {
  if (!bg || bg.type === 'none' || !bg.value) return null;
  if (bg.type === 'gallery') {
    return wallpaperGallery.find((item) => item.id === bg.value)?.dataUrl || null;
  }
  if (bg.type === 'image') {
    return bg.value;
  }
  return null;
}

export function hasActiveBg(
  bg: BgConfig,
  wallpaperGallery: MediaGalleryItem[]
): boolean {
  if (!bg || bg.type === 'none' || !bg.value) return false;
  if (bg.type === 'preset') return Boolean(BG_PRESETS[bg.value]);
  return Boolean(resolveBgImageSrc(bg, wallpaperGallery));
}

export function getBgPosYDefault(position?: BgConfig['position']): number {
  if (position === 'top') return 0;
  if (position === 'bottom') return 100;
  return 50;
}

export interface BgLayerProps {
  bg: BgConfig;
  wallpaperGallery: MediaGalleryItem[];
  className?: string;
}

export const BgLayer: React.FC<BgLayerProps> = ({
  bg,
  wallpaperGallery,
  className = 'cal-bg-layer',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [natSize, setNatSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const imageSrc = useMemo(
    () => resolveBgImageSrc(bg, wallpaperGallery),
    [bg, wallpaperGallery]
  );
  const presetGradient = bg.type === 'preset' ? BG_PRESETS[bg.value] || '' : '';

  useEffect(() => {
    setNatSize({ w: 0, h: 0 });
  }, [imageSrc]);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      setBoxSize((prev) =>
        Math.abs(prev.w - rect.width) < 0.5 && Math.abs(prev.h - rect.height) < 0.5
          ? prev
          : { w: rect.width, h: rect.height }
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [imageSrc, presetGradient]);

  if (!imageSrc && !presetGradient) return null;

  const blurPx = Number(bg.blur) || 0;
  const rawOpacity = Number.isFinite(bg.opacity)
    ? bg.opacity > 1
      ? bg.opacity / 100
      : bg.opacity
    : 0.35;
  const opacity = Math.max(0.05, Math.min(1, rawOpacity));

  if (presetGradient) {
    return (
      <div
        ref={containerRef}
        className={className}
        aria-hidden="true"
        style={{
          backgroundImage: presetGradient,
          backgroundSize: 'cover',
          backgroundPosition: 'center center',
          opacity,
          filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
        }}
      />
    );
  }

  const fit = bg.fit === 'contain' ? 'contain' : 'cover';
  const scalePct = Number.isFinite(Number(bg.scale))
    ? Math.max(40, Math.min(250, Number(bg.scale)))
    : 100;
  const posX = Number.isFinite(Number(bg.posX))
    ? Math.max(0, Math.min(100, Number(bg.posX)))
    : 50;
  const posY = Number.isFinite(Number(bg.posY))
    ? Math.max(0, Math.min(100, Number(bg.posY)))
    : getBgPosYDefault(bg.position);

  let imgStyle: React.CSSProperties;
  if (boxSize.w > 0 && boxSize.h > 0 && natSize.w > 0 && natSize.h > 0) {
    const baseScale =
      fit === 'contain'
        ? Math.min(boxSize.w / natSize.w, boxSize.h / natSize.h)
        : Math.max(boxSize.w / natSize.w, boxSize.h / natSize.h);
    const bleed = blurPx > 0 && fit === 'cover' && scalePct >= 100 ? 1 + blurPx * 0.008 : 1;
    const totalScale = baseScale * (scalePct / 100) * bleed;
    const renderedW = natSize.w * totalScale;
    const renderedH = natSize.h * totalScale;
    const left = (boxSize.w - renderedW) * (posX / 100);
    const top = (boxSize.h - renderedH) * (posY / 100);

    imgStyle = {
      position: 'absolute',
      left: `${left}px`,
      top: `${top}px`,
      width: `${renderedW}px`,
      height: `${renderedH}px`,
      maxWidth: 'none',
      maxHeight: 'none',
      pointerEvents: 'none',
      userSelect: 'none',
    };
  } else {
    imgStyle = {
      width: '100%',
      height: '100%',
      objectFit: fit,
      objectPosition: `${posX}% ${posY}%`,
      transform: scalePct !== 100 ? `scale(${scalePct / 100})` : undefined,
      transformOrigin: `${posX}% ${posY}%`,
      pointerEvents: 'none',
      userSelect: 'none',
    };
  }

  return (
    <div
      ref={containerRef}
      className={className}
      aria-hidden="true"
      style={{
        opacity,
        filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
      }}
    >
      <img
        src={imageSrc!}
        alt=""
        draggable={false}
        className="bg-layer-img"
        style={imgStyle}
        onLoad={(e) => {
          const im = e.currentTarget;
          if (im.naturalWidth && im.naturalHeight) {
            setNatSize({ w: im.naturalWidth, h: im.naturalHeight });
          }
        }}
      />
    </div>
  );
};
