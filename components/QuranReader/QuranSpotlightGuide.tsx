import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  Menu,
  BookOpen,
  Compass,
  Headphones,
  Type,
  Sparkles,
  ZoomIn,
  Share2,
  Bookmark,
  Play,
  Home,
  Palette,
  Settings,
  Download,
  Search,
  Check,
  ChevronRight,
  ChevronLeft,
  X,
  HelpCircle,
  Bell
} from 'lucide-react';
import { QuranGuideStep } from './quranGuideSteps';
import { useTheme } from '../../context/ThemeContext';
import { isDarkQuranTheme } from './constants';
import { resolveQuranModalPalette } from './modalThemeUtils';

interface QuranSpotlightGuideProps {
  guideKey: string;
  steps: QuranGuideStep[];
  isOpen: boolean;
  onClose: () => void;
  isEn?: boolean;
  onStepChange?: (stepIndex: number, step: QuranGuideStep) => void;
  currentTheme?: any;
  isMadinahMode?: boolean;
  forceModalPalette?: boolean;
}

export const getQuranGuideSeen = (_guideKey: string): boolean => {
  return true; // Guides never open automatically on first launch; they only work when pressing the guide button
};

export const setQuranGuideSeen = (guideKey: string): void => {
  try {
    localStorage.setItem(`quran_guide_seen_${guideKey}`, 'true');
  } catch (e) {}
};

export const resetQuranGuides = (): void => {
  try {
    const keys = [
      'main_reader',
      'madinah_reader',
      'sidebar_menu',
      'sidebar_menu_v2',
      'madinah_sidebar_menu_v2',
      'surah_juz_modal',
      'surah_juz_modal_v2',
      'bookmarks_modal',
      'ayah_action_menu'
    ];
    keys.forEach(k => localStorage.removeItem(`quran_guide_seen_${k}`));
  } catch (e) {}
};

const renderStepIcon = (type?: string, size = 18, flat = false) => {
  const iconProps = { size, className: flat ? 'text-white' : 'text-white drop-shadow-sm' };
  switch (type) {
    case 'menu':
      return <Menu {...iconProps} />;
    case 'book':
      return <BookOpen {...iconProps} />;
    case 'page':
    case 'compass':
      return <Compass {...iconProps} />;
    case 'audio':
    case 'headphones':
      return <Headphones {...iconProps} />;
    case 'text':
    case 'type':
      return <Type {...iconProps} />;
    case 'zoom':
      return <ZoomIn {...iconProps} />;
    case 'share':
      return <Share2 {...iconProps} />;
    case 'bookmark':
      return <Bookmark {...iconProps} />;
    case 'scroll':
    case 'play':
      return <Play {...iconProps} />;
    case 'home':
      return <Home {...iconProps} />;
    case 'theme':
      return <Palette {...iconProps} />;
    case 'settings':
      return <Settings {...iconProps} />;
    case 'download':
      return <Download {...iconProps} />;
    case 'search':
      return <Search {...iconProps} />;
    case 'sajdah':
      return <Compass {...iconProps} />;
    case 'bell':
    case 'notification':
      return <Bell {...iconProps} />;
    case 'star':
    case 'sparkles':
      return <Sparkles {...iconProps} />;
    case 'info':
      return <HelpCircle {...iconProps} />;
    default:
      return <BookOpen {...iconProps} />;
  }
};

export const QuranSpotlightGuide: React.FC<QuranSpotlightGuideProps> = ({
  guideKey,
  steps,
  isOpen,
  onClose,
  isEn = false,
  onStepChange,
  currentTheme,
  isMadinahMode: _isMadinahMode,
  forceModalPalette: _forceModalPalette = false,
}) => {
  const { theme: appTheme, isNightMode, themeKey } = useTheme();
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [rectState, setRectState] = useState<{
    stepId: string;
    rect: DOMRect | null;
    cardHeight: number;
    ready: boolean;
  }>({ stepId: '', rect: null, cardHeight: 0, ready: false });
  const guideRootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const measuredHeightSyncedForStepRef = useRef<string | null>(null);

  const getContainerMetrics = useCallback(() => {
    const winW = typeof window !== 'undefined' ? window.innerWidth : 380;
    const winH = typeof window !== 'undefined' ? window.innerHeight : 700;
    const rootEl = guideRootRef.current;

    if (!rootEl) {
      return {
        localWidth: winW,
        localHeight: winH,
        isRotated90: false,
        rootRect: new DOMRect(0, 0, winW, winH),
      };
    }

    const rootRect = rootEl.getBoundingClientRect();
    const localWidth = rootEl.clientWidth || winW;
    const localHeight = rootEl.clientHeight || winH;
    const hasLandscapeContainer = Boolean(rootEl.closest('.quran-reader-container.landscape-mode'));
    const isRotated90 =
      hasLandscapeContainer &&
      winH > winW &&
      localWidth > localHeight + 20 &&
      Math.abs(rootRect.width - localHeight) <= 16 &&
      Math.abs(rootRect.height - localWidth) <= 16;

    return {
      localWidth,
      localHeight,
      isRotated90,
      rootRect,
    };
  }, []);

  const toLocalRect = useCallback(
    (rect: DOMRect, metrics?: ReturnType<typeof getContainerMetrics>): DOMRect => {
      const m = metrics || getContainerMetrics();
      if (m.isRotated90) {
        const localLeft = rect.top - m.rootRect.top;
        const localTop = m.rootRect.right - rect.right;
        return new DOMRect(localLeft, localTop, rect.height, rect.width);
      }
      return new DOMRect(
        rect.left - m.rootRect.left,
        rect.top - m.rootRect.top,
        rect.width,
        rect.height
      );
    },
    [getContainerMetrics]
  );

  useEffect(() => {
    if (isOpen) {
      setCurrentStepIndex(0);
      setQuranGuideSeen(guideKey);
    }
  }, [isOpen, guideKey]);

  const step = steps[currentStepIndex];

  // Notify parent of step change
  useEffect(() => {
    if (isOpen && step && onStepChange) {
      onStepChange(currentStepIndex, step);
    }
  }, [isOpen, currentStepIndex, step, onStepChange]);

  // Helper to find the scrollable parent container of a given element
  const findScrollParent = useCallback((el: HTMLElement): HTMLElement | null => {
    // 1. Direct check for the Quran floating sidebar menu container
    const menuContainer = el.closest('#floating-menu-scroll-container') as HTMLElement | null;
    if (menuContainer) return menuContainer;

    // 2. Check if inside floating-menu
    const floatingMenu = el.closest('#floating-menu') as HTMLElement | null;
    if (floatingMenu) {
      const scrollableInside = floatingMenu.querySelector('.overflow-y-auto') as HTMLElement | null;
      if (scrollableInside) return scrollableInside;
    }

    // 3. Direct check for the Quran reader scroll container
    const mushafContent = el.closest('#mushaf-content') as HTMLElement | null;
    if (mushafContent) return mushafContent;

    // 4. Walk up the DOM tree looking for an overflow container
    let p = el.parentElement;
    while (p && p !== document.body && p !== document.documentElement) {
      const s = window.getComputedStyle(p);
      if ((s.overflowY === 'auto' || s.overflowY === 'scroll') && p.scrollHeight > p.clientHeight + 10) {
        return p;
      }
      p = p.parentElement;
    }
    return null;
  }, []);

  // Compute target bounding box synchronously in guideRootRef's local coordinate space
  const computeTargetRect = useCallback((): DOMRect | null => {
    if (!step?.targetSelector) {
      return null;
    }

    try {
      const metrics = getContainerMetrics();
      const elements = Array.from(document.querySelectorAll(step.targetSelector)) as HTMLElement[];
      if (elements && elements.length > 0) {
        // Filter elements that have layout dimensions and are not hidden
        const visibleElements = elements.filter(el => {
          const r = el.getBoundingClientRect();
          const style = window.getComputedStyle(el);
          return (
            r.width > 0 &&
            r.height > 0 &&
            style.display !== 'none' &&
            style.visibility !== 'hidden' &&
            style.opacity !== '0'
          );
        });

        if (visibleElements.length > 0) {
          const isSingleTargetStep =
            visibleElements.length === 1 ||
            step.id === 'surah_header_style' ||
            step.id === 'ayah_text_touch' ||
            step.id === 'verse_num_bracket' ||
            step.id === 'madinah_ayah_text' ||
            step.id === 'madinah_verse_end' ||
            step.id === 'madinah_bottom_page' ||
            step.id === 'madinah_autoscroll' ||
            step.id === 'madinah_menu_button' ||
            step.id === 'madinah_surah_header' ||
            step.id === 'madinah_header_bookmark' ||
            step.id === 'madinah_play_audio' ||
            step.id === 'madinah_swipe_nav';

          if (isSingleTargetStep) {
            let chosen = visibleElements[0];

            // Dynamically select the best element on the current visible page (horizontal + vertical bounds)
            const inViewport = visibleElements.filter(el => {
              const lr = toLocalRect(el.getBoundingClientRect(), metrics);
              return (
                lr.top >= -20 &&
                lr.bottom <= metrics.localHeight + 50 &&
                lr.left >= -10 &&
                lr.right <= metrics.localWidth + 10
              );
            });
            if (inViewport.length > 0) {
              chosen = inViewport[0];
            }

            const rawRect = toLocalRect(chosen.getBoundingClientRect(), metrics);
            if (rawRect.width > 0 && rawRect.height > 0) {
              // For verse number brackets/rosettes, apply full child union and generous padding so the spotlight circle frames them cleanly without clipping
              if (step.id === 'verse_num_bracket' || step.id === 'madinah_verse_end' || chosen.classList.contains('verse-container')) {
                let minLeft = rawRect.left;
                let minTop = rawRect.top;
                let maxRight = rawRect.right;
                let maxBottom = rawRect.bottom;

                // Union bounds of all rendered children (brackets and inner digits)
                if (chosen.children && chosen.children.length > 0) {
                  Array.from(chosen.children).forEach((child) => {
                    const rawChild = child.getBoundingClientRect();
                    if (rawChild.width > 0 && rawChild.height > 0) {
                      const cr = toLocalRect(rawChild, metrics);
                      if (cr.left < minLeft) minLeft = cr.left;
                      if (cr.top < minTop) minTop = cr.top;
                      if (cr.right > maxRight) maxRight = cr.right;
                      if (cr.bottom > maxBottom) maxBottom = cr.bottom;
                    }
                  });
                }

                const boundsW = maxRight - minLeft;
                const boundsH = maxBottom - minTop;
                const padX = 14;
                const padY = 10;
                const minW = 56;
                const minH = 46;

                const w = Math.max(minW, boundsW + padX * 2);
                const h = Math.max(minH, boundsH + padY * 2);
                const cx = (minLeft + maxRight) / 2;
                const cy = (minTop + maxBottom) / 2;
                return new DOMRect(cx - w / 2, cy - h / 2, w, h);
              }
              return rawRect;
            }
          } else {
            // Multi-element target (e.g., all 4 items spanning the selected row)
            let minLeft = Infinity;
            let minTop = Infinity;
            let maxRight = -Infinity;
            let maxBottom = -Infinity;

            for (const el of visibleElements) {
              const r = toLocalRect(el.getBoundingClientRect(), metrics);
              if (r.left < minLeft) minLeft = r.left;
              if (r.top < minTop) minTop = r.top;
              if (r.right > maxRight) maxRight = r.right;
              if (r.bottom > maxBottom) maxBottom = r.bottom;
            }

            if (minLeft < Infinity && maxRight > -Infinity && maxRight > minLeft && maxBottom > minTop) {
              return new DOMRect(minLeft, minTop, maxRight - minLeft, maxBottom - minTop);
            }
          }
        }
      }

      if (step.id === 'madinah_autoscroll') {
        const pageBadge = document.querySelector('#madinah-bottom-page-btn, .madinah-bottom-page-badge') as HTMLElement | null;
        if (pageBadge) {
          const rawBadge = pageBadge.getBoundingClientRect();
          if (rawBadge.width > 0 && rawBadge.height > 0) {
            const r = toLocalRect(rawBadge, metrics);
            const centerX = r.left + r.width / 2;
            const btnSize = 22;
            return new DOMRect(centerX + 37, r.bottom - btnSize, btnSize, btnSize);
          }
        }
      }
    } catch (e) {}

    return null;
  }, [step, getContainerMetrics, toLocalRect]);

  // Synchronously jump the scrollable container so the target element is settled before browser paint
  const scrollToTargetInstant = useCallback((chosen: HTMLElement) => {
    try {
      const metrics = getContainerMetrics();
      const scrollParent = findScrollParent(chosen);
      const jumpScrollTop = (el: HTMLElement, top: number) => {
        const prevBehavior = el.style.scrollBehavior;
        el.style.scrollBehavior = 'auto';
        el.scrollTop = top;
        el.style.scrollBehavior = prevBehavior;
      };

      if (scrollParent) {
        const isSidebarGuide = guideKey.includes('sidebar_menu') || scrollParent.id === 'floating-menu-scroll-container';

        // Step 0 in sidebar menu: reset to top
        if (isSidebarGuide && currentStepIndex === 0) {
          if (scrollParent.scrollTop !== 0) {
            jumpScrollTop(scrollParent, 0);
          }
          return;
        }

        // Special handling for Surah Header frame:
        // Scroll the mushaf-content container to top: 0 so Surah Al-Fatihah is fully visible at top
        if (
          step?.id === 'surah_header_style' ||
          chosen.classList.contains('surah-header-visual') ||
          chosen.closest('#surah-header-container')
        ) {
          if (scrollParent.scrollTop !== 0) {
            jumpScrollTop(scrollParent, 0);
          }
          return;
        }

        const containerRect = toLocalRect(scrollParent.getBoundingClientRect(), metrics);
        const elRect = toLocalRect(chosen.getBoundingClientRect(), metrics);
        const currentScroll = scrollParent.scrollTop;
        const relativeTop = elRect.top - containerRect.top;

        // Position near top inside scrollable container so the highlight and bottom guide card never overlap in landscape
        const isSettingsGuide = guideKey.includes('settings_guide');
        const isLandscapeLayout = metrics.localWidth > metrics.localHeight && metrics.localHeight <= 540;
        const desiredRelativeTop = isLandscapeLayout
          ? (isSettingsGuide ? 6 : Math.max(8, Math.min(24, Math.round((containerRect.height - elRect.height) * 0.15))))
          : Math.max(20, (containerRect.height - elRect.height) / 2);
        const scrollDiff = relativeTop - desiredRelativeTop;
        const targetScroll = Math.max(0, currentScroll + scrollDiff);

        if (Math.abs(scrollDiff) > 4) {
          jumpScrollTop(scrollParent, targetScroll);
        }
      } else {
        // Fallback for standard elements in window
        if (step?.id === 'madinah_bottom_page' || step?.id === 'madinah_autoscroll') {
          return;
        }
        const viewportH = metrics.localHeight;
        const elRect = toLocalRect(chosen.getBoundingClientRect(), metrics);
        if (elRect.top < 70 || elRect.bottom > viewportH - 70) {
          try {
            chosen.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'nearest' });
          } catch (e) {}
        }
      }
    } catch (e) {}
  }, [findScrollParent, guideKey, currentStepIndex, step, getContainerMetrics, toLocalRect]);

  // Step-change layout effect: scroll & measure synchronously BEFORE paint so card never jumps
  useLayoutEffect(() => {
    if (!isOpen || !step) {
      measuredHeightSyncedForStepRef.current = null;
      return;
    }

    measuredHeightSyncedForStepRef.current = null;

    try {
      const metrics = getContainerMetrics();
      const elements = Array.from(document.querySelectorAll(step.targetSelector || '')) as HTMLElement[];
      const visible = elements.filter(el => {
        const r = el.getBoundingClientRect();
        const s = window.getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0';
      });
      if (visible.length > 0) {
        let toScroll = visible[0];
        const inViewport = visible.filter(el => {
          const lr = toLocalRect(el.getBoundingClientRect(), metrics);
          return (
            lr.top >= -20 &&
            lr.bottom <= metrics.localHeight + 50 &&
            lr.left >= -10 &&
            lr.right <= metrics.localWidth + 10
          );
        });
        if (inViewport.length > 0) {
          toScroll = inViewport[0];
        }
        scrollToTargetInstant(toScroll);
      }
    } catch (e) {}

    const finalRect = computeTargetRect();
    const measuredH = cardRef.current?.offsetHeight || 0;
    setRectState({
      stepId: step.id,
      rect: finalRect,
      cardHeight: measuredH,
      ready: true,
    });
  }, [isOpen, step, currentStepIndex, scrollToTargetInstant, computeTargetRect, getContainerMetrics, toLocalRect]);

  // Pre-paint refinement if card width adjustment changed card height
  useLayoutEffect(() => {
    if (!isOpen || !step || !rectState.ready || rectState.stepId !== step.id) return;
    if (measuredHeightSyncedForStepRef.current === step.id) return;
    measuredHeightSyncedForStepRef.current = step.id;

    const actualH = cardRef.current?.offsetHeight || 0;
    if (actualH > 0 && Math.abs(actualH - rectState.cardHeight) > 2) {
      setRectState(prev =>
        prev.stepId === step.id
          ? { ...prev, cardHeight: actualH }
          : prev
      );
    }
  }, [isOpen, step, rectState.ready, rectState.stepId, rectState.cardHeight]);

  // Keep target rect accurate only when window resizes while guide stays open
  useEffect(() => {
    if (!isOpen || !step) return;
    const handleResize = () => {
      const nextRect = computeTargetRect();
      const nextH = cardRef.current?.offsetHeight || 0;
      setRectState(prev =>
        prev.stepId === step.id
          ? { ...prev, rect: nextRect, cardHeight: nextH || prev.cardHeight }
          : prev
      );
    };
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [isOpen, step, computeTargetRect]);

  if (!isOpen || !step) return null;

  const targetRect = rectState.stepId === step.id ? rectState.rect : null;
  const isStepLayoutReady = rectState.stepId === step.id && rectState.ready;

  const isFirstStep = currentStepIndex === 0;
  const isLastStep = currentStepIndex === steps.length - 1;

  const handleNext = () => {
    if (isLastStep) {
      setQuranGuideSeen(guideKey);
      onClose();
    } else {
      setCurrentStepIndex(prev => prev + 1);
    }
  };

  const handlePrev = () => {
    if (!isFirstStep) {
      setCurrentStepIndex(prev => prev - 1);
    }
  };

  const handleSkip = () => {
    setQuranGuideSeen(guideKey);
    onClose();
  };

  // Compute position for tooltip card using guideRootRef's local coordinate system
  const containerMetrics = getContainerMetrics();
  const screenHeight = containerMetrics.localHeight;
  const screenWidth = containerMetrics.localWidth;
  const isLandscapeLayout = screenWidth > screenHeight && screenHeight <= 540;
  const isSettingsGuide = guideKey.includes('settings_guide');

  let cardPositionStyle: React.CSSProperties = {};
  let pointerPlacement: 'top' | 'bottom' | 'left' | 'right' | 'center' = 'center';

  const edgeMargin = 12;
  const cardWidth = Math.max(220, screenWidth - edgeMargin * 2);
  const margin = isLandscapeLayout ? 10 : 12;
  const maxCardHeight =
    isLandscapeLayout && isSettingsGuide && targetRect
      ? Math.max(130, screenHeight - targetRect.bottom - margin - 10)
      : Math.max(150, screenHeight - 24);
  const cardHeight = Math.min(
    maxCardHeight,
    (rectState.stepId === step.id && rectState.cardHeight > 0
      ? rectState.cardHeight
      : cardRef.current?.offsetHeight) || (isLandscapeLayout ? 175 : 220)
  );
  const beakHalf = 6;

  let beakLeft = Math.round(cardWidth / 2 - beakHalf);
  const beakTop = Math.round(cardHeight / 2 - beakHalf);

  if (targetRect) {
    const targetCenterX = targetRect.left + targetRect.width / 2;
    const spaceBelow = screenHeight - targetRect.bottom;
    const spaceAbove = targetRect.top;
    const isTargetVeryLarge = targetRect.height > screenHeight * (isLandscapeLayout ? 0.65 : 0.45);

    const computedLeft = edgeMargin;
    beakLeft = Math.max(
      18,
      Math.min(cardWidth - 24, Math.round(targetCenterX - computedLeft - beakHalf))
    );

    if (isLandscapeLayout && isSettingsGuide) {
      // Keep every landscape Settings guide card anchored in the same full-width bottom position below the top-lifted setting
      pointerPlacement = 'top';
      cardPositionStyle = {
        top: Math.max(targetRect.bottom + margin, screenHeight - cardHeight - 10),
        left: computedLeft,
        width: cardWidth
      };
    } else if (!isTargetVeryLarge && spaceBelow >= cardHeight + margin + 8) {
      pointerPlacement = 'top';
      cardPositionStyle = {
        top: Math.max(12, Math.min(targetRect.bottom + margin, screenHeight - cardHeight - 12)),
        left: computedLeft,
        width: cardWidth
      };
    } else if (!isTargetVeryLarge && spaceAbove >= cardHeight + margin + 8) {
      pointerPlacement = 'bottom';
      cardPositionStyle = {
        top: Math.max(12, Math.min(targetRect.top - cardHeight - margin, screenHeight - cardHeight - 12)),
        left: computedLeft,
        width: cardWidth
      };
    } else if (isLandscapeLayout && !isTargetVeryLarge) {
      if (spaceBelow >= spaceAbove) {
        pointerPlacement = 'top';
        cardPositionStyle = {
          top: Math.max(12, screenHeight - cardHeight - 12),
          left: computedLeft,
          width: cardWidth
        };
      } else {
        pointerPlacement = 'bottom';
        cardPositionStyle = {
          top: 12,
          left: computedLeft,
          width: cardWidth
        };
      }
    } else {
      pointerPlacement = 'center';
      const centeredTop = Math.max(12, Math.round((screenHeight - cardHeight) / 2));
      cardPositionStyle = {
        top: centeredTop,
        left: computedLeft,
        width: cardWidth
      };
    }
  } else {
    pointerPlacement = 'center';
    const centeredTop = Math.max(12, Math.round((screenHeight - cardHeight) / 2));
    cardPositionStyle = {
      top: centeredTop,
      left: edgeMargin,
      width: cardWidth
    };
  }

  // Always match the active Quran / Madinah theme colors
  const hasQuranTheme = Boolean(currentTheme);
  const isDarkCard = hasQuranTheme
    ? (isDarkQuranTheme(currentTheme) || currentTheme?.id === 'deep_black')
    : (isNightMode || themeKey === 'deep_black' || themeKey === 'black_gold');

  // Always match the unified Mushaf modal theme colors (including Madinah mode)
  const quranModalPalette = hasQuranTheme ? resolveQuranModalPalette(currentTheme) : null;

  const hasColoredDarkAccent =
    isDarkCard &&
    typeof currentTheme?.accent === 'string' &&
    currentTheme.accent.toLowerCase() !== '#27272a' &&
    currentTheme.accent.toLowerCase() !== '#000000';

  const currentAccent = quranModalPalette
    ? (quranModalPalette.isDeepBlack
        ? (hasColoredDarkAccent ? quranModalPalette.accentColor : '#71717a')
        : quranModalPalette.headerAccent)
    : (appTheme?.accent || appTheme?.palette?.[0] || '#10b981');

  const cardSurface = (() => {
    if (quranModalPalette) {
      const solidFillBg = quranModalPalette.isDeepBlack && !hasColoredDarkAccent ? '#27272a' : currentAccent;
      const flatBorderStrong = quranModalPalette.isDark
        ? 'rgba(255, 255, 255, 0.28)'
        : `${currentAccent}88`;
      const flatBorderSubtle = quranModalPalette.isDark
        ? 'rgba(255, 255, 255, 0.16)'
        : `${currentAccent}38`;
      if (quranModalPalette.isDark) {
        const opaqueDarkCard = quranModalPalette.cardBg?.startsWith('#') ? quranModalPalette.cardBg : '#18181f';
        const opaqueDarkModal = quranModalPalette.modalBg?.startsWith('#') ? quranModalPalette.modalBg : '#0e0e14';
        return {
          bg: 'none',
          beakTopBg: opaqueDarkCard,
          beakBottomBg: opaqueDarkModal,
          borderColor: flatBorderStrong,
          lip: 'transparent',
          outerShadow: 'none',
          inset: 'transparent',
          text: quranModalPalette.modalText,
          titleColor: quranModalPalette.isDeepBlack ? '#f8fafc' : currentAccent,
          descText: quranModalPalette.mutedText,
          divider: flatBorderSubtle,
          dotInactive: 'rgba(255, 255, 255, 0.28)',
          pillBg: quranModalPalette.closeBg,
          pillLip: 'transparent',
          pillText: quranModalPalette.modalText,
          pillBorder: flatBorderSubtle,
          badgeBg: `${currentAccent}22`,
          badgeText: '#f8fafc',
          badgeBorder: flatBorderSubtle,
          solidFillBg,
          solidFillBorder: quranModalPalette.isDeepBlack && !hasColoredDarkAccent ? flatBorderStrong : 'transparent',
        };
      }
      const lightBg = quranModalPalette.modalBg || '#ffffff';
      return {
        bg: 'none',
        beakTopBg: lightBg,
        beakBottomBg: lightBg,
        borderColor: flatBorderStrong,
        lip: 'transparent',
        outerShadow: 'none',
        inset: 'transparent',
        text: quranModalPalette.modalText,
        titleColor: currentAccent,
        descText: quranModalPalette.mutedText,
        divider: flatBorderSubtle,
        dotInactive: `${currentAccent}33`,
        pillBg: quranModalPalette.closeBg,
        pillLip: 'transparent',
        pillText: quranModalPalette.cardText,
        pillBorder: flatBorderSubtle,
        badgeBg: `${currentAccent}16`,
        badgeText: quranModalPalette.cardText,
        badgeBorder: flatBorderSubtle,
        solidFillBg,
        solidFillBorder: 'transparent',
      };
    }

    if (isDarkCard) {
      return {
        bg: 'none',
        beakTopBg: '#1c1c24',
        beakBottomBg: '#1c1c24',
        borderColor: 'rgba(255, 255, 255, 0.28)',
        lip: 'transparent',
        outerShadow: 'none',
        inset: 'transparent',
        text: '#ffffff',
        titleColor: currentAccent,
        descText: '#e4e4e7',
        divider: 'rgba(255, 255, 255, 0.14)',
        dotInactive: 'rgba(255, 255, 255, 0.28)',
        pillBg: '#27272f',
        pillLip: 'transparent',
        pillText: '#e4e4e7',
        pillBorder: 'rgba(255, 255, 255, 0.16)',
        badgeBg: `${currentAccent}22`,
        badgeText: '#f8fafc',
        badgeBorder: `${currentAccent}48`,
        solidFillBg: currentAccent,
        solidFillBorder: 'transparent',
      };
    }

    return {
      bg: 'none',
      beakTopBg: '#ffffff',
      beakBottomBg: '#ffffff',
      borderColor: `${currentAccent}88`,
      lip: 'transparent',
      outerShadow: 'none',
      inset: 'transparent',
      text: '#0f172a',
      titleColor: '#0f172a',
      descText: '#334155',
      divider: 'rgba(15, 23, 42, 0.12)',
      dotInactive: 'rgba(15, 23, 42, 0.18)',
      pillBg: '#f8fafc',
      pillLip: 'transparent',
      pillText: '#1e293b',
      pillBorder: 'rgba(15, 23, 42, 0.16)',
      badgeBg: `${currentAccent}16`,
      badgeText: '#0f172a',
      badgeBorder: `${currentAccent}48`,
      solidFillBg: currentAccent,
      solidFillBorder: 'transparent',
    };
  })();

  const spotlightPad = 4;
  const spotlightRadius = 14;

  return (
    <div
      ref={guideRootRef}
      id="quran-spotlight-guide-root"
      className="quran-spotlight-guide fixed inset-0 z-[100000] pointer-events-none select-none font-sans"
      dir={isEn ? 'ltr' : 'rtl'}
    >
      {/* Subtle, crystal-clear dismiss backdrop with spotlight mask cutout */}
      {targetRect && !step.hideSpotlight ? (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-auto transition-opacity duration-300"
          onClick={handleSkip}
        >
          <defs>
            <mask id={`spotlight-mask-${step.id}`}>
              <rect x="0" y="0" width="100%" height="100%" fill="white" />
              <rect
                x={Math.max(0, targetRect.left - spotlightPad)}
                y={Math.max(0, targetRect.top - spotlightPad)}
                width={targetRect.width + spotlightPad * 2}
                height={targetRect.height + spotlightPad * 2}
                rx={spotlightRadius}
                ry={spotlightRadius}
                fill="black"
              />
            </mask>
          </defs>
          <rect
            x="0"
            y="0"
            width="100%"
            height="100%"
            fill="rgba(0, 0, 0, 0.45)"
            mask={`url(#spotlight-mask-${step.id})`}
          />
        </svg>
      ) : (
        <div
          className={`absolute inset-0 pointer-events-auto ${step.hideSpotlight ? 'bg-black/45' : 'bg-black/55'}`}
          onClick={handleSkip}
        />
      )}

      {/* Target Element Luminous Spotlight Highlight Frame */}
      {isStepLayoutReady && targetRect && !step.hideSpotlight && (
        <motion.div
          key={`spotlight-${step.id}`}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.16 }}
          className="absolute pointer-events-none rounded-[14px]"
          style={{
            top: Math.max(0, targetRect.top - spotlightPad),
            left: Math.max(0, targetRect.left - spotlightPad),
            width: targetRect.width + spotlightPad * 2,
            height: targetRect.height + spotlightPad * 2,
            boxShadow: `0 0 0 2px ${currentAccent}`,
            border: `2px solid ${currentAccent}`,
            zIndex: 100001
          }}
        >
          {/* Pulsing corner beacons */}
          <span
            className="absolute -top-1.5 -right-1.5 rounded-full animate-ping w-2.5 h-2.5"
            style={{ backgroundColor: currentAccent }}
          />
          <span
            className="absolute -top-1.5 -right-1.5 rounded-full w-2.5 h-2.5"
            style={{ backgroundColor: currentAccent }}
          />
          <span
            className="absolute -bottom-1.5 -left-1.5 rounded-full animate-ping w-2.5 h-2.5"
            style={{ backgroundColor: currentAccent }}
          />
          <span
            className="absolute -bottom-1.5 -left-1.5 rounded-full w-2.5 h-2.5"
            style={{ backgroundColor: currentAccent }}
          />
        </motion.div>
      )}

      {/* Floating Tooltip Card — Flat across all Quran reading modes */}
      <motion.div
        key={`card-${step.id}`}
        ref={cardRef}
        data-guide-card="true"
        initial={false}
        animate={{ opacity: isStepLayoutReady ? 1 : 0, scale: isStepLayoutReady ? 1 : 0.97 }}
        transition={{ duration: 0.15, ease: 'easeOut' }}
        className={`absolute z-[100002] flex flex-col border-2 overflow-visible box-border rounded-[21px] p-3.5 sm:p-4 ${
          isStepLayoutReady ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
        style={{
          ...cardPositionStyle,
          visibility: isStepLayoutReady ? 'visible' : 'hidden',
          maxWidth: Math.max(200, screenWidth - 24),
          maxHeight: maxCardHeight,
          backgroundColor: cardSurface.beakTopBg,
          backgroundImage: cardSurface.bg,
          color: cardSurface.text,
          borderColor: cardSurface.borderColor,
          boxShadow: 'none'
        }}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Pointer Beak */}
        {pointerPlacement === 'top' && (
          <div
            className="absolute rotate-45 border-t-2 border-l-2 -top-[7px] w-3 h-3"
            style={{
              backgroundColor: cardSurface.beakTopBg,
              borderColor: cardSurface.borderColor,
              left: beakLeft
            }}
          />
        )}
        {pointerPlacement === 'bottom' && (
          <div
            className="absolute rotate-45 border-b-2 border-r-2 -bottom-[7px] w-3 h-3"
            style={{
              backgroundColor: cardSurface.beakBottomBg,
              borderColor: cardSurface.borderColor,
              left: beakLeft
            }}
          />
        )}
        {(pointerPlacement as string) === 'left' && (
          <div
            className="absolute rotate-45 border-b-2 border-l-2 -left-[7px] w-3 h-3"
            style={{
              backgroundColor: cardSurface.beakTopBg,
              borderColor: cardSurface.borderColor,
              top: beakTop
            }}
          />
        )}
        {(pointerPlacement as string) === 'right' && (
          <div
            className="absolute rotate-45 border-t-2 border-r-2 -right-[7px] w-3 h-3"
            style={{
              backgroundColor: cardSurface.beakTopBg,
              borderColor: cardSurface.borderColor,
              top: beakTop
            }}
          />
        )}

        {/* Top Accent Bar */}
        <div
          className="absolute top-0 rounded-b-full opacity-90 pointer-events-none inset-x-8 h-[3px]"
          style={{
            backgroundColor: currentAccent,
            backgroundImage: 'none'
          }}
        />

        {/* Scrollable Content Container */}
        <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar pe-0.5 mb-2.5">
          {/* Header: Step Icon, Badge & Close Button */}
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center min-w-0 gap-2">
              <div
                className="flex items-center justify-center font-bold shrink-0 w-8 h-8 rounded-[12px]"
                style={{
                  backgroundColor: cardSurface.solidFillBg,
                  backgroundImage: 'none',
                  color: '#ffffff',
                  border: `1px solid ${cardSurface.solidFillBorder}`,
                  boxShadow: 'none'
                }}
              >
                {renderStepIcon(step.iconType, 16, true)}
              </div>

              <span
                className="font-extrabold rounded-full uppercase tracking-wider truncate text-[11px] sm:text-xs px-2.5 py-0.5 max-w-[240px]"
                style={{
                  backgroundColor: cardSurface.badgeBg,
                  color: cardSurface.badgeText,
                  border: `1px solid ${cardSurface.badgeBorder}`,
                  boxShadow: 'none'
                }}
              >
                {isEn
                  ? (step.badgeEn || `Step ${currentStepIndex + 1} of ${steps.length}`)
                  : (step.badgeAr || `خطوة ${currentStepIndex + 1} من ${steps.length}`)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleSkip}
              className="rounded-full flex items-center justify-center hover:text-red-500 cursor-pointer shrink-0 w-7 h-7"
              style={{
                background: cardSurface.pillBg,
                color: cardSurface.pillText,
                border: `1.5px solid ${cardSurface.pillBorder}`,
                boxShadow: 'none'
              }}
              title={isEn ? "Skip Tour" : "تخطي الإرشاد"}
            >
              <X size={14} strokeWidth={2.5} />
            </button>
          </div>

          {/* Step Title */}
          <h3 className="font-black font-cairo flex items-center leading-snug text-[15.5px] sm:text-[17px] mb-1.5 gap-1.5">
            <span style={{ color: cardSurface.titleColor }}>
              {isEn ? step.titleEn : step.titleAr}
            </span>
          </h3>

          {/* Detailed Explanation */}
          <p
            className="font-medium whitespace-pre-line text-[13px] sm:text-[14px] leading-[1.6]"
            style={{ color: cardSurface.descText }}
          >
            {isEn ? step.descEn : step.descAr}
          </p>
        </div>

        {/* Bottom Actions: Progress Dots & Next/Prev */}
        <div
          className="flex items-center justify-between shrink-0 mt-auto w-full min-w-0 gap-1.5 pt-2.5"
          style={{ borderTop: `1px solid ${cardSurface.divider}` }}
        >
          {/* Progress Dots or Compact Step Indicator */}
          {steps.length <= 6 ? (
            <div className="flex items-center shrink-0 overflow-hidden gap-1.5">
              {steps.map((_, idx) => (
                <span
                  key={idx}
                  className="rounded-full transition-all duration-300 shrink-0 h-[5px]"
                  style={{
                    width: idx === currentStepIndex ? '14px' : '5px',
                    backgroundColor: idx === currentStepIndex ? currentAccent : cardSurface.dotInactive
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="flex items-center shrink min-w-0 overflow-hidden gap-1.5">
              <span
                className="font-black rounded-lg whitespace-nowrap shrink-0 text-[11px] px-2 py-0.5"
                style={{
                  background: cardSurface.pillBg,
                  color: cardSurface.pillText,
                  border: `1px solid ${cardSurface.pillBorder}`,
                  boxShadow: 'none'
                }}
              >
                <span style={{ color: isDarkCard ? currentAccent : cardSurface.pillText }}>{currentStepIndex + 1}</span>
                <span className="opacity-45 mx-0.5">/</span>
                <span>{steps.length}</span>
              </span>
              <div className="flex items-center shrink-0 overflow-hidden gap-1">
                {(() => {
                  const total = steps.length;
                  let startIdx = Math.max(0, currentStepIndex - 2);
                  let endIdx = Math.min(total, startIdx + 5);
                  if (endIdx - startIdx < 5) {
                    startIdx = Math.max(0, endIdx - 5);
                  }
                  return steps.slice(startIdx, endIdx).map((_, i) => {
                    const actualIdx = startIdx + i;
                    return (
                      <span
                        key={actualIdx}
                        className="rounded-full transition-all duration-300 shrink-0 h-[5px]"
                        style={{
                          width: actualIdx === currentStepIndex ? '12px' : '4px',
                          backgroundColor: actualIdx === currentStepIndex ? currentAccent : cardSurface.dotInactive
                        }}
                      />
                    );
                  });
                })()}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center shrink-0 ms-auto gap-1.5">
            {!isFirstStep && (
              <button
                type="button"
                onClick={handlePrev}
                className="font-bold flex items-center cursor-pointer shrink-0 px-3 py-1.5 rounded-[11px] text-xs gap-1"
                style={{
                  background: cardSurface.pillBg,
                  color: cardSurface.pillText,
                  border: `1.5px solid ${cardSurface.pillBorder}`,
                  boxShadow: 'none'
                }}
              >
                {isEn ? <ChevronLeft size={13} /> : <ChevronRight size={13} />}
                <span>{isEn ? 'Back' : 'السابق'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              className="font-black flex items-center cursor-pointer shrink-0 relative z-10 whitespace-nowrap px-3.5 py-1.5 rounded-[11px] text-xs gap-1"
              style={{
                backgroundColor: cardSurface.solidFillBg,
                backgroundImage: 'none',
                color: '#ffffff',
                border: `1px solid ${cardSurface.solidFillBorder}`,
                boxShadow: 'none'
              }}
            >
              <span>
                {isLastStep
                  ? (isEn ? 'Got it 👍' : 'فهمت ذلك 👍')
                  : (isEn ? 'Next' : 'التالي')}
              </span>
              {!isLastStep ? (
                isEn ? <ChevronRight size={13} /> : <ChevronLeft size={13} />
              ) : (
                <Check size={13} className="stroke-[3]" />
              )}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

