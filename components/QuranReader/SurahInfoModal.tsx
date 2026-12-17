import React, { useMemo } from 'react';
import { X, Info, BookOpen, HelpCircle, Star } from 'lucide-react';
import { SURAH_DETAILS } from '../../data/quran/surahInfoData';
import { toArabic, SURAH_NAMES_EN } from './constants';
import { resolveQuranModalPalette } from './modalThemeUtils';

interface SurahInfoModalProps {
  surahName: string;
  surahNumber: number;
  quranData: any;
  onClose: () => void;
  isEnglishMode?: boolean;
  isLandscape?: boolean;
  currentTheme?: any;
}

const SurahInfoModal: React.FC<SurahInfoModalProps> = ({ surahName, surahNumber, quranData, onClose, isEnglishMode = false, isLandscape = false, currentTheme }) => {
  const details = SURAH_DETAILS[surahNumber];
  const surahData = quranData?.surahs?.[surahNumber - 1];
  const enSurahName = SURAH_NAMES_EN[surahNumber - 1] || surahName;
  const p = resolveQuranModalPalette(currentTheme);

  const { rukus, juzsText, juzsList, sajdahs } = useMemo(() => {
    if (!surahData) return { rukus: 0, juzsText: '', juzsList: [], sajdahs: 0 };
    
    const rukuSet = new Set();
    const juzSet = new Set();
    let sajdahsCount = 0;
    
    for (const a of surahData.ayahs) {
      if (a.ruku) rukuSet.add(a.ruku);
      if (a.juz) juzSet.add(a.juz);
      if (a.sajda !== false && a.sajda !== undefined) sajdahsCount++;
    }
    
    const juzArray = Array.from(juzSet) as number[];
    return {
      rukus: rukuSet.size,
      juzsText: juzArray.map(j => toArabic(j)).join('، '),
      juzsList: juzArray,
      sajdahs: sajdahsCount
    };
  }, [surahData]);

  if (!details || !surahData) return null;

  return (
    <div className={`fixed inset-0 z-[1300] flex items-center justify-center ${isLandscape ? 'p-2' : 'p-4'} bg-black/55`} onClick={onClose}>
      <div 
        className={`modal-skinned surah-info-modal-popup font-cairo settings-3d-adia-scope ${p.isDark ? 'settings-3d-dark quran-3d-dark' : ''} ${isLandscape ? 'w-[62%] max-w-[430px] max-h-[86%]' : 'w-full max-w-2xl max-h-[88dvh]'} rounded-3xl shadow-2xl overflow-hidden flex flex-col border-0`}
        style={{ backgroundColor: p.modalBg, color: p.modalText, fontFamily: "'Cairo', sans-serif", border: 'none', outline: 'none' }}
        onClick={e => e.stopPropagation()}
        dir={isEnglishMode ? "ltr" : "rtl"}
      >
        {/* Header */}
        <div className={isLandscape ? "p-2.5 pb-1.5 shrink-0" : "p-3.5 pb-2 shrink-0"}>
          <div className={`${isLandscape ? 'py-2 px-3 rounded-xl' : 'py-3 px-4 rounded-2xl'} flex items-center justify-between border-0 relative quran-raised-card`} style={{ backgroundColor: p.headerBg }}>
            {/* Surah Number */}
            <div className={`${isLandscape ? 'w-8 h-8 text-base rounded-xl' : 'w-10 h-10 text-xl rounded-2xl'} flex items-center justify-center font-bold z-10 quran-raised-card border-0`} style={{ backgroundColor: p.closeBg, color: p.headerAccent }}>
              <span className="quran-3d-icon">{isEnglishMode ? surahNumber : toArabic(surahNumber)}</span>
            </div>

            {/* Centered Title */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <h2 className={`quran-modal-header-title ${isLandscape ? 'text-lg' : 'text-2xl'} font-bold leading-tight font-cairo`} style={{ color: p.headerAccent, fontFamily: isEnglishMode ? 'system-ui, sans-serif' : "'Cairo', sans-serif" }}>
                {isEnglishMode ? `Surah ${enSurahName}` : surahName}
              </h2>
              <p className="text-xs font-bold" style={{ color: p.mutedText }}>
                {isEnglishMode ? "Details & Information" : "تفاصيل ومعلومات"}
              </p>
            </div>

            {/* Close Button */}
            <button 
              onClick={onClose}
              className={`${isLandscape ? 'w-7 h-7 rounded-full' : 'w-8 h-8 rounded-full'} flex items-center justify-center transition-colors z-10 quran-raised-btn border-0 active:scale-90 cursor-pointer`}
              style={{ backgroundColor: p.closeBg, color: p.headerAccent }}
            >
              <X size={isLandscape ? 14 : 16} className="quran-3d-icon" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className={`flex-1 min-h-0 overflow-y-auto ${isLandscape ? 'p-3 space-y-3' : 'px-3.5 pb-5 pt-2.5 space-y-4'} custom-scrollbar ${isEnglishMode ? 'text-left' : 'text-right'}`} style={{ backgroundColor: p.modalBg, color: p.modalText }}>
          
          {/* Metadata Section - Grid */}
          <div className={`grid ${isLandscape ? 'grid-cols-3 gap-2' : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 lg:gap-4'}`}>
            <div className="rounded-2xl p-3 text-center border-0 quran-raised-card transition-transform hover:scale-[1.02]" style={{ backgroundColor: p.cardBg, color: p.cardText }}>
              <div className="text-sm mb-1" style={{ color: p.mutedText }}>
                {isEnglishMode ? "Revelation Place" : "مكان النزول"}
              </div>
              <div className="font-bold text-base" style={{ color: p.cardText }}>
                {isEnglishMode 
                  ? (surahData.revelationType === 'Meccan' ? 'Meccan' : 'Medinan')
                  : (surahData.revelationType === 'Meccan' ? 'مكية' : 'مدنية')}
              </div>
            </div>
            <div className="rounded-2xl p-3 text-center border-0 quran-raised-card transition-transform hover:scale-[1.02]" style={{ backgroundColor: p.cardBg, color: p.cardText }}>
              <div className="text-sm mb-1" style={{ color: p.mutedText }}>
                {isEnglishMode ? "Verses" : "آياتها"}
              </div>
              <div className="font-bold text-base" style={{ color: p.cardText }}>
                {isEnglishMode ? `${surahData.ayahs.length} Verses` : `${toArabic(surahData.ayahs.length)} آية`}
              </div>
            </div>
            <div className="rounded-2xl p-3 text-center border-0 quran-raised-card transition-transform hover:scale-[1.02]" style={{ backgroundColor: p.cardBg, color: p.cardText }}>
              <div className="text-sm mb-1" style={{ color: p.mutedText }}>
                {isEnglishMode ? "Juz" : "الجزء"}
              </div>
              <div className="font-bold text-base" style={{ color: p.cardText }}>
                {isEnglishMode ? juzsList.join(', ') : juzsText}
              </div>
            </div>
            <div className="rounded-2xl p-3 text-center border-0 quran-raised-card transition-transform hover:scale-[1.02]" style={{ backgroundColor: p.cardBg, color: p.cardText }}>
              <div className="text-sm mb-1" style={{ color: p.mutedText }}>
                {isEnglishMode ? "Rukus" : "ركوعاتها"}
              </div>
              <div className="font-bold text-base" style={{ color: p.cardText }}>
                {isEnglishMode ? rukus : toArabic(rukus)}
              </div>
            </div>
            <div className="rounded-2xl p-3 text-center border-0 quran-raised-card transition-transform hover:scale-[1.02]" style={{ backgroundColor: p.cardBg, color: p.cardText }}>
              <div className="text-sm mb-1" style={{ color: p.mutedText }}>
                {isEnglishMode ? "Sajdahs" : "سجدات تلاوة"}
              </div>
              <div className="font-bold text-base" style={{ color: p.cardText }}>
                {isEnglishMode ? sajdahs : toArabic(sajdahs)}
              </div>
            </div>
            <div className="rounded-2xl p-3 text-center border-0 quran-raised-card transition-transform hover:scale-[1.02]" style={{ backgroundColor: p.cardBg, color: p.cardText }}>
              <div className="text-sm mb-1" style={{ color: p.mutedText }}>
                {isEnglishMode ? "Start Page" : "تبدأ من صفحة"}
              </div>
              <div className="font-bold text-base" style={{ color: p.cardText }}>
                {isEnglishMode ? surahData.ayahs[0].page : toArabic(surahData.ayahs[0].page)}
              </div>
            </div>
            <div className="rounded-2xl p-3 text-center border-0 quran-raised-card transition-transform hover:scale-[1.02] col-span-2 lg:col-span-2" style={{ backgroundColor: p.cardBg, color: p.cardText }}>
              <div className="text-sm mb-1" style={{ color: p.mutedText }}>
                {isEnglishMode ? "English Name" : "الاسم الإنجليزي"}
              </div>
              <div className="font-bold text-base lg:text-lg truncate" dir="ltr" style={{ color: p.cardText }}>
                {surahData.englishNameTranslation} <span className="opacity-60 text-sm">({surahData.englishName})</span>
              </div>
            </div>
          </div>

          {/* About */}
          <section className={`space-y-2 px-2.5 py-3.5 rounded-2xl quran-raised-card border-0 ${isEnglishMode ? 'text-left' : 'text-right'}`} dir={isEnglishMode ? "ltr" : "rtl"} style={{ backgroundColor: p.cardBg, color: p.cardText }}>
            <div className="flex items-center justify-start gap-2 font-bold text-lg" style={{ color: p.headerAccent }}>
              <Info size={20} className="quran-3d-icon shrink-0" />
              <h3>{isEnglishMode ? "About the Surah" : "نبذة عن السورة"}</h3>
            </div>
            <p className={`w-full leading-relaxed opacity-90 text-[15.5px] sm:text-base ${isEnglishMode ? 'text-left' : 'text-right'}`} style={{ color: p.cardText }}>
              {isEnglishMode ? (details.aboutEn || `Surah ${enSurahName} is one of the blessed chapters of the Holy Quran, providing divine guidance, laws, and profound lessons for believers.`) : details.about}
            </p>
          </section>

          {/* Naming */}
          <section className={`space-y-2 px-2.5 py-3.5 rounded-2xl quran-raised-card border-0 ${isEnglishMode ? 'text-left' : 'text-right'}`} dir={isEnglishMode ? "ltr" : "rtl"} style={{ backgroundColor: p.cardBg, color: p.cardText }}>
            <div className="flex items-center justify-start gap-2 font-bold text-lg" style={{ color: p.headerAccent }}>
              <HelpCircle size={20} className="quran-3d-icon shrink-0" />
              <h3>{isEnglishMode ? "Reason for Naming" : "سبب التسمية"}</h3>
            </div>
            <p className={`w-full leading-relaxed opacity-90 text-[15.5px] sm:text-base ${isEnglishMode ? 'text-left' : 'text-right'}`} style={{ color: p.cardText }}>
              {isEnglishMode ? (details.namingEn || `Named ${enSurahName} in reference to key themes, events, or prominent subjects mentioned within this chapter.`) : details.naming}
            </p>
          </section>

          {/* Purposes */}
          <section className={`space-y-2 px-2.5 py-3.5 rounded-2xl quran-raised-card border-0 ${isEnglishMode ? 'text-left' : 'text-right'}`} dir={isEnglishMode ? "ltr" : "rtl"} style={{ backgroundColor: p.cardBg, color: p.cardText }}>
            <div className="flex items-center justify-start gap-2 font-bold text-lg" style={{ color: p.headerAccent }}>
              <BookOpen size={20} className="quran-3d-icon shrink-0" />
              <h3>{isEnglishMode ? "Purposes of the Surah" : "مقاصد السورة"}</h3>
            </div>
            <p className={`w-full leading-relaxed opacity-90 text-[15.5px] sm:text-base ${isEnglishMode ? 'text-left' : 'text-right'}`} style={{ color: p.cardText }}>
              {isEnglishMode ? (details.purposesEn || `Emphasizes core Islamic beliefs, establishment of justice, faith in Allah, and adherence to divine guidance and laws.`) : details.purposes}
            </p>
          </section>

          {/* Virtues */}
          <section className={`space-y-2 px-2.5 py-3.5 rounded-2xl quran-raised-card border-0 ${isEnglishMode ? 'text-left' : 'text-right'}`} dir={isEnglishMode ? "ltr" : "rtl"} style={{ backgroundColor: p.cardBg, color: p.cardText }}>
            <div className="flex items-center justify-start gap-2 font-bold text-lg" style={{ color: p.headerAccent }}>
              <Star size={20} className="quran-3d-icon shrink-0" />
              <h3>{isEnglishMode ? "Virtues of the Surah" : "فضل السورة"}</h3>
            </div>
            <p className={`w-full leading-relaxed opacity-90 text-[15.5px] sm:text-base ${isEnglishMode ? 'text-left' : 'text-right'}`} style={{ color: p.cardText }}>
              {isEnglishMode ? (details.virtuesEn || `Contains great blessings, spiritual light, and immense rewards for those who recite, study, and reflect upon its verses.`) : details.virtues}
            </p>
          </section>

        </div>
      </div>
    </div>
  );
};

export default SurahInfoModal;
