import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  HARAM_DIMENSIONS,
  HARAM_LANDMARKS,
  TOUR_EXTERIOR_ORIGINS,
  UMRAH_3D_TOUR_STOPS,
} from '../masjidHaram3DData';
import {
  FootwearStyle,
  HaramSceneHandles,
  HeroCharacterType,
  MaleHeadgearStyle,
  MaleOutfitStyle,
  MASA_SUMMIT_STAND_Z,
  sampleSaiPoint,
  sampleTawafPoint,
  TourHeroState,
} from '../masjidHaram3DScene';
import type { AdaptiveQualityController } from '../../shared/performance/threePerformanceOptimizer';
import type {
  HaramEngineStateSetters,
  HaramViewerMutableRefs,
  TourRitualBanner,
} from './viewerTypes';
import {
  _camOffsetVec,
  _frameDirVec,
  _frameFeetVec,
  _frameHeadVec,
  _heroFocusVec,
  _heroNext,
  _heroPos,
  _saiCamJoinHero,
  _saiCamJoinPos,
  _tourCamPos,
  _tourCamTarget,
  evalSaiWalkPoint,
  lerpAngle,
  MATAF_ENTRY_CURVE,
  MATAF_ENTRY_WAYPOINTS,
  SAI_CORRIDOR_LEN,
  SAI_DESCENT_FRAC,
  SAI_TOTAL_TIME_WEIGHT,
  sampleWaypoints,
  TAWAF_TO_MAQAM_WAYPOINTS,
} from './tourAndMathHelpers';

export interface TourFrameResult {
  heroTakbirThisFrame: boolean;
  activeLapTimeFrac: number;
  resetPinsContextKey?: boolean;
}

export interface HaramTourFrameUpdater {
  updateFrame: (params: {
    container: HTMLDivElement;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    handles: HaramSceneHandles;
    qualityCtrl: AdaptiveQualityController;
    frustum: THREE.Frustum;
    projScreenMatrix: THREE.Matrix4;
    delta: number;
    elapsed: number;
    nowMs: number;
  }) => TourFrameResult;
  onIdleOrNonTour: () => void;
}

export const createHaramTourFrameUpdater = (
  refs: HaramViewerMutableRefs,
  setters: HaramEngineStateSetters,
  tourHeroState: TourHeroState
): HaramTourFrameUpdater => {
  let lastTourUiSync = 0;
  let lastLapShownKey = '';
  let lastBannerKey = '';
  let lastTahallulCard = false;
  let lastTahallulStage: 0 | 1 | 2 = 0;
  const lockedHeroPivot = new THREE.Vector3();
  let hasLockedHeroPivot = false;

  const clearTourUiState = (clearFadeOverlay: boolean) => {
    if (lastLapShownKey !== '') {
      lastLapShownKey = '';
      setters.setLiveLapBadge(null);
    }
    if (lastBannerKey !== '') {
      lastBannerKey = '';
      setters.setTourRitualBanner(null);
    }
    if (lastTahallulCard) {
      lastTahallulCard = false;
      refs.showTahallulCardRef.current = false;
      setters.setShowTahallulCard(false);
    }
    if (clearFadeOverlay && refs.fadeOverlayRef.current) {
      refs.fadeOverlayRef.current.style.opacity = '0';
      refs.fadeOverlayRef.current.style.display = 'none';
    }
    if (clearFadeOverlay) {
      refs.tourFadeRef.current.phase = 'none';
      refs.tourFadeRef.current.opacity = 0;
      refs.tourFadeRef.current.holdElapsed = 0;
      refs.tourFadeRef.current.fadeStartMs = 0;
      refs.tourFadeRef.current.targetIdx = -1;
      refs.tourFadeRef.current.pendingCommit = false;
    }
    refs.tourBannerActiveRef.current = false;
    refs.tourBannerKeyRef.current = '';
    refs.tourFollowTrackRef.current.active = false;
    hasLockedHeroPivot = false;
  };

  const onIdleOrNonTour = () => {
    clearTourUiState(!refs.kaabaFadeRef.current.active);
  };

  const updateFrame: HaramTourFrameUpdater['updateFrame'] = ({
    container,
    camera,
    controls,
    handles,
    qualityCtrl,
    frustum,
    projScreenMatrix,
    delta,
    elapsed,
    nowMs,
  }) => {
    let activeLapTimeFrac = 0;
    let heroTakbirThisFrame = false;

    if (refs.tourPhaseRef.current === 'choose-landmark') {
      tourHeroState.visible = false;
      tourHeroState.x = 0;
      tourHeroState.y = 0;
      tourHeroState.z = 0;
      tourHeroState.yaw = 0;
      tourHeroState.walking = false;
      tourHeroState.praying = false;
      tourHeroState.prayPhase = 0;
      tourHeroState.raisingHands = false;
      tourHeroState.pointingRightHand = false;
      tourHeroState.harwalah = false;
      tourHeroState.idtiba = false;
      tourHeroState.hairShort = false;
      tourHeroState.trimmingHair = false;
      tourHeroState.wearingRegularClothes = false;
      tourHeroState.barefoot = undefined;
      tourHeroState.maleOutfit = undefined;
      tourHeroState.maleHeadgear = undefined;
      tourHeroState.footwear = undefined;
      tourHeroState.characterType = refs.heroCharacterRef.current;
      tourHeroState.walkSpeedScale = 1;
      handles.setTourHeroState(tourHeroState);
      clearTourUiState(true);
      handles.setRitualOverlay('none', 0, 0);
      handles.setZamzamToSafaPath(false);
      handles.setRoofCutaway(refs.roofCutawayRef.current);
      return { heroTakbirThisFrame: false, activeLapTimeFrac: 0 };
    }

    const TOUR_BLACK_FADE_OUT_MS = 450;
    const TOUR_BLACK_FADE_HOLD_MS = 100;
    const TOUR_BLACK_FADE_IN_MS = 450;
    const TOUR_BLACK_FADE_TOTAL_MS =
      TOUR_BLACK_FADE_OUT_MS + TOUR_BLACK_FADE_HOLD_MS + TOUR_BLACK_FADE_IN_MS;

    const tf = refs.tourFadeRef.current;
    let justCommittedTourFade = false;
    if (tf.phase === 'fade-out') {
      if (!tf.fadeStartMs) {
        tf.fadeStartMs = nowMs - tf.opacity * TOUR_BLACK_FADE_OUT_MS;
      }
      const fadeElapsedMs = Math.max(0, performance.now() - tf.fadeStartMs);
      if (fadeElapsedMs < TOUR_BLACK_FADE_OUT_MS) {
        tf.opacity = Math.min(1, fadeElapsedMs / TOUR_BLACK_FADE_OUT_MS);
      } else {
        if (tf.pendingCommit) {
          tf.pendingCommit = false;
          refs.commitTourStopSwapRef.current(tf.targetIdx, tf.autoPlay);
          justCommittedTourFade = true;
        }
        const postCommitMs = Math.max(0, performance.now() - tf.fadeStartMs);
        tf.holdElapsed = Math.max(0, (postCommitMs - TOUR_BLACK_FADE_OUT_MS) / 1000);
        if (postCommitMs < TOUR_BLACK_FADE_OUT_MS + TOUR_BLACK_FADE_HOLD_MS) {
          tf.phase = 'hold';
          tf.opacity = 1;
        } else if (postCommitMs < TOUR_BLACK_FADE_TOTAL_MS) {
          tf.phase = 'fade-in';
          tf.opacity = Math.max(
            0,
            1 -
              (postCommitMs - (TOUR_BLACK_FADE_OUT_MS + TOUR_BLACK_FADE_HOLD_MS)) /
                TOUR_BLACK_FADE_IN_MS
          );
        } else {
          tf.phase = 'none';
          tf.opacity = 0;
          tf.holdElapsed = 0;
          tf.fadeStartMs = 0;
          tf.targetIdx = -1;
          tf.autoPlay = undefined;
        }
      }
    } else if (tf.phase === 'hold') {
      if (!tf.fadeStartMs) {
        tf.fadeStartMs = nowMs - TOUR_BLACK_FADE_OUT_MS;
      }
      const holdTotalMs = Math.max(0, performance.now() - tf.fadeStartMs);
      tf.holdElapsed = Math.max(0, (holdTotalMs - TOUR_BLACK_FADE_OUT_MS) / 1000);
      if (holdTotalMs < TOUR_BLACK_FADE_OUT_MS + TOUR_BLACK_FADE_HOLD_MS) {
        tf.opacity = 1;
      } else if (holdTotalMs < TOUR_BLACK_FADE_TOTAL_MS) {
        tf.phase = 'fade-in';
        tf.holdElapsed = 0;
        tf.opacity = Math.max(
          0,
          1 -
            (holdTotalMs - (TOUR_BLACK_FADE_OUT_MS + TOUR_BLACK_FADE_HOLD_MS)) /
              TOUR_BLACK_FADE_IN_MS
        );
        justCommittedTourFade = true;
      } else {
        tf.phase = 'none';
        tf.opacity = 0;
        tf.holdElapsed = 0;
        tf.fadeStartMs = 0;
        tf.targetIdx = -1;
        tf.autoPlay = undefined;
        justCommittedTourFade = true;
      }
    }

    let activeStop = UMRAH_3D_TOUR_STOPS[refs.activeTourIdxRef.current] || UMRAH_3D_TOUR_STOPS[0];
    if (refs.tourPlayingRef.current && tf.phase !== 'fade-out' && tf.phase !== 'hold' && !justCommittedTourFade) {
      const isFemaleActive =
        refs.heroCharacterRef.current === 'woman' || refs.heroCharacterRef.current === 'child_f';
      let ritualSpeedFactor = 1;
      if (activeStop.ritualMode === 'gate-entry') {
        ritualSpeedFactor = 0.68;
      } else if (activeStop.ritualMode === 'tawaf-7') {
        const curLapTotal = refs.tourProgressRef.current * 7;
        const curLapIdx = Math.min(6, Math.floor(curLapTotal));
        const curLapFrac = curLapTotal - Math.floor(curLapTotal);
        if (curLapFrac < 0.76) {
          const avgLapR = 14.3 + curLapIdx * 1.45;
          if (curLapIdx < 3) {
            ritualSpeedFactor = (isFemaleActive ? 0.58 : 0.74) * (14.3 / avgLapR);
          } else {
            ritualSpeedFactor = 0.52 * (18.65 / avgLapR);
          }
        }
      } else if (activeStop.ritualMode === 'maqam-prayer') {
        if (refs.tourProgressRef.current < 0.22) {
          ritualSpeedFactor = 0.68;
        }
      } else if (activeStop.ritualMode === 'zamzam') {
        if (refs.tourProgressRef.current < 0.44) {
          ritualSpeedFactor = 0.72;
        }
      } else if (activeStop.ritualMode === 'sai-7') {
        const SAI_WALK_END = 0.78;
        const SAI_TOTAL_UNITS = 6 + SAI_WALK_END;
        const unitPos = refs.tourProgressRef.current * SAI_TOTAL_UNITS;
        const lapIdx = Math.min(6, Math.floor(unitPos));
        const lapFrac = lapIdx < 6 ? unitPos - lapIdx : 0;
        if (lapFrac < SAI_WALK_END) {
          ritualSpeedFactor = isFemaleActive
            ? 0.68 * (SAI_TOTAL_TIME_WEIGHT / SAI_CORRIDOR_LEN)
            : 0.68;
        }
      } else if (activeStop.ritualMode === 'marwah-tahallul') {
        if (refs.tourProgressRef.current < 0.07) {
          ritualSpeedFactor = 0.75;
        }
      }
      const isStationaryTimedStage =
        activeStop.ritualMode === 'arrival' ||
        activeStop.ritualMode === 'black-stone' ||
        activeStop.ritualMode === 'safa-dua';
      const crowdPaceFactor = isStationaryTimedStage ? 1 : handles.getHeroCrowdSpeedFactor();
      refs.tourProgressRef.current +=
        (delta *
          refs.tourSpeedRef.current *
          ritualSpeedFactor *
          crowdPaceFactor) /
        Math.max(2, activeStop.durationSec);
      if (refs.tourProgressRef.current >= 1) {
        if (refs.activeTourIdxRef.current >= UMRAH_3D_TOUR_STOPS.length - 1) {
          refs.tourProgressRef.current = 1;
          setters.setTourProgress(1);
          refs.tourPlayingRef.current = false;
          setters.setTourPlaying(false);
          refs.tourCamDetachedRef.current = false;
          refs.tourDockVisibleRef.current = true;
          setters.setTourDockVisible(true);
          setters.setDockExpanded(true);
        } else {
          const nextIdx = refs.activeTourIdxRef.current + 1;
          refs.tourProgressRef.current = 1;
          tf.phase = 'fade-out';
          tf.opacity = 0;
          tf.holdElapsed = 0;
          tf.fadeStartMs = performance.now();
          tf.targetIdx = nextIdx;
          tf.autoPlay = undefined;
          tf.pendingCommit = true;
        }
      }
    }

    activeStop = UMRAH_3D_TOUR_STOPS[refs.activeTourIdxRef.current] || UMRAH_3D_TOUR_STOPS[0];
    const origin = refs.selectedTourOriginRef.current || TOUR_EXTERIOR_ORIGINS[0];
    const p = THREE.MathUtils.clamp(refs.tourProgressRef.current, 0, 1);

    let heroWalking = false;
    let heroPraying = false;
    let heroPrayPhase = 0;
    let heroHands = false;
    let heroPointingRight = false;
    let heroDrinking = false;
    let heroHarwalah = false;
    let heroIdtiba = false;
    let heroHairShort = false;
    let heroTrimmingHair = false;
    let heroRegularClothes = false;
    let heroBarefoot: boolean | undefined = undefined;
    let heroMaleOutfit: MaleOutfitStyle | undefined = undefined;
    let heroMaleHeadgear: MaleHeadgearStyle | undefined = undefined;
    let heroFootwear: FootwearStyle | undefined = undefined;
    let heroYaw = 0;
    let activeTawafLap = 0;
    let activeSaiLap = 0;

    const isOverheadTour = refs.tourViewModeRef.current === 'overhead';
    const wCurr = container.clientWidth || window.innerWidth;
    const hCurr = container.clientHeight || window.innerHeight;
    const isPortraitTour = wCurr < hCurr;
    const masaX = HARAM_DIMENSIONS.masaX;

    if (activeStop.ritualMode === 'arrival') {
      const gateEntryPt = origin.step1End;
      _heroPos.set(gateEntryPt[0], 0.22, gateEntryPt[2]);
      heroYaw = Math.PI;
      heroWalking = false;
      heroHands = true;
      if (isOverheadTour) {
        _tourCamPos.set(_heroPos.x, 42, _heroPos.z + 18);
        _tourCamTarget.set(_heroPos.x, 1.0, _heroPos.z - 8);
      } else {
        _tourCamPos.set(
          _heroPos.x + (isPortraitTour ? 1.8 : 1.6),
          isPortraitTour ? 3.95 : 3.65,
          _heroPos.z + (isPortraitTour ? 12.2 : 10.6)
        );
        _tourCamTarget.set(_heroPos.x, _heroPos.y + 1.02, _heroPos.z);
      }
    } else if (activeStop.ritualMode === 'gate-entry') {
      MATAF_ENTRY_CURVE.getPointAt(p, _heroPos);
      handles.resolveWalkCollision(_heroPos.x, _heroPos.z, 0.72, _heroPos);
      MATAF_ENTRY_CURVE.getPointAt(Math.min(1, p + 0.03), _heroNext);
      const walkYaw = Math.atan2(_heroNext.x - _heroPos.x, _heroNext.z - _heroPos.z);
      const blackStoneYaw = Math.atan2(-1, -1);
      heroYaw =
        p > 0.86
          ? lerpAngle(walkYaw, blackStoneYaw, THREE.MathUtils.smoothstep(p, 0.86, 1.0))
          : walkYaw;
      heroWalking = refs.tourPlayingRef.current;

      if (isOverheadTour) {
        _tourCamPos.set(_heroPos.x * 0.65, 58, _heroPos.z * 0.65 + 14);
        _tourCamTarget.set(_heroPos.x * 0.55, 1.2, _heroPos.z * 0.55);
      } else {
        const fwdDx = _heroNext.x - _heroPos.x;
        const fwdDz = _heroNext.z - _heroPos.z;
        const fwdLen = Math.hypot(fwdDx, fwdDz) || 1;
        const fx = fwdDx / fwdLen;
        const fz = fwdDz / fwdLen;
        const sideX = -fz;
        const sideZ = fx;
        _tourCamPos.set(
          _heroPos.x - fx * 6.4 + sideX * 2.4,
          3.65,
          _heroPos.z - fz * 6.4 + sideZ * 2.4
        );

        const bsCamBlend = THREE.MathUtils.smoothstep(p, 0.72, 1.0);
        if (bsCamBlend > 0) {
          const bsCamX = _heroPos.x + 10.8 * Math.cos(0.45);
          const bsCamZ = _heroPos.z + 10.8 * Math.sin(0.45);
          _tourCamPos.set(
            THREE.MathUtils.lerp(_tourCamPos.x, bsCamX, bsCamBlend),
            THREE.MathUtils.lerp(_tourCamPos.y, 4.6, bsCamBlend),
            THREE.MathUtils.lerp(_tourCamPos.z, bsCamZ, bsCamBlend)
          );
        }
        _tourCamTarget.set(_heroPos.x, _heroPos.y + 1.02, _heroPos.z);
      }
    } else if (activeStop.ritualMode === 'black-stone') {
      activeTawafLap = 1;
      sampleTawafPoint(0, 0, _heroPos);
      const lastWp = MATAF_ENTRY_WAYPOINTS[MATAF_ENTRY_WAYPOINTS.length - 1];
      const blackStoneYaw = Math.atan2(-1, -1);
      sampleTawafPoint(0, 0.018, _heroNext);
      const tawafStartYaw = Math.atan2(_heroNext.x - _heroPos.x, _heroNext.z - _heroPos.z);

      if (p < 0.22) {
        _camOffsetVec.copy(_heroPos);
        const blendIn = THREE.MathUtils.smoothstep(p, 0, 0.22);
        _heroPos.set(
          THREE.MathUtils.lerp(lastWp[0], _camOffsetVec.x, blendIn),
          THREE.MathUtils.lerp(lastWp[1], _camOffsetVec.y, blendIn),
          THREE.MathUtils.lerp(lastWp[2], _camOffsetVec.z, blendIn)
        );
      }

      if (p > 0.86) {
        heroYaw = lerpAngle(blackStoneYaw, tawafStartYaw, THREE.MathUtils.smoothstep(p, 0.86, 1.0));
      } else {
        heroYaw = blackStoneYaw;
      }
      heroHands = p >= 0.14 && p <= 0.88;
      heroIdtiba = true;
      if (isOverheadTour) {
        const orbit = p * 0.35;
        _tourCamPos.set(10 + 6 * Math.cos(0.6 + orbit), 36, 10 + 6 * Math.sin(0.6 + orbit));
        _tourCamTarget.set(5.5, 1.5, 5.5);
      } else {
        const orbit = p * 0.35;
        _tourCamPos.set(
          _heroPos.x + 10.8 * Math.cos(0.45 + orbit),
          4.6,
          _heroPos.z + 10.8 * Math.sin(0.45 + orbit)
        );
        _tourCamTarget.set(_heroPos.x, _heroPos.y + 1.02, _heroPos.z);
      }
    } else if (activeStop.ritualMode === 'tawaf-7') {
      const tawafSplit = 3 / (3 + 4 * 1.0);
      const totalLap =
        p < tawafSplit
          ? (p / tawafSplit) * 3
          : 3 + ((p - tawafSplit) / (1 - tawafSplit)) * 4;
      const lapIdx = Math.min(6, Math.floor(totalLap));
      const lapTimeFrac = totalLap - Math.floor(totalLap);
      const TAWAF_WALK_END = 0.76;
      activeLapTimeFrac = lapTimeFrac;
      activeTawafLap = lapIdx + 1;
      heroIdtiba = true;

      if (lapTimeFrac < TAWAF_WALK_END) {
        const walkFrac = lapTimeFrac / TAWAF_WALK_END;
        sampleTawafPoint(lapIdx, walkFrac, _heroPos);
        sampleTawafPoint(lapIdx, (walkFrac + 0.018) % 1, _heroNext);
        if (lapIdx > 0 && walkFrac < 0.06) {
          const prevPt = sampleTawafPoint(lapIdx - 1, 0, _camOffsetVec);
          const laneBlend = THREE.MathUtils.smoothstep(walkFrac, 0, 0.06);
          _heroPos.lerpVectors(prevPt, _heroPos, laneBlend);
        }
        heroYaw = Math.atan2(_heroNext.x - _heroPos.x, _heroNext.z - _heroPos.z);
        heroWalking = refs.tourPlayingRef.current;
        heroHarwalah =
          lapIdx < 3 &&
          refs.heroCharacterRef.current !== 'woman' &&
          refs.heroCharacterRef.current !== 'child_f';
      } else {
        const istilamT = (lapTimeFrac - TAWAF_WALK_END) / (1 - TAWAF_WALK_END);
        sampleTawafPoint(lapIdx, 0, _heroPos);
        sampleTawafPoint(lapIdx, 0.018, _heroNext);
        const walkYaw = Math.atan2(_heroNext.x - _heroPos.x, _heroNext.z - _heroPos.z);
        const qiblahYaw = Math.atan2(3.25 - _heroPos.x, 3.7 - _heroPos.z);
        const turnIn = THREE.MathUtils.smoothstep(istilamT, 0, 0.24);
        const turnOut = lapIdx < 6 ? THREE.MathUtils.smoothstep(istilamT, 0.82, 1.0) : 0;
        const faceQiblah = turnIn * (1 - turnOut);
        heroYaw = lerpAngle(walkYaw, qiblahYaw, faceQiblah);
        heroPointingRight = istilamT >= 0.12 && istilamT <= 0.90;
        heroTakbirThisFrame = istilamT >= 0.10 && istilamT <= 0.92;
      }

      if (isOverheadTour) {
        const wCurrTawaf = container.clientWidth || window.innerWidth;
        const hCurrTawaf = container.clientHeight || window.innerHeight;
        const aspectTawaf = wCurrTawaf / Math.max(1, hCurrTawaf);
        const halfTanVTawaf = Math.tan(THREE.MathUtils.degToRad(27));
        const minSpanTawaf = Math.min(halfTanVTawaf, halfTanVTawaf * aspectTawaf);
        const requiredHalfSpan = isPortraitTour ? 27.5 : 22.0;
        const tawafOverheadY = Math.min(
          138,
          Math.max(46, requiredHalfSpan / Math.max(0.19, minSpanTawaf))
        );
        _tourCamPos.set(0, tawafOverheadY, 1.8);
        _tourCamTarget.set(0, 0, 0);
      } else {
        const radLen = Math.hypot(_heroPos.x, _heroPos.z) || 1;
        const rx = _heroPos.x / radLen;
        const rz = _heroPos.z / radLen;
        const fwdX = rz;
        const fwdZ = -rx;
        _tourCamPos.set(
          _heroPos.x + rx * 11.8 - fwdX * 4.2,
          4.9,
          _heroPos.z + rz * 11.8 - fwdZ * 4.2
        );
        _tourCamTarget.set(_heroPos.x, _heroPos.y + 1.02, _heroPos.z);
      }
    } else if (activeStop.ritualMode === 'maqam-prayer') {
      const MAQAM_WALK_END = 0.22;
      const prayYaw = Math.atan2(-28.0, 1.46);
      if (p < MAQAM_WALK_END) {
        const walkU = p / MAQAM_WALK_END;
        sampleWaypoints(TAWAF_TO_MAQAM_WAYPOINTS, walkU, _heroPos);
        sampleWaypoints(TAWAF_TO_MAQAM_WAYPOINTS, Math.min(1, walkU + 0.04), _heroNext);
        const walkYaw = Math.atan2(_heroNext.x - _heroPos.x, _heroNext.z - _heroPos.z);
        const startQiblahYaw = Math.atan2(3.25 - 15.77, 3.7 - 15.77);
        if (walkU < 0.14) {
          heroYaw = lerpAngle(startQiblahYaw, walkYaw, THREE.MathUtils.smoothstep(walkU, 0, 0.14));
        } else if (walkU > 0.84) {
          heroYaw = lerpAngle(walkYaw, prayYaw, THREE.MathUtils.smoothstep(walkU, 0.84, 1.0));
        } else {
          heroYaw = walkYaw;
        }
        heroWalking = refs.tourPlayingRef.current;
        heroIdtiba = p < 0.17;
        if (isOverheadTour) {
          const ovBlend = THREE.MathUtils.smoothstep(walkU, 0, 1);
          _tourCamPos.set(
            THREE.MathUtils.lerp(8.0, 22.0, ovBlend),
            THREE.MathUtils.lerp(48.0, 38.0, ovBlend),
            THREE.MathUtils.lerp(8.0, 12.0, ovBlend)
          );
          _tourCamTarget.set(
            THREE.MathUtils.lerp(6.0, 16.5, ovBlend),
            1.2,
            THREE.MathUtils.lerp(6.0, -1.1, ovBlend)
          );
        } else {
          const rLen = Math.hypot(_heroPos.x, _heroPos.z) || 1;
          const rx = _heroPos.x / rLen;
          const rz = _heroPos.z / rLen;
          const followX = _heroPos.x + rx * 10.2;
          const followZ = _heroPos.z + rz * 10.2;
          const endBlend = THREE.MathUtils.smoothstep(walkU, 0.68, 1.0);
          _tourCamPos.set(
            THREE.MathUtils.lerp(followX, 37.8, endBlend),
            THREE.MathUtils.lerp(4.7, 4.6, endBlend),
            THREE.MathUtils.lerp(followZ, 3.0, endBlend)
          );
          _tourCamTarget.set(_heroPos.x, _heroPos.y + 1.02, _heroPos.z);
        }
      } else {
        const prayFrac = THREE.MathUtils.clamp((p - MAQAM_WALK_END) / (1 - MAQAM_WALK_END), 0, 1);
        _heroPos.set(28.0, 0.22, -1.46);
        heroYaw = prayYaw;
        heroPraying = true;
        heroPrayPhase = prayFrac;
        heroIdtiba = false;
        if (isOverheadTour) {
          _tourCamPos.set(22.0, 38, 12.0 - prayFrac * 4.0);
          _tourCamTarget.set(16.5, 1.2, -1.1);
        } else {
          _tourCamPos.set(37.8, 4.6, 3.0 - prayFrac * 4.4);
          _tourCamTarget.set(_heroPos.x, _heroPos.y + 1.02, _heroPos.z);
        }
      }
    } else if (activeStop.ritualMode === 'zamzam') {
      heroIdtiba = false;
      const stationStandX = 33.70;
      const stationStandZ = 19.86;
      const stationTargetX = 34.72;
      const stationTargetZ = 20.47;
      const prayYaw = Math.atan2(-28.0, 1.46);
      const walkToFountainYaw = Math.atan2(stationStandX - 28.0, stationStandZ + 1.46);
      const fountainYaw = Math.atan2(
        stationTargetX - stationStandX,
        stationTargetZ - stationStandZ
      );
      const qiblaYaw = Math.atan2(-stationStandX, -stationStandZ);
      if (p < 0.44) {
        const tWalk = p / 0.44;
        _heroPos.set(
          THREE.MathUtils.lerp(28.0, stationStandX, tWalk),
          0.22,
          THREE.MathUtils.lerp(-1.46, stationStandZ, tWalk)
        );
        if (tWalk < 0.16) {
          heroYaw = lerpAngle(prayYaw, walkToFountainYaw, THREE.MathUtils.smoothstep(tWalk, 0, 0.16));
        } else if (tWalk > 0.85) {
          heroYaw = lerpAngle(walkToFountainYaw, fountainYaw, THREE.MathUtils.smoothstep(tWalk, 0.85, 1.0));
        } else {
          heroYaw = walkToFountainYaw;
        }
        heroWalking = refs.tourPlayingRef.current;
        if (isOverheadTour) {
          _tourCamPos.set(
            THREE.MathUtils.lerp(22.0, 27.5, tWalk),
            THREE.MathUtils.lerp(38.0, 36.0, tWalk),
            THREE.MathUtils.lerp(8.0, 25.5, tWalk)
          );
          _tourCamTarget.set(_heroPos.x + 0.5, 1.2, _heroPos.z + 0.5);
        } else {
          const startCamAngle = Math.atan2(9.8, -1.4);
          const endCamAngle = Math.atan2(24.5 - stationStandX, 17.5 - stationStandZ);
          const camAngle = lerpAngle(startCamAngle, endCamAngle, tWalk);
          const camDist = THREE.MathUtils.lerp(9.9, Math.hypot(24.5 - stationStandX, 17.5 - stationStandZ), tWalk);
          _tourCamPos.set(
            _heroPos.x + Math.sin(camAngle) * camDist,
            THREE.MathUtils.lerp(4.6, 4.4, tWalk),
            _heroPos.z + Math.cos(camAngle) * camDist
          );
          _tourCamTarget.set(_heroPos.x, _heroPos.y + 1.02, _heroPos.z);
        }
      } else {
        const drinkU = (p - 0.44) / 0.56;
        _heroPos.set(stationStandX, 0.22, stationStandZ);
        if (drinkU < 0.48) {
          heroDrinking = true;
          heroHands = false;
          heroYaw = fountainYaw;
        } else if (drinkU < 0.58) {
          heroDrinking = false;
          heroHands = false;
          heroYaw = lerpAngle(fountainYaw, qiblaYaw, THREE.MathUtils.smoothstep(drinkU, 0.48, 0.58));
        } else if (drinkU < 0.88) {
          heroDrinking = false;
          heroHands = true;
          heroYaw = qiblaYaw;
        } else {
          heroDrinking = false;
          heroHands = false;
          heroYaw = qiblaYaw;
        }
        if (isOverheadTour) {
          _tourCamPos.set(27.5, 36, 25.5);
          _tourCamTarget.set(34.3, 1.2, 20.2);
        } else {
          _tourCamPos.set(24.5, 4.4, 17.5);
          _tourCamTarget.set(_heroPos.x, _heroPos.y + 1.02, _heroPos.z);
        }
      }
    } else if (activeStop.ritualMode === 'safa-dua') {
      activeSaiLap = 1;
      const safaSummitY = handles.getGroundHeightAt(masaX, MASA_SUMMIT_STAND_Z);
      _heroPos.set(masaX, safaSummitY, MASA_SUMMIT_STAND_Z);
      const kaabaYaw = Math.atan2(-masaX, -MASA_SUMMIT_STAND_Z);
      if (p > 0.86) {
        heroYaw = lerpAngle(kaabaYaw, Math.PI, THREE.MathUtils.smoothstep(p, 0.86, 1.0));
      } else {
        heroYaw = kaabaYaw;
      }
      heroHands = p >= 0.06 && p <= 0.88;
      heroIdtiba = false;
      if (isOverheadTour) {
        _tourCamPos.set(masaX + Math.sin(p * 1.4) * 3, 40, 56);
        _tourCamTarget.set(masaX, 2.8, MASA_SUMMIT_STAND_Z);
      } else {
        const safaOrbitT = THREE.MathUtils.smoothstep(p, 0.12, 1.0);
        const safaCamX =
          (isPortraitTour ? masaX - 2.3 : masaX - 2.0) + Math.sin(safaOrbitT * 0.9) * 1.0;
        const safaCamY = isPortraitTour ? 4.95 : 4.85;
        const safaCamZ = isPortraitTour ? 56.8 : 57.4;
        _tourCamPos.set(safaCamX, safaCamY, safaCamZ);
        _tourCamTarget.set(_heroPos.x, _heroPos.y + 1.02, _heroPos.z);
      }
    } else if (activeStop.ritualMode === 'sai-7') {
      const SAI_WALK_END = 0.78;
      const SAI_TOTAL_UNITS = 6 + SAI_WALK_END;
      const unitPos = p * SAI_TOTAL_UNITS;
      const lapIdx = Math.min(6, Math.floor(unitPos));
      const lapTimeFrac =
        lapIdx < 6
          ? unitPos - lapIdx
          : Math.min(1, (unitPos - 6) / SAI_WALK_END) * SAI_WALK_END;
      activeSaiLap = lapIdx + 1;
      heroIdtiba = false;

      if (lapTimeFrac < SAI_WALK_END) {
        const walkFrac = lapTimeFrac / SAI_WALK_END;
        const isGoingNorth = lapIdx % 2 === 0;
        const allowSaiHarwalah =
          refs.heroCharacterRef.current !== 'woman' && refs.heroCharacterRef.current !== 'child_f';
        evalSaiWalkPoint(lapIdx, walkFrac, _heroPos, allowSaiHarwalah);
        _heroPos.y = handles.getGroundHeightAt(_heroPos.x, _heroPos.z);
        evalSaiWalkPoint(lapIdx, Math.min(1, walkFrac + 0.008), _heroNext, allowSaiHarwalah);
        const laneYaw = Math.atan2(_heroNext.x - _heroPos.x, _heroNext.z - _heroPos.z);
        if (walkFrac < SAI_DESCENT_FRAC * 0.25) {
          const turnBlend = THREE.MathUtils.smoothstep(walkFrac, 0, SAI_DESCENT_FRAC * 0.25);
          heroYaw = lerpAngle(isGoingNorth ? Math.PI : 0, laneYaw, turnBlend);
        } else {
          heroYaw = laneYaw;
        }
        heroWalking = refs.tourPlayingRef.current;
        heroHarwalah =
          _heroPos.z >= 12.5 &&
          _heroPos.z <= 37.5 &&
          refs.heroCharacterRef.current !== 'woman' &&
          refs.heroCharacterRef.current !== 'child_f';
      } else {
        const stopT = THREE.MathUtils.clamp((lapTimeFrac - SAI_WALK_END) / (1 - SAI_WALK_END), 0, 1);
        const isAtMarwah = lapIdx % 2 === 0;
        const stepBlend = THREE.MathUtils.smoothstep(stopT, 0, 0.14);
        sampleSaiPoint(lapIdx, 1, _heroPos);
        _heroPos.x = THREE.MathUtils.lerp(_heroPos.x, masaX, stepBlend);
        _heroPos.z = THREE.MathUtils.lerp(
          _heroPos.z,
          isAtMarwah ? -MASA_SUMMIT_STAND_Z : MASA_SUMMIT_STAND_Z,
          stepBlend
        );
        _heroPos.y = handles.getGroundHeightAt(_heroPos.x, _heroPos.z);

        const arriveYaw = isAtMarwah ? Math.PI : 0;
        const summitZ = isAtMarwah ? -MASA_SUMMIT_STAND_Z : MASA_SUMMIT_STAND_Z;
        const kaabaYaw = Math.atan2(-masaX, -summitZ);
        const turnIn = THREE.MathUtils.smoothstep(stopT, 0.05, 0.22);
        const turnOut = THREE.MathUtils.smoothstep(stopT, 0.90, 1.0);
        const nextDepartYaw = isAtMarwah ? 0 : Math.PI;
        heroYaw =
          turnOut > 0
            ? lerpAngle(kaabaYaw, nextDepartYaw, turnOut)
            : lerpAngle(arriveYaw, kaabaYaw, turnIn);

        heroWalking = refs.tourPlayingRef.current && stopT < 0.13;
        heroHands = stopT >= 0.12 && stopT < 0.92;
        heroHarwalah = false;
      }

      if (isOverheadTour) {
        const wCurrSai = container.clientWidth || window.innerWidth;
        const hCurrSai = container.clientHeight || window.innerHeight;
        const aspectSai = wCurrSai / Math.max(1, hCurrSai);
        const halfTanVSai = Math.tan(THREE.MathUtils.degToRad(27));
        const saiTargetZ = THREE.MathUtils.clamp(_heroPos.z * 0.35, -22, 22);
        if (wCurrSai < hCurrSai) {
          const saiOverheadY = Math.min(130, Math.max(108, (80 / halfTanVSai) * 0.70));
          _tourCamPos.set(masaX, saiOverheadY, saiTargetZ + 2.2);
        } else {
          const saiOverheadY = Math.min(116, Math.max(68, (80 / (halfTanVSai * aspectSai)) * 0.70));
          _tourCamPos.set(masaX + 2.2, saiOverheadY, saiTargetZ);
        }
        _tourCamTarget.set(masaX, 0, saiTargetZ);
      } else {
        if (lapTimeFrac < SAI_WALK_END) {
          const walkFrac = lapTimeFrac / SAI_WALK_END;
          const isGoingNorth = lapIdx % 2 === 0;
          const computeWalkCam = (px: number, pz: number, out: THREE.Vector3) => {
            const rawCamZ = THREE.MathUtils.clamp(pz + (isGoingNorth ? 11.4 : -11.4), -67.5, 67.5);
            const nearStart = isGoingNorth
              ? THREE.MathUtils.clamp((pz - 55) / 11, 0, 1)
              : THREE.MathUtils.clamp((-pz - 55) / 11, 0, 1);
            const nearDest = isGoingNorth
              ? THREE.MathUtils.clamp((-pz - 53) / 12.5, 0, 1)
              : THREE.MathUtils.clamp((pz - 53) / 12.5, 0, 1);
            const naveCamX = isGoingNorth
              ? THREE.MathUtils.clamp(px + 1.8, masaX + 4.4, masaX + 11.0)
              : THREE.MathUtils.clamp(px - 1.8, masaX - 11.0, masaX - 4.4);
            const destApronX = isPortraitTour ? masaX - 2.3 : masaX - 2.0;
            const startApronX = isGoingNorth ? masaX + 5.2 : masaX - 5.2;
            const camX =
              nearDest > 0
                ? THREE.MathUtils.lerp(naveCamX, destApronX, nearDest)
                : THREE.MathUtils.lerp(naveCamX, startApronX, nearStart);
            const destApronZ = isGoingNorth
              ? isPortraitTour
                ? -56.8
                : -57.4
              : isPortraitTour
                ? 56.8
                : 57.4;
            const camZ =
              nearDest > 0 ? THREE.MathUtils.lerp(rawCamZ, destApronZ, nearDest) : rawCamZ;
            const groundHere = handles.getGroundHeightAt(px, pz);
            const camY = Math.min(
              6.6,
              THREE.MathUtils.lerp(groundHere + 4.05, groundHere + 2.55, nearDest)
            );
            out.set(camX, camY, camZ);
          };

          if (walkFrac < SAI_DESCENT_FRAC) {
            const camT = THREE.MathUtils.smoothstep(walkFrac, 0, SAI_DESCENT_FRAC);
            const inv = 1 - camT;
            const startCamX =
              lapIdx === 0
                ? (isPortraitTour ? masaX - 2.3 : masaX - 2.0) + Math.sin(0.9) * 1.0
                : isPortraitTour
                  ? masaX - 2.3
                  : masaX - 2.0;
            const startCamY = isPortraitTour ? 4.95 : 4.85;
            const startCamZ =
              lapIdx === 0
                ? isPortraitTour
                  ? 56.8
                  : 57.4
                : isGoingNorth
                  ? isPortraitTour
                    ? 56.8
                    : 57.4
                  : isPortraitTour
                    ? -56.8
                    : -57.4;
            evalSaiWalkPoint(lapIdx, SAI_DESCENT_FRAC, _saiCamJoinHero);
            computeWalkCam(_saiCamJoinHero.x, _saiCamJoinHero.z, _saiCamJoinPos);
            const ctrlCamX = isGoingNorth ? masaX + 7.8 : masaX - 7.8;
            const ctrlCamY = 5.45;
            const ctrlCamZ = isGoingNorth ? 59.5 : -59.5;
            _tourCamPos.set(
              inv * inv * startCamX + 2 * inv * camT * ctrlCamX + camT * camT * _saiCamJoinPos.x,
              inv * inv * startCamY + 2 * inv * camT * ctrlCamY + camT * camT * _saiCamJoinPos.y,
              inv * inv * startCamZ + 2 * inv * camT * ctrlCamZ + camT * camT * _saiCamJoinPos.z
            );
          } else {
            computeWalkCam(_heroPos.x, _heroPos.z, _tourCamPos);
          }
          _tourCamTarget.set(_heroPos.x, _heroPos.y + 1.02, _heroPos.z);
        } else {
          const isAtMarwah = lapIdx % 2 === 0;
          const stopCamX = isPortraitTour ? masaX - 2.3 : masaX - 2.0;
          const stopCamY = isPortraitTour ? 4.95 : 4.85;
          const stopCamZ = isAtMarwah
            ? isPortraitTour
              ? -56.8
              : -57.4
            : isPortraitTour
              ? 56.8
              : 57.4;
          _tourCamPos.set(stopCamX, stopCamY, stopCamZ);
          _tourCamTarget.set(_heroPos.x, _heroPos.y + 1.02, _heroPos.z);
        }
      }
    } else {
      const BARBER_CENTER_X = 70;
      const isFemaleHero =
        refs.heroCharacterRef.current === 'woman' || refs.heroCharacterRef.current === 'child_f';
      const isBarberScene = p >= 0.28;
      if (!isBarberScene) {
        const marwahKaabaYaw = Math.atan2(-masaX, MASA_SUMMIT_STAND_Z);
        if (p < 0.07) {
          sampleSaiPoint(6, 1, _heroNext);
          const stepUp = THREE.MathUtils.smoothstep(p, 0, 0.07);
          const hx = THREE.MathUtils.lerp(_heroNext.x, masaX, stepUp);
          const hz = THREE.MathUtils.lerp(_heroNext.z, -MASA_SUMMIT_STAND_Z, stepUp);
          _heroPos.set(hx, handles.getGroundHeightAt(hx, hz), hz);
          heroWalking = refs.tourPlayingRef.current;
          heroYaw = lerpAngle(Math.PI, marwahKaabaYaw, THREE.MathUtils.smoothstep(p, 0.02, 0.08));
          heroHands = false;
        } else {
          _heroPos.set(
            masaX,
            handles.getGroundHeightAt(masaX, -MASA_SUMMIT_STAND_Z),
            -MASA_SUMMIT_STAND_Z
          );
          heroYaw =
            p < 0.09
              ? lerpAngle(Math.PI, marwahKaabaYaw, THREE.MathUtils.smoothstep(p, 0.02, 0.08))
              : marwahKaabaYaw;
          heroHands = p < 0.22;
        }
        heroIdtiba = false;
        heroHairShort = false;
        heroTrimmingHair = false;
        heroRegularClothes = false;
        heroBarefoot = true;
        if (isOverheadTour) {
          _tourCamPos.set(masaX + Math.sin(p * 1.4) * 3, 40, -56);
          _tourCamTarget.set(masaX, 2.8, -MASA_SUMMIT_STAND_Z);
        } else {
          const marwahCamX =
            (isPortraitTour ? masaX - 2.1 : masaX - 1.5) + Math.sin(p * 1.3) * 1.5;
          const marwahCamY = isPortraitTour ? 4.35 : 4.25;
          const marwahCamZ = isPortraitTour ? -57.95 : -58.6;
          _tourCamPos.set(marwahCamX, marwahCamY, marwahCamZ);
          _tourCamTarget.set(_heroPos.x, _heroPos.y + 1.32, _heroPos.z);
        }
      } else if (isFemaleHero) {
        const femalePlazaX = -25.5;
        let hz = -119.5;
        if (p < 0.365) {
          hz = -119.5;
          heroYaw = Math.PI;
          heroWalking = false;
        } else if (p <= 0.52) {
          const stepU = THREE.MathUtils.smoothstep(p, 0.365, 0.52);
          hz = THREE.MathUtils.lerp(-119.5, -122.0, stepU);
          heroYaw = Math.PI;
          heroWalking = refs.tourPlayingRef.current;
        } else {
          hz = -122.0;
          heroYaw = lerpAngle(Math.PI, Math.PI * 0.9, THREE.MathUtils.smoothstep(p, 0.52, 0.56));
          heroWalking = false;
        }

        _heroPos.set(femalePlazaX, 0, hz);
        heroHands = false;
        heroIdtiba = false;
        heroHairShort = false;
        heroTrimmingHair = p >= 0.54 && p < 0.84;
        heroRegularClothes = p >= 0.84;
        heroBarefoot = false;
        heroFootwear = 'female_flat';

        if (isOverheadTour) {
          _tourCamPos.set(femalePlazaX, 26, -112);
          _tourCamTarget.set(femalePlazaX, 1.0, -122.0);
        } else {
          const camEase = THREE.MathUtils.smoothstep(p, 0.365, 0.62);
          _tourCamPos.set(
            THREE.MathUtils.lerp(
              femalePlazaX + (isPortraitTour ? 1.7 : 1.5),
              femalePlazaX + (isPortraitTour ? 1.4 : 1.25),
              camEase
            ),
            THREE.MathUtils.lerp(isPortraitTour ? 2.65 : 2.5, isPortraitTour ? 2.45 : 2.32, camEase),
            THREE.MathUtils.lerp(
              isPortraitTour ? -124.2 : -124.5,
              isPortraitTour ? -125.8 : -125.6,
              camEase
            )
          );
          _tourCamTarget.set(_heroPos.x, _heroPos.y + 1.42, _heroPos.z);
        }
      } else {
        let hz = -116.5;
        if (p < 0.365) {
          hz = -116.5;
          heroYaw = Math.PI;
          heroWalking = false;
        } else if (p <= 0.555) {
          const enterT = THREE.MathUtils.smoothstep(p, 0.365, 0.555);
          hz = THREE.MathUtils.lerp(-116.5, -129.8, enterT);
          heroYaw = Math.PI;
          heroWalking = refs.tourPlayingRef.current;
        } else if (p < 0.650) {
          hz = -129.8;
          heroYaw =
            p < 0.615
              ? Math.PI
              : lerpAngle(Math.PI, 0, THREE.MathUtils.smoothstep(p, 0.615, 0.650));
          heroWalking = false;
        } else if (p <= 0.875) {
          const exitT = THREE.MathUtils.smoothstep(p, 0.650, 0.875);
          hz = THREE.MathUtils.lerp(-129.8, -121.2, exitT);
          heroYaw = 0;
          heroWalking = refs.tourPlayingRef.current;
        } else {
          hz = -121.2;
          heroYaw = lerpAngle(0, 0.14, THREE.MathUtils.smoothstep(p, 0.875, 0.905));
          heroWalking = false;
        }

        const hy =
          hz <= -126.1
            ? 0.06
            : THREE.MathUtils.lerp(0.06, 0, THREE.MathUtils.clamp((hz + 126.1) / 0.6, 0, 1));
        _heroPos.set(BARBER_CENTER_X, hy, hz);
        heroHands = false;
        heroIdtiba = false;
        heroTrimmingHair = false;
        heroBarefoot = false;
        const completedTahallul = p >= 0.60;
        heroHairShort = completedTahallul;
        heroRegularClothes = completedTahallul;
        if (completedTahallul) {
          heroMaleOutfit = 'thobe';
          heroMaleHeadgear = 'none';
          heroFootwear = 'dress_shoe';
        } else {
          heroMaleOutfit = 'ihram';
          heroMaleHeadgear = 'none';
          heroFootwear = 'sandal';
        }

        if (isOverheadTour) {
          _tourCamPos.set(BARBER_CENTER_X, 26, -115);
          _tourCamTarget.set(
            BARBER_CENTER_X,
            1.0,
            THREE.MathUtils.clamp(hz + 1.2, -128.5, -119.5)
          );
        } else if (p < 0.650) {
          const camWalkT = THREE.MathUtils.clamp((p - 0.365) / 0.19, 0, 1);
          const startCamZ = isPortraitTour ? -109.2 : -110.5;
          const endCamZ = isPortraitTour ? -116.4 : -117.6;
          _tourCamPos.set(
            THREE.MathUtils.lerp(
              BARBER_CENTER_X + (isPortraitTour ? 1.5 : 1.35),
              BARBER_CENTER_X + (isPortraitTour ? 1.05 : 0.95),
              camWalkT
            ),
            THREE.MathUtils.lerp(
              isPortraitTour ? 2.85 : 2.65,
              isPortraitTour ? 2.55 : 2.45,
              camWalkT
            ),
            THREE.MathUtils.lerp(startCamZ, endCamZ, camWalkT)
          );
          _tourCamTarget.set(_heroPos.x, _heroPos.y + 1.40, _heroPos.z);
        } else {
          const camExitT = THREE.MathUtils.smoothstep(p, 0.650, 0.885);
          const fromX = BARBER_CENTER_X + (isPortraitTour ? 1.05 : 0.95);
          const toX = BARBER_CENTER_X + (isPortraitTour ? 1.25 : 1.10);
          const fromY = isPortraitTour ? 2.55 : 2.45;
          const toY = isPortraitTour ? 2.40 : 2.28;
          const fromZ = isPortraitTour ? -116.4 : -117.6;
          const toZ = isPortraitTour ? -115.2 : -116.3;
          _tourCamPos.set(
            THREE.MathUtils.lerp(fromX, toX, camExitT),
            THREE.MathUtils.lerp(fromY, toY, camExitT),
            THREE.MathUtils.lerp(fromZ, toZ, camExitT)
          );
          _tourCamTarget.set(_heroPos.x, _heroPos.y + 1.48, _heroPos.z);
        }
      }
    }

    if (
      isPortraitTour &&
      !isOverheadTour &&
      activeStop.ritualMode !== 'arrival' &&
      activeStop.ritualMode !== 'sai-7' &&
      activeStop.ritualMode !== 'safa-dua' &&
      activeStop.ritualMode !== 'marwah-tahallul'
    ) {
      const maxZoomOut =
        activeStop.ritualMode === 'zamzam'
          ? 1.15
          : activeStop.ritualMode === 'gate-entry'
            ? THREE.MathUtils.lerp(1.04, 1.28, THREE.MathUtils.smoothstep(p, 0.72, 1.0))
            : 1.28;
      const portraitZoomOut = Math.min(maxZoomOut, Math.max(1.12, (hCurr / wCurr) * 0.62));
      _camOffsetVec.subVectors(_tourCamPos, _tourCamTarget);
      _tourCamPos.copy(_tourCamTarget).addScaledVector(_camOffsetVec, portraitZoomOut);
      if (activeStop.ritualMode === 'zamzam') {
        _tourCamPos.y = Math.min(_tourCamPos.y, 4.85);
      }
    }

    tourHeroState.visible = true;
    tourHeroState.x = _heroPos.x;
    tourHeroState.y = _heroPos.y;
    tourHeroState.z = _heroPos.z;
    tourHeroState.yaw = heroYaw;
    tourHeroState.walking = heroWalking;
    tourHeroState.praying = heroPraying;
    tourHeroState.prayPhase = heroPrayPhase;
    tourHeroState.prayRakahs = 2;
    tourHeroState.raisingHands = heroHands;
    tourHeroState.pointingRightHand = heroPointingRight;
    tourHeroState.drinking = heroDrinking;
    tourHeroState.harwalah = heroHarwalah;
    tourHeroState.idtiba = heroIdtiba;
    tourHeroState.hairShort = heroHairShort;
    tourHeroState.trimmingHair = heroTrimmingHair;
    tourHeroState.wearingRegularClothes = heroRegularClothes;
    const isStrictBarefootRitual =
      heroPraying ||
      activeStop.ritualMode === 'black-stone' ||
      activeStop.ritualMode === 'tawaf-7' ||
      activeStop.ritualMode === 'maqam-prayer' ||
      activeStop.ritualMode === 'zamzam' ||
      activeStop.ritualMode === 'safa-dua' ||
      activeStop.ritualMode === 'sai-7' ||
      (activeStop.ritualMode === 'marwah-tahallul' && p < 0.28);
    tourHeroState.barefoot = isStrictBarefootRitual ? true : heroBarefoot;
    tourHeroState.maleOutfit = heroMaleOutfit;
    tourHeroState.maleHeadgear = heroMaleHeadgear;
    tourHeroState.footwear = tourHeroState.barefoot ? 'barefoot' : heroFootwear;
    tourHeroState.characterType = refs.heroCharacterRef.current;
    const isFemaleWalk =
      refs.heroCharacterRef.current === 'woman' || refs.heroCharacterRef.current === 'child_f';
    tourHeroState.walkSpeedScale =
      activeStop.ritualMode === 'sai-7'
        ? isFemaleWalk
          ? 0.66
          : heroHarwalah
            ? 0.76
            : 0.68
        : activeStop.ritualMode === 'tawaf-7'
          ? activeTawafLap <= 3
            ? isFemaleWalk
              ? 0.70
              : 0.78
            : 0.72
          : 0.72;
    handles.setTourHeroState(tourHeroState);

    handles.setRitualOverlay(activeStop.overlay, activeTawafLap, activeSaiLap);
    handles.setZamzamToSafaPath(false);
    handles.setRoofCutaway(
      isOverheadTour &&
        (activeStop.ritualMode === 'gate-entry' || activeStop.ritualMode === 'zamzam')
        ? 2
        : refs.roofCutawayRef.current
    );

    camera.updateMatrixWorld();
    projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreenMatrix);

    handles.update(
      elapsed,
      refs.tourPlayingRef.current,
      refs.tourSpeedRef.current,
      activeStop?.ritualMode || '',
      activeLapTimeFrac,
      isOverheadTour,
      p,
      camera.position,
      qualityCtrl.state,
      frustum
    );

    const isBarberCut = activeStop.ritualMode === 'marwah-tahallul' && p >= 0.28;
    handles.getTourHeroPosition(_heroFocusVec);
    _heroFocusVec.y += isBarberCut ? 1.42 : 1.02;
    if (!isOverheadTour && activeStop.ritualMode === 'tawaf-7') {
      _tourCamPos.x += _heroFocusVec.x - _heroPos.x;
      _tourCamPos.z += _heroFocusVec.z - _heroPos.z;
    }
    _tourCamTarget.copy(_heroFocusVec);
    const _activeLookTarget = _tourCamTarget;

    const dHeroX = hasLockedHeroPivot ? _activeLookTarget.x - lockedHeroPivot.x : 0;
    const dHeroY = hasLockedHeroPivot ? _activeLookTarget.y - lockedHeroPivot.y : 0;
    const dHeroZ = hasLockedHeroPivot ? _activeLookTarget.z - lockedHeroPivot.z : 0;
    const heroJumpDist = Math.hypot(dHeroX, dHeroY, dHeroZ);
    const allowOcclusionCheck = !isOverheadTour;

    if (refs.tourFollowCamRef.current && refs.modeRef.current === 'orbit') {
      const track = refs.tourFollowTrackRef.current;
      const wasBarberCut = track.key.startsWith('marwah-tahallul-barber');
      const isFemaleKey =
        refs.heroCharacterRef.current === 'woman' || refs.heroCharacterRef.current === 'child_f';
      const followKey = `${activeStop.ritualMode}-${isBarberCut ? (isFemaleKey ? 'barber-f' : 'barber-m') : 'std'}-${isOverheadTour ? 'ov' : 'cu'}`;
      const occMinDist = isBarberCut ? 3.4 : 5.8;
      if (
        justCommittedTourFade ||
        !hasLockedHeroPivot ||
        heroJumpDist > 12.0 ||
        (track.active && track.key !== followKey && (isBarberCut || wasBarberCut))
      ) {
        if (allowOcclusionCheck) {
          handles.resolveTourCameraOcclusion(
            _activeLookTarget,
            _tourCamPos,
            _tourCamPos,
            occMinDist,
            justCommittedTourFade ? undefined : camera.position
          );
        }
        camera.position.copy(_tourCamPos);
        controls.target.copy(_activeLookTarget);
      } else {
        if (track.active && track.key === followKey) {
          const dCamX = _tourCamPos.x - track.camPos.x;
          const dCamY = _tourCamPos.y - track.camPos.y;
          const dCamZ = _tourCamPos.z - track.camPos.z;
          if (Math.hypot(dCamX, dCamY, dCamZ) < 28.0) {
            camera.position.x += dCamX;
            camera.position.y += dCamY;
            camera.position.z += dCamZ;
          }
        }

        const isTightCorridorWalk =
          activeStop.ritualMode === 'safa-dua' ||
          activeStop.ritualMode === 'gate-entry';
        const posLambda = isTightCorridorWalk ? 9.5 : !isOverheadTour ? 11.5 : 4.2;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _tourCamPos.x, posLambda, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _tourCamPos.y, posLambda, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _tourCamPos.z, posLambda, delta);

        if (allowOcclusionCheck) {
          handles.resolveTourCameraOcclusion(
            _activeLookTarget,
            camera.position,
            camera.position,
            occMinDist,
            _tourCamPos,
            true
          );
        }
        controls.target.copy(_activeLookTarget);
      }

      // Strict viewport framing & full-body target lock guard across all turns and circuits
      if (!isOverheadTour && !isBarberCut) {
        controls.target.copy(_activeLookTarget);
        _frameDirVec.subVectors(camera.position, controls.target);
        const curCamDist = _frameDirVec.length();
        const minFullBodyDist =
          activeStop.ritualMode === 'gate-entry'
            ? THREE.MathUtils.lerp(
                isPortraitTour ? 6.8 : 6.4,
                isPortraitTour ? 9.6 : 8.4,
                THREE.MathUtils.smoothstep(p, 0.72, 1.0)
              )
            : isPortraitTour
              ? 9.6
              : 8.4;
        if (curCamDist > 1e-4 && curCamDist < minFullBodyDist) {
          _frameDirVec.multiplyScalar(minFullBodyDist / curCamDist);
          camera.position.copy(controls.target).add(_frameDirVec);
        }
        camera.lookAt(controls.target);
        camera.updateMatrixWorld();

        _frameFeetVec.set(_heroPos.x, _heroPos.y - 0.08, _heroPos.z).project(camera);
        _frameHeadVec.set(_heroPos.x, _heroPos.y + 1.92, _heroPos.z).project(camera);
        const maxAbsX = Math.max(Math.abs(_frameFeetVec.x), Math.abs(_frameHeadVec.x));
        const maxAbsY = Math.max(Math.abs(_frameFeetVec.y), Math.abs(_frameHeadVec.y));
        const outOfDepth =
          _frameFeetVec.z > 0.99 ||
          _frameFeetVec.z < -1 ||
          _frameHeadVec.z > 0.99 ||
          _frameHeadVec.z < -1;
        if (outOfDepth || maxAbsX > 0.68 || maxAbsY > 0.72) {
          _frameDirVec.subVectors(camera.position, controls.target);
          const distNow = _frameDirVec.length();
          if (distNow > 1e-4) {
            const scaleNeed = outOfDepth
              ? 1.35
              : Math.min(2.0, Math.max(maxAbsX / 0.62, maxAbsY / 0.66, 1.08));
            _frameDirVec.multiplyScalar(scaleNeed);
            camera.position.copy(controls.target).add(_frameDirVec);
            camera.position.y = Math.max(camera.position.y, _heroPos.y + 2.2);
            camera.lookAt(controls.target);
            camera.updateMatrixWorld();
          }
        }
      }

      track.active = true;
      track.key = followKey;
      track.camPos.copy(_tourCamPos);
      track.target.copy(_activeLookTarget);
    } else {
      refs.tourFollowTrackRef.current.active = false;
      if (refs.modeRef.current === 'orbit') {
        if (!hasLockedHeroPivot || heroJumpDist > 12.0) {
          camera.position.copy(_tourCamPos);
          controls.target.copy(_activeLookTarget);
        } else {
          camera.position.x += dHeroX;
          camera.position.y += dHeroY;
          camera.position.z += dHeroZ;
          controls.target.copy(_activeLookTarget);
        }
      }
    }
    lockedHeroPivot.copy(_activeLookTarget);
    hasLockedHeroPivot = true;

    if (
      !Number.isFinite(camera.position.x) ||
      !Number.isFinite(camera.position.y) ||
      !Number.isFinite(camera.position.z)
    ) {
      camera.position.copy(_tourCamPos);
    }
    if (
      !Number.isFinite(controls.target.x) ||
      !Number.isFinite(controls.target.y) ||
      !Number.isFinite(controls.target.z)
    ) {
      controls.target.copy(_activeLookTarget);
    }

    let nextBanner: TourRitualBanner | null = null;
    if (activeStop.ritualMode === 'arrival') {
      nextBanner = {
        key: 'arrival-ihram-talbiyah',
        badgeAr: 'عقد نية الإحرام والتلبية',
        badgeEn: 'Ihram Intention & Talbiyah',
        textAr:
          'لَبَّيْكَ اللَّهُمَّ عُمْرَةً - لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْك، لَا شَرِيكَ لَك',
        textEn:
          'Labbayka Allahumma ‘Umrah - Labbayka Allahumma Labbayk, Labbayka la sharika laka Labbayk, innal-hamda wan-ni‘mata laka wal-mulk, la sharika lak',
        tone: 'gold',
      };
    } else if (activeStop.ritualMode === 'black-stone') {
      nextBanner = {
        key: 'black-stone-dua',
        badgeAr: 'عند الوصول للكعبة ورفع اليدين · بداية الطواف',
        badgeEn: 'At the Kaaba · Raising Hands',
        textAr:
          'بِسْمِ اللهِ، وَاللهُ أَكْبَرُ، اللَّهُمَّ إِيمَانًا بِكَ، وَتَصْدِيقًا بِكِتَابِكَ، وَوَفَاءً بِعَهْدِكَ، وَاتِّبَاعًا لِسُنَّةِ نَبِيِّكَ مُحَمَّدٍ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ.',
        tone: 'gold',
      };
    } else if (activeStop.ritualMode === 'maqam-prayer') {
      const prayP = p < 0.22 ? -1 : THREE.MathUtils.clamp((p - 0.22) / 0.78, 0, 1);
      if (prayP < 0) {
        nextBanner = {
          key: 'maqam-prayer-walk',
          badgeAr: 'التوجه خلف مقام إبراهيم',
          badgeEn: 'Proceeding Behind Maqam Ibrahim',
          textAr: '﴿وَاتَّخِذُوا مِن مَّقَامِ إِبْرَاهِيمَ مُصَلًّى﴾',
          textEn: 'Take the Maqam of Ibrahim as a place of prayer.',
          tone: 'gold',
        };
      } else if (prayP < 0.088) {
        nextBanner = {
          key: 'maqam-prayer-opening',
          badgeAr: 'الركعة الأولى · تكبيرة الإحرام ودعاء الاستفتاح',
          badgeEn: '1st Rak‘ah · Takbir, Opening Dua & Al-Fatihah',
          textAr: 'تكبيرة الإحرام · دعاء الاستفتاح وقراءة الفاتحة',
          textEn: 'Takbiratul Ihram · Opening Dua & Al-Fatihah',
          tone: 'gold',
        };
      } else if (prayP < 0.185) {
        nextBanner = {
          key: 'maqam-prayer-kafirun',
          badgeAr: 'الركعة الأولى · بعد الفاتحة والدعاء',
          badgeEn: '1st Rak‘ah · After Al-Fatihah',
          textAr: 'سورة الكافرون',
          textEn: 'Surah Al-Kafirun',
          tone: 'gold',
        };
      } else if (prayP < 0.275) {
        nextBanner = {
          key: 'maqam-prayer-ruku1',
          badgeAr: 'الركعة الأولى · الركوع',
          badgeEn: '1st Rak‘ah · Ruku',
          textAr: 'الركوع · سُبْحَانَ رَبِّيَ الْعَظِيمِ',
          textEn: 'Ruku · Subhana Rabbiyal-Azim',
          tone: 'emerald',
        };
      } else if (prayP < 0.51) {
        nextBanner = {
          key: 'maqam-prayer-sujood1',
          badgeAr: 'الركعة الأولى · السجود',
          badgeEn: '1st Rak‘ah · Sujood & Jalsa',
          textAr: 'السجود والجلسة بين السجدتين · سُبْحَانَ رَبِّيَ الْأَعْلَى',
          textEn: 'Sujood & Jalsa · Subhana Rabbiyal-A‘la',
          tone: 'emerald',
        };
      } else if (prayP < 0.542) {
        nextBanner = {
          key: 'maqam-prayer-fatihah2',
          badgeAr: 'الركعة الثانية · القيام',
          badgeEn: '2nd Rak‘ah · Al-Fatihah',
          textAr: 'الركعة الثانية · قراءة الفاتحة',
          textEn: '2nd Rak‘ah · Reciting Al-Fatihah',
          tone: 'gold',
        };
      } else if (prayP < 0.635) {
        nextBanner = {
          key: 'maqam-prayer-ikhlas',
          badgeAr: 'الركعة الثانية · بعد الفاتحة',
          badgeEn: '2nd Rak‘ah · After Al-Fatihah',
          textAr: 'سورة الإخلاص',
          textEn: 'Surah Al-Ikhlas',
          tone: 'gold',
        };
      } else if (prayP < 0.715) {
        nextBanner = {
          key: 'maqam-prayer-ruku2',
          badgeAr: 'الركعة الثانية · الركوع',
          badgeEn: '2nd Rak‘ah · Ruku',
          textAr: 'الركوع · سُبْحَانَ رَبِّيَ الْعَظِيمِ',
          textEn: 'Ruku · Subhana Rabbiyal-Azim',
          tone: 'emerald',
        };
      } else if (prayP < 0.915) {
        nextBanner = {
          key: 'maqam-prayer-sujood2',
          badgeAr: 'الركعة الثانية · السجود',
          badgeEn: '2nd Rak‘ah · Sujood & Jalsa',
          textAr: 'السجود والجلسة بين السجدتين · سُبْحَانَ رَبِّيَ الْأَعْلَى',
          textEn: 'Sujood & Jalsa · Subhana Rabbiyal-A‘la',
          tone: 'emerald',
        };
      } else {
        nextBanner = {
          key: 'maqam-prayer-tasleem',
          badgeAr: 'التشهد والتسليم',
          badgeEn: 'Tashahhud & Tasleem',
          textAr: 'التشهد والتسليم · السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللهِ',
          textEn: 'Tashahhud & Tasleem · As-Salamu Alaykum wa Rahmatullah',
          tone: 'gold',
        };
      }
    } else if (activeStop.ritualMode === 'zamzam') {
      nextBanner = {
        key: 'zamzam-drink-dua',
        badgeAr: 'عند الشرب من مشارب ماء زمزم والدعاء',
        badgeEn: 'Drinking Zamzam Water & Supplicating',
        textAr:
          'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا وَاسِعًا، وَشِفَاءً مِنْ كُلِّ دَاءٍ · يُستحب التضلع من ماء زمزم والدعاء بما شاء',
        textEn:
          'O Allah, I ask You for beneficial knowledge, abundant provision, and healing from every ailment.',
        tone: 'emerald',
      };
    } else if (activeStop.ritualMode === 'safa-dua') {
      nextBanner = {
        key: 'safa-dua-once',
        badgeAr: 'على جبل الصفا · يُقال ثلاث مرات',
        badgeEn: 'At Mount Safa · Recited 3 Times',
        textAr:
          'اللهُ أَكْبَرُ، اللهُ أَكْبَرُ، اللهُ أَكْبَرُ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ، أَنْجَزَ وَعْدَهُ، وَنَصَرَ عَبْدَهُ، وَهَزَمَ الْأَحْزَابَ وَحْدَهُ. (تُقرأ ٣ مرات)',
        tone: 'gold',
      };
    } else if (activeStop.ritualMode === 'sai-7') {
      const SAI_WALK_END = 0.78;
      const SAI_TOTAL_UNITS = 6 + SAI_WALK_END;
      const unitPos = p * SAI_TOTAL_UNITS;
      const lapIdx = Math.min(6, Math.floor(unitPos));
      const lapTimeFrac =
        lapIdx < 6
          ? unitPos - lapIdx
          : Math.min(1, (unitPos - 6) / SAI_WALK_END) * SAI_WALK_END;

      if (lapIdx < 6 && lapTimeFrac >= SAI_WALK_END) {
        const isAtMarwah = lapIdx % 2 === 0;
        nextBanner = {
          key: `sai-stop-${lapIdx}`,
          badgeAr: isAtMarwah
            ? `على جبل المروة · الشوط ${activeSaiLap} · يُقال ثلاث مرات`
            : `على جبل الصفا · الشوط ${activeSaiLap} · يُقال ثلاث مرات`,
          badgeEn: isAtMarwah
            ? `At Mount Marwah · Lap ${activeSaiLap} · Recited 3 Times`
            : `At Mount Safa · Lap ${activeSaiLap} · Recited 3 Times`,
          textAr:
            'اللهُ أَكْبَرُ، اللهُ أَكْبَرُ، اللهُ أَكْبَرُ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ، أَنْجَزَ وَعْدَهُ، وَنَصَرَ عَبْدَهُ، وَهَزَمَ الْأَحْزَابَ وَحْدَهُ. (تُقرأ ٣ مرات)',
          tone: 'gold',
        };
      } else {
        nextBanner = {
          key: `sai-adhkar-${activeSaiLap}`,
          badgeAr:
            activeSaiLap > 0
              ? `أثناء السعي بين الصفا والمروة · الشوط ${activeSaiLap} من 7`
              : 'أثناء السعي بين الصفا والمروة',
          badgeEn:
            activeSaiLap > 0
              ? `During Sa'i between Safa & Marwah · Lap ${activeSaiLap} / 7`
              : "During Sa'i between Safa & Marwah",
          textAr: 'أدعية وأذكار مستحبة',
          textEn: 'Recommended Supplications & Remembrance',
          tone: 'emerald',
        };
      }
    } else if (activeStop.ritualMode === 'marwah-tahallul') {
      const isFemaleTahallul =
        refs.heroCharacterRef.current === 'woman' || refs.heroCharacterRef.current === 'child_f';
      if (p < 0.22) {
        nextBanner = {
          key: 'marwah-dua-once',
          badgeAr: 'على جبل المروة · يُقال ثلاث مرات',
          badgeEn: 'At Mount Marwah · Recited 3 Times',
          textAr:
            'اللهُ أَكْبَرُ، اللهُ أَكْبَرُ، اللهُ أَكْبَرُ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ، أَنْجَزَ وَعْدَهُ، وَنَصَرَ عَبْدَهُ، وَهَزَمَ الْأَحْزَابَ وَحْدَهُ. (تُقرأ ٣ مرات)',
          tone: 'gold',
        };
      } else if (p >= (isFemaleTahallul ? 0.84 : 0.875)) {
        nextBanner = {
          key: 'marwah-tahallul-completion',
          badgeAr: 'التحلل وختام العمرة',
          badgeEn: 'Tahallul · Completion of Umrah',
          textAr:
            'الْحَمْدُ لِلَّهِ الَّذِي بِنِعْمَتِهِ تَتِمُّ الصَّالِحَاتُ — اللَّهُمَّ تَقَبَّلْ مِنَّا عُمْرَتَنَا وَاغْفِرْ لَنَا ذُنُوبَنَا',
          textEn:
            'Praise be to Allah by Whose favor good deeds are completed — O Allah, accept our Umrah and forgive our sins.',
          tone: 'emerald',
        };
      }
    }

    if (tf.phase === 'fade-in' && !justCommittedTourFade) {
      if (!tf.fadeStartMs) {
        tf.fadeStartMs = performance.now() - (TOUR_BLACK_FADE_OUT_MS + TOUR_BLACK_FADE_HOLD_MS);
      }
      const fadeTotalMs = Math.max(0, performance.now() - tf.fadeStartMs);
      if (fadeTotalMs >= TOUR_BLACK_FADE_TOTAL_MS) {
        tf.phase = 'none';
        tf.opacity = 0;
        tf.holdElapsed = 0;
        tf.fadeStartMs = 0;
        tf.targetIdx = -1;
        tf.autoPlay = undefined;
      } else {
        tf.opacity = Math.max(
          0,
          Math.min(
            1,
            1 -
              (fadeTotalMs - (TOUR_BLACK_FADE_OUT_MS + TOUR_BLACK_FADE_HOLD_MS)) /
                TOUR_BLACK_FADE_IN_MS
          )
        );
      }
    }

    if (refs.fadeOverlayRef.current) {
      let fadeOpacity = 0;
      if (
        refs.tourPlayingRef.current &&
        activeStop.ritualMode === 'marwah-tahallul' &&
        p >= 0.265 &&
        p <= 0.295
      ) {
        fadeOpacity =
          p < 0.278
            ? THREE.MathUtils.smoothstep(p, 0.265, 0.278)
            : p <= 0.282
              ? 1
              : 1 - THREE.MathUtils.smoothstep(p, 0.282, 0.295);
      }
      const combinedFade = Math.max(fadeOpacity, tf.opacity);
      refs.fadeOverlayRef.current.style.opacity = combinedFade.toFixed(3);
      refs.fadeOverlayRef.current.style.display = combinedFade > 0.005 ? 'block' : 'none';
    }

    const isFemaleCardEnd =
      refs.heroCharacterRef.current === 'woman' || refs.heroCharacterRef.current === 'child_f';
    const shouldShowTahallulCard =
      activeStop.ritualMode === 'marwah-tahallul' &&
      p >= 0.345 &&
      p < (isFemaleCardEnd ? 0.84 : 0.875);
    if (shouldShowTahallulCard !== lastTahallulCard) {
      lastTahallulCard = shouldShowTahallulCard;
      refs.showTahallulCardRef.current = shouldShowTahallulCard;
      setters.setShowTahallulCard(shouldShowTahallulCard);
    }

    refs.tourBannerActiveRef.current = Boolean(nextBanner);
    const nextBannerKey = nextBanner ? nextBanner.key : '';
    refs.tourBannerKeyRef.current = nextBannerKey;
    if (nextBannerKey !== lastBannerKey) {
      lastBannerKey = nextBannerKey;
      setters.setTourRitualBanner(nextBanner);
    }

    const nextTahallulStage: 0 | 1 | 2 =
      activeStop.ritualMode === 'marwah-tahallul'
        ? p >= 0.34
          ? 2
          : p >= 0.22
            ? 1
            : 0
        : 0;
    if (nextTahallulStage !== lastTahallulStage) {
      lastTahallulStage = nextTahallulStage;
      setters.setTahallulStage(nextTahallulStage);
    }

    if (nowMs - lastTourUiSync > 90) {
      lastTourUiSync = nowMs;
      if (refs.progressBarFillRef.current) {
        const pct = ((refs.activeTourIdxRef.current + p) / UMRAH_3D_TOUR_STOPS.length) * 100;
        refs.progressBarFillRef.current.style.width = `${Math.min(100, Math.max(1, pct))}%`;
      }
      const lapKey =
        activeTawafLap > 0
          ? `tawaf-${activeTawafLap}`
          : activeSaiLap > 0
            ? `sai-${activeSaiLap}`
            : '';
      if (lapKey !== lastLapShownKey) {
        lastLapShownKey = lapKey;
        if (activeTawafLap > 0) setters.setLiveLapBadge({ kind: 'tawaf', lap: activeTawafLap });
        else if (activeSaiLap > 0) setters.setLiveLapBadge({ kind: 'sai', lap: activeSaiLap });
        else setters.setLiveLapBadge(null);
      }
    }

    return { heroTakbirThisFrame, activeLapTimeFrac };
  };

  return { updateFrame, onIdleOrNonTour };
};
