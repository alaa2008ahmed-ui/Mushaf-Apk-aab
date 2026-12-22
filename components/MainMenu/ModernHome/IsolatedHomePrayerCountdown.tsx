import React, { useState, useEffect, useRef } from 'react';
import { computeTimesSync } from '../../../context/PrayerTimesContext';
import { checkSupportsDST, applyOffset } from '../../../utils/prayerAndWorship/prayerTimesUtils';
import { getCityNowDate } from './modernHomeConstants';

interface IsolatedHomePrayerCountdownProps {
  times: Record<string, string>;
  config: any;
  isEn: boolean;
  isNightMode: boolean;
  isBlackTheme: boolean;
  isSkyTheme: boolean;
  isEmeraldTheme: boolean;
  isBurgundyTheme: boolean;
  formatNumber: (n: number | string) => string;
  onOpenPrayerTimes: () => void;
}

export const IsolatedHomePrayerCountdown: React.FC<IsolatedHomePrayerCountdownProps> = React.memo(({
  times,
  config,
  isEn,
  isNightMode,
  isBlackTheme,
  isSkyTheme,
  isEmeraldTheme,
  isBurgundyTheme,
  formatNumber,
  onOpenPrayerTimes,
}) => {
  const [nowDate, setNowDate] = useState<Date>(() => getCityNowDate());
  const [previewPrayerKey, setPreviewPrayerKey] = useState<string | null>(null);
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowDate(getCityNowDate());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (previewTimerRef.current) {
        clearTimeout(previewTimerRef.current);
      }
    };
  }, []);

  const handleSelectPrayerPreview = (key: string) => {
    if (previewTimerRef.current) {
      clearTimeout(previewTimerRef.current);
    }
    setPreviewPrayerKey(key);
    previewTimerRef.current = setTimeout(() => {
      setPreviewPrayerKey(null);
      previewTimerRef.current = null;
    }, 5000);
  };

  const getPrayerDateTime = (key: string, baseDate: Date) => {
    let rawTime = times?.[key];
    if (!rawTime || rawTime.includes('--')) {
      const fallbackComputed = computeTimesSync(config.location, baseDate, isEn);
      if (fallbackComputed?.timings && (fallbackComputed.timings as any)[key]) {
        rawTime = (fallbackComputed.timings as any)[key];
      }
    }
    if (!rawTime || rawTime.includes('--')) return null;

    const supportsDST = checkSupportsDST(config.location?.combinedCode, config.location?.fullCountry);
    const isSummerTimeActive = config.isSummerTime && supportsDST;
    const totalOffset = (config.prayerOffsets?.[key] || 0) + (isSummerTimeActive ? 60 : 0);
    const adjustedTime = applyOffset(rawTime, totalOffset);
    if (!adjustedTime || adjustedTime.includes('--')) return null;
    const [hours, minutes] = adjustedTime.split(':').map(Number);
    const date = new Date(baseDate);
    date.setHours(hours, minutes, 0, 0);
    return date;
  };

  const formatTime12 = (date: Date | null) => {
    if (!date) return isEn ? '--:--' : formatNumber('--:--');
    let h = date.getHours();
    const m = date.getMinutes().toString().padStart(2, '0');
    const isPM = h >= 12;
    h = h % 12 || 12;
    const hStr = h.toString().padStart(2, '0');
    if (isEn) {
      return `${hStr}:${m} ${isPM ? 'PM' : 'AM'}`;
    }
    const formattedDigits = formatNumber(`${hStr}:${m}`);
    return `${formattedDigits} ${isPM ? 'م' : 'ص'}`;
  };

  const formatTime12Compact = (date: Date | null) => {
    if (!date) return isEn ? '--:--' : formatNumber('--:--');
    let h = date.getHours();
    const m = date.getMinutes().toString().padStart(2, '0');
    const isPM = h >= 12;
    h = h % 12 || 12;
    if (isEn) {
      return `${h}:${m} ${isPM ? 'PM' : 'AM'}`;
    }
    const formattedDigits = formatNumber(`${h}:${m}`);
    return `${formattedDigits} ${isPM ? 'م' : 'ص'}`;
  };

  const today = new Date(nowDate);
  let fajrToday = getPrayerDateTime('Fajr', today);
  let dhuhrToday = getPrayerDateTime('Dhuhr', today);
  let asrToday = getPrayerDateTime('Asr', today);
  let maghribToday = getPrayerDateTime('Maghrib', today);
  let ishaToday = getPrayerDateTime('Isha', today);

  if (!fajrToday || !dhuhrToday || !asrToday || !maghribToday || !ishaToday) {
    const fallbackLoc = config.location?.lat ? config.location : { lat: 21.4225, lng: 39.8262, city: 'Makkah', cityNameAr: 'مكة المكرمة' };
    const computed = computeTimesSync(fallbackLoc, today, isEn);
    if (computed?.timings) {
      const parsePrayerTime = (timeStr: string) => {
        const [h, m] = timeStr.split(':').map(Number);
        const d = new Date(today);
        d.setHours(h, m, 0, 0);
        return d;
      };
      fajrToday = parsePrayerTime(computed.timings.Fajr);
      dhuhrToday = parsePrayerTime(computed.timings.Dhuhr);
      asrToday = parsePrayerTime(computed.timings.Asr);
      maghribToday = parsePrayerTime(computed.timings.Maghrib);
      ishaToday = parsePrayerTime(computed.timings.Isha);
    }
  }

  let prayerData = {
    nextKey: 'Dhuhr',
    nextName: isEn ? 'Dhuhr' : 'الظهر',
    nextTimeStr: '--:--',
    countdownStr: '--:--:--',
    isAfterIsha: false,
  };

  if (fajrToday && dhuhrToday && asrToday && maghribToday && ishaToday) {
    let nextKey = 'Dhuhr';
    let nextName = isEn ? 'Dhuhr' : 'الظهر';
    let nextDate = dhuhrToday;
    let isAfterIsha = false;

    if (nowDate < fajrToday) {
      nextKey = 'Fajr';
      nextName = isEn ? 'Fajr' : 'الفجر';
      nextDate = fajrToday;
    } else if (nowDate >= fajrToday && nowDate < dhuhrToday) {
      nextKey = 'Dhuhr';
      nextName = isEn ? 'Dhuhr' : 'الظهر';
      nextDate = dhuhrToday;
    } else if (nowDate >= dhuhrToday && nowDate < asrToday) {
      nextKey = 'Asr';
      nextName = isEn ? 'Asr' : 'العصر';
      nextDate = asrToday;
    } else if (nowDate >= asrToday && nowDate < maghribToday) {
      nextKey = 'Maghrib';
      nextName = isEn ? 'Maghrib' : 'المغرب';
      nextDate = maghribToday;
    } else if (nowDate >= maghribToday && nowDate < ishaToday) {
      nextKey = 'Isha';
      nextName = isEn ? 'Isha' : 'العشاء';
      nextDate = ishaToday;
    } else {
      isAfterIsha = true;
      const fajrTomorrow = new Date(fajrToday);
      fajrTomorrow.setDate(fajrTomorrow.getDate() + 1);
      nextKey = 'Fajr';
      nextName = isEn ? 'Fajr' : 'الفجر';
      nextDate = fajrTomorrow;
    }

    const diffMs = Math.max(0, nextDate.getTime() - nowDate.getTime());
    const h = Math.floor(diffMs / 3600000);
    const m = Math.floor((diffMs % 3600000) / 60000);
    const s = Math.floor((diffMs % 60000) / 1000);
    const countdownStr = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

    prayerData = {
      nextKey,
      nextName,
      nextTimeStr: formatTime12(nextDate),
      countdownStr,
      isAfterIsha,
    };
  }

  const dailyPrayers = [
    { key: 'Fajr', label: isEn ? 'Fajr' : 'الفجر', iconSrc: '/assets/3d_icons/icon_prayer_fajr.webp', date: fajrToday },
    { key: 'Dhuhr', label: isEn ? 'Dhuhr' : 'الظهر', iconSrc: '/assets/3d_icons/icon_prayer_dhuhr.webp', date: dhuhrToday },
    { key: 'Asr', label: isEn ? 'Asr' : 'العصر', iconSrc: '/assets/3d_icons/icon_prayer_asr.webp', date: asrToday },
    { key: 'Maghrib', label: isEn ? 'Maghrib' : 'المغرب', iconSrc: '/assets/3d_icons/icon_prayer_maghrib.webp', date: maghribToday },
    { key: 'Isha', label: isEn ? 'Isha' : 'العشاء', iconSrc: '/assets/3d_icons/icon_prayer_isha.webp', date: ishaToday },
  ];

  const activePrayerKey = previewPrayerKey || prayerData.nextKey;
  let displayPrayerName = prayerData.nextName;
  let displayPrayerTimeStr = prayerData.nextTimeStr;
  let displayCountdownStr = prayerData.countdownStr;

  if (previewPrayerKey) {
    const selectedPrayer = dailyPrayers.find((p) => p.key === previewPrayerKey);
    if (selectedPrayer) {
      displayPrayerName = selectedPrayer.label;
      if (selectedPrayer.date) {
        const targetDate = new Date(selectedPrayer.date);
        if (targetDate <= nowDate) {
          targetDate.setDate(targetDate.getDate() + 1);
        }
        const diffMs = Math.max(0, targetDate.getTime() - nowDate.getTime());
        const h = Math.floor(diffMs / 3600000);
        const m = Math.floor((diffMs % 3600000) / 60000);
        const s = Math.floor((diffMs % 60000) / 1000);
        displayCountdownStr = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        displayPrayerTimeStr = formatTime12(targetDate);
      }
    }
  }

  return (
    <div id="home-prayer-countdown-section" className="w-full" style={{ contain: 'layout style' }}>
      <div
        onClick={onOpenPrayerTimes}
        className="flex items-end justify-between cursor-pointer py-0.5"
        title={isEn ? 'Click to open full Prayer Times' : 'انقر لعرض مواقيت الصلاة'}
      >
        <div className="flex flex-col text-start">
          <span className="text-[11px] font-semibold text-amber-900/85">
            {isEn ? (
              <>
                Time to <span className="gold-accent-text font-extrabold">{displayPrayerName}</span> Adhan
              </>
            ) : (
              <>
                الوقت المتبقي لأذان <span className="gold-accent-text font-extrabold">{displayPrayerName}</span>
              </>
            )}
          </span>
          <span
            className="text-3xl sm:text-[2.15rem] font-cairo font-black tracking-tight text-[#451A03] tabular-nums leading-tight min-h-[2.1rem]"
            style={{ textShadow: (isNightMode || isBlackTheme) ? 'none' : '0 1px 1px rgba(255,255,255,0.8)' }}
          >
            {isEn ? displayCountdownStr : formatNumber(displayCountdownStr)}
          </span>
        </div>
        <div className="flex flex-col text-end">
          <span className="text-[11px] font-semibold text-amber-900/85">
            {isEn ? 'Adhan Time' : 'موعد الأذان'}
          </span>
          <span className="text-xl sm:text-2xl font-black text-[#5B2605] tabular-nums leading-tight">
            {displayPrayerTimeStr}
          </span>
        </div>
      </div>

      <div
        id="home-prayer-five-strip"
        className={`grid grid-cols-5 gap-1 w-full mt-2.5 pt-2.5 border-t ${(isNightMode || isBlackTheme) ? 'border-white/[0.08]' : 'border-amber-900/15'}`}
      >
        {dailyPrayers.map((p) => {
          const isActive = p.key === activePrayerKey;
          const isPassed = prayerData.isAfterIsha
            ? (p.key !== 'Fajr' && !isActive)
            : Boolean(p.date && nowDate >= p.date && !isActive);

          return (
            <button
              key={p.key}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleSelectPrayerPreview(p.key);
              }}
              className={`group flex flex-col items-center justify-start py-0.5 px-0.5 bg-transparent border-none outline-none cursor-pointer active:scale-90 transition-all duration-150 ${
                isPassed ? 'opacity-65' : 'opacity-100'
              }`}
              title={p.label}
            >
              <div className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center shrink-0">
                <img
                  src={p.iconSrc}
                  alt={p.label}
                  className={`w-full h-full object-contain pointer-events-none transition-transform duration-200 ${
                    isActive
                      ? 'scale-110 drop-shadow-[0_4px_8px_rgba(194,94,0,0.35)]'
                      : 'group-hover:scale-105 drop-shadow-[0_2px_5px_rgba(0,0,0,0.16)]'
                  }`}
                  loading="lazy"
                />
              </div>
              <span
                className={`text-[10.5px] sm:text-[11px] leading-tight truncate max-w-full mt-0.5 font-cairo ${
                  isActive ? 'font-black gold-accent-text' : 'font-bold text-amber-950'
                }`}
              >
                {p.label}
              </span>
              <span
                className={`text-[9px] sm:text-[10px] font-bold tabular-nums leading-none whitespace-nowrap mt-0.5 ${
                  isActive
                    ? (isNightMode || isBlackTheme
                        ? 'night-white-surface bg-white text-black px-1.5 py-0.5 rounded-full font-extrabold'
                        : 'golden-3d-btn px-1.5 py-0.5 rounded-full font-extrabold')
                    : 'text-amber-900/90'
                }`}
              >
                {formatTime12Compact(p.date)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});
