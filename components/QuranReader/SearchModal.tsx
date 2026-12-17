import React, { useState, useEffect, useRef, useCallback } from 'react';
import { toArabic, SURAH_NAMES_EN } from './constants';
import { resolveQuranModalPalette } from './modalThemeUtils';
import { X } from 'lucide-react';
import { Keyboard } from '@capacitor/keyboard';
import { Capacitor } from '@capacitor/core';
import { useLanguage } from '../../context/LanguageContext';
import { 
    loadQuranEnglishTranslation, 
    searchQuranEnglish, 
    getCachedQuranEnglishTranslation 
} from '../../utils/quran/quranTranslationHelper';

interface SearchModalProps {
    quranData: any;
    onSelect: (surah: number, ayah: number) => void;
    onClose: () => void;
    isLandscape?: boolean;
    initialQuery?: string;
    readingMode?: string;
    currentTheme?: any;
}

const SearchModal: React.FC<SearchModalProps> = ({ quranData, onSelect, onClose, isLandscape, initialQuery, readingMode = 'mushaf', currentTheme }) => {
    const { language, isRTL } = useLanguage();
    const isEn = language === 'en';
    const p = resolveQuranModalPalette(currentTheme);
    const modeSuffix = readingMode === 'mushaf' ? (isLandscape ? '_h' : '_v') : `_${readingMode}_${isLandscape ? 'h' : 'v'}`;
    const [initialHeight] = useState(() => typeof window !== 'undefined' ? window.innerHeight : 800);

    useEffect(() => {
        if (Capacitor.isNativePlatform()) {
            Keyboard.setScroll({ isDisabled: true });
            try {
                Keyboard.setResizeMode({ mode: 'none' as any });
            } catch (e) {
                console.error("Error setting keyboard resize mode:", e);
            }
        }
        
        return () => {
            if (Capacitor.isNativePlatform()) {
                try {
                    Keyboard.setResizeMode({ mode: 'native' as any });
                } catch (e) {}
            }
        };
    }, []);

    const [query, setQuery] = useState(() => initialQuery || localStorage.getItem('search_query' + modeSuffix) || '');
    const [results, setResults] = useState<any[]>(() => {
        const saved = localStorage.getItem('search_results' + modeSuffix);
        return saved ? JSON.parse(saved) : [];
    });
    const [visibleCount, setVisibleCount] = useState(10000); // Set to a very high number to show all
    const [isSearching, setIsSearching] = useState(false);
    const [searchStats, setSearchStats] = useState('');
    const [expandedSurahs, setExpandedSurahs] = useState<Record<number, boolean>>({});
    const searchJobIdRef = useRef(0);
    const searchTimeoutRef = useRef<any>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const searchBoxRef = useRef<HTMLFormElement>(null);
    const isKeyboardOpenRef = useRef(false);

    const dismissKeyboard = useCallback((force = false) => {
        const inputEl = searchInputRef.current;
        const activeEl = document.activeElement;
        const hasFocusedInput = Boolean(
            (inputEl && activeEl === inputEl) ||
            (activeEl instanceof HTMLElement && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA'))
        );

        if (inputEl && activeEl === inputEl) {
            inputEl.blur();
        } else if (activeEl instanceof HTMLElement && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) {
            activeEl.blur();
        }

        if (Capacitor.isNativePlatform() && (force || hasFocusedInput || isKeyboardOpenRef.current)) {
            isKeyboardOpenRef.current = false;
            Keyboard.hide().catch(() => {});
        }
    }, []);

    const handleCloseModal = useCallback(() => {
        dismissKeyboard(true);
        onClose();
    }, [dismissKeyboard, onClose]);

    const stripTajweedTags = (text: string) => {
        return text;
    };

    const fixQuranText = (text: string) => {
        if (!text) return "";
        return text.replace(/۞/g, '');
    };

    const normalizeArabic = (text: string) => {
        if (!text) return '';
        let normalized = stripTajweedTags(text);
        
        // Normalize common variations for search matching
        return normalized
            .replace(/\u0670/g, "ا")
            .replace(/\u06E6/g, "ي")
            .replace(/\u06E5/g, "و")
            .replace(/[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED]/g, "")
            .replace(/\u0640/g, "")
            .replace(/[أإآٱ]/g, "ا")
            .replace(/ة/g, "ه")
            .replace(/[ىي]/g, "ي");
    };

    const executeSearchOptimized = useCallback(async (q: string, jobId: number) => {
        const hasLatinChars = /[a-zA-Z]/.test(q);

        if (hasLatinChars || isEn || readingMode === 'translation' || readingMode === 'bilingual') {
            const enData = await loadQuranEnglishTranslation();
            if (enData && enData.length > 0) {
                const enResults = searchQuranEnglish(q, enData, quranData);
                if (searchJobIdRef.current === jobId) {
                    setResults(enResults);
                    localStorage.setItem('search_results' + modeSuffix, JSON.stringify(enResults));
                    setSearchStats(isEn || readingMode === 'translation' || readingMode === 'bilingual' ? `Results: ${enResults.length}` : `النتائج: ${toArabic(enResults.length)}`);
                    setIsSearching(false);
                }
                return;
            }
        }

        const normQ = normalizeArabic(q);
        const gap = '[\\u0610-\\u061A\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]*';
        const highlightPattern = normQ.split('').map(c => (
            c === 'ا' ? '[أإآٱا]' : 
            (c === 'ه' ? '[هة]' : 
            (c === 'ي' ? '[يى]' : c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
        )).join(gap);
        
        const regex = new RegExp(highlightPattern, 'gi');
        const isNumberSearch = /^[0-9\u0660-\u0669]+$/.test(q);
        const searchNum = isNumberSearch ? parseInt(q.replace(/[٠-٩]/g, (d:any) => '0123456789'['٠١٢٣٤٥٦٧٨٩'.indexOf(d)])) : -1;
        const cachedEn = getCachedQuranEnglishTranslation();
        
        const foundResults: any[] = [];
        let sIdx = 0;
        let aIdx = 0;

        const processChunk = () => {
            if (searchJobIdRef.current > jobId) return; 
            
            const start = performance.now();
            while (sIdx < quranData.surahs.length) {
                const surah = quranData.surahs[sIdx];
                while (aIdx < surah.ayahs.length) {
                    const ayah = surah.ayahs[aIdx];
                    const rawText = ayah.text;
                    const cleanText = stripTajweedTags(rawText);
                    const textEn = cachedEn?.[sIdx]?.verses?.[aIdx]?.translation || '';
                    
                    if (isNumberSearch && ayah.numberInSurah === searchNum) {
                        foundResults.push({ 
                            text: fixQuranText(cleanText), 
                            rawText: fixQuranText(rawText),
                            textEn,
                            surah: surah.number, 
                            surahName: surah.name, 
                            ayah: ayah.numberInSurah, 
                            page: ayah.page,
                            highlightRegex: null
                        });
                    } else if (!isNumberSearch && regex.test(cleanText)) {
                        foundResults.push({ 
                            text: fixQuranText(cleanText), 
                            rawText: fixQuranText(rawText),
                            textEn,
                            surah: surah.number, 
                            surahName: surah.name, 
                            ayah: ayah.numberInSurah, 
                            page: ayah.page,
                            highlightRegex: regex
                        });
                    }
                    aIdx++;
                    if (performance.now() - start > 20) {
                        setResults([...foundResults]);
                        setSearchStats(isEn ? `Searching... (${foundResults.length})` : `جاري البحث... (${toArabic(foundResults.length)})`);
                        setTimeout(processChunk, 0);
                        return;
                    }
                }
                aIdx = 0;
                sIdx++;
            }
            
            if (searchJobIdRef.current === jobId) {
                setResults([...foundResults]);
                localStorage.setItem('search_results' + modeSuffix, JSON.stringify(foundResults));
                setSearchStats(isEn ? `Results: ${foundResults.length}` : `النتائج: ${toArabic(foundResults.length)}`);
                setIsSearching(false);
            }
        };

        processChunk();
    }, [quranData, modeSuffix, isEn, readingMode]);

    const performSearch = useCallback((q: string) => {
        if (!quranData) return;
        
        searchJobIdRef.current += 1;
        const newJobId = searchJobIdRef.current;
        
        q = q.trim();
        if (q === '') {
            setResults([]);
            setVisibleCount(10000);
            setSearchStats('');
            setIsSearching(false);
            return;
        }

        setIsSearching(true);
        setSearchStats('...');
        setVisibleCount(10000);
        
        setTimeout(() => {
            executeSearchOptimized(q, newJobId);
        }, 10);
    }, [quranData, executeSearchOptimized]);

    const handleSearchInput = useCallback((q: string) => {
        setQuery(q);
        localStorage.setItem('search_query' + modeSuffix, q);
        
        if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
        
        if (q.trim() === '') {
            setSearchStats('');
            setResults([]);
            localStorage.removeItem('search_results' + modeSuffix);
            setVisibleCount(10000);
            setIsSearching(false);
            return;
        }

        setSearchStats(isEn ? 'Typing...' : 'جاري الكتابة...');
        searchTimeoutRef.current = setTimeout(() => performSearch(q), 500);
    }, [modeSuffix, performSearch, isEn]);

    useEffect(() => {
        const handleVoiceCommand = (e: any) => {
            const { action, text } = e.detail;
            if (action === 'execute_search') {
                handleSearchInput(text);
            } else if (action === 'clear_search') {
                handleSearchInput('');
            } else if (action === 'close_search') {
                onClose();
            }
        };

        window.addEventListener('voice-command', handleVoiceCommand);
        return () => window.removeEventListener('voice-command', handleVoiceCommand);
    }, [handleSearchInput, onClose]);

    useEffect(() => {
        if (query.trim() !== '' && results.length === 0) {
            performSearch(query);
        }
    }, [performSearch, query, results.length]);

    const highlightText = (text: string, regex: RegExp | null) => {
        if (!text) return null;
        if (!regex) return <span>{text}</span>;
        try {
            const parts: React.ReactNode[] = [];
            let lastIndex = 0;
            const globalRegex = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : regex.flags + 'g');
            let match: RegExpExecArray | null;
            let safety = 0;
            while ((match = globalRegex.exec(text)) !== null && safety < 100) {
                safety++;
                if (match.index > lastIndex) {
                    parts.push(text.substring(lastIndex, match.index));
                }
                parts.push(
                    <span key={`${match.index}-${safety}`} className="highlighted-search-term font-bold underline bg-yellow-400/20 px-0.5 rounded">
                        {match[0]}
                    </span>
                );
                lastIndex = globalRegex.lastIndex;
                if (match[0].length === 0) globalRegex.lastIndex++;
            }
            if (lastIndex < text.length) {
                parts.push(text.substring(lastIndex));
            }
            return <>{parts.length > 0 ? parts : text}</>;
        } catch (e) {
            return <span>{text}</span>;
        }
    };

    const visibleResults = results.slice(0, visibleCount);
    const groupedResults = visibleResults.reduce((acc, r) => {
        if (!acc[r.surah]) {
            acc[r.surah] = { surahName: r.surahName, ayahs: [] };
        }
        acc[r.surah].ayahs.push(r);
        return acc;
    }, {} as Record<number, { surahName: string, ayahs: any[] }>);
    const sortedSurahKeys = Object.keys(groupedResults).map(Number).sort((a, b) => a - b);

    const toggleSurah = (surahNum: number) => {
        setExpandedSurahs(prev => ({
            ...prev,
            [surahNum]: !prev[surahNum]
        }));
    };

    return (
        <div
            className={isLandscape
                ? "fixed inset-0 z-[1200] bg-black/55 flex items-center justify-center p-2.5 overflow-hidden"
                : "quran-fullscreen-modal-backdrop fixed top-0 left-0 right-0 z-[1200] flex items-center justify-center overflow-hidden"
            }
            style={isLandscape ? undefined : { top: 0, left: 0, right: 0, height: `${initialHeight}px`, backgroundColor: 'rgba(0,0,0,0.5)' }}
            dir={isRTL ? "rtl" : "ltr"}
            onClick={handleCloseModal}
        >
            <div
                className={isLandscape
                    ? `modal-skinned compact-landscape-modal font-cairo settings-3d-adia-scope ${p.isDark ? 'settings-3d-dark quran-3d-dark' : ''} w-[62%] max-w-[440px] h-[86%] max-h-[86%] rounded-3xl flex flex-col overflow-hidden shadow-2xl border-0`
                    : `quran-fullscreen-modal-panel font-cairo settings-3d-adia-scope ${p.isDark ? 'settings-3d-dark quran-3d-dark' : ''} w-full h-full flex flex-col overflow-hidden shadow-2xl border-0`
                }
                style={{ backgroundColor: p.modalBg, color: p.modalText, fontFamily: "'Cairo', sans-serif", border: 'none', outline: 'none' }}
                onClick={e => e.stopPropagation()}
                onPointerDownCapture={(e) => {
                    const target = e.target as HTMLElement | null;
                    if (target && searchBoxRef.current?.contains(target)) return;
                    if (target?.closest('button, a, [role="button"], .cursor-pointer')) return;
                    dismissKeyboard();
                }}
                onClickCapture={(e) => {
                    const target = e.target as HTMLElement | null;
                    if (target && searchBoxRef.current?.contains(target)) return;
                    dismissKeyboard();
                }}
            >
                <div className="flex-1 min-h-0 w-full flex flex-col overflow-hidden" style={{ color: p.modalText }}>
                    
                    {/* Modal Header */}
                    {isLandscape ? (
                        <div className="pt-2.5 px-3 pb-1.5 shrink-0">
                            <div
                                className="py-1.5 px-3 rounded-xl flex items-center justify-between gap-2 quran-raised-card border-0"
                                style={{ backgroundColor: p.headerBg }}
                            >
                                <div className="flex items-center gap-1.5 min-w-0">
                                    <svg className="w-3.5 h-3.5 shrink-0 quran-3d-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: p.headerAccent }}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                                    <h3 className="quran-modal-header-title text-xs font-extrabold truncate" style={{ color: p.headerAccent }}>
                                        {isEn ? "Advanced Search in Quran" : "البحث المتقدم"}
                                    </h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="w-7 h-7 rounded-full quran-raised-btn flex items-center justify-center border-0 shrink-0 cursor-pointer"
                                    style={{ backgroundColor: p.closeBg, color: p.headerAccent }}
                                    aria-label={isEn ? "Close" : "إغلاق"}
                                >
                                    <X className="w-3.5 h-3.5 quran-3d-icon" />
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="p-3 flex items-center justify-center shrink-0 relative" style={{ backgroundColor: p.modalBg, paddingTop: 'calc(0.75rem + var(--app-safe-top, 0px))' }}>
                            <h3 className="quran-modal-header-title text-sm font-extrabold px-6 py-2 rounded-xl quran-raised-card inline-flex items-center justify-center gap-2 tracking-wide" style={{ backgroundColor: p.headerBg, color: p.headerAccent }}>
                                <svg className="w-4 h-4 quran-3d-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: p.headerAccent }}><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                                <span>{isEn ? "Advanced Search in Quran" : "البحث المتقدم"}</span>
                            </h3>
                        </div>
                    )}

                    {/* Search Input Section */}
                    <div className={`${isLandscape ? 'px-3 py-1.5' : 'px-4 py-3'} shrink-0 z-10`} style={{ backgroundColor: p.modalBg }}>
                        <form
                            ref={searchBoxRef}
                            onSubmit={(e) => {
                                e.preventDefault();
                                performSearch(query);
                                dismissKeyboard(true);
                            }}
                            className="relative"
                        >
                            <input 
                                ref={searchInputRef}
                                type="text" 
                                enterKeyHint="search"
                                value={query}
                                onChange={(e) => handleSearchInput(e.target.value)}
                                onFocus={() => {
                                    isKeyboardOpenRef.current = true;
                                }}
                                onBlur={() => {
                                    isKeyboardOpenRef.current = false;
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.keyCode === 13) {
                                        e.preventDefault();
                                        performSearch(query);
                                        dismissKeyboard(true);
                                    }
                                }}
                                placeholder={isEn ? "Search for an ayah, word, or in Hisn Al-Muslim..." : "ابحث عن آية، أو كلمة، أو في حصن المسلم..."} 
                                className={`w-full ${isLandscape ? 'py-2 px-10 text-xs rounded-xl' : `p-3.5 ${isRTL ? "pl-12 pr-12" : "pr-12 pl-12"} rounded-2xl`} quran-raised-card font-bold border-none outline-none transition-all`}
                                style={{ 
                                    backgroundColor: p.cardBg,
                                    color: p.cardText,
                                    border: 'none',
                                    outline: 'none',
                                }}
                            />
                            {query && (
                                <button 
                                    type="button"
                                    onClick={() => {
                                        handleSearchInput('');
                                        setTimeout(() => searchInputRef.current?.focus(), 10);
                                    }}
                                    className={`absolute ${isRTL ? "right-2.5" : "left-2.5"} top-1/2 transform -translate-y-1/2 ${isLandscape ? 'w-6 h-6' : 'w-7 h-7'} rounded-lg quran-raised-btn flex items-center justify-center transition-all`}
                                    style={{ 
                                        backgroundColor: p.closeBg,
                                        color: p.headerAccent 
                                    }}
                                    title={isEn ? "Clear Search" : "مسح البحث"}
                                >
                                    <X className={`${isLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} quran-3d-icon`} />
                                </button>
                            )}
                            <button 
                                type="submit"
                                className={`absolute ${isRTL ? "left-2" : "right-2"} top-1/2 transform -translate-y-1/2 ${isLandscape ? 'p-1.5 rounded-lg' : 'p-2 rounded-xl'} quran-raised-btn-selected flex items-center justify-center transition`}
                                style={{ backgroundColor: p.selectedBg, color: p.selectedText }}
                            >
                                <svg className={`${isLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} quran-3d-icon`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                            </button>
                        </form>
                        {searchStats && (
                            <div className={`${isLandscape ? 'text-[10px] mt-1' : 'text-xs mt-2'} text-center font-bold`} style={{ color: p.mutedText }}>{searchStats}</div>
                        )}
                    </div>

                    <div 
                        className={`flex-1 min-h-0 overflow-y-auto ${isLandscape ? 'px-3 py-1.5 space-y-2' : 'p-4 space-y-3'} relative scrollbar-hide`} 
                        style={{ 
                            backgroundColor: p.modalBg
                        }}
                    >
                    {isSearching && (
                        <div className={`text-center ${isLandscape ? 'mt-4' : 'mt-8'}`}>
                            <div className="animate-spin rounded-full h-7 w-7 border-b-2 mx-auto" style={{ borderColor: p.headerAccent }}></div>
                            <p className="mt-2 text-xs font-bold" style={{ color: p.mutedText }}>{isEn ? "Searching..." : "جاري البحث..."}</p>
                        </div>
                    )}
                    
                    {!isSearching && results.length === 0 && query.trim() !== '' && (
                        <div className={`text-center opacity-40 ${isLandscape ? 'mt-5' : 'mt-10'}`}>
                            <svg className={`${isLandscape ? 'w-10 h-10 mb-2' : 'w-16 h-16 mb-4'} mx-auto opacity-50 quran-3d-icon`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                            <p className={`font-bold ${isLandscape ? 'text-xs' : ''}`}>{isEn ? "No results found for your search" : "لا توجد نتائج لبحثك"}</p>
                        </div>
                    )}

                    {!isSearching && results.length === 0 && query.trim() === '' && (
                        <div className={`text-center opacity-40 ${isLandscape ? 'mt-5' : 'mt-10'}`}>
                            <svg className={`${isLandscape ? 'w-10 h-10 mb-2' : 'w-16 h-16 mb-4'} mx-auto opacity-50 quran-3d-icon`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                            <p className={`font-bold ${isLandscape ? 'text-xs' : ''}`}>{isEn ? "Start searching for an ayah, word, or in Hisn Al-Muslim" : "ابدأ البحث عن آية، أو كلمة، أو في حصن المسلم"}</p>
                        </div>
                    )}

                    {sortedSurahKeys.map(surahNum => {
                        const group = groupedResults[surahNum];
                        const isExpanded = expandedSurahs[surahNum];
                        const surahDisplayName = isEn ? (SURAH_NAMES_EN[surahNum - 1] || group.surahName) : group.surahName;
                        const surahWordOccurrences = group.ayahs.reduce((acc: number, item: any) => {
                            if (item.text && item.highlightRegex) {
                                const matches = item.text.match(item.highlightRegex);
                                return acc + (matches ? matches.length : 1);
                            }
                            return acc + 1;
                        }, 0);
                        return (
                            <div key={surahNum} className={`${isLandscape ? 'mb-2 rounded-xl' : 'mb-3 rounded-2xl'} overflow-hidden border-0`}>
                                <button 
                                    onClick={() => toggleSurah(surahNum)}
                                    className={`w-full flex justify-between items-center ${isLandscape ? 'p-2.5 rounded-xl' : 'p-3.5 rounded-2xl'} quran-raised-btn transition-all`}
                                    style={{ 
                                        backgroundColor: p.cardBg,
                                        color: p.cardText,
                                        border: 'none',
                                    }}
                                >
                                    <h4 className={`font-amiri-quran ${isLandscape ? 'text-base' : 'text-xl'} font-bold`} style={{ color: p.headerAccent }}>
                                        {surahDisplayName}
                                    </h4>
                                    <div className="flex items-center gap-2">
                                        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold quran-raised-card" style={{ backgroundColor: p.selectedBg, color: p.selectedText, border: 'none' }}>
                                            {isEn ? (
                                                surahWordOccurrences > group.ayahs.length 
                                                    ? `${group.ayahs.length} Ayahs (${surahWordOccurrences} matches)` 
                                                    : `${group.ayahs.length} Ayahs`
                                            ) : (
                                                surahWordOccurrences > group.ayahs.length 
                                                    ? `${toArabic(group.ayahs.length)} آية (وردت ${toArabic(surahWordOccurrences)} مرة)` 
                                                    : `${toArabic(group.ayahs.length)} آية`
                                            )}
                                        </span>
                                        <svg 
                                            className={`w-4 h-4 transition-transform duration-300 quran-3d-icon ${isExpanded ? 'rotate-180' : ''}`} 
                                            fill="none" stroke="currentColor" viewBox="0 0 24 24"
                                        >
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7"/>
                                        </svg>
                                    </div>
                                </button>
                                
                                {isExpanded && (
                                    <div className={`${isLandscape ? 'p-2 mt-1.5 rounded-xl grid grid-cols-2 gap-2' : 'p-2.5 mt-2 rounded-2xl space-y-2.5'}`} style={{ backgroundColor: p.subtleBg }}>
                                        {group.ayahs.map((r, idx) => (
                                            <div key={idx} className={`search-context-block search-main-ayah !mb-0 ${isLandscape ? 'p-2.5 rounded-xl' : 'p-3.5 rounded-2xl'} quran-raised-card cursor-pointer transition-all active:scale-[0.98]`} 
                                                style={{ 
                                                    backgroundColor: p.cardBg,
                                                    color: p.cardText,
                                                    border: 'none',
                                                }}
                                                onClick={() => { onSelect(r.surah, r.ayah); onClose(); }}>
                                                <div className="search-context-label !text-[10px] !mb-1 font-bold" style={{ color: p.mutedText }}>
                                                    {isEn ? `Ayah ${r.ayah} - Page ${r.page}` : `آية ${toArabic(r.ayah)} - صفحة ${toArabic(r.page)}`}
                                                </div>
                                                {(isEn || readingMode === 'translation' || readingMode === 'bilingual') && r.textEn ? (
                                                    <div className="space-y-1 text-left mb-1" dir="ltr">
                                                        <div className={`${isLandscape ? 'text-xs' : 'text-sm'} font-medium leading-relaxed`} style={{ color: p.cardText }}>
                                                            {highlightText(r.textEn, r.highlightRegex)}
                                                        </div>
                                                        <div className={`search-context-ayah ${isLandscape ? '!text-xs' : '!text-sm'} font-amiri-quran text-right opacity-75`} dir="rtl" style={{ color: p.cardText }}>
                                                            {r.text}
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className={`search-context-ayah ${isLandscape ? '!text-sm' : '!text-base'} font-amiri-quran`} style={{ color: p.cardText, letterSpacing: 0, fontFeatureSettings: '"kern", "liga", "clig", "calt", "ccmp"', textRendering: 'optimizeLegibility' }}>
                                                        {highlightText(r.text, r.highlightRegex)}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                    
                    {!isSearching && results.length > visibleCount && (
                        <button 
                            onClick={() => setVisibleCount(prev => prev + 100)}
                            className={`w-full ${isLandscape ? 'py-2.5 mt-2 rounded-xl text-xs' : 'py-3.5 mt-4 rounded-2xl'} font-bold transition quran-raised-btn-selected`}
                            style={{ backgroundColor: p.selectedBg, color: p.selectedText, border: 'none' }}
                        >
                            {isEn ? `Show more results (${results.length - visibleCount} remaining)` : `عرض المزيد من النتائج (${toArabic(results.length - visibleCount)} متبقية)`}
                        </button>
                    )}
                </div>
                <div 
                    data-toast-bottom-bar="true"
                    className={`${isLandscape ? 'px-3 pt-1.5 pb-2.5' : 'px-3.5 pt-3.5 modal-sheet-safe-bottom'} flex gap-2 shrink-0 z-10`} 
                    style={{ 
                        backgroundColor: p.modalBg
                    }}
                >
                    <button 
                        onClick={onClose} 
                        className={`flex-1 ${isLandscape ? 'py-2 rounded-xl' : 'py-3.5 rounded-2xl'} text-xs font-bold w-full transition-all quran-raised-btn`}
                        style={{ 
                            backgroundColor: p.cardBg, 
                            color: p.cardText, 
                            border: 'none',
                        }}
                    >
                        {isEn ? "Back" : "رجوع"}
                    </button>
                </div>
            </div>
        </div>
    </div>
    );
};

export default SearchModal;
