
import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, XCircle, HelpCircle, ArrowRight } from 'lucide-react';
import { toArabic } from './constants';
import { resolveQuranModalPalette } from './modalThemeUtils';
import { registerBackInterceptor } from '../../hooks/useBackButton';

const stripTajweed = (text: string) => {
    if (!text) return '';
    return text.replace(/\[([a-z])(?::\d+)?\[/g, '').replace(/\]/g, '').trim();
};

interface ReviewTestModalProps {
    isOpen: boolean;
    onClose: () => void;
    quranData: any;
    fromSurah: number;
    fromAyah: number;
    toSurah: number;
    toAyah: number;
    currentTheme: any;
    onComplete: (success: boolean) => void;
    isLandscape?: boolean;
}

const ReviewTestModal: React.FC<ReviewTestModalProps> = ({
    isOpen,
    onClose,
    quranData,
    fromSurah,
    fromAyah,
    toSurah,
    toAyah,
    currentTheme,
    onComplete,
    isLandscape = false
}) => {
    const [currentStep, setCurrentStep] = useState(0);
    const [options, setOptions] = useState<any[]>([]);
    const [selectedOption, setSelectedOption] = useState<number | null>(null);
    const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
    const [score, setScore] = useState(0);
    const [testAyahs, setTestAyahs] = useState<any[]>([]);

    useEffect(() => {
        if (!isOpen) return;
        const interceptor = () => {
            onClose();
            return true;
        };
        const unregister = registerBackInterceptor(interceptor);
        return unregister;
    }, [isOpen, onClose]);

    useEffect(() => {
        if (isOpen) {
            // Prepare test ayahs from range
            const ayahs: any[] = [];
            for (let s = fromSurah; s <= toSurah; s++) {
                const surah = quranData.surahs[s - 1];
                const startA = s === fromSurah ? fromAyah : 1;
                const endA = s === toSurah ? toAyah : surah.ayahs.length;
                
                for (let a = startA; a <= endA; a++) {
                    ayahs.push({
                        ...surah.ayahs[a - 1],
                        surahNumber: s,
                        ayahNumber: a
                    });
                }
            }
            setTestAyahs(ayahs);
            setCurrentStep(0);
            setScore(0);
            generateQuestion(0, ayahs);
        }
    }, [isOpen, fromSurah, fromAyah, toSurah, toAyah, quranData]);

    const generateQuestion = (step: number, ayahs: any[]) => {
        if (step >= ayahs.length) return;
        
        const correctAyah = ayahs[step];
        const distractors: any[] = [];
        
        // Pick random distractors from the same surah or nearby safely
        const surah = quranData.surahs[correctAyah.surahNumber - 1];
        let attempts = 0;
        while (distractors.length < 3 && attempts < 100) {
            attempts++;
            const targetSurah = (surah && surah.ayahs.length >= 4 && attempts < 30)
                ? surah
                : quranData.surahs[Math.floor(Math.random() * quranData.surahs.length)];
            
            if (targetSurah?.ayahs?.length) {
                const randomAyah = targetSurah.ayahs[Math.floor(Math.random() * targetSurah.ayahs.length)];
                if (
                    randomAyah && 
                    !(targetSurah.number === correctAyah.surahNumber && randomAyah.numberInSurah === correctAyah.ayahNumber) &&
                    !distractors.some(d => d.number === randomAyah.number)
                ) {
                    distractors.push(randomAyah);
                }
            }
        }
        
        const allOptions = [...distractors, correctAyah].sort(() => Math.random() - 0.5);
        setOptions(allOptions);
        setSelectedOption(null);
        setIsCorrect(null);
    };

    const handleOptionClick = (option: any, index: number) => {
        if (selectedOption !== null) return;
        
        setSelectedOption(index);
        const correct = option.numberInSurah === testAyahs[currentStep].ayahNumber;
        setIsCorrect(correct);
        
        if (correct) {
            setScore(s => s + 1);
        }
        
        setTimeout(() => {
            if (currentStep < testAyahs.length - 1) {
                const nextStep = currentStep + 1;
                setCurrentStep(nextStep);
                generateQuestion(nextStep, testAyahs);
            } else {
                // Finished
                onComplete(score + (correct ? 1 : 0) >= testAyahs.length * 0.7);
            }
        }, 1500);
    };

    if (!isOpen) return null;

    const currentAyah = testAyahs[currentStep];
    const prevAyah = currentStep > 0 ? testAyahs[currentStep - 1] : null;

    const p = resolveQuranModalPalette(currentTheme);

    return (
        <div className={`fixed inset-0 z-[1200] bg-black/65 flex items-center justify-center ${isLandscape ? 'p-2.5' : 'p-0 sm:p-4'}`} dir="rtl" onClick={onClose}>
            <div
                className={`modal-skinned font-cairo settings-3d-adia-scope ${p.isDark ? 'settings-3d-dark quran-3d-dark' : ''} ${isLandscape ? 'compact-landscape-modal w-[62%] max-w-[430px] h-auto max-h-[86%] rounded-3xl' : 'w-full max-w-lg h-full sm:h-auto max-h-[100dvh] sm:max-h-[90dvh] rounded-none sm:rounded-3xl'} shadow-2xl overflow-hidden flex flex-col border-0`}
                style={{ backgroundColor: p.modalBg, color: p.modalText, fontFamily: p.fontFamily, border: 'none', outline: 'none' }}
                onClick={e => e.stopPropagation()}
            >
                {/* Header */}
                <div 
                    className={`${isLandscape ? 'p-2.5 pb-1.5' : 'px-3.5 pb-2'} border-0 shrink-0`} 
                    style={isLandscape ? undefined : { 
                        paddingTop: 'calc(var(--app-safe-top, 0px) + 0.85rem)'
                    }}
                >
                    <div
                        className={`${isLandscape ? 'py-1.5 px-2.5 rounded-xl' : 'py-2.5 px-3.5 rounded-2xl'} flex items-center justify-between quran-raised-card border-0`}
                        style={{ backgroundColor: p.headerBg }}
                    >
                        <button onClick={onClose} className={`${isLandscape ? 'w-7 h-7' : 'w-8 h-8'} rounded-full quran-raised-btn transition-colors border-0 flex items-center justify-center cursor-pointer`} style={{ backgroundColor: p.closeBg, color: p.headerAccent }} title="رجوع">
                            <ArrowRight size={isLandscape ? 14 : 16} className="quran-3d-icon" />
                        </button>
                        <div className="text-center flex-1">
                            <div className={`quran-modal-header-title font-bold ${isLandscape ? 'text-xs' : 'text-sm'}`} style={{ color: p.headerAccent }}>اختبار الحفظ</div>
                            <div className="text-[10px] font-bold" style={{ color: p.mutedText }}>الخطوة {currentStep + 1} من {testAyahs.length}</div>
                        </div>
                        <button onClick={onClose} className={`${isLandscape ? 'w-7 h-7' : 'w-8 h-8'} rounded-full quran-raised-btn transition-colors border-0 flex items-center justify-center cursor-pointer`} style={{ backgroundColor: p.closeBg, color: p.headerAccent }} title="إغلاق">
                            <X size={isLandscape ? 14 : 16} className="quran-3d-icon" />
                        </button>
                    </div>
                </div>

                {/* Progress Bar */}
                <div className={`${isLandscape ? 'px-3 pb-1' : 'px-4 pb-1'} shrink-0`}>
                    <div className="app-3d-progress-track h-2 w-full bg-slate-200/80 dark:bg-zinc-800 rounded-full overflow-hidden p-[1.5px]">
                        <div 
                            className="app-3d-progress-fill h-full rounded-full transition-all duration-500" 
                            style={{ 
                                width: `${((currentStep + 1) / testAyahs.length) * 100}%`,
                                backgroundColor: p.selectedBg,
                                backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 60%)'
                            }}
                        ></div>
                    </div>
                </div>

                <div className={`flex-1 min-h-0 overflow-y-auto ${isLandscape ? 'p-3 space-y-2.5' : 'p-6 modal-sheet-safe-bottom space-y-6'}`}>
                    {/* Question Context */}
                    <div className={isLandscape ? 'space-y-2' : 'space-y-4'}>
                        <div className={`flex items-center gap-1.5 font-bold ${isLandscape ? 'text-xs' : 'text-sm'}`} style={{ color: p.headerAccent }}>
                            <HelpCircle size={isLandscape ? 15 : 18} className="quran-3d-icon" />
                            <span>ما هي الآية التالية؟</span>
                        </div>
                        
                        {prevAyah && (
                            <div className={`${isLandscape ? 'p-2.5 rounded-xl' : 'p-4 rounded-2xl'} quran-raised-card border-0`} style={{ backgroundColor: p.cardBg, color: p.cardText }}>
                                <div className="text-[11px] mb-1 font-bold" style={{ color: p.mutedText }}>الآية السابقة:</div>
                                <div className={`${isLandscape ? 'text-sm' : 'text-lg'} leading-relaxed font-trad`} style={{ fontFamily: 'Amiri', color: p.cardText }}>
                                    {stripTajweed(prevAyah.text)}
                                    <span className="inline-flex items-center justify-center w-5 h-5 mr-1.5 rounded-full border-0 quran-raised-card text-[10px] font-bold" style={{ backgroundColor: p.headerBg, color: p.headerAccent }}>
                                        {toArabic(prevAyah.ayahNumber)}
                                    </span>
                                </div>
                            </div>
                        )}

                        <div className={`${isLandscape ? 'p-3 rounded-2xl' : 'p-6 rounded-3xl'} border-0 quran-raised-card text-center`} style={{ backgroundColor: p.cardBg, color: p.cardText }}>
                            <div className={`${isLandscape ? 'text-lg' : 'text-2xl'} leading-relaxed font-bold font-trad`} style={{ color: p.headerAccent, fontFamily: 'Amiri' }}>
                                ؟؟؟
                                <span className={`inline-flex items-center justify-center ${isLandscape ? 'w-7 h-7 text-xs' : 'w-9 h-9 text-sm'} mr-2 rounded-full border-0 quran-raised-card font-bold`} style={{ backgroundColor: p.headerBg, color: p.headerAccent }}>
                                    {toArabic(currentAyah?.ayahNumber || 0)}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Options */}
                    <div className={`grid ${isLandscape ? 'grid-cols-2 gap-2' : 'grid-cols-1 gap-3'}`}>
                        {options.map((option, index) => {
                            const isSelected = selectedOption === index;
                            const isCorrectOption = isCorrect !== null && option.numberInSurah === currentAyah.ayahNumber;
                            const isWrongSelection = isSelected && isCorrect === false;

                            return (
                                <button
                                    key={index}
                                    disabled={selectedOption !== null}
                                    onClick={() => handleOptionClick(option, index)}
                                    className={`${isLandscape ? 'p-2.5 rounded-xl gap-2' : 'p-4 rounded-2xl gap-4'} border-0 text-right transition-all duration-300 flex items-center justify-between cursor-pointer ${
                                        isCorrectOption ? 'quran-raised-btn-selected bg-emerald-500 text-white shadow-lg scale-[1.02]' : 
                                        isWrongSelection ? 'quran-raised-btn-selected bg-red-500 text-white shadow-lg scale-[1.02]' : 
                                        isSelected ? 'quran-raised-btn-selected shadow-md' : 
                                        'quran-raised-btn hover:scale-[1.01]'
                                    }`}
                                    style={!isCorrectOption && !isWrongSelection ? {
                                        backgroundColor: isSelected ? p.selectedBg : p.cardBg,
                                        color: isSelected ? p.selectedText : p.cardText
                                    } : undefined}
                                >
                                    <div className={`flex-1 ${isLandscape ? 'text-xs' : 'text-base'} leading-relaxed font-medium`}>
                                        {stripTajweed(option.text)}
                                    </div>
                                    <div className="shrink-0">
                                        {isCorrectOption ? <CheckCircle2 className="text-white" size={isLandscape ? 18 : 22} /> : 
                                         isWrongSelection ? <XCircle className="text-white" size={isLandscape ? 18 : 22} /> : 
                                         <div className={`${isLandscape ? 'w-4 h-4' : 'w-5 h-5'} rounded-full border-0 quran-raised-card`} style={{ backgroundColor: p.headerBg }}></div>}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ReviewTestModal;
