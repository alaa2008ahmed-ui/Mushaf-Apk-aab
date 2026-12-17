import { Coordinates, CalculationMethod, PrayerTimes } from 'adhan';
import {
  ensureFixedPrayerTimelinePersisted,
  getAdhanClipDurationSec,
  getOrCreateFixedPrayerTimeline,
} from '../models3D/shared/crowdAndPrayer/livePrayerAudioSequencer';

// Al-Masjid an-Nabawi, Al-Madinah Al-Munawwarah coordinates
const MADINAH_COORDS = new Coordinates(24.4672, 39.6111);
const MADINAH_TIMEZONE = 'Asia/Riyadh';

export const PRE_ADHAN_ARRIVAL_SEC = 15 * 60; // Begin gradual gate inflow 15 minutes BEFORE Adhan
export const POST_PRAYER_PEACE_SEC = 10;
export const DESPAWN_DURATION_SEC = 20 * 60; // 20 minutes gradual post-Tasleem gate dispersal

export const CROWD_RESUME_AFTER_TASLEEM_SEC = 5 * 60; // Resume normal plaza/interior crowd gradually 5 minutes after Tasleem
export const JANAZAH_START_AFTER_TASLEEM_SEC = 3 * 60; // Janazah prayer starts 3 minutes after Tasleem
export const JANAZAH_DURATION_SEC = 64; // 4 consecutive Takbeers standing + brief Tasleem

const PREVIEW_PREP_DEFAULT_SEC = 48;
const PREVIEW_DESPAWN_SEC = 60;
const PREVIEW_JANAZAH_START_SEC = 25;
const PREVIEW_JANAZAH_DURATION_SEC = 16;
const PREVIEW_CROWD_RESUME_SEC = 25;

export const LIVE_CROWD_PAUSE_LEAD_SEC = 60; // Keep crowd moving until 1 minute before Adhan
export const LIVE_ADHAN_SLOWDOWN_SEC = 8.0;
export const PREVIEW_ADHAN_SLOWDOWN_SEC = 1.8;
export const PRE_ADHAN_ORDER_SPLIT = 0.667; // ~2/3 fills during 15m pre-Adhan; remaining ~1/3 fills between Adhan and Iqamah
export const PREVIEW_CROWD_PAUSE_LEAD_SEC = 9.5;
export const LIVE_IQAMAH_STAND_LEAD_SEC = 0;
export const PREVIEW_IQAMAH_STAND_LEAD_SEC = 0;

/**
 * Exact Umm al-Qura / Al-Masjid an-Nabawi daily prayer configurations.
 * Iqamah delays (in minutes after Adhan):
 *   Fajr: 20m | Dhuhr: 20m | Asr: 20m | Maghrib: 10m | Isha: 20m
 * Sunnah counts:
 *   Fajr: 2 before, 0 after | Dhuhr: 4 before, 2 after | Asr: 4 before, 0 after
 *   Maghrib: 2 before, 2 after | Isha: 2 before, 2 after
 */
export const MADINAH_PRAYER_DEFINITIONS = {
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

const madinahPartsFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: MADINAH_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

/**
 * Extracts exact calendar + wall-clock components in Asia/Riyadh (UTC+3) for Al-Madinah.
 * @param {Date} now
 */
export function getMadinahTimeComponents(now = new Date()) {
  const parts = madinahPartsFmt.formatToParts(now);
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
 * Computes Umm al-Qura prayer windows in absolute UTC epoch ms for a Madinah calendar date.
 * Automatically treats Friday's Dhuhr window as Jumu'ah (2 jahri rak'ahs).
 * Includes the 15-minute pre-Adhan arrival window (`inflowStartMs`) and 15-minute dispersal (`despawnEndMs`).
 * @param {number} year
 * @param {number} month 1..12
 * @param {number} day 1..31
 */
function buildMadinahDaySchedule(year, month, day) {
  const params = CalculationMethod.UmmAlQura();
  const solarDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const isFriday = solarDate.getUTCDay() === 5;
  const pt = new PrayerTimes(MADINAH_COORDS, solarDate, params);
  const adhanDurationSec = getAdhanClipDurationSec('madinah');
  const nowMs = Date.now();

  return PRAYER_ORDER.map((id) => {
    const effectiveId = isFriday && id === 'dhuhr' ? 'jumuah' : id;
    const def = MADINAH_PRAYER_DEFINITIONS[effectiveId];
    const adhanMs = pt[id].getTime();
    const inflowStartMs = adhanMs - PRE_ADHAN_ARRIVAL_SEC * 1000;
    const adhanEndMs = adhanMs + Math.round(adhanDurationSec * 1000);
    const iqamahMs = adhanEndMs + def.iqamahDelayMin * 60 * 1000;
    const winKey = `live-${def.id}-${iqamahMs}`;
    const timeline = getOrCreateFixedPrayerTimeline('madinah', def.id, winKey, iqamahMs, {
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
      adhanMadinahClock: getMadinahTimeComponents(new Date(adhanMs)).formattedClock,
      iqamahMadinahClock: getMadinahTimeComponents(new Date(iqamahMs)).formattedClock,
    };
  });
}

/**
 * Formats seconds into MM:SS or HH:MM:SS cleanly.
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
 * MadinahPrayerSchedule:
 * Tracks live Madinah al-Munawwarah (Asia/Riyadh UTC+3) 5 daily congregation windows
 * plus full Preview / Test Mode.
 */
export class MadinahPrayerSchedule {
  constructor() {
    this.autoLiveEnabled = true;

    // Preview / Test Mode state
    this.previewActive = false;
    /** @type {'fajr'|'dhuhr'|'jumuah'|'asr'|'maghrib'|'isha'} */
    this.previewPrayerId = 'maghrib';
    this.previewTimeScale = 1;
    this.previewRelSec = -PREVIEW_PREP_DEFAULT_SEC;
    this.previewPaused = false;
    this._previewPrepTotalSec = PREVIEW_PREP_DEFAULT_SEC;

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
    const def = MADINAH_PRAYER_DEFINITIONS[prayerId] || MADINAH_PRAYER_DEFINITIONS.maghrib;
    const winKey = `preview-${def.id}-${this._previewRunId}`;
    return getOrCreateFixedPrayerTimeline('madinah', def.id, winKey, this._previewSeedMs, {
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
   * Gets today's + yesterday's/tomorrow's Madinah windows so midnight Isha/Fajr crossings are exact.
   * @param {Date} now
   */
  _getAllSurroundingWindows(now) {
    const md = getMadinahTimeComponents(now);
    const dayKey = `${md.year}-${md.month}-${md.day}`;
    if (this._cachedDayKey !== dayKey) {
      const todayUtc = Date.UTC(md.year, md.month - 1, md.day);
      const yDate = new Date(todayUtc - 86400000);
      const tDate = new Date(todayUtc + 86400000);
      this._cachedWindows = [
        ...buildMadinahDaySchedule(yDate.getUTCFullYear(), yDate.getUTCMonth() + 1, yDate.getUTCDate()),
        ...buildMadinahDaySchedule(md.year, md.month, md.day),
        ...buildMadinahDaySchedule(tDate.getUTCFullYear(), tDate.getUTCMonth() + 1, tDate.getUTCDate()),
      ];
      this._cachedDayKey = dayKey;
    }
    return { md, windows: this._cachedWindows };
  }

  setAutoLiveEnabled(enabled) {
    this.autoLiveEnabled = Boolean(enabled);
  }

  /**
   * Starts immediate Preview / Test Mode for any Madinah prayer (including Jumu'ah).
   * @param {'fajr'|'dhuhr'|'jumuah'|'asr'|'maghrib'|'isha'} prayerId
   * @param {{
   *   startStage?: 'preparation' | 'praying' | 'tasleem' | 'post_peace' | 'despawning',
   *   prepRemainingSec?: number,
   *   timeScale?: number,
   * }} [opts]
   */
  startPreviewPrayer(prayerId = 'maghrib', opts = {}) {
    const def = MADINAH_PRAYER_DEFINITIONS[prayerId] || MADINAH_PRAYER_DEFINITIONS.maghrib;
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
    const { md, windows } = this._getAllSurroundingWindows(now);
    const nowMs = now.getTime();

    let nextReal = null;
    for (let i = 0; i < windows.length; i++) {
      if (windows[i].iqamahMs > nowMs) {
        nextReal = windows[i];
        break;
      }
    }

    if (this.previewActive) {
      const def = MADINAH_PRAYER_DEFINITIONS[this.previewPrayerId];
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
          madinahClock: md.formattedClock,
          phase: 'NORMAL',
          active: false,
          prayer: null,
          timeline: null,
          adhanDurationSec: getAdhanClipDurationSec('madinah'),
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
          crowdPaused: false,
          crowdSpeedScale: 1,
          crowdDensityScale: 1,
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
      let crowdPaused = true;
      let crowdSpeedScale = 0;
      let crowdDensityScale = 0;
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
          const previewCrowdCutoffSec = Math.min(
            2.2,
            Math.max(1.0, preAdhanTotalSec * (LIVE_CROWD_PAUSE_LEAD_SEC / PRE_ADHAN_ARRIVAL_SEC) * 1.8)
          );
          crowdPaused = adhanRemainingSec <= previewCrowdCutoffSec;
          crowdSpeedScale = crowdPaused
            ? 0
            : adhanRemainingSec > previewCrowdCutoffSec + adhanSlowdownSec
              ? 1
              : Math.max(
                  0,
                  Math.min(1, (adhanRemainingSec - previewCrowdCutoffSec) / Math.max(0.3, adhanSlowdownSec))
                );
          if (crowdPaused) {
            crowdDensityScale = 0;
          } else {
            const rampSpan = Math.max(1, preAdhanTotalSec - previewCrowdCutoffSec);
            const r = Math.max(0, Math.min(1, elapsedPrep / rampSpan));
            crowdDensityScale = 1.0 - 0.85 * r;
          }
        } else {
          const p = Math.min(1, Math.max(0, this.previewRelSec - adhanPoint) / postAdhanSpan);
          scatterFillTarget = PRE_ADHAN_ORDER_SPLIT + (1.0 - PRE_ADHAN_ORDER_SPLIT) * p;
          crowdPaused = true;
          crowdSpeedScale = 0;
          crowdDensityScale = 0;
        }
        prayerElapsedSec = 0;
      } else if (this.previewRelSec < prayDur) {
        phase = 'PRAYING';
        prayerElapsedSec = this.previewRelSec;
        crowdPaused = true;
        crowdSpeedScale = 0;
        crowdDensityScale = 0;
      } else if (this.previewRelSec < prayDur + POST_PRAYER_PEACE_SEC) {
        phase = 'POST_PRAYER_PEACE';
        prayerElapsedSec = prayDur;
        crowdPaused = true;
        crowdSpeedScale = 0;
        crowdDensityScale = 0;
      } else {
        phase = 'DESPAWNING';
        prayerElapsedSec = prayDur;
        const postElapsed = Math.max(0, this.previewRelSec - prayDur);
        despawnProgress = Math.max(
          0,
          Math.min(1, (this.previewRelSec - (prayDur + POST_PRAYER_PEACE_SEC)) / PREVIEW_DESPAWN_SEC)
        );
        if (postElapsed < PREVIEW_CROWD_RESUME_SEC) {
          crowdPaused = true;
          crowdSpeedScale = 0;
          crowdDensityScale = 0;
        } else {
          const resumeSpan = Math.max(
            4,
            POST_PRAYER_PEACE_SEC + PREVIEW_DESPAWN_SEC - PREVIEW_CROWD_RESUME_SEC
          );
          const resumeU = Math.max(0, Math.min(1, (postElapsed - PREVIEW_CROWD_RESUME_SEC) / resumeSpan));
          crowdPaused = false;
          crowdSpeedScale = Math.min(1, 0.25 + 0.75 * Math.min(1, resumeU / 0.35));
          crowdDensityScale = Math.min(1, 0.08 + 0.92 * resumeU);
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
        madinahClock: md.formattedClock,
        phase,
        active: true,
        prayer: {
          ...def,
          prayerDurSec: prayDur,
          adhanMadinahClock: md.formattedClock,
          iqamahMadinahClock: md.formattedClock,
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
        crowdPaused,
        crowdSpeedScale,
        crowdDensityScale,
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

    // Live Real-Time Madinah Schedule (starts 15 minutes before Adhan, disperses over 20 minutes post-Tasleem)
    if (this.autoLiveEnabled) {
      for (let i = 0; i < windows.length; i++) {
        const w = windows[i];
        const winKey = `live-${w.id}-${w.iqamahMs}`;
        const maxPossibleEndMs = w.despawnEndMs + 30 * 60 * 1000;

        if (nowMs >= w.inflowStartMs && nowMs < maxPossibleEndMs) {
          const activeTimeline =
            nowMs >= w.iqamahMs
              ? ensureFixedPrayerTimelinePersisted('madinah', w.id, winKey, w.iqamahMs)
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
          let crowdPaused = true;
          let crowdSpeedScale = 0;
          let crowdDensityScale = 0;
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
              crowdPaused = adhanRemainingSec <= LIVE_CROWD_PAUSE_LEAD_SEC;
              crowdSpeedScale = crowdPaused
                ? 0
                : adhanRemainingSec > LIVE_CROWD_PAUSE_LEAD_SEC + adhanSlowdownSec
                  ? 1
                  : Math.max(
                      0,
                      Math.min(
                        1,
                        (adhanRemainingSec - LIVE_CROWD_PAUSE_LEAD_SEC) /
                          Math.max(1, adhanSlowdownSec)
                      )
                    );
              if (crowdPaused) {
                crowdDensityScale = 0;
              } else {
                const rampSpan = Math.max(1, preAdhanTotalSec - LIVE_CROWD_PAUSE_LEAD_SEC);
                const r = Math.max(0, Math.min(1, elapsedPrepSec / rampSpan));
                crowdDensityScale = 1.0 - 0.85 * r;
              }
            } else {
              const sinceAdhanStartSec = Math.max(0, (nowMs - w.adhanMs) / 1000);
              const p = Math.min(1, sinceAdhanStartSec / totalAdhanWindowSec);
              scatterFillTarget = PRE_ADHAN_ORDER_SPLIT + (1.0 - PRE_ADHAN_ORDER_SPLIT) * p;
              crowdPaused = true;
              crowdSpeedScale = 0;
              crowdDensityScale = 0;
            }
          } else if (nowMs < effectiveTasleemEndMs) {
            phase = 'PRAYING';
            prayerElapsedSec = Math.max(0, (nowMs - w.iqamahMs) / 1000);
            crowdPaused = true;
            crowdSpeedScale = 0;
            crowdDensityScale = 0;
          } else if (nowMs < effectivePostPeaceEndMs) {
            phase = 'POST_PRAYER_PEACE';
            prayerElapsedSec = livePrayerDurSec;
            crowdPaused = true;
            crowdSpeedScale = 0;
            crowdDensityScale = 0;
          } else {
            phase = 'DESPAWNING';
            prayerElapsedSec = livePrayerDurSec;
            const postElapsed = Math.max(0, (nowMs - effectiveTasleemEndMs) / 1000);
            despawnProgress = Math.max(
              0,
              Math.min(1, (nowMs - effectivePostPeaceEndMs) / (DESPAWN_DURATION_SEC * 1000))
            );
            if (postElapsed < CROWD_RESUME_AFTER_TASLEEM_SEC) {
              crowdPaused = true;
              crowdSpeedScale = 0;
              crowdDensityScale = 0;
            } else {
              const resumeSpan = Math.max(
                10,
                POST_PRAYER_PEACE_SEC + DESPAWN_DURATION_SEC - CROWD_RESUME_AFTER_TASLEEM_SEC
              );
              const resumeU = Math.max(
                0,
                Math.min(1, (postElapsed - CROWD_RESUME_AFTER_TASLEEM_SEC) / resumeSpan)
              );
              crowdPaused = false;
              crowdSpeedScale = Math.min(1, 0.25 + 0.75 * Math.min(1, resumeU / 0.25));
              crowdDensityScale = Math.min(1, 0.08 + 0.92 * resumeU);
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
            madinahClock: md.formattedClock,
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
            crowdPaused,
            crowdSpeedScale,
            crowdDensityScale,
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
      madinahClock: md.formattedClock,
      phase: 'NORMAL',
      active: false,
      prayer: null,
      timeline: null,
      adhanDurationSec: getAdhanClipDurationSec('madinah'),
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
      crowdPaused: false,
      crowdSpeedScale: 1,
      crowdDensityScale: 1,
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
