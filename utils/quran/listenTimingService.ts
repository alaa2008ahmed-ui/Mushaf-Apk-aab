import { RECITERS } from '../../data/listenQuran/listenQuranData';
import { quranData } from './quranData';
import {
    getJuzForSurahAyah,
    normalizeUrl,
    simplifyName,
    stripBasmalahPrefix,
} from './listenQuranUtils';

export type ListenDisplayPhase = 'istiadhah' | 'basmalah' | 'ayah';

export type TimingSource =
    | 'api-exact'
    | 'acoustic-dp'
    | 'acoustic-intro-tajweed'
    | 'tajweed-heuristic';

export interface ListenSyncSnapshot {
    phase: ListenDisplayPhase;
    ayahNumber: number;
    juzNumber: number;
    source: TimingSource;
}

interface RawMp3QuranTimingEntry {
    ayah: number;
    start_time: number;
    end_time: number;
}

interface Mp3QuranReadInfo {
    id: number;
    name: string;
    rewaya: string;
    folder_url: string;
    soar_count: number;
}

export interface TimedSegment {
    phase: ListenDisplayPhase;
    ayahNumber: number; // 1 for istiadhah/basmalah as metadata, 1..N for ayah
    startSec: number;
    endSec: number;
}

interface SurahTimingPlan {
    segments: TimedSegment[];
    apiEndSec: number;
    source: TimingSource;
    validatedDuration?: number;
}

interface IntroAnalysisResult {
    speechStart: number;
    speechEnd?: number;
    pauses: Array<{ time: number; dur: number; strength: number }>;
    decodedDuration: number;
    fullFileAnalyzed: boolean;
}

type ReciterStyle =
    | 'hafs_murattal'
    | 'mojawwad'
    | 'muallim'
    | 'warsh'
    | 'qalon'
    | 'dori'
    | 'shoba'
    | 'other';

const READS_CACHE_KEY = 'mp3quran_timing_reads_v2';
const TIMING_CACHE_PREFIX = 'mp3quran_surah_timing_v2_';
const ACOUSTIC_CACHE_PREFIX = 'listen_acoustic_timing_v1_';
const READS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const memoryReadsPromiseRef: { current: Promise<Mp3QuranReadInfo[]> | null } = { current: null };
const memoryReadsList: { current: Mp3QuranReadInfo[] | null } = { current: null };
const memoryMoshafStyleMap = new Map<number, string>();
const memoryPlanCache = new Map<string, SurahTimingPlan>();
const memoryIntroCache = new Map<string, IntroAnalysisResult>();
const inFlightTrackKeys = new Set<string>();
const failedTrackKeys = new Set<string>();
const listeners = new Set<() => void>();

let globalTimingVersion = 0;

export const getTimingVersion = (): number => globalTimingVersion;

export const subscribeToTimingUpdates = (cb: () => void): (() => void) => {
    listeners.add(cb);
    return () => {
        listeners.delete(cb);
    };
};

const notifyTimingUpdated = () => {
    globalTimingVersion++;
    listeners.forEach((cb) => {
        try {
            cb();
        } catch {}
    });
};

// Known Arabic name aliases between local RECITERS and mp3quran.net/api/v3/ayat_timing/reads
const RECITER_NAME_ALIASES: Record<string, string[]> = {
    'مشاري راشد العفاسي': ['مشاري العفاسي'],
    'عبدالله مطرود': ['عبدالله المطرود'],
    'محمد محمود الطبلاوي': ['محمد الطبلاوي'],
    'علي الحذيفي': ['علي بن عبدالرحمن الحذيفي'],
    'محمد أيوب (حفص)': ['محمد أيوب'],
};

const normalizeReciterBaseName = (name: string): string => {
    return simplifyName(
        name
            .replace(/^(الشيخ|شيخ)\s+/g, '')
            .replace(/\s+(مرتل|مجود|معلم|قالون|ورش|\(حفص\))$/g, '')
            .trim()
    );
};

const detectLocalStyle = (reciterId: string, reciterName: string): ReciterStyle => {
    const low = reciterId.toLowerCase();
    if (low.includes('mojawwad') || reciterName.includes('مجود')) return 'mojawwad';
    if (low.includes('mo-lim') || reciterName.includes('معلم')) return 'muallim';
    if (low.includes('warsh') || reciterName.includes('ورش')) return 'warsh';
    if (low.includes('qalon') || reciterName.includes('قالون')) return 'qalon';
    if (low.includes('aldorai') || low.includes('aldori') || reciterName.includes('دوري')) return 'dori';
    if (low.includes('sho-bah') || reciterName.includes('شعبة')) return 'shoba';
    if (low.includes('ibn-jammaz') || low.includes('ibn-thakwan') || low.includes('albizi')) return 'other';
    return 'hafs_murattal';
};

const detectApiReadStyle = (read: Mp3QuranReadInfo): ReciterStyle => {
    const moshafTitle = memoryMoshafStyleMap.get(read.id) || '';
    const combined = `${read.rewaya || ''} ${moshafTitle}`;
    if (combined.includes('مجود')) return 'mojawwad';
    if (combined.includes('معلم')) return 'muallim';
    if (combined.includes('ورش')) return 'warsh';
    if (combined.includes('قالون')) return 'qalon';
    if (combined.includes('الدوري')) return 'dori';
    if (combined.includes('شعبة')) return 'shoba';
    if (combined.includes('حفص')) return 'hafs_murattal';
    return 'other';
};

const loadTimingReads = async (): Promise<Mp3QuranReadInfo[]> => {
    if (memoryReadsList.current) return memoryReadsList.current;

    try {
        const cached = localStorage.getItem(READS_CACHE_KEY);
        if (cached) {
            const parsed = JSON.parse(cached);
            if (Array.isArray(parsed?.reads) && Date.now() - (parsed.timestamp || 0) < READS_TTL_MS) {
                if (parsed.moshafNames && typeof parsed.moshafNames === 'object') {
                    Object.entries(parsed.moshafNames).forEach(([k, v]) => {
                        if (typeof v === 'string') memoryMoshafStyleMap.set(Number(k), v);
                    });
                }
                memoryReadsList.current = parsed.reads;
                return parsed.reads;
            }
        }
    } catch {}

    if (memoryReadsPromiseRef.current) return memoryReadsPromiseRef.current;

    memoryReadsPromiseRef.current = (async () => {
        try {
            const [readsRes, recitersRes] = await Promise.allSettled([
                fetch('https://www.mp3quran.net/api/v3/ayat_timing/reads'),
                fetch('https://www.mp3quran.net/api/v3/reciters?language=ar'),
            ]);

            if (recitersRes.status === 'fulfilled' && recitersRes.value.ok) {
                const recJson = await recitersRes.value.json();
                if (Array.isArray(recJson?.reciters)) {
                    recJson.reciters.forEach((rec: any) => {
                        if (Array.isArray(rec.moshaf)) {
                            rec.moshaf.forEach((m: any) => {
                                if (m.id && m.name) {
                                    memoryMoshafStyleMap.set(Number(m.id), String(m.name));
                                }
                            });
                        }
                    });
                }
            }

            if (readsRes.status === 'fulfilled' && readsRes.value.ok) {
                const reads: Mp3QuranReadInfo[] = await readsRes.value.json();
                if (Array.isArray(reads) && reads.length > 0) {
                    memoryReadsList.current = reads;
                    try {
                        const moshafNamesObj: Record<number, string> = {};
                        memoryMoshafStyleMap.forEach((v, k) => {
                            moshafNamesObj[k] = v;
                        });
                        localStorage.setItem(
                            READS_CACHE_KEY,
                            JSON.stringify({ reads, moshafNames: moshafNamesObj, timestamp: Date.now() })
                        );
                    } catch {}
                    return reads;
                }
            }
        } catch {}
        return [];
    })();

    const result = await memoryReadsPromiseRef.current;
    memoryReadsPromiseRef.current = null;
    return result;
};

const getCandidateReadIds = (
    reciterId: string,
    reciterName: string,
    reads: Mp3QuranReadInfo[]
): number[] => {
    if (!reads.length) return [];
    const resolvedName = reciterName || RECITERS.find((r) => r.id === reciterId)?.name || '';
    if (!resolvedName) return [];

    const localStyle = detectLocalStyle(reciterId, resolvedName);
    const aliases = [resolvedName, ...(RECITER_NAME_ALIASES[resolvedName] || [])];
    const targetNorms = new Set(aliases.map(normalizeReciterBaseName));

    // Also match by folder_url exact normalized prefix if reciterId already uses cdn.mp3quran.net
    const normReciterUrl = normalizeUrl(reciterId);
    const urlMatches = reads.filter((r) => normalizeUrl(r.folder_url) === normReciterUrl);

    const nameMatches = reads.filter((r) => {
        const rn = normalizeReciterBaseName(r.name);
        return targetNorms.has(rn);
    });

    const pool = Array.from(new Map([...urlMatches, ...nameMatches].map((r) => [r.id, r])).values());
    if (pool.length === 0) return [];

    // Rank candidates: exact URL match -> exact style match -> single-read reciter -> remaining styles
    pool.sort((a, b) => {
        const aUrl = normalizeUrl(a.folder_url) === normReciterUrl ? 0 : 1;
        const bUrl = normalizeUrl(b.folder_url) === normReciterUrl ? 0 : 1;
        if (aUrl !== bUrl) return aUrl - bUrl;

        const aStyleMatch = detectApiReadStyle(a) === localStyle ? 0 : 1;
        const bStyleMatch = detectApiReadStyle(b) === localStyle ? 0 : 1;
        if (aStyleMatch !== bStyleMatch) return aStyleMatch - bStyleMatch;

        return a.id - b.id;
    });

    // If pool has >1 entries and the top entry DOES NOT match localStyle when localStyle is specialized
    // (e.g. Maher Murattal vs Maher Mujawwad read 133), still return it as candidate ONLY if duration verification accepts it!
    return pool.map((r) => r.id);
};

// --- Spoken weight calculation (with Basmalah stripped on Surahs 2-8, 10-114 Ayah 1) ---
export const computeTajweedWeight = (text: string): number => {
    if (!text) return 3.2;
    const baseLetters = (text.match(/[\u0621-\u064A\u0671-\u06D3]/g) || []).length;
    const maddMarks = (text.match(/[\u0653\u0670]/g) || []).length;
    const shaddahMarks = (text.match(/\u0651/g) || []).length;
    const waqfMarks = (text.match(/[\u06D6-\u06DC]/g) || []).length;
    return baseLetters + maddMarks * 1.35 + shaddahMarks * 0.55 + waqfMarks * 1.1 + 3.2;
};

const getSurahAyahWeights = (surahNumber: number): { weights: number[]; total: number; count: number } => {
    const surah = (quranData as any)?.surahs?.[surahNumber - 1];
    if (!surah || !Array.isArray(surah.ayahs) || surah.ayahs.length === 0) {
        return { weights: [10], total: 10, count: 1 };
    }
    const weights: number[] = [];
    let total = 0;
    for (let i = 0; i < surah.ayahs.length; i++) {
        const ayahNum = i + 1;
        let text = (surah.ayahs[i]?.text || '').replace(/^\uFEFF/, '').trim();
        if (ayahNum === 1 && surahNumber !== 1 && surahNumber !== 9) {
            text = stripBasmalahPrefix(text);
        }
        const w = computeTajweedWeight(text);
        weights.push(w);
        total += w;
    }
    return { weights, total, count: surah.ayahs.length };
};

// --- Audio Decoding & Adaptive RMS Valley / Silence Detection ---
const buildSurahMp3Url = (reciterId: string, surahNumber: number): string => {
    const surahFormatted = String(surahNumber).padStart(3, '0');
    const baseUrl = reciterId.endsWith('/') ? reciterId.slice(0, -1) : reciterId;
    return `${baseUrl}/${surahFormatted}.mp3`;
};

const decodeAudioBufferSafe = async (arrayBuffer: ArrayBuffer): Promise<AudioBuffer | null> => {
    if (typeof window === 'undefined') return null;
    try {
        const OfflineCtx =
            window.OfflineAudioContext || (window as any).webkitOfflineAudioContext;
        if (OfflineCtx) {
            const ctx = new OfflineCtx(1, 1, 22050);
            return await ctx.decodeAudioData(arrayBuffer.slice(0));
        }
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
            const ctx = new AudioCtx();
            try {
                return await ctx.decodeAudioData(arrayBuffer.slice(0));
            } finally {
                ctx.close().catch(() => {});
            }
        }
    } catch {}
    return null;
};

const analyzeAudioBuffer = (buffer: AudioBuffer, fullFileAnalyzed: boolean): IntroAnalysisResult | null => {
    const sr = buffer.sampleRate;
    const ch0 = buffer.getChannelData(0);
    const totalSamples = ch0.length;
    const frameSec = 0.02;
    const hop = Math.max(1, Math.round(sr * frameSec));
    const numFrames = Math.floor(totalSamples / hop);
    if (numFrames < 10) return null;

    const rms = new Float32Array(numFrames);
    for (let i = 0; i < numFrames; i++) {
        let sum = 0;
        const start = i * hop;
        // Sample every 2nd sample for speed without sacrificing envelope fidelity
        let count = 0;
        for (let j = 0; j < hop; j += 2) {
            const s = ch0[start + j];
            sum += s * s;
            count++;
        }
        rms[i] = Math.sqrt(sum / Math.max(1, count));
    }

    // 3-frame smoothing
    const sm = new Float32Array(numFrames);
    for (let i = 0; i < numFrames; i++) {
        let acc = 0;
        let c = 0;
        for (let k = -1; k <= 1; k++) {
            const idx = i + k;
            if (idx >= 0 && idx < numFrames) {
                acc += rms[idx];
                c++;
            }
        }
        sm[i] = acc / c;
    }

    const sorted = Array.from(sm).sort((a, b) => a - b);
    const p75 = sorted[Math.floor(sorted.length * 0.75)] || 0;
    const p15 = sorted[Math.floor(sorted.length * 0.15)] || 0;
    if (p75 < 0.0005) return null;

    const thresh = Math.max(0.003, Math.min(p75 * 0.21, p15 * 3.8 + p75 * 0.075));

    let startFrame = 0;
    while (startFrame < numFrames && sm[startFrame] < thresh) startFrame++;
    let endFrame = numFrames - 1;
    while (endFrame > startFrame && sm[endFrame] < thresh) endFrame--;

    const speechStart = startFrame * frameSec;
    const speechEnd = endFrame * frameSec;

    const pauses: Array<{ time: number; dur: number; strength: number }> = [];
    let inSil = false;
    let silStart = 0;

    for (let i = startFrame; i <= endFrame; i++) {
        if (sm[i] < thresh) {
            if (!inSil) {
                inSil = true;
                silStart = i;
            }
        } else if (inSil) {
            const dur = (i - silStart) * frameSec;
            if (dur >= 0.15) {
                let minIdx = silStart;
                let minVal = sm[silStart];
                for (let k = silStart; k < i; k++) {
                    if (sm[k] < minVal) {
                        minVal = sm[k];
                        minIdx = k;
                    }
                }
                const strength = Math.min(1, dur / 0.45) * Math.max(0.2, 1 - minVal / p75);
                pauses.push({ time: minIdx * frameSec, dur, strength });
            }
            inSil = false;
        }
    }

    // Also include softer breath valleys (e.g. reverb-filled recordings) if strong pauses are sparse
    const softThresh = Math.min(p75 * 0.34, thresh * 1.85);
    const winFrames = Math.round(0.22 / frameSec);
    for (let i = startFrame + winFrames; i <= endFrame - winFrames; i++) {
        if (sm[i] < softThresh && sm[i] >= thresh) {
            let isLocalMin = true;
            for (let k = -winFrames; k <= winFrames; k++) {
                if (k !== 0 && sm[i + k] < sm[i]) {
                    isLocalMin = false;
                    break;
                }
            }
            if (isLocalMin) {
                const t = i * frameSec;
                const tooClose = pauses.some((p) => Math.abs(p.time - t) < 0.45);
                if (!tooClose) {
                    pauses.push({ time: t, dur: 0.16, strength: 0.35 * (1 - sm[i] / p75) });
                }
            }
        }
    }

    pauses.sort((a, b) => a.time - b.time);

    return {
        speechStart,
        speechEnd: fullFileAnalyzed ? speechEnd : undefined,
        pauses,
        decodedDuration: buffer.duration,
        fullFileAnalyzed,
    };
};

const fetchAudioForAcousticAnalysis = async (
    url: string,
    allowFullIfSmall: boolean
): Promise<IntroAnalysisResult | null> => {
    // 1. First check offline cache (free full-track analysis!)
    if (typeof caches !== 'undefined') {
        try {
            const cache = await caches.open('quran-audio-cache');
            const cachedResp = await cache.match(url);
            if (cachedResp) {
                const ab = await cachedResp.arrayBuffer();
                const buf = await decodeAudioBufferSafe(ab);
                if (buf) return analyzeAudioBuffer(buf, true);
            }
        } catch {}
    }

    // 2. Fetch first 256 KB via CORS Range request
    try {
        const rangeResp = await fetch(url, {
            headers: { Range: 'bytes=0-262143' },
            mode: 'cors',
        });
        if (!rangeResp.ok && rangeResp.status !== 206) return null;

        const contentRange = rangeResp.headers.get('content-range') || '';
        const totalMatch = contentRange.match(/\/(\d+)$/);
        const totalBytes = totalMatch ? Number(totalMatch[1]) : 0;
        const firstChunk = await rangeResp.arrayBuffer();

        // If full track already downloaded in this single request OR small enough (<= 3.5 MB)
        if (rangeResp.status === 200 || (totalBytes > 0 && firstChunk.byteLength >= totalBytes)) {
            const buf = await decodeAudioBufferSafe(firstChunk);
            return buf ? analyzeAudioBuffer(buf, true) : null;
        }

        if (allowFullIfSmall && totalBytes > 0 && totalBytes <= 3_500_000) {
            try {
                const fullResp = await fetch(url, { mode: 'cors' });
                if (fullResp.ok) {
                    const fullBuf = await fullResp.arrayBuffer();
                    const decoded = await decodeAudioBufferSafe(fullBuf);
                    if (decoded) return analyzeAudioBuffer(decoded, true);
                }
            } catch {}
        }

        // Decode the 256 KB intro slice (~16-30 seconds)
        const introBuf = await decodeAudioBufferSafe(firstChunk);
        return introBuf ? analyzeAudioBuffer(introBuf, false) : null;
    } catch {
        return null;
    }
};

// --- Building Timing Plans ---

const ISTIADHAH_WEIGHT = 28; // أعوذ بالله من الشيطان الرجيم
const BASMALAH_WEIGHT = 23; // بسم الله الرحمن الرحيم

const buildPlanFromApiEntries = (
    surahNumber: number,
    entries: RawMp3QuranTimingEntry[],
    introAudio: IntroAnalysisResult | null
): SurahTimingPlan | null => {
    const sorted = entries
        .filter((e) => Number.isFinite(e.start_time) && Number.isFinite(e.end_time))
        .slice()
        .sort((a, b) => a.ayah - b.ayah);

    const ayahEntries = sorted.filter((e) => e.ayah >= 1);
    if (ayahEntries.length === 0) return null;

    const segments: TimedSegment[] = [];
    const firstAyahStart = Math.max(0, ayahEntries[0].start_time / 1000);
    const firstAyahEnd = Math.max(firstAyahStart + 0.2, ayahEntries[0].end_time / 1000);

    // Special case: e.g. Ibrahim Al-Akhdar S1 where API mistakenly put Istiadhah inside ayah=1 (0..13.19s)
    if (
        surahNumber === 1 &&
        firstAyahStart < 0.8 &&
        firstAyahEnd - firstAyahStart > 8.5 &&
        introAudio
    ) {
        const splitPause = introAudio.pauses.find(
            (p) =>
                p.time > introAudio.speechStart + 1.5 &&
                p.time < firstAyahEnd - 2.0 &&
                p.strength >= 0.35
        );
        if (splitPause) {
            segments.push({
                phase: 'istiadhah',
                ayahNumber: 1,
                startSec: 0,
                endSec: splitPause.time,
            });
            segments.push({
                phase: 'ayah',
                ayahNumber: 1,
                startSec: splitPause.time,
                endSec: firstAyahEnd,
            });
        }
    }

    // Standard intro window [0 .. firstAyahStart] (includes any ayah=0 entry or positive start_time gap)
    if (segments.length === 0 && firstAyahStart >= 1.1) {
        if (surahNumber === 1 || surahNumber === 9) {
            segments.push({
                phase: 'istiadhah',
                ayahNumber: 1,
                startSec: 0,
                endSec: firstAyahStart,
            });
        } else {
            // Surahs 2-8, 10-114: check whether [0..firstAyahStart] has 2 speech bursts (Istiadhah + Basmalah) or 1 (Basmalah)
            const speechStart = introAudio ? introAudio.speechStart : 0;
            const spokenIntro = Math.max(0, firstAyahStart - speechStart);
            const candidateSplit = introAudio?.pauses.find(
                (p) =>
                    p.time >= speechStart + 1.3 &&
                    p.time <= firstAyahStart - 1.3 &&
                    p.dur >= 0.16
            );

            if (candidateSplit) {
                segments.push({
                    phase: 'istiadhah',
                    ayahNumber: 1,
                    startSec: 0,
                    endSec: candidateSplit.time,
                });
                segments.push({
                    phase: 'basmalah',
                    ayahNumber: 1,
                    startSec: candidateSplit.time,
                    endSec: firstAyahStart,
                });
            } else if (!introAudio && spokenIntro >= 5.1) {
                // Before intro audio resolves, split long intro (>= 5.1s) proportionally between Istiadhah & Basmalah
                const splitPoint = firstAyahStart * (ISTIADHAH_WEIGHT / (ISTIADHAH_WEIGHT + BASMALAH_WEIGHT));
                segments.push({
                    phase: 'istiadhah',
                    ayahNumber: 1,
                    startSec: 0,
                    endSec: splitPoint,
                });
                segments.push({
                    phase: 'basmalah',
                    ayahNumber: 1,
                    startSec: splitPoint,
                    endSec: firstAyahStart,
                });
            } else {
                segments.push({
                    phase: 'basmalah',
                    ayahNumber: 1,
                    startSec: 0,
                    endSec: firstAyahStart,
                });
            }
        }
    }

    for (let i = 0; i < ayahEntries.length; i++) {
        const cur = ayahEntries[i];
        const prevAlreadyAddedFirst = i === 0 && segments.some((s) => s.phase === 'ayah' && s.ayahNumber === 1);
        if (prevAlreadyAddedFirst) continue;

        const startSec =
            i === 0 && segments.length === 0
                ? 0
                : Math.max(0, cur.start_time / 1000);
        const nextCur = ayahEntries[i + 1];
        const endSec = nextCur
            ? Math.max(startSec + 0.05, nextCur.start_time / 1000)
            : Math.max(startSec + 0.1, cur.end_time / 1000);

        segments.push({
            phase: 'ayah',
            ayahNumber: cur.ayah,
            startSec,
            endSec,
        });
    }

    const lastEnd = ayahEntries[ayahEntries.length - 1].end_time / 1000;
    return {
        segments,
        apiEndSec: lastEnd,
        source: 'api-exact',
    };
};

// --- Tier 2: Acoustic DP + Intro-Calibrated Tajweed Model ---
interface IntroDetectionChoice {
    introSegments: TimedSegment[];
    ayah1StartSec: number;
}

const detectIntroConfigFromAudio = (
    surahNumber: number,
    totalDuration: number,
    analysis: IntroAnalysisResult
): IntroDetectionChoice => {
    const { weights, total } = getSurahAyahWeights(surahNumber);
    const speechStart = analysis.speechStart;
    const speechEnd =
        analysis.speechEnd && analysis.speechEnd > speechStart + 1.0
            ? analysis.speechEnd
            : totalDuration > speechStart + 1.0
            ? totalDuration
            : analysis.decodedDuration;
    const totalSpoken = Math.max(1.0, speechEnd - speechStart);

    // Filter meaningful pauses in the intro window (first ~16 seconds)
    const introPauses = analysis.pauses.filter(
        (p) => p.time >= speechStart + 1.25 && p.time <= Math.min(speechStart + 16.0, speechEnd - 1.0)
    );

    if (introPauses.length === 0) {
        // Zero pause in intro: reciter started straight into Ayah 1 (no separate Istiadhah/Basmalah pause)
        return { introSegments: [], ayah1StartSec: 0 };
    }

    const firstPause = introPauses[0];
    const burst1Dur = firstPause.time - speechStart;

    if (surahNumber === 1 || surahNumber === 9) {
        // Candidate A: no Istiadhah (burst 1 = Ayah 1)
        const ay1Weight = weights[0];
        const remWeight = Math.max(1, total - ay1Weight);
        const remTimeA = Math.max(0.5, totalSpoken - burst1Dur);
        const paceA1 = burst1Dur / ay1Weight;
        const paceRestA = remTimeA / remWeight;
        const mismatchA = Math.abs(Math.log(Math.max(0.1, paceA1 / paceRestA)));

        // Candidate B: burst 1 = Istiadhah, burst 2+ = Ayah 1..N
        const paceIst = burst1Dur / ISTIADHAH_WEIGHT;
        const paceRestB = remTimeA / total;
        const mismatchB =
            burst1Dur >= 1.25 && burst1Dur <= 9.0
                ? Math.abs(Math.log(Math.max(0.1, paceIst / paceRestB)))
                : 99;

        // Slight prior toward Istiadhah if burst1 fits typical Istiadhah (1.8s - 7.5s) & mismatch is favorable
        if (mismatchB < mismatchA * 0.92 && burst1Dur >= 1.4 && burst1Dur <= 8.5) {
            return {
                introSegments: [
                    { phase: 'istiadhah', ayahNumber: 1, startSec: 0, endSec: firstPause.time },
                ],
                ayah1StartSec: firstPause.time,
            };
        }
        return { introSegments: [], ayah1StartSec: 0 };
    }

    // Surahs 2..8, 10..114: evaluate 3 options:
    // 1. None (straight to Ayah 1)
    // 2. Basmalah only (burst1 = Basmalah)
    // 3. Istiadhah + Basmalah (burst1 = Istiadhah, burst2 = Basmalah — OR single merged ~5-11s intro burst before Ayah 1)
    const ay1Weight = weights[0];
    const remWeightAfterAy1 = Math.max(1, total - ay1Weight);

    const scorePaceRatio = (dIntro: number, wIntro: number, dRest: number, wRest: number) => {
        if (dIntro < 1.1 || dRest < 0.8) return 99;
        const p1 = dIntro / wIntro;
        const p2 = dRest / wRest;
        if (p1 < 0.05 || p1 > 0.85 || p2 < 0.05 || p2 > 0.85) return 50;
        return Math.abs(Math.log(p1 / p2));
    };

    const errNone = scorePaceRatio(burst1Dur, ay1Weight, totalSpoken - burst1Dur, remWeightAfterAy1);
    const errBasmalah = scorePaceRatio(burst1Dur, BASMALAH_WEIGHT, totalSpoken - burst1Dur, total);

    let errIstBasm = 99;
    let secondPauseTime = 0;
    if (introPauses.length >= 2) {
        const p2 = introPauses[1];
        const burst2Dur = p2.time - firstPause.time;
        if (burst1Dur >= 1.2 && burst1Dur <= 8.0 && burst2Dur >= 1.2 && burst2Dur <= 8.0) {
            const e1 = scorePaceRatio(
                burst1Dur,
                ISTIADHAH_WEIGHT,
                totalSpoken - (p2.time - speechStart),
                total
            );
            const e2 = scorePaceRatio(
                burst2Dur,
                BASMALAH_WEIGHT,
                totalSpoken - (p2.time - speechStart),
                total
            );
            errIstBasm = (e1 + e2) * 0.55;
            secondPauseTime = p2.time;
        }
    }

    // Also check if a single pause between 4.8s..12s represents merged Istiadhah + Basmalah (like Islam S112 ~10s)
    const errMergedIstBasm =
        burst1Dur >= 4.8 && burst1Dur <= 12.5
            ? scorePaceRatio(
                  burst1Dur,
                  ISTIADHAH_WEIGHT + BASMALAH_WEIGHT,
                  totalSpoken - burst1Dur,
                  total
              )
            : 99;

    // Give a small natural prior to Basmalah/Ist+Basm over None for Surahs 2..114 when burst1 matches Basmalah well
    const adjNone = errNone + 0.14;
    const adjBasm = errBasmalah;
    const adjIstBasm = errIstBasm;
    const adjMerged = errMergedIstBasm + 0.06;

    const best = Math.min(adjNone, adjBasm, adjIstBasm, adjMerged);

    if (best === adjIstBasm && secondPauseTime > 0) {
        return {
            introSegments: [
                { phase: 'istiadhah', ayahNumber: 1, startSec: 0, endSec: firstPause.time },
                { phase: 'basmalah', ayahNumber: 1, startSec: firstPause.time, endSec: secondPauseTime },
            ],
            ayah1StartSec: secondPauseTime,
        };
    }
    if (best === adjMerged) {
        const split = speechStart + burst1Dur * (ISTIADHAH_WEIGHT / (ISTIADHAH_WEIGHT + BASMALAH_WEIGHT));
        return {
            introSegments: [
                { phase: 'istiadhah', ayahNumber: 1, startSec: 0, endSec: split },
                { phase: 'basmalah', ayahNumber: 1, startSec: split, endSec: firstPause.time },
            ],
            ayah1StartSec: firstPause.time,
        };
    }
    if (best === adjBasm) {
        return {
            introSegments: [
                { phase: 'basmalah', ayahNumber: 1, startSec: 0, endSec: firstPause.time },
            ],
            ayah1StartSec: firstPause.time,
        };
    }
    return { introSegments: [], ayah1StartSec: 0 };
};

const buildAcousticPlan = (
    surahNumber: number,
    duration: number,
    analysis: IntroAnalysisResult
): SurahTimingPlan => {
    const effectiveEnd =
        analysis.speechEnd && analysis.speechEnd > 1.0
            ? analysis.speechEnd
            : duration > 0
            ? duration
            : analysis.decodedDuration;

    const { introSegments, ayah1StartSec } = detectIntroConfigFromAudio(
        surahNumber,
        effectiveEnd,
        analysis
    );

    const { weights, total, count } = getSurahAyahWeights(surahNumber);
    const verseStart = ayah1StartSec > 0 ? ayah1StartSec : Math.min(analysis.speechStart, Math.max(0, effectiveEnd * 0.1));
    const verseSpan = Math.max(0.5, effectiveEnd - verseStart);

    // Expected cumulative end timestamps for ayahs 1..count
    const expectedEnds: number[] = [];
    let cumW = 0;
    for (let i = 0; i < count; i++) {
        cumW += weights[i];
        expectedEnds.push(verseStart + (cumW / total) * verseSpan);
    }

    const segments: TimedSegment[] = [...introSegments];

    if (analysis.fullFileAnalyzed && count > 1) {
        // Snap each verse boundary i (between ayah i+1 and i+2) to real acoustic pauses cleanly while keeping monotonic progression
        const candidatePauses = analysis.pauses.filter(
            (p) => p.time > verseStart + 0.5 && p.time < effectiveEnd - 0.5
        );
        const snappedBoundaries: Array<number | null> = new Array(count).fill(null);
        snappedBoundaries[count - 1] = effectiveEnd;

        let lastUsedPauseIdx = -1;
        let lastAnchoredTime = verseStart;

        for (let i = 0; i < count - 1; i++) {
            const expT = expectedEnds[i];
            const ayahExpectedDur = (weights[i] / total) * verseSpan;
            const tol = Math.max(1.2, Math.min(6.0, ayahExpectedDur * 0.52 + 0.8));

            let bestIdx = -1;
            let bestScore = Infinity;

            for (let j = lastUsedPauseIdx + 1; j < candidatePauses.length; j++) {
                const p = candidatePauses[j];
                if (p.time <= lastAnchoredTime + 0.45) continue;
                const diff = Math.abs(p.time - expT);
                if (diff <= tol) {
                    // Prefer strong silence dips close to expected position
                    const score = diff - p.strength * 0.7;
                    if (score < bestScore) {
                        bestScore = score;
                        bestIdx = j;
                    }
                } else if (p.time > expT + tol) {
                    break;
                }
            }

            if (bestIdx !== -1) {
                snappedBoundaries[i] = candidatePauses[bestIdx].time;
                lastUsedPauseIdx = bestIdx;
                lastAnchoredTime = candidatePauses[bestIdx].time;
            }
        }

        // Fill any unsnapped boundaries by weight-proportional interpolation between nearest anchored boundaries
        const resolvedBoundaries = new Array<number>(count);
        let prevAnchorIdx = -1;
        let prevAnchorTime = verseStart;

        for (let i = 0; i < count; i++) {
            if (snappedBoundaries[i] !== null) {
                const nextAnchorTime = snappedBoundaries[i]!;
                // Interpolate [prevAnchorIdx + 1 .. i] inside [prevAnchorTime .. nextAnchorTime]
                let subWeightTotal = 0;
                for (let k = prevAnchorIdx + 1; k <= i; k++) subWeightTotal += weights[k];
                let subRunning = 0;
                for (let k = prevAnchorIdx + 1; k <= i; k++) {
                    subRunning += weights[k];
                    resolvedBoundaries[k] =
                        k === i
                            ? nextAnchorTime
                            : prevAnchorTime + (subRunning / subWeightTotal) * (nextAnchorTime - prevAnchorTime);
                }
                prevAnchorIdx = i;
                prevAnchorTime = nextAnchorTime;
            }
        }

        let curStart = ayah1StartSec > 0 ? ayah1StartSec : 0;
        for (let i = 0; i < count; i++) {
            const endSec = Math.max(curStart + 0.05, resolvedBoundaries[i]);
            segments.push({
                phase: 'ayah',
                ayahNumber: i + 1,
                startSec: curStart,
                endSec,
            });
            curStart = endSec;
        }

        return {
            segments,
            apiEndSec: effectiveEnd,
            source: 'acoustic-dp',
            validatedDuration: duration > 0 ? duration : effectiveEnd,
        };
    }

    // Large file (256 KB intro analyzed only): intro is exact, remaining ayahs use Tajweed weights scaled across [verseStart..effectiveEnd]
    let curStart = ayah1StartSec > 0 ? ayah1StartSec : 0;
    for (let i = 0; i < count; i++) {
        const endSec = expectedEnds[i];
        segments.push({
            phase: 'ayah',
            ayahNumber: i + 1,
            startSec: curStart,
            endSec: Math.max(curStart + 0.05, endSec),
        });
        curStart = endSec;
    }

    return {
        segments,
        apiEndSec: effectiveEnd,
        source: 'acoustic-intro-tajweed',
        validatedDuration: duration > 0 ? duration : undefined,
    };
};

// --- Lookup & Synchronous Resolution ---
const getTrackCacheKey = (reciterId: string, surahNumber: number): string =>
    `${normalizeUrl(reciterId)}|${surahNumber}`;

const resolveSegmentAtTime = (
    segments: TimedSegment[],
    surahNumber: number,
    currentTime: number,
    source: TimingSource
): ListenSyncSnapshot => {
    if (!segments.length) {
        return {
            phase: 'ayah',
            ayahNumber: 1,
            juzNumber: getJuzForSurahAyah(surahNumber, 1),
            source,
        };
    }

    const t = Math.max(0, currentTime);
    if (t <= segments[0].startSec) {
        const first = segments[0];
        return {
            phase: first.phase,
            ayahNumber: first.ayahNumber,
            juzNumber: getJuzForSurahAyah(surahNumber, first.ayahNumber),
            source,
        };
    }

    // Binary search by startSec
    let low = 0;
    let high = segments.length - 1;
    while (low < high) {
        const mid = (low + high + 1) >> 1;
        if (segments[mid].startSec <= t) {
            low = mid;
        } else {
            high = mid - 1;
        }
    }

    const matched = segments[low];
    return {
        phase: matched.phase,
        ayahNumber: matched.ayahNumber,
        juzNumber: getJuzForSurahAyah(surahNumber, matched.ayahNumber),
        source,
    };
};

const heuristicSync = (surahNumber: number, currentTime: number, duration: number): ListenSyncSnapshot => {
    const { weights, total, count } = getSurahAyahWeights(surahNumber);
    if (!duration || duration <= 0 || !currentTime || currentTime <= 0) {
        return {
            phase: 'ayah',
            ayahNumber: 1,
            juzNumber: getJuzForSurahAyah(surahNumber, 1),
            source: 'tajweed-heuristic',
        };
    }
    const ratio = Math.min(0.999999, Math.max(0, currentTime / duration));
    const targetWeight = ratio * total;
    let acc = 0;
    let ayahNumber = 1;
    for (let i = 0; i < count; i++) {
        acc += weights[i];
        if (acc >= targetWeight) {
            ayahNumber = i + 1;
            break;
        }
    }
    return {
        phase: 'ayah',
        ayahNumber,
        juzNumber: getJuzForSurahAyah(surahNumber, ayahNumber),
        source: 'tajweed-heuristic',
    };
};

export const resolveTimingForTime = (
    reciterId: string,
    surahNumber: number,
    currentTime: number,
    duration: number
): ListenSyncSnapshot => {
    const key = getTrackCacheKey(reciterId, surahNumber);
    const plan = memoryPlanCache.get(key);

    if (plan && plan.segments.length > 0) {
        // Validate API duration against actual audio duration if not already checked
        const durMismatch =
            duration > 3 &&
            plan.source === 'api-exact' &&
            plan.apiEndSec > 3 &&
            Math.abs(duration - plan.apiEndSec) > Math.max(6.0, duration * 0.14);

        if (!durMismatch) {
            // For acoustic-intro-tajweed, re-scale non-intro verses dynamically if duration arrived later
            return resolveSegmentAtTime(plan.segments, surahNumber, currentTime, plan.source);
        }
    }

    return heuristicSync(surahNumber, currentTime, duration);
};

// --- Background Prefetcher (Tier 1 + Tier 2) ---
export const prefetchSurahTiming = async (
    reciterId: string,
    reciterName: string,
    surahNumber: number,
    duration: number
): Promise<void> => {
    if (!reciterId || !surahNumber) return;
    const key = getTrackCacheKey(reciterId, surahNumber);

    const existing = memoryPlanCache.get(key);
    if (existing) {
        if (
            existing.source === 'acoustic-intro-tajweed' &&
            duration > 0 &&
            !existing.validatedDuration
        ) {
            const cachedIntro = memoryIntroCache.get(key);
            if (cachedIntro) {
                const updatedPlan = buildAcousticPlan(surahNumber, duration, cachedIntro);
                memoryPlanCache.set(key, updatedPlan);
                notifyTimingUpdated();
                return;
            }
        } else if (
            existing.source === 'api-exact' &&
            duration > 3 &&
            existing.apiEndSec > 3 &&
            Math.abs(duration - existing.apiEndSec) > Math.max(6.0, duration * 0.14)
        ) {
            // Mismatched duration on previously cached API plan; fall through to re-resolve / fallback
        } else {
            return;
        }
    }

    if (inFlightTrackKeys.has(key) || failedTrackKeys.has(key)) return;
    inFlightTrackKeys.add(key);

    try {
        const mp3Url = buildSurahMp3Url(reciterId, surahNumber);
        const reads = await loadTimingReads();
        const candidateIds = getCandidateReadIds(reciterId, reciterName, reads);

        // Tier 1: Try MP3Quran exact ayat_timing API
        for (const readId of candidateIds) {
            const storageKey = `${TIMING_CACHE_PREFIX}${readId}_${surahNumber}`;
            let entries: RawMp3QuranTimingEntry[] | null = null;

            try {
                const cachedRaw = localStorage.getItem(storageKey);
                if (cachedRaw) {
                    const parsed = JSON.parse(cachedRaw);
                    if (Array.isArray(parsed) && parsed.length > 0) entries = parsed;
                }
            } catch {}

            if (!entries) {
                try {
                    const resp = await fetch(
                        `https://www.mp3quran.net/api/v3/ayat_timing?surah=${surahNumber}&read=${readId}`
                    );
                    if (resp.ok) {
                        const json = await resp.json();
                        if (Array.isArray(json) && json.length > 0) {
                            entries = json;
                            try {
                                localStorage.setItem(storageKey, JSON.stringify(entries));
                            } catch {}
                        }
                    }
                } catch {}
            }

            if (!entries || entries.length === 0) continue;

            const ayahEntries = entries.filter((e) => e.ayah >= 1);
            if (ayahEntries.length === 0) continue;
            const lastEndSec = ayahEntries[ayahEntries.length - 1].end_time / 1000;

            // Validate against actual audio duration if available
            if (
                duration > 3 &&
                lastEndSec > 3 &&
                Math.abs(duration - lastEndSec) > Math.max(5.5, duration * 0.12)
            ) {
                continue;
            }

            // Publish immediate API plan first (0 additional latency)
            const initialPlan = buildPlanFromApiEntries(surahNumber, entries, null);
            if (initialPlan) {
                memoryPlanCache.set(key, initialPlan);
                notifyTimingUpdated();

                // Check if intro split analysis (Istiadhah vs Basmalah) is needed for Surahs 2..114 or S1 folded intro
                const firstStart = Math.max(0, ayahEntries[0].start_time / 1000);
                const firstDur = Math.max(0, ayahEntries[0].end_time / 1000 - firstStart);
                const needsIntroCheck =
                    (surahNumber !== 1 && surahNumber !== 9 && firstStart >= 3.0) ||
                    (surahNumber === 1 && firstStart < 0.8 && firstDur > 8.5);

                if (needsIntroCheck) {
                    const introAnalysis =
                        memoryIntroCache.get(key) ||
                        (await fetchAudioForAcousticAnalysis(mp3Url, false));
                    if (introAnalysis) {
                        memoryIntroCache.set(key, introAnalysis);
                        const refinedPlan = buildPlanFromApiEntries(surahNumber, entries, introAnalysis);
                        if (refinedPlan) {
                            memoryPlanCache.set(key, refinedPlan);
                            notifyTimingUpdated();
                        }
                    }
                }
                return;
            }
        }

        // Tier 2: Check local acoustic cache or run Web Audio RMS/DP alignment
        const acousticCacheKey = `${ACOUSTIC_CACHE_PREFIX}${key}`;
        try {
            const cachedAcoustic = localStorage.getItem(acousticCacheKey);
            if (cachedAcoustic) {
                const parsed: SurahTimingPlan = JSON.parse(cachedAcoustic);
                if (
                    parsed &&
                    Array.isArray(parsed.segments) &&
                    parsed.segments.length > 0 &&
                    (duration <= 0 ||
                        !parsed.apiEndSec ||
                        Math.abs(duration - parsed.apiEndSec) <= Math.max(5.0, duration * 0.1))
                ) {
                    memoryPlanCache.set(key, parsed);
                    notifyTimingUpdated();
                    return;
                }
            }
        } catch {}

        const analysis =
            memoryIntroCache.get(key) || (await fetchAudioForAcousticAnalysis(mp3Url, true));
        if (analysis) {
            memoryIntroCache.set(key, analysis);
            const plan = buildAcousticPlan(surahNumber, duration, analysis);
            memoryPlanCache.set(key, plan);
            if (plan.source === 'acoustic-dp' || duration > 0) {
                try {
                    localStorage.setItem(acousticCacheKey, JSON.stringify(plan));
                } catch {}
            }
            notifyTimingUpdated();
        }
    } catch {
        failedTrackKeys.add(key);
    } finally {
        inFlightTrackKeys.delete(key);
    }
};
