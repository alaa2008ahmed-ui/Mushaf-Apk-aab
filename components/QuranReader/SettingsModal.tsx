import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Check } from 'lucide-react';
import { READERS, THEMES, DEFAULT_SETTINGS, PREDEFINED_QURAN_COLORS, toArabic, isDarkQuranTheme, isLegacyThemeBgColor, ReadingMode, getReadersForMode, getValidReaderForMode, FONTS, FONT_NAMES_EN, ENGLISH_FONTS, normalizeQuranFontId, getTafseerDisplayName, WORD_HIGHLIGHT_COLOR_OPTIONS, getEffectiveWordHighlightColor, resolveNonConflictingWordHighlightColor } from './constants';
import { getQuranThemeIdForLayout } from '../../utils/quran/quranThemeHelper';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { getReciterDisplayName } from '../../utils/quran/listenQuranTranslations';
import { resolveQuranModalPalette } from './modalThemeUtils';
import {
    ColorToggleField,
    COLOR_TOGGLE_TOOLTIP_DURATION_MS,
    getColorToggleTooltipText,
    hasUsedColorToggleTooltip,
    markColorToggleTooltipUsed,
} from './colorToggleTooltipUtils';

import { getMadinahThemePalette } from './MadinahFrameSVG';
import {
    MADINAH_FRAME_DESIGNS,
    MadinahFrameMiniPreview,
    normalizeMadinahFrameDesign,
    getSurahHeaderDesignForFrame,
} from './madinahFrameDesigns';
import { getClusterForLanguage, syncClusterSettings, getMadinahSettings, saveMadinahSettings, getClusterSettings, isPerThemeReadingSettingsEnabled, savePerThemeReadingSettings } from '../../utils/quran/quranClusterSync';
import { registerBackInterceptor } from '../../hooks/useBackButton';
import { useShowPageGuides } from '../../utils/app/guideManager';
import { QuranSpotlightGuide } from './QuranSpotlightGuide';
import { getQuranSettingsGuideSteps } from './quranGuideSteps';

interface SettingsModalProps {
    onClose: () => void;
    onOpenModal?: (modalName: string, params?: any) => void;
    showToast?: (msg: string) => void;
    isLandscape?: boolean;
    storageLandscape?: boolean;
    readingMode?: string;
    modeSuffix?: string;
    isFromHomeScreenSettings?: boolean;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ 
    onClose, 
    onOpenModal = () => {}, 
    showToast = () => {}, 
    isLandscape = false, 
    storageLandscape,
    readingMode = 'mushaf', 
    modeSuffix = '',
    isFromHomeScreenSettings = false
}) => {
    const { language } = useLanguage();
    const { theme, themeKey, isNightMode, homeThemeVariant } = useTheme();
    const isEn = language === 'en';
    const isMadinahMode = readingMode === 'madinah';
    const [isClosing, setIsClosing] = useState(false);

    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    const [activeColorField, setActiveColorField] = useState<'textColor' | 'bgColor' | 'highlightTextColor' | null>(null);
    const [activeTooltipField, setActiveTooltipField] = useState<ColorToggleField | null>(null);
    const tooltipTimerRef = useRef<number | null>(null);

    const clearTooltipTimer = useCallback(() => {
        if (tooltipTimerRef.current !== null) {
            window.clearTimeout(tooltipTimerRef.current);
            tooltipTimerRef.current = null;
        }
    }, []);

    const hideTooltip = useCallback(() => {
        clearTooltipTimer();
        setActiveTooltipField(null);
    }, [clearTooltipTimer]);

    const showPageGuides = useShowPageGuides();
    const [isGuideOpen, setIsGuideOpen] = useState(false);
    const isGuideOpenRef = useRef(isGuideOpen);
    isGuideOpenRef.current = isGuideOpen;

    useEffect(() => {
        if (!showPageGuides && isGuideOpen) {
            setIsGuideOpen(false);
        }
    }, [showPageGuides, isGuideOpen]);

    const handleClose = () => {
        setIsGuideOpen(false);
        hideTooltip();
        onCloseRef.current();
    };

    useEffect(() => {
        const interceptor = () => {
            if (isGuideOpenRef.current) {
                setIsGuideOpen(false);
                return true;
            }
            hideTooltip();
            onCloseRef.current();
            return true;
        };
        const unregister = registerBackInterceptor(interceptor);
        return unregister;
    }, [hideTooltip]);

    const formatFontSize = (val: any) => {
        const num = parseFloat(val);
        if (isNaN(num)) return "1.00";
        return num.toFixed(2);
    };

    const effectiveStorageLandscape = storageLandscape !== undefined ? storageLandscape : isLandscape;
    const orient = effectiveStorageLandscape ? 'h' : 'v';
    const isWirdOrMem = modeSuffix.startsWith('_wird_') || modeSuffix.startsWith('_memorization_');
    const scopeMode = modeSuffix.startsWith('_wird_')
        ? 'wird'
        : modeSuffix.startsWith('_memorization_')
            ? 'memorization'
            : readingMode;

    const settingsGuideSteps = useMemo(
        () =>
            getQuranSettingsGuideSteps({
                isMadinahMode,
                isStorageLandscape: effectiveStorageLandscape,
                readingMode,
            }),
        [isMadinahMode, effectiveStorageLandscape, readingMode]
    );

    const readSettingsForMode = () => {
        if (isWirdOrMem) {
            const savedScoped = localStorage.getItem('quran_settings' + modeSuffix);
            return savedScoped ? JSON.parse(savedScoped) : {};
        }
        if (isMadinahMode) {
            const madinahSaved = getMadinahSettings(effectiveStorageLandscape);
            if (madinahSaved) return madinahSaved;
            const savedMadinah = modeSuffix ? localStorage.getItem('quran_settings' + modeSuffix) : null;
            return savedMadinah ? JSON.parse(savedMadinah) : {};
        }
        const clusterSaved = getClusterSettings(getClusterForLanguage(language), readingMode as ReadingMode, effectiveStorageLandscape);
        if (clusterSaved) return clusterSaved;
        const saved = localStorage.getItem('quran_settings' + modeSuffix);
        return saved ? JSON.parse(saved) : {};
    };

    const normalizeNightSettingsForModal = (resolved: any, themeId: string) => {
        const themeObj = THEMES[themeId as keyof typeof THEMES];
        if (isDarkQuranTheme(themeObj)) {
            const customKey = `quran_settings_${scopeMode}_night_colors_custom_${orient}`;
            const scopedCustom = localStorage.getItem(customKey);
            const hasCustomNight = scopedCustom !== null
                ? scopedCustom === 'true'
                : (isMadinahMode && !effectiveStorageLandscape && localStorage.getItem('quran_settings_madinah_night_colors_custom') === 'true');
            if (!hasCustomNight) {
                resolved.bgColor = themeObj?.bg || '#000000';
                resolved.textColor = themeObj?.text || '#ffffff';
                resolved.theme = themeObj?.id || 'deep_black';
            }
        }
        return resolved;
    };

    const buildResolvedSettings = (baseSettings: any) => {
        const cloned = { ...(baseSettings || {}) };
        if (cloned.fontSize !== undefined) {
            cloned.fontSize = parseFloat(Number(cloned.fontSize).toFixed(2));
        } else if (isEn && (readingMode === 'translation' || readingMode === 'bilingual')) {
            cloned.fontSize = 1.2;
        }
        if (readingMode === 'translation' && !cloned.fontFamily) {
            cloned.fontFamily = ENGLISH_FONTS[0].id;
        }
        const resolved = { ...DEFAULT_SETTINGS, ...(isMadinahMode ? { fontSize: 1.6 } : {}), ...cloned };
        const activeId = getQuranThemeIdForLayout(modeSuffix, undefined, readingMode) || resolved.theme || 'black';
        normalizeNightSettingsForModal(resolved, activeId);
        const activeThemeObj = THEMES[activeId as keyof typeof THEMES];
        if (!isDarkQuranTheme(activeThemeObj)) {
            const customFlag = localStorage.getItem(`quran_settings_${scopeMode}_colors_custom_${orient}`);
            const hasCustomDayColors = customFlag !== null
                ? customFlag === 'true'
                : (isMadinahMode && !effectiveStorageLandscape && localStorage.getItem('quran_settings_madinah_colors_custom') === 'true');
            if (!hasCustomDayColors || !resolved.bgColor || isLegacyThemeBgColor(resolved.bgColor)) {
                resolved.bgColor = '#ffffff';
            }
        }
        if (resolved.theme === 'deep_black' && resolved.textColor?.toLowerCase() === '#f59e0b') {
            resolved.textColor = '#ffffff';
        }
        return resolved;
    };

    const [settings, setSettings] = useState(() => buildResolvedSettings(readSettingsForMode()));

    const [showSajdahCard, setShowSajdahCard] = useState(() => {
        const saved = localStorage.getItem('show_sajdah_card' + modeSuffix);
        return saved !== null ? saved === 'true' : true;
    });
    const [isHideToolbarsEnabled, setIsHideToolbarsEnabled] = useState(() => {
        const saved = localStorage.getItem('hide_toolbars_enabled' + modeSuffix);
        return saved !== null ? saved === 'true' : false;
    });

    useEffect(() => {
        const handleSettingsUpdate = () => {
            setSettings(buildResolvedSettings(readSettingsForMode()));
            const savedSajdah = localStorage.getItem('show_sajdah_card' + modeSuffix);
            setShowSajdahCard(savedSajdah !== null ? savedSajdah === 'true' : true);
            const savedHide = localStorage.getItem('hide_toolbars_enabled' + modeSuffix);
            setIsHideToolbarsEnabled(savedHide !== null ? savedHide === 'true' : false);
        };
        handleSettingsUpdate();
        window.addEventListener('theme-change', handleSettingsUpdate);
        window.addEventListener('themeChanged', handleSettingsUpdate);
        window.addEventListener('settings-change', handleSettingsUpdate);
        return () => {
            window.removeEventListener('theme-change', handleSettingsUpdate);
            window.removeEventListener('themeChanged', handleSettingsUpdate);
            window.removeEventListener('settings-change', handleSettingsUpdate);
        };
    }, [modeSuffix, isMadinahMode, effectiveStorageLandscape, language, readingMode]);

    const activeThemeId = getQuranThemeIdForLayout(modeSuffix, undefined, readingMode) || settings.theme || 'black';
    const modalTheme = THEMES[activeThemeId as keyof typeof THEMES] || THEMES.black;

    const [isFrameMenuOpen, setIsFrameMenuOpen] = useState(false);
    const frameSectionRef = useRef<HTMLDivElement>(null);

    const tooltipScopeKey = `${isFromHomeScreenSettings ? 'home_settings' : 'reader_settings'}:${scopeMode}_${orient}`;

    const showTooltipForField = useCallback((field: ColorToggleField) => {
        clearTooltipTimer();
        if (hasUsedColorToggleTooltip(field, tooltipScopeKey)) {
            setActiveTooltipField(null);
            return;
        }
        setActiveTooltipField(field);
        tooltipTimerRef.current = window.setTimeout(() => {
            tooltipTimerRef.current = null;
            setActiveTooltipField(null);
        }, COLOR_TOGGLE_TOOLTIP_DURATION_MS);
    }, [clearTooltipTimer, tooltipScopeKey]);

    useEffect(() => {
        if (activeColorField !== 'textColor' && activeColorField !== 'bgColor') {
            hideTooltip();
        }
    }, [activeColorField, hideTooltip]);

    useEffect(() => {
        return () => {
            clearTooltipTimer();
        };
    }, [clearTooltipTimer]);

    const PREDEFINED_COLORS = PREDEFINED_QURAN_COLORS;

    const renderCheckerboard = (color: string) => {
        if (color === 'transparent' || color === 'rgba(0, 0, 0, 0)') {
            return {
                backgroundColor: '#ffffff',
                backgroundImage: 'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%)',
                backgroundSize: '8px 8px'
            };
        }
        return { backgroundColor: color };
    };

    const cluster = getClusterForLanguage(language);

    const updateSettings = (updates: Record<string, any>) => {
        const newSettings = {
            ...settings,
            ...updates,
            ...('highlightTextColor' in updates ? { lockHighlightColor: true } : {}),
        };
        const hasHighlightRelatedChange = Object.keys(updates).some((k) =>
            ['highlightTextColor', 'theme', 'wordHighlightEnabled'].includes(k)
        );
        if (
            newSettings.wordHighlightEnabled &&
            hasHighlightRelatedChange &&
            newSettings.wordHighlightColor &&
            newSettings.wordHighlightColor !== 'auto'
        ) {
            const effectiveAyahHighlightColor =
                (newSettings.highlightTextColor && newSettings.highlightTextColor !== 'transparent' ? newSettings.highlightTextColor : null) ||
                modalTheme?.highlightText ||
                modalTheme?.accent;
            const resolvedWordColor = resolveNonConflictingWordHighlightColor(
                effectiveAyahHighlightColor,
                newSettings.wordHighlightColor
            );
            if (resolvedWordColor !== newSettings.wordHighlightColor) {
                newSettings.wordHighlightColor = resolvedWordColor;
            }
        }
        setSettings(newSettings);
        const hasColorChange = Object.keys(updates).some((k) =>
            ['textColor', 'bgColor', 'highlightTextColor'].includes(k)
        );
        if (isWirdOrMem) {
            if (isPerThemeReadingSettingsEnabled()) {
                savePerThemeReadingSettings(newSettings, scopeMode, effectiveStorageLandscape, undefined, {
                    markCustomColors: hasColorChange,
                });
                return;
            }
            localStorage.setItem(`quran_settings_modern_${scopeMode}_${orient}`, JSON.stringify(newSettings));
            localStorage.setItem('quran_settings' + modeSuffix, JSON.stringify(newSettings));
            if (hasColorChange) {
                if (isNightMode) {
                    localStorage.setItem(`quran_settings_${scopeMode}_night_colors_custom_${orient}`, 'true');
                } else {
                    localStorage.setItem(`quran_settings_${scopeMode}_colors_custom_${orient}`, 'true');
                }
            }
            window.dispatchEvent(new Event('settings-change'));
            return;
        }
        if (isMadinahMode) {
            saveMadinahSettings(newSettings, {
                markCustomColors: hasColorChange,
                isLandscape: effectiveStorageLandscape,
            });
            return;
        }
        syncClusterSettings(cluster, newSettings, effectiveStorageLandscape, {
            markCustomColors: hasColorChange,
            readingMode: readingMode as ReadingMode,
        });
    };

    const updateSetting = (key: string, value: any) => {
        updateSettings({ [key]: value });
    };

    const handleSajdahCardToggle = (checked: boolean) => {
        setShowSajdahCard(checked);
        if (isPerThemeReadingSettingsEnabled()) {
            const scopeMode = isWirdMode ? 'wird' : isMemorizationMode ? 'memorization' : readingMode;
            savePerThemeReadingSettings({ showSajdahCard: checked }, scopeMode, effectiveStorageLandscape);
        } else {
            localStorage.setItem('show_sajdah_card' + modeSuffix, String(checked));
            window.dispatchEvent(new Event('settings-change'));
        }
        showToast(checked ? (isEn ? 'Sajdah card enabled' : 'تم تفعيل بطاقة السجدة الكبرى') : (isEn ? 'Sajdah card disabled' : 'تم إيقاف بطاقة السجدة الكبرى'));
    };

    const handleHideToolbarsToggle = (checked: boolean) => {
        setIsHideToolbarsEnabled(checked);
        if (isPerThemeReadingSettingsEnabled()) {
            const scopeMode = isWirdMode ? 'wird' : isMemorizationMode ? 'memorization' : readingMode;
            savePerThemeReadingSettings({ hideToolbarsEnabled: checked }, scopeMode, effectiveStorageLandscape);
        } else {
            localStorage.setItem('hide_toolbars_enabled' + modeSuffix, String(checked));
            window.dispatchEvent(new Event('settings-change'));
        }
        showToast(checked ? (isEn ? 'Hide toolbars enabled' : 'تم تفعيل إخفاء الأشرطة') : (isEn ? 'Hide toolbars disabled' : 'تم تعطيل إخفاء الأشرطة'));
    };




    const effectiveReaderId = getValidReaderForMode(readingMode as ReadingMode, settings.reader);
    const getReaderName = (id: string) => {
        const validId = getValidReaderForMode(readingMode as ReadingMode, id);
        const modeList = getReadersForMode(readingMode as ReadingMode);
        const readerObj = modeList.find(r => r.id === validId) || READERS.find(r => r.id === validId);
        if (isEn) {
            return getReciterDisplayName(validId, 'en', readerObj?.name || validId);
        }
        return readerObj?.name || validId;
    };
    const getTafseerName = (id: string) => getTafseerDisplayName(id, isEn ? 'en' : 'ar');
    const getFontName = (val: string) => {
        if (readingMode === 'translation') {
            const found = ENGLISH_FONTS.find(f => f.id === val);
            if (found) return found.nameEn || found.name;
            return "EB Garamond (Sacred)";
        }
        const normalizedId = normalizeQuranFontId(val, readingMode);
        const found = FONTS.find(f => f.id === normalizedId);
        if (found) {
            return isEn ? (found.nameEn || FONT_NAMES_EN[found.name] || found.name) : found.name;
        }
        return isEn ? "Default" : "افتراضي";
    };

    const isHexDark = (color?: string): boolean => {
        if (!color || typeof color !== 'string') return false;
        const c = color.trim().toLowerCase();
        if (c === 'transparent' || c === 'rgba(0, 0, 0, 0)') return false;
        const hex = c.startsWith('#') ? c.slice(1) : '';
        if (!hex) return false;
        let r = 0, g = 0, b = 0;
        if (hex.length === 3) {
            r = parseInt(hex[0] + hex[0], 16);
            g = parseInt(hex[1] + hex[1], 16);
            b = parseInt(hex[2] + hex[2], 16);
        } else if (hex.length === 6) {
            r = parseInt(hex.slice(0, 2), 16);
            g = parseInt(hex.slice(2, 4), 16);
            b = parseInt(hex.slice(4, 6), 16);
        } else {
            return false;
        }
        if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
        return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.45;
    };

    const currentTheme = modalTheme || THEMES[settings.theme as keyof typeof THEMES] || Object.values(THEMES)[0];
    const modalPalette = resolveQuranModalPalette(currentTheme, settings);
    const resolvedPageBg = modalPalette.modalBg;
    const isDarkTheme = modalPalette.isDark;
    const isDeepBlack = modalPalette.isDeepBlack;

    const topBarBg = modalPalette.modalBg;
    const topBarText = modalPalette.headerAccent;
    const bodyTextColor = modalPalette.cardText;

    const accentColor = modalPalette.headerAccent;
    const accentTextColor = modalPalette.selectedText;
    const selectedControlBg = modalPalette.selectedBg;
    const selectedControlText = modalPalette.selectedText;

    const borderSubtle = isDarkTheme
        ? 'rgba(255, 255, 255, 0.16)'
        : `${accentColor}44`;
    const borderStrong = isDarkTheme
        ? 'rgba(255, 255, 255, 0.28)'
        : `${accentColor}99`;

    const cardSurfaceBg = modalPalette.cardBg;
    const btnSurfaceBg = modalPalette.cardBg;

    const modalThemeVars = {
        '--qr-bg': resolvedPageBg,
        '--qr-modal-bg': resolvedPageBg,
        '--qr-modal-text': modalPalette.modalText,
        '--qr-header-bg': modalPalette.headerBg,
        '--qr-header-text': modalPalette.headerAccent,
        '--qr-text': bodyTextColor,
        '--qr-card-bg': cardSurfaceBg,
        '--qr-card-text': bodyTextColor,
        '--qr-accent': selectedControlBg,
        '--qr-accent-text': accentTextColor,
        '--qr-flat-accent': selectedControlBg,
        '--qr-flat-surface': cardSurfaceBg,
        '--qr-flat-border-strong': borderStrong,
        '--qr-flat-border-subtle': borderSubtle,
        '--madinah-menu-bg': resolvedPageBg,
        '--madinah-topbar-bg': resolvedPageBg,
        '--madinah-menu-surface': cardSurfaceBg,
        '--madinah-menu-header-bg': modalPalette.headerBg,
        '--madinah-menu-text': bodyTextColor,
        '--madinah-menu-icon-text': modalPalette.headerAccent,
        '--madinah-menu-border': accentColor,
        '--madinah-menu-border-strong': borderStrong,
        '--madinah-menu-border-subtle': borderSubtle,
        '--madinah-menu-accent': selectedControlBg,
    } as React.CSSProperties;

    return (
        <>
        <div 
            className={isLandscape
                ? `fixed inset-0 z-[1200] bg-black/55 flex items-center justify-center p-2.5 font-cairo select-none overflow-hidden animate-fadeIn settings-3d-adia-scope ${isDarkTheme ? 'settings-3d-dark' : ''}`
                : `quran-fullscreen-modal-backdrop fixed inset-0 z-[1200] flex flex-col font-cairo select-none overflow-hidden animate-fadeIn settings-3d-adia-scope ${isDarkTheme ? 'settings-3d-dark' : ''}`
            }
            dir={isEn ? "ltr" : "rtl"} 
            style={isLandscape ? modalThemeVars : { ...modalThemeVars, backgroundColor: resolvedPageBg }}
            onClick={isLandscape ? handleClose : undefined}
        >
            <div
                className={isLandscape
                    ? `modal-skinned compact-landscape-modal madinah-settings-modal-panel ${isDarkTheme ? 'quran-3d-dark' : ''} w-[64%] max-w-[450px] ${isFromHomeScreenSettings ? 'h-[86%]' : 'h-auto'} max-h-[86%] rounded-3xl shadow-2xl flex flex-col overflow-hidden border-0`
                    : "quran-fullscreen-modal-panel madinah-settings-modal-panel flex-1 min-h-0 w-full flex flex-col overflow-hidden"
                }
                style={{ backgroundColor: resolvedPageBg, border: 'none', outline: 'none' }}
                onClick={isLandscape ? e => e.stopPropagation() : undefined}
            >
            {isLandscape ? (
                <div className="pt-2.5 px-3 pb-1.5 shrink-0">
                    <div
                        className="py-1.5 px-3 rounded-xl flex items-center justify-between gap-2 quran-raised-card border-0"
                        style={{ backgroundColor: modalPalette.headerBg, color: modalPalette.headerAccent }}
                    >
                        <h1 className="quran-modal-header-title text-xs font-extrabold truncate font-cairo" style={{ fontFamily: "'Cairo', sans-serif", color: modalPalette.headerAccent }}>
                            {isEn ? 'Quran Page Settings' : 'إعدادات صفحة القرآن'}
                        </h1>
                        <div className="flex items-center gap-1.5 shrink-0">
                            <button
                                type="button"
                                onClick={handleClose}
                                className="w-7 h-7 rounded-full quran-raised-btn flex items-center justify-center border-0 shrink-0 cursor-pointer"
                                style={{ backgroundColor: modalPalette.closeBg, color: modalPalette.headerAccent }}
                                title={isEn ? "Close" : "إغلاق"}
                                aria-label={isEn ? "Close" : "إغلاق"}
                            >
                                <i className="fa-solid fa-xmark text-xs"></i>
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
            /* Standard Page Header - Identical to Adia and all pages */
            <header
                className={`app-top-bar settings-top-bar shrink-0 w-full ${isFromHomeScreenSettings ? '' : 'quran-context'}`}
                dir={isEn ? 'ltr' : 'rtl'}
                style={isFromHomeScreenSettings ? { display: 'block' } : { display: 'block', backgroundColor: topBarBg, color: topBarText }}
            >
                <div className="app-top-bar__inner">
                    <div className="relative flex items-center justify-center w-full min-h-[44px]">
                        {/* Back button (home settings) / Left close X button (reading pages) */}
                        {isFromHomeScreenSettings ? (
                            <div className={`absolute ${isEn ? 'left-0' : 'right-0'} flex items-center`}>
                                <button
                                    type="button"
                                    onClick={handleClose}
                                    className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:bg-black/10 dark:hover:bg-white/10 active:scale-90 cursor-pointer"
                                    title={isEn ? "Go Back" : "رجوع للخلف"}
                                    aria-label={isEn ? "Go Back" : "رجوع للخلف"}
                                >
                                    <i className={`fa-solid ${isEn ? 'fa-arrow-left' : 'fa-arrow-right'} text-xl`}></i>
                                </button>
                            </div>
                        ) : (
                            <div className="absolute left-0 flex items-center">
                                <button
                                    type="button"
                                    onClick={handleClose}
                                    className="w-9 h-9 rounded-full quran-raised-btn flex items-center justify-center border-0 transition-all active:scale-90 cursor-pointer"
                                    style={{ backgroundColor: modalPalette.closeBg, color: topBarText }}
                                    title={isEn ? "Close" : "إغلاق"}
                                    aria-label={isEn ? "Close" : "إغلاق"}
                                >
                                    <i className="fa-solid fa-xmark text-base"></i>
                                </button>
                            </div>
                        )}

                        {/* Title in center */}
                        <div className="text-center px-12 min-w-0">
                            <h1
                                className="app-top-bar__title quran-modal-header-title text-lg sm:text-xl font-cairo truncate"
                                style={isFromHomeScreenSettings ? { fontFamily: "'Cairo', sans-serif" } : { color: topBarText, fontFamily: "'Cairo', sans-serif" }}
                            >
                                {isEn ? 'Quran Page Settings' : 'إعدادات صفحة القرآن'}
                            </h1>
                        </div>

                        {/* Settings Guide button - placed before title on the right in reading pages, hidden when guides are disabled */}
                        {showPageGuides && (
                            isFromHomeScreenSettings ? (
                                <div className={`absolute ${isEn ? 'right-0' : 'left-0'} flex items-center`}>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            hideTooltip();
                                            setIsGuideOpen(true);
                                        }}
                                        className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:bg-black/10 dark:hover:bg-white/10 active:scale-90 cursor-pointer text-[var(--top-bar-text,inherit)]"
                                        title={isEn ? "Settings Guide" : "إرشاد الإعدادات"}
                                        aria-label={isEn ? "Settings Guide" : "إرشاد الإعدادات"}
                                    >
                                        <i className="fa-solid fa-circle-question text-lg"></i>
                                    </button>
                                </div>
                            ) : (
                                <div className="absolute right-0 flex items-center">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            hideTooltip();
                                            setIsGuideOpen(true);
                                        }}
                                        className="w-9 h-9 rounded-full quran-raised-btn flex items-center justify-center border-0 transition-all active:scale-90 cursor-pointer"
                                        style={{ backgroundColor: modalPalette.closeBg, color: topBarText }}
                                        title={isEn ? "Settings Guide" : "إرشاد الإعدادات"}
                                        aria-label={isEn ? "Settings Guide" : "إرشاد الإعدادات"}
                                    >
                                        <i className="fa-solid fa-circle-question text-base"></i>
                                    </button>
                                </div>
                            )
                        )}
                    </div>
                </div>
            </header>
            )}

            <div className={`${isFromHomeScreenSettings ? 'flex-1' : 'flex-[0_1_auto]'} min-h-0 w-full flex flex-col overflow-hidden ${isLandscape ? '' : 'max-w-2xl mx-auto'}`} style={{ color: bodyTextColor }}>
                <div 
                    className={`${isLandscape ? 'p-3 pt-1.5 pb-3.5 space-y-2.5' : `p-3.5 sm:p-4 space-y-4 ${isFromHomeScreenSettings ? 'app-scroll-safe' : ''}`} overflow-y-auto text-center ${isFromHomeScreenSettings ? 'flex-1' : 'flex-[0_1_auto]'} min-h-0 scrollbar-hide`}
                >
                    {/* حجم الخط: صف كامل مستقل */}
                    {!isMadinahMode && (
                    <div id="font-size-row" className={`${isLandscape ? 'p-2.5 rounded-xl' : 'p-3.5 rounded-2xl'} app-page-card border-0 overflow-visible`} style={{ backgroundColor: cardSurfaceBg }}>
                        <div id="font-size-section" className="w-full flex flex-col justify-center overflow-visible">
                            <div className="flex items-center justify-between mb-2.5 overflow-visible">
                                <label className="text-xs font-bold opacity-85">{isEn ? "Font Size" : "حجم الخط"}</label>
                                <span className="text-[11px] px-3 py-1 rounded-xl app-page-card border-0 font-bold" style={{ backgroundColor: btnSurfaceBg }}>
                                    {formatFontSize(settings.fontSize)}
                                </span>
                            </div>
                            <input 
                                type="range" 
                                min="0.5" 
                                max="4.5" 
                                step="0.05" 
                                value={parseFloat(formatFontSize(settings.fontSize))} 
                                onChange={(e) => {
                                    const val = parseFloat(parseFloat(e.target.value).toFixed(2));
                                    updateSetting('fontSize', val);
                                    showToast(isEn ? `Font size: ${val}` : `حجم الخط: ${val}`);
                                }} 
                                className="w-full h-2.5 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer" 
                                style={{ accentColor: accentColor }} 
                            />
                        </div>
                    </div>
                    )}

                    {/* تخصيص الخط: صف كامل مستقل أسفل حجم الخط */}
                    {!isMadinahMode && (
                    <div id="font-family-row" className={`${isLandscape ? 'p-2.5 pb-3 rounded-xl' : 'p-3.5 pb-4 rounded-2xl'} app-page-card border-0 overflow-visible`} style={{ backgroundColor: cardSurfaceBg }}>
                        <div id="font-family-section" className="w-full flex flex-col justify-center overflow-visible">
                            <label className="text-xs font-bold block opacity-85 mb-2.5">
                                {readingMode === 'translation' ? (isEn ? "English Font" : "الخط الإنجليزي") : (isEn ? "Font Customization" : "تخصيص الخط")}
                            </label>
                            <div className="grid grid-cols-12 gap-2.5 items-center overflow-visible">
                                <button 
                                    type="button"
                                    id="font-weight-btn" 
                                    onClick={() => {
                                        const nextBold = !settings.isBold;
                                        updateSetting('isBold', nextBold);
                                        showToast(nextBold ? (isEn ? 'Bold font enabled' : 'تم تفعيل سماكة الخط') : (isEn ? 'Bold font disabled' : 'تم إيقاف سماكة الخط'));
                                    }} 
                                    className={`col-span-4 p-1.5 text-xs h-10 rounded-xl app-page-card border-0 flex justify-center items-center font-bold transition-all cursor-pointer ${settings.isBold ? 'quran-raised-btn-selected' : ''}`} 
                                    style={{ 
                                        backgroundColor: settings.isBold ? selectedControlBg : btnSurfaceBg,
                                        color: settings.isBold ? selectedControlText : bodyTextColor,
                                    }}
                                    title={isEn ? "Toggle bold font weight" : "تفعيل/إلاء سماكة الخط (Bold)"}
                                >
                                    <span className={`${settings.isBold ? 'font-black' : ''}`}>{isEn ? "Bold" : "سماكة"}</span>
                                </button>
                                <button 
                                    type="button"
                                    id="font-family-btn" 
                                    onClick={() => onOpenModal('font-modal')} 
                                    className="col-span-8 p-1.5 text-xs h-10 rounded-xl app-page-card border-0 flex justify-center items-center px-3 font-bold cursor-pointer"
                                    style={{ 
                                        backgroundColor: btnSurfaceBg,
                                        color: bodyTextColor,
                                    }}
                                >
                                    <span className="truncate text-center">{getFontName(settings.fontFamily)}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                    )}

                    {/* ثانيا: بطاقة الألوان الثلاثة في صف واحد مدمج */}
                    <div id="colors-section" className={`${isLandscape ? 'p-2.5 pb-3 rounded-xl' : 'p-3.5 pb-4 rounded-2xl'} app-page-card border-0 overflow-visible`} style={{ backgroundColor: cardSurfaceBg }}>
                        <div className="grid grid-cols-3 gap-2.5 overflow-visible">
                            {/* لون النص */}
                            <div className="flex flex-col items-center overflow-visible">
                                <label className="text-[11px] font-bold opacity-85 mb-1.5 truncate w-full text-center">
                                    {isEn ? "Text Color" : "لون النص"}
                                </label>
                                <div 
                                    role="button"
                                    tabIndex={0}
                                    className={`h-9 w-full rounded-xl app-page-card tasbeeh-inner-pressable border-0 cursor-pointer transition-all ${activeColorField === 'textColor' ? 'ring-2 ring-emerald-500 scale-105' : ''}`}
                                    style={{ ...renderCheckerboard(settings.textColor) }}
                                    onClick={() => {
                                        const nextField = activeColorField === 'textColor' ? null : 'textColor';
                                        setActiveColorField(nextField);
                                        if (nextField === 'textColor') {
                                            showTooltipForField('textColor');
                                        } else {
                                            hideTooltip();
                                        }
                                    }}
                                    title={isEn ? "Text Color" : "لون النص"}
                                ></div>
                            </div>

                            {/* لون الخلفية */}
                            <div className="flex flex-col items-center overflow-visible">
                                <label className="text-[11px] font-bold opacity-85 mb-1.5 truncate w-full text-center">
                                    {isEn ? "Background" : "لون الخلفية"}
                                </label>
                                <div 
                                    role="button"
                                    tabIndex={0}
                                    className={`h-9 w-full rounded-xl app-page-card tasbeeh-inner-pressable border-0 cursor-pointer transition-all ${activeColorField === 'bgColor' ? 'ring-2 ring-emerald-500 scale-105' : ''}`}
                                    style={{ ...renderCheckerboard(settings.bgColor) }}
                                    onClick={() => {
                                        const nextField = activeColorField === 'bgColor' ? null : 'bgColor';
                                        setActiveColorField(nextField);
                                        if (nextField === 'bgColor') {
                                            showTooltipForField('bgColor');
                                        } else {
                                            hideTooltip();
                                        }
                                    }}
                                    title={isEn ? "Background Color" : "لون الخلفية"}
                                ></div>
                            </div>

                            {/* لون التحديد */}
                            <div className="flex flex-col items-center overflow-visible">
                                <label className="text-[11px] font-bold opacity-85 mb-1.5 truncate w-full text-center">
                                    {isEn ? "Highlight" : "لون التحديد"}
                                </label>
                                <div 
                                    role="button"
                                    tabIndex={0}
                                    className={`h-9 w-full rounded-xl app-page-card tasbeeh-inner-pressable border-0 cursor-pointer transition-all ${activeColorField === 'highlightTextColor' ? 'ring-2 ring-emerald-500 scale-105' : ''}`}
                                    style={{ ...renderCheckerboard(settings.highlightTextColor || THEMES['green'].highlightText) }}
                                    onClick={() => {
                                        hideTooltip();
                                        setActiveColorField(activeColorField === 'highlightTextColor' ? null : 'highlightTextColor');
                                    }}
                                    title={isEn ? "Highlight Color" : "لون التحديد"}
                                ></div>
                            </div>
                        </div>
                        
                        {activeColorField && (
                            <div className="p-3.5 pb-4 rounded-2xl app-page-card border-0 mt-4 animate-fadeIn overflow-visible" style={{ backgroundColor: cardSurfaceBg }}>
                                <div className="flex justify-between items-center gap-2 mb-2.5 overflow-visible">
                                    <div className="flex items-center gap-2 min-w-0 overflow-visible">
                                        <span className="text-xs font-bold truncate" style={{ color: accentColor }}>
                                            {isEn 
                                                ? `Select ${activeColorField === 'bgColor' ? 'Background' : activeColorField === 'textColor' ? 'Text' : 'Highlight'} Color` 
                                                : `اختر لون ${activeColorField === 'bgColor' ? 'الخلفية' : activeColorField === 'textColor' ? 'النص' : 'التحديد'}`
                                            }
                                        </span>
                                        {(activeColorField === 'bgColor' || activeColorField === 'textColor') && (() => {
                                            const isBgField = activeColorField === 'bgColor';
                                            const settingKey = isBgField ? 'applyBgToBarsAndHeader' : 'applyTextToBarsAndHeader';
                                            const isApplyAll = Boolean(settings[settingKey]);
                                            const labelText = isBgField
                                                ? (isEn ? 'Apply background to toolbars and surah header' : 'تطبيق لون الخلفية على الأشرطة العلوية والسفلية ورأس السورة')
                                                : (isEn ? 'Apply text color to toolbar buttons and surah header text' : 'تطبيق لون النص على نصوص وأيقونات الأشرطة ونصوص رأس السورة');
                                            const tooltipText = getColorToggleTooltipText(activeColorField, isEn);
                                            const showToggleTooltip = activeTooltipField === activeColorField;
                                            const tooltipBorderColor = isDarkTheme ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 255, 255, 0.38)';
                                            return (
                                                <div className="relative shrink-0 overflow-visible">
                                                    {showToggleTooltip && (
                                                        <div
                                                            role="status"
                                                            aria-live="polite"
                                                            className={`pointer-events-none select-none absolute bottom-full ${isLandscape ? 'mb-1.5' : 'mb-2'} ${
                                                                isEn
                                                                    ? 'right-[-34px] sm:right-auto sm:left-1/2 sm:-translate-x-1/2'
                                                                    : 'left-[-34px] sm:left-1/2 sm:-translate-x-1/2'
                                                            } z-30`}
                                                        >
                                                            <div
                                                                className={`relative whitespace-nowrap rounded-xl ${isLandscape ? 'px-2 py-1 text-[10.5px]' : 'px-2.5 py-1 text-[11px]'} font-bold leading-tight`}
                                                                style={{
                                                                    backgroundColor: selectedControlBg,
                                                                    color: selectedControlText,
                                                                    border: `1px solid ${tooltipBorderColor}`,
                                                                    boxShadow: isDarkTheme
                                                                        ? '0 8px 20px rgba(0, 0, 0, 0.72)'
                                                                        : '0 6px 16px rgba(15, 23, 42, 0.22)',
                                                                }}
                                                            >
                                                                {tooltipText}
                                                                <span
                                                                    aria-hidden="true"
                                                                    className={`absolute -bottom-1 ${
                                                                        isEn
                                                                            ? 'right-[50px] sm:right-auto sm:left-1/2 sm:-translate-x-1/2'
                                                                            : 'left-[50px] sm:left-1/2 sm:-translate-x-1/2'
                                                                    } w-2 h-2 rotate-45`}
                                                                    style={{
                                                                        backgroundColor: selectedControlBg,
                                                                        borderRight: `1px solid ${tooltipBorderColor}`,
                                                                        borderBottom: `1px solid ${tooltipBorderColor}`,
                                                                    }}
                                                                />
                                                            </div>
                                                        </div>
                                                    )}
                                                    <button
                                                        type="button"
                                                        role="switch"
                                                        aria-checked={isApplyAll}
                                                        aria-label={labelText}
                                                        title={labelText}
                                                        onClick={() => {
                                                            markColorToggleTooltipUsed(activeColorField, tooltipScopeKey);
                                                            hideTooltip();
                                                            updateSetting(settingKey, !isApplyAll);
                                                        }}
                                                        className="app-3d-switch-track border-0 relative w-10 h-5 rounded-full transition-colors duration-200 shrink-0 p-0.5 cursor-pointer flex items-center"
                                                        style={{ backgroundColor: isApplyAll ? selectedControlBg : (isDarkTheme ? '#3f3f46' : '#d1d5db') }}
                                                    >
                                                        <div
                                                            className={`app-3d-switch-thumb w-4 h-4 rounded-full bg-white transition-transform duration-200 ${
                                                                isApplyAll ? (isEn ? 'translate-x-5' : '-translate-x-5') : 'translate-x-0'
                                                            }`}
                                                        />
                                                    </button>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                    <button type="button" onClick={() => { hideTooltip(); setActiveColorField(null); }} className="app-page-card border-0 w-7 h-7 rounded-full flex items-center justify-center cursor-pointer shrink-0" style={{ backgroundColor: btnSurfaceBg, color: accentColor }}>
                                        <i className="fa-solid fa-times text-xs quran-3d-icon"></i>
                                    </button>
                                </div>
                                <div className="grid grid-cols-6 sm:grid-cols-8 gap-2.5 overflow-visible">
                                    {PREDEFINED_COLORS.map(c => {
                                        const rawCurrentColor = activeColorField === 'highlightTextColor'
                                            ? (settings.highlightTextColor || currentTheme?.highlightText || THEMES['green'].highlightText)
                                            : settings[activeColorField];
                                        const normalizedCurrent = typeof rawCurrentColor === 'string' ? rawCurrentColor.trim().toLowerCase() : '';
                                        const isSelected = normalizedCurrent === c.toLowerCase() || (c === 'transparent' && normalizedCurrent === 'rgba(0, 0, 0, 0)');
                                        return (
                                            <button
                                                type="button"
                                                key={c}
                                                onClick={() => {
                                                    updateSetting(activeColorField, c);
                                                    const fieldAr: Record<string, string> = { textColor: 'لون النص', bgColor: 'لون الخلفية', highlightTextColor: 'لون التحديد' };
                                                    const fieldEn: Record<string, string> = { textColor: 'Text Color', bgColor: 'Background Color', highlightTextColor: 'Highlight Color' };
                                                    const fieldName = isEn ? fieldEn[activeColorField] : fieldAr[activeColorField];
                                                    showToast(isEn ? `${fieldName} updated` : `تم تغيير ${fieldName}`);
                                                }}
                                                className={`h-8 rounded-xl app-page-card border-0 transition-transform cursor-pointer relative flex items-center justify-center ${isSelected ? 'ring-2 scale-110' : ''}`}
                                                style={{ ...renderCheckerboard(c), ...(isSelected ? { '--tw-ring-color': accentColor } as React.CSSProperties : {}) }}
                                                title={c}
                                            >
                                                {isSelected && (
                                                    <div
                                                        className={`${isLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} rounded-full flex items-center justify-center border border-white/85 shadow-sm`}
                                                        style={{
                                                            backgroundColor: selectedControlBg,
                                                            color: selectedControlText,
                                                        }}
                                                    >
                                                        <Check size={isLandscape ? 9 : 10} className="stroke-[3]" />
                                                    </div>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* أولاً: بطاقة القارئ وبطاقة التفسير في صف واحد */}
                    <div id="reciter-tafseer-row" className={`grid grid-cols-2 ${isLandscape ? 'gap-2.5' : 'gap-3'} py-0.5 overflow-visible`}>
                        <div id="reciter-section" className={`flex flex-col ${isEn ? 'text-left' : 'text-right'} overflow-visible`}>
                            <label className="text-xs font-bold block opacity-85 mb-1.5">{isEn ? "Reciter" : "القارئ"}</label>
                            <button 
                                type="button"
                                onClick={() => onOpenModal('reciter-modal')} 
                                className={`w-full ${isLandscape ? 'min-h-[40px] py-1.5 px-2.5 text-[11.5px] leading-tight' : 'p-2.5 text-xs h-10 px-3'} rounded-2xl app-page-card border-0 flex justify-center items-center font-bold cursor-pointer`}
                                style={{ 
                                    backgroundColor: btnSurfaceBg, 
                                    color: bodyTextColor, 
                                }}
                            >
                                <span className={`${isLandscape ? 'text-center leading-tight' : 'truncate text-center'}`}>{getReaderName(settings.reader)}</span>
                            </button>
                        </div>
                        <div id="tafseer-section" className={`flex flex-col ${isEn ? 'text-left' : 'text-right'} overflow-visible`}>
                            <label className="text-xs font-bold block opacity-85 mb-1.5">{isEn ? "Tafseer" : "التفسير"}</label>
                            <button 
                                type="button"
                                onClick={() => onOpenModal('tafseer-selection-modal')} 
                                className={`w-full ${isLandscape ? 'min-h-[40px] py-1.5 px-2.5 text-[11.5px] leading-tight' : 'p-2.5 text-xs h-10 px-3'} rounded-2xl app-page-card border-0 flex justify-center items-center font-bold cursor-pointer`}
                                style={{ 
                                    backgroundColor: btnSurfaceBg, 
                                    color: bodyTextColor, 
                                }}
                            >
                                <span className={`${isLandscape ? 'text-center leading-tight' : 'truncate text-center'}`}>{getTafseerName(settings.tafseer)}</span>
                            </button>
                        </div>
                    </div>

                    {/* بطاقة تكرار الآية بعرض كامل الصف */}
                    <div id="repeat-and-notifications-row" className="py-0.5 overflow-visible">
                        {/* تكرار الآية */}
                        <div id="ayah-repeat-section" className={`flex flex-col ${isEn ? 'text-left' : 'text-right'} w-full overflow-visible`}>
                            <label className="text-xs font-bold opacity-85 mb-1.5 truncate">{isEn ? "Ayah Repeat" : "تكرار الآية"}</label>
                            <div className="py-2.5 pb-3 flex items-center justify-around px-3 rounded-2xl app-page-card border-0 w-full overflow-visible" style={{ backgroundColor: cardSurfaceBg }}>
                                {[1, 2, 3, 4, 5].map(num => (
                                    <button
                                        key={num}
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            e.preventDefault();
                                            updateSetting('ayahRepeatCount', num);
                                            showToast(isEn ? `Ayah repeat: ${num}` : `تكرار الآية: ${toArabic(num)} ${num === 1 ? 'مرة' : 'مرات'}`);
                                        }}
                                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all app-page-card border-0 cursor-pointer ${
                                            settings.ayahRepeatCount === num 
                                            ? 'quran-raised-btn-selected font-black' 
                                            : 'opacity-90 hover:opacity-100'
                                        }`}
                                        style={settings.ayahRepeatCount === num ? { backgroundColor: selectedControlBg, color: selectedControlText } : { backgroundColor: btnSurfaceBg, color: bodyTextColor }}
                                        title={`${isEn ? "Repeat" : "تكرار"} ${num}`}
                                    >
                                        {isEn ? num : toArabic(num)}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* رابعا: وضع إخفاء الأشرطة بنفس صف بطاقة سرعة التمرير */}
                    {!isMadinahMode && (
                    <div id="scroll-speed-and-hide-toolbars-row" className={`grid grid-cols-2 ${isLandscape ? 'gap-2.5' : 'gap-3'} py-0.5 overflow-visible`}>
                        {/* سرعة التمرير */}
                        <div id="scroll-speed-section" className="flex flex-col text-right overflow-visible">
                            <label className="text-xs font-bold opacity-85 mb-1.5">{isEn ? "Scroll Speed" : "سرعة التمرير"}</label>
                            <button 
                                type="button"
                                onClick={() => onOpenModal('scroll-speed-modal')} 
                                className="w-full p-2.5 text-xs h-10 rounded-2xl app-page-card border-0 flex justify-center items-center px-3 font-bold cursor-pointer"
                                style={{ backgroundColor: btnSurfaceBg, color: bodyTextColor }}
                            >
                                <span className={`${isLandscape ? 'text-center' : 'truncate text-center'}`}>{settings.scrollMinutes} {isEn ? "min" : "دقيقة"}</span>
                            </button>
                        </div>

                        {/* إخفاء الأشرطة */}
                        <div id="hide-toolbars-section" className="flex flex-col text-right overflow-visible">
                            <label className="text-xs font-bold opacity-85 mb-1.5">{isEn ? "Hide Toolbars" : "إخفاء الأشرطة"}</label>
                            <div
                                role="switch"
                                aria-checked={isHideToolbarsEnabled}
                                tabIndex={0}
                                onClick={() => handleHideToolbarsToggle(!isHideToolbarsEnabled)}
                                className="h-10 flex items-center justify-between gap-2 px-3.5 rounded-2xl app-page-card tasbeeh-pressable border-0 cursor-pointer overflow-visible"
                                style={{ backgroundColor: cardSurfaceBg }}
                            >
                                <span className="text-[11px] opacity-80 font-bold whitespace-nowrap">{isHideToolbarsEnabled ? (isEn ? "Enabled" : "مفعّل") : (isEn ? "Disabled" : "معطّل")}</span>
                                <input 
                                    type="checkbox" 
                                    id="hide-toolbars" 
                                    checked={isHideToolbarsEnabled} 
                                    onChange={(e) => handleHideToolbarsToggle(e.target.checked)} 
                                    className="sr-only"
                                />
                                <div
                                    className="app-3d-switch-track border-0 relative w-10 h-5 rounded-full transition-colors duration-200 shrink-0 p-0.5"
                                    style={{ backgroundColor: isHideToolbarsEnabled ? selectedControlBg : (isDarkTheme ? '#3f3f46' : '#d1d5db') }}
                                >
                                    <div
                                        className={`app-3d-switch-thumb w-4 h-4 rounded-full bg-white transition-transform duration-200 ${
                                            isHideToolbarsEnabled ? (isEn ? 'translate-x-5' : '-translate-x-5') : 'translate-x-0'
                                        }`}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                    )}

                    <div className="space-y-3 overflow-visible">
                        <div id="toggles-section" className="overflow-visible">
                            <div id="sajdah-row" className={`grid grid-cols-2 ${isLandscape ? 'gap-2.5' : 'gap-3'} py-0.5 overflow-visible`}>
                                {/* بطاقة السجدة */}
                                {!isMadinahMode && (
                                <div id="sajdah-section" className="flex flex-col text-right overflow-visible">
                                    <label className={`text-xs font-bold opacity-85 mb-1.5 ${isLandscape ? '' : 'truncate'}`}>{isEn ? "Show Sajdah Card" : "إظهار بطاقة السجدة"}</label>
                                    <div
                                        role="switch"
                                        aria-checked={showSajdahCard}
                                        tabIndex={0}
                                        onClick={() => handleSajdahCardToggle(!showSajdahCard)}
                                        className="h-10 flex items-center justify-between gap-2 px-3.5 rounded-2xl app-page-card tasbeeh-pressable border-0 cursor-pointer overflow-visible"
                                        style={{ backgroundColor: cardSurfaceBg }}
                                    >
                                        <span className="text-[11px] opacity-80 font-bold whitespace-nowrap">{showSajdahCard ? (isEn ? "Enabled" : "مفعّل") : (isEn ? "Disabled" : "معطّل")}</span>
                                        <input 
                                            type="checkbox" 
                                            id="show-sajdah-card" 
                                            checked={showSajdahCard} 
                                            onChange={(e) => handleSajdahCardToggle(e.target.checked)} 
                                            className="sr-only"
                                        />
                                        <div
                                            className="app-3d-switch-track border-0 relative w-10 h-5 rounded-full transition-colors duration-200 shrink-0 p-0.5"
                                            style={{ backgroundColor: showSajdahCard ? selectedControlBg : (isDarkTheme ? '#3f3f46' : '#d1d5db') }}
                                        >
                                            <div
                                                className={`app-3d-switch-thumb w-4 h-4 rounded-full bg-white transition-transform duration-200 ${
                                                    showSajdahCard ? (isEn ? 'translate-x-5' : '-translate-x-5') : 'translate-x-0'
                                                }`}
                                            />
                                        </div>
                                    </div>
                                </div>
                                )}

                                {/* سماكة النص في مصحف المدينة */}
                                {isMadinahMode && (
                                <div id="madinah-bold-section" className={`flex flex-col ${isEn ? 'text-left' : 'text-right'} overflow-visible`}>
                                    <label className={`text-xs font-bold opacity-85 mb-1.5 ${isLandscape ? '' : 'truncate'}`}>{isEn ? "Bold Text" : "سماكة"}</label>
                                    <div
                                        role="switch"
                                        aria-checked={!!settings.isBold}
                                        tabIndex={0}
                                        onClick={() => {
                                            const checked = !settings.isBold;
                                            updateSetting('isBold', checked);
                                            showToast(checked ? (isEn ? 'Bold text enabled' : 'تم تفعيل سماكة النص') : (isEn ? 'Bold text disabled' : 'تم تعطيل سماكة النص'));
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                const checked = !settings.isBold;
                                                updateSetting('isBold', checked);
                                                showToast(checked ? (isEn ? 'Bold text enabled' : 'تم تفعيل سماكة النص') : (isEn ? 'Bold text disabled' : 'تم تعطيل سماكة النص'));
                                            }
                                        }}
                                        className="h-10 flex items-center justify-between gap-2 px-3.5 rounded-2xl app-page-card tasbeeh-pressable border-0 cursor-pointer overflow-visible"
                                        style={{ backgroundColor: cardSurfaceBg }}
                                    >
                                        <span className="text-[11px] opacity-80 font-bold whitespace-nowrap">{settings.isBold ? (isEn ? "Enabled" : "مفعّل") : (isEn ? "Disabled" : "معطّل")}</span>
                                        <input
                                            type="checkbox"
                                            id="madinah-bold-toggle"
                                            checked={!!settings.isBold}
                                            onChange={(e) => {
                                                const checked = e.target.checked;
                                                updateSetting('isBold', checked);
                                                showToast(checked ? (isEn ? 'Bold text enabled' : 'تم تفعيل سماكة النص') : (isEn ? 'Bold text disabled' : 'تم تعطيل سماكة النص'));
                                            }}
                                            className="sr-only"
                                        />
                                        <div
                                            className="app-3d-switch-track border-0 relative w-10 h-5 rounded-full transition-colors duration-200 shrink-0 p-0.5"
                                            style={{ backgroundColor: settings.isBold ? selectedControlBg : (isDarkTheme ? '#3f3f46' : '#d1d5db') }}
                                        >
                                            <div
                                                className={`app-3d-switch-thumb w-4 h-4 rounded-full bg-white transition-transform duration-200 ${
                                                    settings.isBold ? (isEn ? 'translate-x-5' : '-translate-x-5') : 'translate-x-0'
                                                }`}
                                            />
                                        </div>
                                    </div>
                                </div>
                                )}

                                {/* تظليل كلمة بكلمة */}
                                <div id="word-highlight-section" className="flex flex-col text-right overflow-visible">
                                    <label className={`text-xs font-bold opacity-85 mb-1.5 ${isLandscape ? '' : 'truncate'}`}>{isEn ? "Word Sync Audio" : "تظليل كلمة بكلمة"}</label>
                                    <div
                                        role="switch"
                                        aria-checked={!!settings.wordHighlightEnabled}
                                        tabIndex={0}
                                        onClick={() => {
                                            const checked = !settings.wordHighlightEnabled;
                                            updateSetting('wordHighlightEnabled', checked);
                                            showToast(checked ? (isEn ? 'Word highlight enabled' : 'تم تفعيل تظليل كلمة بكلمة') : (isEn ? 'Word highlight disabled' : 'تم تعطيل تظليل كلمة بكلمة'));
                                        }}
                                        className="h-10 flex items-center justify-between gap-2 px-3.5 rounded-2xl app-page-card tasbeeh-pressable border-0 cursor-pointer overflow-visible"
                                        style={{ backgroundColor: cardSurfaceBg }}
                                    >
                                        <span className="text-[11px] opacity-80 font-bold whitespace-nowrap">{settings.wordHighlightEnabled ? (isEn ? "Enabled" : "مفعّل") : (isEn ? "Disabled" : "معطّل")}</span>
                                        <input 
                                            type="checkbox" 
                                            id="word-highlight-toggle" 
                                            checked={!!settings.wordHighlightEnabled} 
                                            onChange={(e) => {
                                                const checked = e.target.checked;
                                                updateSetting('wordHighlightEnabled', checked);
                                                showToast(checked ? (isEn ? 'Word highlight enabled' : 'تم تفعيل تظليل كلمة بكلمة') : (isEn ? 'Word highlight disabled' : 'تم تعطيل تظليل كلمة بكلمة'));
                                            }} 
                                            className="sr-only"
                                        />
                                        <div
                                            className="app-3d-switch-track border-0 relative w-10 h-5 rounded-full transition-colors duration-200 shrink-0 p-0.5"
                                            style={{ backgroundColor: settings.wordHighlightEnabled ? selectedControlBg : (isDarkTheme ? '#3f3f46' : '#d1d5db') }}
                                        >
                                            <div
                                                className={`app-3d-switch-thumb w-4 h-4 rounded-full bg-white transition-transform duration-200 ${
                                                    settings.wordHighlightEnabled ? (isEn ? 'translate-x-5' : '-translate-x-5') : 'translate-x-0'
                                                }`}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* اختيار لون تظليل الكلمة المستقل مع المعاينة الحية */}
                                {settings.wordHighlightEnabled && (
                                    <div className="col-span-2 mt-2 p-3.5 pb-4 rounded-2xl space-y-3 app-page-card border-0 transition-all overflow-visible" style={{ backgroundColor: cardSurfaceBg }}>
                                            <div className="flex items-center justify-between text-[11px] font-bold">
                                                <span style={{ color: bodyTextColor }}>{isEn ? "Spoken Word Color" : "لون الكلمة المنطوقة"}</span>
                                                <span className="text-[10px] opacity-80" style={{ color: accentColor }}>
                                                    {WORD_HIGHLIGHT_COLOR_OPTIONS.find(o => o.id === (settings.wordHighlightColor || 'auto'))?.[isEn ? 'nameEn' : 'nameAr'] || (isEn ? "Custom" : "مخصص")}
                                                </span>
                                            </div>

                                            {/* دوائر الألوان المتباينة */}
                                            <div className="flex items-center justify-between gap-2 flex-wrap overflow-visible py-0.5">
                                                {WORD_HIGHLIGHT_COLOR_OPTIONS.map((opt) => {
                                                    const isSelected = (settings.wordHighlightColor || 'auto') === opt.id;
                                                    const displayColor = opt.id === 'auto' 
                                                        ? getEffectiveWordHighlightColor(settings.highlightTextColor || currentTheme?.highlightText || currentTheme?.accent, 'auto', currentTheme?.id).bg 
                                                        : opt.color;

                                                    return (
                                                        <button
                                                            key={opt.id}
                                                            type="button"
                                                            onClick={() => {
                                                                updateSetting('wordHighlightColor', opt.id);
                                                                showToast(isEn ? 'Spoken word color updated' : 'تم تغيير لون الكلمة المنطوقة');
                                                            }}
                                                            className={`w-7 h-7 rounded-full app-page-card border-0 flex items-center justify-center transition-all cursor-pointer ${
                                                                isSelected ? 'scale-110 ring-2 ring-offset-2 ring-emerald-500' : 'opacity-90 hover:opacity-100 hover:scale-105'
                                                            }`}
                                                            style={{
                                                                backgroundColor: displayColor,
                                                            }}
                                                            title={isEn ? opt.nameEn : opt.nameAr}
                                                        >
                                                            {isSelected && (
                                                                <i className="fa-solid fa-check text-[10px] text-white drop-shadow-xs"></i>
                                                            )}
                                                        </button>
                                                    );
                                                })}
                                            </div>

                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                    {isMadinahMode && (
                    <div id="madinah-reading-direction-section" className="py-0.5 overflow-visible">
                        <div className={`flex flex-col ${isEn ? 'text-left' : 'text-right'} w-full overflow-visible`}>
                            <label className="text-xs font-bold opacity-85 mb-1.5 truncate">
                                {isEn ? "Reading Mode" : "وضع القراءة"}
                            </label>
                            <div className={`grid grid-cols-2 ${isLandscape ? 'gap-2.5' : 'gap-3'} overflow-visible`}>
                                <button
                                    type="button"
                                    id="madinah-mode-horizontal-btn"
                                    onClick={() => {
                                        if ((settings.madinahReadingDirection || 'horizontal') !== 'horizontal') {
                                            updateSetting('madinahReadingDirection', 'horizontal');
                                            showToast(isEn ? 'Horizontal reading mode enabled' : 'تم التبديل إلى الوضع الأفقي');
                                        }
                                    }}
                                    className={`h-10 px-3 rounded-2xl app-page-card border-0 flex items-center justify-center gap-2 text-xs font-bold transition-all cursor-pointer ${
                                        (settings.madinahReadingDirection || 'horizontal') === 'horizontal'
                                            ? 'quran-raised-btn-selected font-black'
                                            : 'opacity-90 hover:opacity-100'
                                    }`}
                                    style={(settings.madinahReadingDirection || 'horizontal') === 'horizontal'
                                        ? { backgroundColor: selectedControlBg, color: selectedControlText }
                                        : { backgroundColor: btnSurfaceBg, color: bodyTextColor }}
                                >
                                    <i className="fa-solid fa-arrows-left-right text-xs"></i>
                                    <span>{isEn ? "Horizontal" : "الوضع الأفقي"}</span>
                                </button>
                                <button
                                    type="button"
                                    id="madinah-mode-vertical-btn"
                                    onClick={() => {
                                        if (settings.madinahReadingDirection !== 'vertical') {
                                            updateSetting('madinahReadingDirection', 'vertical');
                                            showToast(isEn ? 'Vertical reading mode enabled' : 'تم التبديل إلى الوضع الرأسي');
                                        }
                                    }}
                                    className={`h-10 px-3 rounded-2xl app-page-card border-0 flex items-center justify-center gap-2 text-xs font-bold transition-all cursor-pointer ${
                                        settings.madinahReadingDirection === 'vertical'
                                            ? 'quran-raised-btn-selected font-black'
                                            : 'opacity-90 hover:opacity-100'
                                    }`}
                                    style={settings.madinahReadingDirection === 'vertical'
                                        ? { backgroundColor: selectedControlBg, color: selectedControlText }
                                        : { backgroundColor: btnSurfaceBg, color: bodyTextColor }}
                                >
                                    <i className="fa-solid fa-arrows-up-down text-xs"></i>
                                    <span>{isEn ? "Vertical" : "الوضع الرأسي"}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                    )}

                    {!effectiveStorageLandscape && (() => {
                        const activeFrameDesign = normalizeMadinahFrameDesign(settings.madinahFrameDesign);
                        const activeFrameMeta = MADINAH_FRAME_DESIGNS.find((d) => d.id === activeFrameDesign) || MADINAH_FRAME_DESIGNS[0];
                        const activeFrameName = activeFrameMeta?.[isEn ? 'nameEn' : 'nameAr'];
                        const framePalette = getMadinahThemePalette(currentTheme);
                        const isMushafMode = readingMode !== 'madinah';
                        const showMushafFrame = settings.showMushafFrame !== false;
                        const handleToggleMushafFrame = (checked: boolean) => {
                            updateSetting('showMushafFrame', checked);
                            showToast(
                                checked
                                    ? (isEn ? 'Page frame enabled' : 'تم إظهار إطار الصفحة')
                                    : (isEn ? 'Page frame hidden' : 'تم إخفاء إطار الصفحة')
                            );
                        };
                        return (
                            <div
                                ref={frameSectionRef}
                                id="madinah-frame-design-section"
                                className={`${isLandscape ? 'p-2.5 pb-3 rounded-xl' : 'p-3.5 pb-4 rounded-2xl'} app-page-card border-0 overflow-visible`}
                                style={{ backgroundColor: cardSurfaceBg }}
                            >
                                <div className="flex items-center justify-between mb-2.5 overflow-visible">
                                    <label className="text-xs font-bold opacity-85">
                                        {isEn ? 'Page Frame & Header Design' : 'إطارات وزخارف ورأس الصفحة'}
                                    </label>
                                    <span
                                        className="text-[11px] font-bold opacity-80"
                                        style={{ color: accentColor }}
                                    >
                                        {activeFrameName}
                                    </span>
                                </div>
                                {isMushafMode && (
                                    <div
                                        id="mushaf-frame-visibility-toggle"
                                        role="switch"
                                        aria-checked={showMushafFrame}
                                        tabIndex={0}
                                        onClick={() => handleToggleMushafFrame(!showMushafFrame)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                handleToggleMushafFrame(!showMushafFrame);
                                            }
                                        }}
                                        className="h-10 mb-2.5 flex items-center justify-between gap-2 px-3.5 rounded-2xl app-page-card tasbeeh-pressable border-0 cursor-pointer overflow-visible"
                                        style={{ backgroundColor: btnSurfaceBg, color: bodyTextColor }}
                                    >
                                        <span className="text-xs font-bold">
                                            {isEn ? 'Show Page Frame' : 'إظهار إطار الصفحة'}
                                        </span>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className="text-[11px] opacity-80 font-bold whitespace-nowrap">
                                                {showMushafFrame ? (isEn ? 'Enabled' : 'مفعّل') : (isEn ? 'Disabled' : 'معطّل')}
                                            </span>
                                            <div
                                                className="app-3d-switch-track border-0 relative w-10 h-5 rounded-full transition-colors duration-200 shrink-0 p-0.5"
                                                style={{ backgroundColor: showMushafFrame ? selectedControlBg : (isDarkTheme ? '#3f3f46' : '#d1d5db') }}
                                            >
                                                <div
                                                    className={`app-3d-switch-thumb w-4 h-4 rounded-full bg-white transition-transform duration-200 ${
                                                        showMushafFrame ? (isEn ? 'translate-x-5' : '-translate-x-5') : 'translate-x-0'
                                                    }`}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}
                                <button
                                    id="madinah-frame-dropdown-trigger"
                                    type="button"
                                    aria-expanded={isFrameMenuOpen}
                                    onClick={() => {
                                        const next = !isFrameMenuOpen;
                                        setIsFrameMenuOpen(next);
                                        if (next) {
                                            setTimeout(() => {
                                                frameSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                                            }, 60);
                                        }
                                    }}
                                    className="w-full h-10 px-3.5 rounded-2xl app-page-card border-0 flex items-center justify-between gap-2 text-xs font-bold transition-all cursor-pointer"
                                    style={{ backgroundColor: btnSurfaceBg, color: bodyTextColor }}
                                >
                                    <span className="flex items-center gap-2 min-w-0 truncate">
                                        <i className="fa-solid fa-swatchbook text-xs shrink-0" style={{ color: accentColor }}></i>
                                        <span className="truncate">{activeFrameName}</span>
                                    </span>
                                    <i
                                        className={`fa-solid fa-chevron-down text-[11px] shrink-0 opacity-75 transition-transform duration-200 ${isFrameMenuOpen ? 'rotate-180' : ''}`}
                                    ></i>
                                </button>
                                {isFrameMenuOpen && (
                                    <div
                                        id="madinah-frame-dropdown-list"
                                        className="mt-2.5 p-2.5 rounded-2xl app-page-card border-0 animate-fadeIn overflow-visible"
                                        style={{ backgroundColor: isDarkTheme ? cardSurfaceBg : '#ffffff' }}
                                    >
                                        <div className={`grid ${isLandscape ? 'grid-cols-3 gap-2' : 'grid-cols-2 gap-2.5'} overflow-visible`}>
                                            {MADINAH_FRAME_DESIGNS.map((designMeta) => {
                                                const isSelected = activeFrameDesign === designMeta.id;
                                                const designLabel = isEn ? designMeta.nameEn : designMeta.nameAr;
                                                return (
                                                    <button
                                                        key={designMeta.id}
                                                        type="button"
                                                        onClick={() => {
                                                            updateSettings({
                                                                madinahFrameDesign: designMeta.id,
                                                                surahHeaderDesign: getSurahHeaderDesignForFrame(designMeta.id),
                                                            });
                                                            setIsFrameMenuOpen(false);
                                                            showToast(
                                                                isEn
                                                                    ? `Frame & header changed to ${designMeta.nameEn}`
                                                                    : `تم اختيار تصميم الإطار ورأس الصفحة: ${designMeta.nameAr}`
                                                            );
                                                        }}
                                                        className={`relative rounded-xl p-1 flex items-center justify-center transition-all cursor-pointer ${
                                                            isSelected
                                                                ? 'scale-[1.02]'
                                                                : 'opacity-95 hover:opacity-100'
                                                        }`}
                                                        style={{
                                                            backgroundColor: isDarkTheme ? btnSurfaceBg : '#ffffff',
                                                            color: bodyTextColor,
                                                            border: isSelected
                                                                ? `2px solid ${accentColor}`
                                                                : `1px solid ${borderSubtle}`,
                                                        }}
                                                        title={designLabel}
                                                        aria-label={designLabel}
                                                    >
                                                        <div className="w-full relative pointer-events-none">
                                                            <MadinahFrameMiniPreview
                                                                design={designMeta.id}
                                                                palette={framePalette}
                                                            />
                                                            {isSelected && (
                                                                <span
                                                                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full flex items-center justify-center text-[10px] shadow z-10"
                                                                    style={{ backgroundColor: selectedControlBg, color: selectedControlText }}
                                                                >
                                                                    <i className="fa-solid fa-check"></i>
                                                                </span>
                                                            )}
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })()}

                    <div id="downloads-section" className={`space-y-2 ${isFromHomeScreenSettings ? 'py-0.5' : 'pt-0.5'} overflow-visible`}>
                        {/* وضع بطاقة تحميل القرآن الكريم وبطاقة تحميل التفسير في صف واحد */}
                        <div id="downloads-only-section" className="overflow-visible">
                            <div className={`grid grid-cols-2 ${isLandscape ? 'gap-2.5' : 'gap-3'} overflow-visible`}>
                                <button 
                                    type="button"
                                    id="quran-download-btn" 
                                    onClick={() => onOpenModal('quran-download-modal')} 
                                    className={`text-xs ${isLandscape ? 'min-h-[40px] py-1.5 px-2.5 text-[11.5px]' : 'h-10 px-3'} w-full text-center flex items-center justify-center rounded-2xl app-page-card border-0 font-bold cursor-pointer`}
                                    style={{ backgroundColor: btnSurfaceBg, color: bodyTextColor }}
                                >
                                    <span className={`${isLandscape ? 'text-center leading-tight' : 'truncate text-center'}`}>{isEn ? "Download Quran" : "تحميل القرآن الكريم"}</span>
                                </button>
                                
                                <button 
                                    type="button"
                                    id="tafseer-download-btn" 
                                    onClick={() => onOpenModal('tafsir-download-modal')} 
                                    className={`text-xs ${isLandscape ? 'min-h-[40px] py-1.5 px-2.5 text-[11.5px]' : 'h-10 px-3'} w-full text-center flex items-center justify-center rounded-2xl app-page-card border-0 font-bold cursor-pointer`}
                                    style={{ backgroundColor: btnSurfaceBg, color: bodyTextColor }}
                                >
                                    <span className={`${isLandscape ? 'text-center leading-tight' : 'truncate text-center'}`}>{isEn ? "Download Tafseer" : "تحميل التفسير"}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                    {isGuideOpen && showPageGuides && (
                        <div
                            className="shrink-0 pointer-events-none transition-all duration-300"
                            style={{ height: isLandscape ? '260px' : '42dvh' }}
                        />
                    )}
                </div>
            </div>
            </div>
        </div>
        <QuranSpotlightGuide
            guideKey={isMadinahMode ? 'madinah_settings_guide_v1' : 'quran_settings_guide_v1'}
            steps={settingsGuideSteps}
            isOpen={isGuideOpen && showPageGuides}
            onClose={() => setIsGuideOpen(false)}
            isEn={isEn}
            currentTheme={currentTheme}
            isMadinahMode={isMadinahMode}
            forceModalPalette={true}
        />
        </>
    );
};

export default SettingsModal;