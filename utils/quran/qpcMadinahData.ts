/// <reference types="vite/client" />

export interface QpcLineLayout {
    l: number;
    t: 's' | 'b' | 'a';
    c: 0 | 1;
    s?: number;
    fw?: number;
    lw?: number;
}

export interface QpcWordEntry {
    id: number;
    surah: number;
    ayah: number;
    word: number;
    text: string;
    isEnd: boolean;
}

export interface QpcMadinahStore {
    pages: QpcLineLayout[][];
    wordsById: Array<QpcWordEntry | undefined>;
    ayahWordCountArr: Uint16Array;
    surahStartPages: number[];
}

const TOTAL_PAGES = 604;

// Standard Madinah Mushaf Juz start pages (Juz 1..30)
const JUZ_START_PAGES = [
    1, 22, 42, 62, 82, 102, 121, 142, 162, 182,
    201, 222, 242, 262, 282, 302, 322, 342, 362, 382,
    402, 422, 442, 462, 482, 502, 522, 542, 562, 582,
];

// Eager Vite URL map for all 604 local Madinah Mushaf fonts (inlines static URLs, zero stub JS chunk fetches)
const fontUrls = import.meta.glob<string>('/data/fonts/*.woff2', {
    query: '?url',
    import: 'default',
    eager: true,
});

// Pre-index page -> URL map in O(1) lookup (handles both pN.woff2 and pN-1.woff2)
const pageFontUrlMap = new Map<number, string>();
for (const [key, url] of Object.entries(fontUrls)) {
    const exactMatch = key.match(/\/p(\d+)\.woff2$/);
    if (exactMatch) {
        const pageNum = Number(exactMatch[1]);
        if (pageNum >= 1 && pageNum <= TOTAL_PAGES) {
            pageFontUrlMap.set(pageNum, url);
        }
        continue;
    }
    const suffixedMatch = key.match(/\/p(\d+)-\d+\.woff2$/);
    if (suffixedMatch) {
        const pageNum = Number(suffixedMatch[1]);
        if (pageNum >= 1 && pageNum <= TOTAL_PAGES && !pageFontUrlMap.has(pageNum)) {
            pageFontUrlMap.set(pageNum, url);
        }
    }
}

export const getPageFontUrl = (pageNumber: number): string | undefined => {
    const safePage = Math.max(1, Math.min(TOTAL_PAGES, pageNumber));
    return pageFontUrlMap.get(safePage);
};

export const getPageFontLoader = (pageNumber: number): (() => Promise<string>) | undefined => {
    const url = getPageFontUrl(pageNumber);
    return url ? () => Promise.resolve(url) : undefined;
};

let cachedStore: QpcMadinahStore | null = null;
let storePromise: Promise<QpcMadinahStore> | null = null;

const loadedFonts = new Set<number>();
const fontLoadPromises = new Map<number, Promise<void>>();
let idlePreloadStarted = false;

const getDataBasePrefix = (): string => {
    if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
        return '';
    }
    return '/';
};

export const getMadinahPageFontFamily = (pageNumber: number): string => {
    const safePage = Math.max(1, Math.min(TOTAL_PAGES, pageNumber));
    return `QPC_Page_${safePage}`;
};

export const isMadinahPageFontLoadedSync = (pageNumber: number): boolean => {
    const safePage = Math.max(1, Math.min(TOTAL_PAGES, pageNumber));
    return loadedFonts.has(safePage);
};

export const getAyahWordCount = (
    store: QpcMadinahStore | null | undefined,
    surah: number,
    ayah: number
): number => {
    if (!store || surah < 1 || surah > 114 || ayah < 1 || ayah >= 512) return 1;
    return store.ayahWordCountArr[(surah << 9) | ayah] || 1;
};

const MAX_ACTIVE_FONT_LOADS = 4;
let activeFontLoadCount = 0;

interface QueuedFontTask {
    priority: number; // 0 = high (active page), 1 = low (background preload)
    run: () => void;
}

const pendingFontQueue: QueuedFontTask[] = [];

const pumpFontQueue = () => {
    while (activeFontLoadCount < MAX_ACTIVE_FONT_LOADS && pendingFontQueue.length > 0) {
        const next = pendingFontQueue.shift();
        if (!next) break;
        activeFontLoadCount++;
        next.run();
    }
};

const enqueueFontSlot = <T>(isBackground: boolean, fn: () => Promise<T>): Promise<T> => {
    const priority = isBackground ? 1 : 0;
    return new Promise<T>((resolve, reject) => {
        const execute = () => {
            fn()
                .then(resolve, reject)
                .finally(() => {
                    activeFontLoadCount = Math.max(0, activeFontLoadCount - 1);
                    pumpFontQueue();
                });
        };

        if (activeFontLoadCount < MAX_ACTIVE_FONT_LOADS && pendingFontQueue.length === 0) {
            activeFontLoadCount++;
            execute();
            return;
        }

        const task: QueuedFontTask = { priority, run: execute };
        if (priority === 0) {
            const firstLowIdx = pendingFontQueue.findIndex((item) => item.priority > 0);
            if (firstLowIdx === -1) {
                pendingFontQueue.push(task);
            } else {
                pendingFontQueue.splice(firstLowIdx, 0, task);
            }
        } else {
            pendingFontQueue.push(task);
        }
        pumpFontQueue();
    });
};

const sleepMs = (ms: number): Promise<void> =>
    new Promise((resolve) => setTimeout(resolve, ms));

const isDocumentFontAlreadyLoaded = (fontFamily: string): boolean => {
    if (typeof document === 'undefined' || !document.fonts) return false;
    try {
        for (const face of document.fonts) {
            const normalizedFamily = face.family.replace(/^['"]+|['"]+$/g, '');
            if (normalizedFamily === fontFamily && face.status === 'loaded') {
                return true;
            }
        }
    } catch {}
    return false;
};

const fetchFontBuffer = async (fontUrl: string): Promise<ArrayBuffer> => {
    const candidates = [fontUrl];
    if (fontUrl.startsWith('/')) {
        candidates.push(fontUrl.slice(1));
    }
    let lastError: unknown = null;
    for (const candidate of candidates) {
        try {
            const response = await fetch(candidate, { cache: 'force-cache' });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status} while fetching QPC font`);
            }
            const buffer = await response.arrayBuffer();
            if (buffer.byteLength > 0) {
                return buffer;
            }
        } catch (err) {
            lastError = err;
        }
    }
    throw lastError ?? new Error('Unable to fetch QPC font buffer');
};

const loadSingleFontAttempt = async (
    fontFamily: string,
    fontUrl: string,
    useFetchFallback: boolean
): Promise<FontFace> => {
    if (useFetchFallback && typeof fetch === 'function') {
        const buffer = await fetchFontBuffer(fontUrl);
        const fontFace = new FontFace(fontFamily, buffer);
        return await fontFace.load();
    }

    const fontFace = new FontFace(fontFamily, `url("${fontUrl}")`);
    return await fontFace.load();
};

export interface LoadMadinahFontOptions {
    background?: boolean;
}

export const loadMadinahPageFont = (
    pageNumber: number,
    options?: LoadMadinahFontOptions
): Promise<void> => {
    const safePage = Math.max(1, Math.min(TOTAL_PAGES, pageNumber));
    if (loadedFonts.has(safePage)) return Promise.resolve();

    const fontFamily = getMadinahPageFontFamily(safePage);
    if (isDocumentFontAlreadyLoaded(fontFamily)) {
        loadedFonts.add(safePage);
        return Promise.resolve();
    }

    const existingPromise = fontLoadPromises.get(safePage);
    if (existingPromise) return existingPromise;

    const isBackground = Boolean(options?.background);

    const p = (async () => {
        try {
            if (typeof document === 'undefined' || typeof FontFace === 'undefined') {
                return;
            }
            const fontUrl = getPageFontUrl(safePage);
            if (!fontUrl) {
                throw new Error(`No local QPC font found for page ${safePage}`);
            }

            const maxAttempts = isBackground ? 2 : 3;
            let lastErr: unknown = null;

            for (let attempt = 0; attempt < maxAttempts; attempt++) {
                if (attempt > 0) {
                    await sleepMs(attempt === 1 ? 150 : 500);
                }
                try {
                    const useFetchFallback = attempt >= 1;
                    const loadedFace = await enqueueFontSlot(isBackground, () =>
                        loadSingleFontAttempt(fontFamily, fontUrl, useFetchFallback)
                    );
                    document.fonts.add(loadedFace);
                    loadedFonts.add(safePage);
                    return;
                } catch (err) {
                    lastErr = err;
                }
            }

            if (!isBackground && lastErr) {
                console.warn(`Unable to load QPC font for page ${safePage} after retries:`, lastErr);
            }
        } catch (err) {
            if (!isBackground) {
                console.warn(`Unable to load QPC font for page ${safePage}:`, err);
            }
        } finally {
            fontLoadPromises.delete(safePage);
        }
    })();

    fontLoadPromises.set(safePage, p);
    return p;
};

export const preloadAdjacentMadinahFonts = (centerPage: number): void => {
    const offsets = [-1, 1, -2, 2];
    for (const offset of offsets) {
        const target = centerPage + offset;
        if (target >= 1 && target <= TOTAL_PAGES) {
            void loadMadinahPageFont(target, { background: true });
        }
    }
};

export const preloadMadinahPagesForInput = (inputDigits: string): void => {
    if (!inputDigits) return;
    const exact = parseInt(inputDigits, 10);
    if (!Number.isFinite(exact) || exact < 1) return;

    const toPreload = new Set<number>();
    if (exact <= TOTAL_PAGES) {
        toPreload.add(exact);
        if (exact > 1) toPreload.add(exact - 1);
        if (exact < TOTAL_PAGES) toPreload.add(exact + 1);
    }

    // Speculatively warm likely 2-digit/3-digit completion targets (capped to avoid request bursts)
    if (inputDigits.length === 2) {
        const tensBase = exact * 10;
        for (let d = 0; d <= 9 && toPreload.size < 8; d++) {
            const candidate = tensBase + d;
            if (candidate >= 1 && candidate <= TOTAL_PAGES) {
                toPreload.add(candidate);
            }
        }
    } else if (inputDigits.length === 1 && exact <= 6) {
        const hundredsBase = exact * 100;
        if (hundredsBase <= TOTAL_PAGES) toPreload.add(hundredsBase);
        if (hundredsBase + 4 <= TOTAL_PAGES) toPreload.add(hundredsBase + 4);
    }

    toPreload.forEach((p) => {
        if (!loadedFonts.has(p)) {
            void loadMadinahPageFont(p, { background: true });
        }
    });
};

export const preloadMadinahPagesIdle = (pages: number[], batchSize = 2): void => {
    if (typeof window === 'undefined') return;
    const safeBatchSize = Math.max(1, Math.min(3, batchSize));
    const queue: number[] = [];
    const seen = new Set<number>();
    for (let i = 0; i < pages.length; i++) {
        const p = Math.max(1, Math.min(TOTAL_PAGES, pages[i]));
        if (!loadedFonts.has(p) && !seen.has(p)) {
            seen.add(p);
            queue.push(p);
        }
    }
    if (queue.length === 0) return;

    let idx = 0;
    const scheduleNext = (delayMs: number) => {
        if (idx >= queue.length) return;
        const ric = (window as any).requestIdleCallback;
        if (typeof ric === 'function') {
            window.setTimeout(() => {
                ric(() => step(), { timeout: 600 });
            }, delayMs);
        } else {
            window.setTimeout(step, delayMs);
        }
    };

    const step = () => {
        if (idx >= queue.length) return;
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
            scheduleNext(1000);
            return;
        }

        const end = Math.min(queue.length, idx + safeBatchSize);
        const batch: Promise<void>[] = [];
        for (; idx < end; idx++) {
            const p = queue[idx];
            if (!loadedFonts.has(p)) {
                batch.push(loadMadinahPageFont(p, { background: true }));
            }
        }
        Promise.all(batch).finally(() => {
            if (idx < queue.length) {
                scheduleNext(90);
            }
        });
    };

    scheduleNext(150);
};

const SHARED_STORE_KEY = '__alMushafQpcMadinahStore';
const SHARED_PROMISE_KEY = '__alMushafQpcMadinahStorePromise';

const readSharedQpcStore = (): QpcMadinahStore | null => {
    if (typeof window === 'undefined') return null;
    try {
        const own = (window as any)[SHARED_STORE_KEY] as QpcMadinahStore | undefined;
        if (own && own.pages && own.pages.length > 0 && own.wordsById) {
            return own;
        }
    } catch {}
    try {
        if (window.parent && window.parent !== window) {
            const parentStore = (window.parent as any)[SHARED_STORE_KEY] as QpcMadinahStore | undefined;
            if (parentStore && parentStore.pages && parentStore.pages.length > 0 && parentStore.wordsById) {
                return parentStore;
            }
        }
    } catch {}
    return null;
};

const readParentSharedPromise = (): Promise<QpcMadinahStore> | null => {
    if (typeof window === 'undefined') return null;
    try {
        if (window.parent && window.parent !== window) {
            const p = (window.parent as any)[SHARED_PROMISE_KEY] as Promise<QpcMadinahStore> | undefined;
            if (p && typeof p.then === 'function') {
                return p;
            }
        }
    } catch {}
    return null;
};

export const getQpcMadinahDataSync = (): QpcMadinahStore | null => {
    if (cachedStore) return cachedStore;
    const shared = readSharedQpcStore();
    if (shared) {
        cachedStore = shared;
        return cachedStore;
    }
    return null;
};

export const loadQpcMadinahData = (): Promise<QpcMadinahStore> => {
    const syncStore = getQpcMadinahDataSync();
    if (syncStore) return Promise.resolve(syncStore);
    if (storePromise) return storePromise;

    const parentPromise = readParentSharedPromise();
    if (parentPromise) {
        storePromise = Promise.resolve(parentPromise)
            .then((store) => {
                if (store && store.pages && store.pages.length > 0) {
                    cachedStore = store;
                    try {
                        (window as any)[SHARED_STORE_KEY] = store;
                    } catch {}
                    return store;
                }
                throw new Error('Invalid parent QPC Madinah store');
            })
            .catch(() => {
                storePromise = null;
                return loadQpcMadinahDataLocal();
            });
        return storePromise;
    }

    return loadQpcMadinahDataLocal();
};

const loadQpcMadinahDataLocal = (): Promise<QpcMadinahStore> => {
    if (cachedStore) return Promise.resolve(cachedStore);
    if (storePromise) return storePromise;

    const prefix = getDataBasePrefix();

    const task = (async () => {
        const [pagesRes, wbwRes] = await Promise.all([
            fetch(`${prefix}data/qpc-v1-15-lines.json`),
            fetch(`${prefix}data/qpc-v1-glyph-codes-wbw.json`),
        ]);

        if (!pagesRes.ok) {
            throw new Error(`Failed to load qpc-v1-15-lines.json (${pagesRes.status})`);
        }
        if (!wbwRes.ok) {
            throw new Error(`Failed to load qpc-v1-glyph-codes-wbw.json (${wbwRes.status})`);
        }

        const [pagesData, wbwRaw] = await Promise.all([
            pagesRes.json() as Promise<QpcLineLayout[][]>,
            wbwRes.json() as Promise<Record<string, any>>,
        ]);

        let maxId = 0;
        for (const key in wbwRaw) {
            const id = Number(wbwRaw[key].id);
            if (id > maxId) maxId = id;
        }

        const wordsById: Array<QpcWordEntry | undefined> = new Array(maxId + 1);
        for (const key in wbwRaw) {
            const item = wbwRaw[key];
            const id = Number(item.id);
            wordsById[id] = {
                id,
                surah: Number(item.surah),
                ayah: Number(item.ayah),
                word: Number(item.word),
                text: String(item.text ?? item.code_v1 ?? ''),
                isEnd: false,
            };
        }

        const ayahWordCountArr = new Uint16Array(115 * 512);
        for (let id = 1; id <= maxId; id++) {
            const curr = wordsById[id];
            if (!curr) continue;
            const next = id < maxId ? wordsById[id + 1] : undefined;
            const isEnd = !next || next.surah !== curr.surah || next.ayah !== curr.ayah;
            curr.isEnd = isEnd;
            if (!isEnd) {
                ayahWordCountArr[(curr.surah << 9) | curr.ayah]++;
            }
        }

        const surahStartPages: number[] = [];
        for (let pIdx = 0; pIdx < pagesData.length; pIdx++) {
            const lines = pagesData[pIdx];
            for (let lIdx = 0; lIdx < lines.length; lIdx++) {
                if (lines[lIdx].t === 's') {
                    surahStartPages.push(pIdx + 1);
                }
            }
        }

        cachedStore = {
            pages: pagesData,
            wordsById,
            ayahWordCountArr,
            surahStartPages,
        };
        try {
            if (typeof window !== 'undefined') {
                (window as any)[SHARED_STORE_KEY] = cachedStore;
                delete (window as any)[SHARED_PROMISE_KEY];
            }
        } catch {}
        return cachedStore;
    })().catch((err) => {
        storePromise = null;
        try {
            if (typeof window !== 'undefined') {
                delete (window as any)[SHARED_PROMISE_KEY];
            }
        } catch {}
        throw err;
    });

    storePromise = task;
    try {
        if (typeof window !== 'undefined') {
            (window as any)[SHARED_PROMISE_KEY] = task;
        }
    } catch {}

    return storePromise;
};

export const preloadQpcAndMadinahStartup = (
    priorityPages: number[] = [],
    options?: { skipIdleAllPages?: boolean }
): void => {
    const immediatePages = [1, 2, 604, ...priorityPages];
    for (let i = 0; i < immediatePages.length; i++) {
        const p = immediatePages[i];
        if (p >= 1 && p <= TOTAL_PAGES) {
            void loadMadinahPageFont(p, { background: true });
        }
    }

    const dataPromise = loadQpcMadinahData();
    if (options?.skipIdleAllPages || idlePreloadStarted) return;
    idlePreloadStarted = true;

    dataPromise
        .then(() => {
            // Warm up only the 30 Juz start pages gently in batches of 2; individual pages and ±2 neighbors load on demand
            preloadMadinahPagesIdle(JUZ_START_PAGES, 2);
        })
        .catch(() => {
            idlePreloadStarted = false;
        });
};
