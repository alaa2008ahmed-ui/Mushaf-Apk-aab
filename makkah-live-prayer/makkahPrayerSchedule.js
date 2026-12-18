import { Coordinates, CalculationMethod, PrayerTimes } from 'adhan';
import {
  ensureFixedPrayerTimelinePersisted,
  getAdhanClipDurationSec,
  getOrCreateFixedPrayerTimeline,
} from '../models3D/shared/crowdAndPrayer/livePrayerAudioSequencer';

const MAKKAH_COORDS = new Coordinates(21.4225, 39.8262);
const MAKKAH_TIMEZONE = 'Asia/Riyadh';

export const PRE_ADHAN_ARRIVAL_SEC = 15 * 60; // Begin gradual gate inflow 15 minutes BEFORE Adhan
export const POST_PRAYER_PEACE_SEC = 10;
export const DESPAWN_DURATION_SEC = 20 * 60; // 20 minutes gradual post-Tasleem gate dispersal

export const JANAZAH_START_AFTER_TASLEEM_SEC = 3 * 60; // Janazah prayer starts 3 minutes after Tasleem
export const JANAZAH_DURATION_SEC = 64; // 4 consecutive Takbeers standing + brief Tasleem
export const UMRAH_RESUME_AFTER_TASLEEM_SEC = JANAZAH_START_AFTER_TASLEEM_SEC + JANAZAH_DURATION_SEC + 1; // Resume Tawaf & Sa'i smoothly right after Janazah finishes

const PREVIEW_PREP_DEFAULT_SEC = 48;
const PREVIEW_DESPAWN_SEC = 60;
const PREVIEW_JANAZAH_START_SEC = 25;
const PREVIEW_JANAZAH_DURATION_SEC = 16;
const PREVIEW_UMRAH_RESUME_SEC = PREVIEW_JANAZAH_START_SEC + PREVIEW_JANAZAH_DURATION_SEC;

export const LIVE_UMRAH_CUTOFF_BEFORE_ADHAN_SEC = 60; // Keep Tawaf & Sa'i moving until 1 minute before Adhan
export const LIVE_ADHAN_SLOWDOWN_SEC = 8.0;
export const PREVIEW_ADHAN_SLOWDOWN_SEC = 1.8;
export const PRE_ADHAN_ORDER_SPLIT = 0.667; // ~2/3 fills during 15m pre-Adhan; remaining ~1/3 fills between Adhan and Iqamah
export const LIVE_IQAMAH_STAND_LEAD_SEC = 0;
export const PREVIEW_IQAMAH_STAND_LEAD_SEC = 0;

/**
 * Exact Umm al-Qura / Masjid al-Haram daily prayer configurations.
 * Iqamah delays (in minutes after Adhan):
 *   Fajr: 20m | Dhuhr: 20m | Asr: 20m | Maghrib: 10m | Isha: 20m
 * Sunnah counts:
 *   Fajr: 2 before, 0 after | Dhuhr: 4 before, 2 after | Asr: 4 before, 0 after
 *   Maghrib: 2 before, 2 after | Isha: 2 before, 2 after
 */
export const MAKKAH_PRAYER_DEFINITIONS = {
  fajr: {
    id: 'fajr',
    nameAr: 'صلاة الفجر',
    nameEn: 'Fajr Prayer',
    rakahs: 2,
    preSunnahRakahs: 2,
    postSunnahRakahs: 0,
    iqamahDelayMin: 20,
    lightingHint: 'night',
  },
  dhuhr: {
    id: 'dhuhr',
    nameAr: 'صلاة الظهر',
    nameEn: 'Dhuhr Prayer',
    rakahs: 4,
    preSunnahRakahs: 4,
    postSunnahRakahs: 2,
    iqamahDelayMin: 20,
    lightingHint: 'day',
  },
  jumuah: {
    id: 'jumuah',
    nameAr: 'صلاة الجمعة',
    nameEn: "Jumu'ah Prayer",
    rakahs: 2,
    preSunnahRakahs: 2,
    postSunnahRakahs: 2,
    iqamahDelayMin: 20,
    lightingHint: 'day',
  },
  asr: {
    id: 'asr',
    nameAr: 'صلاة العصر',
    nameEn: 'Asr Prayer',
    rakahs: 4,
    preSunnahRakahs: 4,
    postSunnahRakahs: 0,
    iqamahDelayMin: 20,
    lightingHint: 'day',
  },
  maghrib: {
    id: 'maghrib',
    nameAr: 'صلاة المغرب',
    nameEn: 'Maghrib Prayer',
    rakahs: 3,
    preSunnahRakahs: 2,
    postSunnahRakahs: 2,
    iqamahDelayMin: 15,
    lightingHint: 'sunset',
  },
  isha: {
    id: 'isha',
    nameAr: 'صلاة العشاء',
    nameEn: 'Isha Prayer',
    rakahs: 4,
    preSunnahRakahs: 2,
    postSunnahRakahs: 2,
    iqamahDelayMin: 20,
    lightingHint: 'night',
  },
};

const PRAYER_ORDER = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

const makkahPartsFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: MAKKAH_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

/**
 * Extracts exact calendar + wall-clock components in Asia/Riyadh (UTC+3).
 * @param {Date} now
 */
export function getMakkahTimeComponents(now = new Date()) {
  const parts = makkahPartsFmt.formatToParts(now);
  const map = {};
  for (let i = 0; i < parts.length; i++) {
    map[parts[i].type] = Number(parts[i].value);
  }
  const hour = map.hour === 24 ? 0 : map.hour;
  const weekday = new Date(Date.UTC(map.year, map.month - 1, map.day, 12, 0, 0)).getUTCDay();
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    weekday,
    isFriday: weekday === 5,
    hour,
    minute: map.minute,
    second: map.second,
    formattedClock: `${String(hour).padStart(2, '0')}:${String(map.minute).padStart(2, '0')}:${String(map.second).padStart(2, '0')}`,
  };
}

/**
 * Computes Umm al-Qura prayer windows in absolute UTC epoch ms for a Makkah calendar date.
 * Automatically treats Friday's Dhuhr window as Jumu'ah (2 jahri rak'ahs).
 * Includes the 15-minute pre-Adhan arrival window (`inflowStartMs`) and 15-minute dispersal (`despawnEndMs`).
 * @param {number} year
 * @param {number} month 1..12
 * @param {number} day 1..31
 */
function buildMakkahDaySchedule(year, month, day) {
  const params = CalculationMethod.UmmAlQura();
  const solarDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const isFriday = solarDate.getUTCDay() === 5;
  const pt = new PrayerTimes(MAKKAH_COORDS, solarDate, params);
  const adhanDurationSec = getAdhanClipDurationSec('makkah');
  const nowMs = Date.now();

  return PRAYER_ORDER.map((id) => {
    const effectiveId = isFriday && id === 'dhuhr' ? 'jumuah' : id;
    const def = MAKKAH_PRAYER_DEFINITIONS[effectiveId];
    const adhanMs = pt[id].getTime();
    const inflowStartMs = adhanMs - PRE_ADHAN_ARRIVAL_SEC * 1000;
    const adhanEndMs = adhanMs + Math.round(adhanDurationSec * 1000);
    const iqamahMs = adhanEndMs + def.iqamahDelayMin * 60 * 1000;
    const winKey = `live-${def.id}-${iqamahMs}`;
    const timeline = getOrCreateFixedPrayerTimeline('makkah', def.id, winKey, iqamahMs, {
      persist: nowMs >= iqamahMs && nowMs < iqamahMs + (600 + DESPAWN_DURATION_SEC) * 1000,
    });
    const prayerDurSec = timeline.totalDurationSec;
    const tasleemEndMs = iqamahMs + prayerDurSec * 1000;
    const postPeaceEndMs = tasleemEndMs + POST_PRAYER_PEACE_SEC * 1000;
    const despawnEndMs = postPeaceEndMs + DESPAWN_DURATION_SEC * 1000;

    return {
      ...def,
      inflowStartMs,
      adhanMs,
      adhanEndMs,
      iqamahMs,
      adhanDurationSec,
      prayerDurSec,
      timeline,
      tasleemEndMs,
      postPeaceEndMs,
      despawnEndMs,
      adhanMakkahClock: getMakkahTimeComponents(new Date(adhanMs)).formattedClock,
      iqamahMakkahClock: getMakkahTimeComponents(new Date(iqamahMs)).formattedClock,
    };
  });
}

/**
 * Formats seconds/ms into MM:SS or HH:MM:SS cleanly.
 * @param {number} totalSec
 */
export function formatDurationClock(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const remS = s % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(remS).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(remS).padStart(2, '0')}`;
}

/**
 * Computes realistic accelerating crowd inflow fraction [0.01..1.0] across [-15m Adhan .. Iqamah]:
 * early steady flow prior to Adhan followed by denser waves between Adhan and Iqamah,
 * reaching 100% capacity strictly at Iqamah.
 */
function computeAcceleratingFillFraction(elapsedMs, totalMs) {
  const linear = Math.max(0, Math.min(1, elapsedMs / Math.max(1000, totalMs)));
  return Math.max(0.01, Math.min(1, Math.pow(linear, 1.32)));
}

/**
 * MakkahPrayerSchedule:
 * Tracks live Makkah (Asia/Riyadh UTC+3) 5 daily congregation windows plus full Preview / Test Mode.
 */
export class MakkahPrayerSchedule {
  constructor() {
    this.autoLiveEnabled = true;

    // Preview / Test Mode state
    this.previewActive = false;
    /** @type {'fajr'|'dhuhr'|'jumuah'|'asr'|'maghrib'|'isha'} */
    this.previewPrayerId = 'maghrib';
    this.previewTimeScale = 1;
    /** Simulated timeline cursor relative to Iqamah = 0: negative = Prep/Inflow, >=0 = Praying/Peace/Despawn */
    this.previewRelSec = -PREVIEW_PREP_DEFAULT_SEC;
    this._previewPrepTotalSec = PREVIEW_PREP_DEFAULT_SEC;
    this.previewPaused = false;

    this._cachedDayKey = '';
    this._cachedWindows = [];

    // Audio-driven prayer duration synchronization
    this._previewRunId = 1;
    this._previewSeedMs = Date.now();
    this._audioHoldKey = '';
    this._audioHoldActive = false;
    this._audioCompletedKey = '';
    this._audioTasleemEndMs = 0;
  }

  _getPreviewTimeline(prayerId) {
    const def = MAKKAH_PRAYER_DEFINITIONS[prayerId] || MAKKAH_PRAYER_DEFINITIONS.maghrib;
    const winKey = `preview-${def.id}-${this._previewRunId}`;
    return getOrCreateFixedPrayerTimeline('makkah', def.id, winKey, this._previewSeedMs, {
      persist: false,
    });
  }

  /**
   * Keeps PRAYING phase active while the audio-driven prayer sequencer is running.
   * @param {string} key
   * @param {boolean} active
   */
  setAudioPrayerHold(key, active) {
    this._audioHoldKey = key || '';
    this._audioHoldActive = Boolean(active);
    if (active && this._audioCompletedKey === key) {
      this._audioCompletedKey = '';
      this._audioTasleemEndMs = 0;
    }
  }

  /**
   * Called the moment Tasleem audio finishes so preview schedule transitions cleanly.
   * @param {string} key
   * @param {number} [completedNowMs]
   */
  markAudioPrayerCompleted(key, completedNowMs = Date.now()) {
    this._audioHoldKey = key || '';
    this._audioHoldActive = false;
    this._audioCompletedKey = key || '';
    this._audioTasleemEndMs = completedNowMs;
    if (this.previewActive) {
      const tl = this._getPreviewTimeline(this.previewPrayerId);
      if (this.previewRelSec >= 0 && this.previewRelSec < tl.totalDurationSec) {
        this.previewRelSec = tl.totalDurationSec;
      }
    }
  }

  clearAudioSyncState() {
    this._audioHoldKey = '';
    this._audioHoldActive = false;
    this._audioCompletedKey = '';
    this._audioTasleemEndMs = 0;
  }

  /**
   * Gets yesterday's + today's + tomorrow's Makkah windows so midnight Isha/Fajr crossings are exact.
   * @param {Date} now
   */
  _getAllSurroundingWindows(now) {
    const mk = getMakkahTimeComponents(now);
    const dayKey = `${mk.year}-${mk.month}-${mk.day}`;
    if (this._cachedDayKey !== dayKey) {
      const todayUtc = Date.UTC(mk.year, mk.month - 1, mk.day);
      const yDate = new Date(todayUtc - 86400000);
      const tDate = new Date(todayUtc + 86400000);
      this._cachedWindows = [
        ...buildMakkahDaySchedule(yDate.getUTCFullYear(), yDate.getUTCMonth() + 1, yDate.getUTCDate()),
        ...buildMakkahDaySchedule(mk.year, mk.month, mk.day),
        ...buildMakkahDaySchedule(tDate.getUTCFullYear(), tDate.getUTCMonth() + 1, tDate.getUTCDate()),
      ];
      this._cachedDayKey = dayKey;
    }
    return { mk, windows: this._cachedWindows };
  }

  setAutoLiveEnabled(enabled) {
    this.autoLiveEnabled = Boolean(enabled);
  }

  /**
   * Starts immediate Preview / Test Mode for any Makkah prayer (including Jumu'ah).
   * @param {'fajr'|'dhuhr'|'jumuah'|'asr'|'maghrib'|'isha'} prayerId
   * @param {{
   *   startStage?: 'preparation' | 'praying' | 'tasleem' | 'post_peace' | 'despawning',
   *   prepRemainingSec?: number,
   *   timeScale?: number,
   * }} [opts]
   */
  startPreviewPrayer(prayerId = 'maghrib', opts = {}) {
    const def = MAKKAH_PRAYER_DEFINITIONS[prayerId] || MAKKAH_PRAYER_DEFINITIONS.maghrib;
    this.previewPrayerId = def.id;
    this.previewActive = true;
    this.previewPaused = false;
    this._previewRunId += 1;
    this._previewSeedMs = Date.now();
    this.clearAudioSyncState();
    if (opts.timeScale !== undefined) {
      this.previewTimeScale = Math.max(0.5, Math.min(20, opts.timeScale));
    }

    const tl = this._getPreviewTimeline(def.id);
    const prayDur = tl.totalDurationSec;
    const stage = opts.startStage || 'preparation';
    if (stage === 'preparation') {
      const rem = opts.prepRemainingSec !== undefined ? opts.prepRemainingSec : PREVIEW_PREP_DEFAULT_SEC;
      this.previewRelSec = -Math.max(4, rem);
      this._previewPrepTotalSec = Math.max(4, rem);
    } else if (stage === 'praying') {
      this.previewRelSec = 0;
      this._previewPrepTotalSec = PREVIEW_PREP_DEFAULT_SEC;
    } else if (stage === 'tasleem') {
      this.previewRelSec = Math.max(0, tl.tasleemStartSec);
      this._previewPrepTotalSec = PREVIEW_PREP_DEFAULT_SEC;
    } else if (stage === 'post_peace') {
      this.previewRelSec = prayDur;
      this._previewPrepTotalSec = PREVIEW_PREP_DEFAULT_SEC;
    } else if (stage === 'despawning') {
      this.previewRelSec = prayDur + POST_PRAYER_PEACE_SEC;
      this._previewPrepTotalSec = PREVIEW_PREP_DEFAULT_SEC;
    }
  }

  setPreviewTimeScale(scale) {
    this.previewTimeScale = Math.max(0.5, Math.min(20, Number(scale) || 1));
  }

  setPreviewPaused(paused) {
    this.previewPaused = Boolean(paused);
  }

  jumpPreviewToStage(stage) {
    if (!this.previewActive) {
      this.startPreviewPrayer(this.previewPrayerId, { startStage: stage });
      return;
    }
    this._previewRunId += 1;
    this._previewSeedMs = Date.now();
    this.clearAudioSyncState();
    const tl = this._getPreviewTimeline(this.previewPrayerId);
    const prayDur = tl.totalDurationSec;
    if (stage === 'preparation') {
      this.previewRelSec = -PREVIEW_PREP_DEFAULT_SEC;
      this._previewPrepTotalSec = PREVIEW_PREP_DEFAULT_SEC;
    } else if (stage === 'praying') {
      this.previewRelSec = 0;
    } else if (stage === 'tasleem') {
      this.previewRelSec = Math.max(0, tl.tasleemStartSec);
    } else if (stage === 'post_peace') {
      this.previewRelSec = prayDur;
    } else if (stage === 'despawning') {
      this.previewRelSec = prayDur + POST_PRAYER_PEACE_SEC;
    }
  }

  stopPreviewMode() {
    this.previewActive = false;
    this.previewPaused = false;
    this.previewTimeScale = 1;
    this.clearAudioSyncState();
  }

  /**
   * Advances preview clock (if active) and computes current live/preview schedule snapshot.
   * @param {number} dtSec
   * @param {Date} [now]
   */
  evaluate(dtSec, now = new Date()) {
    const { mk, windows } = this._getAllSurroundingWindows(now);
    const nowMs = now.getTime();

    // Find next upcoming real Makkah prayer for HUD display even during Preview mode
    let nextReal = null;
    for (let i = 0; i < windows.length; i++) {
      if (windows[i].iqamahMs > nowMs) {
        nextReal = windows[i];
        break;
      }
    }

    if (this.previewActive) {
      const def = MAKKAH_PRAYER_DEFINITIONS[this.previewPrayerId];
      const winKey = `preview-${def.id}-${this._previewRunId}`;
      const previewTimeline = this._getPreviewTimeline(def.id);
      const prayDur = previewTimeline.totalDurationSec;
      const totalPostEnd = prayDur + POST_PRAYER_PEACE_SEC + PREVIEW_DESPAWN_SEC;

      if (!this.previewPaused) {
        this.previewRelSec += dtSec * this.previewTimeScale;
      }

      if (this.previewRelSec >= totalPostEnd) {
        this.stopPreviewMode();
        return {
          windowKey: '',
          isPreview: false,
          autoLiveEnabled: this.autoLiveEnabled,
          makkahClock: mk.formattedClock,
          phase: 'NORMAL',
          active: false,
          prayer: null,
          timeline: null,
          adhanDurationSec: getAdhanClipDurationSec('makkah'),
          prayerElapsedSec: 0,
          prayerDurationSec: 0,
          prepRemainingSec: 0,
          prepTotalSec: 0,
          adhanRemainingSec: 0,
          adhanElapsedSec: 0,
          postAdhanSec: 0,
          postAdhanTotalSec: 0,
          isPreAdhan: false,
          isAdhanActive: false,
          umrahPaused: false,
          umrahSpeedScale: 1,
          umrahDensityScale: 1,
          janazahActive: false,
          janazahElapsedSec: 0,
          janazahDurationSec: JANAZAH_DURATION_SEC,
          iqamahStandActive: false,
          iqamahStandLeadSec: LIVE_IQAMAH_STAND_LEAD_SEC,
          fillProgress: 0,
          scatterFillTarget: 0,
          despawnProgress: 0,
          despawnDurationSec: DESPAWN_DURATION_SEC,
          despawnElapsedSec: 0,
          nextPrayer: nextReal,
          nextPrayerInSec: nextReal ? Math.max(0, (nextReal.adhanMs - nowMs) / 1000) : 0,
          previewTimeScale: this.previewTimeScale,
          previewPaused: false,
        };
      }

      const prepTotal = this._previewPrepTotalSec || PREVIEW_PREP_DEFAULT_SEC;
      const adhanPoint = -prepTotal * 0.54;
      const preAdhanTotalSec = Math.max(1, prepTotal + adhanPoint);
      const postAdhanSpan = Math.max(4, -adhanPoint);
      const previewAdhanDurSec = Math.min(8.5, Math.max(2.5, postAdhanSpan * 0.34));
      const adhanEndPoint = adhanPoint + previewAdhanDurSec;
      const postAdhanTotalSec = Math.max(4, -adhanEndPoint);
      const adhanSlowdownSec = Math.min(PREVIEW_ADHAN_SLOWDOWN_SEC, preAdhanTotalSec * 0.3);
      const iqamahStandLeadSec = Math.min(PREVIEW_IQAMAH_STAND_LEAD_SEC, postAdhanTotalSec * 0.22);

      let phase = 'PRAYING';
      let fillProgress = 1;
      let scatterFillTarget = 1;
      let despawnProgress = 0;
      let prayerElapsedSec = 0;
      let prepRemainingSec = 0;
      let adhanRemainingSec = 0;
      let adhanElapsedSec = 0;
      let postAdhanSec = 999;
      let isPreAdhan = false;
      let isAdhanActive = false;
      let umrahPaused = true;
      let umrahSpeedScale = 0;
      let umrahDensityScale = 0;
      let janazahActive = false;
      let janazahElapsedSec = 0;
      let iqamahStandActive = false;

      if (this.previewRelSec < 0) {
        phase = 'ADHAN_PREPARATION';
        const elapsedPrep = Math.max(0, prepTotal + this.previewRelSec);
        fillProgress = Math.max(0.01, Math.min(1, elapsedPrep / prepTotal));
        isPreAdhan = this.previewRelSec < adhanPoint;
        isAdhanActive = !isPreAdhan && this.previewRelSec < adhanEndPoint;
        adhanRemainingSec = isPreAdhan ? Math.max(0, adhanPoint - this.previewRelSec) : 0;
        adhanElapsedSec = isPreAdhan
          ? 0
          : Math.max(0, Math.min(previewAdhanDurSec, this.previewRelSec - adhanPoint));
        postAdhanSec = isPreAdhan || isAdhanActive
          ? 0
          : Math.max(0, this.previewRelSec - adhanEndPoint);
        prepRemainingSec = isPreAdhan || isAdhanActive
          ? postAdhanTotalSec
          : Math.max(0, -this.previewRelSec);
        iqamahStandActive = false;

        if (isPreAdhan) {
          const u = Math.min(1, elapsedPrep / preAdhanTotalSec);
          scatterFillTarget = Math.max(
            0.01,
            Math.min(
              PRE_ADHAN_ORDER_SPLIT,
              0.01 + (PRE_ADHAN_ORDER_SPLIT - 0.01) * Math.pow(u, 1.02)
            )
          );
          const previewUmrahCutoffSec = Math.min(
            2.2,
            Math.max(1.0, preAdhanTotalSec * (LIVE_UMRAH_CUTOFF_BEFORE_ADHAN_SEC / PRE_ADHAN_ARRIVAL_SEC) * 1.8)
          );
          umrahPaused = adhanRemainingSec <= previewUmrahCutoffSec;
          umrahSpeedScale = umrahPaused
            ? 0
            : adhanRemainingSec > previewUmrahCutoffSec + adhanSlowdownSec
              ? 1
              : Math.max(
                  0,
                  Math.min(1, (adhanRemainingSec - previewUmrahCutoffSec) / Math.max(0.3, adhanSlowdownSec))
                );
          if (umrahPaused) {
            umrahDensityScale = 0;
          } else {
            const rampSpan = Math.max(1, preAdhanTotalSec - previewUmrahCutoffSec);
            const r = Math.max(0, Math.min(1, elapsedPrep / rampSpan));
            umrahDensityScale = 1.0 - 0.85 * r;
          }
        } else {
          const p = Math.min(1, Math.max(0, this.previewRelSec - adhanPoint) / postAdhanSpan);
          scatterFillTarget = PRE_ADHAN_ORDER_SPLIT + (1.0 - PRE_ADHAN_ORDER_SPLIT) * p;
          umrahPaused = true;
          umrahSpeedScale = 0;
          umrahDensityScale = 0;
        }
        prayerElapsedSec = 0;
      } else if (this.previewRelSec < prayDur) {
        phase = 'PRAYING';
        prayerElapsedSec = this.previewRelSec;
        umrahPaused = true;
        umrahSpeedScale = 0;
        umrahDensityScale = 0;
      } else if (this.previewRelSec < prayDur + POST_PRAYER_PEACE_SEC) {
        phase = 'POST_PRAYER_PEACE';
        prayerElapsedSec = prayDur;
        umrahPaused = true;
        umrahSpeedScale = 0;
        umrahDensityScale = 0;
      } else {
        phase = 'DESPAWNING';
        prayerElapsedSec = prayDur;
        const postElapsed = Math.max(0, this.previewRelSec - prayDur);
        despawnProgress = Math.max(
          0,
          Math.min(1, (this.previewRelSec - (prayDur + POST_PRAYER_PEACE_SEC)) / PREVIEW_DESPAWN_SEC)
        );
        if (postElapsed < PREVIEW_UMRAH_RESUME_SEC) {
          umrahPaused = true;
          umrahSpeedScale = 0;
          umrahDensityScale = 0;
        } else {
          const resumeSpan = Math.max(
            4,
            POST_PRAYER_PEACE_SEC + PREVIEW_DESPAWN_SEC - PREVIEW_UMRAH_RESUME_SEC
          );
          const resumeU = Math.max(0, Math.min(1, (postElapsed - PREVIEW_UMRAH_RESUME_SEC) / resumeSpan));
          umrahPaused = false;
          umrahSpeedScale = Math.min(1, 0.30 + 0.70 * Math.min(1, resumeU / 0.35));
          umrahDensityScale = Math.min(1, 0.28 + 0.72 * Math.pow(resumeU, 0.75));
        }
        if (
          postElapsed >= PREVIEW_JANAZAH_START_SEC &&
          postElapsed < PREVIEW_JANAZAH_START_SEC + PREVIEW_JANAZAH_DURATION_SEC
        ) {
          janazahActive = true;
          janazahElapsedSec = postElapsed - PREVIEW_JANAZAH_START_SEC;
        }
      }

      return {
        windowKey: winKey,
        isPreview: true,
        autoLiveEnabled: this.autoLiveEnabled,
        makkahClock: mk.formattedClock,
        phase,
        active: true,
        prayer: {
          ...def,
          prayerDurSec: prayDur,
          adhanMakkahClock: mk.formattedClock,
          iqamahMakkahClock: mk.formattedClock,
        },
        timeline: previewTimeline,
        adhanDurationSec: previewAdhanDurSec,
        prayerElapsedSec,
        prayerDurationSec: prayDur,
        prepRemainingSec,
        prepTotalSec: prepTotal,
        adhanRemainingSec,
        adhanElapsedSec,
        postAdhanSec,
        postAdhanTotalSec,
        isPreAdhan,
        isAdhanActive,
        umrahPaused,
        umrahSpeedScale,
        umrahDensityScale,
        janazahActive,
        janazahElapsedSec,
        janazahDurationSec: PREVIEW_JANAZAH_DURATION_SEC,
        iqamahStandActive,
        iqamahStandLeadSec,
        fillProgress,
        scatterFillTarget,
        despawnProgress,
        despawnDurationSec: PREVIEW_DESPAWN_SEC,
        despawnElapsedSec: despawnProgress * PREVIEW_DESPAWN_SEC,
        nextPrayer: nextReal,
        nextPrayerInSec: nextReal ? Math.max(0, (nextReal.adhanMs - nowMs) / 1000) : 0,
        previewTimeScale: this.previewTimeScale,
        previewPaused: this.previewPaused,
      };
    }

    // Live Real-Time Makkah Schedule (starts 15 minutes before Adhan, disperses over 15 minutes post-Tasleem)
    if (this.autoLiveEnabled) {
      for (let i = 0; i < windows.length; i++) {
        const w = windows[i];
        const winKey = `live-${w.id}-${w.iqamahMs}`;
        const maxPossibleEndMs = w.despawnEndMs + 30 * 60 * 1000;

        if (nowMs >= w.inflowStartMs && nowMs < maxPossibleEndMs) {
          const activeTimeline =
            nowMs >= w.iqamahMs
              ? ensureFixedPrayerTimelinePersisted('makkah', w.id, winKey, w.iqamahMs)
              : w.timeline;
          const livePrayerDurSec = activeTimeline
            ? activeTimeline.totalDurationSec
            : w.prayerDurSec;
          const effectiveTasleemEndMs = w.iqamahMs + livePrayerDurSec * 1000;
          const effectivePostPeaceEndMs = effectiveTasleemEndMs + POST_PRAYER_PEACE_SEC * 1000;
          const effectiveDespawnEndMs = effectivePostPeaceEndMs + DESPAWN_DURATION_SEC * 1000;

          if (nowMs >= effectiveDespawnEndMs) {
            continue;
          }
          const prepTotalSec = Math.max(1, (w.iqamahMs - w.inflowStartMs) / 1000);
          const preAdhanTotalSec = Math.max(1, (w.adhanMs - w.inflowStartMs) / 1000);
          const totalAdhanWindowSec = Math.max(1, (w.iqamahMs - w.adhanMs) / 1000);
          const postAdhanTotalSec = Math.max(1, (w.iqamahMs - w.adhanEndMs) / 1000);
          const adhanSlowdownSec = LIVE_ADHAN_SLOWDOWN_SEC;
          const iqamahStandLeadSec = LIVE_IQAMAH_STAND_LEAD_SEC;

          let phase = 'NORMAL';
          let fillProgress = 1;
          let scatterFillTarget = 1;
          let despawnProgress = 0;
          let prayerElapsedSec = 0;
          let prepRemainingSec = 0;
          let adhanRemainingSec = 0;
          let adhanElapsedSec = 0;
          let postAdhanSec = 999;
          let isPreAdhan = false;
          let isAdhanActive = false;
          let umrahPaused = true;
          let umrahSpeedScale = 0;
          let umrahDensityScale = 0;
          let janazahActive = false;
          let janazahElapsedSec = 0;
          let iqamahStandActive = false;

          if (nowMs < w.iqamahMs) {
            phase = 'ADHAN_PREPARATION';
            const elapsedMs = nowMs - w.inflowStartMs;
            fillProgress = computeAcceleratingFillFraction(elapsedMs, w.iqamahMs - w.inflowStartMs);
            isPreAdhan = nowMs < w.adhanMs;
            isAdhanActive = !isPreAdhan && nowMs < w.adhanEndMs;
            adhanRemainingSec = isPreAdhan ? Math.max(0, (w.adhanMs - nowMs) / 1000) : 0;
            adhanElapsedSec = isPreAdhan
              ? 0
              : Math.max(0, Math.min(w.adhanDurationSec, (nowMs - w.adhanMs) / 1000));
            postAdhanSec = isPreAdhan || isAdhanActive
              ? 0
              : Math.max(0, (nowMs - w.adhanEndMs) / 1000);
            prepRemainingSec = isPreAdhan || isAdhanActive
              ? postAdhanTotalSec
              : Math.max(0, (w.iqamahMs - nowMs) / 1000);
            iqamahStandActive = false;

            if (isPreAdhan) {
              const elapsedPrepSec = Math.max(0, elapsedMs / 1000);
              const u = Math.min(1, elapsedPrepSec / preAdhanTotalSec);
              scatterFillTarget = Math.max(
                0.01,
                Math.min(
                  PRE_ADHAN_ORDER_SPLIT,
                  0.01 + (PRE_ADHAN_ORDER_SPLIT - 0.01) * Math.pow(u, 1.02)
                )
              );
              umrahPaused = adhanRemainingSec <= LIVE_UMRAH_CUTOFF_BEFORE_ADHAN_SEC;
              umrahSpeedScale = umrahPaused
                ? 0
                : adhanRemainingSec > LIVE_UMRAH_CUTOFF_BEFORE_ADHAN_SEC + adhanSlowdownSec
                  ? 1
                  : Math.max(
                      0,
                      Math.min(
                        1,
                        (adhanRemainingSec - LIVE_UMRAH_CUTOFF_BEFORE_ADHAN_SEC) /
                          Math.max(1, adhanSlowdownSec)
                      )
                    );
              if (umrahPaused) {
                umrahDensityScale = 0;
              } else {
                const rampSpan = Math.max(1, preAdhanTotalSec - LIVE_UMRAH_CUTOFF_BEFORE_ADHAN_SEC);
                const r = Math.max(0, Math.min(1, elapsedPrepSec / rampSpan));
                umrahDensityScale = 1.0 - 0.85 * r;
              }
            } else {
              const sinceAdhanStartSec = Math.max(0, (nowMs - w.adhanMs) / 1000);
              const p = Math.min(1, sinceAdhanStartSec / totalAdhanWindowSec);
              scatterFillTarget = PRE_ADHAN_ORDER_SPLIT + (1.0 - PRE_ADHAN_ORDER_SPLIT) * p;
              umrahPaused = true;
              umrahSpeedScale = 0;
              umrahDensityScale = 0;
            }
          } else if (nowMs < effectiveTasleemEndMs) {
            phase = 'PRAYING';
            prayerElapsedSec = Math.max(0, (nowMs - w.iqamahMs) / 1000);
            umrahPaused = true;
            umrahSpeedScale = 0;
            umrahDensityScale = 0;
          } else if (nowMs < effectivePostPeaceEndMs) {
            phase = 'POST_PRAYER_PEACE';
            prayerElapsedSec = livePrayerDurSec;
            umrahPaused = true;
            umrahSpeedScale = 0;
            umrahDensityScale = 0;
          } else {
            phase = 'DESPAWNING';
            prayerElapsedSec = livePrayerDurSec;
            const postElapsed = Math.max(0, (nowMs - effectiveTasleemEndMs) / 1000);
            despawnProgress = Math.max(
              0,
              Math.min(1, (nowMs - effectivePostPeaceEndMs) / (DESPAWN_DURATION_SEC * 1000))
            );
            if (postElapsed < UMRAH_RESUME_AFTER_TASLEEM_SEC) {
              umrahPaused = true;
              umrahSpeedScale = 0;
              umrahDensityScale = 0;
            } else {
              const resumeSpan = Math.max(
                10,
                POST_PRAYER_PEACE_SEC + DESPAWN_DURATION_SEC - UMRAH_RESUME_AFTER_TASLEEM_SEC
              );
              const resumeU = Math.max(
                0,
                Math.min(1, (postElapsed - UMRAH_RESUME_AFTER_TASLEEM_SEC) / resumeSpan)
              );
              umrahPaused = false;
              umrahSpeedScale = Math.min(1, 0.30 + 0.70 * Math.min(1, resumeU / 0.25));
              umrahDensityScale = Math.min(1, 0.28 + 0.72 * Math.pow(resumeU, 0.75));
            }
            if (
              postElapsed >= JANAZAH_START_AFTER_TASLEEM_SEC &&
              postElapsed < JANAZAH_START_AFTER_TASLEEM_SEC + JANAZAH_DURATION_SEC
            ) {
              janazahActive = true;
              janazahElapsedSec = postElapsed - JANAZAH_START_AFTER_TASLEEM_SEC;
            }
          }

          return {
            windowKey: winKey,
            isPreview: false,
            autoLiveEnabled: true,
            makkahClock: mk.formattedClock,
            phase,
            active: true,
            prayer: {
              ...w,
              prayerDurSec: livePrayerDurSec,
            },
            timeline: activeTimeline,
            adhanDurationSec: w.adhanDurationSec,
            prayerElapsedSec,
            prayerDurationSec: livePrayerDurSec,
            prepRemainingSec,
            prepTotalSec,
            adhanRemainingSec,
            adhanElapsedSec,
            postAdhanSec,
            postAdhanTotalSec,
            isPreAdhan,
            isAdhanActive,
            umrahPaused,
            umrahSpeedScale,
            umrahDensityScale,
            janazahActive,
            janazahElapsedSec,
            janazahDurationSec: JANAZAH_DURATION_SEC,
            iqamahStandActive,
            iqamahStandLeadSec,
            fillProgress,
            scatterFillTarget,
            despawnProgress,
            despawnDurationSec: DESPAWN_DURATION_SEC,
            despawnElapsedSec: despawnProgress * DESPAWN_DURATION_SEC,
            nextPrayer: nextReal,
            nextPrayerInSec: nextReal ? Math.max(0, (nextReal.adhanMs - nowMs) / 1000) : 0,
            previewTimeScale: 1,
            previewPaused: false,
          };
        }
      }
    }

    return {
      windowKey: '',
      isPreview: false,
      autoLiveEnabled: this.autoLiveEnabled,
      makkahClock: mk.formattedClock,
      phase: 'NORMAL',
      active: false,
      prayer: null,
      timeline: null,
      adhanDurationSec: getAdhanClipDurationSec('makkah'),
      prayerElapsedSec: 0,
      prayerDurationSec: 0,
      prepRemainingSec: 0,
      prepTotalSec: 0,
      adhanRemainingSec: 0,
      adhanElapsedSec: 0,
      postAdhanSec: 0,
      postAdhanTotalSec: 0,
      isPreAdhan: false,
      isAdhanActive: false,
      umrahPaused: false,
      umrahSpeedScale: 1,
      umrahDensityScale: 1,
      janazahActive: false,
      janazahElapsedSec: 0,
      janazahDurationSec: JANAZAH_DURATION_SEC,
      iqamahStandActive: false,
      iqamahStandLeadSec: LIVE_IQAMAH_STAND_LEAD_SEC,
      fillProgress: 0,
      scatterFillTarget: 0,
      despawnProgress: 0,
      despawnDurationSec: DESPAWN_DURATION_SEC,
      despawnElapsedSec: 0,
      nextPrayer: nextReal,
      nextPrayerInSec: nextReal ? Math.max(0, (nextReal.adhanMs - nowMs) / 1000) : 0,
      previewTimeScale: 1,
      previewPaused: false,
    };
  }
}
