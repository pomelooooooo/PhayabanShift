import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AvatarConfig, MediaGalleryItem } from '../types';
import { KAWAII_AVATARS, resolveAvatarSrc } from '../data/avatars';

interface LoadingSplashProps {
  appReady: boolean;
  profileAvatar: AvatarConfig;
  avatarGallery: MediaGalleryItem[];
  onDone: () => void;
}

const AVATAR_GLOWS: Record<string, string> = {
  kitty: 'rgba(236, 125, 141, 0.48)',
  melody: 'rgba(238, 126, 173, 0.46)',
  cinnamo: 'rgba(108, 179, 240, 0.46)',
  kuromi: 'rgba(155, 123, 234, 0.46)',
  purin: 'rgba(222, 168, 86, 0.46)',
  keroppi: 'rgba(104, 196, 146, 0.46)',
};

// Matches the 1-cycle clockwise Pop-In -> Orbit -> Domino Catch-Up Cascade (~1.6s)
const MIN_SPLASH_MS = 1600;
const MAX_SPLASH_MS = 3000;
const REVEAL_DURATION_MS = 540;
const STAGGER_MS = 85;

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

  // Build 6 circular orbit dots from our Settings avatars (putting the user's selected/custom avatar first at 12 o'clock)
  const orbitAvatars = useMemo(() => {
    const activeSrc = resolveAvatarSrc(profileAvatar, avatarGallery);
    const presetIdx =
      profileAvatar?.type === 'preset'
        ? KAWAII_AVATARS.findIndex((a) => a.id === profileAvatar.value)
        : -1;

    const firstId = presetIdx >= 0 ? KAWAII_AVATARS[presetIdx].id : 'kitty';
    const others = KAWAII_AVATARS.filter((_, i) => i !== (presetIdx >= 0 ? presetIdx : 0));

    const ordered = [
      { id: firstId, img: activeSrc },
      ...others.map((a) => ({ id: a.id, img: a.img })),
    ].slice(0, 6);

    return ordered.map((av, idx) => ({
      idx,
      id: av.id,
      img: av.img,
      angleDeg: idx * 60,
      delayMs: idx * STAGGER_MS,
      glow: AVATAR_GLOWS[av.id] || 'rgba(236, 125, 141, 0.48)',
    }));
  }, [profileAvatar, avatarGallery]);

  const startReveal = () => {
    if (revealedRef.current) return;
    revealedRef.current = true;
    setPhase('revealing');
    const exitDelay = prefersReducedMotion ? 220 : REVEAL_DURATION_MS;
    window.setTimeout(onDone, exitDelay);
  };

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
        {/* Orbital Avatar Dots Loader (Jitter-inspired Pop-In -> Spin -> Domino Cascade) */}
        <div className="splash-orbit-stage">
          <div className="splash-orbit-halo" />
          <div className="splash-orbit-track" />

          {/* Center PhayabanShift App Icon */}
          <div className="splash-orbit-center">
            <img src="./icons/icon-192.png?v=7" alt="" draggable={false} />
          </div>

          <div className="splash-orbit-wheel">
            {orbitAvatars.map((av) => (
              <div
                key={`${av.idx}-${av.id}`}
                className="splash-orbit-arm"
                style={
                  {
                    '--orbit-ang': `${av.angleDeg}deg`,
                    '--orbit-delay': `${av.delayMs}ms`,
                    zIndex: av.idx + 1,
                  } as React.CSSProperties
                }
              >
                <div className="splash-orbit-surge">
                  <div className="splash-orbit-pos">
                    <div className="splash-orbit-upright-base">
                      <div className="splash-orbit-upright-wheel">
                        <div
                          className="splash-orbit-dot"
                          style={
                            {
                              '--splash-glow': av.glow,
                            } as React.CSSProperties
                          }
                        >
                          <img src={av.img} alt="" draggable={false} />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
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
