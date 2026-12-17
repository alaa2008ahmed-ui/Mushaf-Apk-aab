import { isDarkQuranTheme } from './constants';

export interface QuranPageColorOverrides {
    bgColor?: string;
    textColor?: string;
    highlightTextColor?: string;
}

export interface QuranModalPalette {
    isDark: boolean;
    isDeepBlack: boolean;
    accentColor: string;
    headerAccent: string;
    modalBg: string;
    modalText: string;
    headerBg: string;
    closeBg: string;
    cardBg: string;
    cardText: string;
    subtleBg: string;
    selectedBg: string;
    selectedText: string;
    mutedText: string;
    fontFamily?: string;
}

const isValidOpaqueColor = (val?: string): string | null => {
    if (!val || typeof val !== 'string') return null;
    const trimmed = val.trim();
    if (!trimmed) return null;
    const lower = trimmed.toLowerCase();
    if (
        lower === 'transparent' ||
        lower === 'none' ||
        lower === 'inherit' ||
        lower === 'initial' ||
        lower === 'rgba(0, 0, 0, 0)' ||
        lower === 'rgba(0,0,0,0)'
    ) {
        return null;
    }
    return trimmed;
};

const normalizeHex3To6 = (hex: string): string => {
    const clean = hex.trim().replace(/^#/, '');
    if (clean.length === 3) {
        return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`;
    }
    if (clean.length === 6) {
        return `#${clean}`;
    }
    if (clean.length === 8) {
        return `#${clean.slice(0, 6)}`;
    }
    return `#${clean}`;
};

export const extractModalColor = (val?: string, fallback = '#10b981'): string => {
    if (!val) return normalizeHex3To6(fallback);
    if (val.includes('#')) {
        const match = val.match(/#[0-9a-fA-F]{3,8}/);
        if (match) return normalizeHex3To6(match[0]);
    }
    return val.trim();
};

const parseColorRgb = (color?: string): [number, number, number] | null => {
    const valid = isValidOpaqueColor(color);
    if (!valid) return null;
    const trimmed = valid.trim();
    if (trimmed.startsWith('#')) {
        const clean = trimmed.slice(1);
        if (clean.length === 3) {
            const r = parseInt(clean[0] + clean[0], 16);
            const g = parseInt(clean[1] + clean[1], 16);
            const b = parseInt(clean[2] + clean[2], 16);
            if ([r, g, b].some(Number.isNaN)) return null;
            return [r, g, b];
        }
        if (clean.length === 6 || clean.length === 8) {
            const r = parseInt(clean.slice(0, 2), 16);
            const g = parseInt(clean.slice(2, 4), 16);
            const b = parseInt(clean.slice(4, 6), 16);
            if ([r, g, b].some(Number.isNaN)) return null;
            return [r, g, b];
        }
        return null;
    }
    const rgbMatch = trimmed.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
    if (rgbMatch) {
        const r = Math.round(Number(rgbMatch[1]));
        const g = Math.round(Number(rgbMatch[2]));
        const b = Math.round(Number(rgbMatch[3]));
        if ([r, g, b].some(Number.isNaN)) return null;
        return [r, g, b];
    }
    return null;
};

const getRelativeLuminance = (rgb: [number, number, number]): number => {
    const [r, g, b] = rgb.map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const getContrastRatio = (rgbA: [number, number, number], rgbB: [number, number, number]): number => {
    const l1 = getRelativeLuminance(rgbA);
    const l2 = getRelativeLuminance(rgbB);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
};

const isColorDarkByLuminance = (color?: string): boolean | null => {
    const rgb = parseColorRgb(color);
    if (!rgb) return null;
    const perceived = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
    return perceived < 0.45;
};

const mixColorsToHex = (colorA: string, colorB: string, weightB: number): string => {
    const a = parseColorRgb(colorA);
    const b = parseColorRgb(colorB);
    if (!a || !b) return colorA;
    const w = Math.max(0, Math.min(1, weightB));
    const r = Math.round(a[0] * (1 - w) + b[0] * w);
    const g = Math.round(a[1] * (1 - w) + b[1] * w);
    const bl = Math.round(a[2] * (1 - w) + b[2] * w);
    return `#${[r, g, bl].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

const withHexAlpha = (color: string, alphaHex: string, fallbackRgba: string): string => {
    const hex = extractModalColor(color, '');
    if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
        return `${hex}${alphaHex}`;
    }
    return fallbackRgba;
};

const getLiveQuranReaderColors = (): QuranPageColorOverrides | null => {
    if (typeof document === 'undefined') return null;
    if (!document.querySelector('.quran-reader-container')) return null;
    try {
        const style = document.documentElement.style;
        const bgColor = isValidOpaqueColor(style.getPropertyValue('--qr-bg')) || undefined;
        const textColor = isValidOpaqueColor(style.getPropertyValue('--qr-text')) || undefined;
        const highlightTextColor = isValidOpaqueColor(style.getPropertyValue('--qr-highlight-text')) || undefined;
        if (!bgColor && !textColor && !highlightTextColor) return null;
        return { bgColor, textColor, highlightTextColor };
    } catch {
        return null;
    }
};

export const resolveQuranModalPalette = (
    currentTheme?: any,
    _pageColors?: QuranPageColorOverrides
): QuranModalPalette => {
    // 1. Modal / Menu Background: strictly follow the base theme background (never custom Quran page bgColor)
    const isThemeDark = isDarkQuranTheme(currentTheme);
    const modalBg = isThemeDark
        ? (isValidOpaqueColor(currentTheme?.originalBg) || isValidOpaqueColor(currentTheme?.bg) || '#000000')
        : '#ffffff';

    const modalBgRgb = parseColorRgb(modalBg);
    const bgLuminanceDark = isColorDarkByLuminance(modalBg);
    const isDark = bgLuminanceDark !== null ? bgLuminanceDark : isThemeDark;
    const isDeepBlack =
        isDark &&
        (currentTheme?.id === 'deep_black' ||
            (modalBgRgb ? getRelativeLuminance(modalBgRgb) < 0.035 : modalBg.toLowerCase() === '#000000'));

    // 2. Modal / Menu UI Text: keep theme UI text color (never custom Quran verse textColor), with contrast guard against modalBg
    const rawPageText =
        isValidOpaqueColor(currentTheme?.modalText) ||
        isValidOpaqueColor(currentTheme?.text) ||
        (isDark ? '#ffffff' : '#000000');

    const rawTextRgb = parseColorRgb(rawPageText);
    const fallbackText = isDark ? '#ffffff' : '#0f172a';
    const modalText =
        modalBgRgb && rawTextRgb && getContrastRatio(rawTextRgb, modalBgRgb) < 3.2
            ? fallbackText
            : rawPageText;
    const modalTextRgb = parseColorRgb(modalText);

    // 3. Page Accent & Header Accent (frame / highlight identity with contrast protection against page bg)
    const accentColor = extractModalColor(currentTheme?.accent, '#10b981');

    const rawBarText =
        currentTheme?.barText && currentTheme.barText.toLowerCase() !== '#000000'
            ? currentTheme.barText
            : undefined;

    let headerAccent = isDeepBlack
        ? '#ffffff'
        : extractModalColor(
              rawBarText || currentTheme?.barBorder || currentTheme?.cardBorder || currentTheme?.accent,
              accentColor
          );

    const headerAccentRgb = parseColorRgb(headerAccent);
    if (modalBgRgb && headerAccentRgb) {
        const accentContrast = getContrastRatio(headerAccentRgb, modalBgRgb);
        if (isDark && accentContrast < 3.0) {
            const isNeutralDark =
                Math.max(headerAccentRgb[0], headerAccentRgb[1], headerAccentRgb[2]) < 75;
            headerAccent = isNeutralDark
                ? '#ffffff'
                : mixColorsToHex(headerAccent, '#ffffff', 0.62);
        } else if (!isDark && accentContrast < 2.3) {
            const isNeutralLight =
                Math.min(headerAccentRgb[0], headerAccentRgb[1], headerAccentRgb[2]) > 200;
            headerAccent = isNeutralLight
                ? '#1f2937'
                : mixColorsToHex(headerAccent, '#0f172a', 0.55);
        }
    }

    // 4. Card / Item / Button surface matching the page
    const cardBg = isDark
        ? (modalBgRgb ? mixColorsToHex(modalBg, '#ffffff', 0.08) : '#141414')
        : modalBg;
    const cardBgRgb = parseColorRgb(cardBg);

    const cardText =
        cardBgRgb && modalTextRgb && getContrastRatio(modalTextRgb, cardBgRgb) < 3.2
            ? (isDark ? '#ffffff' : '#0f172a')
            : modalText;

    const closeBg = isDark
        ? (modalBgRgb ? mixColorsToHex(modalBg, '#ffffff', 0.11) : '#1e1e24')
        : modalBg;

    const headerBg = isDark
        ? 'rgba(255, 255, 255, 0.08)'
        : withHexAlpha(headerAccent, '14', 'rgba(15, 23, 42, 0.06)');

    const subtleBg = isDark
        ? 'rgba(255, 255, 255, 0.06)'
        : withHexAlpha(headerAccent, '0d', 'rgba(15, 23, 42, 0.04)');

    // 5. Selected / Active state
    let selectedBg = extractModalColor(currentTheme?.accent || accentColor, accentColor);
    const selectedBgRgb = parseColorRgb(selectedBg);
    if (modalBgRgb && selectedBgRgb) {
        if (!isDark && getContrastRatio(selectedBgRgb, modalBgRgb) < 2.2) {
            selectedBg = headerAccent;
        } else if (isDark && getContrastRatio(selectedBgRgb, modalBgRgb) < 1.5 && !isDeepBlack) {
            selectedBg = headerAccent;
        }
    }

    const finalSelectedBgRgb = parseColorRgb(selectedBg);
    let selectedText = currentTheme?.accentText || '#ffffff';
    const selectedTextRgb = parseColorRgb(selectedText);
    if (finalSelectedBgRgb) {
        if (!selectedTextRgb || getContrastRatio(selectedTextRgb, finalSelectedBgRgb) < 3.0) {
            const whiteContrast = getContrastRatio([255, 255, 255], finalSelectedBgRgb);
            const blackContrast = getContrastRatio([15, 23, 42], finalSelectedBgRgb);
            selectedText = whiteContrast >= blackContrast ? '#ffffff' : '#0f172a';
        }
    }

    const mutedText = isDark
        ? 'rgba(255, 255, 255, 0.72)'
        : modalTextRgb
            ? `rgba(${modalTextRgb[0]}, ${modalTextRgb[1]}, ${modalTextRgb[2]}, 0.68)`
            : 'rgba(15, 23, 42, 0.65)';

    return {
        isDark,
        isDeepBlack,
        accentColor,
        headerAccent,
        modalBg,
        modalText,
        headerBg,
        closeBg,
        cardBg,
        cardText,
        subtleBg,
        selectedBg,
        selectedText,
        mutedText,
        fontFamily: "'Cairo', sans-serif",
    };
};
