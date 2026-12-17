import { ReadingMode, THEMES, DEFAULT_SETTINGS, getToolbarColorsForTheme, getQuranThemeForLayout, isNightModeForLayout, isDarkQuranTheme, isLegacyThemeBgColor } from '../../components/QuranReader/constants';

export const PER_THEME_READING_SETTINGS_KEY = 'quran_per_theme_reading_settings_enabled';

export const isPerThemeReadingSettingsEnabled = (): boolean => {
    try {
        return typeof localStorage !== 'undefined' && localStorage.getItem(PER_THEME_READING_SETTINGS_KEY) === 'true';
    } catch {
        return false;
    }
};

export const setPerThemeReadingSettingsEnabled = (enabled: boolean): void => {
    try {
        localStorage.setItem(PER_THEME_READING_SETTINGS_KEY, enabled ? 'true' : 'false');
        window.dispatchEvent(new Event('settings-change'));
    } catch {}
};

export const getPerThemeSettingsStorageKey = (
    themeId: string,
    mode: string = 'mushaf',
    isLandscape: boolean = false
): string => {
    const orient = isLandscape ? 'h' : 'v';
    const safeTheme = (themeId || 'gold').trim();
    const safeMode = (mode || 'mushaf').trim();
    return `quran_theme_profile_v1_${safeTheme}_${safeMode}_${orient}`;
};

export const resolveActiveThemeIdForSettings = (
    mode: string = 'mushaf',
    isLandscape: boolean = false,
    explicitThemeId?: string
): string => {
    if (explicitThemeId && (THEMES as any)[explicitThemeId]) return explicitThemeId;
    const orient = isLandscape ? 'h' : 'v';
    const modeSuffix = mode === 'mushaf' ? `_${orient}` : `_${mode}_${orient}`;
    return getQuranThemeForLayout('modern', modeSuffix, mode);
};

export const buildDefaultSettingsForTheme = (themeId: string, mode: string = 'mushaf'): any => {
    const theme = (THEMES as any)[themeId] || THEMES.gold;
    const isDark = isDarkQuranTheme(theme);
    const defaultBg = isDark ? (theme.bg || '#000000') : '#ffffff';
    return {
        ...DEFAULT_SETTINGS,
        ...(mode === 'madinah' ? { fontSize: 1.6 } : {}),
        fontFamily: theme.font || DEFAULT_SETTINGS.fontFamily,
        textColor: theme.text || (isDark ? '#ffffff' : '#000000'),
        bgColor: defaultBg,
        highlightTextColor: theme.highlightText || theme.accent || DEFAULT_SETTINGS.highlightTextColor,
        lockHighlightColor: false,
        applyBgToBarsAndHeader: false,
        applyTextToBarsAndHeader: false,
        showSajdahCard: true,
        hideToolbarsEnabled: false,
        transparentMode: false,
        theme: theme.id || themeId,
    };
};

export const getPerThemeReadingSettings = (
    mode: string = 'mushaf',
    isLandscape: boolean = false,
    explicitThemeId?: string
): any | null => {
    try {
        const themeId = resolveActiveThemeIdForSettings(mode, isLandscape, explicitThemeId);
        const key = getPerThemeSettingsStorageKey(themeId, mode, isLandscape);
        const raw = localStorage.getItem(key);
        const defaults = buildDefaultSettingsForTheme(themeId, mode);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                return { ...defaults, ...parsed, theme: themeId };
            }
        }
        return defaults;
    } catch {
        return null;
    }
};

export const savePerThemeReadingSettings = (
    newSettings: any,
    mode: string = 'mushaf',
    isLandscape: boolean = false,
    explicitThemeId?: string,
    options?: { markCustomColors?: boolean }
): void => {
    try {
        if (!newSettings || typeof newSettings !== 'object') return;
        const themeId = resolveActiveThemeIdForSettings(mode, isLandscape, explicitThemeId);
        const key = getPerThemeSettingsStorageKey(themeId, mode, isLandscape);
        const existingRaw = localStorage.getItem(key);
        const existing = existingRaw ? JSON.parse(existingRaw) : buildDefaultSettingsForTheme(themeId, mode);
        const payload = {
            ...existing,
            ...newSettings,
            theme: themeId,
            ...(options?.markCustomColors ? { _hasCustomColors: true } : {}),
        };
        localStorage.setItem(key, JSON.stringify(payload));
        window.dispatchEvent(new Event('settings-change'));
    } catch (e) {
        console.warn('Failed to save per-theme reading settings', e);
    }
};

export type ReadingCluster = 'unified' | 'ar' | 'en';

export const ALL_READING_MODES: ReadingMode[] = ['mushaf', 'madinah', 'tafseer', 'meanings', 'translation', 'bilingual'];
export const SETTINGS_CLUSTER_MODES: ReadingMode[] = ['mushaf', 'tafseer', 'meanings', 'translation', 'bilingual'];
export const ARABIC_CLUSTER_MODES: ReadingMode[] = ALL_READING_MODES;
export const ENGLISH_CLUSTER_MODES: ReadingMode[] = ALL_READING_MODES;

export const getClusterModes = (_cluster?: ReadingCluster): ReadingMode[] => {
    return ALL_READING_MODES;
};

export const getClusterForLanguage = (_language?: string): ReadingCluster => {
    return 'unified';
};

export const isModeInCluster = (_cluster: ReadingCluster | string, mode: ReadingMode | string): boolean => {
    return ALL_READING_MODES.includes(mode as ReadingMode);
};

const isHexLightColor = (color?: string): boolean => {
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
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 >= 0.45;
};

const readRawMadinahBaseSettings = (isLandscape: boolean = false): any => {
    const orient = isLandscape ? 'h' : 'v';
    const keysToCheck = [
        `quran_settings_modern_madinah_${orient}`,
        `quran_settings_madinah_${orient}`,
        `quran_layout_modern_madinah_settings_${orient}`,
    ];
    for (const key of keysToCheck) {
        const saved = localStorage.getItem(key);
        if (saved) {
            return JSON.parse(saved);
        }
    }
    if (!isLandscape) {
        const legacy = localStorage.getItem('quran_settings_madinah');
        if (legacy) {
            return JSON.parse(legacy);
        }
    }
    return null;
};

export const getMadinahSettings = (isLandscape: boolean = false): any => {
    try {
        if (isPerThemeReadingSettingsEnabled()) {
            return getPerThemeReadingSettings('madinah', isLandscape);
        }
        const orient = isLandscape ? 'h' : 'v';
        const baseParsed = readRawMadinahBaseSettings(isLandscape);
        const isNight = isNightModeForLayout('modern');

        if (!isNight) {
            const hasCustomDayColors =
                localStorage.getItem(`quran_settings_madinah_colors_custom_${orient}`) === 'true' ||
                (!isLandscape && localStorage.getItem('quran_settings_madinah_colors_custom') === 'true');
            if (baseParsed && (!hasCustomDayColors || !baseParsed.bgColor || isLegacyThemeBgColor(baseParsed.bgColor))) {
                return { ...baseParsed, bgColor: '#ffffff' };
            }
            return baseParsed;
        }

        const scopedNightRaw = localStorage.getItem(`quran_settings_madinah_night_${orient}`);
        const nightRaw = scopedNightRaw || (!isLandscape ? localStorage.getItem('quran_settings_madinah_night') : null);
        const nightParsed = nightRaw ? JSON.parse(nightRaw) : null;
        const scopedCustomFlag = localStorage.getItem(`quran_settings_madinah_night_colors_custom_${orient}`);
        const hasCustomNightColors = scopedCustomFlag !== null
            ? scopedCustomFlag === 'true'
            : (!isLandscape && localStorage.getItem('quran_settings_madinah_night_colors_custom') === 'true');
        const nightThemeId =
            localStorage.getItem(`current_theme_id_modern_madinah_night_${orient}`) ||
            localStorage.getItem(`current_theme_id_madinah_night_${orient}`) ||
            (!isLandscape
                ? (localStorage.getItem('current_theme_id_modern_madinah_night') || localStorage.getItem('current_theme_id_madinah_night'))
                : null) ||
            'deep_black';
        const nightTheme = (THEMES as any)[nightThemeId] || THEMES.deep_black;
        const mergedBase = baseParsed ? { ...baseParsed } : {};

        if (hasCustomNightColors && nightParsed) {
            return {
                ...mergedBase,
                bgColor: nightParsed.bgColor || nightTheme.bg || '#000000',
                textColor: nightParsed.textColor || nightTheme.text || '#ffffff',
                highlightTextColor: mergedBase.lockHighlightColor
                    ? (nightParsed.highlightTextColor || mergedBase.highlightTextColor)
                    : (nightParsed.highlightTextColor || nightTheme.highlightText || nightTheme.accent),
                theme: nightParsed.theme || nightTheme.id || 'deep_black',
            };
        }

        return {
            ...mergedBase,
            bgColor: nightTheme.bg || '#000000',
            textColor: nightTheme.text || '#ffffff',
            highlightTextColor: mergedBase.lockHighlightColor
                ? (mergedBase.highlightTextColor || nightTheme.highlightText || nightTheme.accent)
                : (nightTheme.highlightText || nightTheme.accent),
            theme: nightTheme.id || 'deep_black',
        };
    } catch (e) {
        console.warn('Failed to get Madinah settings', e);
    }
    return null;
};

export const saveMadinahSettings = (
    newSettings: any,
    options?: { markCustomColors?: boolean; isLandscape?: boolean }
) => {
    try {
        if (!newSettings || typeof newSettings !== 'object') return;
        const isLandscape = Boolean(options?.isLandscape);
        if (isPerThemeReadingSettingsEnabled()) {
            savePerThemeReadingSettings(newSettings, 'madinah', isLandscape, undefined, {
                markCustomColors: options?.markCustomColors,
            });
            return;
        }
        const orient = isLandscape ? 'h' : 'v';
        const isNight = isNightModeForLayout('modern');
        const existingDay = readRawMadinahBaseSettings(isLandscape) || {};

        let serialized: string;
        if (isNight) {
            const nightPayload = {
                bgColor: newSettings.bgColor || '#000000',
                textColor: newSettings.textColor || '#ffffff',
                highlightTextColor: newSettings.highlightTextColor || THEMES.deep_black.highlightText,
                theme: newSettings.theme || 'deep_black',
            };
            localStorage.setItem(`quran_settings_madinah_night_${orient}`, JSON.stringify(nightPayload));
            if (options?.markCustomColors) {
                localStorage.setItem(`quran_settings_madinah_night_colors_custom_${orient}`, 'true');
            }

            const existingDayTheme =
                existingDay.theme && !isDarkQuranTheme(existingDay.theme)
                    ? existingDay.theme
                    : 'gold';
            const dayFallbackTheme = (THEMES as any)[existingDayTheme] || THEMES.gold;
            const hasCustomDayColors =
                localStorage.getItem(`quran_settings_madinah_colors_custom_${orient}`) === 'true' ||
                (!isLandscape && localStorage.getItem('quran_settings_madinah_colors_custom') === 'true');
            const mergedDaySettings = {
                ...DEFAULT_SETTINGS,
                fontSize: 1.6,
                ...existingDay,
                ...newSettings,
                bgColor:
                    hasCustomDayColors && existingDay.bgColor && !isLegacyThemeBgColor(existingDay.bgColor)
                        ? existingDay.bgColor
                        : '#ffffff',
                textColor:
                    existingDay.textColor && (hasCustomDayColors || !isHexLightColor(existingDay.textColor))
                        ? existingDay.textColor
                        : dayFallbackTheme.text,
                highlightTextColor:
                    existingDay.highlightTextColor || dayFallbackTheme.highlightText || dayFallbackTheme.accent,
                theme: existingDayTheme,
            };
            serialized = JSON.stringify(mergedDaySettings);
        } else {
            const hasCustomDayColors =
                localStorage.getItem(`quran_settings_madinah_colors_custom_${orient}`) === 'true' ||
                (!isLandscape && localStorage.getItem('quran_settings_madinah_colors_custom') === 'true');
            const mergedSettings = {
                ...DEFAULT_SETTINGS,
                fontSize: 1.6,
                ...existingDay,
                ...newSettings,
                ...(!options?.markCustomColors && (!hasCustomDayColors || isLegacyThemeBgColor(existingDay.bgColor)) ? { bgColor: '#ffffff' } : {}),
            };
            serialized = JSON.stringify(mergedSettings);
            if (options?.markCustomColors) {
                localStorage.setItem(`quran_settings_madinah_colors_custom_${orient}`, 'true');
            }
        }

        localStorage.setItem(`quran_settings_madinah_${orient}`, serialized);
        localStorage.setItem(`quran_settings_modern_madinah_${orient}`, serialized);
        localStorage.setItem(`quran_layout_modern_madinah_settings_${orient}`, serialized);

        window.dispatchEvent(new Event('settings-change'));
    } catch (e) {
        console.warn('Failed to save Madinah settings', e);
    }
};

export interface AyahPosition {
    s: number;
    a: number;
    page?: number;
    juz?: number;
    isExplicit?: boolean;
    ts?: number;
}

export const MUSHAF_MADINAH_SELECTED_AYAH_KEY = 'mushaf_madinah_selected_ayah';
const NON_MUSHAF_CLUSTER_MODES: ReadingMode[] = ['tafseer', 'meanings', 'translation', 'bilingual'];

export const isMushafOrMadinahMode = (mode?: ReadingMode | string | null): boolean => {
    return mode === 'mushaf' || mode === 'madinah';
};

export const UNIFIED_LAST_POS_KEY = 'quran_last_pos_unified';

export interface UnifiedAyahPosition extends AyahPosition {
    mode?: ReadingMode;
}

export const saveMushafMadinahSelectedAyah = (pos: AyahPosition | null): void => {
    try {
        if (!pos) {
            localStorage.removeItem(MUSHAF_MADINAH_SELECTED_AYAH_KEY);
            return;
        }
        if (typeof pos.s !== 'number' || pos.s < 1 || pos.s > 114) return;
        const s = pos.s;
        const a = pos.a || 1;
        const savedObj: AyahPosition = {
            ...pos,
            s,
            a,
            isExplicit: true,
            ts: pos.ts || Date.now(),
        };
        const serialized = JSON.stringify(savedObj);

        localStorage.setItem(MUSHAF_MADINAH_SELECTED_AYAH_KEY, serialized);

        (['mushaf', 'madinah'] as ReadingMode[]).forEach((m) => {
            localStorage.setItem(`last_read_pos_${m}`, serialized);
            localStorage.setItem(`last_pos_${m}_v`, serialized);
            localStorage.setItem(`last_pos_${m}_h`, serialized);
        });

        localStorage.setItem('last_read_ayah_global', serialized);
        localStorage.setItem('last_pos_v', serialized);
        localStorage.setItem('last_pos_h', serialized);
        localStorage.setItem(UNIFIED_LAST_POS_KEY, serialized);
        localStorage.setItem('quran_last_pos_ar_cluster', serialized);

        window.dispatchEvent(new Event('last_read_update'));
    } catch (e) {
        console.warn('Failed to save Mushaf-Madinah selected ayah', e);
    }
};

export const getMushafMadinahSelectedAyah = (): AyahPosition | null => {
    try {
        const direct = localStorage.getItem(MUSHAF_MADINAH_SELECTED_AYAH_KEY);
        if (direct) {
            const parsed = JSON.parse(direct);
            if (parsed && typeof parsed.s === 'number' && parsed.s >= 1 && parsed.s <= 114) {
                return { ...parsed, a: parsed.a || 1, isExplicit: true };
            }
        }
        const fallbackKeys = ['last_read_pos_mushaf', 'last_read_pos_madinah', 'last_read_ayah_global'];
        for (const key of fallbackKeys) {
            const raw = localStorage.getItem(key);
            if (!raw) continue;
            const parsed = JSON.parse(raw);
            if (parsed && parsed.isExplicit === true && typeof parsed.s === 'number' && parsed.s >= 1 && parsed.s <= 114) {
                return { ...parsed, a: parsed.a || 1, isExplicit: true };
            }
        }
    } catch (e) {
        console.warn('Failed to get Mushaf-Madinah selected ayah', e);
    }
    return null;
};

/**
 * Retrieve the single most recent valid reading position across all Quran reading modes
 * (mushaf, madinah, bilingual, translation, tafseer, meanings).
 */
export const getLatestQuranReadPosition = (): UnifiedAyahPosition | null => {
    try {
        const orderedKeys = [
            MUSHAF_MADINAH_SELECTED_AYAH_KEY,
            UNIFIED_LAST_POS_KEY,
            'last_read_ayah_global',
            'last_read_pos_mushaf',
            'last_read_pos_madinah',
            'last_read_pos_bilingual',
            'last_read_pos_translation',
            'last_read_pos_tafseer',
            'last_read_pos_meanings',
            'last_pos_mushaf_v',
            'last_pos_mushaf_h',
            'last_pos_madinah_v',
            'last_pos_madinah_h',
            'last_pos_bilingual_v',
            'last_pos_bilingual_h',
            'last_pos_translation_v',
            'last_pos_translation_h',
            'last_pos_tafseer_v',
            'last_pos_tafseer_h',
            'last_pos_meanings_v',
            'last_pos_meanings_h',
            'last_pos_v',
            'last_pos_h',
        ];

        let best: UnifiedAyahPosition | null = null;
        let bestTs = -1;

        for (const key of orderedKeys) {
            const raw = localStorage.getItem(key);
            if (!raw) continue;
            try {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed.s === 'number' && parsed.s >= 1 && parsed.s <= 114) {
                    const ts = typeof parsed.ts === 'number' && Number.isFinite(parsed.ts) ? parsed.ts : 0;
                    const normalized: UnifiedAyahPosition = {
                        ...parsed,
                        a: parsed.a || 1,
                        isExplicit: key === MUSHAF_MADINAH_SELECTED_AYAH_KEY ? true : parsed.isExplicit === true,
                    };
                    if (!best || ts > bestTs) {
                        best = normalized;
                        bestTs = ts;
                    }
                }
            } catch {}
        }

        return best;
    } catch (e) {
        console.warn('Failed to get latest Quran read position', e);
    }
    return null;
};

/**
 * Save reading position scoped to the active mode AND keep unified last-read synced
 * so switching between any Quran reading page and any other always lands on the last read ayah.
 */
export const saveClusterPosition = (
    _cluster: ReadingCluster | string,
    pos: AyahPosition,
    isLandscape: boolean = false,
    sourceMode?: ReadingMode
) => {
    try {
        if (!pos || typeof pos.s !== 'number' || pos.s < 1 || pos.s > 114) return;
        const s = pos.s;
        const a = pos.a || 1;
        const timestamp = pos.ts || Date.now();
        const isExplicit = pos.isExplicit === true;
        const targetMode: ReadingMode = sourceMode || 'mushaf';
        const savedObj: UnifiedAyahPosition = { ...pos, s, a, isExplicit, mode: targetMode, ts: timestamp };
        const serialized = JSON.stringify(savedObj);
        const orient = isLandscape ? 'h' : 'v';

        if (!sourceMode || isMushafOrMadinahMode(sourceMode)) {
            if (isExplicit) {
                saveMushafMadinahSelectedAyah(savedObj);
                return;
            }
            localStorage.removeItem(MUSHAF_MADINAH_SELECTED_AYAH_KEY);
            localStorage.setItem(`last_read_pos_${targetMode}`, serialized);
            localStorage.setItem(`last_pos_${targetMode}_${orient}`, serialized);
            if (targetMode === 'mushaf') {
                localStorage.setItem(`last_pos_${orient}`, serialized);
            }
            localStorage.setItem(UNIFIED_LAST_POS_KEY, serialized);
            localStorage.setItem('last_read_ayah_global', serialized);
            window.dispatchEvent(new Event('last_read_update'));
            return;
        }

        if (!isExplicit) {
            localStorage.removeItem(MUSHAF_MADINAH_SELECTED_AYAH_KEY);
        }
        localStorage.setItem('quran_last_pos_en_cluster', serialized);
        localStorage.setItem(UNIFIED_LAST_POS_KEY, serialized);
        localStorage.setItem('last_read_ayah_global', serialized);
        NON_MUSHAF_CLUSTER_MODES.forEach(m => {
            localStorage.setItem(`last_read_pos_${m}`, serialized);
            localStorage.setItem(`last_pos_${m}_v`, serialized);
            localStorage.setItem(`last_pos_${m}_h`, serialized);
        });

        localStorage.setItem('last_read_pos_bilingual_ar', serialized);
        localStorage.setItem('last_pos_bilingual_ar_v', serialized);
        localStorage.setItem('last_pos_bilingual_ar_h', serialized);
        localStorage.setItem('last_read_pos_bilingual_en', serialized);
        localStorage.setItem('last_pos_bilingual_en_v', serialized);
        localStorage.setItem('last_pos_bilingual_en_h', serialized);

        window.dispatchEvent(new Event('last_read_update'));
    } catch (e) {
        console.warn('Failed to save cluster position', e);
    }
};

/**
 * Retrieve the latest saved reading position for the target mode (falling back across all Quran modes).
 */
export const getClusterPosition = (
    _cluster?: ReadingCluster | string,
    targetMode?: ReadingMode,
    isLandscape: boolean = false
): AyahPosition | null => {
    try {
        const latest = getLatestQuranReadPosition();
        if (latest?.s) {
            return latest;
        }

        const orient = isLandscape ? 'h' : 'v';
        const keysToCheck = [
            targetMode ? `last_read_pos_${targetMode}` : null,
            targetMode ? `last_pos_${targetMode}_${orient}` : null,
            UNIFIED_LAST_POS_KEY,
            'last_read_ayah_global',
            `last_pos_${orient}`,
        ];

        for (const key of keysToCheck.filter(Boolean) as string[]) {
            const item = localStorage.getItem(key);
            if (item) {
                const parsed = JSON.parse(item);
                if (parsed && typeof parsed.s === 'number' && parsed.s >= 1 && parsed.s <= 114) {
                    return parsed;
                }
            }
        }
    } catch (e) {
        console.warn('Failed to get cluster position', e);
    }
    return null;
};

/**
 * Save reading settings strictly scoped to the specified readingMode and orientation
 * so modifying settings on one reading page never affects any other page.
 */
export const syncClusterSettings = (
    _cluster: ReadingCluster | string,
    newSettings: any,
    isLandscape: boolean = false,
    options?: { markCustomColors?: boolean; readingMode?: ReadingMode | string }
) => {
    try {
        if (!newSettings || typeof newSettings !== 'object') return;

        const mode = (options?.readingMode || 'mushaf') as ReadingMode;
        if (mode === 'madinah') {
            saveMadinahSettings(newSettings, {
                markCustomColors: options?.markCustomColors,
                isLandscape,
            });
            return;
        }

        if (isPerThemeReadingSettingsEnabled()) {
            savePerThemeReadingSettings(newSettings, mode, isLandscape, undefined, {
                markCustomColors: options?.markCustomColors,
            });
            return;
        }

        const orient = isLandscape ? 'h' : 'v';
        const modeSuffix = mode === 'mushaf' ? `_${orient}` : `_${mode}_${orient}`;
        const existingRaw =
            localStorage.getItem(`quran_settings_modern_${mode}_${orient}`) ||
            localStorage.getItem(`quran_settings_${mode}_${orient}`) ||
            localStorage.getItem(`quran_settings${modeSuffix}`) ||
            localStorage.getItem(`quran_layout_modern_${mode}_settings_${orient}`);
        const currentScoped = existingRaw ? JSON.parse(existingRaw) : {};
        const isNight = isNightModeForLayout('modern');

        let mergedSettings: any;
        if (isNight) {
            const nightPayload = {
                bgColor: newSettings.bgColor || '#000000',
                textColor: newSettings.textColor || '#ffffff',
                highlightTextColor: newSettings.highlightTextColor || THEMES.deep_black.highlightText,
                theme: newSettings.theme || 'deep_black',
            };
            localStorage.setItem(`quran_settings_${mode}_night_${orient}`, JSON.stringify(nightPayload));
            if (options?.markCustomColors) {
                localStorage.setItem(`quran_settings_${mode}_night_colors_custom_${orient}`, 'true');
            }

            const existingDayTheme =
                currentScoped.theme && !isDarkQuranTheme(currentScoped.theme)
                    ? currentScoped.theme
                    : 'gold';
            const dayFallbackTheme = (THEMES as any)[existingDayTheme] || THEMES.gold;
            const hasCustomDayColors = localStorage.getItem(`quran_settings_${mode}_colors_custom_${orient}`) === 'true';
            mergedSettings = {
                ...DEFAULT_SETTINGS,
                ...currentScoped,
                ...newSettings,
                bgColor:
                    hasCustomDayColors && currentScoped.bgColor && !isLegacyThemeBgColor(currentScoped.bgColor)
                        ? currentScoped.bgColor
                        : '#ffffff',
                textColor:
                    currentScoped.textColor && (hasCustomDayColors || !isHexLightColor(currentScoped.textColor))
                        ? currentScoped.textColor
                        : dayFallbackTheme.text,
                highlightTextColor:
                    currentScoped.highlightTextColor || dayFallbackTheme.highlightText || dayFallbackTheme.accent,
                theme: existingDayTheme,
            };
        } else {
            const hasCustomDayColors = localStorage.getItem(`quran_settings_${mode}_colors_custom_${orient}`) === 'true';
            mergedSettings = {
                ...DEFAULT_SETTINGS,
                ...currentScoped,
                ...newSettings,
                ...(!options?.markCustomColors && (!hasCustomDayColors || isLegacyThemeBgColor(currentScoped.bgColor)) ? { bgColor: '#ffffff' } : {}),
            };
            if (options?.markCustomColors) {
                localStorage.setItem(`quran_settings_${mode}_colors_custom_${orient}`, 'true');
            }
        }
        const serialized = JSON.stringify(mergedSettings);

        localStorage.setItem(`quran_settings${modeSuffix}`, serialized);
        localStorage.setItem(`quran_settings_${mode}_${orient}`, serialized);
        localStorage.setItem(`quran_settings_modern_${mode}_${orient}`, serialized);
        localStorage.setItem(`quran_layout_modern_${mode}_settings_${orient}`, serialized);

        window.dispatchEvent(new Event('settings-change'));
    } catch (e) {
        console.warn('Failed to sync cluster settings', e);
    }
};

/**
 * Save theme selection strictly scoped to the specified readingMode and orientation.
 */
export const syncClusterTheme = (
    _cluster: ReadingCluster | string,
    themeId: string,
    currentLayout: 'modern' = 'modern',
    isLandscape: boolean = false,
    readingMode: ReadingMode = 'mushaf'
) => {
    try {
        const theme = THEMES[themeId as keyof typeof THEMES];
        if (!theme) return;

        const orient = isLandscape ? 'h' : 'v';
        const o = `_${orient}`;
        const modeSuffix = readingMode === 'mushaf' ? o : `_${readingMode}${o}`;
        const colors = getToolbarColorsForTheme(theme);
        const colorsJson = JSON.stringify(colors);

        localStorage.setItem(`current_theme_id_${currentLayout}_${readingMode}${o}`, themeId);
        localStorage.setItem(`current_theme_id_${readingMode}${o}`, themeId);
        localStorage.setItem(`quran_layout_${currentLayout}_${readingMode}_theme${o}`, themeId);
        localStorage.setItem(`quran_user_chosen_theme_${currentLayout}_${readingMode}${o}`, themeId);
        localStorage.setItem(`toolbar_colors_v2${modeSuffix}`, colorsJson);
        localStorage.setItem(`quran_layout_${currentLayout}_${readingMode}_toolbar_colors${o}`, colorsJson);

        if (isPerThemeReadingSettingsEnabled()) {
            window.dispatchEvent(new Event('theme-change'));
            window.dispatchEvent(new Event('settings-change'));
            return;
        }

        localStorage.removeItem(`quran_settings_${readingMode}_colors_custom_${orient}`);
        localStorage.removeItem(`quran_settings_${readingMode}_night_colors_custom_${orient}`);
        if (readingMode === 'madinah' && orient === 'v') {
            localStorage.removeItem('quran_settings_madinah_colors_custom');
            localStorage.removeItem('quran_settings_madinah_night_colors_custom');
        }

        const existingStr =
            localStorage.getItem(`quran_settings_modern_${readingMode}_${orient}`) ||
            localStorage.getItem(`quran_settings_${readingMode}_${orient}`) ||
            localStorage.getItem(`quran_settings${modeSuffix}`);
        const existing = existingStr ? JSON.parse(existingStr) : {};
        const defaultBg = !isDarkQuranTheme(theme) ? '#ffffff' : (theme.bg || '#000000');
        const updated = {
            ...DEFAULT_SETTINGS,
            ...existing,
            bgColor: defaultBg,
            textColor: theme.text,
            fontFamily: theme.font || DEFAULT_SETTINGS.fontFamily,
            highlightTextColor: theme.highlightText || theme.accent,
            lockHighlightColor: false,
            applyBgToBarsAndHeader: false,
            applyTextToBarsAndHeader: false,
            theme: theme.id
        };
        syncClusterSettings('unified', updated, isLandscape, { readingMode });

        window.dispatchEvent(new Event('theme-change'));
    } catch (e) {
        console.warn('Failed to sync cluster theme', e);
    }
};

/**
 * Retrieve reading settings strictly scoped to (currentMode, isLandscape).
 */
export const getClusterSettings = (
    _cluster?: ReadingCluster | string,
    currentMode?: ReadingMode,
    isLandscape: boolean = false
): any => {
    try {
        const mode = currentMode || 'mushaf';
        if (mode === 'madinah') {
            return getMadinahSettings(isLandscape);
        }

        if (isPerThemeReadingSettingsEnabled()) {
            return getPerThemeReadingSettings(mode, isLandscape);
        }

        const orient = isLandscape ? 'h' : 'v';
        const modeSuffix = mode === 'mushaf' ? `_${orient}` : `_${mode}_${orient}`;
        const keysToCheck = [
            `quran_settings_modern_${mode}_${orient}`,
            `quran_settings_${mode}_${orient}`,
            `quran_settings${modeSuffix}`,
            `quran_layout_modern_${mode}_settings_${orient}`,
        ];

        let baseParsed: any = null;
        for (const key of keysToCheck) {
            const item = localStorage.getItem(key);
            if (item) {
                baseParsed = JSON.parse(item);
                break;
            }
        }

        if (!isNightModeForLayout('modern')) {
            const hasCustomDayColors = localStorage.getItem(`quran_settings_${mode}_colors_custom_${orient}`) === 'true';
            if (baseParsed && (!hasCustomDayColors || !baseParsed.bgColor || isLegacyThemeBgColor(baseParsed.bgColor))) {
                return { ...baseParsed, bgColor: '#ffffff' };
            }
            return baseParsed;
        }

        const nightRaw = localStorage.getItem(`quran_settings_${mode}_night_${orient}`);
        const nightParsed = nightRaw ? JSON.parse(nightRaw) : null;
        const hasCustomNightColors = localStorage.getItem(`quran_settings_${mode}_night_colors_custom_${orient}`) === 'true';
        const nightThemeId =
            localStorage.getItem(`current_theme_id_modern_${mode}_night_${orient}`) ||
            localStorage.getItem(`current_theme_id_${mode}_night_${orient}`) ||
            'deep_black';
        const nightTheme = (THEMES as any)[nightThemeId] || THEMES.deep_black;
        const mergedBase = baseParsed ? { ...baseParsed } : {};

        if (hasCustomNightColors && nightParsed) {
            return {
                ...mergedBase,
                bgColor: nightParsed.bgColor || nightTheme.bg || '#000000',
                textColor: nightParsed.textColor || nightTheme.text || '#ffffff',
                highlightTextColor: mergedBase.lockHighlightColor
                    ? (nightParsed.highlightTextColor || mergedBase.highlightTextColor)
                    : (nightParsed.highlightTextColor || nightTheme.highlightText || nightTheme.accent),
                theme: nightParsed.theme || nightTheme.id || 'deep_black',
            };
        }

        return {
            ...mergedBase,
            bgColor: nightTheme.bg || '#000000',
            textColor: nightTheme.text || '#ffffff',
            highlightTextColor: mergedBase.lockHighlightColor
                ? (mergedBase.highlightTextColor || nightTheme.highlightText || nightTheme.accent)
                : (nightTheme.highlightText || nightTheme.accent),
            theme: nightTheme.id || 'deep_black',
        };
    } catch (e) {
        console.warn('Failed to get cluster settings', e);
    }
    return null;
};
