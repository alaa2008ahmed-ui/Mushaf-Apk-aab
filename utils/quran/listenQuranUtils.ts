import partialRecitersData from '../../data/listenQuran/partialRecitersSurahs.json';
import { JUZ_MAP, SAJDAH_LOCATIONS } from '../../components/QuranReader/constants';
import { quranData } from './quranData';

export const CACHE_KEY = 'mp3quran_surahs_cache_v6';

export const normalizeUrl = (url: string): string => {
    if (!url) return '';
    return url.toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/www\./, '')
        .replace(/\/+/g, '/')
        .replace(/\/$/, '')
        .trim();
};

export const simplifyName = (name: string): string => {
    if (!name) return '';
    return name
        .toLowerCase()
        .replace(/^(ال)/, '')
        .replace(/\s(ال)/g, ' ')
        .replace(/[أإآا]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/ئ/g, 'ي')
        .replace(/ؤ/g, 'و')
        .replace(/[\u064B-\u065F]/g, '')
        .replace(/[^ا-ي0-9]/g, '')
        .trim();
};

/**
 * Returns all surah numbers that belong to a specific Juz (1-30).
 */
export const getSurahsForJuz = (juzNumber: number): number[] => {
    if (juzNumber < 1 || juzNumber > 30) return [];
    const startS = JUZ_MAP[juzNumber - 1]?.s || 1;
    const endS = juzNumber < 30 
        ? (JUZ_MAP[juzNumber]?.a === 1 ? JUZ_MAP[juzNumber].s - 1 : JUZ_MAP[juzNumber].s) 
        : 114;
    const surahs: number[] = [];
    for (let s = startS; s <= endS; s++) {
        surahs.push(s);
    }
    return surahs;
};

/**
 * Returns available surahs for a given reader ID (url) and optional reader name.
 */
export const getAvailableSurahsForReader = (
    readerId: string, 
    readerName?: string, 
    dynamicMapping?: Record<string, number[]>
): number[] => {
    const fullList = Array.from({ length: 114 }, (_, i) => i + 1);
    if (!readerId) return fullList;

    let mapping = dynamicMapping;
    if (!mapping) {
        try {
            const cached = localStorage.getItem(CACHE_KEY);
            if (cached) {
                const parsed = JSON.parse(cached);
                mapping = parsed.data || parsed;
            }
        } catch (e) {
            // ignore
        }
    }

    const currentUrlKey = normalizeUrl(readerId);
    const simplifiedNameCurrent = readerName ? simplifyName(readerName) : '';

    // 1. Search in dynamic/cached mapping
    if (mapping && Object.keys(mapping).length > 0) {
        if (mapping[currentUrlKey]) return mapping[currentUrlKey];
        if (simplifiedNameCurrent) {
            const nameKey = `name:${simplifiedNameCurrent}`;
            if (mapping[nameKey]) return mapping[nameKey];

            const matchedNameKey = Object.keys(mapping).find(key => 
                key.startsWith('name:') && (key.includes(simplifiedNameCurrent) || simplifiedNameCurrent.includes(key.replace('name:', '')))
            );
            if (matchedNameKey) return mapping[matchedNameKey];
        }

        const matchedUrlKey = Object.keys(mapping).find(key => 
            !key.startsWith('name:') && (currentUrlKey.includes(key) || key.includes(currentUrlKey))
        );
        if (matchedUrlKey) return mapping[matchedUrlKey];
    }

    // 2. Check bundled static partial mapping
    const staticMap = partialRecitersData as Record<string, number[]>;
    if (staticMap[currentUrlKey]) return staticMap[currentUrlKey];
    if (simplifiedNameCurrent) {
        const nameKey = `name:${simplifiedNameCurrent}`;
        if (staticMap[nameKey]) return staticMap[nameKey];

        const matchedNameKey = Object.keys(staticMap).find(key => 
            key.startsWith('name:') && (key.includes(simplifiedNameCurrent) || simplifiedNameCurrent.includes(key.replace('name:', '')))
        );
        if (matchedNameKey) return staticMap[matchedNameKey];
    }

    const matchedUrlKey = Object.keys(staticMap).find(key => 
        !key.startsWith('name:') && (currentUrlKey.includes(key) || key.includes(currentUrlKey))
    );
    if (matchedUrlKey) return staticMap[matchedUrlKey];

    // Default to full 114 surahs
    return fullList;
};

export const ISTIADHAH_TEXT = 'أَعُوذُ بِٱللَّهِ مِنَ ٱلشَّيْطَٰنِ ٱلرَّجِيمِ';
export const BASMALAH_TEXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
export const BASMALAH_PREFIX_VARIANTS = [
    'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
    'بِّسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
] as const;

export const stripBasmalahPrefix = (text: string): string => {
    if (!text) return '';
    let result = text.replace(/^\uFEFF/, '').trim();
    for (const prefix of BASMALAH_PREFIX_VARIANTS) {
        if (result.startsWith(prefix)) {
            result = result.slice(prefix.length).trim();
            break;
        }
    }
    return result;
};

interface SurahTimingProfile {
    cumulativeWeights: number[];
    totalWeight: number;
    juzs: number[];
}

const surahTimingCache = new Map<number, SurahTimingProfile>();

const computeAyahSpokenWeight = (text: string): number => {
    if (!text) return 3.2;
    const baseLetters = (text.match(/[\u0621-\u064A\u0671-\u06D3]/g) || []).length;
    const maddMarks = (text.match(/[\u0653\u0670]/g) || []).length;
    const shaddahMarks = (text.match(/\u0651/g) || []).length;
    const waqfMarks = (text.match(/[\u06D6-\u06DC]/g) || []).length;
    return baseLetters + maddMarks * 1.35 + shaddahMarks * 0.55 + waqfMarks * 1.1 + 3.2;
};

const getSurahTimingProfile = (surahNumber: number): SurahTimingProfile | null => {
    const cached = surahTimingCache.get(surahNumber);
    if (cached) return cached;

    const surah = (quranData as any)?.surahs?.[surahNumber - 1];
    if (!surah || !Array.isArray(surah.ayahs) || surah.ayahs.length === 0) {
        return null;
    }

    const cumulativeWeights: number[] = [];
    const juzs: number[] = [];
    let running = 0;

    for (let i = 0; i < surah.ayahs.length; i++) {
        const ayah = surah.ayahs[i];
        let text = (ayah.text || '').replace(/^\uFEFF/, '').trim();
        if (i === 0 && surahNumber !== 1 && surahNumber !== 9) {
            text = stripBasmalahPrefix(text);
        }
        running += computeAyahSpokenWeight(text);
        cumulativeWeights.push(running);
        juzs.push(typeof ayah.juz === 'number' ? ayah.juz : 1);
    }

    const profile: SurahTimingProfile = {
        cumulativeWeights,
        totalWeight: running,
        juzs,
    };
    surahTimingCache.set(surahNumber, profile);
    return profile;
};

export const getJuzForSurahAyah = (surahNumber: number, ayahNumber: number): number => {
    const surah = (quranData as any)?.surahs?.[surahNumber - 1];
    const ayahObj = surah?.ayahs?.[Math.max(0, ayahNumber - 1)];
    if (ayahObj && typeof ayahObj.juz === 'number') {
        return ayahObj.juz;
    }
    const found = JUZ_MAP.slice().reverse().find(j => (surahNumber > j.s) || (surahNumber === j.s && ayahNumber >= j.a));
    return found?.j || 1;
};

export const estimateCurrentAyahAndJuz = (
    surahNumber: number,
    currentTime: number,
    duration: number
): { ayahNumber: number; juzNumber: number } => {
    const profile = getSurahTimingProfile(surahNumber);
    if (!profile || profile.cumulativeWeights.length === 0) {
        return { ayahNumber: 1, juzNumber: getJuzForSurahAyah(surahNumber, 1) };
    }

    if (!duration || duration <= 0 || !currentTime || currentTime <= 0) {
        return {
            ayahNumber: 1,
            juzNumber: profile.juzs[0] || getJuzForSurahAyah(surahNumber, 1),
        };
    }

    const ratio = Math.min(0.999999, Math.max(0, currentTime / duration));
    const targetWeight = ratio * profile.totalWeight;

    let low = 0;
    let high = profile.cumulativeWeights.length - 1;
    while (low < high) {
        const mid = (low + high) >> 1;
        if (profile.cumulativeWeights[mid] < targetWeight) {
            low = mid + 1;
        } else {
            high = mid;
        }
    }

    const ayahNumber = low + 1;
    const juzNumber = profile.juzs[low] || getJuzForSurahAyah(surahNumber, ayahNumber);
    return { ayahNumber, juzNumber };
};

export const getAyahTextForSurah = (
    surahNumber: number,
    ayahNumber: number,
    stripSurahBasmalah = false
): string => {
    const surah = (quranData as any)?.surahs?.[surahNumber - 1];
    if (!surah || !Array.isArray(surah.ayahs) || surah.ayahs.length === 0) {
        return '';
    }
    const safeIndex = Math.min(Math.max(0, ayahNumber - 1), surah.ayahs.length - 1);
    const rawText = (surah.ayahs[safeIndex]?.text || '').replace(/^\uFEFF/, '').trim();
    if (stripSurahBasmalah && safeIndex === 0 && surahNumber !== 1 && surahNumber !== 9) {
        return stripBasmalahPrefix(rawText);
    }
    return rawText;
};

const SAJDAH_KEY_SET = new Set(SAJDAH_LOCATIONS.map((loc) => `${loc.s}:${loc.a}`));

export const isSajdahAyah = (surahNumber: number, ayahNumber: number): boolean => {
    if (SAJDAH_KEY_SET.has(`${surahNumber}:${ayahNumber}`)) {
        return true;
    }
    const surah = (quranData as any)?.surahs?.[surahNumber - 1];
    const ayahObj = surah?.ayahs?.[Math.max(0, ayahNumber - 1)];
    return Boolean(ayahObj && ayahObj.sajda !== false && ayahObj.sajda !== undefined);
};
