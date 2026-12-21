import React, { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react';
import { useKeepScreenAwake } from './useWakeLock';
import {
    ReadingMode,
    THEMES,
    getValidReaderForMode,
    DEFAULT_SETTINGS,
    getCurrentLayoutContext,
    getQuranThemeForLayout,
    getToolbarColorsForTheme,
    syncQuranThemeToStorage,
    getLinkedQuranThemeForHomeVariant,
    getEffectiveWordHighlightColor,
    resolveNonConflictingWordHighlightColor,
    isDarkQuranTheme,
    normalizeQuranFontId,
} from '../components/QuranReader/constants';
import { syncSystemStatusBar } from '../utils/styles/statusBar';
import {
    resolveReaderSettingsWithTheme,
    sanitizeRemovedThemeInStorage,
} from '../components/QuranReader/QuranReaderInlineModals';
import {
    getClusterForLanguage,
    saveClusterPosition,
    getClusterPosition,
    syncClusterSettings,
    getClusterSettings,
    getMadinahSettings,
    saveMadinahSettings,
    getMushafMadinahSelectedAyah,
    saveMushafMadinahSelectedAyah,
    getLatestQuranReadPosition,
    isMushafOrMadinahMode,
    isPerThemeReadingSettingsEnabled,
    getPerThemeReadingSettings,
    savePerThemeReadingSettings,
} from '../utils/quran/quranClusterSync';
import { getMadinahThemePalette, getMadinahBarPalette } from '../components/QuranReader/MadinahFrameSVG';
import { resolveQuranModalPalette } from '../components/QuranReader/modalThemeUtils';
import { quranData as quranJsonData } from '../utils/quran/quranData';
import { loadMadinahPageFont, preloadAdjacentMadinahFonts } from '../utils/quran/qpcMadinahData';

const DEFAULT_FONT_145_MIGRATION_KEY = 'quran_default_font_145_migrated_v1';

const migrateOldDefaultQuranFontSize = () => {
    try {
        if (typeof localStorage === 'undefined') return;
        if (localStorage.getItem(DEFAULT_FONT_145_MIGRATION_KEY) === 'true') return;
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (!key) continue;
            const lower = key.toLowerCase();
            if (lower.includes('madinah')) continue;
            if (key.startsWith('quran_settings') || (key.startsWith('quran_layout_') && key.includes('_settings'))) {
                const raw = localStorage.getItem(key);
                if (!raw) continue;
                try {
                    const parsed = JSON.parse(raw);
                    if (parsed && typeof parsed === 'object' && Number(parsed.fontSize) === 1.6) {
                        parsed.fontSize = 1.45;
                        localStorage.setItem(key, JSON.stringify(parsed));
                    }
                } catch {}
            }
        }
        localStorage.setItem(DEFAULT_FONT_145_MIGRATION_KEY, 'true');
    } catch {}
};

const DEFAULT_FONT_KITAB_MIGRATION_KEY = 'quran_default_font_kitab_migrated_v1';

const isVerticalOrHorizontalMushafSettingsKey = (key: string): boolean => {
    if (key === 'quran_settings_v' || key === 'quran_settings_h') return true;
    const lower = key.toLowerCase();
    if (
        lower.includes('madinah') ||
        lower.includes('translation') ||
        lower.includes('tafseer') ||
        lower.includes('meanings') ||
        lower.includes('bilingual') ||
        lower.includes('wird') ||
        lower.includes('memorization')
    ) {
        return false;
    }
    const isMushafVH = /_mushaf_(settings_)?[vh]$/.test(lower) || /_mushaf_[vh]$/.test(lower);
    if (!isMushafVH) return false;
    return (
        key.startsWith('quran_settings') ||
        key.startsWith('quran_layout_') ||
        key.startsWith('quran_theme_profile_v1_')
    );
};

const migrateOldDefaultQuranFontFamilyToKitab = () => {
    try {
        if (typeof localStorage === 'undefined') return;
        if (localStorage.getItem(DEFAULT_FONT_KITAB_MIGRATION_KEY) === 'true') return;
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (!key || !isVerticalOrHorizontalMushafSettingsKey(key)) continue;
            const raw = localStorage.getItem(key);
            if (!raw) continue;
            try {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object' && (!parsed.fontFamily || parsed.fontFamily === 'var(--font-amiri)')) {
                    parsed.fontFamily = 'var(--font-kitab)';
                    localStorage.setItem(key, JSON.stringify(parsed));
                }
            } catch {}
        }
        localStorage.setItem(DEFAULT_FONT_KITAB_MIGRATION_KEY, 'true');
    } catch {}
};

interface UseQuranThemeAndSettingsParams {
    readingMode: ReadingMode;
    readingModeRef: React.MutableRefObject<ReadingMode>;
    initialLandscape: boolean;
    isLandscape: boolean;
    isLandscapeRef: React.MutableRefObject<boolean>;
    navParams: any;
    language: string;
    isWirdMode: boolean;
    localIsMemorizationMode: boolean;
    isNightMode: boolean;
    themeKey: string;
    homeThemeVariant: any;
    themeSuffix: string;
    posSuffix: string;
    bookmarkSuffix: string;
    getScopedSuffix: (mode: string, landscapeFlag?: boolean) => string;
    initialSurah?: number;
    initialPage?: number;
    currentAyah: { s: number; a: number };
    setCurrentAyah: React.Dispatch<React.SetStateAction<{ s: number; a: number }>>;
    currentAyahRef: React.MutableRefObject<{ s: number; a: number }>;
    selectedAyahRef: React.MutableRefObject<{ s: number; a: number; page: number; juz: number } | null>;
    setHighlightedAyahId: React.Dispatch<React.SetStateAction<string | null>>;
    setVisiblePages: React.Dispatch<React.SetStateAction<number[]>>;
    getSavedModePosition: (targetMode: ReadingMode) => { s: number; a: number; isExplicit?: boolean } | null;
    prevReadingModeRef: React.MutableRefObject<ReadingMode>;
    isJumpingRef: React.MutableRefObject<boolean>;
    hasJumpedRef: React.MutableRefObject<boolean>;
    shouldSkipSavePositionRef: React.MutableRefObject<boolean>;
    isTransparentMode: boolean;
    setIsTransparentMode: React.Dispatch<React.SetStateAction<boolean>>;
    isHideToolbarsEnabledRef: React.MutableRefObject<boolean>;
    setIsHideToolbarsEnabled: React.Dispatch<React.SetStateAction<boolean>>;
    isLandscapeUIHidden: boolean;
    setIsLandscapeUIHidden: React.Dispatch<React.SetStateAction<boolean>>;
    showSajdahCard: boolean;
    setShowSajdahCard: React.Dispatch<React.SetStateAction<boolean>>;
    activeModals: string[];
    setActiveModals: React.Dispatch<React.SetStateAction<string[]>>;
    setIsFloatingMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
    loadBookmarksForMode: (targetMode: string) => any[];
    setBookmarks: React.Dispatch<React.SetStateAction<any[]>>;
    setQuranData: React.Dispatch<React.SetStateAction<any>>;
    scrollToAyahRef: React.MutableRefObject<(s: number, a: number, instant?: boolean, retries?: number, isPageJump?: boolean) => void>;
    jumpToAyahRef: React.MutableRefObject<(s: number, a: number, instant?: boolean, isPageJump?: boolean) => void>;
    stopAutoScrollRef: React.MutableRefObject<(showTimer?: boolean) => void>;
    stopAudioRef: React.MutableRefObject<() => void>;
    playAudioRef: React.MutableRefObject<(s: number, a: number) => void>;
    isPlayingRef: React.MutableRefObject<boolean>;
    pendingModeScrollRef: React.MutableRefObject<{ s: number; a: number; page: number; nonce?: number } | null>;
    modeScrollNonceRef: React.MutableRefObject<number>;
    setModeScrollNonce: React.Dispatch<React.SetStateAction<number>>;
    setMadinahVerticalJump?: React.Dispatch<React.SetStateAction<{ page: number; seq: number } | null>>;
    clearJumpTimersRef: React.MutableRefObject<() => void>;
}

export const useQuranThemeAndSettings = ({
    readingMode,
    readingModeRef,
    initialLandscape,
    isLandscape,
    isLandscapeRef,
    navParams,
    language,
    isWirdMode,
    localIsMemorizationMode,
    isNightMode,
    themeKey,
    homeThemeVariant,
    themeSuffix,
    posSuffix,
    bookmarkSuffix,
    getScopedSuffix,
    initialSurah,
    initialPage,
    currentAyah,
    setCurrentAyah,
    currentAyahRef,
    selectedAyahRef,
    setHighlightedAyahId,
    setVisiblePages,
    getSavedModePosition,
    prevReadingModeRef,
    isJumpingRef,
    hasJumpedRef,
    shouldSkipSavePositionRef,
    isTransparentMode,
    setIsTransparentMode,
    isHideToolbarsEnabledRef,
    setIsHideToolbarsEnabled,
    isLandscapeUIHidden,
    setIsLandscapeUIHidden,
    showSajdahCard,
    setShowSajdahCard,
    activeModals,
    setActiveModals,
    setIsFloatingMenuOpen,
    loadBookmarksForMode,
    setBookmarks,
    setQuranData,
    scrollToAyahRef,
    jumpToAyahRef,
    stopAutoScrollRef,
    stopAudioRef,
    playAudioRef,
    isPlayingRef,
    pendingModeScrollRef,
    modeScrollNonceRef,
    setModeScrollNonce,
    setMadinahVerticalJump,
    clearJumpTimersRef,
}: UseQuranThemeAndSettingsParams) => {
    const [settings, setSettings] = useState(() => {
        migrateOldDefaultQuranFontSize();
        migrateOldDefaultQuranFontFamilyToKitab();
        const mode = getScopedSuffix(readingMode, initialLandscape);
        sanitizeRemovedThemeInStorage(mode);
        const layout = getCurrentLayoutContext(navParams);
        const cluster = getClusterForLanguage(language);
        const effectiveScopeMode = isWirdMode ? 'wird' : localIsMemorizationMode ? 'memorization' : readingMode;
        const isMadinahInit = readingMode === 'madinah';
        const targetThemeId = getQuranThemeForLayout(layout, mode, readingMode);
        const fallbackThemeId = getLinkedQuranThemeForHomeVariant(homeThemeVariant);
        const defaultTheme = THEMES[targetThemeId as keyof typeof THEMES] || THEMES[fallbackThemeId as keyof typeof THEMES] || THEMES['gold'];
        const perThemeEnabled = isPerThemeReadingSettingsEnabled();
        const clusterSettings = perThemeEnabled
            ? getPerThemeReadingSettings(effectiveScopeMode, initialLandscape, defaultTheme.id)
            : (!isWirdMode && !localIsMemorizationMode)
                ? (isMadinahInit ? getMadinahSettings(initialLandscape) : getClusterSettings(cluster, readingMode, initialLandscape))
                : null;
        const saved = perThemeEnabled
            ? null
            : isMadinahInit
                ? (localStorage.getItem('quran_settings' + mode) || (!initialLandscape ? localStorage.getItem('quran_settings_madinah') : null))
                : localStorage.getItem('quran_settings' + mode);
        const base = clusterSettings || (saved ? JSON.parse(saved) : {});
        const validatedReader = getValidReaderForMode(readingMode, base.reader);
        const isEnglishTranslationOrBilingual = language === 'en' && (readingMode === 'translation' || readingMode === 'bilingual');
        const effectiveFontSize = base.fontSize !== undefined ? base.fontSize : (isMadinahInit ? 1.6 : (isEnglishTranslationOrBilingual ? 1.2 : 1.45));
        const defaultBg = !isDarkQuranTheme(defaultTheme) ? '#ffffff' : (defaultTheme.bg || '#000000');
        return resolveReaderSettingsWithTheme(
            {
                ...base,
                fontSize: effectiveFontSize,
                reader: validatedReader,
                fontFamily: normalizeQuranFontId(base.fontFamily || defaultTheme.font, effectiveScopeMode),
                textColor: base.textColor || defaultTheme.text,
                bgColor: base.bgColor || defaultBg,
                theme: base.theme || defaultTheme.id
            },
            defaultTheme,
            effectiveScopeMode,
            initialLandscape
        );
    });

    const settingsRef = useRef(settings);
    useEffect(() => { settingsRef.current = settings; }, [settings]);

    const [currentTheme, setCurrentTheme] = useState(() => {
        const mode = getScopedSuffix(readingMode, initialLandscape);
        const layout = getCurrentLayoutContext(navParams);
        const themeId = getQuranThemeForLayout(layout, mode, readingMode);
        const fallbackThemeId = getLinkedQuranThemeForHomeVariant(homeThemeVariant);
        return THEMES[themeId as keyof typeof THEMES] || THEMES[fallbackThemeId as keyof typeof THEMES] || THEMES['gold'];
    });

    const [toolbarColors, setToolbarColors] = useState(() => {
        const mode = getScopedSuffix(readingMode, initialLandscape);
        const layout = getCurrentLayoutContext(navParams);
        const themeId = getQuranThemeForLayout(layout, mode, readingMode);
        const fallbackThemeId = getLinkedQuranThemeForHomeVariant(homeThemeVariant);
        const theme = THEMES[themeId as keyof typeof THEMES] || THEMES[fallbackThemeId as keyof typeof THEMES] || THEMES['gold'];
        return getToolbarColorsForTheme(theme);
    });

    useEffect(() => {
        const isDarkTheme = isDarkQuranTheme(currentTheme);
        const isMushafFramed = !isLandscape && readingMode !== 'madinah' && settings.showMushafFrame !== false;
        const palette = getMadinahThemePalette(currentTheme);
        const defaultThemePageBg = (isDarkTheme ? (currentTheme?.bg || '#000000') : '#ffffff').trim().toLowerCase();
        const customPageBg =
            settings.bgColor &&
            settings.bgColor !== 'transparent' &&
            settings.bgColor !== 'rgba(0, 0, 0, 0)' &&
            settings.bgColor.trim().toLowerCase() !== defaultThemePageBg
                ? settings.bgColor
                : null;
        const resolvedPageBg = customPageBg || (isDarkTheme ? (currentTheme?.bg || '#000000') : '#FFFFFF');
        const shouldApplyBgToBars = Boolean(settings.applyBgToBarsAndHeader);
        const barColor =
            (shouldApplyBgToBars ? customPageBg : null) ||
            (readingMode !== 'madinah' && !isMushafFramed && isTransparentMode
                ? resolvedPageBg
                : (isDarkTheme ? palette.frameBg : '#FFFFFF'));
        syncSystemStatusBar(
            isDarkTheme,
            barColor,
            `quran:${currentTheme?.id || ''}:${readingMode}:${isLandscape ? 'land' : 'port'}:${isMushafFramed ? 'framed' : 'plain'}:${isTransparentMode ? 'trans' : 'solid'}:${barColor}`,
            barColor
        );
    }, [currentTheme, readingMode, isLandscape, settings.showMushafFrame, settings.bgColor, settings.applyBgToBarsAndHeader, isTransparentMode]);

    // Keep screen awake logic (reference-counted so leaving Quran never disables global/tour wake locks)
    useKeepScreenAwake(true, 'quran-reader');

    const updateSetting = (key: string, value: any) => {
        const layout = getCurrentLayoutContext(navParams);
        const effectiveScopeMode = isWirdMode ? 'wird' : localIsMemorizationMode ? 'memorization' : readingMode;
        const scopedSettingsKey = `quran_settings_${layout}_${effectiveScopeMode}_${isLandscape ? 'h' : 'v'}`;
        const newSettings = {
            ...settings,
            [key]: value,
            ...(key === 'highlightTextColor' ? { lockHighlightColor: true } : {}),
            ...(key === 'theme' ? { bgColor: isDarkQuranTheme(THEMES[value as keyof typeof THEMES]) ? (THEMES[value as keyof typeof THEMES]?.bg || '#000000') : '#ffffff' } : {}),
        };
        if (
            newSettings.wordHighlightEnabled &&
            ['highlightTextColor', 'theme', 'wordHighlightEnabled'].includes(key) &&
            newSettings.wordHighlightColor &&
            newSettings.wordHighlightColor !== 'auto'
        ) {
            const effectiveAyahHighlightColor =
                newSettings.highlightTextColor || currentTheme?.highlightText || currentTheme?.accent;
            const resolvedWordColor = resolveNonConflictingWordHighlightColor(
                effectiveAyahHighlightColor,
                newSettings.wordHighlightColor
            );
            if (resolvedWordColor !== newSettings.wordHighlightColor) {
                newSettings.wordHighlightColor = resolvedWordColor;
            }
        }
        const curS = currentAyahRef.current?.s || currentAyah?.s || 1;
        const curA = currentAyahRef.current?.a || currentAyah?.a || 1;
        const wasPlaying = key === 'reader' && isPlayingRef.current;
        if (wasPlaying) {
            stopAudioRef.current();
        }
        setSettings(newSettings);
        const hasColorChange = ['textColor', 'bgColor', 'highlightTextColor'].includes(key);
        const perThemeEnabled = isPerThemeReadingSettingsEnabled();
        if (!isWirdMode && !localIsMemorizationMode) {
            const cluster = getClusterForLanguage(language);
            if (perThemeEnabled) {
                savePerThemeReadingSettings(newSettings, readingMode, isLandscapeRef.current, currentTheme?.id, {
                    markCustomColors: hasColorChange,
                });
            } else if (readingMode === 'madinah') {
                saveMadinahSettings(newSettings, {
                    markCustomColors: hasColorChange,
                    isLandscape: isLandscapeRef.current,
                });
            } else {
                localStorage.setItem(scopedSettingsKey, JSON.stringify(newSettings));
                localStorage.setItem('quran_settings' + themeSuffix, JSON.stringify(newSettings));
                syncClusterSettings(cluster, newSettings, isLandscapeRef.current, {
                    markCustomColors: hasColorChange,
                    readingMode,
                });
            }
            if (!shouldSkipSavePositionRef.current) {
                if (isMushafOrMadinahMode(readingMode)) {
                    if (selectedAyahRef.current?.s && selectedAyahRef.current?.a) {
                        saveMushafMadinahSelectedAyah({
                            s: selectedAyahRef.current.s,
                            a: selectedAyahRef.current.a,
                            page: selectedAyahRef.current.page,
                            juz: selectedAyahRef.current.juz,
                            isExplicit: true,
                            ts: Date.now(),
                        });
                    } else {
                        saveClusterPosition(cluster, { s: curS, a: curA, isExplicit: false, ts: Date.now() }, isLandscapeRef.current, readingMode);
                    }
                } else {
                    saveClusterPosition(cluster, { s: curS, a: curA, isExplicit: Boolean(selectedAyahRef.current), ts: Date.now() }, isLandscapeRef.current, readingMode);
                }
            }
        } else if (perThemeEnabled) {
            savePerThemeReadingSettings(newSettings, effectiveScopeMode, isLandscapeRef.current, currentTheme?.id, {
                markCustomColors: hasColorChange,
            });
        } else {
            localStorage.setItem(scopedSettingsKey, JSON.stringify(newSettings));
            localStorage.setItem('quran_settings' + themeSuffix, JSON.stringify(newSettings));
            if (hasColorChange) {
                const orient = isLandscapeRef.current ? 'h' : 'v';
                if (isNightMode) {
                    localStorage.setItem(`quran_settings_${effectiveScopeMode}_night_colors_custom_${orient}`, 'true');
                } else {
                    localStorage.setItem(`quran_settings_${effectiveScopeMode}_colors_custom_${orient}`, 'true');
                }
            }
            window.dispatchEvent(new Event('settings-change'));
        }
        if (wasPlaying) {
            setTimeout(() => {
                playAudioRef.current(curS, curA);
            }, 200);
        }
    };

    const modeJumpResetTimerRef = useRef<number | null>(null);
    useEffect(() => {
        return () => {
            if (modeJumpResetTimerRef.current !== null) {
                window.clearTimeout(modeJumpResetTimerRef.current);
                modeJumpResetTimerRef.current = null;
            }
        };
    }, []);

    // Load settings based on orientation and mode synchronously before paint
    useLayoutEffect(() => {
        const mode = themeSuffix;
        sanitizeRemovedThemeInStorage(mode);

        const layout = getCurrentLayoutContext(navParams);
        const cluster = getClusterForLanguage(language);
        const effectiveScopeMode = isWirdMode ? 'wird' : localIsMemorizationMode ? 'memorization' : readingMode;
        const scopedSettingsKey = `quran_settings_${layout}_${effectiveScopeMode}_${isLandscape ? 'h' : 'v'}`;
        const isMadinah = readingMode === 'madinah';

        const themeId = getQuranThemeForLayout(layout, mode, readingMode);
        const fallbackThemeId = getLinkedQuranThemeForHomeVariant(homeThemeVariant);
        const newTheme = THEMES[themeId as keyof typeof THEMES] || THEMES[fallbackThemeId as keyof typeof THEMES] || THEMES['gold'];
        const perThemeEnabled = isPerThemeReadingSettingsEnabled();

        // Prefer per-theme profile when enabled, otherwise isolated mode+orientation settings
        let clusterSettings = null;
        if (perThemeEnabled) {
            clusterSettings = getPerThemeReadingSettings(effectiveScopeMode, isLandscape, newTheme.id);
        } else if (!isWirdMode && !localIsMemorizationMode) {
            clusterSettings = isMadinah
                ? getMadinahSettings(isLandscape)
                : getClusterSettings(cluster, readingMode, isLandscape);
        }
        const savedSettings = perThemeEnabled
            ? null
            : isMadinah
                ? (localStorage.getItem(scopedSettingsKey) || localStorage.getItem('quran_settings' + mode) || (!isLandscape ? localStorage.getItem('quran_settings_madinah') : null))
                : (localStorage.getItem(scopedSettingsKey) || localStorage.getItem('quran_settings' + mode));
        const baseSettings = clusterSettings || (savedSettings ? JSON.parse(savedSettings) : {});
        const validatedReader = getValidReaderForMode(localIsMemorizationMode ? 'mushaf' : readingMode, baseSettings.reader);
        const isEnglishTranslationOrBilingual = language === 'en' && (readingMode === 'translation' || readingMode === 'bilingual');
        const defaultFontSize = isMadinah ? 1.6 : (isEnglishTranslationOrBilingual ? 1.2 : 1.45);
        let effectiveFontSize = baseSettings.fontSize !== undefined ? baseSettings.fontSize : defaultFontSize;

        setCurrentTheme(newTheme);
        setToolbarColors(getToolbarColorsForTheme(newTheme));
        syncQuranThemeToStorage(newTheme, mode, readingMode);

        const defaultBg = !isDarkQuranTheme(newTheme) ? '#ffffff' : (newTheme.bg || '#000000');
        const resolvedSettings = resolveReaderSettingsWithTheme(
            {
                ...baseSettings,
                fontSize: effectiveFontSize,
                reader: validatedReader,
                bgColor: baseSettings.bgColor || defaultBg,
                textColor: baseSettings.textColor || newTheme.text,
                highlightTextColor: baseSettings.highlightTextColor || newTheme.highlightText || newTheme.accent,
                theme: baseSettings.theme || newTheme.id
            },
            newTheme,
            effectiveScopeMode,
            isLandscape
        );

        // Guard setSettings to avoid unnecessary re-renders
        setSettings(prev => {
            if (JSON.stringify(prev) === JSON.stringify(resolvedSettings)) return prev;
            return resolvedSettings;
        });

        const transSetting = perThemeEnabled
            ? Boolean(baseSettings.transparentMode)
            : localStorage.getItem('transparent_mode' + mode) === 'true';
        setIsTransparentMode(transSetting);

        const hideToolbarsSetting = perThemeEnabled
            ? Boolean(baseSettings.hideToolbarsEnabled)
            : localStorage.getItem('hide_toolbars_enabled' + mode) === 'true';
        if (isHideToolbarsEnabledRef.current !== hideToolbarsSetting) {
            setIsHideToolbarsEnabled(hideToolbarsSetting);
        }

        const currentModeBookmarks = loadBookmarksForMode(readingMode);
        setBookmarks(prev => {
            if (JSON.stringify(prev) === JSON.stringify(currentModeBookmarks)) return prev;
            return currentModeBookmarks;
        });

        const savedSajdah = localStorage.getItem('show_sajdah_card' + mode);
        const targetSajdah = perThemeEnabled
            ? (baseSettings.showSajdahCard !== undefined ? Boolean(baseSettings.showSajdahCard) : true)
            : (savedSajdah !== null ? savedSajdah === 'true' : true);
        if (showSajdahCard !== targetSajdah) setShowSajdahCard(targetSajdah);

        if (mode.endsWith('_h')) {
            setIsLandscapeUIHidden(true);
        } else {
            if (!hideToolbarsSetting && isLandscapeUIHidden !== false) setIsLandscapeUIHidden(false);
            else if (hideToolbarsSetting && isLandscapeUIHidden !== true) setIsLandscapeUIHidden(true);
        }

        const prevMode = prevReadingModeRef.current;
        const isModeChange = prevMode !== readingMode;

        let targetS = 1;
        let targetA = 1;
        let hasExplicitSelection = false;

        if (isWirdMode || localIsMemorizationMode) {
            if (selectedAyahRef.current?.s && selectedAyahRef.current?.a) {
                targetS = selectedAyahRef.current.s;
                targetA = selectedAyahRef.current.a;
                hasExplicitSelection = true;
            } else if (isModeChange && currentAyahRef.current?.s && currentAyahRef.current?.a) {
                targetS = currentAyahRef.current.s;
                targetA = currentAyahRef.current.a;
            } else {
                const modePos = getSavedModePosition(readingMode);
                targetS = modePos?.s || 1;
                targetA = modePos?.a || 1;
                hasExplicitSelection = Boolean(modePos?.isExplicit);
            }
        } else if (isModeChange) {
            // Switching between ANY reading modes preserves the live explicit selection first,
            // otherwise falls back to the live current scrolled/read ayah in the previous mode.
            if (selectedAyahRef.current?.s && selectedAyahRef.current?.a) {
                targetS = selectedAyahRef.current.s;
                targetA = selectedAyahRef.current.a;
                hasExplicitSelection = true;
            } else if (currentAyahRef.current?.s && currentAyahRef.current?.a) {
                targetS = currentAyahRef.current.s;
                targetA = currentAyahRef.current.a;
                hasExplicitSelection = false;
            } else {
                const latestUnified = getLatestQuranReadPosition();
                if (latestUnified?.s) {
                    targetS = latestUnified.s;
                    targetA = latestUnified.a || 1;
                    hasExplicitSelection = latestUnified.isExplicit === true;
                } else {
                    const modePos = getSavedModePosition(readingMode);
                    targetS = modePos?.s || 1;
                    targetA = modePos?.a || 1;
                    hasExplicitSelection = Boolean(modePos?.isExplicit);
                }
            }
        } else {
            if (selectedAyahRef.current?.s && selectedAyahRef.current?.a) {
                targetS = selectedAyahRef.current.s;
                targetA = selectedAyahRef.current.a;
                hasExplicitSelection = true;
            } else if (currentAyahRef.current?.s && currentAyahRef.current?.a) {
                targetS = currentAyahRef.current.s;
                targetA = currentAyahRef.current.a;
                hasExplicitSelection = false;
            } else {
                const latestUnified = getLatestQuranReadPosition();
                if (latestUnified?.s) {
                    targetS = latestUnified.s;
                    targetA = latestUnified.a || 1;
                    hasExplicitSelection = latestUnified.isExplicit === true;
                } else if (isMushafOrMadinahMode(readingMode)) {
                    const linkedSelected = getMushafMadinahSelectedAyah();
                    if (linkedSelected?.s) {
                        targetS = linkedSelected.s;
                        targetA = linkedSelected.a || 1;
                        hasExplicitSelection = true;
                    } else {
                        const modePos = getSavedModePosition(readingMode);
                        targetS = modePos?.s || 1;
                        targetA = modePos?.a || 1;
                        hasExplicitSelection = Boolean(modePos?.isExplicit);
                    }
                } else {
                    const clusterPos = getClusterPosition(cluster, readingMode, isLandscape);
                    if (clusterPos?.s) {
                        targetS = clusterPos.s;
                        targetA = clusterPos.a || 1;
                        hasExplicitSelection = Boolean(clusterPos.isExplicit);
                    } else {
                        const modePos = getSavedModePosition(readingMode);
                        targetS = modePos?.s || 1;
                        targetA = modePos?.a || 1;
                        hasExplicitSelection = Boolean(modePos?.isExplicit);
                    }
                }
            }
        }

        // Only stop activities if the reading mode actually changed, not just orientation
        if (isModeChange) {
            if (modeJumpResetTimerRef.current !== null) {
                window.clearTimeout(modeJumpResetTimerRef.current);
                modeJumpResetTimerRef.current = null;
            }
            clearJumpTimersRef.current?.();
            isJumpingRef.current = true;

            stopAudioRef.current();
            stopAutoScrollRef.current(false);
            setActiveModals([]);
            setIsFloatingMenuOpen(false);
            prevReadingModeRef.current = readingMode;

            // Immediately update currentAyah and highlighted ayah to the synced target
            setCurrentAyah({ s: targetS, a: targetA });
            currentAyahRef.current = { s: targetS, a: targetA };
            setHighlightedAyahId(hasExplicitSelection ? `ayah-${targetS}-${targetA}` : null);

            const sObj = quranJsonData.surahs[targetS - 1];
            const aObj = sObj?.ayahs?.[targetA - 1];
            const targetP = aObj?.page || 1;
            const targetJuz = aObj?.juz || 1;

            selectedAyahRef.current = hasExplicitSelection ? { s: targetS, a: targetA, page: targetP, juz: targetJuz } : null;

            if (readingMode === 'mushaf') {
                const nextPages = [...new Set([targetP, targetP + 1, targetP + 2, targetP - 1, targetP - 2])]
                    .filter(n => n > 0 && n <= 604)
                    .sort((a: number, b: number) => a - b);
                setVisiblePages(prev => {
                    if (prev.length === nextPages.length && prev.every((v, idx) => v === nextPages[idx])) {
                        return prev;
                    }
                    return nextPages;
                });
                const nextNonce = (modeScrollNonceRef.current || 0) + 1;
                modeScrollNonceRef.current = nextNonce;
                pendingModeScrollRef.current = { s: targetS, a: targetA, page: targetP, nonce: nextNonce };
                setModeScrollNonce(nextNonce);
            } else if (readingMode === 'madinah') {
                pendingModeScrollRef.current = null;
                loadMadinahPageFont(targetP).catch(() => {});
                preloadAdjacentMadinahFonts(targetP);
                const isVerticalMadinah = !navParams?.forceHorizontal && resolvedSettings?.madinahReadingDirection === 'vertical';
                if (isVerticalMadinah) {
                    setMadinahVerticalJump?.({ page: targetP, seq: Date.now() + Math.random() });
                }
                modeJumpResetTimerRef.current = window.setTimeout(() => {
                    modeJumpResetTimerRef.current = null;
                    isJumpingRef.current = false;
                }, isVerticalMadinah ? 320 : 60);
            } else {
                pendingModeScrollRef.current = null;
                modeJumpResetTimerRef.current = window.setTimeout(() => {
                    modeJumpResetTimerRef.current = null;
                    isJumpingRef.current = false;
                }, 450);
            }

            if (!isWirdMode && !localIsMemorizationMode && !shouldSkipSavePositionRef.current) {
                if (isMushafOrMadinahMode(readingMode)) {
                    if (hasExplicitSelection) {
                        saveMushafMadinahSelectedAyah({ s: targetS, a: targetA, page: targetP, juz: targetJuz, isExplicit: true, ts: Date.now() });
                    } else {
                        saveClusterPosition(cluster, { s: targetS, a: targetA, page: targetP, juz: targetJuz, isExplicit: false, ts: Date.now() }, isLandscape, readingMode);
                    }
                } else {
                    saveClusterPosition(cluster, { s: targetS, a: targetA, page: targetP, juz: targetJuz, isExplicit: hasExplicitSelection, ts: Date.now() }, isLandscape, readingMode);
                }
            }
        } else if (!hasJumpedRef.current && readingMode === 'madinah') {
            isJumpingRef.current = false;
        }

        const savedToolbarColors = localStorage.getItem('toolbar_colors_v2' + mode);
        if (savedToolbarColors) {
            try {
                const colors = JSON.parse(savedToolbarColors);
                // SANITIZER: Force solid colors for backgrounds
                Object.keys(colors).forEach(key => {
                    if (colors[key].bg && (colors[key].bg.includes('rgba') || colors[key].bg === 'transparent')) {
                        colors[key].bg = THEMES[themeId as keyof typeof THEMES]?.barBg || "#ffffff";
                    }
                    if (colors[key].border && (colors[key].border.includes('rgba') || colors[key].border === 'transparent')) {
                        colors[key].border = THEMES[themeId as keyof typeof THEMES]?.barBorder?.split(' ')[2] || "#e5e7eb";
                    }
                });
                setToolbarColors(colors);
            } catch (e) {}
        } else {
            setToolbarColors(getToolbarColorsForTheme(newTheme));
        }
    }, [themeSuffix, posSuffix, initialSurah, initialPage, localIsMemorizationMode, isWirdMode, isNightMode, homeThemeVariant, readingMode, language]);

    useEffect(() => {
        const handleThemeChange = () => {
            const modeSuffix = themeSuffix;
            const layout = getCurrentLayoutContext(navParams);
            const themeId = getQuranThemeForLayout(layout, modeSuffix, readingMode);
            const newTheme = THEMES[themeId as keyof typeof THEMES] || THEMES['gold'];

            setCurrentTheme(prev => {
                if (prev?.id === newTheme.id) return prev;
                return newTheme;
            });

            const effectiveScopeMode = isWirdMode ? 'wird' : localIsMemorizationMode ? 'memorization' : readingMode;
            const orientKey = isLandscapeRef.current ? 'h' : 'v';
            const scopedSettingsKey = `quran_settings_${layout}_${effectiveScopeMode}_${orientKey}`;
            const perThemeEnabled = isPerThemeReadingSettingsEnabled();
            const parsed = perThemeEnabled
                ? getPerThemeReadingSettings(effectiveScopeMode, isLandscapeRef.current, newTheme.id)
                : (isWirdMode || localIsMemorizationMode)
                    ? (() => {
                        const savedSettings = localStorage.getItem(scopedSettingsKey) || localStorage.getItem('quran_settings' + modeSuffix);
                        return savedSettings ? JSON.parse(savedSettings) : null;
                    })()
                    : readingMode === 'madinah'
                        ? (getMadinahSettings(isLandscapeRef.current) || (() => {
                            const savedSettings = localStorage.getItem(scopedSettingsKey) || localStorage.getItem('quran_settings' + modeSuffix);
                            return savedSettings ? JSON.parse(savedSettings) : null;
                        })())
                        : (getClusterSettings(getClusterForLanguage(language), readingMode, isLandscapeRef.current) || (() => {
                            const savedSettings = localStorage.getItem(scopedSettingsKey) || localStorage.getItem('quran_settings' + modeSuffix);
                            return savedSettings ? JSON.parse(savedSettings) : null;
                        })());
            if (parsed || readingMode === 'madinah' || isDarkQuranTheme(newTheme)) {
                const newSettings = resolveReaderSettingsWithTheme(parsed, newTheme, effectiveScopeMode, isLandscapeRef.current);
                setSettings(prev => {
                    if (JSON.stringify(prev) === JSON.stringify(newSettings)) return prev;
                    return newSettings;
                });
            } else {
                setSettings(prev => {
                    if (JSON.stringify(prev) === JSON.stringify(DEFAULT_SETTINGS)) return prev;
                    return DEFAULT_SETTINGS;
                });
            }

            const savedToolbarColors = localStorage.getItem('toolbar_colors_v2' + modeSuffix);
            if (savedToolbarColors) {
                try {
                    const parsedColors = JSON.parse(savedToolbarColors);
                    setToolbarColors(prev => {
                        if (JSON.stringify(prev) === JSON.stringify(parsedColors)) return prev;
                        return parsedColors;
                    });
                } catch (e) {}
            } else {
                const defaultColors = getToolbarColorsForTheme(newTheme);
                setToolbarColors(prev => {
                    if (JSON.stringify(prev) === JSON.stringify(defaultColors)) return prev;
                    return defaultColors;
                });
            }

            setQuranData(quranJsonData);

            const transSetting = perThemeEnabled
                ? Boolean(parsed?.transparentMode)
                : localStorage.getItem('transparent_mode' + modeSuffix) === 'true';
            if (isTransparentMode !== transSetting) setIsTransparentMode(transSetting);

            const hideToolbarsSetting = perThemeEnabled
                ? Boolean(parsed?.hideToolbarsEnabled)
                : localStorage.getItem('hide_toolbars_enabled' + modeSuffix) === 'true';
            if (isHideToolbarsEnabledRef.current !== hideToolbarsSetting) {
                setIsHideToolbarsEnabled(hideToolbarsSetting);
            }

            const savedBookmarks = localStorage.getItem('quran_bookmarks_list' + bookmarkSuffix);
            const parsedBookmarks = savedBookmarks ? JSON.parse(savedBookmarks) : [];
            setBookmarks(prev => {
                if (JSON.stringify(prev) === JSON.stringify(parsedBookmarks)) return prev;
                return parsedBookmarks;
            });

            const savedSajdah = localStorage.getItem('show_sajdah_card' + modeSuffix);
            const targetSajdah = perThemeEnabled
                ? (parsed?.showSajdahCard !== undefined ? Boolean(parsed.showSajdahCard) : true)
                : (savedSajdah !== null ? savedSajdah === 'true' : true);
            if (showSajdahCard !== targetSajdah) setShowSajdahCard(targetSajdah);

            if (modeSuffix.endsWith('_h')) {
                setIsLandscapeUIHidden(true);
            } else {
                if (!hideToolbarsSetting && isLandscapeUIHidden !== false) setIsLandscapeUIHidden(false);
                else if (hideToolbarsSetting && isLandscapeUIHidden !== true) setIsLandscapeUIHidden(true);
            }
        };
        const handleSettingsChange = () => {
            const mode = themeSuffix;
            const layout = getCurrentLayoutContext(navParams);
            const effectiveScopeMode = isWirdMode ? 'wird' : localIsMemorizationMode ? 'memorization' : readingMode;
            const orientKey = isLandscapeRef.current ? 'h' : 'v';
            const scopedSettingsKey = `quran_settings_${layout}_${effectiveScopeMode}_${orientKey}`;
            const activeThemeId = getQuranThemeForLayout(layout, mode, readingMode);
            const activeThemeObj = THEMES[activeThemeId as keyof typeof THEMES] || THEMES['gold'];
            const perThemeEnabled = isPerThemeReadingSettingsEnabled();
            const parsed = perThemeEnabled
                ? getPerThemeReadingSettings(effectiveScopeMode, isLandscapeRef.current, activeThemeObj.id)
                : (isWirdMode || localIsMemorizationMode)
                    ? (() => {
                        const saved = localStorage.getItem(scopedSettingsKey) || localStorage.getItem('quran_settings' + mode);
                        return saved ? JSON.parse(saved) : null;
                    })()
                    : readingMode === 'madinah'
                        ? (getMadinahSettings(isLandscapeRef.current) || (() => {
                            const saved = localStorage.getItem(scopedSettingsKey) || localStorage.getItem('quran_settings' + mode);
                            return saved ? JSON.parse(saved) : null;
                        })())
                        : (getClusterSettings(getClusterForLanguage(language), readingMode, isLandscapeRef.current) || (() => {
                            const saved = localStorage.getItem(scopedSettingsKey) || localStorage.getItem('quran_settings' + mode);
                            return saved ? JSON.parse(saved) : null;
                        })());
            if (parsed || readingMode === 'madinah' || isDarkQuranTheme(activeThemeObj)) {
                const newSettings = resolveReaderSettingsWithTheme(parsed, activeThemeObj, effectiveScopeMode, isLandscapeRef.current);
                setSettings(prev => {
                    if (JSON.stringify(prev) === JSON.stringify(newSettings)) return prev;
                    return newSettings;
                });
            }

            const savedToolbarColors = localStorage.getItem('toolbar_colors_v2' + mode);
            if (savedToolbarColors) {
                try {
                    const parsedColors = JSON.parse(savedToolbarColors);
                    setToolbarColors(prev => {
                        if (JSON.stringify(prev) === JSON.stringify(parsedColors)) return prev;
                        return parsedColors;
                    });
                } catch (e) {}
            }

            const transSetting = perThemeEnabled
                ? Boolean(parsed?.transparentMode)
                : localStorage.getItem('transparent_mode' + mode) === 'true';
            setIsTransparentMode(transSetting);

            const hideToolbarsSetting = perThemeEnabled
                ? Boolean(parsed?.hideToolbarsEnabled)
                : localStorage.getItem('hide_toolbars_enabled' + mode) === 'true';
            if (isHideToolbarsEnabledRef.current !== hideToolbarsSetting) {
                setIsHideToolbarsEnabled(hideToolbarsSetting);
                if (!isLandscapeRef.current) {
                    if (hideToolbarsSetting) {
                        setIsLandscapeUIHidden(true);
                    } else {
                        setIsLandscapeUIHidden(false);
                    }
                }
            }

            const savedBookmarks = localStorage.getItem('quran_bookmarks_list' + bookmarkSuffix);
            const parsedBookmarks = savedBookmarks ? JSON.parse(savedBookmarks) : [];
            setBookmarks(prev => {
                if (JSON.stringify(prev) === JSON.stringify(parsedBookmarks)) return prev;
                return parsedBookmarks;
            });

            const savedSajdah = localStorage.getItem('show_sajdah_card' + mode);
            const targetSajdah = perThemeEnabled
                ? (parsed?.showSajdahCard !== undefined ? Boolean(parsed.showSajdahCard) : true)
                : (savedSajdah !== null ? savedSajdah === 'true' : true);
            if (showSajdahCard !== targetSajdah) setShowSajdahCard(targetSajdah);
        };

        window.addEventListener('theme-change', handleThemeChange);
        window.addEventListener('themeChanged', handleThemeChange);
        window.addEventListener('settings-change', handleSettingsChange);
        return () => {
            window.removeEventListener('theme-change', handleThemeChange);
            window.removeEventListener('themeChanged', handleThemeChange);
            window.removeEventListener('settings-change', handleSettingsChange);
        };
    }, [themeSuffix, bookmarkSuffix, readingMode]);

    useLayoutEffect(() => {
        const root = document.documentElement;
        const t = currentTheme;

        // Set Theme CSS Variables
        const fallbackThemeBg = !isDarkQuranTheme(t) ? '#ffffff' : (t.bg || '#000000');
        const resolvedBgVar = (settings.bgColor && settings.bgColor !== 'transparent') ? settings.bgColor : fallbackThemeBg;
        const resolvedTextVar = (settings.textColor && settings.textColor !== 'transparent') ? settings.textColor : t.text;
        const resolvedHighlightVar = (settings.highlightTextColor && settings.highlightTextColor !== 'transparent')
            ? settings.highlightTextColor
            : ((t as any).highlightText || t.accent || (t as any).palette?.[0]);

        root.style.setProperty('--qr-bg', resolvedBgVar);
        root.style.setProperty('background-color', resolvedBgVar, 'important');
        document.body.style.setProperty('background-color', resolvedBgVar, 'important');
        root.style.setProperty('--qr-text', resolvedTextVar);
        root.style.setProperty('--qr-fontFamily', settings.fontFamily || t.font);
        root.style.setProperty('--qr-bar-bg', t.barBg);
        root.style.setProperty('--qr-bar-text', t.barText);
        root.style.setProperty('--qr-bar-border', t.barBorder);
        root.style.setProperty('--qr-btn-bg', t.btnBg);
        root.style.setProperty('--qr-btn-text', t.btnText);
        root.style.setProperty('--qr-accent', t.accent || (t as any).palette?.[0]);
        root.style.setProperty('--qr-accent-text', t.accentText || '#ffffff');
        const liveModalPalette = resolveQuranModalPalette(t, settings);
        root.style.setProperty('--qr-modal-bg', liveModalPalette.modalBg);
        root.style.setProperty('--qr-modal-text', liveModalPalette.modalText);
        root.style.setProperty('--qr-header-bg', liveModalPalette.headerBg);
        root.style.setProperty('--qr-header-text', liveModalPalette.headerAccent);
        root.style.setProperty('--qr-card-bg', liveModalPalette.cardBg);
        root.style.setProperty('--qr-card-text', liveModalPalette.cardText);
        root.style.setProperty('--qr-card-border', t.cardBorder);
        root.style.setProperty('--qr-sajdah', t.sajdah);
        const ayahHighlightText = resolvedHighlightVar;
        root.style.setProperty('--qr-highlight-text', ayahHighlightText);

        const wordColors = getEffectiveWordHighlightColor(ayahHighlightText, settings.wordHighlightColor, t.id);
        root.style.setProperty('--qr-word-highlight-bg', wordColors.bg);
        root.style.setProperty('--qr-word-highlight-text', wordColors.text);
        root.style.setProperty('--qr-word-highlight-shadow', wordColors.shadow);

        root.style.setProperty('--color-sajdah', t.sajdah);
        root.style.setProperty('--search-result-bg', t.cardBg);
        root.style.setProperty('--search-result-border', t.accent || (t as any).palette?.[0]);
        root.style.setProperty('--search-result-text', t.cardText);

        // Keep global .dark class bound ONLY to Night Mode / dark Quran theme, never custom reading bg/text colors
        const isDark = isNightMode || isDarkQuranTheme(t);
        if (isDark) document.documentElement.classList.add('dark');
        else document.documentElement.classList.remove('dark');

        // Signal that quran context variables have been set to avoid other contexts overwriting them
        window.dispatchEvent(new CustomEvent('quran-vars-applied', { detail: { themeId: t.id } }));

        return () => {
            if (!isNightMode) {
                document.documentElement.classList.remove('dark');
            }
        };
    }, [currentTheme, themeKey, readingMode, settings.highlightTextColor, settings.wordHighlightColor, settings.textColor, settings.bgColor, settings.fontFamily, activeModals, isNightMode]);

    const initialPinchDistanceRef = useRef<number | null>(null);
    const initialPinchFontSizeRef = useRef<number | null>(null);

    const handleTouchStart = (e: React.TouchEvent) => {
        if (readingModeRef.current === 'madinah') return;
        if (e.touches.length === 2) {
            const touch1 = e.touches[0];
            const touch2 = e.touches[1];
            const distance = Math.hypot(touch1.clientX - touch2.clientX, touch1.clientY - touch2.clientY);
            initialPinchDistanceRef.current = distance;
            initialPinchFontSizeRef.current = settings.fontSize;
        }
    };

    const handleTouchMove = (e: React.TouchEvent) => {
        if (readingModeRef.current === 'madinah') return;
        if (e.touches.length === 2 && initialPinchDistanceRef.current !== null && initialPinchFontSizeRef.current !== null) {
            const touch1 = e.touches[0];
            const touch2 = e.touches[1];
            const distance = Math.hypot(touch1.clientX - touch2.clientX, touch1.clientY - touch2.clientY);

            const scaleFactor = distance / initialPinchDistanceRef.current;
            const rawFontSize = Math.min(Math.max(initialPinchFontSizeRef.current * scaleFactor, 0.5), 5.0);
            const newFontSize = parseFloat(rawFontSize.toFixed(2));

            setSettings(prev => ({ ...prev, fontSize: newFontSize }));
        }
    };

    const handleTouchEnd = () => {
        if (readingModeRef.current === 'madinah') {
            initialPinchDistanceRef.current = null;
            initialPinchFontSizeRef.current = null;
            return;
        }
        if (initialPinchDistanceRef.current !== null) {
            const roundedFontSize = parseFloat(Number(settingsRef.current.fontSize || 1).toFixed(2));
            const updated = { ...settingsRef.current, fontSize: roundedFontSize };
            setSettings(updated);
            if (isPerThemeReadingSettingsEnabled()) {
                const effectiveScopeMode = isWirdMode ? 'wird' : localIsMemorizationMode ? 'memorization' : readingModeRef.current;
                savePerThemeReadingSettings(updated, effectiveScopeMode, isLandscapeRef.current, currentTheme?.id);
            } else {
                localStorage.setItem('quran_settings' + themeSuffix, JSON.stringify(updated));
                if (!isWirdMode && !localIsMemorizationMode) {
                    const cluster = getClusterForLanguage(language);
                    syncClusterSettings(cluster, updated, isLandscapeRef.current, { readingMode: readingModeRef.current });
                } else {
                    window.dispatchEvent(new Event('settings-change'));
                }
            }
        }
        initialPinchDistanceRef.current = null;
        initialPinchFontSizeRef.current = null;
    };

    const getToolbarStyle = (type: string, defaultBg: string, defaultText: string, defaultBorder: string) => {
        const config = toolbarColors[type];
        let bg = config?.bg || defaultBg || "#ffffff";

        // Final safety check: if bg is rgba or transparent, use a solid fallback
        if (!bg || bg.includes('rgba') || bg === 'transparent') {
            bg = currentTheme.barBg || "#ffffff";
        }

        const isMainBar = type === 'top-toolbar' || type === 'bottom-toolbar';

        // Apply transparency if enabled (only for main bars); keep all reading toolbars & buttons completely flat
        let finalBg = bg;
        const backdrop = 'none';
        const finalShadow = 'none';

        if (isTransparentMode && isMainBar) {
            finalBg = 'transparent';
        }

        return {
            backgroundColor: finalBg,
            color: config?.text || defaultText,
            borderTop: 'none',
            borderBottom: 'none',
            borderLeft: 'none',
            borderRight: 'none',
            outline: 'none',
            fontFamily: config?.font || 'inherit',
            opacity: 1,
            backdropFilter: backdrop,
            WebkitBackdropFilter: backdrop,
            boxShadow: finalShadow
        };
    };

    const madinahMenuVars = useMemo(() => {
        const modalPalette = resolveQuranModalPalette(currentTheme, settings);
        const isDark = modalPalette.isDark;
        const isDeepBlack = modalPalette.isDeepBlack;
        const rawAccent = currentTheme?.accent || '#10b981';
        const flatAccent = isDeepBlack
            ? (rawAccent.toLowerCase() !== '#27272a' && rawAccent.toLowerCase() !== '#000000' ? rawAccent : '#e4e4e7')
            : modalPalette.headerAccent;
        const hasSixHexAccent = /^#[0-9a-fA-F]{6}$/.test(flatAccent);
        const flatBorderSubtle = isDark
            ? 'rgba(255, 255, 255, 0.16)'
            : (hasSixHexAccent ? `${flatAccent}44` : 'rgba(15, 23, 42, 0.16)');
        const flatBorderStrong = isDark
            ? 'rgba(255, 255, 255, 0.28)'
            : (hasSixHexAccent ? `${flatAccent}88` : 'rgba(15, 23, 42, 0.28)');
        const flatBarBorder = isDark
            ? 'rgba(255, 255, 255, 0.20)'
            : (hasSixHexAccent ? `${flatAccent}55` : 'rgba(15, 23, 42, 0.20)');

        const baseFlatVars: Record<string, string> = {
            '--qr-modal-bg': modalPalette.modalBg,
            '--qr-modal-text': modalPalette.modalText,
            '--qr-flat-accent': flatAccent,
            '--qr-flat-border-subtle': flatBorderSubtle,
            '--qr-flat-border-strong': flatBorderStrong,
            '--qr-flat-bar-border': flatBarBorder,
            '--qr-flat-surface': modalPalette.cardBg,
            '--qr-toolbar-bg': isDark ? modalPalette.modalBg : '#ffffff',
            '--qr-flat-icon-text': isDeepBlack && flatAccent === '#e4e4e7' ? '#09090b' : modalPalette.selectedText,
            '--madinah-menu-bg': modalPalette.modalBg,
            '--madinah-topbar-bg': modalPalette.modalBg,
            '--madinah-menu-surface': modalPalette.cardBg,
            '--madinah-menu-header-bg': modalPalette.headerBg,
            '--madinah-menu-text': modalPalette.modalText,
            '--madinah-menu-border': flatAccent,
            '--madinah-menu-border-strong': flatBorderStrong,
            '--madinah-menu-border-subtle': flatBorderSubtle,
            '--madinah-menu-accent': modalPalette.selectedBg,
            '--madinah-menu-icon-text': modalPalette.selectedText,
        };

        const palette = getMadinahBarPalette(currentTheme);
        const isThemeDark = isDarkQuranTheme(currentTheme);
        const defaultThemePageBg = (isThemeDark ? (currentTheme?.bg || '#000000') : '#ffffff').trim().toLowerCase();
        const customPageBg =
            settings.bgColor &&
            settings.bgColor !== 'transparent' &&
            settings.bgColor !== 'rgba(0, 0, 0, 0)' &&
            settings.bgColor.trim().toLowerCase() !== defaultThemePageBg
                ? settings.bgColor
                : null;
        const shouldApplyBgToBars = Boolean(settings.applyBgToBarsAndHeader);
        const activeBarAndHeaderBg = shouldApplyBgToBars ? customPageBg : null;
        const resolvedSelectedText =
            settings.textColor &&
            settings.textColor !== 'transparent' &&
            settings.textColor !== 'rgba(0, 0, 0, 0)'
                ? settings.textColor
                : (currentTheme?.text || (isThemeDark ? '#ffffff' : '#000000'));
        const activeBarAndHeaderText = Boolean(settings.applyTextToBarsAndHeader) ? resolvedSelectedText : null;
        return {
            ...baseFlatVars,
            '--qr-toolbar-bg': activeBarAndHeaderBg || (isThemeDark ? palette.frameBg : '#ffffff'),
            ...(activeBarAndHeaderBg ? { '--qr-surah-header-bg': activeBarAndHeaderBg } : {}),
            ...(activeBarAndHeaderText ? { '--qr-toolbar-text': activeBarAndHeaderText, '--qr-surah-header-text': activeBarAndHeaderText } : {}),
            '--madinah-shell-bg': palette.frameBg,
            '--madinah-menu-gold': palette.gold,
        } as React.CSSProperties;
    }, [readingMode, currentTheme, settings.bgColor, settings.applyBgToBarsAndHeader, settings.textColor, settings.applyTextToBarsAndHeader, settings.highlightTextColor]);

    return {
        settings,
        setSettings,
        settingsRef,
        currentTheme,
        setCurrentTheme,
        toolbarColors,
        setToolbarColors,
        updateSetting,
        handleTouchStart,
        handleTouchMove,
        handleTouchEnd,
        getToolbarStyle,
        madinahMenuVars,
    };
};
