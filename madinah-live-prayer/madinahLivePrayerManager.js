import { generateNabawiCongregationGrid } from './nabawiCongregationGridGenerator.js';
import {
  DESPAWN_DURATION_SEC,
  MADINAH_PRAYER_DEFINITIONS,
  MadinahPrayerSchedule,
  POST_PRAYER_PEACE_SEC,
} from './madinahPrayerSchedule.js';
import {
  evaluateAuthenticNabawiCongregationPose,
  evaluateJanazahPose,
  isAuthenticPrayerStaticHold,
  NabawiSynchronizedPrayerAnimator,
} from './nabawiSynchronizedPrayerAnimator.js';
import { createEmptySalahPose } from '../models3D/shared/crowdAndPrayer/unifiedPrayerSystem';
import { LivePrayerAudioSequencer } from '../models3D/shared/crowdAndPrayer/livePrayerAudioSequencer';

const _diagPose = createEmptySalahPose();

/**
 * MadinahLivePrayerManager:
 * Master controller coordinating real-time Madinah al-Munawwarah (Asia/Riyadh UTC+3)
 * 5 daily congregation windows, full-capacity Qiblah-facing (+Z) congregation grid,
 * 60 FPS dual-tier prayer animation, normal crowd suspension & restoration, and GPU disposal.
 */
export class MadinahLivePrayerManager {
  /**
   * @param {import('../models3D/masjidNabawi/scene/typesAndContext').NabawiSceneContext} ctx
   */
  constructor(ctx) {
    this.ctx = ctx;
    this.schedule = new MadinahPrayerSchedule();
    this.animator = new NabawiSynchronizedPrayerAnimator(ctx);
    this.audioSequencer = new LivePrayerAudioSequencer('madinah');

    this.layout = null;
    this._layoutColliderCount = 0;
    this._wasActive = false;
    this._lastEmitMs = 0;
    this._lastEmittedKey = '';
    this._lastEmittedCount = -1;
    this._lastUpdateTimeSec = null;
    this._prewarmTimerId = null;
    this._isRefreshing = false;

    /** @type {Set<(snap: any) => void>} */
    this._listeners = new Set();

    // Runtime state exposed to Masjid an-Nabawi crowd update & HUD
    this.shouldPauseCrowd = false;
    this.crowdSpeedScale = 1.0;
    this.crowdDensityScale = 1.0;
    this.hideConflictingSceneCrowd = false;

    this.audioSequencer.setOnStateChange(() => {
      if (!this._isRefreshing) {
        this._refreshImmediate();
      }
    });

    this.audioSequencer.setOnPrayerCompleted(() => {
      const preSnap = this.schedule.evaluate(0);
      if (preSnap.windowKey) {
        this.schedule.markAudioPrayerCompleted(preSnap.windowKey, Date.now());
      }
      this._refreshImmediate();
    });

    this._lastSnapshot = this._buildSnapshot(
      this.schedule.evaluate(0),
      1,
      'qiyam',
      this.audioSequencer.getPoseSnapshot()
    );
  }

  /**
   * Called once wall/pillar/umbrella colliders & crowdSystem are initialized (in initCrowdStage)
   * so background pre-generation captures every obstacle with zero first-activation hitch.
   */
  schedulePrewarm() {
    if (this.layout || this._prewarmTimerId !== null || typeof window === 'undefined') return;
    const runPrewarm = () => {
      this._prewarmTimerId = null;
      if (!this.layout) {
        try {
          this._ensureLayout();
        } catch {}
      }
    };
    const ric = window.requestIdleCallback;
    if (typeof ric === 'function') {
      this._prewarmTimerId = ric(runPrewarm, { timeout: 3000 });
    } else {
      this._prewarmTimerId = window.setTimeout(runPrewarm, 1200);
    }
  }

  _ensureLayout() {
    if (!this.ctx.collidersReady) {
      return null;
    }
    const curColliderCount =
      (this.ctx.wallAabbs?.length || 0) + (this.ctx.circleCols?.length || 0);
    if (this.layout && curColliderCount !== this._layoutColliderCount) {
      this.layout = null;
    }
    if (!this.layout) {
      this.layout = generateNabawiCongregationGrid(this.ctx);
      this._layoutColliderCount = curColliderCount;
    }
    return this.layout;
  }

  _buildSnapshot(sched, currentRakah, currentRukn, audioSnap) {
    const active = Boolean(sched.active);
    const rakahs = sched.prayer ? sched.prayer.rakahs : 0;
    const isStaticHold = Boolean(
      active &&
        !(sched.isPreview && sched.previewPaused) &&
        isAuthenticPrayerStaticHold(
          sched.phase,
          sched.prayerElapsedSec,
          rakahs || 2,
          audioSnap && audioSnap.active ? audioSnap : null
        )
    );
    const liveCount =
      active && this.animator.built ? this.animator.getLiveWorshipperCount() : 0;
    return {
      active,
      isPreview: sched.isPreview,
      autoLiveEnabled: sched.autoLiveEnabled,
      madinahClock: sched.madinahClock,
      phase: sched.phase,
      prayer: sched.prayer,
      rakahs,
      currentRakah,
      currentRukn,
      isStaticHold,
      prayerElapsedSec: sched.prayerElapsedSec,
      prayerDurationSec: sched.prayerDurationSec,
      prepRemainingSec: sched.prepRemainingSec,
      adhanRemainingSec: sched.adhanRemainingSec || 0,
      adhanElapsedSec: sched.adhanElapsedSec || 0,
      postAdhanSec: sched.postAdhanSec ?? 0,
      isPreAdhan: Boolean(sched.isPreAdhan),
      isAdhanActive: Boolean(sched.isAdhanActive),
      crowdPaused: Boolean(sched.crowdPaused),
      crowdSpeedScale: sched.crowdSpeedScale ?? (sched.crowdPaused ? 0 : 1),
      crowdDensityScale: sched.crowdDensityScale ?? (sched.crowdPaused ? 0 : 1),
      janazahActive: Boolean(sched.janazahActive),
      janazahElapsedSec: sched.janazahElapsedSec || 0,
      janazahDurationSec: sched.janazahDurationSec || 64,
      iqamahStandActive: Boolean(sched.iqamahStandActive),
      fillProgress: sched.fillProgress,
      despawnProgress: sched.despawnProgress,
      nextPrayer: sched.nextPrayer,
      nextPrayerInSec: sched.nextPrayerInSec,
      previewTimeScale: sched.previewTimeScale,
      previewPaused: sched.previewPaused,
      totalWorshippers: liveCount,
      zoneCounts: this.layout ? this.layout.zoneCounts : [0, 0, 0, 0],
      postPeaceDurationSec: POST_PRAYER_PEACE_SEC,
      despawnDurationSec: sched.despawnDurationSec || DESPAWN_DURATION_SEC,
      audioMuted: audioSnap ? Boolean(audioSnap.isMuted) : this.audioSequencer.isMuted(),
      autoplayBlocked: audioSnap
        ? Boolean(audioSnap.autoplayBlocked)
        : this.audioSequencer.isAutoplayBlocked(),
      audioStepKind: audioSnap ? audioSnap.stepKind : 'idle',
      recitationInfo: audioSnap ? audioSnap.recitationInfo : null,
    };
  }

  getSnapshot() {
    return this._lastSnapshot;
  }

  subscribe(listener) {
    this._listeners.add(listener);
    listener(this._lastSnapshot);
    return () => {
      this._listeners.delete(listener);
    };
  }

  _emitNow(force = false) {
    const snap = this._lastSnapshot;
    const recKey = snap.recitationInfo
      ? `${snap.recitationInfo.readerId}:${snap.recitationInfo.surahNumber}:${snap.recitationInfo.ayahNumber}:${snap.recitationInfo.isAmeen ? 1 : 0}`
      : '';
    const stateKey = `${snap.active ? 1 : 0}|${snap.phase}|${snap.isPreAdhan ? 1 : 0}|${snap.isAdhanActive ? 1 : 0}|${snap.crowdPaused ? 1 : 0}|${snap.janazahActive ? 1 : 0}|${snap.iqamahStandActive ? 1 : 0}|${snap.currentRakah}|${snap.currentRukn}|${snap.isPreview ? 1 : 0}|${snap.previewPaused ? 1 : 0}|${snap.autoLiveEnabled ? 1 : 0}|${snap.audioMuted ? 1 : 0}|${snap.autoplayBlocked ? 1 : 0}|${snap.audioStepKind}|${recKey}`;
    const stateChanged = stateKey !== this._lastEmittedKey;
    const countChanged = snap.active && snap.totalWorshippers !== this._lastEmittedCount;
    const nowMs = performance.now();
    const minInterval = countChanged ? 380 : snap.active ? 900 : 1200;
    if (!force && !stateChanged && nowMs - this._lastEmitMs < minInterval) return;
    this._lastEmitMs = nowMs;
    this._lastEmittedKey = stateKey;
    this._lastEmittedCount = snap.totalWorshippers;
    this._listeners.forEach((fn) => {
      try {
        fn(snap);
      } catch {}
    });
  }

  // ── Public Control / Preview / Test Mode & Audio API ──────────────────────

  setAutoLiveEnabled(enabled) {
    this.schedule.setAutoLiveEnabled(enabled);
    if (!enabled && !this.schedule.previewActive) {
      this.audioSequencer.stopAll();
      this.schedule.clearAudioSyncState();
    }
    this._refreshImmediate();
  }

  toggleAudioMute() {
    const muted = this.audioSequencer.toggleMute();
    this._refreshImmediate();
    return muted;
  }

  setAudioMuted(muted) {
    this.audioSequencer.setMuted(muted);
    this._refreshImmediate();
  }

  unlockAudio(forceUnmute = false) {
    this.audioSequencer.unlockAudio(Boolean(forceUnmute));
    const sched = this.schedule.evaluate(0);
    this._syncAudioWithSchedule(sched, 0);
    this._refreshImmediate();
  }

  startPreviewPrayer(prayerId = 'maghrib', opts = {}) {
    this.audioSequencer.stopAll();
    this.schedule.startPreviewPrayer(prayerId, opts);
    this._refreshImmediate();
  }

  jumpPreviewToStage(stage) {
    this.audioSequencer.stopAll();
    this.schedule.jumpPreviewToStage(stage);
    this._refreshImmediate();
  }

  setPreviewTimeScale(scale) {
    this.schedule.setPreviewTimeScale(scale);
    this.audioSequencer.setPlaybackRate(scale);
    this._refreshImmediate();
  }

  setPreviewPaused(paused) {
    this.schedule.setPreviewPaused(paused);
    this.audioSequencer.setPaused(paused);
    this._refreshImmediate();
  }

  stopPreviewMode() {
    this.audioSequencer.stopAll();
    this.schedule.stopPreviewMode();
    this._refreshImmediate();
  }

  _syncAudioWithSchedule(sched, _dtSec) {
    const disabled = !sched.autoLiveEnabled && !sched.isPreview;
    if (disabled || !sched.active || !sched.prayer || sched.phase === 'NORMAL') {
      this.audioSequencer.stopBroadcastIfActive();
      return this.audioSequencer.getPoseSnapshot();
    }

    const paused = Boolean(sched.isPreview && sched.previewPaused);
    const rate = sched.isPreview ? sched.previewTimeScale : 1.0;

    if (sched.phase === 'ADHAN_PREPARATION') {
      if (sched.isAdhanActive) {
        this.audioSequencer.syncAdhanLive(
          sched.windowKey,
          sched.prayer.id,
          sched.adhanElapsedSec ?? 0,
          paused,
          rate
        );
      } else {
        this.audioSequencer.stopAdhanIfPlaying();
      }
    } else if (sched.phase === 'PRAYING' && sched.timeline) {
      this.audioSequencer.syncPrayerLive(
        sched.windowKey,
        sched.prayer.id,
        sched.prayerElapsedSec ?? 0,
        sched.timeline,
        paused,
        rate
      );
    } else if (sched.phase === 'DESPAWNING' && sched.janazahActive) {
      this.audioSequencer.syncJanazahLive(
        sched.windowKey,
        sched.prayer.id,
        sched.janazahElapsedSec ?? 0,
        sched.janazahDurationSec ?? 64,
        paused,
        rate
      );
    } else {
      this.audioSequencer.stopBroadcastIfActive();
    }

    return this.audioSequencer.getPoseSnapshot();
  }

  _buildAnimatorState(sched, elapsedSec, dtSec, audioSnap) {
    return {
      active: true,
      phase: sched.phase,
      prayerId: sched.prayer.id,
      rakahs: sched.prayer.rakahs,
      preSunnahRakahs: sched.prayer.preSunnahRakahs || 2,
      postSunnahRakahs: sched.prayer.postSunnahRakahs || 0,
      prayerElapsedSec: sched.prayerElapsedSec,
      prayerDurationSec: sched.prayerDurationSec,
      fillProgress: sched.fillProgress,
      scatterFillTarget: sched.scatterFillTarget ?? sched.fillProgress,
      despawnProgress: sched.despawnProgress,
      despawnDurationSec: sched.despawnDurationSec || DESPAWN_DURATION_SEC,
      despawnElapsedSec: sched.despawnElapsedSec || 0,
      prepRemainingSec: sched.prepRemainingSec || 0,
      prepTotalSec: sched.prepTotalSec || 0,
      isPreAdhan: Boolean(sched.isPreAdhan),
      isAdhanActive: Boolean(sched.isAdhanActive),
      adhanElapsedSec: sched.adhanElapsedSec ?? 0,
      postAdhanSec: sched.postAdhanSec ?? 0,
      postAdhanTotalSec: sched.postAdhanTotalSec || 600,
      iqamahStandActive: Boolean(sched.iqamahStandActive),
      iqamahStandLeadSec: sched.iqamahStandLeadSec || 9.0,
      crowdPaused: Boolean(sched.crowdPaused),
      crowdSpeedScale: sched.crowdSpeedScale ?? (sched.crowdPaused ? 0 : 1),
      crowdDensityScale: sched.crowdDensityScale ?? (sched.crowdPaused ? 0 : 1),
      janazahActive: Boolean(sched.janazahActive),
      janazahElapsedSec: sched.janazahElapsedSec || 0,
      janazahDurationSec: sched.janazahDurationSec || 64,
      elapsedSec,
      dtSec,
      isPreview: Boolean(sched.isPreview),
      audioPoseState: audioSnap && audioSnap.active ? audioSnap : null,
    };
  }

  _refreshImmediate() {
    if (this._isRefreshing) return;
    this._isRefreshing = true;
    try {
      const sched = this.schedule.evaluate(0);
      const audioSnap = this._syncAudioWithSchedule(sched, 0);
      if (sched.active) {
        const layout = this._ensureLayout();
        if (layout && this.animator.ensurePoolBuilt(layout)) {
          this._wasActive = true;
          this.animator.update(
            this._buildAnimatorState(sched, this._lastUpdateTimeSec ?? 0, 0, audioSnap),
            undefined,
            {}
          );
        }
      } else if (this._wasActive) {
        this.animator.disposeActivePools();
        this._wasActive = false;
      }
      this._syncCoordinationFlags(sched);
      const { currentRakah, currentRukn } = this._evaluateHeadPoseMeta(sched, audioSnap);
      this._lastSnapshot = this._buildSnapshot(sched, currentRakah, currentRukn, audioSnap);
      this._emitNow(true);
    } finally {
      this._isRefreshing = false;
    }
  }

  _evaluateHeadPoseMeta(sched, audioSnap) {
    if (!sched.active || !sched.prayer) {
      return { currentRakah: 1, currentRukn: 'qiyam' };
    }
    if (sched.phase === 'ADHAN_PREPARATION') {
      if (sched.isPreAdhan) {
        return { currentRakah: 1, currentRukn: 'prep_sit' };
      }
      if (sched.isAdhanActive) {
        return { currentRakah: 1, currentRukn: 'adhan_sit' };
      }
      const postSec = sched.postAdhanSec ?? 0;
      const sunnahEndApprox = sched.isPreview
        ? (sched.prayer.preSunnahRakahs === 4 ? 16.0 : 13.7)
        : (sched.prayer.preSunnahRakahs === 4 ? 252.0 : 199.0);
      if (postSec < sunnahEndApprox) {
        return { currentRakah: 1, currentRukn: 'pre_sunnah' };
      }
      return { currentRakah: 1, currentRukn: 'post_sunnah_sit' };
    }
    if (sched.phase === 'POST_PRAYER_PEACE') {
      return { currentRakah: sched.prayer.rakahs, currentRukn: 'post_peace' };
    }
    if (sched.phase === 'DESPAWNING') {
      if (sched.janazahActive) {
        evaluateJanazahPose(
          sched.janazahElapsedSec || 0,
          sched.janazahDurationSec || 64,
          _diagPose,
          0
        );
        return { currentRakah: _diagPose.rakahIndex, currentRukn: _diagPose.rukn };
      }
      const hasPost = (sched.prayer.postSunnahRakahs || 0) > 0;
      const postSunnahWindow = sched.isPreview ? 13.8 : 65.0;
      if (hasPost && (sched.despawnElapsedSec || 0) < postSunnahWindow) {
        return { currentRakah: 1, currentRukn: 'post_sunnah' };
      }
      return { currentRakah: sched.prayer.rakahs, currentRukn: 'dispersing' };
    }
    evaluateAuthenticNabawiCongregationPose(
      sched.prayerElapsedSec,
      sched.prayer.rakahs,
      _diagPose,
      0,
      'PRAYING',
      1,
      audioSnap && audioSnap.active ? audioSnap : null,
      0
    );
    return {
      currentRakah: _diagPose.rakahIndex,
      currentRukn: _diagPose.rukn,
    };
  }

  _syncCoordinationFlags(sched) {
    if (!sched.active || sched.phase === 'NORMAL') {
      this.shouldPauseCrowd = false;
      this.crowdSpeedScale = 1.0;
      this.crowdDensityScale = 1.0;
      this.hideConflictingSceneCrowd = false;
      this.ctx.crowdSystem?.setCongregationOverride?.(false, false, 1.0, 1.0);
      return;
    }

    const pauseCrowd = Boolean(sched.crowdPaused);
    this.shouldPauseCrowd = pauseCrowd;
    this.crowdSpeedScale = pauseCrowd ? 0.0 : (sched.crowdSpeedScale ?? 1.0);
    this.crowdDensityScale = pauseCrowd ? 0.0 : (sched.crowdDensityScale ?? 1.0);
    this.hideConflictingSceneCrowd = pauseCrowd;

    this.ctx.crowdSystem?.setCongregationOverride?.(
      this.shouldPauseCrowd,
      this.hideConflictingSceneCrowd,
      this.crowdSpeedScale,
      this.crowdDensityScale
    );
  }

  /**
   * Called every animation frame inside Al-Masjid an-Nabawi scene update loop.
   *
   * @param {number} elapsedSec
   * @param {import('three').Vector3 | undefined} cameraPos
   * @param {{qualityState?: any, frustum?: import('three').Frustum}} [options]
   */
  update(elapsedSec, cameraPos, options = {}) {
    const dtSec =
      this._lastUpdateTimeSec === null
        ? 0.016
        : Math.max(0, Math.min(0.1, elapsedSec - this._lastUpdateTimeSec));
    this._lastUpdateTimeSec = elapsedSec;

    const sched = this.schedule.evaluate(dtSec);
    const audioSnap = this._syncAudioWithSchedule(sched, dtSec);
    const activeNow = Boolean(sched.active);

    if (activeNow) {
      if (!this._wasActive) {
        const layout = this._ensureLayout();
        if (layout && this.animator.ensurePoolBuilt(layout)) {
          this._wasActive = true;
        }
      } else if (this.ctx.collidersReady) {
        const curColliderCount =
          (this.ctx.wallAabbs?.length || 0) + (this.ctx.circleCols?.length || 0);
        if (curColliderCount !== this._layoutColliderCount) {
          this.animator.disposeActivePools();
          this.layout = null;
          const layout = this._ensureLayout();
          if (layout && this.animator.ensurePoolBuilt(layout)) {
            this._wasActive = true;
          } else {
            this._wasActive = false;
          }
        }
      }

      this._syncCoordinationFlags(sched);

      if (this._wasActive) {
        const simDtSec = sched.isPreview
          ? sched.previewPaused
            ? 0
            : dtSec * sched.previewTimeScale
          : dtSec;

        this.animator.update(
          this._buildAnimatorState(sched, elapsedSec, simDtSec, audioSnap),
          cameraPos,
          {
            qualityState: options.qualityState,
            frustum: options.frustum,
          }
        );
      }
    } else {
      this._syncCoordinationFlags(sched);
      if (this._wasActive) {
        this.animator.disposeActivePools();
        this._wasActive = false;
      }
    }

    const { currentRakah, currentRukn } = this._evaluateHeadPoseMeta(sched, audioSnap);
    this._lastSnapshot = this._buildSnapshot(sched, currentRakah, currentRukn, audioSnap);
    this._emitNow(false);
  }

  dispose() {
    if (this._prewarmTimerId !== null && typeof window !== 'undefined') {
      if (typeof window.cancelIdleCallback === 'function') {
        try {
          window.cancelIdleCallback(this._prewarmTimerId);
        } catch {}
      }
      clearTimeout(this._prewarmTimerId);
      this._prewarmTimerId = null;
    }
    this.audioSequencer.dispose();
    this._listeners.clear();
    this.ctx.crowdSystem?.setCongregationOverride?.(false, false, 1.0, 1.0);
    this.animator.dispose();
    this.layout = null;
    this._wasActive = false;
  }
}

export { MADINAH_PRAYER_DEFINITIONS };
