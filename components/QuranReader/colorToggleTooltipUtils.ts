export type ColorToggleField = 'textColor' | 'bgColor';

export const COLOR_TOGGLE_TOOLTIP_STORAGE_KEY = 'quran_color_toggle_tooltip_used_v2';
export const COLOR_TOGGLE_TOOLTIP_DURATION_MS = 4000;

const getFieldStorageEntryKey = (field: ColorToggleField, scopeKey?: string): string => {
    const normalizedScope = scopeKey && scopeKey.trim() ? scopeKey.trim() : 'default';
    return `${normalizedScope}:${field}`;
};

export const hasUsedColorToggleTooltip = (field: ColorToggleField, scopeKey?: string): boolean => {
    try {
        const raw = localStorage.getItem(COLOR_TOGGLE_TOOLTIP_STORAGE_KEY);
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return false;
        return Boolean(parsed[getFieldStorageEntryKey(field, scopeKey)]);
    } catch {
        return false;
    }
};

export const markColorToggleTooltipUsed = (field: ColorToggleField, scopeKey?: string): void => {
    try {
        const raw = localStorage.getItem(COLOR_TOGGLE_TOOLTIP_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        const entryKey = getFieldStorageEntryKey(field, scopeKey);
        const next = parsed && typeof parsed === 'object'
            ? { ...parsed, [entryKey]: true }
            : { [entryKey]: true };
        localStorage.setItem(COLOR_TOGGLE_TOOLTIP_STORAGE_KEY, JSON.stringify(next));
    } catch {
        // Ignore storage errors
    }
};

export const getColorToggleTooltipText = (field: ColorToggleField, isEn: boolean): string => {
    if (field === 'bgColor') {
        return isEn
            ? 'Apply background to bars & surah header'
            : 'لتطبيق لون الخلفية على الأشرطة ورأس السورة';
    }
    return isEn
        ? 'Apply text color to bars & surah header'
        : 'لتطبيق لون النص على الأشرطة ورأس السورة';
};
