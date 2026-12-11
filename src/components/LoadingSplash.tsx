import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AvatarConfig, MediaGalleryItem } from '../types';
import { KAWAII_AVATARS, resolveAvatarSrc } from '../data/avatars';

interface LoadingSplashProps {
  appReady: boolean;
  profileAvatar: AvatarConfig;
  avatarGallery: MediaGalleryItem[];
  onDone: () => void;
}

interface ArcSlotConfig {
  slotIndex: number;
  z: number;
  delayMs: number;
  baseY: string;
  restRot: string;
  tiltA: string;
  tiltB: string;
}

const ARC_SLOTS: ArcSlotConfig[] = [
  { slotIndex: 0, z: 1, delayMs: 0, baseY: '2px', restRot: '-5deg', tiltA: '-8deg', tiltB: '6deg' },
  { slotIndex: 1, z: 2, delayMs: 80, baseY: '-2px', restRot: '-3deg', tiltA: '5deg', tiltB: '-7deg' },
  { slotIndex: 2, z: 4, delayMs: 160, baseY: '-6px', restRot: '-2deg', tiltA: '-6deg', tiltB: '7deg' },
  { slotIndex: 3, z: 3, delayMs: 240, baseY: '-5px', restRot: '2deg', tiltA: '6deg', tiltB: '-7deg' },
  { slotIndex: 4, z: 2, delayMs: 320, baseY: '-2px', restRot: '3deg', tiltA: '-5deg', tiltB: '7deg' },
  { slotIndex: 5, z: 1, delayMs: 400, baseY: '2px', restRot: '5deg', tiltA: '7deg', tiltB: '-6deg' },
];

const AVATAR_GLOWS: Record<string, string> = {
  kitty: 'rgba(236, 125, 141, 0.52)',
  melody: 'rgba(238, 126, 173, 0.50)',
  cinnamo: 'rgba(108, 179, 240, 0.48)',
  kuromi: 'rgba(155, 123, 234, 0.48)',
  purin: 'rgba(222, 168, 86, 0.48)',
  keroppi: 'rgba(104, 196, 146, 0.48)',
};

const MIN_SPLASH_MS = 1500;
const MAX_SPLASH_MS = 2800;
const REVEAL_DURATION_MS = 540;

export const LoadingSplash: React.FC<LoadingSplashProps> = ({
  appReady,
  profileAvatar,
  avatarGallery,
  onDone,
}) => {
  const [phase, setPhase] = useState<'playing' | 'revealing'>('playing');
  const [minElapsed, setMinElapsed] = useState<boolean>(false);
  const revealedRef = useRef<boolean>(false);

  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const supportsPropertyMask = useMemo(() => {
    if (typeof CSS === 'undefined') return false;
    return typeof CSS.registerProperty === 'function';
  }, []);

  // Order the 6 Settings avatars so the user's active avatar sits in the Center Hero slot (index 2).
  const arcAvatars = useMemo(() => {
    const activeSrc = resolveAvatarSrc(profileAvatar, avatarGallery);
    const presetIdx =
      profileAvatar?.type === 'preset'
        ? KAWAII_AVATARS.findIndex((a) => a.id === profileAvatar.value)
        : -1;

    const others = KAWAII_AVATARS.filter((_, i) => i !== (presetIdx >= 0 ? presetIdx : 0));
    const heroItem =
      presetIdx >= 0
        ? { id: KAWAII_AVATARS[presetIdx].id, img: activeSrc }
        : { id: 'kitty', img: activeSrc };

    // Arrange symmetrically: [outerL, midL, HERO, midR, outerR, farR] -> 6 slots
    const ordered = [
      others[4] || KAWAII_AVATARS[5],
      others[1] || KAWAII_AVATARS[2],
      heroItem,
      others[0] || KAWAII_AVATARS[1],
      others[2] || KAWAII_AVATARS[3],
      others[3] || KAWAII_AVATARS[4],
    ];

    return ordered.map((av, idx) => ({
      ...ARC_SLOTS[idx],
      id: av.id,
      img: av.img,
      glow: AVATAR_GLOWS[av.id] || 'rgba(236, 125, 141, 0.5)',
    }));
  }, [profileAvatar, avatarGallery]);

  const startReveal = () => {
    if (revealedRef.current) return;
    revealedRef.current = true;
    setPhase('revealing');
    const exitDelay = prefersReducedMotion ? 220 : REVEAL_DURATION_MS;
    window.setTimeout(onDone, exitDelay);
  };

  // Minimum 950ms animation window + 2200ms safety cap
  useEffect(() => {
    if (prefersReducedMotion) {
      const quickTimer = window.setTimeout(startReveal, 240);
      return () => window.clearTimeout(quickTimer);
    }

    const minTimer = window.setTimeout(() => setMinElapsed(true), MIN_SPLASH_MS);
    const maxTimer = window.setTimeout(startReveal, MAX_SPLASH_MS);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, [prefersReducedMotion]);

  // Trigger circular reveal as soon as both minimum splash time and app data are ready
  useEffect(() => {
    if (minElapsed && appReady) {
      startReveal();
    }
  }, [minElapsed, appReady]);

  const revealClass =
    phase === 'revealing'
      ? prefersReducedMotion
        ? 'splash-fade-out'
        : supportsPropertyMask
          ? 'splash-reveal-open'
          : 'splash-reveal-close'
      : '';

  return (
    <>
      <div
        className={`loading-splash${revealClass ? ` ${revealClass}` : ''}`}
        onClick={startReveal}
        role="presentation"
        aria-hidden="true"
      >
        {/* App Icon + Circular Loading Ring (Zero Text) */}
        <div className="splash-app-loader">
          <svg className="splash-loader-svg" viewBox="0 0 88 88">
            <circle
              cx="44"
              cy="44"
              r="40"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              opacity="0.12"
            />
            <circle
              className="splash-loader-arc"
              cx="44"
              cy="44"
              r="40"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray="251.3"
              strokeDashoffset="182"
            />
          </svg>
          <div className="splash-app-icon">
            <img src="./icons/icon-192.png" alt="" draggable={false} />
          </div>
        </div>

        {/* Layered Curved Arc of the 6 Real Settings Avatars */}
        <div className="splash-arc-stage">
          <svg
            className="splash-spark splash-spark-left"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z"
              fill="#f59eb2"
            />
          </svg>
          <svg
            className="splash-spark splash-spark-center"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
              fill="#ff8fab"
            />
          </svg>
          <svg
            className="splash-spark splash-spark-right"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z"
              fill="#a88bfa"
            />
          </svg>

          <div className="splash-arc-row">
            {arcAvatars.map((av) => (
              <div
                key={`${av.slotIndex}-${av.id}`}
                className={`splash-av-slot splash-slot-${av.slotIndex}`}
                style={{ zIndex: av.z }}
              >
                <div
                  className="splash-av-actor"
                  style={
                    {
                      '--splash-delay': `${av.delayMs}ms`,
                      '--splash-base-y': av.baseY,
                      '--splash-rest-rot': av.restRot,
                      '--splash-tilt-a': av.tiltA,
                      '--splash-tilt-b': av.tiltB,
                    } as React.CSSProperties
                  }
                >
                  <div
                    className="splash-av-medallion"
                    style={
                      {
                        '--splash-glow': av.glow,
                        '--splash-delay': `${av.delayMs}ms`,
                      } as React.CSSProperties
                    }
                  >
                    <img src={av.img} alt="" draggable={false} />
                  </div>
                </div>
                <div
                  className="splash-av-shadow"
                  style={
                    {
                      '--splash-delay': `${av.delayMs}ms`,
                    } as React.CSSProperties
                  }
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Dual-layer Portal Ring synced with Circular Iris Open */}
      {phase === 'revealing' && !prefersReducedMotion && supportsPropertyMask && (
        <>
          <div className="splash-portal-outer" aria-hidden="true" />
          <div className="splash-portal-inner" aria-hidden="true" />
        </>
      )}
    </>
  );
};
