import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getCurrentSplashImage } from '../../utils/styles/splashThemeHelper';
import { setSplashFullscreenMode } from '../../utils/styles/statusBar';

const SPLASH_DURATION_MS = 3000;

interface ImageSplashProps {
  onEnded: () => void;
}

/**
 * Purges the initial HTML boot splash overlay and releases image bitmap buffers
 * from memory synchronously to guarantee zero white/black flashes on transition.
 */
export function purgeBootSplashMemory(): void {
  if (typeof document === 'undefined') return;
  try {
    setSplashFullscreenMode(false);
    document.documentElement.classList.remove(
      'splash-theme-gold',
      'splash-theme-night',
      'splash-theme-sky',
      'splash-theme-emerald',
      'splash-theme-burgundy',
      'splash-native-transparent'
    );
    document.documentElement.style.removeProperty('--app-splash-bg');
    let isNight = false;
    try {
      isNight =
        localStorage.getItem('night_mode_active_modern') === 'true' ||
        localStorage.getItem('night_mode_active') === 'true';
    } catch {}
    const bg = isNight ? '#000000' : '#FFFFFF';
    document.documentElement.style.setProperty('--app-surface-bg', bg);
    document.body.style.backgroundColor = bg;
    document.documentElement.style.backgroundColor = bg;
    const bootEl = document.getElementById('initial-boot-splash');
    if (bootEl) {
      const imgs = bootEl.querySelectorAll('img');
      imgs.forEach((img) => {
        try {
          img.src = '';
          img.removeAttribute('src');
        } catch {}
      });
      bootEl.remove();
    }
  } catch {}
}

const ImageSplash: React.FC<ImageSplashProps> = ({ onEnded }) => {
  const hasEndedRef = useRef(false);
  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;

  const heroImgRef = useRef<HTMLImageElement>(null);

  // If index.html already painted #initial-boot-splash at t=0ms, keep using it directly
  // without stacking a duplicate layer; otherwise render the identical fallback overlay.
  const [hasNativeBootDom] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    const bootEl = document.getElementById('initial-boot-splash');
    return Boolean(bootEl && bootEl.style.display !== 'none');
  });

  useEffect(() => {
    // 1. Pre-decode WelcomeSplash assets & purge any legacy splash.mp4 cache entries
    try {
      const preloadIcon = new Image();
      preloadIcon.decoding = 'sync';
      preloadIcon.src = '/app_icon.png';
      if (typeof preloadIcon.decode === 'function') {
        preloadIcon.decode().catch(() => {});
      }

      if (typeof window !== 'undefined' && 'caches' in window) {
        window.caches
          .keys()
          .then((names) => {
            names.forEach((name) => {
              window.caches
                .open(name)
                .then((cache) => {
                  cache.delete('/splash.mp4').catch(() => {});
                })
                .catch(() => {});
            });
          })
          .catch(() => {});
      }
    } catch {}
  }, []);

  useLayoutEffect(() => {
    setSplashFullscreenMode(true);

    const now = Date.now();
    const rawStart =
      typeof window !== 'undefined' && typeof (window as any).__SPLASH_START_TS__ === 'number'
        ? (window as any).__SPLASH_START_TS__
        : now;

    // Ensure exact 3,000ms total splash visibility from initial instant launch paint
    const elapsed = Math.max(0, now - rawStart);
    const remainingMs = Math.max(0, SPLASH_DURATION_MS - elapsed);

    const finishSplash = () => {
      if (hasEndedRef.current) return;
      hasEndedRef.current = true;

      // Release React-rendered image buffers if fallback was used
      if (heroImgRef.current) {
        heroImgRef.current.src = '';
        heroImgRef.current.removeAttribute('src');
      }

      // Transition React state first so WelcomeSplash or AppContent paints underneath
      // before App.tsx's post-paint purge removes #initial-boot-splash with zero flash.
      onEndedRef.current();
    };

    if (remainingMs === 0) {
      finishSplash();
      return;
    }

    const timerId = window.setTimeout(finishSplash, remainingMs);

    return () => {
      window.clearTimeout(timerId);
    };
  }, []);

  const [splashSrc] = useState<string>(() => getCurrentSplashImage());

  if (hasNativeBootDom) {
    return null;
  }

  return (
    <div
      id="app-image-splash"
      className="app-splash-overlay"
      aria-hidden="true"
    >
      <img
        ref={heroImgRef}
        className="app-splash-fullscreen-img"
        src={splashSrc}
        alt="Ahmed&Laila - Mushaf Ahmed & Laila"
        decoding="sync"
        loading="eager"
        draggable={false}
      />
    </div>
  );
};

export default ImageSplash;
