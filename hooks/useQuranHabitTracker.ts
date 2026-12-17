import { useMemo, useRef, useCallback, useEffect, MutableRefObject, RefObject } from 'react';
import moment from 'moment-hijri';
import { useHabitTracker, QURAN_READING_STANDARDS, getVerifiedPagesReadForDate } from './useHabitTracker';
import { ReadingMode } from '../components/QuranReader/constants';

interface UseQuranHabitTrackerParams {
    pagesMap: Map<number, any[]>;
    mushafContentRef: RefObject<HTMLDivElement | null>;
    readingMode: ReadingMode;
    isMadinahVertical: boolean;
    isLandscape?: boolean;
    currentAyahRef: MutableRefObject<{ s: number; a: number }>;
    quranData: any;
    currentPageNumber: number;
    isLoading: boolean;
    isOverlayBlocking: boolean;
    autoScrollStateRef: MutableRefObject<{ isActive: boolean; isPaused: boolean; elapsedTime: number }>;
    settingsRef: MutableRefObject<any>;
    isJumpingRef: MutableRefObject<boolean>;
    showRapidScrollToast: boolean;
    lastRapidScrollDetectedTimeRef: MutableRefObject<number>;
}

export const useQuranHabitTracker = ({
    pagesMap,
    mushafContentRef,
    readingMode,
    isMadinahVertical,
    isLandscape = false,
    currentAyahRef,
    quranData,
    currentPageNumber,
    isLoading,
    isOverlayBlocking,
    autoScrollStateRef,
    settingsRef,
    isJumpingRef,
    showRapidScrollToast,
    lastRapidScrollDetectedTimeRef,
}: UseQuranHabitTrackerParams) => {
    // حساب عدد الكلمات الفعلي لكل صفحة في مصحف المدينة النبوية (604 صفحات) لمراعاة الصفحات القصيرة والكثيفة
    const pageWordCountsMap = useMemo(() => {
        const counts = new Map<number, number>();
        pagesMap.forEach((ayahs, pNum) => {
            let words = 0;
            for (let i = 0; i < ayahs.length; i++) {
                const text = (ayahs[i]?.text || '').trim();
                if (text) {
                    words += text.split(/\s+/).length;
                }
            }
            counts.set(pNum, words);
        });
        return counts;
    }, [pagesMap]);

    // مراجع حية للقيم المتغيرة باستمرار حتى لا يُعاد إنشاء المؤقت عند تقليب الصفحات أو تغيّر الآيات
    const readingModeRef = useRef(readingMode);
    readingModeRef.current = readingMode;
    const isMadinahVerticalRef = useRef(isMadinahVertical);
    isMadinahVerticalRef.current = isMadinahVertical;
    const isLandscapeRef = useRef(isLandscape);
    isLandscapeRef.current = isLandscape;
    const currentPageNumberRef = useRef(currentPageNumber);
    currentPageNumberRef.current = currentPageNumber;
    const isLoadingRef = useRef(isLoading);
    isLoadingRef.current = isLoading;
    const isOverlayBlockingRef = useRef(isOverlayBlocking);
    isOverlayBlockingRef.current = isOverlayBlocking;
    const showRapidScrollToastRef = useRef(showRapidScrollToast);
    showRapidScrollToastRef.current = showRapidScrollToast;
    const quranDataRef = useRef(quranData);
    quranDataRef.current = quranData;

    // مراجع التتبع الدقيق لمربّي العبادات عبر جميع أوضاع القراءة (الرأسية، الأفقية، العرضية، الإنجليزية):
    const autoScrollPageDwellSecsRef = useRef<Record<number, number>>({});
    const lastAutoScrollPageRef = useRef<number | null>(null);
    const habitPageDwellSecsRef = useRef<Record<number, number>>({});
    const lastActiveHabitPageRef = useRef<number | null>(null);
    const continuousStaySecsRef = useRef<number>(0);
    const manualActiveReadingSecsRef = useRef<number>(0);
    const manualCumulativeRequiredSecsRef = useRef<number>(0);

    // مراجع ضبط التقليب الأفقي (صفحة بصفحة) ومنع التمرير العشوائي السريع
    const lastHorizontalPageRef = useRef<number | null>(null);
    const lastHorizontalFlipAtRef = useRef<number>(0);
    const horizontalQuickFlipCountRef = useRef<number>(0);
    const lastRapidHorizontalFlipTimeRef = useRef<number>(0);
    const lastModeKeyRef = useRef<string>('');
    const lastTickPerfMsRef = useRef<number>(0);

    const isHorizontalPagerBusy = useCallback((): boolean => {
        const content = mushafContentRef.current;
        if (!content) return false;
        const viewport = content.querySelector('.madinah-pager-viewport') as HTMLElement | null;
        return viewport?.dataset.pagerBusy === 'true';
    }, [mushafContentRef]);

    const getCurrentlyVisiblePage = useCallback((): number => {
        const mode = readingModeRef.current;
        const verticalMadinah = isMadinahVerticalRef.current;
        const content = mushafContentRef.current;

        // 1) القراءة الأفقية (مصحف المدينة صفحة بصفحة - سواء في الرأسي أو العرضي)
        if (mode === 'madinah' && !verticalMadinah) {
            if (content) {
                const activeSlide = content.querySelector('[data-madinah-active-page]') as HTMLElement | null;
                if (activeSlide) {
                    const pNum = parseInt(activeSlide.dataset.madinahActivePage || '0', 10);
                    if (pNum >= 1 && pNum <= QURAN_READING_STANDARDS.TOTAL_MUSHAF_PAGES) {
                        return pNum;
                    }
                }
                const viewport = content.querySelector('.madinah-pager-viewport[data-madinah-current-page]') as HTMLElement | null;
                if (viewport) {
                    const pNum = parseInt(viewport.dataset.madinahCurrentPage || '0', 10);
                    if (pNum >= 1 && pNum <= QURAN_READING_STANDARDS.TOTAL_MUSHAF_PAGES) {
                        return pNum;
                    }
                }
            }
            if (currentPageNumberRef.current >= 1 && currentPageNumberRef.current <= QURAN_READING_STANDARDS.TOTAL_MUSHAF_PAGES) {
                return currentPageNumberRef.current;
            }
        }

        // 2) القراءة الرأسية والعرضية لمصحف النص أو مصحف المدينة العمودي
        if (content && (mode === 'mushaf' || (mode === 'madinah' && verticalMadinah))) {
            const pages = content.querySelectorAll('.mushaf-page, .madinah-vertical-page');
            if (pages.length > 0) {
                const containerRect = content.getBoundingClientRect();
                const focalY = containerRect.top + containerRect.height * 0.45;

                let bestPage = 0;
                let closestDist = Infinity;

                for (let i = 0; i < pages.length; i++) {
                    const pageEl = pages[i] as HTMLElement;
                    const rect = pageEl.getBoundingClientRect();
                    const pageNum = parseInt(
                        pageEl.dataset.page || pageEl.id.replace('madinah-page-', '').replace('page-', ''),
                        10
                    );
                    if (!pageNum || pageNum < 1 || pageNum > QURAN_READING_STANDARDS.TOTAL_MUSHAF_PAGES) continue;

                    if (rect.top <= focalY && rect.bottom >= focalY) {
                        return pageNum;
                    }

                    const pageCenter = rect.top + rect.height / 2;
                    const dist = Math.abs(pageCenter - focalY);
                    if (dist < closestDist) {
                        closestDist = dist;
                        bestPage = pageNum;
                    }
                }

                if (bestPage >= 1 && bestPage <= QURAN_READING_STANDARDS.TOTAL_MUSHAF_PAGES) {
                    return bestPage;
                }
            }
        }

        // 3) القراءة الإنجليزية (translation / bilingual) وأوضاع العرض الرأسي القائمة على Virtuoso (سواء في الوضع الطولي أو العرضي)
        if (content && (mode === 'translation' || mode === 'bilingual' || mode === 'tafseer' || mode === 'meanings')) {
            const ayahBlocks = content.querySelectorAll('.ayah-text-block[data-page]');
            if (ayahBlocks.length > 0) {
                const containerRect = content.getBoundingClientRect();
                const focalY = containerRect.top + containerRect.height * 0.42;

                let bestPage = 0;
                let closestDist = Infinity;

                for (let i = 0; i < ayahBlocks.length; i++) {
                    const el = ayahBlocks[i] as HTMLElement;
                    const rect = el.getBoundingClientRect();
                    if (rect.height <= 0) continue;
                    const pageNum = parseInt(el.dataset.page || '0', 10);
                    if (!pageNum || pageNum < 1 || pageNum > QURAN_READING_STANDARDS.TOTAL_MUSHAF_PAGES) continue;

                    if (rect.top <= focalY && rect.bottom >= focalY) {
                        return pageNum;
                    }

                    const centerY = rect.top + rect.height / 2;
                    const dist = Math.abs(centerY - focalY);
                    if (dist < closestDist) {
                        closestDist = dist;
                        bestPage = pageNum;
                    }
                }

                if (bestPage >= 1 && bestPage <= QURAN_READING_STANDARDS.TOTAL_MUSHAF_PAGES) {
                    return bestPage;
                }
            }
        }

        // 4) الملاذ الأخير عبر الآية أو رقم الصفحة الحالية
        if (currentAyahRef.current?.s && quranDataRef.current?.surahs) {
            const s = currentAyahRef.current.s;
            const a = currentAyahRef.current.a;
            const surah = quranDataRef.current.surahs[s - 1];
            const indexed = surah?.ayahs?.[a - 1];
            const pg = indexed?.numberInSurah === a
                ? indexed.page
                : surah?.ayahs?.find((ay: any) => ay.numberInSurah === a)?.page;
            if (pg && pg >= 1 && pg <= QURAN_READING_STANDARDS.TOTAL_MUSHAF_PAGES) return pg;
        }

        return currentPageNumberRef.current || 1;
    }, [mushafContentRef, currentAyahRef]);

    const getManualRequiredSecondsForPage = useCallback((pageNum: number): number => {
        // الصفحة الأولى والثانية بالمصحف يتم احتسابهما بعد 1 ثانية نظراً لقصرهما
        if (pageNum === 1 || pageNum === 2) {
            return QURAN_READING_STANDARDS.MIN_SECONDS_SHORT_PAGE;
        }
        // احتساب المدة الزمنية المطلوبة لبقاء الصفحة ظاهرة بناءً على عدد كلماتها الفعلي مقارنة بالصفحة القياسية (138 كلمة -> 30 ثانية)
        const wordsOnPage = pageWordCountsMap.get(pageNum) || QURAN_READING_STANDARDS.STANDARD_WORDS_PER_PAGE;
        const wordRatio = Math.min(1.17, Math.max(0.5, wordsOnPage / QURAN_READING_STANDARDS.STANDARD_WORDS_PER_PAGE));
        const scaledSeconds = Math.round(QURAN_READING_STANDARDS.MANUAL_MIN_SECONDS_PER_PAGE * wordRatio);
        return Math.max(
            QURAN_READING_STANDARDS.MANUAL_MIN_SECONDS_FLOOR,
            Math.min(QURAN_READING_STANDARDS.MANUAL_MAX_SECONDS_PER_PAGE, scaledSeconds)
        );
    }, [pageWordCountsMap]);

    const getAutoScrollTargetSecondsForPage = useCallback((pageNum: number, scrollMinutes: number): number => {
        if (pageNum === 1 || pageNum === 2) {
            return 1;
        }
        const safeScrollMinutes = Math.max(
            QURAN_READING_STANDARDS.MIN_AUTO_SCROLL_MINUTES,
            Math.min(QURAN_READING_STANDARDS.MAX_AUTO_SCROLL_MINUTES, Number(scrollMinutes) || QURAN_READING_STANDARDS.STANDARD_MINUTES_PER_JUZ)
        );
        const expectedSecsPerStandardPage = (safeScrollMinutes * 60) / QURAN_READING_STANDARDS.PAGES_PER_JUZ;
        const wordsOnPage = pageWordCountsMap.get(pageNum) || QURAN_READING_STANDARDS.STANDARD_WORDS_PER_PAGE;
        const wordRatio = Math.min(1.25, Math.max(0.45, wordsOnPage / QURAN_READING_STANDARDS.STANDARD_WORDS_PER_PAGE));
        return Math.max(2, Math.round(expectedSecsPerStandardPage * wordRatio));
    }, [pageWordCountsMap]);

    const getManualRequiredSecondsRef = useRef(getManualRequiredSecondsForPage);
    getManualRequiredSecondsRef.current = getManualRequiredSecondsForPage;
    const getAutoScrollTargetSecondsRef = useRef(getAutoScrollTargetSecondsForPage);
    getAutoScrollTargetSecondsRef.current = getAutoScrollTargetSecondsForPage;

    useEffect(() => {
        lastTickPerfMsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();

        const timer = window.setInterval(() => {
            const perfNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
            const rawDeltaSecs = lastTickPerfMsRef.current > 0 ? (perfNow - lastTickPerfMsRef.current) / 1000 : 0.25;
            lastTickPerfMsRef.current = perfNow;

            if (isLoadingRef.current) return;
            if (typeof document !== 'undefined' && document.hidden) return;
            if (isOverlayBlockingRef.current) return;

            const mode = readingModeRef.current;
            const verticalMadinah = isMadinahVerticalRef.current;
            const landscape = isLandscapeRef.current;
            const modeKey = `${mode}_${verticalMadinah ? 'v' : 'h'}_${landscape ? 'L' : 'P'}`;

            // إعادة تهيئة مراجع الانتقال عند تبديل نمط القراءة (رأسي / أفقي / عرضي / إنجليزي) دون فقدان الصفحات المحتسبة مسبقاً
            if (lastModeKeyRef.current && lastModeKeyRef.current !== modeKey) {
                lastAutoScrollPageRef.current = null;
                lastActiveHabitPageRef.current = null;
                lastHorizontalPageRef.current = null;
                continuousStaySecsRef.current = 0;
                horizontalQuickFlipCountRef.current = 0;
            }
            lastModeKeyRef.current = modeKey;

            // تقييد الخطوة الزمنية حتى لا يقفز المؤقت عند استئناف الشاشة من الخلفية
            const deltaSecs = Math.min(1.25, Math.max(0.05, rawDeltaSecs));
            const now = Date.now();
            const isAutoScroll = autoScrollStateRef.current.isActive && !autoScrollStateRef.current.isPaused;
            const isHorizontalMadinah = mode === 'madinah' && !verticalMadinah;
            const scrollMinutes = parseInt(String(settingsRef.current?.scrollMinutes), 10) || QURAN_READING_STANDARDS.STANDARD_MINUTES_PER_JUZ;

            const visiblePage = getCurrentlyVisiblePage();
            if (!visiblePage || visiblePage < 1 || visiblePage > QURAN_READING_STANDARDS.TOTAL_MUSHAF_PAGES) {
                return;
            }

            const todayStr = moment().format('YYYY-MM-DD');
            const creditedTodaySet = new Set<number>(getVerifiedPagesReadForDate(todayStr));

            // أ) حالة التمرير التلقائي (الرأسي والعرضي والإنجليزي): احتساب الصفحات بدقة عند أي سرعة مختارة (5..60 دقيقة)
            if (isAutoScroll) {
                const prevAutoPage = lastAutoScrollPageRef.current;

                if (
                    prevAutoPage !== null &&
                    prevAutoPage !== visiblePage &&
                    Math.abs(visiblePage - prevAutoPage) === 1 &&
                    !creditedTodaySet.has(prevAutoPage)
                ) {
                    const prevAutoSecs = autoScrollPageDwellSecsRef.current[prevAutoPage] || 0;
                    const prevTargetSecs = getAutoScrollTargetSecondsRef.current(prevAutoPage, scrollMinutes);
                    const isPrevShort = prevAutoPage === 1 || prevAutoPage === 2;
                    const minTransitionSecs = isPrevShort
                        ? 1
                        : Math.max(1, prevTargetSecs * 0.25);

                    if (prevAutoSecs >= minTransitionSecs) {
                        creditedTodaySet.add(prevAutoPage);
                        autoScrollPageDwellSecsRef.current[prevAutoPage] = 0;
                        useHabitTracker.getState().recordQuranPageRead(prevAutoPage, Math.round(prevAutoSecs), true);
                    }
                }

                lastAutoScrollPageRef.current = visiblePage;

                if (creditedTodaySet.has(visiblePage)) {
                    return;
                }

                const nextAutoSecs = (autoScrollPageDwellSecsRef.current[visiblePage] || 0) + deltaSecs;
                autoScrollPageDwellSecsRef.current[visiblePage] = nextAutoSecs;

                const isCurrentShort = visiblePage === 1 || visiblePage === 2;
                const targetAutoSecs = getAutoScrollTargetSecondsRef.current(visiblePage, scrollMinutes);
                const inPageThresholdSecs = isCurrentShort
                    ? 1
                    : Math.max(1, targetAutoSecs * 0.55);

                if (nextAutoSecs >= inPageThresholdSecs) {
                    creditedTodaySet.add(visiblePage);
                    autoScrollPageDwellSecsRef.current[visiblePage] = 0;
                    useHabitTracker.getState().recordQuranPageRead(visiblePage, Math.round(nextAutoSecs), true);
                }
                return;
            }

            // ب) حالة القراءة اليدوية (تشمل الرأسية، الأفقية صفحة بصفحة، العرضية، والإنجليزية)
            lastAutoScrollPageRef.current = null;
            if (isJumpingRef.current) return;

            // في القراءة الأفقية: لا نحسب زمن البقاء أثناء السحب باليد أو حركة قلب الصفحة (220ms)
            if (isHorizontalMadinah && isHorizontalPagerBusy()) {
                return;
            }

            // كشف التقليب الأفقي السريع المتكرر (تصفح سريع للبحث عن سورة دون قراءة)
            if (isHorizontalMadinah) {
                const prevHPage = lastHorizontalPageRef.current;
                if (prevHPage !== null && prevHPage !== visiblePage) {
                    const elapsedSinceFlip = now - lastHorizontalFlipAtRef.current;
                    if (elapsedSinceFlip < 2500) {
                        horizontalQuickFlipCountRef.current += 1;
                        if (horizontalQuickFlipCountRef.current >= 2) {
                            lastRapidHorizontalFlipTimeRef.current = now;
                        }
                    } else if (elapsedSinceFlip >= 4000) {
                        horizontalQuickFlipCountRef.current = 0;
                    }
                    lastHorizontalFlipAtRef.current = now;
                    // عند قلب الصفحة أفقياً إلى صفحة جديدة: تصفير مؤقت الصفحة السابقة إذا لم تستوفِ مدتها كاملة
                    if (!creditedTodaySet.has(prevHPage)) {
                        habitPageDwellSecsRef.current[prevHPage] = 0;
                    }
                    continuousStaySecsRef.current = 0;
                } else if (prevHPage === null) {
                    lastHorizontalFlipAtRef.current = now;
                }
                lastHorizontalPageRef.current = visiblePage;
            } else {
                lastHorizontalPageRef.current = null;
            }

            const isRapidHorizontalCooldown =
                isHorizontalMadinah && (now - lastRapidHorizontalFlipTimeRef.current < 1500);
            const isRapidVerticalCooldown =
                !isHorizontalMadinah && (showRapidScrollToastRef.current || now - lastRapidScrollDetectedTimeRef.current < 1500);

            if (isRapidHorizontalCooldown || isRapidVerticalCooldown) {
                const prevP = lastActiveHabitPageRef.current;
                if (prevP !== null && !creditedTodaySet.has(prevP)) {
                    habitPageDwellSecsRef.current[prevP] = 0;
                }
                continuousStaySecsRef.current = 0;
                return;
            }

            let activeManualPage = visiblePage;
            const prevManualPage = lastActiveHabitPageRef.current;

            // في الوضع الرأسي المتصل: إذا أوشك القارئ على إتمام الصفحة السابقة (80% من وقتها فأكثر) وبقي 20% منها ظاهراً، نُكمل عدّها قبل الانتقال
            if (
                !isHorizontalMadinah &&
                (mode === 'mushaf' || (mode === 'madinah' && verticalMadinah)) &&
                prevManualPage !== null &&
                prevManualPage !== visiblePage &&
                Math.abs(visiblePage - prevManualPage) === 1 &&
                !creditedTodaySet.has(prevManualPage)
            ) {
                const prevDwell = habitPageDwellSecsRef.current[prevManualPage] || 0;
                const prevReq = getManualRequiredSecondsRef.current(prevManualPage);
                if (prevDwell >= prevReq * 0.8) {
                    const content = mushafContentRef.current;
                    if (content) {
                        const containerRect = content.getBoundingClientRect();
                        const prevPageEl = content.querySelector(
                            `.mushaf-page[data-page="${prevManualPage}"], .madinah-vertical-page[data-page="${prevManualPage}"], #page-${prevManualPage}, #madinah-page-${prevManualPage}`
                        ) as HTMLElement | null;
                        if (prevPageEl) {
                            const rect = prevPageEl.getBoundingClientRect();
                            const visibleOverlap = Math.min(containerRect.bottom, rect.bottom) - Math.max(containerRect.top, rect.top);
                            if (visibleOverlap >= containerRect.height * 0.20) {
                                activeManualPage = prevManualPage;
                            }
                        }
                    }
                }
            }

            // عند الانتقال إلى صفحة أخرى قبل استيفاء المدة المحددة لظهور الصفحة على الشاشة، يُصفَّر عدادها
            if (prevManualPage !== null && prevManualPage !== activeManualPage) {
                if (!creditedTodaySet.has(prevManualPage)) {
                    habitPageDwellSecsRef.current[prevManualPage] = 0;
                }
                continuousStaySecsRef.current = 0;
            }

            lastActiveHabitPageRef.current = activeManualPage;
            continuousStaySecsRef.current += deltaSecs;

            if (creditedTodaySet.has(activeManualPage)) {
                return;
            }

            const requiredManualSecs = getManualRequiredSecondsRef.current(activeManualPage);
            const nextManualSecs = (habitPageDwellSecsRef.current[activeManualPage] || 0) + deltaSecs;
            habitPageDwellSecsRef.current[activeManualPage] = nextManualSecs;
            manualActiveReadingSecsRef.current = continuousStaySecsRef.current;
            manualCumulativeRequiredSecsRef.current = requiredManualSecs;

            // احتساب الصفحة فور استيفاء مدة بقائها الظاهرة على الشاشة
            if (nextManualSecs >= requiredManualSecs) {
                creditedTodaySet.add(activeManualPage);
                habitPageDwellSecsRef.current[activeManualPage] = 0;
                useHabitTracker
                    .getState()
                    .recordQuranPageRead(activeManualPage, Math.round(nextManualSecs), false, requiredManualSecs);
            }
        }, 250);

        return () => {
            window.clearInterval(timer);
        };
    }, [
        getCurrentlyVisiblePage,
        isHorizontalPagerBusy,
        autoScrollStateRef,
        settingsRef,
        isJumpingRef,
        lastRapidScrollDetectedTimeRef,
        mushafContentRef,
    ]);

    return {
        pageWordCountsMap,
        getCurrentlyVisiblePage,
        getManualRequiredSecondsForPage,
        getAutoScrollTargetSecondsForPage,
        manualActiveReadingSecsRef,
        manualCumulativeRequiredSecsRef,
    };
};
