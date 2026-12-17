import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { READERS, TAFSEERS, JUZ_MAP, SURAH_INFO, THEMES, getTafseerDisplayName } from './constants';
import { resolveQuranModalPalette } from './modalThemeUtils';
import { SURAH_LIST } from '../../data/listenQuran/listenQuranData';
import { normalizeArabic } from '../../utils/audio/voiceParser';
import { getAvailableSurahsForReader, getSurahsForJuz } from '../../utils/quran/listenQuranUtils';
import { getReciterDisplayName, getSurahDisplayName, formatListenNumber } from '../../utils/quran/listenQuranTranslations';
import { registerBackInterceptor } from '../../hooks/useBackButton';

interface DownloadModalProps {
    onClose: () => void;
    quranData: any;
    showToast: (msg: string) => void;
    isLandscape?: boolean;
    mode?: 'ayah' | 'surah';
    readersList?: { id: string, name: string }[];
    initialReaderId?: string;
    getAvailableSurahs?: (readerId: string) => number[];
    zIndexClass?: string;
    title?: string;
    isFromHomeScreenSettings?: boolean;
    isFromQuranReader?: boolean;
    currentTheme?: any;
    readingMode?: string;
    readerBgColor?: string;
}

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

const resolveDownloadModalTheme = ({
    theme,
    themeKey,
    isNightMode,
    homeThemeVariant,
    isFromHomeScreenSettings,
    isFromQuranReader,
    propCurrentTheme,
    readerBgColor,
}: {
    theme: any;
    themeKey: string;
    isNightMode: boolean;
    homeThemeVariant: string;
    isFromHomeScreenSettings?: boolean;
    isFromQuranReader?: boolean;
    propCurrentTheme?: any;
    readerBgColor?: string;
}) => {
    if (isFromQuranReader && !isFromHomeScreenSettings) {
        const activeTheme = propCurrentTheme || THEMES.black;
        const p = resolveQuranModalPalette(activeTheme, { bgColor: readerBgColor });
        const isDark = p.isDark;
        const isDeepBlack = p.isDeepBlack;

        const resolvedBg = p.modalBg;
        const topBarBg = p.modalBg;
        const topBarText = p.headerAccent;
        const headerPillBg = p.headerBg;
        const closeBtnBg = p.closeBg;
        const bodyText = p.modalText;
        const accentColor = p.headerAccent;
        const resolvedAccent = p.selectedBg;
        const resolvedAccentText = p.selectedText;
        const fgAccent = p.headerAccent;
        const borderSubtle = isDark ? 'rgba(255, 255, 255, 0.16)' : `${accentColor}44`;
        const borderStrong = isDark ? 'rgba(255, 255, 255, 0.28)' : `${accentColor}99`;

        const cardSurfaceBg = p.cardBg;
        const cardTextColor = p.cardText;
        const containerSurfaceBg = p.subtleBg;

        const modalStyle = {
            '--qr-bg': resolvedBg,
            '--qr-text': bodyText,
            '--qr-card-bg': cardSurfaceBg,
            '--qr-card-text': cardTextColor,
            '--qr-card-border': borderSubtle,
            '--qr-modal-bg': resolvedBg,
            '--qr-modal-text': bodyText,
            '--qr-header-bg': headerPillBg,
            '--qr-header-text': topBarText,
            '--qr-accent': resolvedAccent,
            '--qr-accent-text': resolvedAccentText,
            '--qr-flat-accent': resolvedAccent,
            '--qr-flat-surface': cardSurfaceBg,
            '--qr-flat-border-strong': borderStrong,
            '--qr-flat-border-subtle': borderSubtle,
            '--madinah-menu-bg': resolvedBg,
            '--madinah-topbar-bg': topBarBg,
            '--madinah-menu-surface': cardSurfaceBg,
            '--madinah-menu-header-bg': headerPillBg,
            '--madinah-menu-text': cardTextColor,
            '--madinah-menu-icon-text': topBarText,
            '--madinah-menu-border': accentColor,
            '--madinah-menu-border-strong': borderStrong,
            '--madinah-menu-border-subtle': borderSubtle,
            '--madinah-menu-accent': resolvedAccent,
        } as React.CSSProperties;

        return {
            isDark,
            isDeepBlack,
            fgAccent,
            resolvedBg,
            topBarBg,
            topBarText,
            headerPillBg,
            closeBtnBg,
            cardSurfaceBg,
            cardTextColor,
            containerSurfaceBg,
            modalStyle,
        };
    }

    const isDark = isNightMode || Boolean(theme.isDark) || themeKey === 'deep_black' || !theme.bgColor ||
        ['#191D3A', '#0C0A09', '#000000', '#4C1D95', '#7C2D12', '#1E40AF', '#1E1B4B', '#1C1917', '#0B0F19', '#3E2723', '#450A0A', '#064E3B', '#0F766E', '#155E75', '#581C87', '#0F172A', '#2E1065', '#022C22'].includes(theme.bgColor.toUpperCase());

    const isDeepBlack = isNightMode || themeKey === 'deep_black' || (theme.bg || theme.bgColor || '').toLowerCase() === '#000000';
    const fgAccent = isDeepBlack ? '#ffffff' : 'var(--qr-accent)';

    const resolvedBg = isDeepBlack
        ? '#000000'
        : (theme.bg || (theme.bgColor && theme.bgColor.toLowerCase() !== '#ffffff'
            ? theme.bgColor
            : (homeThemeVariant === 'sky'
                ? '#F0F9FF'
                : (homeThemeVariant === 'emerald'
                    ? '#F0FDF4'
                    : (homeThemeVariant === 'burgundy'
                        ? '#FFF1F2'
                        : (isDark ? '#0f172a' : '#FEF9C3'))))));

    let resolvedAccent = isDeepBlack
        ? '#ffffff'
        : (isFromHomeScreenSettings
            ? (homeThemeVariant === 'sky'
                ? '#0284c7'
                : homeThemeVariant === 'emerald'
                    ? '#047857'
                    : homeThemeVariant === 'burgundy'
                        ? '#881337'
                        : (theme.accent || theme.palette?.[0] || '#ca8a04'))
            : (theme.accent || theme.palette?.[0] || '#ca8a04'));
    if (resolvedAccent.toLowerCase() === '#000000' && isDark) {
        resolvedAccent = '#ffffff';
    }
    const resolvedAccentText = isDeepBlack ? '#000000' : (theme.accentText === '#000000' && resolvedAccent !== '#ffffff' ? '#ffffff' : (theme.accentText || '#ffffff'));

    const cardSurfaceBg = isDark ? '#1a1a22' : '#ffffff';
    const cardTextColor = isDark ? '#ffffff' : '#0f172a';
    const containerSurfaceBg = isDark ? '#111116' : 'rgba(255, 255, 255, 0.55)';

    const modalStyle = {
        '--qr-bg': resolvedBg,
        '--qr-text': isDark ? '#ffffff' : (theme.text || theme.textColor || '#000000'),
        '--qr-card-bg': cardSurfaceBg,
        '--qr-card-text': cardTextColor,
        '--qr-card-border': isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.07)',
        '--qr-modal-bg': resolvedBg,
        '--qr-modal-text': isDark ? '#ffffff' : (theme.modalText || theme.text || theme.textColor || '#000000'),
        '--qr-header-bg': theme.headerBg || resolvedBg,
        '--qr-header-text': isDark ? '#ffffff' : (theme.headerText || theme.text || '#000000'),
        '--qr-accent': resolvedAccent,
        '--qr-accent-text': resolvedAccentText,
    } as React.CSSProperties;

    return {
        isDark,
        isDeepBlack,
        fgAccent,
        resolvedBg,
        topBarBg: cardSurfaceBg,
        topBarText: cardTextColor,
        headerPillBg: cardSurfaceBg,
        closeBtnBg: containerSurfaceBg,
        cardSurfaceBg,
        cardTextColor,
        containerSurfaceBg,
        modalStyle,
    };
};

// --- Helper Functions ---

const getAyahsForJuz = (juzNumber: number, quranData: any) => {
    const ayahsToDownload: {surah: number, ayah: number}[] = [];
    const startJuz = JUZ_MAP[juzNumber - 1];
    const endJuz = juzNumber < 30 ? JUZ_MAP[juzNumber] : null;

    let currentSurah = startJuz.s;
    let currentAyah = startJuz.a;

    while (true) {
        if (endJuz && currentSurah === endJuz.s && currentAyah === endJuz.a) {
            break;
        }
        
        ayahsToDownload.push({surah: currentSurah, ayah: currentAyah});
        
        const surahData = quranData.surahs.find((s: any) => s.number === currentSurah);
        if (!surahData) break;
        
        if (currentAyah < surahData.ayahs.length) {
            currentAyah++;
        } else {
            currentSurah++;
            currentAyah = 1;
            if (currentSurah > 114) break;
        }
    }
    return ayahsToDownload;
};

const getSanitizedReaderId = (readerId: string) => {
    if (readerId.startsWith('http')) {
        return readerId.replace(/https?:\/\//, '').replace(/\//g, '_').replace(/\./g, '_');
    }
    return readerId;
};

const checkSurahDownloaded = async (readerId: string, surahNumber: number, quranData: any, mode: 'ayah' | 'surah' = 'ayah') => {
    try {
        const downloadedFiles = JSON.parse(localStorage.getItem('downloaded_audio_files') || '[]');
        if (downloadedFiles.length === 0) return false;
        
        const sanitizedId = getSanitizedReaderId(readerId);
        const surahStr = String(surahNumber).padStart(3, '0');

        if (mode === 'surah') {
            const fileName = `${sanitizedId}_${surahStr}.mp3`;
            return downloadedFiles.some((file: any) => file.fileName === fileName);
        } else {
            const surah = quranData.surahs.find((s: any) => s.number === surahNumber);
            if (!surah) return false;
            
            for (let i = 1; i <= surah.ayahs.length; i++) {
                const fileName = `${sanitizedId}_${surahNumber}_${i}.mp3`;
                const exists = downloadedFiles.some((file: any) => file.fileName === fileName);
                if (!exists) return false;
            }
            return true;
        }
    } catch (e) {
        console.error('Error checking surah download:', e);
        return false;
    }
};

const checkAllQuranDownloaded = async (readerId: string, quranData: any) => {
    try {
        const downloadedFiles = JSON.parse(localStorage.getItem('downloaded_audio_files') || '[]');
        if (downloadedFiles.length === 0) return false;
        
        const sanitizedId = getSanitizedReaderId(readerId);
        for (const surah of quranData.surahs) {
            for (let i = 1; i <= surah.ayahs.length; i++) {
                const fileName = `${sanitizedId}_${surah.number}_${i}.mp3`;
                const exists = downloadedFiles.some((file: any) => file.fileName === fileName);
                if (!exists) return false;
            }
        }
        return true;
    } catch (e) {
        console.error('Error checking all quran download:', e);
        return false;
    }
};

const storeAudioOffline = (fileName: string, blob: Blob) => {
    try {
        const downloadedFiles = JSON.parse(localStorage.getItem('downloaded_audio_files') || '[]');
        const fileRecord = {
            fileName: fileName,
            timestamp: Date.now(),
            size: blob.size
        };
        
        const existingIndex = downloadedFiles.findIndex((file: any) => file.fileName === fileName);
        if(existingIndex !== -1) {
            downloadedFiles[existingIndex] = fileRecord;
        } else {
            downloadedFiles.push(fileRecord);
        }
        
        localStorage.setItem('downloaded_audio_files', JSON.stringify(downloadedFiles));
    } catch (e) {
        console.error('Error storing audio offline record:', e);
    }
};

const checkTafsirDownloaded = async (tafsirId: string, surahNumber: number) => {
    try {
        const downloadedTafsir = JSON.parse(localStorage.getItem('downloaded_tafsir_files') || '[]');
        if (downloadedTafsir.length === 0) return false;
        
        const fileName = `${tafsirId}_${surahNumber}_tafsir.json`;
        return downloadedTafsir.some((file: any) => file.fileName === fileName);
    } catch (e) {
        console.error('Error checking tafsir download:', e);
        return false;
    }
};

const checkAllTafsirDownloaded = async (tafsirId: string, quranData: any) => {
    try {
        const downloadedTafsir = JSON.parse(localStorage.getItem('downloaded_tafsir_files') || '[]');
        if (downloadedTafsir.length === 0) return false;
        
        for (const surah of quranData.surahs) {
            const fileName = `${tafsirId}_${surah.number}_tafsir.json`;
            const exists = downloadedTafsir.some((file: any) => file.fileName === fileName);
            if (!exists) return false;
        }
        return true;
    } catch (e) {
        console.error('Error checking all tafsir download:', e);
        return false;
    }
};

const storeTafsirOffline = (fileName: string, data: any) => {
    try {
        const downloadedTafsir = JSON.parse(localStorage.getItem('downloaded_tafsir_files') || '[]');
        const fileRecord = {
            fileName: fileName,
            data: data, // Storing full data in localStorage might hit limits, but per requirements
            timestamp: Date.now()
        };
        
        const existingIndex = downloadedTafsir.findIndex((file: any) => file.fileName === fileName);
        if(existingIndex !== -1) {
            downloadedTafsir[existingIndex] = fileRecord;
        } else {
            downloadedTafsir.push(fileRecord);
        }
        
        localStorage.setItem('downloaded_tafsir_files', JSON.stringify(downloadedTafsir));
        // Also store the actual content in a separate key to avoid massive single JSON
        localStorage.setItem(`tafsir_content_${fileName}`, JSON.stringify(data));
    } catch (e) {
        console.error('Error storing tafsir offline:', e);
    }
};

interface AccordionDropdownCardProps {
    isOpen: boolean;
    onToggle: () => void;
    title: string;
    subtitle?: string;
    iconClass: string;
    isLandscape?: boolean;
    isRTL: boolean;
    dir: 'rtl' | 'ltr';
    cardSurfaceBg: string;
    containerSurfaceBg: string;
    cardTextColor: string;
    fgAccent: string;
    isDeepBlack?: boolean;
    children: React.ReactNode;
}

const AccordionDropdownCard: React.FC<AccordionDropdownCardProps> = ({
    isOpen,
    onToggle,
    title,
    subtitle,
    iconClass,
    isLandscape,
    isRTL,
    dir,
    cardSurfaceBg,
    containerSurfaceBg,
    cardTextColor,
    fgAccent,
    isDeepBlack = false,
    children,
}) => {
    const cardRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (isOpen && cardRef.current) {
            const timer = setTimeout(() => {
                cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }, 60);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    const openBadgeBg = 'color-mix(in srgb, var(--qr-accent-text, #ffffff) 16%, transparent)';
    const closedBadgeBg = `color-mix(in srgb, var(--qr-accent) 14%, ${cardSurfaceBg})`;

    return (
        <div
            ref={cardRef}
            className="rounded-2xl sm:rounded-3xl quran-raised-card overflow-visible transition-all duration-200 border-0"
            style={{
                backgroundColor: isOpen ? containerSurfaceBg : cardSurfaceBg,
                border: 'none',
            }}
            dir={dir}
        >
            <button
                type="button"
                onClick={onToggle}
                aria-expanded={isOpen}
                className={`w-full ${isLandscape ? 'min-h-[50px] px-3 py-2.5' : 'min-h-[62px] px-3.5 py-3 sm:px-4 sm:py-3.5'} rounded-2xl sm:rounded-3xl flex items-center justify-between gap-3 cursor-pointer border-0 transition-all app-page-card ${isOpen ? 'quran-raised-btn-selected' : 'quran-raised-btn'}`}
                style={{
                    backgroundColor: isOpen ? 'var(--qr-accent)' : cardSurfaceBg,
                    color: isOpen ? 'var(--qr-accent-text, #ffffff)' : cardTextColor,
                    border: 'none',
                }}
            >
                <div className={`flex items-center gap-3 min-w-0 flex-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                    <span
                        className={`${isLandscape ? 'w-8 h-8 rounded-xl text-xs' : 'w-10 h-10 rounded-2xl text-sm'} quran-3d-badge flex items-center justify-center shrink-0 transition-colors`}
                        style={{
                            backgroundColor: isOpen ? openBadgeBg : closedBadgeBg,
                            color: isOpen ? 'var(--qr-accent-text, #ffffff)' : fgAccent,
                        }}
                    >
                        <i className={`${iconClass} quran-3d-icon`}></i>
                    </span>
                    <div className="min-w-0 flex-1">
                        <div className={`${isLandscape ? 'text-xs' : 'text-sm sm:text-base'} font-extrabold truncate leading-tight`}>
                            {title}
                        </div>
                        {subtitle && (
                            <div
                                className={`${isLandscape ? 'text-[10px]' : 'text-[11px] sm:text-xs'} font-bold truncate mt-0.5`}
                                style={{
                                    opacity: isOpen ? 0.9 : 0.72,
                                    color: isOpen ? 'var(--qr-accent-text, #ffffff)' : fgAccent,
                                }}
                            >
                                {subtitle}
                            </div>
                        )}
                    </div>
                </div>

                <span
                    className={`${isLandscape ? 'w-7 h-7 text-[10px]' : 'w-8 h-8 text-xs'} rounded-full quran-3d-badge flex items-center justify-center shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                    style={{
                        backgroundColor: isOpen ? openBadgeBg : containerSurfaceBg,
                        color: isOpen ? 'var(--qr-accent-text, #ffffff)' : cardTextColor,
                    }}
                >
                    <i className="fa-solid fa-chevron-down"></i>
                </span>
            </button>

            {isOpen && (
                <div className={`${isLandscape ? 'p-2.5 pt-3' : 'p-3 sm:p-3.5 pt-3.5'} overflow-visible animate-fadeIn`}>
                    {children}
                </div>
            )}
        </div>
    );
};


export const QuranDownloadModal: React.FC<DownloadModalProps> = ({ 
    onClose, 
    quranData, 
    showToast, 
    isLandscape, 
    mode = 'ayah', 
    readersList = READERS,
    initialReaderId,
    getAvailableSurahs,
    zIndexClass = 'z-[1200]',
    title,
    isFromHomeScreenSettings = false,
    isFromQuranReader = false,
    currentTheme: propCurrentTheme,
    readerBgColor,
}) => {
    const { theme, themeKey, isNightMode, homeThemeVariant } = useTheme();
    const { language, isRTL, dir } = useLanguage();
    const [selectedReader, setSelectedReader] = useState(initialReaderId || readersList[0]?.id || '');
    const [readerSearch, setReaderSearch] = useState('');
    const [openSection, setOpenSection] = useState<'reciter' | 'surah' | 'juz' | null>(null);
    const [selectedSurahs, setSelectedSurahs] = useState<string[]>([]);
    const [selectedJuzs, setSelectedJuzs] = useState<string[]>([]);
    const [downloadedSurahs, setDownloadedSurahs] = useState<string[]>([]);
    const [downloadedJuzs, setDownloadedJuzs] = useState<string[]>([]);
    const [isDownloading, setIsDownloading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [status, setStatus] = useState('');
    const abortControllerRef = useRef<AbortController | null>(null);

    const toggleSection = useCallback((section: 'reciter' | 'surah' | 'juz') => {
        setOpenSection(prev => (prev === section ? null : section));
    }, []);

    useEffect(() => {
        if (initialReaderId && (!selectedReader || selectedReader !== initialReaderId)) {
            setSelectedReader(initialReaderId);
        }
    }, [initialReaderId]);

    useEffect(() => {
        const interceptor = () => {
            onClose();
            return true;
        };
        const unregister = registerBackInterceptor(interceptor);
        return unregister;
    }, [onClose]);

    const selectedReaderObj = useMemo(() => {
        return readersList.find(r => r.id === selectedReader);
    }, [readersList, selectedReader]);

    const filteredReaders = useMemo(() => {
        if (!readerSearch.trim()) return readersList;
        const query = readerSearch.trim().toLowerCase();
        const normQuery = normalizeArabic(query);
        return readersList.filter(r => {
            const ar = normalizeArabic(r.name.toLowerCase());
            const en = getReciterDisplayName(r.name, 'en').toLowerCase();
            return ar.includes(normQuery) || en.includes(query);
        });
    }, [readersList, readerSearch]);

    // Available surahs for the currently selected reader
    const availableSurahNumbers = useMemo(() => {
        if (!selectedReader) return Array.from({ length: 114 }, (_, i) => i + 1);
        if (mode === 'surah') {
            if (getAvailableSurahs) {
                const res = getAvailableSurahs(selectedReader);
                if (res && res.length > 0) return res;
            }
            const readerObj = readersList.find(r => r.id === selectedReader);
            return getAvailableSurahsForReader(selectedReader, readerObj?.name);
        }
        return Array.from({ length: 114 }, (_, i) => i + 1);
    }, [selectedReader, mode, getAvailableSurahs, readersList]);

    // Base 114 surahs to ensure we can always filter from all surahs regardless of parent quranData
    const baseSurahsList = useMemo(() => {
        if (quranData?.surahs && quranData.surahs.length >= 114) {
            return quranData.surahs;
        }
        return SURAH_LIST.map(s => ({
            number: s.number,
            name: s.name,
            revelationType: SURAH_INFO[s.number]?.type === 'مكية' ? 'Meccan' : 'Medinan',
            ayahs: new Array(SURAH_INFO[s.number]?.ayahs || 0)
        }));
    }, [quranData]);

    // Surahs filtered to only those available for the selected reader
    const availableSurahsList = useMemo(() => {
        return baseSurahsList.filter((s: any) => availableSurahNumbers.includes(s.number));
    }, [baseSurahsList, availableSurahNumbers]);

    const handleSelectReader = (rId: string) => {
        if (rId !== selectedReader) {
            setSelectedReader(rId);
            setSelectedSurahs([]);
            setSelectedJuzs([]);
        }
        setOpenSection('surah');
    };

    const isAllSurahsDownloaded = useMemo(() => {
        return availableSurahsList.length > 0 && availableSurahsList.every((s: any) => downloadedSurahs.includes(s.number.toString()));
    }, [availableSurahsList, downloadedSurahs]);

    const checkDownloads = useCallback(async () => {
        if (!selectedReader || !quranData) {
            setDownloadedSurahs([]);
            setDownloadedJuzs([]);
            return;
        }
        try {
            const downloadedFiles = JSON.parse(localStorage.getItem('downloaded_audio_files') || '[]');
            const downloadedSet = new Set(downloadedFiles.filter((f: any) => (f.size || 0) > 1000).map((f: any) => f.fileName));
            const sanitizedId = getSanitizedReaderId(selectedReader);

            const dSurahs: string[] = [];
            for (const surah of availableSurahsList) {
                let allItemsDownloaded = true;
                const surahStr = String(surah.number).padStart(3, '0');
                if (mode === 'surah') {
                    const fileName = `${sanitizedId}_${surahStr}.mp3`;
                    if (!downloadedSet.has(fileName)) {
                        allItemsDownloaded = false;
                    }
                } else {
                    for (let i = 1; i <= surah.ayahs.length; i++) {
                        if (!downloadedSet.has(`${sanitizedId}_${surah.number}_${i}.mp3`)) {
                            allItemsDownloaded = false;
                            break;
                        }
                    }
                }
                if (allItemsDownloaded) dSurahs.push(surah.number.toString());
            }

            const dJuzs: string[] = [];
            for (let j = 1; j <= 30; j++) {
                if (mode === 'surah') {
                    const surahsInJuz = getSurahsForJuz(j).filter(sNum => availableSurahNumbers.includes(sNum));
                    if (surahsInJuz.length > 0) {
                        let allItemsDownloaded = true;
                        for (const sNum of surahsInJuz) {
                            const surahStr = String(sNum).padStart(3, '0');
                            const fileName = `${sanitizedId}_${surahStr}.mp3`;
                            if (!downloadedSet.has(fileName)) {
                                allItemsDownloaded = false;
                                break;
                            }
                        }
                        if (allItemsDownloaded) dJuzs.push(j.toString());
                    }
                } else {
                    const ayahs = getAyahsForJuz(j, quranData);
                    let allItemsDownloaded = true;
                    for (const a of ayahs) {
                        if (!downloadedSet.has(`${sanitizedId}_${a.surah}_${a.ayah}.mp3`)) {
                            allItemsDownloaded = false;
                            break;
                        }
                    }
                    if (allItemsDownloaded) dJuzs.push(j.toString());
                }
            }

            setDownloadedSurahs(dSurahs);
            setDownloadedJuzs(dJuzs);
        } catch (e) {
            console.error('Error checking downloads:', e);
        }
    }, [selectedReader, quranData, mode, availableSurahsList, availableSurahNumbers]);

    useEffect(() => {
        checkDownloads();
    }, [checkDownloads]);

    const toggleSurah = (surahNum: string) => {
        if (surahNum === 'all') {
            if (selectedSurahs.includes('all')) {
                setSelectedSurahs([]);
            } else {
                setSelectedSurahs(['all']);
                setSelectedJuzs([]);
            }
            return;
        }
        
        let newSelection = [...selectedSurahs];
        if (newSelection.includes('all')) newSelection = newSelection.filter(s => s !== 'all');
        
        if (newSelection.includes(surahNum)) {
            newSelection = newSelection.filter(s => s !== surahNum);
        } else {
            newSelection.push(surahNum);
        }
        setSelectedSurahs(newSelection);
    };

    const toggleJuz = (juzNum: string) => {
        const jNum = parseInt(juzNum);
        if (mode === 'surah') {
            const surahsInJuz = getSurahsForJuz(jNum).filter(s => availableSurahNumbers.includes(s));
            if (surahsInJuz.length === 0) {
                showToast(language === 'en' ? 'No Surahs available for this reciter in this Juz' : 'لا توجد سور مسجلة لهذا القارئ في هذا الجزء');
                return;
            }
        }

        let newSelection = [...selectedJuzs];
        if (selectedSurahs.includes('all')) setSelectedSurahs(selectedSurahs.filter(s => s !== 'all'));
        
        if (newSelection.includes(juzNum)) {
            newSelection = newSelection.filter(j => j !== juzNum);
        } else {
            newSelection.push(juzNum);
        }
        setSelectedJuzs(newSelection);
    };

    const downloadSelected = async () => {
        if (!selectedReader || (selectedSurahs.length === 0 && selectedJuzs.length === 0)) return;
        
        setIsDownloading(true);
        setStatus(language === 'en' ? 'Preparing download...' : 'جاري التحضير للتحميل...');
        setProgress(0);
        abortControllerRef.current = new AbortController();

        try {
            const itemsToDownload = new Set<string>();
            
            if (selectedSurahs.includes('all')) {
                for (const surah of availableSurahsList) {
                    if (mode === 'surah') {
                        itemsToDownload.add(`${surah.number}`);
                    } else {
                        for (let i = 1; i <= surah.ayahs.length; i++) {
                            itemsToDownload.add(`${surah.number}_${i}`);
                        }
                    }
                }
            } else {
                for (const surahNumStr of selectedSurahs) {
                    const surahNum = parseInt(surahNumStr);
                    if (mode === 'surah') {
                        if (availableSurahNumbers.includes(surahNum)) {
                            itemsToDownload.add(`${surahNum}`);
                        }
                    } else {
                        const surah = quranData.surahs.find((s: any) => s.number === surahNum);
                        if (surah) {
                            for (let i = 1; i <= surah.ayahs.length; i++) {
                                itemsToDownload.add(`${surahNum}_${i}`);
                            }
                        }
                    }
                }
                
                for (const juzNumStr of selectedJuzs) {
                    const juzNum = parseInt(juzNumStr);
                    if (mode === 'surah') {
                        const surahsInJuz = getSurahsForJuz(juzNum).filter(sNum => availableSurahNumbers.includes(sNum));
                        for (const sNum of surahsInJuz) {
                            itemsToDownload.add(`${sNum}`);
                        }
                    } else {
                        const ayahs = getAyahsForJuz(juzNum, quranData);
                        for (const a of ayahs) {
                            itemsToDownload.add(`${a.surah}_${a.ayah}`);
                        }
                    }
                }
            }
            
            const downloadedFiles = JSON.parse(localStorage.getItem('downloaded_audio_files') || '[]');
            const downloadedSet = new Set(downloadedFiles.map((f: any) => f.fileName));
            const sanitizedId = getSanitizedReaderId(selectedReader);
            
            const finalItemsList: { surah: number; ayah?: number }[] = [];
            let alreadyDownloadedCount = 0;
            
            for (const itemKey of itemsToDownload) {
                let fileName = '';
                if (mode === 'surah') {
                    const surahNum = parseInt(itemKey);
                    const surahStr = String(surahNum).padStart(3, '0');
                    fileName = `${sanitizedId}_${surahStr}.mp3`;
                    if (downloadedSet.has(fileName)) {
                        alreadyDownloadedCount++;
                    } else {
                        finalItemsList.push({ surah: surahNum });
                    }
                } else {
                    const [surah, ayah] = itemKey.split('_').map(Number);
                    fileName = `${sanitizedId}_${surah}_${ayah}.mp3`;
                    if (downloadedSet.has(fileName)) {
                        alreadyDownloadedCount++;
                    } else {
                        finalItemsList.push({ surah, ayah });
                    }
                }
            }
            
            if (finalItemsList.length === 0 && itemsToDownload.size > 0) {
                showToast(language === 'en' ? 'All selected items are already downloaded' : 'جميع العناصر المحددة محملة مسبقاً');
                setIsDownloading(false);
                return;
            }
            
            if (alreadyDownloadedCount > 0) {
                showToast(language === 'en'
                    ? `Skipped ${alreadyDownloadedCount} already downloaded ${mode === 'surah' ? 'Surah(s)' : 'Ayah(s)'}`
                    : `تم تخطي ${alreadyDownloadedCount} ${mode === 'surah' ? 'سورة' : 'آية'} محملة مسبقاً`);
            }
            
            finalItemsList.sort((a, b) => {
                if (a.surah !== b.surah) return a.surah - b.surah;
                return (a.ayah || 0) - (b.ayah || 0);
            });
            
            let downloaded = 0;
            let failedCount = 0;
            const totalItems = finalItemsList.length;
            
            for (const item of finalItemsList) {
                if (abortControllerRef.current?.signal.aborted) throw new Error('Aborted');
                const surahName = language === 'en'
                    ? getSurahDisplayName(item.surah, 'en')
                    : (SURAH_LIST.find(s => s.number === item.surah)?.name || `سورة ${item.surah}`);
                const pct = Math.round(((downloaded + failedCount) / totalItems) * 100);
                if (mode === 'surah') {
                    setStatus(language === 'en'
                        ? `Downloading ${surahName} (${downloaded + 1}/${totalItems}) - ${pct}%`
                        : `جاري تحميل ${surahName} (${downloaded + 1}/${totalItems}) - ${pct}%`);
                } else {
                    setStatus(language === 'en'
                        ? `Downloading ${surahName} Ayah ${item.ayah} (${downloaded + 1}/${totalItems}) - ${pct}%`
                        : `جاري تحميل آية ${item.ayah} من ${surahName} (${downloaded + 1}/${totalItems}) - ${pct}%`);
                }

                try {
                    if (mode === 'surah') {
                        await downloadSurahFile(selectedReader, item.surah);
                    } else {
                        await downloadAyah(selectedReader, item.surah, item.ayah!);
                    }
                    downloaded++;
                } catch (err: any) {
                    if (err.name === 'AbortError' || err.message === 'Aborted') {
                        throw err;
                    }
                    console.warn(`Surah download error ${item.surah}:`, err);
                    failedCount++;
                }
                setProgress(((downloaded + failedCount) / totalItems) * 100);
            }
            
            setProgress(100);
            if (failedCount === 0) {
                const msg = language === 'en' ? 'Downloaded successfully!' : 'تم التحميل بنجاح!';
                setStatus(msg);
                showToast(msg);
            } else if (downloaded > 0) {
                const msg = language === 'en'
                    ? `Downloaded ${downloaded} items (${failedCount} failed)`
                    : `تم تحميل ${downloaded} عنصر (تعذر ${failedCount})`;
                setStatus(msg);
                showToast(msg);
            } else {
                const msg = language === 'en' ? 'Failed to download items' : 'تعذر تحميل العناصر';
                setStatus(msg);
                showToast(msg);
            }
            
            checkDownloads();
            
        } catch (error: any) {
            if (error.name === 'AbortError' || error.message === 'Aborted') {
                const msg = language === 'en' ? 'Download stopped' : 'تم إيقاف التحميل';
                setStatus(msg);
                showToast(msg);
            } else {
                const msg = `${language === 'en' ? 'Error:' : 'خطأ:'} ${error.message}`;
                setStatus(msg);
                showToast(msg);
            }
        } finally {
            setIsDownloading(false);
            abortControllerRef.current = null;
        }
    };

    const stopDownload = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
    };

    const downloadSpecificSurah = async (readerId: string, surahNumber: number) => {
        const surah = quranData.surahs.find((s: any) => s.number === surahNumber);
        if (!surah) throw new Error('Surah not found');

        const totalAyahs = surah.ayahs.length;
        for (let i = 1; i <= totalAyahs; i++) {
            if (abortControllerRef.current?.signal.aborted) throw new Error('Aborted');
            
            await downloadAyah(readerId, surahNumber, i);
            setProgress((i / totalAyahs) * 100);
            setStatus(`جاري تحميل سورة ${surah.name} - آية ${i}/${totalAyahs}`);
        }
    };

    const downloadEntireQuran = async (readerId: string) => {
        let totalAyahs = 6236; // Approx
        let downloaded = 0;
        
        for (const surah of availableSurahsList) {
            for (let i = 1; i <= surah.ayahs.length; i++) {
                if (abortControllerRef.current?.signal.aborted) throw new Error('Aborted');
                await downloadAyah(readerId, surah.number, i);
                downloaded++;
                setProgress((downloaded / totalAyahs) * 100);
                setStatus(`جاري تحميل المصحف - ${Math.round((downloaded / totalAyahs) * 100)}%`);
            }
        }
    };

    const downloadAyah = async (readerId: string, surah: number, ayah: number) => {
        if (!readerId) return;
        const surahStr = String(surah).padStart(3, '0');
        const ayahStr = String(ayah).padStart(3, '0');
        const url = `https://everyayah.com/data/${readerId}/${surahStr}${ayahStr}.mp3`;
        const sanitizedId = getSanitizedReaderId(readerId);
        const fileName = `${sanitizedId}_${surah}_${ayah}.mp3`;
        
        try {
            if ('caches' in window) {
                const cache = await caches.open('quran-audio-cache');
                const match = await cache.match(url);
                if (match) {
                    const blob = await match.blob();
                    storeAudioOffline(fileName, blob);
                    return;
                }

                const response = await fetch(url, { signal: abortControllerRef.current?.signal });
                if (!response.ok) throw new Error(`فشل التحميل: ${response.status} ${response.statusText}`);
                
                const blob = await response.blob();
                if (blob.size < 1000) return;
                
                await cache.put(url, new Response(blob, {
                    headers: { 'Content-Type': 'audio/mpeg' }
                }));
                storeAudioOffline(fileName, blob);
            }
        } catch (e) {
            if ((e as Error).name !== 'AbortError') {
                console.error('Download Ayah Error:', e);
                throw e;
            }
        }
    };

    const downloadSurahFile = async (readerId: string, surah: number) => {
        if (!readerId) return;
        const surahStr = String(surah).padStart(3, '0');
        let url = '';
        if (readerId.startsWith('http')) {
            const baseUrl = readerId.endsWith('/') ? readerId.slice(0, -1) : readerId;
            url = `${baseUrl}/${surahStr}.mp3`;
        } else {
            url = `https://everyayah.com/data/${readerId}/${surahStr}.mp3`;
        }
        const sanitizedId = getSanitizedReaderId(readerId);
        const fileName = `${sanitizedId}_${surahStr}.mp3`;
        
        try {
            if ('caches' in window) {
                const cache = await caches.open('quran-audio-cache');
                const match = await cache.match(url);
                if (match) {
                    const blob = await match.blob();
                    storeAudioOffline(fileName, blob);
                    return;
                }

                const response = await fetch(url, { signal: abortControllerRef.current?.signal });
                if (!response.ok) throw new Error(`فشل التحميل: ${response.status} ${response.statusText}`);
                
                const blob = await response.blob();
                if (blob.size < 1000) return;

                await cache.put(url, new Response(blob, {
                    headers: { 'Content-Type': 'audio/mpeg' }
                }));
                storeAudioOffline(fileName, blob);
            }
        } catch (e) {
            if ((e as Error).name !== 'AbortError') {
                console.error('Download Surah Error:', e);
                throw e;
            }
        }
    };

    useEffect(() => {
        const handleVoiceCommand = (e: Event) => {
            const customEvent = e as CustomEvent;
            const { action, params, text } = customEvent.detail;
            
            if (action === 'go_to_surah' && params?.surah) {
                toggleSurah(params.surah.toString());
            } else if (action === 'go_to_juz' && params?.juz) {
                toggleJuz(params.juz.toString());
            } else if (action === 'download') {
                if (selectedReader && (selectedSurahs.length > 0 || selectedJuzs.length > 0)) {
                    downloadSelected();
                } else {
                    showToast(language === 'en' ? 'Please select a reciter and Surah/Juz first' : 'الرجاء اختيار القارئ والسورة/الجزء أولاً');
                }
            } else if (action === 'cancel') {
                if (isDownloading) {
                    stopDownload();
                } else {
                    onClose();
                }
            } else if (action === 'ui_discovery' && text) {
                const normalizedText = normalizeArabic(text);
                const reader = readersList.find(r => normalizeArabic(r.name).includes(normalizedText) || normalizedText.includes(normalizeArabic(r.name)));
                if (reader) {
                    handleSelectReader(reader.id);
                }
            }
        };

        window.addEventListener('voice-command', handleVoiceCommand);
        return () => window.removeEventListener('voice-command', handleVoiceCommand);
    }, [selectedReader, selectedSurahs, selectedJuzs, isDownloading, toggleSurah, toggleJuz, downloadSelected, stopDownload, onClose]);

    const {
        isDark,
        isDeepBlack,
        fgAccent,
        topBarBg,
        topBarText,
        headerPillBg,
        closeBtnBg,
        cardSurfaceBg,
        cardTextColor,
        containerSurfaceBg,
        modalStyle,
    } = resolveDownloadModalTheme({
        theme,
        themeKey,
        isNightMode,
        homeThemeVariant,
        isFromHomeScreenSettings,
        isFromQuranReader,
        propCurrentTheme,
        readerBgColor,
    });

    const isEn = language === 'en';

    return (
        <div
            style={isLandscape ? modalStyle : { ...modalStyle, backgroundColor: 'var(--qr-bg)', color: 'var(--qr-text)' }}
            dir={dir}
            className={isLandscape
                ? `fixed inset-0 ${zIndexClass} bg-black/55 flex items-center justify-center p-2.5 font-cairo select-none overflow-hidden animate-fadeIn settings-3d-adia-scope ${isDark ? 'settings-3d-dark' : ''}`
                : `quran-fullscreen-modal-backdrop fixed inset-0 ${zIndexClass} flex flex-col font-cairo select-none overflow-hidden animate-fadeIn settings-3d-adia-scope ${isDark ? 'settings-3d-dark' : ''}`
            }
            onClick={isLandscape ? onClose : undefined}
        >
            <div
                className={isLandscape
                    ? `modal-skinned compact-landscape-modal madinah-download-modal-panel ${isDark ? 'quran-3d-dark' : ''} w-[64%] max-w-[450px] h-[86%] max-h-[86%] rounded-3xl shadow-2xl flex flex-col overflow-hidden border-0`
                    : "quran-fullscreen-modal-panel madinah-download-modal-panel flex-1 min-h-0 w-full flex flex-col overflow-hidden"
                }
                style={{ backgroundColor: 'var(--qr-bg)', color: 'var(--qr-text)', border: 'none', outline: 'none' }}
                onClick={isLandscape ? e => e.stopPropagation() : undefined}
            >
            {isLandscape ? (
                <div className="pt-2.5 px-3 pb-1.5 shrink-0">
                    <div
                        className="py-1.5 px-3 rounded-xl flex items-center justify-between gap-2 quran-raised-card border-0"
                        style={{ backgroundColor: isFromQuranReader && !isFromHomeScreenSettings ? (headerPillBg || topBarBg) : cardSurfaceBg, color: isFromQuranReader && !isFromHomeScreenSettings ? topBarText : cardTextColor }}
                    >
                        <h1 className="quran-modal-header-title text-xs font-extrabold truncate font-cairo" style={{ fontFamily: "'Cairo', sans-serif", color: isFromQuranReader && !isFromHomeScreenSettings ? topBarText : cardTextColor }}>
                            {title || (isEn ? 'Downloads' : 'التحميلات')}
                        </h1>
                        <button
                            type="button"
                            onClick={onClose}
                            className="w-7 h-7 rounded-full quran-raised-btn flex items-center justify-center border-0 shrink-0 cursor-pointer"
                            style={{ backgroundColor: isFromQuranReader && !isFromHomeScreenSettings ? (closeBtnBg || cardSurfaceBg) : containerSurfaceBg, color: isFromQuranReader && !isFromHomeScreenSettings ? topBarText : cardTextColor }}
                            title={isEn ? 'Close' : 'إغلاق'}
                            aria-label={isEn ? 'Close' : 'إغلاق'}
                        >
                            <i className="fa-solid fa-xmark text-xs"></i>
                        </button>
                    </div>
                </div>
            ) : (
            /* Standard Page Header */
            <header className={`app-top-bar settings-top-bar shrink-0 w-full ${isFromQuranReader && !isFromHomeScreenSettings ? 'quran-context' : ''}`} dir={dir} style={isFromQuranReader && !isFromHomeScreenSettings ? { backgroundColor: topBarBg, color: topBarText } : undefined}>
                <div className="app-top-bar__inner">
                    <div className="relative flex items-center justify-center w-full min-h-[44px]">
                        <div className={`absolute ${isEn ? 'left-0' : 'right-0'} flex items-center`}>
                            <button
                                type="button"
                                onClick={onClose}
                                className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:bg-black/10 dark:hover:bg-white/10 active:scale-90 cursor-pointer"
                                style={isFromQuranReader && !isFromHomeScreenSettings ? { color: topBarText } : undefined}
                                title={isEn ? 'Go Back' : 'رجوع للخلف'}
                                aria-label={isEn ? 'Go Back' : 'رجوع للخلف'}
                            >
                                <i className={`fa-solid ${isEn ? 'fa-arrow-left' : 'fa-arrow-right'} text-xl`}></i>
                            </button>
                        </div>

                        <div className="text-center px-12 min-w-0">
                            <h1 className="app-top-bar__title quran-modal-header-title text-lg sm:text-xl font-cairo truncate" style={isFromQuranReader && !isFromHomeScreenSettings ? { color: topBarText, fontFamily: "'Cairo', sans-serif" } : { fontFamily: "'Cairo', sans-serif" }}>
                                {title || (isEn ? 'Downloads' : 'التحميلات')}
                            </h1>
                        </div>
                    </div>
                </div>
            </header>
            )}

            <div className={`flex-1 min-h-0 w-full overflow-y-auto ${isLandscape ? 'custom-scrollbar' : 'app-scroll-safe'}`}>
                <div className={`${isLandscape ? 'p-3 space-y-3' : 'p-4 space-y-4 max-w-2xl mx-auto'} text-center w-full`}>
                    <div className={isLandscape ? 'space-y-3' : 'space-y-3.5'}>
                        {/* 1. Select Reciter Card */}
                        <AccordionDropdownCard
                            isOpen={openSection === 'reciter'}
                            onToggle={() => toggleSection('reciter')}
                            title={isEn ? 'Select Reciter' : 'اختر القارئ'}
                            subtitle={selectedReaderObj
                                ? `${getReciterDisplayName(selectedReaderObj.name, language)} • ${availableSurahsList.length < 114
                                    ? (isEn ? `${formatListenNumber(availableSurahsList.length, language)} Surahs available` : `متوفر: ${formatListenNumber(availableSurahsList.length, language)} سورة`)
                                    : (isEn ? 'Complete Qur\'an' : 'المصحف كامل')}`
                                : (isEn ? 'Tap to choose a reciter' : 'اضغط لاختيار القارئ')}
                            iconClass="fa-solid fa-microphone-lines"
                            isLandscape={isLandscape}
                            isRTL={isRTL}
                            dir={dir}
                            cardSurfaceBg={cardSurfaceBg}
                            containerSurfaceBg={containerSurfaceBg}
                            cardTextColor={cardTextColor}
                            fgAccent={fgAccent}
                            isDeepBlack={isDeepBlack}
                        >
                            {/* Reader search input */}
                            <div className="relative mb-3">
                                <input
                                    type="text"
                                    value={readerSearch}
                                    onChange={(e) => setReaderSearch(e.target.value)}
                                    placeholder={isEn ? 'Search reciters...' : 'ابحث عن قارئ...'}
                                    className={`w-full py-2.5 ${isRTL ? 'pr-9 pl-9 text-right' : 'pl-9 pr-9 text-left'} text-xs font-bold rounded-2xl app-page-card quran-raised-card outline-none border-0`}
                                    style={{ backgroundColor: cardSurfaceBg, color: cardTextColor, border: 'none', outline: 'none' }}
                                    dir={dir}
                                />
                                <i className={`fa-solid fa-magnifying-glass absolute ${isRTL ? 'right-3' : 'left-3'} top-3.5 text-xs opacity-55`} style={{ color: cardTextColor }}></i>
                                {readerSearch && (
                                    <button
                                        type="button"
                                        onClick={() => setReaderSearch('')}
                                        className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-3 text-xs opacity-60 hover:opacity-100 cursor-pointer`}
                                        style={{ color: cardTextColor }}
                                        aria-label={isEn ? 'Clear search' : 'مسح البحث'}
                                    >
                                        <i className="fa-solid fa-xmark"></i>
                                    </button>
                                )}
                            </div>

                            {selectedReaderObj && availableSurahsList.length < 114 && (
                                <div className={`flex items-start gap-2 p-3 rounded-2xl app-page-card quran-raised-card text-amber-700 dark:text-amber-300 text-[11px] ${isRTL ? 'text-right' : 'text-left'} mb-3 animate-fadeIn border-0`} style={{ backgroundColor: cardSurfaceBg, border: 'none' }} dir={dir}>
                                    <i className={`fa-solid fa-triangle-exclamation shrink-0 ${isDeepBlack ? 'text-white' : 'text-amber-500'} text-xs mt-0.5 quran-3d-icon`}></i>
                                    <div>
                                        <span className="font-bold">
                                            {isEn
                                                ? `Notice for (${getReciterDisplayName(selectedReaderObj.name, language)}): `
                                                : `تنبيه للقارئ (${selectedReaderObj.name}): `}
                                        </span>
                                        <span>
                                            {isEn
                                                ? `Only ${formatListenNumber(availableSurahsList.length, language)} of 114 Surahs are available for this reciter. Surah and Juz selections have been adjusted to available files only.`
                                                : `مسجل له ${formatListenNumber(availableSurahsList.length, language)} سورة فقط من أصل 114 سورة. تم ضبط قائمة السور والأجزاء لتشمل فقط ما هو متوفر له تفادياً لتوقف التحميل.`}
                                        </span>
                                    </div>
                                </div>
                            )}

                            <div className={`grid ${isLandscape ? 'grid-cols-3 gap-2 max-h-[54dvh] p-2 pb-3' : 'grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[64dvh] sm:max-h-[70dvh] p-2 pb-3.5'} overflow-y-auto custom-scrollbar`} dir={dir}>
                                {filteredReaders.length === 0 ? (
                                    <div className="col-span-full py-6 text-xs font-bold opacity-65 text-center">
                                        {isEn ? 'No search results found' : 'لا يوجد نتائج للبحث'}
                                    </div>
                                ) : (
                                    filteredReaders.map(r => {
                                        const isSelected = selectedReader === r.id;
                                        return (
                                            <button
                                                type="button"
                                                key={r.id}
                                                onClick={() => handleSelectReader(r.id)}
                                                className={`min-h-[46px] text-[11px] sm:text-xs px-2.5 py-2.5 rounded-2xl transition-all font-bold cursor-pointer truncate app-page-card ${isSelected ? 'quran-raised-btn quran-raised-btn-selected' : 'quran-raised-btn'}`}
                                                style={{
                                                    backgroundColor: isSelected ? 'var(--qr-accent)' : cardSurfaceBg,
                                                    color: isSelected ? 'var(--qr-accent-text, #fff)' : cardTextColor,
                                                    border: 'none'
                                                }}
                                                title={getReciterDisplayName(r.name, language)}
                                            >
                                                {getReciterDisplayName(r.name, language)}
                                            </button>
                                        );
                                    })
                                )}
                            </div>
                        </AccordionDropdownCard>

                        {/* 2. Select Surah Card */}
                        <AccordionDropdownCard
                            isOpen={openSection === 'surah'}
                            onToggle={() => toggleSection('surah')}
                            title={isEn ? 'Select Surah' : 'اختر السورة'}
                            subtitle={selectedSurahs.includes('all')
                                ? (isEn
                                    ? (availableSurahsList.length < 114 ? `All Available (${formatListenNumber(availableSurahsList.length, language)})` : 'Complete Qur\'an selected')
                                    : (availableSurahsList.length < 114 ? `السور المتاحة كاملة (${formatListenNumber(availableSurahsList.length, language)})` : 'تم تحديد المصحف كاملًا'))
                                : selectedSurahs.length > 0
                                    ? (isEn ? `Selected: ${formatListenNumber(selectedSurahs.length, language)} Surahs` : `محدد: ${formatListenNumber(selectedSurahs.length, language)} سورة`)
                                    : (availableSurahsList.length < 114
                                        ? (isEn ? `Available: ${formatListenNumber(availableSurahsList.length, language)} of 114 Surahs` : `المتاح لهذا القارئ: ${formatListenNumber(availableSurahsList.length, language)} سورة فقط`)
                                        : (isEn ? 'Multiple selection allowed' : 'يمكنك اختيار أكثر من سورة'))}
                            iconClass="fa-solid fa-book-quran"
                            isLandscape={isLandscape}
                            isRTL={isRTL}
                            dir={dir}
                            cardSurfaceBg={cardSurfaceBg}
                            containerSurfaceBg={containerSurfaceBg}
                            cardTextColor={cardTextColor}
                            fgAccent={fgAccent}
                            isDeepBlack={isDeepBlack}
                        >
                            {selectedReaderObj && availableSurahsList.length < 114 && (
                                <div className={`flex items-start gap-2 p-3 rounded-2xl app-page-card quran-raised-card text-amber-700 dark:text-amber-300 text-[11px] ${isRTL ? 'text-right' : 'text-left'} mb-3 animate-fadeIn border-0`} style={{ backgroundColor: cardSurfaceBg, border: 'none' }} dir={dir}>
                                    <i className={`fa-solid fa-triangle-exclamation shrink-0 ${isDeepBlack ? 'text-white' : 'text-amber-500'} text-xs mt-0.5 quran-3d-icon`}></i>
                                    <div>
                                        <span className="font-bold">
                                            {isEn
                                                ? `Notice for (${getReciterDisplayName(selectedReaderObj.name, language)}): `
                                                : `تنبيه للقارئ (${selectedReaderObj.name}): `}
                                        </span>
                                        <span>
                                            {isEn
                                                ? `Showing ${formatListenNumber(availableSurahsList.length, language)} available Surahs only.`
                                                : `تم ضبط القائمة لتشمل ${formatListenNumber(availableSurahsList.length, language)} سورة متوفرة لهذا القارئ فقط.`}
                                        </span>
                                    </div>
                                </div>
                            )}

                            <div className={`grid ${isLandscape ? 'grid-cols-3 gap-2 max-h-[58dvh] p-2 pb-3' : 'grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[68dvh] sm:max-h-[74dvh] p-2 pb-3.5'} overflow-y-auto custom-scrollbar`} dir={dir}>
                                <button
                                    type="button"
                                    onClick={() => toggleSurah('all')}
                                    className={`min-h-[46px] text-[11px] sm:text-xs px-2.5 py-2.5 rounded-2xl transition-all font-bold flex items-center justify-center gap-1.5 cursor-pointer app-page-card ${selectedSurahs.includes('all') ? 'quran-raised-btn quran-raised-btn-selected' : 'quran-raised-btn'}`}
                                    style={{
                                        backgroundColor: selectedSurahs.includes('all') ? 'var(--qr-accent)' : (isAllSurahsDownloaded ? `color-mix(in srgb, var(--qr-accent) 18%, ${cardSurfaceBg})` : cardSurfaceBg),
                                        color: selectedSurahs.includes('all') ? 'var(--qr-accent-text, #fff)' : (isAllSurahsDownloaded ? fgAccent : cardTextColor),
                                        border: 'none'
                                    }}
                                >
                                    {isAllSurahsDownloaded && <i className="fa-solid fa-check text-[10px] quran-3d-icon"></i>}
                                    <span className="truncate">
                                        {isEn
                                            ? (availableSurahsList.length < 114 ? `All Available (${formatListenNumber(availableSurahsList.length, language)})` : 'Complete Qur\'an')
                                            : (availableSurahsList.length < 114 ? `السور المتاحة كاملة (${formatListenNumber(availableSurahsList.length, language)})` : 'المصحف كاملًا')}
                                    </span>
                                </button>
                                {availableSurahsList.map((s: any) => {
                                    const isDownloaded = downloadedSurahs.includes(s.number.toString());
                                    const isSelected = selectedSurahs.includes(s.number.toString());
                                    const surahNumDisplay = formatListenNumber(s.number, language);
                                    const surahNameDisplay = isEn ? getSurahDisplayName(s.number, 'en') : s.name.replace('سورة', '').trim();
                                    return (
                                        <button
                                            type="button"
                                            key={s.number}
                                            onClick={() => toggleSurah(s.number.toString())}
                                            className={`min-h-[46px] text-[11px] sm:text-xs px-2.5 py-2.5 rounded-2xl transition-all font-bold flex items-center justify-center gap-1.5 cursor-pointer truncate app-page-card ${isSelected ? 'quran-raised-btn quran-raised-btn-selected' : 'quran-raised-btn'}`}
                                            style={{
                                                backgroundColor: isSelected ? 'var(--qr-accent)' : (isDownloaded ? `color-mix(in srgb, var(--qr-accent) 18%, ${cardSurfaceBg})` : cardSurfaceBg),
                                                color: isSelected ? 'var(--qr-accent-text, #fff)' : (isDownloaded ? fgAccent : cardTextColor),
                                                border: 'none'
                                            }}
                                            title={`${surahNumDisplay}. ${surahNameDisplay}`}
                                        >
                                            {isDownloaded && <i className="fa-solid fa-check text-[10px] shrink-0 quran-3d-icon"></i>}
                                            <span className="shrink-0 opacity-80 tabular-nums">{surahNumDisplay}.</span>
                                            <span className="truncate">{surahNameDisplay}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </AccordionDropdownCard>

                        {/* 3. Select Juz Card */}
                        <AccordionDropdownCard
                            isOpen={openSection === 'juz'}
                            onToggle={() => toggleSection('juz')}
                            title={isEn ? 'Select Juz' : 'اختر الجزء'}
                            subtitle={selectedJuzs.length > 0
                                ? (isEn ? `Selected: ${formatListenNumber(selectedJuzs.length, language)} Juzs` : `محدد: ${formatListenNumber(selectedJuzs.length, language)} جزء`)
                                : (availableSurahsList.length < 114
                                    ? (isEn ? 'Adjusted to available Surahs only' : 'يتم تعديل كل جزء ليشمل السور المتوفرة فقط')
                                    : (isEn ? 'Multiple selection allowed' : 'يمكنك اختيار أكثر من جزء'))}
                            iconClass="fa-solid fa-layer-group"
                            isLandscape={isLandscape}
                            isRTL={isRTL}
                            dir={dir}
                            cardSurfaceBg={cardSurfaceBg}
                            containerSurfaceBg={containerSurfaceBg}
                            cardTextColor={cardTextColor}
                            fgAccent={fgAccent}
                            isDeepBlack={isDeepBlack}
                        >
                            {selectedReaderObj && availableSurahsList.length < 114 && (
                                <div className={`flex items-start gap-2 p-3 rounded-2xl app-page-card quran-raised-card text-amber-700 dark:text-amber-300 text-[11px] ${isRTL ? 'text-right' : 'text-left'} mb-3 animate-fadeIn border-0`} style={{ backgroundColor: cardSurfaceBg, border: 'none' }} dir={dir}>
                                    <i className={`fa-solid fa-triangle-exclamation shrink-0 ${isDeepBlack ? 'text-white' : 'text-amber-500'} text-xs mt-0.5 quran-3d-icon`}></i>
                                    <div>
                                        <span className="font-bold">
                                            {isEn
                                                ? `Notice for (${getReciterDisplayName(selectedReaderObj.name, language)}): `
                                                : `تنبيه للقارئ (${selectedReaderObj.name}): `}
                                        </span>
                                        <span>
                                            {isEn
                                                ? 'Each Juz includes only the Surahs available for this reciter.'
                                                : 'تم تعديل كل جزء ليشمل السور المتوفرة لهذا القارئ فقط.'}
                                        </span>
                                    </div>
                                </div>
                            )}

                            <div className={`grid ${isLandscape ? 'grid-cols-3 gap-2 max-h-[58dvh] p-2 pb-3' : 'grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[68dvh] sm:max-h-[74dvh] p-2 pb-3.5'} overflow-y-auto custom-scrollbar`} dir={dir}>
                                {Array.from({length: 30}, (_, i) => i + 1).map(juzNum => {
                                    const isDownloaded = downloadedJuzs.includes(juzNum.toString());
                                    const isSelected = selectedJuzs.includes(juzNum.toString());
                                    const allSurahsInThisJuz = getSurahsForJuz(juzNum);
                                    const availableInThisJuz = allSurahsInThisJuz.filter(s => availableSurahNumbers.includes(s));
                                    const isUnavailable = mode === 'surah' && availableInThisJuz.length === 0;
                                    const isPartialJuz = mode === 'surah' && availableInThisJuz.length > 0 && availableInThisJuz.length < allSurahsInThisJuz.length;

                                    return (
                                        <button
                                            type="button"
                                            key={juzNum}
                                            disabled={isUnavailable}
                                            onClick={() => {
                                                if (isUnavailable) return;
                                                toggleJuz(juzNum.toString());
                                                if (isPartialJuz && !isSelected) {
                                                    showToast(isEn
                                                        ? `Juz ${juzNum} adjusted to include ${availableInThisJuz.length} available surahs only`
                                                        : `تم تعديل الجزء ${juzNum} ليشمل ${availableInThisJuz.length} سورة متوفرة فقط لهذا القارئ`);
                                                }
                                            }}
                                            className={`min-h-[48px] text-[11px] sm:text-xs px-2.5 py-2.5 rounded-2xl transition-all font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer app-page-card ${isSelected ? 'quran-raised-btn quran-raised-btn-selected' : (isUnavailable ? 'opacity-40 cursor-not-allowed quran-raised-card' : 'quran-raised-btn')}`}
                                            style={{
                                                backgroundColor: isSelected ? 'var(--qr-accent)' : (isDownloaded ? `color-mix(in srgb, var(--qr-accent) 18%, ${cardSurfaceBg})` : cardSurfaceBg),
                                                color: isSelected ? 'var(--qr-accent-text, #fff)' : (isDownloaded ? fgAccent : cardTextColor),
                                                border: 'none'
                                            }}
                                        >
                                            <div className="flex items-center gap-1">
                                                {isDownloaded && <i className="fa-solid fa-check text-[10px] quran-3d-icon"></i>}
                                                <span>{isEn ? `Juz ${formatListenNumber(juzNum, language)}` : `الجزء ${formatListenNumber(juzNum, language)}`}</span>
                                            </div>
                                            {isUnavailable ? (
                                                <span className="text-[9px] opacity-60 font-normal text-red-500/80">
                                                    {isEn ? 'Unavailable' : 'غير متوفر'}
                                                </span>
                                            ) : isPartialJuz ? (
                                                <span className={`text-[9px] ${isDeepBlack ? 'text-white/80' : 'text-amber-500 dark:text-amber-400'} font-normal`}>
                                                    {isEn ? `(${formatListenNumber(availableInThisJuz.length, language)} available)` : `(${formatListenNumber(availableInThisJuz.length, language)} سورة متوفرة)`}
                                                </span>
                                            ) : null}
                                        </button>
                                    );
                                })}
                            </div>
                        </AccordionDropdownCard>
                        
                        {!isDownloading ? (
                            <button 
                                onClick={downloadSelected} 
                                disabled={!selectedReader || (selectedSurahs.length === 0 && selectedJuzs.length === 0) || (() => {
                                    if (selectedSurahs.includes('all')) return isAllSurahsDownloaded;
                                    const allSelection = [
                                        ...selectedSurahs, 
                                        ...(mode === 'surah'
                                            ? selectedJuzs.flatMap(j => getSurahsForJuz(parseInt(j)).filter(s => availableSurahNumbers.includes(s)).map(String))
                                            : selectedJuzs.flatMap(j => getAyahsForJuz(parseInt(j), { surahs: baseSurahsList }).map(a => a.surah.toString())))
                                    ];
                                    if (allSelection.length === 0) return false;
                                    return allSelection.every(s => downloadedSurahs.includes(s));
                                })()} 
                                className={`w-full py-3.5 rounded-2xl shadow-lg font-bold text-sm cursor-pointer border-0 app-page-card ${(!selectedReader || (selectedSurahs.length === 0 && selectedJuzs.length === 0) || (() => {
                                    if (selectedSurahs.includes('all')) return isAllSurahsDownloaded;
                                    const allSelection = [
                                        ...selectedSurahs, 
                                        ...(mode === 'surah'
                                            ? selectedJuzs.flatMap(j => getSurahsForJuz(parseInt(j)).filter(s => availableSurahNumbers.includes(s)).map(String))
                                            : selectedJuzs.flatMap(j => getAyahsForJuz(parseInt(j), { surahs: baseSurahsList }).map(a => a.surah.toString())))
                                    ];
                                    if (allSelection.length === 0) return false;
                                    return allSelection.every(s => downloadedSurahs.includes(s));
                                })()) ? 'opacity-65 cursor-not-allowed quran-raised-card' : 'quran-raised-btn quran-raised-btn-selected'}`}
                                style={{
                                    backgroundColor: 'var(--qr-accent)',
                                    color: 'var(--qr-accent-text, #fff)',
                                    border: 'none'
                                }}
                            >
                                {(() => {
                                    const dlText = language === 'en' ? 'Download' : 'تحميل';
                                    const dldText = language === 'en' ? 'Downloaded' : 'محمل';
                                    if (!selectedReader || (selectedSurahs.length === 0 && selectedJuzs.length === 0)) return dlText;
                                    if (selectedSurahs.includes('all')) return isAllSurahsDownloaded ? dldText : dlText;
                                    const allSelection = [
                                        ...selectedSurahs, 
                                        ...(mode === 'surah'
                                            ? selectedJuzs.flatMap(j => getSurahsForJuz(parseInt(j)).filter(s => availableSurahNumbers.includes(s)).map(String))
                                            : selectedJuzs.flatMap(j => getAyahsForJuz(parseInt(j), { surahs: baseSurahsList }).map(a => a.surah.toString())))
                                    ];
                                    if (allSelection.length > 0 && allSelection.every(s => downloadedSurahs.includes(s))) return dldText;
                                    return dlText;
                                })()}
                            </button>
                        ) : (
                            <div className="mt-2 p-3.5 rounded-2xl app-page-card quran-raised-card border-0" style={{ backgroundColor: cardSurfaceBg, border: 'none' }}>
                                <div className="flex items-center justify-between text-xs font-bold mb-2" dir={dir}>
                                    <span className={`truncate ${isRTL ? 'text-right' : 'text-left'}`}>{status}</span>
                                    <span className="shrink-0">{formatListenNumber(Math.round(progress), language)}%</span>
                                </div>
                                <div className="app-3d-progress-track w-full bg-slate-200/80 dark:bg-zinc-800 rounded-full h-3 overflow-hidden p-[1.5px]">
                                    <div className="app-3d-progress-fill h-full rounded-full transition-all duration-300" style={{ width: `${progress}%`, backgroundColor: 'var(--qr-accent)', backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 60%)' }}></div>
                                </div>
                                <div className="text-[10px] opacity-70 mt-2 text-center">
                                    {language === 'en' ? 'Downloading available Surahs for this reciter only' : 'جاري تحميل السور المتوفرة للقارئ فقط'}
                                </div>
                                <button onClick={stopDownload} className="w-full mt-3 app-page-card quran-raised-btn bg-red-500 hover:bg-red-600 text-white py-2.5 rounded-2xl shadow font-bold text-xs transition-colors cursor-pointer border-0" style={{ border: 'none' }}>
                                    {language === 'en' ? 'Stop Download' : 'إيقاف التحميل'}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
            </div>
        </div>
    );
};

export const TafsirDownloadModal: React.FC<DownloadModalProps> = ({ 
    onClose, 
    quranData, 
    showToast, 
    isLandscape, 
    zIndexClass = 'z-[1200]', 
    title,
    isFromHomeScreenSettings = false,
    isFromQuranReader = false,
    currentTheme: propCurrentTheme,
    readerBgColor,
}) => {
    const { theme, themeKey, isNightMode, homeThemeVariant } = useTheme();
    const { language, isRTL, dir } = useLanguage();
    const isEn = language === 'en';
    const [selectedTafsir, setSelectedTafsir] = useState('');
    const [openSection, setOpenSection] = useState<'tafsir' | 'surah' | 'juz' | null>(null);
    const [selectedSurahs, setSelectedSurahs] = useState<string[]>([]);
    const [selectedJuzs, setSelectedJuzs] = useState<string[]>([]);
    const [downloadedSurahs, setDownloadedSurahs] = useState<string[]>([]);
    const [downloadedJuzs, setDownloadedJuzs] = useState<string[]>([]);
    const [isDownloading, setIsDownloading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [status, setStatus] = useState('');
    const abortControllerRef = useRef<AbortController | null>(null);

    const toggleSection = useCallback((section: 'tafsir' | 'surah' | 'juz') => {
        setOpenSection(prev => (prev === section ? null : section));
    }, []);

    const baseSurahsList = useMemo(() => {
        if (quranData?.surahs && quranData.surahs.length >= 114) {
            return quranData.surahs;
        }
        return SURAH_LIST.map(s => ({
            number: s.number,
            name: s.name,
            revelationType: SURAH_INFO[s.number]?.type === 'مكية' ? 'Meccan' : 'Medinan',
            ayahs: new Array(SURAH_INFO[s.number]?.ayahs || 0)
        }));
    }, [quranData]);

    const resolvedQuranData = useMemo(() => ({ surahs: baseSurahsList }), [baseSurahsList]);

    useEffect(() => {
        const interceptor = () => {
            onClose();
            return true;
        };
        const unregister = registerBackInterceptor(interceptor);
        return unregister;
    }, [onClose]);

    const checkDownloads = useCallback(async () => {
        if (!selectedTafsir) {
            setDownloadedSurahs([]);
            setDownloadedJuzs([]);
            return;
        }
        try {
            const downloadedFiles = JSON.parse(localStorage.getItem('downloaded_tafsir_files') || '[]');
            const downloadedSet = new Set(downloadedFiles.map((f: any) => f.fileName));

            const dSurahs: string[] = [];
            for (const surah of baseSurahsList) {
                if (downloadedSet.has(`${selectedTafsir}_${surah.number}_tafsir.json`)) {
                    dSurahs.push(surah.number.toString());
                }
            }

            const dJuzs: string[] = [];
            for (let j = 1; j <= 30; j++) {
                const ayahs = getAyahsForJuz(j, resolvedQuranData);
                const surahsInJuz = new Set(ayahs.map(a => a.surah));
                let allSurahsDownloaded = true;
                for (const s of surahsInJuz) {
                    if (!downloadedSet.has(`${selectedTafsir}_${s}_tafsir.json`)) {
                        allSurahsDownloaded = false;
                        break;
                    }
                }
                if (allSurahsDownloaded) dJuzs.push(j.toString());
            }

            setDownloadedSurahs(dSurahs);
            setDownloadedJuzs(dJuzs);
        } catch (e) {
            console.error('Error checking tafsir downloads:', e);
        }
    }, [selectedTafsir, quranData]);

    useEffect(() => {
        checkDownloads();
    }, [checkDownloads]);

    const toggleSurah = (surahNum: string) => {
        if (surahNum === 'all') {
            if (selectedSurahs.includes('all')) {
                setSelectedSurahs([]);
            } else {
                setSelectedSurahs(['all']);
                setSelectedJuzs([]);
            }
            return;
        }
        
        let newSelection = [...selectedSurahs];
        if (newSelection.includes('all')) newSelection = newSelection.filter(s => s !== 'all');
        
        if (newSelection.includes(surahNum)) {
            newSelection = newSelection.filter(s => s !== surahNum);
        } else {
            newSelection.push(surahNum);
        }
        setSelectedSurahs(newSelection);
    };

    const toggleJuz = (juzNum: string) => {
        let newSelection = [...selectedJuzs];
        if (selectedSurahs.includes('all')) setSelectedSurahs(selectedSurahs.filter(s => s !== 'all'));
        
        if (newSelection.includes(juzNum)) {
            newSelection = newSelection.filter(j => j !== juzNum);
        } else {
            newSelection.push(juzNum);
        }
        setSelectedJuzs(newSelection);
    };

    const downloadSelected = async () => {
        if (!selectedTafsir || (selectedSurahs.length === 0 && selectedJuzs.length === 0)) return;
        
        setIsDownloading(true);
        setStatus(isEn ? 'Preparing download...' : 'جاري التحضير للتحميل...');
        setProgress(0);
        abortControllerRef.current = new AbortController();

        try {
            let surahsToDownload = new Set<number>();
            
            if (selectedSurahs.includes('all')) {
                for (let i = 1; i <= 114; i++) surahsToDownload.add(i);
            } else {
                selectedSurahs.forEach(s => surahsToDownload.add(parseInt(s)));
                selectedJuzs.forEach(j => {
                    const ayahs = getAyahsForJuz(parseInt(j), resolvedQuranData);
                    ayahs.forEach(a => surahsToDownload.add(a.surah));
                });
            }

            // Filter out already downloaded surahs
            const finalSurahsToDownload = Array.from(surahsToDownload).filter(s => !downloadedSurahs.includes(s.toString()));

            if (finalSurahsToDownload.length === 0) {
                showToast(isEn ? 'All selected Tafseers are already downloaded' : 'جميع التفاسير المحددة محملة مسبقاً');
                setIsDownloading(false);
                return;
            }

            let completed = 0;
            const total = finalSurahsToDownload.length;

            for (const surahNum of finalSurahsToDownload) {
                if (abortControllerRef.current?.signal.aborted) throw new Error('Aborted');
                
                const surahNameDisplay = isEn ? getSurahDisplayName(surahNum, 'en') : `سورة ${surahNum}`;
                setStatus(isEn ? `Downloading Tafseer for ${surahNameDisplay} (${completed + 1}/${total})` : `جاري تحميل تفسير سورة ${surahNum} (${completed + 1}/${total})`);
                await downloadSpecificTafsir(selectedTafsir, surahNum);
                
                completed++;
                setProgress((completed / total) * 100);
                
                // Small delay to prevent rate limiting
                await new Promise(resolve => setTimeout(resolve, 200));
            }

            setStatus(isEn ? 'Downloaded successfully!' : 'تم التحميل بنجاح!');
            setProgress(100);
            showToast(isEn ? 'Downloaded successfully!' : 'تم التحميل بنجاح!');
            checkDownloads();
            setSelectedSurahs([]);
            setSelectedJuzs([]);
        } catch (error: any) {
            if (error.name === 'AbortError' || error.message === 'Aborted') {
                setStatus(isEn ? 'Download stopped' : 'تم إيقاف التحميل');
                showToast(isEn ? 'Download stopped' : 'تم إيقاف التحميل');
            } else {
                setStatus(`${isEn ? 'Error:' : 'خطأ:'} ${error.message}`);
                showToast(`${isEn ? 'Error:' : 'خطأ:'} ${error.message}`);
            }
        } finally {
            setIsDownloading(false);
            abortControllerRef.current = null;
        }
    };

    const stopDownload = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
    };

    const downloadSpecificTafsir = async (tafsirId: string, surahNumber: number) => {
        const url = `https://api.alquran.cloud/v1/surah/${surahNumber}/${tafsirId}`;
        const fileName = `${tafsirId}_${surahNumber}_tafsir.json`;
        
        try {
            const response = await fetch(url, { signal: abortControllerRef.current?.signal });
            if (!response.ok) throw new Error('Failed to fetch');
            const data = await response.json();
            
            storeTafsirOffline(fileName, data.data);
        } catch (e) {
            if ((e as Error).name === 'AbortError') throw e;
            throw new Error('Failed to download tafsir');
        }
    };

    useEffect(() => {
        const handleVoiceCommand = (e: Event) => {
            const customEvent = e as CustomEvent;
            const { action, params, text } = customEvent.detail;
            
            if (action === 'go_to_surah' && params?.surah) {
                toggleSurah(params.surah.toString());
            } else if (action === 'go_to_juz' && params?.juz) {
                toggleJuz(params.juz.toString());
            } else if (action === 'download') {
                if (selectedTafsir && (selectedSurahs.length > 0 || selectedJuzs.length > 0)) {
                    downloadSelected();
                } else {
                    showToast(isEn ? 'Please select Tafseer and Surah/Juz first' : 'الرجاء اختيار المفسر والسورة/الجزء أولاً');
                }
            } else if (action === 'cancel') {
                if (isDownloading) {
                    stopDownload();
                } else {
                    onClose();
                }
            } else if (action === 'ui_discovery' && text) {
                const normalizedText = normalizeArabic(text);
                const tafsir = TAFSEERS.find(t => normalizeArabic(t.name).includes(normalizedText) || normalizedText.includes(normalizeArabic(t.name)));
                if (tafsir) {
                    setSelectedTafsir(tafsir.id);
                }
            }
        };

        window.addEventListener('voice-command', handleVoiceCommand);
        return () => window.removeEventListener('voice-command', handleVoiceCommand);
    }, [selectedTafsir, selectedSurahs, selectedJuzs, isDownloading, toggleSurah, toggleJuz, downloadSelected, stopDownload, onClose, isEn]);

    const {
        isDark,
        isDeepBlack,
        fgAccent,
        topBarBg,
        topBarText,
        headerPillBg,
        closeBtnBg,
        cardSurfaceBg,
        cardTextColor,
        containerSurfaceBg,
        modalStyle,
    } = resolveDownloadModalTheme({
        theme,
        themeKey,
        isNightMode,
        homeThemeVariant,
        isFromHomeScreenSettings,
        isFromQuranReader,
        propCurrentTheme,
        readerBgColor,
    });

    const selectedTafsirName = selectedTafsir ? getTafseerDisplayName(selectedTafsir, isEn ? 'en' : 'ar') : '';

    return (
        <div
            style={isLandscape ? modalStyle : { ...modalStyle, backgroundColor: 'var(--qr-bg)', color: 'var(--qr-text)' }}
            dir={dir}
            className={isLandscape
                ? `fixed inset-0 ${zIndexClass} bg-black/55 flex items-center justify-center p-2.5 font-cairo select-none overflow-hidden animate-fadeIn settings-3d-adia-scope ${isDark ? 'settings-3d-dark' : ''}`
                : `quran-fullscreen-modal-backdrop fixed inset-0 ${zIndexClass} flex flex-col font-cairo select-none overflow-hidden animate-fadeIn settings-3d-adia-scope ${isDark ? 'settings-3d-dark' : ''}`
            }
            onClick={isLandscape ? onClose : undefined}
        >
            <div
                className={isLandscape
                    ? `modal-skinned compact-landscape-modal madinah-download-modal-panel ${isDark ? 'quran-3d-dark' : ''} w-[64%] max-w-[450px] h-[86%] max-h-[86%] rounded-3xl shadow-2xl flex flex-col overflow-hidden border-0`
                    : "quran-fullscreen-modal-panel madinah-download-modal-panel flex-1 min-h-0 w-full flex flex-col overflow-hidden"
                }
                style={{ backgroundColor: 'var(--qr-bg)', color: 'var(--qr-text)', border: 'none', outline: 'none' }}
                onClick={isLandscape ? e => e.stopPropagation() : undefined}
            >
            {isLandscape ? (
                <div className="pt-2.5 px-3 pb-1.5 shrink-0">
                    <div
                        className="py-1.5 px-3 rounded-xl flex items-center justify-between gap-2 quran-raised-card border-0"
                        style={{ backgroundColor: isFromQuranReader && !isFromHomeScreenSettings ? (headerPillBg || topBarBg) : cardSurfaceBg, color: isFromQuranReader && !isFromHomeScreenSettings ? topBarText : cardTextColor }}
                    >
                        <h1 className="quran-modal-header-title text-xs font-extrabold truncate font-cairo" style={{ fontFamily: "'Cairo', sans-serif", color: isFromQuranReader && !isFromHomeScreenSettings ? topBarText : cardTextColor }}>
                            {title || (isEn ? 'Download Tafseers' : 'تحميل التفاسير')}
                        </h1>
                        <button
                            type="button"
                            onClick={onClose}
                            className="w-7 h-7 rounded-full quran-raised-btn flex items-center justify-center border-0 shrink-0 cursor-pointer"
                            style={{ backgroundColor: isFromQuranReader && !isFromHomeScreenSettings ? (closeBtnBg || cardSurfaceBg) : containerSurfaceBg, color: isFromQuranReader && !isFromHomeScreenSettings ? topBarText : cardTextColor }}
                            title={isEn ? 'Close' : 'إغلاق'}
                            aria-label={isEn ? 'Close' : 'إغلاق'}
                        >
                            <i className="fa-solid fa-xmark text-xs"></i>
                        </button>
                    </div>
                </div>
            ) : (
            /* Standard Page Header */
            <header className={`app-top-bar settings-top-bar shrink-0 w-full ${isFromQuranReader && !isFromHomeScreenSettings ? 'quran-context' : ''}`} dir={dir} style={isFromQuranReader && !isFromHomeScreenSettings ? { backgroundColor: topBarBg, color: topBarText } : undefined}>
                <div className="app-top-bar__inner">
                    <div className="relative flex items-center justify-center w-full min-h-[44px]">
                        <div className={`absolute ${isEn ? 'left-0' : 'right-0'} flex items-center`}>
                            <button
                                type="button"
                                onClick={onClose}
                                className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:bg-black/10 dark:hover:bg-white/10 active:scale-90 cursor-pointer"
                                style={isFromQuranReader && !isFromHomeScreenSettings ? { color: topBarText } : undefined}
                                title={isEn ? 'Go Back' : 'رجوع للخلف'}
                                aria-label={isEn ? 'Go Back' : 'رجوع للخلف'}
                            >
                                <i className={`fa-solid ${isEn ? 'fa-arrow-left' : 'fa-arrow-right'} text-xl`}></i>
                            </button>
                        </div>

                        <div className="text-center px-12 min-w-0">
                            <h1 className="app-top-bar__title quran-modal-header-title text-lg sm:text-xl font-cairo truncate" style={isFromQuranReader && !isFromHomeScreenSettings ? { color: topBarText, fontFamily: "'Cairo', sans-serif" } : { fontFamily: "'Cairo', sans-serif" }}>
                                {title || (isEn ? 'Download Tafseers' : 'تحميل التفاسير')}
                            </h1>
                        </div>
                    </div>
                </div>
            </header>
            )}

            <div className={`flex-1 min-h-0 w-full overflow-y-auto ${isLandscape ? 'custom-scrollbar' : 'app-scroll-safe'}`}>
                <div className={`${isLandscape ? 'p-3 space-y-3' : 'p-4 space-y-4 max-w-2xl mx-auto'} text-center w-full`}>
                    <div className={isLandscape ? 'space-y-3' : 'space-y-3.5'}>
                        {/* 1. Select Tafseer Card */}
                        <AccordionDropdownCard
                            isOpen={openSection === 'tafsir'}
                            onToggle={() => toggleSection('tafsir')}
                            title={isEn ? 'Select Tafseer' : 'اختر التفسير'}
                            subtitle={selectedTafsirName || (isEn ? 'Tap to choose a Tafseer book' : 'اضغط لاختيار كتاب التفسير')}
                            iconClass="fa-solid fa-book-open"
                            isLandscape={isLandscape}
                            isRTL={isRTL}
                            dir={dir}
                            cardSurfaceBg={cardSurfaceBg}
                            containerSurfaceBg={containerSurfaceBg}
                            cardTextColor={cardTextColor}
                            fgAccent={fgAccent}
                            isDeepBlack={isDeepBlack}
                        >
                            <div className={`grid ${isLandscape ? 'grid-cols-3 gap-2 max-h-[58dvh] p-2 pb-3' : 'grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[68dvh] sm:max-h-[74dvh] p-2 pb-3.5'} overflow-y-auto custom-scrollbar`} dir={dir}>
                                {TAFSEERS.filter(t => t.id !== 'ar.jalalayn').map(t => {
                                    const isSelected = selectedTafsir === t.id;
                                    const tafseerName = getTafseerDisplayName(t.id, isEn ? 'en' : 'ar');
                                    return (
                                        <button
                                            type="button"
                                            key={t.id}
                                            onClick={() => {
                                                setSelectedTafsir(t.id);
                                                setOpenSection('surah');
                                            }}
                                            className={`min-h-[46px] text-[11px] sm:text-xs px-2.5 py-2.5 rounded-2xl transition-all font-bold cursor-pointer app-page-card ${isSelected ? 'quran-raised-btn quran-raised-btn-selected' : 'quran-raised-btn'}`}
                                            style={{
                                                backgroundColor: isSelected ? 'var(--qr-accent)' : cardSurfaceBg,
                                                color: isSelected ? 'var(--qr-accent-text, #fff)' : cardTextColor,
                                                border: 'none'
                                            }}
                                            title={tafseerName}
                                        >
                                            {tafseerName}
                                        </button>
                                    );
                                })}
                            </div>
                        </AccordionDropdownCard>

                        {/* 2. Select Surah Card */}
                        <AccordionDropdownCard
                            isOpen={openSection === 'surah'}
                            onToggle={() => toggleSection('surah')}
                            title={isEn ? 'Select Surah' : 'اختر السورة'}
                            subtitle={selectedSurahs.includes('all')
                                ? (isEn ? 'All 114 Surahs selected' : 'تم تحديد جميع السور')
                                : selectedSurahs.length > 0
                                    ? (isEn ? `Selected: ${formatListenNumber(selectedSurahs.length, language)} Surahs` : `محدد: ${formatListenNumber(selectedSurahs.length, language)} سورة`)
                                    : (isEn ? 'Multiple selection allowed' : 'يمكنك اختيار أكثر من سورة')}
                            iconClass="fa-solid fa-book-quran"
                            isLandscape={isLandscape}
                            isRTL={isRTL}
                            dir={dir}
                            cardSurfaceBg={cardSurfaceBg}
                            containerSurfaceBg={containerSurfaceBg}
                            cardTextColor={cardTextColor}
                            fgAccent={fgAccent}
                            isDeepBlack={isDeepBlack}
                        >
                            <div className={`grid ${isLandscape ? 'grid-cols-3 gap-2 max-h-[58dvh] p-2 pb-3' : 'grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[68dvh] sm:max-h-[74dvh] p-2 pb-3.5'} overflow-y-auto custom-scrollbar`} dir={dir}>
                                <button
                                    type="button"
                                    onClick={() => toggleSurah('all')}
                                    className={`min-h-[46px] text-[11px] sm:text-xs px-2.5 py-2.5 rounded-2xl transition-all font-bold flex items-center justify-center gap-1.5 cursor-pointer app-page-card ${selectedSurahs.includes('all') ? 'quran-raised-btn quran-raised-btn-selected' : 'quran-raised-btn'}`}
                                    style={{
                                        backgroundColor: selectedSurahs.includes('all') ? 'var(--qr-accent)' : (downloadedSurahs.length === 114 ? `color-mix(in srgb, var(--qr-accent) 18%, ${cardSurfaceBg})` : cardSurfaceBg),
                                        color: selectedSurahs.includes('all') ? 'var(--qr-accent-text, #fff)' : (downloadedSurahs.length === 114 ? fgAccent : cardTextColor),
                                        border: 'none'
                                    }}
                                >
                                    {downloadedSurahs.length === 114 && <i className="fa-solid fa-check text-[10px] quran-3d-icon"></i>}
                                    <span>{isEn ? 'Select All' : 'تحديد الكل'}</span>
                                </button>
                                {baseSurahsList.map((s: any) => {
                                    const isDownloaded = downloadedSurahs.includes(s.number.toString());
                                    const isSelected = selectedSurahs.includes(s.number.toString()) || selectedSurahs.includes('all');
                                    const surahNumDisplay = formatListenNumber(s.number, language);
                                    const surahNameDisplay = isEn ? getSurahDisplayName(s.number, 'en') : s.name.replace('سورة', '').trim();
                                    return (
                                        <button
                                            type="button"
                                            key={s.number}
                                            onClick={() => toggleSurah(s.number.toString())}
                                            className={`min-h-[46px] text-[11px] sm:text-xs px-2.5 py-2.5 rounded-2xl transition-all font-bold flex items-center justify-center gap-1.5 cursor-pointer truncate app-page-card ${isSelected ? 'quran-raised-btn quran-raised-btn-selected' : 'quran-raised-btn'}`}
                                            style={{
                                                backgroundColor: isSelected ? 'var(--qr-accent)' : (isDownloaded ? `color-mix(in srgb, var(--qr-accent) 18%, ${cardSurfaceBg})` : cardSurfaceBg),
                                                color: isSelected ? 'var(--qr-accent-text, #fff)' : (isDownloaded ? fgAccent : cardTextColor),
                                                border: 'none'
                                            }}
                                            title={`${surahNumDisplay}. ${surahNameDisplay}`}
                                        >
                                            {isDownloaded && <i className="fa-solid fa-check text-[10px] shrink-0 quran-3d-icon"></i>}
                                            <span className="shrink-0 opacity-80 tabular-nums">{surahNumDisplay}.</span>
                                            <span className="truncate">{surahNameDisplay}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </AccordionDropdownCard>

                        {/* 3. Select Juz Card */}
                        <AccordionDropdownCard
                            isOpen={openSection === 'juz'}
                            onToggle={() => toggleSection('juz')}
                            title={isEn ? 'Select Juz' : 'اختر الجزء'}
                            subtitle={selectedJuzs.length > 0
                                ? (isEn ? `Selected: ${formatListenNumber(selectedJuzs.length, language)} Juzs` : `محدد: ${formatListenNumber(selectedJuzs.length, language)} جزء`)
                                : (isEn ? 'Multiple selection allowed' : 'يمكنك اختيار أكثر من جزء')}
                            iconClass="fa-solid fa-layer-group"
                            isLandscape={isLandscape}
                            isRTL={isRTL}
                            dir={dir}
                            cardSurfaceBg={cardSurfaceBg}
                            containerSurfaceBg={containerSurfaceBg}
                            cardTextColor={cardTextColor}
                            fgAccent={fgAccent}
                            isDeepBlack={isDeepBlack}
                        >
                            <div className={`grid ${isLandscape ? 'grid-cols-3 gap-2 max-h-[58dvh] p-2 pb-3' : 'grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[68dvh] sm:max-h-[74dvh] p-2 pb-3.5'} overflow-y-auto custom-scrollbar`} dir={dir}>
                                {Array.from({length: 30}, (_, i) => i + 1).map(juzNum => {
                                    const isDownloaded = downloadedJuzs.includes(juzNum.toString());
                                    const isSelected = selectedJuzs.includes(juzNum.toString());
                                    return (
                                        <button
                                            type="button"
                                            key={juzNum}
                                            onClick={() => toggleJuz(juzNum.toString())}
                                            className={`min-h-[48px] text-[11px] sm:text-xs px-2.5 py-2.5 rounded-2xl transition-all font-bold flex items-center justify-center gap-1.5 cursor-pointer app-page-card ${isSelected ? 'quran-raised-btn quran-raised-btn-selected' : 'quran-raised-btn'}`}
                                            style={{
                                                backgroundColor: isSelected ? 'var(--qr-accent)' : (isDownloaded ? `color-mix(in srgb, var(--qr-accent) 18%, ${cardSurfaceBg})` : cardSurfaceBg),
                                                color: isSelected ? 'var(--qr-accent-text, #fff)' : (isDownloaded ? fgAccent : cardTextColor),
                                                border: 'none'
                                            }}
                                        >
                                            {isDownloaded && <i className="fa-solid fa-check text-[10px] quran-3d-icon"></i>}
                                            <span>{isEn ? `Juz ${formatListenNumber(juzNum, 'en')}` : `الجزء ${formatListenNumber(juzNum, 'ar')}`}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </AccordionDropdownCard>
                        
                        {!isDownloading ? (
                            <button 
                                onClick={downloadSelected} 
                                disabled={!selectedTafsir || (selectedSurahs.length === 0 && selectedJuzs.length === 0) || (() => {
                                    if (selectedSurahs.includes('all')) return downloadedSurahs.length === 114;
                                    const surahsFromJuz = selectedJuzs.flatMap(j => Array.from(new Set(getAyahsForJuz(parseInt(j), resolvedQuranData).map(a => a.surah.toString()))));
                                    const allSelection = Array.from(new Set([...selectedSurahs.filter(s => s !== 'all'), ...surahsFromJuz]));
                                    if (allSelection.length === 0) return false;
                                    return allSelection.every(s => downloadedSurahs.includes(s));
                                })()} 
                                className={`w-full py-3.5 rounded-2xl shadow-lg font-bold text-sm cursor-pointer border-0 app-page-card ${(!selectedTafsir || (selectedSurahs.length === 0 && selectedJuzs.length === 0) || (() => {
                                    if (selectedSurahs.includes('all')) return downloadedSurahs.length === 114;
                                    const surahsFromJuz = selectedJuzs.flatMap(j => Array.from(new Set(getAyahsForJuz(parseInt(j), resolvedQuranData).map(a => a.surah.toString()))));
                                    const allSelection = Array.from(new Set([...selectedSurahs.filter(s => s !== 'all'), ...surahsFromJuz]));
                                    if (allSelection.length === 0) return false;
                                    return allSelection.every(s => downloadedSurahs.includes(s));
                                })()) ? 'opacity-65 cursor-not-allowed quran-raised-card' : 'quran-raised-btn quran-raised-btn-selected'}`}
                                style={{
                                    backgroundColor: 'var(--qr-accent)',
                                    color: 'var(--qr-accent-text, #fff)',
                                    border: 'none'
                                }}
                            >
                                {(() => {
                                    const dlText = isEn ? 'Download' : 'تحميل';
                                    const dldText = isEn ? 'Downloaded' : 'محمل';
                                    if (!selectedTafsir || (selectedSurahs.length === 0 && selectedJuzs.length === 0)) return dlText;
                                    if (selectedSurahs.includes('all')) return downloadedSurahs.length === 114 ? dldText : dlText;
                                    const surahsFromJuz = selectedJuzs.flatMap(j => Array.from(new Set(getAyahsForJuz(parseInt(j), resolvedQuranData).map(a => a.surah.toString()))));
                                    const allSelection = Array.from(new Set([...selectedSurahs.filter(s => s !== 'all'), ...surahsFromJuz]));
                                    if (allSelection.length > 0 && allSelection.every(s => downloadedSurahs.includes(s))) return dldText;
                                    return dlText;
                                })()}
                            </button>
                        ) : (
                            <div className="mt-2 p-3.5 rounded-2xl app-page-card quran-raised-card border-0" style={{ backgroundColor: cardSurfaceBg, border: 'none' }}>
                                <div className="text-xs font-bold mb-2">{status}</div>
                                <div className="app-3d-progress-track w-full bg-slate-200/80 dark:bg-zinc-800 rounded-full h-3 overflow-hidden p-[1.5px]">
                                    <div className="app-3d-progress-fill h-full rounded-full transition-all duration-300" style={{ width: `${progress}%`, backgroundColor: 'var(--qr-accent)', backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 60%)' }}></div>
                                </div>
                                <button onClick={stopDownload} className="w-full mt-3 app-page-card quran-raised-btn bg-red-500 hover:bg-red-600 text-white py-2.5 rounded-2xl shadow font-bold text-xs cursor-pointer border-0" style={{ border: 'none' }}>
                                    {isEn ? 'Stop Download' : 'إيقاف التحميل'}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
            </div>
        </div>
    );
};
