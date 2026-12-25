
import React, { useState, useCallback, useEffect } from 'react';
import ExitConfirmModal from './components/System/ExitConfirmModal';
import AppRouter from './router/AppRouter';
import WelcomeSplash from './components/System/WelcomeSplash';
import ImageSplash, { purgeBootSplashMemory } from './components/System/ImageSplash';
import { setSplashFullscreenMode } from './utils/styles/statusBar';
import { useLanguage } from './context/LanguageContext';
import RateUs from './components/System/RateUs';
import { useWakeLock } from './hooks/useWakeLock';
import { useBackButton } from './hooks/useBackButton';
import { App as CapacitorApp } from '@capacitor/app';
import { PrayerTimesProvider } from './context/PrayerTimesContext';
import { VoiceControlProvider, useVoiceControl } from './context/VoiceControlContext';
import MawlidNotification from './components/System/MawlidNotification';
import { useTheme, restoreHomeThemeDOMInstantly } from './context/ThemeContext';
import { normalizeArabic } from './utils/audio/voiceParser';
import { usePrayerTimes } from './context/PrayerTimesContext';
import { setupNotifications } from './utils/notifications/notifications';
import { setMainAppEntered, ensureNotificationPermission } from './utils/notifications/permissionHelper';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { Capacitor } from '@capacitor/core';
import { clearSearchCache } from './pages/GlobalSearch';
import IqamaAlertModal from './components/PrayerTimes/IqamaAlertModal';
import AdhanAlertModal from './components/PrayerTimes/AdhanAlertModal';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { APP_VERSION, REMOTE_VERSION_URL, GOOGLE_PLAY_URL } from './constants';
import UpdateNotificationModal from './components/System/UpdateNotificationModal';
import { recordAppLaunch, markPageAsSeen } from './utils/app/badgeManager';
import { recordAppVisit } from './utils/app/favoriteAppsManager';
import WirdAlertModal from './components/DailyWird/WirdAlertModal';
import { 
  WirdAlertData, 
  getActiveWirdProfile, 
  calculateWirdStatus, 
  getWirdDayRange, 
  getWirdTotalDays, 
  buildWirdNotificationContent, 
  checkAllWirdAlertsOnAppResume,
  markWirdAlertShownToday 
} from './services/dailyWirdNotificationService';
import { getPendingShortcutInfo, markNativeShortcutConsumed, updateNativeAlertsGroupSummary } from './utils/notifications/silentMode';
import ScrollToTopFAB from './components/System/ScrollToTopFAB';
import GlobalAppToast from './components/Common/GlobalAppToast';
import FloatingListenButton from './components/Listen/FloatingListenButton';
import { useListenQuranStore } from './hooks/useListenQuranStore';
import { isTourPreviewMode, getTourPreviewInitParams } from './utils/app/tourPreviewMode';
import { triggerAlertVibration } from './utils/app/vibrationHelper';
import { preloadQpcAndMadinahStartup } from './utils/quran/qpcMadinahData';
import { showGlobalAppToast } from './utils/notifications/appNotificationSettings';
import {
  recordSmartInterestForPage,
  SMART_ENGINE_CHANGED_EVENT,
  isSmartFeatureActive,
  getTopSmartInterests,
  getInterestLabel,
  getSmartBehaviorProfile,
  saveSmartBehaviorProfile,
} from './services/smartEngine/smartEngineService';

// --- Main App Component ---
function App() {
  const isTourPreview = React.useMemo(() => isTourPreviewMode(), []);
  const tourInit = React.useMemo(() => (isTourPreview ? getTourPreviewInitParams() : null), [isTourPreview]);
  const { theme, setHomeThemeVariant, setNightModeActive, setCurrentPage } = useTheme();
  const { setLanguage } = useLanguage();

  // Helper to normalize shortcut targets to application page IDs
  const normalizeShortcutTarget = useCallback((target: string): string => {
    if (!target) return 'home';
    let clean = target.toLowerCase().trim();
    if (clean.includes('quran')) return 'quran';
    if (clean.includes('prayer') || clean.includes('salah') || clean.includes('times')) return 'prayer-times';
    if (clean.includes('qibla')) return 'qibla';
    if (clean.includes('seerah')) return 'prophetic-seerah';
    if (clean.includes('miracle')) return 'divine-miracles';
    if (clean.includes('hisn') || clean.includes('azkar') || clean.includes('athkar')) return 'hisn-muslim';
    if (clean.includes('tasbeeh')) return 'tasbeeh';
    if (clean.includes('calendar')) return 'calendar';
    return clean;
  }, []);

  const lastHandledShortcutSeqRef = React.useRef<number>(0);

  // Synchronously check if launched directly from a launcher shortcut or deep link
  const initialShortcut = React.useMemo<{ target: string; seq: number; isColdStart: boolean } | null>(() => {
    try {
      const stored = localStorage.getItem('pending_shortcut_target');
      const storedSeqStr = localStorage.getItem('pending_shortcut_seq');
      const storedIsCold = localStorage.getItem('pending_shortcut_is_cold') === 'true';
      localStorage.removeItem('pending_shortcut_target');
      localStorage.removeItem('pending_shortcut_seq');
      localStorage.removeItem('pending_shortcut_is_cold');
      const storedSeq = storedSeqStr ? parseInt(storedSeqStr, 10) : 0;
      if (storedSeq > 0) {
        lastHandledShortcutSeqRef.current = storedSeq;
      }
      if (typeof window !== 'undefined' && (window as any).__pendingShortcut) {
        const rawPending = (window as any).__pendingShortcut;
        delete (window as any).__pendingShortcut;
        if (typeof rawPending === 'object' && rawPending !== null) {
          if (typeof rawPending.seq === 'number' && rawPending.seq > 0) {
            lastHandledShortcutSeqRef.current = rawPending.seq;
          }
          if (rawPending.target) {
            return {
              target: normalizeShortcutTarget(String(rawPending.target)),
              seq: typeof rawPending.seq === 'number' ? rawPending.seq : (storedSeq || 0),
              isColdStart: rawPending.coldStart !== false,
            };
          }
        } else if (typeof rawPending === 'string' && rawPending.trim()) {
          return {
            target: normalizeShortcutTarget(rawPending),
            seq: storedSeq || 0,
            isColdStart: storedIsCold || Capacitor.isNativePlatform(),
          };
        }
      }
      if (stored && stored.trim()) {
        return {
          target: normalizeShortcutTarget(stored),
          seq: storedSeq || 0,
          isColdStart: storedIsCold || Capacitor.isNativePlatform(),
        };
      }
    } catch (e) {}
    return null;
  }, [normalizeShortcutTarget]);

  const launchUrlHandledRef = React.useRef<boolean>(Boolean(initialShortcut));
  const pendingColdTargetRef = React.useRef<string | null>(
    initialShortcut && initialShortcut.isColdStart ? initialShortcut.target : null
  );
  const currentOrientationRef = React.useRef<'portrait' | 'landscape'>('portrait');

  const [splashStage, setSplashStage] = useState<'splash' | 'welcome' | 'app'>(() => {
    if (
      isTourPreview ||
      (initialShortcut && !initialShortcut.isColdStart) ||
      (typeof window !== 'undefined' && (window as any).__SKIP_BOOT_SPLASH__)
    ) {
      purgeBootSplashMemory();
      return 'app';
    }
    return 'splash';
  });
  const splashStageRef = React.useRef<'splash' | 'welcome' | 'app'>(splashStage);
  splashStageRef.current = splashStage;

  React.useLayoutEffect(() => {
    const isSplash = splashStage === 'splash';
    setSplashFullscreenMode(isSplash);
    if (!isSplash) {
      let cancelled = false;
      const rafId = window.requestAnimationFrame(() => {
        if (!cancelled) purgeBootSplashMemory();
      });
      return () => {
        cancelled = true;
        window.cancelAnimationFrame(rafId);
      };
    }
  }, [splashStage]);

  const [hasChosenInitialLanguage, setHasChosenInitialLanguage] = useState<boolean>(() => {
    if (isTourPreview) return true;
    try {
      return localStorage.getItem('has_selected_initial_language') === 'true';
    } catch (e) {
      return false;
    }
  });

  // Track app launch count for "جديد" badge and sync first-time preferences
  useEffect(() => {
    if (isTourPreview) return;
    recordAppLaunch();
    try {
      if (localStorage.getItem('home_layout_system') !== 'modern') {
        localStorage.setItem('home_layout_system', 'modern');
      }
      Preferences.get({ key: 'has_selected_initial_language' }).then(({ value }) => {
        if (value === 'true') {
          setHasChosenInitialLanguage(true);
          try {
            localStorage.setItem('has_selected_initial_language', 'true');
          } catch (e) {}
        }
      }).catch(() => {});
      Preferences.set({ key: 'home_layout_system', value: 'modern' }).catch(() => {});
    } catch (e) {}
  }, [isTourPreview]);

  const [history, setHistory] = useState<string[]>(() => {
    if (isTourPreview) {
      if (tourInit?.page && tourInit.page !== 'home') {
        return ['home', tourInit.page];
      }
      return ['home'];
    }
    // Clear any previous saved history/page so fresh app launch from icon always opens directly on the home page
    try {
      localStorage.removeItem('last_active_history');
      localStorage.removeItem('last_active_page');
    } catch (e) {}

    if (initialShortcut && !initialShortcut.isColdStart && initialShortcut.target !== 'home') {
      return ['home', initialShortcut.target];
    }
    return ['home'];
  });
  const [navParams, setNavParams] = useState<any>(null);
  const [tourRouteKey, setTourRouteKey] = useState(0);
  const [lastMenuPage, setLastMenuPage] = useState('home');
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  
  // --- Update Notification Logic ---
  const [updateInfo, setUpdateInfo] = useState<{ show: boolean; newVersion: string }>({ show: false, newVersion: '' });

  useEffect(() => {
    if (isTourPreview) return;
    const checkUpdate = async () => {
      if (!REMOTE_VERSION_URL || REMOTE_VERSION_URL.includes('your-server.com')) return;

      try {
        // إضافة timestamp للرابط لمنع التخزين المؤقت (Cache Busting)
        const cacheBuster = `t=${new Date().getTime()}`;
        const fullUrl = REMOTE_VERSION_URL.includes('?') 
          ? `${REMOTE_VERSION_URL}&${cacheBuster}` 
          : `${REMOTE_VERSION_URL}?${cacheBuster}`;

        const response = await fetch(fullUrl, { cache: 'no-store' });
        
        if (!response.ok) {
          console.warn('Update check: Server returned error', response.status);
          return;
        }
        
        const data = await response.json();
        const localVersion = APP_VERSION.trim();
        const remoteVersion = (data?.version || '').toString().trim();

        console.log(`Update check: Local [${localVersion}] Remote [${remoteVersion}]`);

        if (remoteVersion && remoteVersion !== localVersion) {
            console.log('Update found! Showing modal...');
            setUpdateInfo({ show: true, newVersion: remoteVersion });
        }
      } catch (error) {
        console.warn('Update check failed:', error);
      }
    };

    // فحص التحديث بعد ثانية واحدة من التشغيل
    const timeout = setTimeout(checkUpdate, 1000);
    return () => clearTimeout(timeout);
  }, [isTourPreview]);

  // Compute active page ID synchronously for 0ms delay theme synchronization
  const activePageId = React.useMemo(() => {
    const pageInHistory = history[history.length - 1];
    const prevInHistory = history.length >= 2 ? history[history.length - 2] : undefined;
    if (
      pageInHistory === 'search' &&
      (prevInHistory === 'quran' ||
        prevInHistory === 'quran-landscape' ||
        navParams?.from === 'quran' ||
        navParams?.from === 'quran-landscape' ||
        navParams?.fromSidebar)
    ) {
      const isLandscapeOrigin = prevInHistory === 'quran-landscape' || navParams?.from === 'quran-landscape';
      return isLandscapeOrigin ? 'quran_search_landscape' : 'quran_search';
    }
    return pageInHistory || 'home';
  }, [history, navParams]);

  // Synchronize current page ID in ThemeContext safely in useEffect
  React.useEffect(() => {
    if (activePageId === 'home' && !isTourPreview) {
      restoreHomeThemeDOMInstantly();
    }
    setCurrentPage(activePageId);
    if (activePageId && activePageId !== 'home' && !isTourPreview) {
      markPageAsSeen(activePageId);
    }
  }, [activePageId, setCurrentPage, isTourPreview]);

  useEffect(() => {
    if (!history.includes('search')) {
      clearSearchCache();
    }
    const currentPage = history[history.length - 1];
    if (currentPage === 'home') {
      setLastMenuPage(currentPage);
    }

    // --- Orientation Management (سلاسة وسرعة لحظية بدون تكرار أو تعليق) ---
    if (!isTourPreview && Capacitor.isNativePlatform()) {
      const targetOrientation = (currentPage === 'quran-landscape' || activePageId === 'quran_search_landscape') ? 'landscape' : 'portrait';
      if (currentOrientationRef.current !== targetOrientation) {
        currentOrientationRef.current = targetOrientation;
        ScreenOrientation.lock({ orientation: targetOrientation }).catch((e) => {
          console.warn('Orientation management failed:', e);
        });
      }
    }
  }, [history, activePageId, isTourPreview]);

  const handleNavigate = useCallback((pageId: string, params?: any) => {
    const rawPageId = pageId;
    // Normalize any legacy/alternative aliases to canonical page IDs
    const pageAliasMap: Record<string, string> = {
      'quran-search': 'search',
      'global-search': 'search',
      'athkar-salah': 'salah-adhkar',
      'adhkar': 'sabah-masaa',
      'athkar-sabah-massa': 'sabah-masaa',
      'roqya': 'others',
      'ruqyah': 'others',
      'asma-allah': 'asmaul-husna',
      'asmaa-allah': 'asmaul-husna',
      'seerah': 'prophetic-seerah',
      'hadith': 'nawawi',
      'misbaha': 'tasbeeh',
      'sebha': 'tasbeeh',
      'miracles': 'divine-miracles',
      'divine_miracles': 'divine-miracles',
    };
    pageId = pageAliasMap[pageId] || pageId;
    if (rawPageId === 'quran-search') {
      params = { ...(params || {}), from: params?.from || 'quran' };
    }
    if (rawPageId === 'quran-horizontal') {
      pageId = 'quran';
      params = { ...(params || {}), from: params?.from || 'modern_home', readingMode: 'madinah' };
      if (!isTourPreview) {
        markPageAsSeen('quran-horizontal');
        recordAppVisit('quran-horizontal');
        recordSmartInterestForPage('quran-horizontal');
      }
    }

    const validPages = [
      'home', 'quran', 'quran-landscape', 'salah-adhkar', 'calendar', 'listen', 'tasbeeh', 
      'hajj-umrah', 'hisn-muslim', 'prayer-times', 'monthly-prayer-times', 'prayer-calculation-settings', 'prayer-calculation', 'calculation-settings', 'qibla', 
      'sabah-masaa', 'adia', 'nawawi', 'calculators', 'voice-control', 'daily-wird', 'memorization',
      'memorization-session', 'memorization-studio',
      'phone-notifications', 'search', 'asmaul-husna', 'habit-tracker', 'others', 'islamic-sites',
      'prophetic-seerah', 'ten-promised', 'divine-miracles'
    ];

    if (pageId === 'phone-notifications') {
      setNavParams({ openModal: 'notification-settings-modal' });
      setHistory(['home', 'quran']);
      return;
    }

    if (pageId === 'settings') {
      setNavParams({ openModal: 'settings-modal' });
      setHistory(['home', 'quran']);
      return;
    }

    if (pageId === 'home') {
      if (!isTourPreview) {
        restoreHomeThemeDOMInstantly();
      }
      setHistory(['home']);
      setNavParams(null);
      return;
    }

    if (validPages.includes(pageId)) {
      if (pageId !== 'home' && !isTourPreview) {
        markPageAsSeen(pageId);
        recordAppVisit(pageId);
        recordSmartInterestForPage(pageId);
      }
      setNavParams(params || null);
      setHistory(prev => {
        const current = prev[prev.length - 1];
        if (current === pageId) return prev;


        // If navigating from Search, preserve Search in history stack so back button returns directly to Search with cached results
        if (current === 'search') {
          return [...prev, pageId];
        }

        // 2. Monthly Prayer Times & Prayer Calculation Settings inside Prayer Times
        if (pageId === 'monthly-prayer-times' || pageId === 'prayer-calculation-settings' || pageId === 'prayer-calculation' || pageId === 'calculation-settings') {
          const prayerIdx = prev.lastIndexOf('prayer-times');
          if (prayerIdx !== -1) {
            return [...prev.slice(0, prayerIdx + 1), pageId];
          }
          return ['home', 'prayer-times', pageId];
        }

        // 3. Quran Landscape
        if (pageId === 'quran-landscape') {
          const quranIdx = prev.lastIndexOf('quran');
          if (quranIdx !== -1) {
            return [...prev.slice(0, quranIdx + 1), pageId];
          }
          if (params?.isWird) {
            const wirdIdx = prev.lastIndexOf('daily-wird');
            if (wirdIdx !== -1) {
              return [...prev.slice(0, wirdIdx + 1), pageId];
            }
            return ['home', 'daily-wird', pageId];
          }
          if (params?.isMemorization || params?.isMemorizationMode || params?.memorizationSettings) {
            const memIdx = prev.lastIndexOf('memorization');
            if (memIdx !== -1) {
              return [...prev.slice(0, memIdx + 1), pageId];
            }
            return ['home', 'memorization', pageId];
          }
          return ['home', pageId];
        }

        // 4. Quran from Daily Wird or Memorization
        if (pageId === 'quran') {
          if (params?.isWird) {
            const wirdIdx = prev.lastIndexOf('daily-wird');
            if (wirdIdx !== -1) {
              return [...prev.slice(0, wirdIdx + 1), pageId];
            }
            return ['home', 'daily-wird', pageId];
          }
          if (params?.isMemorization || params?.isMemorizationMode || params?.memorizationSettings) {
            const memIdx = prev.lastIndexOf('memorization');
            if (memIdx !== -1) {
              return [...prev.slice(0, memIdx + 1), pageId];
            }
            return ['home', 'memorization', pageId];
          }
          return ['home', pageId];
        }

        // 5. Memorization Studio Session
        if (pageId === 'memorization-session' || pageId === 'memorization-studio') {
          const memIdx = prev.lastIndexOf('memorization');
          if (memIdx !== -1) {
            return [...prev.slice(0, memIdx + 1), pageId];
          }
          return ['home', 'memorization', pageId];
        }

        // 6. Daily Wird
        if (pageId === 'daily-wird') {
          return ['home', 'daily-wird'];
        }

        // 6. Search (Advanced Search) - Preserve origin page (Quran, etc.) so back button returns properly
        if (pageId === 'search') {
          const quranLandscapeIdx = prev.lastIndexOf('quran-landscape');
          if (quranLandscapeIdx !== -1 && (current === 'quran-landscape' || params?.from === 'quran-landscape')) {
            return [...prev.slice(0, quranLandscapeIdx + 1), pageId];
          }
          const quranIdx = prev.lastIndexOf('quran');
          if (quranIdx !== -1 && (current === 'quran' || params?.from === 'quran')) {
            return [...prev.slice(0, quranIdx + 1), pageId];
          }
          if (params?.from === 'quran-landscape') {
            return ['home', 'quran-landscape', pageId];
          }
          if (params?.from === 'quran') {
            return ['home', 'quran', pageId];
          }
          if (current && current !== 'home') {
            return [...prev, pageId];
          }
          return ['home', pageId];
        }

        return ['home', pageId];
      });
    } else {
      alert(`التنقل إلى قسم "${pageId}" قيد الإنشاء.`);
    }
  }, [isTourPreview]);

  useEffect(() => {
    if (isTourPreview) return;
    // Notification listeners only on mount (permission prompt & scheduling are deferred until entering Home Page)
    let actionListener: any = null;
    let receivedListener: any = null;
    if (Capacitor.isNativePlatform()) {
      // On native APK, notifications & alerts appear ONLY in the phone's top status bar.
      // Tapping a notification in the status bar navigates directly without opening any in-app alert modal.
      actionListener = LocalNotifications.addListener('localNotificationActionPerformed', (notificationAction) => {
        updateNativeAlertsGroupSummary();
        const extra = notificationAction.notification.extra;
        const page = extra?.page;
        const params = extra?.params;
        const type = extra?.type;
        if (type === 'daily-wird' || page === 'daily-wird') {
          handleNavigate('daily-wird');
        } else if (page) {
          handleNavigate(page, params);
        } else if (type === 'iqama') {
          handleNavigate('prayer-times');
        }
      });

      receivedListener = LocalNotifications.addListener('localNotificationReceived', (notification) => {
        updateNativeAlertsGroupSummary();
        const notifType = notification?.extra?.type;
        triggerAlertVibration(notifType === 'adhan' ? 'adhan' : 'alert');
      });
    }

    return () => {
      if (actionListener) {
        actionListener.then((l: any) => l.remove());
      }
      if (receivedListener) {
        receivedListener.then((l: any) => l.remove());
      }
    };
  }, [handleNavigate, isTourPreview]);

  const performUiClick = useCallback((label: string) => {
    const normalizedLabel = normalizeArabic(label);
    const elements = document.querySelectorAll('button, [role="button"], a, .clickable, .voice-target');
    for (const el of Array.from(elements)) {
      const htmlEl = el as HTMLElement;
      const text = normalizeArabic(htmlEl.innerText || htmlEl.getAttribute('aria-label') || htmlEl.title || '');
      if (text && text.includes(normalizedLabel)) {
        console.log('Voice Control - Simulating click on:', text);
        htmlEl.click();
        return true;
      }
    }
    return false;
  }, []);

  const navigateBack = useCallback(() => {
    setHistory(prev => {
      const current = prev[prev.length - 1];
      let nextHistory: string[];
      if (current === 'search') {
        const fromTarget = navParams?.from;
        const returnSidebar = navParams?.fromSidebar;
        if (returnSidebar) {
          setNavParams({ openSidebar: true, isWird: navParams?.isWird, readingMode: navParams?.readingMode });
        } else {
          setNavParams(null);
        }
        if ((fromTarget === 'quran' || fromTarget === 'quran-landscape') && !prev.includes(fromTarget)) {
          nextHistory = ['home', fromTarget];
        } else {
          nextHistory = prev.length > 1 ? prev.slice(0, -1) : prev;
        }
      } else {
        setNavParams(null);
        nextHistory = prev.length > 1 ? prev.slice(0, -1) : prev;
      }
      return nextHistory;
    });
  }, [navParams]);

  // --- Deep Linking from Android Widgets, Notifications & App Shortcuts ---
  useEffect(() => {
    if (isTourPreview) return;
    let isMounted = true;

    if (initialShortcut && initialShortcut.seq > 0) {
      markNativeShortcutConsumed(initialShortcut.seq);
    }

    const consumeAndNavigate = (target: string, seq?: number, isColdStart: boolean = false) => {
      if (!target) return;
      if (typeof seq === 'number' && seq > 0) {
        if (seq <= lastHandledShortcutSeqRef.current) {
          try {
            localStorage.removeItem('pending_shortcut_target');
            localStorage.removeItem('pending_shortcut_seq');
            localStorage.removeItem('pending_shortcut_is_cold');
            delete (window as any).__pendingShortcut;
          } catch (e) {}
          return;
        }
        lastHandledShortcutSeqRef.current = seq;
      }
      try {
        localStorage.removeItem('pending_shortcut_target');
        localStorage.removeItem('pending_shortcut_seq');
        localStorage.removeItem('pending_shortcut_is_cold');
        delete (window as any).__pendingShortcut;
        if (typeof window !== 'undefined' && window.location.hash) {
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }
      } catch (e) {}

      // Notify native Android that shortcut has been consumed so any pending runnables cancel
      markNativeShortcutConsumed(seq);

      const cleanTarget = normalizeShortcutTarget(target);

      // On Cold Start while startup splash/welcome screen is active:
      // Let the startup screen display first, then transition directly into cleanTarget!
      if (isColdStart && splashStageRef.current !== 'app') {
        console.log('[Shortcut] Queuing cold-start target until splash ends:', cleanTarget, 'seq:', seq);
        pendingColdTargetRef.current = cleanTarget;
        return;
      }

      console.log('[Shortcut] Navigating directly to target:', cleanTarget, 'seq:', seq, 'isColdStart:', isColdStart);
      pendingColdTargetRef.current = null;
      setShowExitConfirm(false);
      purgeBootSplashMemory();
      setSplashStage('app');
      handleNavigate(cleanTarget);
    };

    // Attach global handler directly to window for immediate execution from Android native code (onCreate / onNewIntent)
    (window as any).handleNativeShortcut = (target: string, seq?: number, isColdStart?: boolean) => {
      if (isMounted && target) {
        consumeAndNavigate(target, seq, Boolean(isColdStart));
        return 'handled';
      }
      return '';
    };

    const checkImmediateMemory = () => {
      try {
        const stored = localStorage.getItem('pending_shortcut_target');
        const storedSeqStr = localStorage.getItem('pending_shortcut_seq');
        const storedIsCold = localStorage.getItem('pending_shortcut_is_cold') === 'true';
        const storedSeq = storedSeqStr ? parseInt(storedSeqStr, 10) : 0;
        localStorage.removeItem('pending_shortcut_target');
        localStorage.removeItem('pending_shortcut_seq');
        localStorage.removeItem('pending_shortcut_is_cold');
        if (stored && stored.trim()) {
          consumeAndNavigate(stored.trim(), storedSeq > 0 ? storedSeq : undefined, storedIsCold);
        }
        const rawPending = (window as any).__pendingShortcut;
        if (rawPending) {
          delete (window as any).__pendingShortcut;
          if (typeof rawPending === 'object' && rawPending !== null && rawPending.target) {
            consumeAndNavigate(
              String(rawPending.target),
              typeof rawPending.seq === 'number' ? rawPending.seq : undefined,
              rawPending.coldStart !== false
            );
          } else if (typeof rawPending === 'string' && rawPending.trim()) {
            consumeAndNavigate(rawPending, undefined, storedIsCold);
          }
        }
      } catch (e) {}
    };

    const checkNativePendingShortcut = async () => {
      checkImmediateMemory();

      // Only check getLaunchUrl once during initial cold boot if not yet handled
      if (Capacitor.isNativePlatform() && !launchUrlHandledRef.current) {
        try {
          const launch = await CapacitorApp.getLaunchUrl();
          if (isMounted && launch && launch.url && !launchUrlHandledRef.current) {
            launchUrlHandledRef.current = true;
            consumeAndNavigate(launch.url, undefined, true);
          }
        } catch (e) {}
      }

      try {
        const info = await getPendingShortcutInfo();
        if (isMounted && info && info.target) {
          consumeAndNavigate(info.target, info.seq, info.isColdStart);
        }
      } catch (e) {}

      try {
        const { value } = await Preferences.get({ key: 'pending_shortcut_target' });
        if (isMounted && value && value.trim()) {
          const { value: coldVal } = await Preferences.get({ key: 'pending_shortcut_is_cold' }).catch(() => ({ value: 'true' }));
          await Preferences.remove({ key: 'pending_shortcut_target' }).catch(() => {});
          await Preferences.remove({ key: 'pending_shortcut_seq' }).catch(() => {});
          await Preferences.remove({ key: 'pending_shortcut_is_cold' }).catch(() => {});
          consumeAndNavigate(value.trim(), undefined, coldVal !== 'false');
        }
      } catch (e) {}
    };

    // 1. Initial check on mount
    checkNativePendingShortcut();
    const t1 = setTimeout(checkNativePendingShortcut, 150);

    // 2. Listen for fresh native shortcut events dispatched on cold start or onNewIntent
    const onNativeShortcut = (e: any) => {
      const target = e?.detail?.target;
      const seq = e?.detail?.seq;
      const isCold = Boolean(e?.detail?.coldStart);
      if (target) {
        consumeAndNavigate(target, typeof seq === 'number' ? seq : undefined, isCold);
      }
    };
    window.addEventListener('nativeShortcutTriggered', onNativeShortcut);

    // 3. Listen to appUrlOpen when a widget or deep link is tapped while app is running in background.
    // NOTE: We deliberately do NOT listen to appStateChange to trigger shortcuts.
    // Resuming from background (e.g. after minimizing the app to show phone screen) must always keep the user on their last opened page!
    let urlSub: any = null;
    if (Capacitor.isNativePlatform()) {
      urlSub = CapacitorApp.addListener('appUrlOpen', (data: any) => {
        if (data && data.url) {
          consumeAndNavigate(data.url, undefined, false);
        }
      });
    }

    return () => {
      isMounted = false;
      delete (window as any).handleNativeShortcut;
      clearTimeout(t1);
      window.removeEventListener('nativeShortcutTriggered', onNativeShortcut);
      if (urlSub) {
        urlSub.then((listener: any) => listener.remove()).catch(() => {});
      }
    };
  }, [handleNavigate, normalizeShortcutTarget, isTourPreview, initialShortcut]);

  // --- Interactive App Tour Preview Iframe Bridge ---
  useEffect(() => {
    if (!isTourPreview) return;

    const handleTourSyncMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || data.type !== 'TOUR_SYNC_STATE') return;

      if (data.language === 'ar' || data.language === 'en') {
        setLanguage(data.language);
      }
      if (typeof data.isNightMode === 'boolean') {
        setNightModeActive(data.isNightMode);
      }
      if (
        data.themeVariant === 'gold' ||
        data.themeVariant === 'sky' ||
        data.themeVariant === 'emerald' ||
        data.themeVariant === 'burgundy'
      ) {
        setHomeThemeVariant(data.themeVariant);
      }
      if (typeof data.page === 'string' && data.page) {
        setNavParams(data.navParams ?? null);
        setHistory(data.page === 'home' ? ['home'] : ['home', data.page]);
        setTourRouteKey((prev) => prev + 1);
      }
    };

    window.addEventListener('message', handleTourSyncMessage);
    try {
      window.parent?.postMessage({ type: 'TOUR_PREVIEW_READY' }, window.location.origin);
    } catch {}

    return () => {
      window.removeEventListener('message', handleTourSyncMessage);
    };
  }, [isTourPreview, setLanguage, setNightModeActive, setHomeThemeVariant]);

  const handleVoiceAction = useCallback((action: string, text: string, params?: any) => {
    console.log('Voice Action:', action, text, params);
    
    // 1. Handle Theme Change
    if (action === 'set_theme' && params?.theme) {
      if (page === 'quran' || page === 'quran-landscape') {
        window.dispatchEvent(new CustomEvent('voice-command', { detail: { action, text, params } }));
        return;
      } else {
        const t = params.theme;
        if (t === 'deep_black' || t === 'black_gold') {
          setNightModeActive(true);
        } else if (t === 'night_sky' || t === 'sky_mode') {
          setNightModeActive(false);
          setHomeThemeVariant('sky');
        } else if (t === 'green' || t === 'emerald_mode') {
          setNightModeActive(false);
          setHomeThemeVariant('emerald');
        } else if (t === 'maroon' || t === 'burgundy_mode') {
          setNightModeActive(false);
          setHomeThemeVariant('burgundy');
        } else {
          setNightModeActive(false);
          setHomeThemeVariant('gold');
        }
        return;
      }
    }

    // 2. Handle UI Click
    if (action === 'ui_click' && params?.label) {
      if (performUiClick(params.label)) return;
    }

    // 3. Global Navigation Actions
    if (action === 'go_home') {
      restoreHomeThemeDOMInstantly();
      setHistory(['home']);
    }
    else if (action === 'open_athkar' || (action === 'ui_click' && params?.label?.includes('اذكار'))) handleNavigate('sabah-masaa');
    else if (action === 'open_monthly_prayer_times') handleNavigate('monthly-prayer-times');
    else if (action === 'open_prayer_calc_settings') handleNavigate('prayer-calculation-settings');
    else if (action === 'open_prayer' || (action === 'ui_click' && params?.label?.includes('صلاه'))) handleNavigate('prayer-times');
    else if (action === 'open_qibla' || (action === 'ui_click' && params?.label?.includes('قبله'))) handleNavigate('qibla');
    else if (action === 'open_tasbeeh' || (action === 'ui_click' && (params?.label?.includes('مسبحه') || params?.label?.includes('سبحه')))) handleNavigate('tasbeeh');
    else if (action === 'open_nawawi' || (action === 'ui_click' && params?.label?.includes('اربعون'))) handleNavigate('nawawi');
    else if (action === 'open_calculators' || (action === 'ui_click' && params?.label?.includes('حاسبه'))) handleNavigate('calculators');
    else if (action === 'open_habit_tracker' || (action === 'ui_click' && (params?.label?.includes('مربي العبادات') || params?.label?.includes('متابع العبادات')))) handleNavigate('habit-tracker');
    else if (action === 'open_ruqyah' || (action === 'ui_click' && params?.label?.includes('رقيه'))) handleNavigate('others');
    else if (action === 'open_listen' || (action === 'ui_click' && params?.label?.includes('استماع'))) handleNavigate('listen');
    else if (action === 'open_adia' || (action === 'ui_click' && params?.label?.includes('ادعيه'))) handleNavigate('adia');
    else if (action === 'open_salah_adhkar' || (action === 'ui_click' && params?.label?.includes('اذكار الصلاه'))) handleNavigate('salah-adhkar');
    else if (action === 'open_hisn_muslim' || (action === 'ui_click' && (params?.label?.includes('حصن') || params?.label?.includes('حسن')))) handleNavigate('hisn-muslim');
    else if (action === 'open_calendar' || (action === 'ui_click' && params?.label?.includes('تقويم'))) handleNavigate('calendar');
    else if (action === 'open_hajj_umrah' || (action === 'ui_click' && params?.label?.includes('حج'))) handleNavigate('hajj-umrah');
    else if (action === 'open_asmaul_husna' || (action === 'ui_click' && params?.label?.includes('اسماء الله'))) handleNavigate('asmaul-husna');
    else if (action === 'open_islamic_sites' || (action === 'ui_click' && params?.label?.includes('مواقع'))) handleNavigate('islamic-sites');
    else if (action === 'open_seerah' || (action === 'ui_click' && params?.label?.includes('سيره'))) handleNavigate('prophetic-seerah');
    else if (action === 'open_ten_promised' || (action === 'ui_click' && params?.label?.includes('مبشرون'))) handleNavigate('ten-promised');
    else if (action === 'open_divine_miracles' || (action === 'ui_click' && params?.label?.includes('معجزات'))) handleNavigate('divine-miracles');
    else if (action === 'open_daily_wird' || (action === 'ui_click' && params?.label?.includes('ورد'))) handleNavigate('daily-wird');
    else if (action === 'open_memorization' || (action === 'ui_click' && params?.label?.includes('تحفيظ'))) handleNavigate('memorization');
    else if (action === 'open_quran_landscape') handleNavigate('quran-landscape');
    else if (action === 'open_quran' || (action === 'ui_click' && params?.label?.includes('مصحف'))) handleNavigate('quran');
    else if (action === 'open_voice_control' || (action === 'ui_click' && params?.label?.includes('تحكم صوتي'))) handleNavigate('voice-control');
    else if (action === 'set_orientation_horizontal' || action === 'set_orientation_vertical') {
      window.dispatchEvent(new CustomEvent('voice-command', { detail: { action, text, params } }));
    }
    else if (action === 'open_search' || (action === 'ui_click' && params?.label?.includes('بحث'))) {
      const currentActive = history[history.length - 1];
      if (currentActive === 'quran' || currentActive === 'quran-landscape') {
        const orient = currentActive === 'quran-landscape' ? 'h' : 'v';
        const isEnglish = localStorage.getItem('app_language') === 'en';
        const savedMode = isEnglish
          ? (localStorage.getItem(`quran_reading_mode_en_${orient}`) || localStorage.getItem(`last_reading_mode_${orient}`) || 'translation')
          : (localStorage.getItem(`quran_reading_mode_ar_${orient}`) || localStorage.getItem(`last_arabic_reading_mode_${orient}`) || localStorage.getItem(`last_reading_mode_${orient}`) || 'mushaf');
        handleNavigate('search', { from: currentActive, readingMode: savedMode });
      } else {
        handleNavigate('search');
      }
    }
    else if (action === 'open_settings' || (action === 'ui_click' && params?.label?.includes('اعدادات'))) window.dispatchEvent(new CustomEvent('voice-command', { detail: { action: 'open_settings' } }));
    else if (action === 'exit_app') setShowExitConfirm(true);
    else if (action === 'go_back') navigateBack();
    
    // 4. Quran Specific Actions (Forwarded to QuranReader via Event)
    else if (['next_page', 'prev_page', 'play_audio', 'stop_audio', 'quran_navigation', 'increase_font', 'decrease_font', 'change_theme', 'download_quran', 'download_tafsir', 'show_tafsir', 'open_multi_tafseer', 'open_bookmarks', 'go_to_page', 'go_to_juz', 'go_to_surah', 'go_to_ayah', 'set_font_size', 'contextual_number', 'download', 'cancel', 'ui_discovery', 'toggle_auto_scroll', 'pause_auto_scroll', 'stop_auto_scroll', 'close_modal', 'save_bookmark'].includes(action)) {
      setHistory(prev => {
        if (prev[prev.length - 1] === 'quran') {
          window.dispatchEvent(new CustomEvent('voice-command', { detail: { action, text, params } }));
          return prev;
        } else {
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent('voice-command', { detail: { action, text, params } }));
          }, 500);
          return [...prev, 'quran'];
        }
      });
    }
  }, [handleNavigate, setHomeThemeVariant, setNightModeActive, performUiClick, navigateBack, history]);

  const page = history[history.length - 1];

  const handleSplashEnded = useCallback(() => {
    let hasChosen = false;
    try {
      hasChosen = localStorage.getItem('has_selected_initial_language') === 'true';
    } catch (e) {}

    if (hasChosen || hasChosenInitialLanguage) {
      const deferredTarget = pendingColdTargetRef.current;
      if (deferredTarget) {
        pendingColdTargetRef.current = null;
        handleNavigate(deferredTarget);
      }
      setSplashStage('app');
    } else {
      setSplashStage('welcome');
    }
  }, [hasChosenInitialLanguage, handleNavigate]);

  return (
      <PrayerTimesProvider>
        <VoiceControlProvider onAction={handleVoiceAction}>
          {/* 1. محتوى التطبيق الرئيسي (التصميم الذكي الحديث): جاهز في الخلفية لانتقال فوري */}
          {splashStage === 'app' && (
            <AppContent 
              page={page} 
              history={history}
              navParams={navParams}
              showExitConfirm={showExitConfirm}
              handleNavigate={handleNavigate}
              navigateBack={navigateBack}
              setShowExitConfirm={setShowExitConfirm}
              updateInfo={updateInfo}
              setUpdateInfo={setUpdateInfo}
              isSplashActive={false}
              isTourPreview={isTourPreview}
              tourRouteKey={tourRouteKey}
            />
          )}

          {/* 2. صفحة اختيار اللغة: تظهر للمرة الأولى فقط عند تشغيل التطبيق لأول مرة ولا تظهر لاحقاً */}
          {!hasChosenInitialLanguage && splashStage === 'welcome' && (
            <WelcomeSplash
              onSelectLanguage={(lang) => {
                try {
                  localStorage.setItem('has_selected_initial_language', 'true');
                  localStorage.setItem('home_layout_system', 'modern');
                  Preferences.set({ key: 'has_selected_initial_language', value: 'true' }).catch(() => {});
                  Preferences.set({ key: 'home_layout_system', value: 'modern' }).catch(() => {});
                } catch (e) {}
                setHasChosenInitialLanguage(true);
                setLanguage(lang);
                const deferredTarget = pendingColdTargetRef.current;
                if (deferredTarget) {
                  pendingColdTargetRef.current = null;
                  handleNavigate(deferredTarget);
                }
                setSplashStage('app');
              }}
            />
          )}

          {/* 3. الشاشة الافتتاحية (الصورة المصممة): تظهر لحظياً عند التشغيل لمدة 3 ثوانٍ */}
          {splashStage === 'splash' && (
            <ImageSplash onEnded={handleSplashEnded} />
          )}
        </VoiceControlProvider>
      </PrayerTimesProvider>
  );
}


function AppContent({ 
  page, 
  history, 
  navParams,
  showExitConfirm, 
  handleNavigate, 
  navigateBack, 
  setShowExitConfirm,
  updateInfo,
  setUpdateInfo,
  isSplashActive = false,
  isTourPreview = false,
  tourRouteKey = 0,
}: any) {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const { setCurrentPage: setVoicePage } = useVoiceControl();
  const { theme } = useTheme();
  const { activeIqamaAlert, dismissIqamaAlert, activeAdhanAlert, dismissAdhanAlert } = usePrayerTimes();
  const [activeWirdAlert, setActiveWirdAlert] = useState<WirdAlertData | null>(null);

  // Trigger notification permission prompt & scheduling ONLY after entering the Main App / Home Page
  // (guarantees Splash screen and Language Selection screen appear cleanly without OS popup interruption)
  useEffect(() => {
    if (isTourPreview) return;
    let isMounted = true;
    const timer = window.setTimeout(async () => {
      if (!isMounted) return;
      setMainAppEntered(true);

      const granted = await ensureNotificationPermission(true);
      if (!isMounted) return;

      window.dispatchEvent(new CustomEvent('notification-permission-resolved', { detail: { granted } }));
      if (granted) {
        setupNotifications().catch(() => {});
      }
    }, 450);

    return () => {
      isMounted = false;
      window.clearTimeout(timer);
      setMainAppEntered(false);
    };
  }, [isTourPreview]);

  // Re-sync local notifications whenever Smart Engine settings/memory update
  useEffect(() => {
    if (isTourPreview || !Capacitor.isNativePlatform()) return;
    const handleSmartSync = () => {
      ensureNotificationPermission(false).then((ok) => {
        if (ok) setupNotifications().catch(() => {});
      });
    };
    window.addEventListener(SMART_ENGINE_CHANGED_EVENT, handleSmartSync);
    return () => {
      window.removeEventListener(SMART_ENGINE_CHANGED_EVENT, handleSmartSync);
    };
  }, [isTourPreview]);

  // Subtle once-per-day in-app highlight reflecting user's dominant spiritual interest
  useEffect(() => {
    if (isTourPreview || isSplashActive || page !== 'home') return;
    if (!isSmartFeatureActive('smartNotifications')) return;

    const timer = window.setTimeout(() => {
      try {
        const top = getTopSmartInterests(1)[0];
        if (!top || top.score < 3) return;
        const todayStr = new Date().toISOString().split('T')[0];
        const profile = getSmartBehaviorProfile();
        if (profile.lastInAppNudgeDate === todayStr) return;

        profile.lastInAppNudgeDate = todayStr;
        saveSmartBehaviorProfile(profile);
        const label = getInterestLabel(top.domain, isEn);
        showGlobalAppToast(
          isEn
            ? `✨ Your top interest: ${label}`
            : `✨ اهتمامك الأبرز اليوم: ${label}`
        );
      } catch {}
    }, 2200);

    return () => window.clearTimeout(timer);
  }, [isTourPreview, isSplashActive, page, isEn]);

  useEffect(() => {
    if (isTourPreview) {
      preloadQpcAndMadinahStartup([1, 2], { skipIdleAllPages: true });
      return;
    }
    const timer = window.setTimeout(() => {
      const priorityPages: number[] = [];
      try {
        const candidates = [
          localStorage.getItem('last_read_pos_madinah'),
          localStorage.getItem('last_pos_madinah_v'),
          localStorage.getItem('last_pos_madinah_h'),
          localStorage.getItem('last_read_ayah_global'),
        ];
        for (let i = 0; i < candidates.length; i++) {
          const raw = candidates[i];
          if (!raw) continue;
          const parsed = JSON.parse(raw);
          const p = Number(parsed?.page);
          if (p >= 1 && p <= 604) {
            priorityPages.push(p, p - 1, p + 1);
            break;
          }
        }
      } catch (e) {}
      preloadQpcAndMadinahStartup(priorityPages, { skipIdleAllPages: true });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [isTourPreview]);

  useEffect(() => {
    // Only listen for in-app modal alert on web/browser (never in native APK or tour preview)
    if (isTourPreview || Capacitor.isNativePlatform()) return;

    const handleWirdAlertEvent = (e: any) => {
      const detail = e.detail;
      if (detail) {
        if (detail.title && detail.startPage !== undefined) {
          setActiveWirdAlert(detail);
          return;
        }
        const profile = getActiveWirdProfile();
        if (profile) {
          const status = calculateWirdStatus(profile);
          const dayNum = detail.dayNumber || status.targetDayNumber;
          const range = getWirdDayRange(dayNum, profile);
          const missed = detail.missedCount !== undefined ? detail.missedCount : status.missedDaysCount;
          const content = buildWirdNotificationContent(profile, dayNum, missed);
          setActiveWirdAlert({
            profileId: profile.id,
            profileName: profile.name,
            currentDay: dayNum,
            totalDays: getWirdTotalDays(profile),
            startPage: range.start,
            endPage: range.end,
            missedDaysCount: missed,
            title: detail.title || content.title,
            message: detail.message || detail.body || content.body,
            soundFileName: 'chime.mp3'
          });
        }
      }
    };

    window.addEventListener('show-wird-alert', handleWirdAlertEvent);
    return () => window.removeEventListener('show-wird-alert', handleWirdAlertEvent);
  }, [isTourPreview]);

  // Check on app launch/resume for uncompleted wird alerts (browser/web only, never in native APK or tour preview)
  // Emits active user first, followed by each additional unread user 10 seconds apart.
  useEffect(() => {
    if (isTourPreview || Capacitor.isNativePlatform()) return;

    const scheduledTimers: number[] = [];
    const startTimer = window.setTimeout(() => {
      const alerts = checkAllWirdAlertsOnAppResume();
      alerts.forEach((alertData, idx) => {
        const showTimer = window.setTimeout(() => {
          setActiveWirdAlert(prev => {
            if (prev?.profileId && prev.profileId !== alertData.profileId) {
              markWirdAlertShownToday(prev.profileId);
            }
            return alertData;
          });
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            try {
              new Notification(alertData.title, {
                body: alertData.message,
                icon: '/icon.png',
                tag: `daily_wird_${alertData.profileId}_${new Date().toISOString().split('T')[0]}`
              });
            } catch (e) {}
          }
        }, idx * 10000);
        scheduledTimers.push(showTimer);
      });
    }, 2500);

    return () => {
      window.clearTimeout(startTimer);
      scheduledTimers.forEach(t => window.clearTimeout(t));
    };
  }, [isTourPreview]);

  useEffect(() => {
    setVoicePage(page);
    useListenQuranStore.getState().setAppPage(page);
  }, [page, setVoicePage]);

  useWakeLock();

  useBackButton({
    history,
    showExitConfirm,
    navigateBack,
    setShowExitConfirm,
    disabled: isTourPreview,
  });

  const [isLandscape, setIsLandscape] = useState(window.innerWidth > window.innerHeight);


  useEffect(() => {
    const handleResize = () => {
      setIsLandscape(window.innerWidth > window.innerHeight);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleConfirmExit = () => {
    useListenQuranStore.getState().endSessionOnAppClose();
    CapacitorApp.exitApp();
  };

  return (
    <div className="relative min-h-[100dvh]">
      <AppRouter 
        key={isTourPreview ? `tour-${page}-${tourRouteKey}` : undefined}
        page={page} 
        onBack={navigateBack} 
        onNavigate={handleNavigate} 
        navParams={
          page === 'search' &&
          history.length >= 2 &&
          (history[history.length - 2] === 'quran' || history[history.length - 2] === 'quran-landscape') &&
          !navParams?.from
            ? { ...(navParams || {}), from: history[history.length - 2] }
            : navParams
        }
      />

      {!isTourPreview && showExitConfirm && (
          <ExitConfirmModal
              isOpen={showExitConfirm}
              onConfirm={handleConfirmExit}
              onClose={() => setShowExitConfirm(false)}
              isLandscape={isLandscape}
          />
      )}

      {!isTourPreview && updateInfo?.show && (
          <UpdateNotificationModal 
              isOpen={updateInfo.show}
              onClose={() => setUpdateInfo({ ...updateInfo, show: false })}
              newVersion={updateInfo.newVersion}
              updateUrl={GOOGLE_PLAY_URL}
              isLandscape={isLandscape}
          />
      )}
      
      {!isTourPreview && <RateUs />}
      {!isTourPreview && !Capacitor.isNativePlatform() && <MawlidNotification />}

      {!isTourPreview && !Capacitor.isNativePlatform() && activeAdhanAlert && (
        <AdhanAlertModal
          alert={activeAdhanAlert}
          onDismiss={dismissAdhanAlert}
        />
      )}

      {!isTourPreview && !Capacitor.isNativePlatform() && activeIqamaAlert && (
        <IqamaAlertModal
          alert={activeIqamaAlert}
          onDismiss={dismissIqamaAlert}
        />
      )}

      {!isTourPreview && !Capacitor.isNativePlatform() && activeWirdAlert && (
        <WirdAlertModal
          alert={activeWirdAlert}
          onDismiss={() => {
            if (activeWirdAlert?.profileId) {
              markWirdAlertShownToday(activeWirdAlert.profileId);
            }
            setActiveWirdAlert(null);
          }}
          onStartReading={(startPage, mode = 'mushaf') => {
            const chosenMushaf = activeWirdAlert?.readingMushaf || 'vertical';
            if (activeWirdAlert?.profileId) {
              markWirdAlertShownToday(activeWirdAlert.profileId);
            }
            setActiveWirdAlert(null);
            if (chosenMushaf === 'landscape') {
              handleNavigate('quran-landscape', {
                page: startPage,
                isWird: true,
                ...(mode === 'translation' ? { readingMode: 'translation' } : {})
              });
            } else if (chosenMushaf === 'horizontal') {
              handleNavigate('quran', { page: startPage, isWird: true, readingMode: 'madinah' });
            } else {
              handleNavigate('quran', { page: startPage, isWird: true, readingMode: mode });
            }
          }}
          onOpenDailyWird={() => {
            if (activeWirdAlert?.profileId) {
              markWirdAlertShownToday(activeWirdAlert.profileId);
            }
            setActiveWirdAlert(null);
            handleNavigate('daily-wird');
          }}
        />
      )}

      <ScrollToTopFAB 
        currentPage={history[history.length - 1]} 
        isSplashActive={isSplashActive}
      />
      <FloatingListenButton isSplashActive={isSplashActive} />
      <GlobalAppToast />
    </div>
  );
}

export default App;
