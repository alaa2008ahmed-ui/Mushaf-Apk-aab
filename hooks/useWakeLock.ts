import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { KeepAwake } from '@capacitor-community/keep-awake';

const activeWakeTokens = new Set<string>();
let webWakeLock: any = null;
let webRequestInFlight: Promise<void> | null = null;
let listenersAttached = false;
let nativeAuditTimer: number | null = null;
let appStateListener: { remove: () => Promise<void> } | null = null;
let appResumeListener: { remove: () => Promise<void> } | null = null;
let isNativeKeepAwakeActive = false;

const isCapacitorNative = (): boolean => {
  try {
    if (Capacitor.isNativePlatform()) return true;
  } catch {
    // ignore
  }
  return Boolean((window as any).Capacitor?.isNativePlatform?.());
};

const isCordovaNative = (): boolean =>
  Boolean((window as any).cordova && (window as any).cordova.platformId !== 'browser');

const releaseWebWakeLock = async () => {
  const sentinel = webWakeLock;
  webWakeLock = null;
  if (sentinel) {
    try {
      await sentinel.release();
    } catch {
      // ignore
    }
  }
};

const requestWebWakeLock = async () => {
  if (activeWakeTokens.size === 0) return;
  if (typeof document === 'undefined' || document.visibilityState !== 'visible') return;
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
  if (webWakeLock && !webWakeLock.released) return;

  if (webRequestInFlight) {
    return webRequestInFlight;
  }

  webRequestInFlight = (async () => {
    try {
      const sentinel = await (navigator as any).wakeLock.request('screen');
      if (activeWakeTokens.size === 0) {
        sentinel?.release?.().catch(() => {});
        return;
      }
      webWakeLock = sentinel;
      if (sentinel && typeof sentinel.addEventListener === 'function') {
        sentinel.addEventListener(
          'release',
          () => {
            if (webWakeLock === sentinel) {
              webWakeLock = null;
            }
            if (
              activeWakeTokens.size > 0 &&
              typeof document !== 'undefined' &&
              document.visibilityState === 'visible'
            ) {
              void requestWebWakeLock();
            }
          },
          { once: true }
        );
      }
    } catch {
      // Browser may require user gesture or block temporarily; gesture/visibility listeners will retry.
    } finally {
      webRequestInFlight = null;
    }
  })();

  return webRequestInFlight;
};

const requestNativeWakeLock = async () => {
  if (activeWakeTokens.size === 0) return;
  if (isCapacitorNative()) {
    try {
      await KeepAwake.keepAwake();
      isNativeKeepAwakeActive = true;
    } catch {
      isNativeKeepAwakeActive = false;
      void requestWebWakeLock();
    }
    return;
  }

  if (isCordovaNative()) {
    const win = window as any;
    if (win.plugins?.insomnia?.keepAwake) {
      win.plugins.insomnia.keepAwake(
        () => {
          isNativeKeepAwakeActive = true;
        },
        () => {
          isNativeKeepAwakeActive = false;
          void requestWebWakeLock();
        }
      );
      return;
    }
  }

  await requestWebWakeLock();
};

const handleWakeCheckEvent = () => {
  if (activeWakeTokens.size === 0) return;
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
  void requestNativeWakeLock();
  if (!isCapacitorNative() || !isNativeKeepAwakeActive) {
    void requestWebWakeLock();
  }
};

const attachWakeListeners = () => {
  if (listenersAttached || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  listenersAttached = true;

  document.addEventListener('visibilitychange', handleWakeCheckEvent);
  document.addEventListener('fullscreenchange', handleWakeCheckEvent);
  window.addEventListener('focus', handleWakeCheckEvent);
  window.addEventListener('pageshow', handleWakeCheckEvent);
  window.addEventListener('orientationchange', handleWakeCheckEvent);
  window.addEventListener('pointerdown', handleWakeCheckEvent, { passive: true });
  window.addEventListener('touchstart', handleWakeCheckEvent, { passive: true });

  if (isCapacitorNative()) {
    try {
      Promise.resolve(
        CapacitorApp.addListener('appStateChange', ({ isActive }) => {
          if (isActive && activeWakeTokens.size > 0) {
            void KeepAwake.keepAwake().catch(() => {});
          }
        })
      )
        .then((handle) => {
          if (activeWakeTokens.size === 0) {
            void handle.remove().catch(() => {});
          } else {
            appStateListener = handle;
          }
        })
        .catch(() => {});
    } catch {
      // ignore
    }

    try {
      Promise.resolve(
        CapacitorApp.addListener('resume', () => {
          if (activeWakeTokens.size > 0) {
            void KeepAwake.keepAwake().catch(() => {});
          }
        })
      )
        .then((handle) => {
          if (activeWakeTokens.size === 0) {
            void handle.remove().catch(() => {});
          } else {
            appResumeListener = handle;
          }
        })
        .catch(() => {});
    } catch {
      // ignore
    }

    nativeAuditTimer = window.setInterval(() => {
      if (activeWakeTokens.size === 0) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      KeepAwake.isKeptAwake()
        .then((res) => {
          if (!res?.isKeptAwake && activeWakeTokens.size > 0) {
            return KeepAwake.keepAwake();
          }
        })
        .catch(() => {
          void KeepAwake.keepAwake().catch(() => {});
        });
    }, 10000);
  } else if (isCordovaNative()) {
    document.addEventListener('deviceready', handleWakeCheckEvent, false);
  }
};

const detachWakeListeners = () => {
  if (!listenersAttached || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  listenersAttached = false;

  document.removeEventListener('visibilitychange', handleWakeCheckEvent);
  document.removeEventListener('fullscreenchange', handleWakeCheckEvent);
  window.removeEventListener('focus', handleWakeCheckEvent);
  window.removeEventListener('pageshow', handleWakeCheckEvent);
  window.removeEventListener('orientationchange', handleWakeCheckEvent);
  window.removeEventListener('pointerdown', handleWakeCheckEvent);
  window.removeEventListener('touchstart', handleWakeCheckEvent);
  document.removeEventListener('deviceready', handleWakeCheckEvent, false);

  if (nativeAuditTimer !== null) {
    window.clearInterval(nativeAuditTimer);
    nativeAuditTimer = null;
  }
  if (appStateListener) {
    void appStateListener.remove().catch(() => {});
    appStateListener = null;
  }
  if (appResumeListener) {
    void appResumeListener.remove().catch(() => {});
    appResumeListener = null;
  }
};

export function acquireScreenWakeLock(token: string) {
  activeWakeTokens.add(token);
  attachWakeListeners();
  void requestNativeWakeLock();
}

export function releaseScreenWakeLock(token: string) {
  activeWakeTokens.delete(token);
  if (activeWakeTokens.size > 0) return;

  detachWakeListeners();
  isNativeKeepAwakeActive = false;
  void releaseWebWakeLock();

  if (isCapacitorNative()) {
    KeepAwake.allowSleep().catch(() => {});
  } else if (isCordovaNative()) {
    const win = window as any;
    if (win.plugins?.insomnia?.allowSleepAgain) {
      win.plugins.insomnia.allowSleepAgain(
        () => {},
        () => {}
      );
    }
  }
}

export function reassertScreenWakeLock() {
  if (activeWakeTokens.size === 0) return;
  void requestNativeWakeLock();
  if (!isCapacitorNative() || !isNativeKeepAwakeActive) {
    void requestWebWakeLock();
  }
}

export function useKeepScreenAwake(active: boolean, token: string) {
  useEffect(() => {
    if (!active) return;
    acquireScreenWakeLock(token);
    return () => {
      releaseScreenWakeLock(token);
    };
  }, [active, token]);
}

export function useWakeLock() {
  useKeepScreenAwake(true, 'app-root');
}
