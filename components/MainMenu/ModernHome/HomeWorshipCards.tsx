import React from 'react';
import { Check, ChevronDown, ChevronLeft, RotateCcw } from 'lucide-react';
import moment from 'moment-hijri';
import { toArabic } from '../../QuranReader/constants';
import { DEFAULT_PHRASES } from '../../../data/adhkarAndDuas/tasbeehData';
import { getPhraseDisplay } from '../../../utils/prayerAndWorship/tasbeehTranslations';
import { useTheme } from '../../../context/ThemeContext';

interface MiniProgressCircleProps {
  pct: number;
  size?: number;
  accentColor: string;
  trackFill: string;
  borderStroke: string;
  activeBorderStroke: string;
  label: string;
}

const MiniProgressCircle: React.FC<MiniProgressCircleProps> = ({
  pct,
  size = 18,
  accentColor,
  trackFill,
  borderStroke,
  activeBorderStroke,
  label,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  const cx = 12;
  const cy = 12;
  const r = 9.5;

  let sectorPath = '';
  if (clamped > 0 && clamped < 100) {
    const endAngle = -Math.PI / 2 + (clamped / 100) * Math.PI * 2;
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const largeArcFlag = clamped > 50 ? 1 : 0;
    sectorPath = `M ${cx} ${cy} L ${cx} ${cy - r} A ${r} ${r} 0 ${largeArcFlag} 1 ${x2.toFixed(3)} ${y2.toFixed(3)} Z`;
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="shrink-0 block"
      role="img"
      aria-label={label}
    >
      <title>{label}</title>
      <circle
        cx={cx}
        cy={cy}
        r={r}
        style={{
          fill: clamped >= 100 ? accentColor : trackFill,
          stroke: 'none',
        }}
      />
      {sectorPath && (
        <path
          d={sectorPath}
          style={{
            fill: accentColor,
            stroke: 'none',
          }}
        />
      )}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        style={{
          fill: 'none',
          stroke: clamped > 0 ? activeBorderStroke : borderStroke,
          strokeWidth: 1.6,
        }}
      />
    </svg>
  );
};

interface HomeTrackerCardProps {
  isEn: boolean;
  isRTL: boolean;
  isNightMode: boolean;
  isBlackTheme: boolean;
  totalDailyProgress: number;
  scoreBreakdown: {
    totalEarned: number;
    totalAvailable: number;
    fardPoints: number;
    nawafilPoints: number;
    quranPoints: number;
    adhkarPoints: number;
    ethicsPoints: number;
  };
  dailyWirdStatus: { isDone: boolean; hasPlan: boolean; progressPct?: number; prefix: string; highlight: string };
  formatNumber: (n: number | string) => string;
  onNavigate: (pageId: string, params?: any) => void;
}

export const HomeTrackerCard: React.FC<HomeTrackerCardProps> = ({
  isEn,
  isRTL,
  isNightMode,
  isBlackTheme,
  totalDailyProgress,
  scoreBreakdown,
  dailyWirdStatus,
  formatNumber,
  onNavigate,
}) => {
  const { homeThemeVariant } = useTheme();
  const isDark = isNightMode || isBlackTheme;

  const circleColors = isDark
    ? {
        accentColor: '#F59E0B',
        trackFill: 'rgba(255, 255, 255, 0.12)',
        borderStroke: 'rgba(255, 255, 255, 0.35)',
        activeBorderStroke: '#FBBF24',
      }
    : homeThemeVariant === 'sky'
      ? {
          accentColor: '#0369a1',
          trackFill: 'rgba(255, 255, 255, 0.6)',
          borderStroke: 'rgba(3, 105, 161, 0.42)',
          activeBorderStroke: '#0369a1',
        }
      : homeThemeVariant === 'emerald'
        ? {
            accentColor: '#047857',
            trackFill: 'rgba(255, 255, 255, 0.6)',
            borderStroke: 'rgba(4, 120, 87, 0.42)',
            activeBorderStroke: '#047857',
          }
        : homeThemeVariant === 'burgundy'
          ? {
              accentColor: '#881337',
              trackFill: 'rgba(255, 255, 255, 0.6)',
              borderStroke: 'rgba(136, 19, 55, 0.42)',
              activeBorderStroke: '#881337',
            }
          : {
              accentColor: '#c25e00',
              trackFill: 'rgba(255, 255, 255, 0.52)',
              borderStroke: 'rgba(120, 53, 15, 0.38)',
              activeBorderStroke: '#c25e00',
            };

  const buttonCircleColors = isDark
    ? {
        accentColor: '#D97706',
        trackFill: 'rgba(217, 119, 6, 0.16)',
        borderStroke: 'rgba(180, 83, 9, 0.55)',
        activeBorderStroke: '#B45309',
      }
    : {
        accentColor: '#FFFFFF',
        trackFill: 'rgba(255, 255, 255, 0.2)',
        borderStroke: 'rgba(255, 255, 255, 0.72)',
        activeBorderStroke: '#FFFFFF',
      };

  const fardPct = Math.min(100, Math.round((scoreBreakdown.fardPoints / 35) * 100));
  const nawafilPct = Math.min(100, Math.round((scoreBreakdown.nawafilPoints / 13) * 100));
  const quranPct = Math.max(
    dailyWirdStatus.isDone ? 100 : 0,
    Math.min(100, Math.round((scoreBreakdown.quranPoints / 15) * 100))
  );
  const adhkarPct = Math.min(100, Math.round((scoreBreakdown.adhkarPoints / 15) * 100));
  const parentsPct = Math.min(100, Math.round((scoreBreakdown.ethicsPoints / 15) * 100));

  const sections = [
    { key: 'fard', label: isEn ? 'Obligatory Prayers' : 'الصلوات المكتوبة', pct: fardPct, route: 'habit-tracker' },
    { key: 'nawafil', label: isEn ? 'Nawafil Prayers' : 'صلوات النوافل', pct: nawafilPct, route: 'habit-tracker' },
    { key: 'quran', label: isEn ? 'Quran Wird' : 'الورد القرآني', pct: quranPct, route: 'daily-wird' },
    { key: 'adhkar', label: isEn ? 'Adhkar' : 'الأذكار', pct: adhkarPct, route: 'habit-tracker' },
    { key: 'parents', label: isEn ? 'Kindness to Parents' : 'بر الوالدين', pct: parentsPct, route: 'habit-tracker' },
  ];

  const [firstSection, ...otherSections] = sections;
  const firstSectionLabel = isEn
    ? `${firstSection.label}: ${firstSection.pct}%`
    : `${firstSection.label}: %${formatNumber(firstSection.pct)}`;

  const totalLabel = isEn
    ? `Total Daily Progress: ${totalDailyProgress}%`
    : `الإنجاز اليومي الإجمالي: %${formatNumber(totalDailyProgress)}`;

  const dailyWirdProgressPct = typeof dailyWirdStatus.progressPct === 'number'
    ? dailyWirdStatus.progressPct
    : (dailyWirdStatus.isDone ? 100 : 0);

  const dailyWirdLabel = isEn
    ? `Daily Wird Progress: ${dailyWirdProgressPct}%`
    : `تقدم الورد اليومي: %${formatNumber(dailyWirdProgressPct)}`;

  return (
    <div className="w-full golden-3d-card p-3.5 sm:p-4 select-none">
      <div className="flex items-center justify-between w-full mb-2">
        <span className="card-header-title text-xs sm:text-sm font-bold text-[#451A03] dark:text-amber-100 font-cairo">
          {isEn ? 'Worship & Daily Wird Tracker' : 'متابعة العبادات والورد اليومي'}
        </span>
      </div>

      <div className="grid grid-cols-2 items-center gap-x-4 sm:gap-x-6 gap-y-1.5 my-1.5">
        <div
          key={firstSection.key}
          className={`w-full flex items-center justify-between gap-1.5 py-1 px-0.5 bg-transparent border-0 border-b text-start ${
            isDark ? 'border-white/[0.08]' : 'border-amber-900/10'
          }`}
        >
          <span className="text-[11px] sm:text-xs font-bold font-cairo text-[#451A03] dark:text-amber-100 truncate">
            {firstSection.label}
          </span>

          <MiniProgressCircle
            pct={firstSection.pct}
            size={20}
            label={firstSectionLabel}
            {...circleColors}
          />
        </div>

        <div className="flex items-center justify-end shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('habit-tracker')}
            className="px-3 py-1.5 rounded-full golden-3d-pill-btn font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer shadow-xs shrink-0"
          >
            <MiniProgressCircle
              pct={totalDailyProgress}
              size={17}
              label={totalLabel}
              {...buttonCircleColors}
            />
            <span>{isEn ? 'Habit Tracker' : 'مربي العبادات'}</span>
            <ChevronLeft className={`w-3.5 h-3.5 ${isRTL ? '' : 'rotate-180'}`} />
          </button>
        </div>

        {otherSections.map((section) => {
          const sectionLabel = isEn
            ? `${section.label}: ${section.pct}%`
            : `${section.label}: %${formatNumber(section.pct)}`;

          return (
            <div
              key={section.key}
              className={`w-full flex items-center justify-between gap-1.5 py-1 px-0.5 bg-transparent border-0 border-b text-start ${
                isDark ? 'border-white/[0.08]' : 'border-amber-900/10'
              }`}
            >
              <span className="text-[11px] sm:text-xs font-bold font-cairo text-[#451A03] dark:text-amber-100 truncate">
                {section.label}
              </span>

              <MiniProgressCircle
                pct={section.pct}
                size={20}
                label={sectionLabel}
                {...circleColors}
              />
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 text-xs font-semibold pt-2 mt-1.5 border-t border-amber-300/60">
        <div className="flex flex-col items-start gap-0.5 min-w-0 text-start">
          <div className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-amber-900/85 dark:text-amber-200/80 truncate max-w-full">
            {dailyWirdStatus.prefix && (
              <span>{dailyWirdStatus.prefix}</span>
            )}
            <span className={`font-extrabold gold-accent-text ${dailyWirdStatus.isDone ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-950 dark:text-amber-100'}`}>
              {dailyWirdStatus.highlight}
            </span>
          </div>
        </div>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('daily-wird')}
            className="px-3 py-1.5 rounded-full golden-3d-pill-btn font-bold text-xs flex items-center gap-1.5 shrink-0 active:scale-95 transition-all cursor-pointer shadow-xs"
            title={isEn ? 'Daily Wird' : 'الورد اليومي'}
          >
            <MiniProgressCircle
              pct={dailyWirdProgressPct}
              size={17}
              label={dailyWirdLabel}
              {...buttonCircleColors}
            />
            <span>{isEn ? 'Daily Wird' : 'الورد اليومي'}</span>
            <ChevronLeft className={`w-3.5 h-3.5 ${isRTL ? '' : 'rotate-180'}`} />
          </button>
        </div>
      </div>
    </div>
  );
};

interface HomeQuickTasbeehCardProps {
  showQuickTasbeeh: boolean;
  isEn: boolean;
  isRTL: boolean;
  language: string;
  isNightMode: boolean;
  isBlackTheme: boolean;
  isSkyTheme: boolean;
  isEmeraldTheme: boolean;
  isBurgundyTheme: boolean;
  quickCount: number;
  setQuickCount: React.Dispatch<React.SetStateAction<number>>;
  selectedQuickPhraseText: string;
  setSelectedQuickPhraseText: React.Dispatch<React.SetStateAction<string>>;
  quickTarget: number;
  setQuickTarget: React.Dispatch<React.SetStateAction<number>>;
  totalTodayTasbeeh: number;
  setTotalTodayTasbeeh: React.Dispatch<React.SetStateAction<number>>;
  isDhikrMenuOpen: boolean;
  setIsDhikrMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isTargetMenuOpen: boolean;
  setIsTargetMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  getQuickTasbeehPhrases: () => { id: number; text: string }[];
  onNavigate: (pageId: string, params?: any) => void;
}

export const HomeQuickTasbeehCard: React.FC<HomeQuickTasbeehCardProps> = ({
  showQuickTasbeeh,
  isEn,
  isRTL,
  language,
  isNightMode,
  isBlackTheme,
  isSkyTheme,
  isEmeraldTheme,
  isBurgundyTheme,
  quickCount,
  setQuickCount,
  selectedQuickPhraseText,
  setSelectedQuickPhraseText,
  quickTarget,
  setQuickTarget,
  totalTodayTasbeeh,
  setTotalTodayTasbeeh,
  isDhikrMenuOpen,
  setIsDhikrMenuOpen,
  isTargetMenuOpen,
  setIsTargetMenuOpen,
  getQuickTasbeehPhrases,
  onNavigate,
}) => {
  if (!showQuickTasbeeh) return null;

  const availablePhrases = getQuickTasbeehPhrases();
  const currentDisplayPhrase = selectedQuickPhraseText || (availablePhrases[0]?.text || DEFAULT_PHRASES[0].text);

  const handleIncrementQuick = (e: React.MouseEvent) => {
    e.stopPropagation();

    if (quickCount >= quickTarget) {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate([150, 80, 150]); } catch {}
      }
      return;
    }

    const newCount = quickCount + 1;
    setQuickCount(newCount);
    setTotalTodayTasbeeh(prev => prev + 1);

    try {
      localStorage.setItem('quick_tasbeeh_home_count', String(newCount));
      const todayStr = moment().format('YYYY-MM-DD');
      const savedSettings = localStorage.getItem('mushaf_tasbeeh_settings');
      const settings = savedSettings ? JSON.parse(savedSettings) : {};
      const dailyStats = settings.dailyStats || [];
      const todayIdx = dailyStats.findIndex((s: any) => s.date === todayStr);
      if (todayIdx >= 0) {
        dailyStats[todayIdx].count += 1;
      } else {
        dailyStats.push({ date: todayStr, count: 1 });
      }
      settings.dailyStats = dailyStats;
      localStorage.setItem('mushaf_tasbeeh_settings', JSON.stringify(settings));
    } catch (err) {}

    if (newCount === quickTarget) {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate([120, 60, 120, 60, 200]); } catch {}
      }
    } else {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(30); } catch {}
      }
    }
  };

  const handleResetQuick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setQuickCount(0);
    try {
      localStorage.setItem('quick_tasbeeh_home_count', '0');
    } catch {}
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(40); } catch {}
    }
  };

  return (
    <div
      id="modern-card-container-quick-tasbeeh"
      className={`w-full golden-3d-card p-4 sm:p-5 select-none transition-all duration-300 relative ${
        isDhikrMenuOpen || isTargetMenuOpen ? 'z-50' : 'z-20'
      }`}
    >
      <div className="flex items-center justify-between w-full mb-3">
        <div className="flex flex-col text-start">
          <span className="card-header-title text-xs sm:text-sm font-bold text-[#451A03] dark:text-amber-100 font-cairo">
            {isEn ? 'Quick Tasbeeh & Instant Dhikr' : 'التسبيح السريع والذِّكر اللحظي'}
          </span>
          <span className="text-[11px] text-amber-900/85 dark:text-amber-200/80 font-medium mt-0.5">
            {isEn
              ? `Today's total: ${totalTodayTasbeeh} tasbeehs`
              : `إجمالي تسبيحات اليوم: ${toArabic(totalTodayTasbeeh)} تسبيحة`}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-3 relative z-30">
        <div className="relative flex-1 min-w-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsDhikrMenuOpen(prev => !prev);
              setIsTargetMenuOpen(false);
            }}
            className="w-full py-2 px-3 rounded-xl white-3d-card-btn font-bold text-xs flex items-center justify-between transition-all active:scale-[0.99] cursor-pointer hover:brightness-[1.02] shadow-xs"
          >
            <span className="truncate font-amiri text-xs sm:text-sm font-bold text-[#1C1917] dark:text-amber-100">
              {getPhraseDisplay(currentDisplayPhrase, isEn ? 'en' : 'ar')}
            </span>
            <ChevronDown className={`w-4 h-4 shrink-0 text-[#1C1917] dark:text-amber-200 transition-transform duration-200 ${isDhikrMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {isDhikrMenuOpen && (
            <div
              className={`absolute z-50 top-full mt-1.5 w-full rounded-2xl shadow-2xl p-1.5 space-y-1 max-h-56 overflow-y-auto font-cairo border ${
                isNightMode || isBlackTheme
                  ? 'bg-zinc-900/95 border-zinc-700/80 text-zinc-100'
                  : isSkyTheme
                    ? 'bg-sky-50/95 border-sky-300/60 text-sky-950'
                    : isEmeraldTheme
                      ? 'bg-emerald-50/95 border-emerald-300/60 text-emerald-950'
                      : isBurgundyTheme
                        ? 'bg-rose-50/95 border-rose-300/60 text-rose-950'
                        : 'bg-amber-50/95 border-amber-400/60 text-amber-950'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              {availablePhrases.map((p) => {
                const isSelected = p.text === currentDisplayPhrase;
                return (
                  <button
                    key={`dhikr-option-${p.id}`}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedQuickPhraseText(p.text);
                      try { localStorage.setItem('quick_tasbeeh_selected_phrase', p.text); } catch {}
                      setIsDhikrMenuOpen(false);
                    }}
                    className={`w-full text-start px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? (isSkyTheme ? 'bg-sky-600 text-white shadow-xs' : isEmeraldTheme ? 'bg-emerald-600 text-white shadow-xs' : isBurgundyTheme ? 'bg-rose-800 text-white shadow-xs' : 'bg-amber-600 text-white shadow-xs')
                        : (isNightMode || isBlackTheme ? 'text-amber-100 hover:bg-zinc-800' : isSkyTheme ? 'text-sky-950 hover:bg-sky-100' : isEmeraldTheme ? 'text-emerald-950 hover:bg-emerald-100' : isBurgundyTheme ? 'text-rose-950 hover:bg-rose-100' : 'text-amber-950 hover:bg-amber-100')
                    }`}
                  >
                    <span className="font-amiri text-xs sm:text-sm truncate">
                      {getPhraseDisplay(p.text, isEn ? 'en' : 'ar')}
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="relative w-28 sm:w-32 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsTargetMenuOpen(prev => !prev);
              setIsDhikrMenuOpen(false);
            }}
            className="w-full py-2 px-2.5 rounded-xl white-3d-card-btn font-bold text-xs flex items-center justify-between transition-all active:scale-[0.99] cursor-pointer hover:brightness-[1.02] shadow-xs"
          >
            <span className="truncate font-cairo text-[#1C1917] dark:text-amber-100">
              {isEn ? `${quickTarget}` : `${toArabic(quickTarget)}`}
            </span>
            <ChevronDown className={`w-4 h-4 shrink-0 text-[#1C1917] dark:text-amber-200 transition-transform duration-200 ${isTargetMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {isTargetMenuOpen && (
            <div
              className={`absolute z-50 top-full mt-1.5 w-full rounded-2xl shadow-2xl p-1.5 space-y-1 font-cairo border ${
                isNightMode || isBlackTheme
                  ? 'bg-zinc-900/95 border-zinc-700/80 text-zinc-100'
                  : isSkyTheme
                    ? 'bg-sky-50/95 border-sky-300/60 text-sky-950'
                    : isEmeraldTheme
                      ? 'bg-emerald-50/95 border-emerald-300/60 text-emerald-950'
                      : isBurgundyTheme
                        ? 'bg-rose-50/95 border-rose-300/60 text-rose-950'
                        : 'bg-amber-50/95 border-amber-400/60 text-amber-950'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              {[33, 50, 99, 100].map((num) => {
                const isSelected = num === quickTarget;
                return (
                  <button
                    key={`target-option-${num}`}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setQuickTarget(num);
                      try { localStorage.setItem('quick_tasbeeh_target', String(num)); } catch {}
                      setIsTargetMenuOpen(false);
                    }}
                    className={`w-full text-center px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? (isSkyTheme ? 'bg-sky-600 text-white shadow-xs' : isEmeraldTheme ? 'bg-emerald-600 text-white shadow-xs' : isBurgundyTheme ? 'bg-rose-800 text-white shadow-xs' : 'bg-amber-600 text-white shadow-xs')
                        : (isNightMode || isBlackTheme ? 'text-amber-100 hover:bg-zinc-800' : isSkyTheme ? 'text-sky-950 hover:bg-sky-100' : isEmeraldTheme ? 'text-emerald-950 hover:bg-emerald-100' : isBurgundyTheme ? 'text-rose-950 hover:bg-rose-100' : 'text-amber-950 hover:bg-amber-100')
                    }`}
                  >
                    <span>{isEn ? num : toArabic(num)}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="w-full text-center py-2.5 px-3 mb-3 rounded-xl white-3d-card-btn shadow-xs select-none">
        <p className="text-sm sm:text-base font-bold text-[#1C1917] dark:text-amber-100 font-amiri leading-relaxed">
          {getPhraseDisplay(currentDisplayPhrase, isEn ? 'en' : 'ar')}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2.5 my-1">
        <button
          type="button"
          onClick={handleIncrementQuick}
          className={`flex-1 min-w-0 py-2 sm:py-2.5 px-3 rounded-xl sm:rounded-2xl golden-3d-btn font-extrabold text-white flex items-center justify-center active:scale-95 transition-all duration-150 cursor-pointer shadow-md relative overflow-hidden group ${
            quickCount >= quickTarget ? 'ring-2 ring-emerald-500' : ''
          }`}
          title={isEn ? 'Tap to Tasbeeh' : 'انقر للتسبيح'}
        >
          <span
            className="text-lg sm:text-xl font-black font-cairo tracking-wider drop-shadow-md leading-none py-0.5 truncate inline-flex items-center justify-center gap-1.5"
            dir="ltr"
          >
            <span>{isEn ? quickCount : toArabic(quickCount)}</span>
            <span className="opacity-75 mx-0.5">/</span>
            <span>{isEn ? quickTarget : toArabic(quickTarget)}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={handleResetQuick}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full white-3d-card-btn flex items-center justify-center text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40 active:scale-90 transition-all cursor-pointer shrink-0"
          title={isEn ? 'Reset Counter' : 'إعادة ضبط العداد'}
        >
          <RotateCcw className="w-4 h-4 stroke-[2.5]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tasbeeh')}
          className="px-3.5 py-1.5 rounded-full golden-3d-pill-btn font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer shadow-xs shrink-0"
          title={isEn ? 'Open Full Tasbeeh' : 'فتح السبحة'}
        >
          <span>{isEn ? 'Tasbeeh' : 'السبحة'}</span>
          <ChevronLeft className={`w-3.5 h-3.5 ${isRTL ? '' : 'rotate-180'}`} />
        </button>
      </div>
    </div>
  );
};
