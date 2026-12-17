import * as THREE from 'three';
import { HARAM_DIMENSIONS } from '../masjidHaram3DData';
import type { HeroCharacterAnimationInput } from '../../shared/characters/haramCharacters3D';
import { computeCrowdPrayerPhase } from '../../shared/crowdAndPrayer/unifiedPrayerSystem';
import {
  computeStepLength,
  computeStrideFrequency,
  createEmptyCrowdWalkGait,
  evaluateCrowdWalkGait,
} from '../../shared/characters/unifiedHumanLocomotionSystem';
import {
  applyNpcAvoidStaticPlayer,
  computeDoorwaySpread,
  computeForwardConeSteering,
  COS_45_DEG,
  createPlayerObstacleState,
  resetPlayerSteeringState,
  resolvePlayerAgentNonPenetration,
  steerManualWalkStep,
  steerTowardsDoorwayIfBlocked,
  type AgentArrayView,
  type ManualWalkSteerOut,
  type NpcDetourMode,
  type Vec2Out,
} from '../../shared/crowdAndPrayer/unifiedCrowdAvoidance';
import {
  getMasaGroundHeightAt,
  getMasaTerrainSlopeZ,
  lerpCrowdYaw,
  mapSaiSpeedProgress,
  MASA_RAMP_END_Z,
  MASA_SUMMIT_STAND_Z,
  sampleInnerKaabaTawafPoint,
  sampleMasaMobilityLoop,
  sampleSaiPoint,
  sampleTawafPoint,
  sampleWaypointLoop,
  smoothstep01,
} from './typesAndPaths';
import type { HaramSceneContext } from './materialsAndContext';
import {
  DEFAULT_QUALITY_STATE,
  type AdaptiveQualityState,
} from '../../shared/performance/threePerformanceOptimizer';

export function createSceneUpdateLoop(ctx: HaramSceneContext): {
  update: (
    elapsed: number,
    tourPlaying?: boolean,
    tourSpeed?: number,
    ritualMode?: string,
    lapTimeFrac?: number,
    isOverheadView?: boolean,
    ritualProgress?: number,
    cameraPos?: THREE.Vector3,
    qualityState?: AdaptiveQualityState,
    frustum?: THREE.Frustum
  ) => void;
  steerManualWalk: (
    curX: number,
    curY: number,
    curZ: number,
    stepDx: number,
    stepDz: number,
    bodyRadius: number,
    dt: number,
    out?: ManualWalkSteerOut
  ) => ManualWalkSteerOut;
  dispose: () => void;
} {
  const masaX = HARAM_DIMENSIONS.masaX;
  const CROWD_GRID_CELL = 1.6;
  const FACE_DETAIL_DIST_SQ = 16 * 16;

  const {
    disposables,
    roof: { roofMaterials },
    lighting: { nightGlowLights },
    objs: {
      gateHighlightRing,
      clockHandPivots,
      makkahLandmarksGroup,
      landmarkLabelSprites,
      masaOverheadMeshes,
      barberOverheadGroup,
      barberShopGroup,
      barberInteriorLight,
      barberRigs,
    },
    nav: {
      pathOrbs,
      landmarkGateOrbs,
      showPathForGate,
      setLandmarkToGatePath,
    },
    terrain: {
      getHaramGroundHeightAt,
      isInsideHaramInterior,
      resolveSweptArchitectureStep,
      resolveMatafCollisions,
      resolveMasaCollisions,
    },
    rituals: {
      tawaf7Group,
      sai7Group,
    },
    hero: {
      rig: heroRig,
      group: heroGroup,
      updateHeroGroundAndHalo,
      maqamWorshippers,
      sampleMaqamPath,
    },
    crowd: {
      walkingSeeds,
      totalWalkers,
      seatedSeeds,
      totalSeated,
      wheelchairAgents,
      electricCartAgents,
      maxTrackedAgents,
      agentX,
      agentY,
      agentZ,
      agentR,
      walkerOffX,
      walkerOffZ,
      walkerNomX,
      walkerNomY,
      walkerNomZ,
      walkerNomYaw,
      walkerSwing,
      walkerBob,
      walkerHarwalah,
      walkerMovable,
      walkerGoingNorth,
      walkerMaxExtentZ,
      walkerSummitSnap,
      walkerLodState,
      seatLodState,
      walkInsts,
      seatInsts,
      crowdGridHead,
      crowdGridNext,
      poseState: _pose,
      writeWalkerParts,
      writeSeatedWorshipper,
      flushWalkerUpdates,
      flushSeatedUpdates,
    },
  } = ctx;

  const _orbPos = new THREE.Vector3();
  const _crowdPos = new THREE.Vector3();
  const _crowdNext = new THREE.Vector3();
  const _wcPos = new THREE.Vector3();
  const _wcNext = new THREE.Vector3();
  const _masaTmpPos = new THREE.Vector3();
  const _sepPos = new THREE.Vector3();
  const _maqamPose = { x: 0, z: 0, yaw: 0 };
  const _maqamSphere = new THREE.Sphere(new THREE.Vector3(), 2.8);
  const _maqamAnimInput: HeroCharacterAnimationInput = {
    visible: false,
    walking: false,
    praying: false,
    prayPhase: 0,
    prayRakahs: 2,
    sittingDhikr: false,
    idtiba: false,
    hairShort: false,
    wearingRegularClothes: false,
    barefoot: true,
    characterType: 'man',
    walkSpeedScale: 0.92,
  };
  const _barberAnimInput: HeroCharacterAnimationInput = {
    visible: true,
    walking: false,
    wearingRegularClothes: true,
    barefoot: false,
    maleOutfit: 'shirt_trousers',
    maleHeadgear: 'none',
    facialHair: 'light_beard',
    characterType: 'man',
  };
  const MASA_CROWD_DEPART_BLEND = 0.065;
  const MASA_CROWD_ARRIVE_BLEND = 0.075;
  const sampleMasaRoundTrip = (
    walkFracVal: number,
    lapVal: number,
    sx: number,
    sz: number,
    dx: number,
    dz: number,
    harwalahEligible: boolean,
    childOff: number,
    isUpper: boolean,
    out: THREE.Vector3
  ) => {
    const uVal = harwalahEligible ? mapSaiSpeedProgress(walkFracVal, lapVal) : walkFracVal;
    sampleSaiPoint(lapVal, uVal, out, isUpper ? 7.36 : undefined);
    if (childOff !== 0) out.x += childOff;
    if (walkFracVal < MASA_CROWD_DEPART_BLEND) {
      const b = smoothstep01(0, MASA_CROWD_DEPART_BLEND, walkFracVal);
      out.x = THREE.MathUtils.lerp(sx, out.x, b);
      out.z = THREE.MathUtils.lerp(sz, out.z, b);
      out.y = isUpper ? 7.36 : getMasaGroundHeightAt(out.x, out.z);
    } else if (walkFracVal > 1 - MASA_CROWD_ARRIVE_BLEND) {
      const b = smoothstep01(1 - MASA_CROWD_ARRIVE_BLEND, 1, walkFracVal);
      out.x = THREE.MathUtils.lerp(out.x, dx, b);
      out.z = THREE.MathUtils.lerp(out.z, dz, b);
      out.y = isUpper ? 7.36 : getMasaGroundHeightAt(out.x, out.z);
    }
  };

  let _lastUpdateElapsed = -1;
  let _crowdSimTime = 0;
  let _frameCount = 0;
  let _prevCamX = NaN;
  let _prevCamY = NaN;
  let _prevCamZ = NaN;
  let _prevP0nx = NaN;
  let _prevP0nz = NaN;
  let _prevP0c = NaN;
  let _prevCutaway = -1;
  let _prevTourCrowdOnly = false;
  let _prevMidDistSq = -1;
  let _prevDensityPct = -1;
  let _prevUmrahDensityPct = -1;
  let _prevHeroX = NaN;
  let _prevHeroZ = NaN;
  let _prevHeroVisible = false;
  let _pausedSettledFrames = 0;
  let _lastSeatedSimTime = -1;
  let _lastShowMasaOverhead: boolean | null = null;
  let _prevHideForLiveCong = false;
  let _prevRitualMode = '';
  let _prevRitualProgress = -1;
  let _prevActiveTawafIdx = -1;
  let _prevActiveSaiIdx = -1;
  const _frustumSphere = new THREE.Sphere(new THREE.Vector3(), 2.6);
  const _walkGait = createEmptyCrowdWalkGait();
  const walkerStridePhase = new Float32Array(totalWalkers);
  for (let i = 0; i < totalWalkers; i++) {
    walkerStridePhase[i] = walkingSeeds[i].strideOffset;
  }
  const walkerPrevX = new Float32Array(totalWalkers);
  const walkerPrevZ = new Float32Array(totalWalkers);
  const walkerHasPrev = new Uint8Array(totalWalkers);
  const _haramSteerOut: Vec2Out = { x: 0, z: 0 };
  const _haramSweepOut: Vec2Out = { x: 0, z: 0 };
  const _heroSweepOut: Vec2Out = { x: 0, z: 0 };
  const walkerEffectiveLap = new Int8Array(totalWalkers).fill(-1);
  const prevEffectiveTawafLap = new Int8Array(totalWalkers).fill(-1);
  const prevEffectiveMasaLap = new Int8Array(totalWalkers).fill(-1);
  const maqamAngle = Math.atan2(HARAM_DIMENSIONS.maqamZ, HARAM_DIMENSIONS.maqamX);
  const maqamOuterClearR = Math.hypot(HARAM_DIMENSIONS.maqamX, HARAM_DIMENSIONS.maqamZ) + 1.85;
  const getTawafRingRadius = (lapIndex0to6: number, theta: number): number => {
    const rBase = 13.6 + lapIndex0to6 * 1.45;
    const hijrClearance = Math.max(0, -Math.sin(theta)) * 2.1;
    let dMaqam = theta - maqamAngle;
    while (dMaqam > Math.PI) dMaqam -= Math.PI * 2;
    while (dMaqam < -Math.PI) dMaqam += Math.PI * 2;
    const maqamGuard =
      Math.exp(-(dMaqam * dMaqam) / 0.12) * Math.max(0, maqamOuterClearR - rBase);
    return rBase + hijrClearance + maqamGuard;
  };
  const resolveEffectiveTawafLap = (
    ownerIdx: number,
    nominalLap: number,
    activeIdx: number
  ): number => {
    if (activeIdx < 0 || nominalLap !== activeIdx) return nominalLap;
    const slot = ((ownerIdx % 6) + 6) % 6;
    return slot >= activeIdx ? slot + 1 : slot;
  };
  const resolveEffectiveMasaLap = (
    ownerIdx: number,
    nominalLap: number,
    activeIdx: number
  ): number => {
    if (activeIdx < 0 || nominalLap !== activeIdx) return nominalLap;
    if ((nominalLap & 1) === 0) {
      const activeRank = activeIdx >> 1;
      const slot = ((ownerIdx % 3) + 3) % 3;
      const mappedRank = slot >= activeRank ? slot + 1 : slot;
      return mappedRank * 2;
    }
    const activeRank = activeIdx >> 1;
    const slot = ownerIdx & 1;
    const mappedRank = slot >= activeRank ? slot + 1 : slot;
    return mappedRank * 2 + 1;
  };
  const _laneClampOut: Vec2Out = { x: 0, z: 0 };
  const clampPointOutOfActiveLane = (
    arena: (typeof walkingSeeds)[number]['arena'],
    effLap: number,
    px: number,
    pz: number,
    activeTawafIdx: number,
    activeSaiIdx: number,
    out: Vec2Out
  ) => {
    let x = px;
    let z = pz;
    if (activeTawafIdx >= 0 && (arena === 'mataf' || arena === 'mataf_inner')) {
      const theta = Math.atan2(z, x);
      const rActive = getTawafRingRadius(activeTawafIdx, theta);
      const rCur = Math.hypot(x, z) || 1;
      if (arena === 'mataf') {
        if (effLap < activeTawafIdx) {
          const maxR = rActive - 1.15;
          if (rCur > maxR) {
            const s = maxR / rCur;
            x *= s;
            z *= s;
          }
        } else {
          const minR = rActive + 1.15;
          if (rCur < minR) {
            const s = minR / rCur;
            x *= s;
            z *= s;
          }
        }
      } else if (activeTawafIdx === 0) {
        const maxInnerR = rActive - 1.15;
        if (rCur > maxInnerR) {
          const s = maxInnerR / rCur;
          x *= s;
          z *= s;
        }
      }
    } else if (activeSaiIdx >= 0 && arena === 'masa') {
      const activeIsNorth = (activeSaiIdx & 1) === 0;
      const activeRank = activeSaiIdx >> 1;
      const activeLaneX = activeIsNorth
        ? 78.30 + activeRank * 1.85
        : 68.20 - activeRank * 2.15;
      if (Math.abs(z) < 58.5 && (effLap & 1) === (activeSaiIdx & 1)) {
        if (activeIsNorth) {
          if (effLap < activeSaiIdx) {
            if (x > activeLaneX - 1.12) x = activeLaneX - 1.12;
          } else if (x < activeLaneX + 1.12) {
            x = activeLaneX + 1.12;
          }
        } else {
          if (effLap < activeSaiIdx) {
            if (x < activeLaneX + 1.2) x = activeLaneX + 1.2;
          } else if (x > activeLaneX - 1.2) {
            x = activeLaneX - 1.2;
          }
        }
      }
    }
    out.x = x;
    out.z = z;
  };
  const _activePlayerObstacle = createPlayerObstacleState();
  const _detourOut: Vec2Out = { x: 0, z: 0 };
  const _nonPenOut: Vec2Out = { x: 0, z: 0 };
  const _manualSteerOut: ManualWalkSteerOut = { dx: 0, dz: 0, speedFactor: 1 };
  const _agentView: AgentArrayView = {
    x: agentX,
    y: agentY,
    z: agentZ,
    r: agentR,
    count: 0,
    yTolerance: 2.25,
  };
  let _lastTrackedCount = 0;

  const _manualLaneOut = { tawafIdx: -1, saiIdx: -1 };
  const detectManualClearedLane = (
    mpx: number,
    mpy: number,
    mpz: number,
    out = _manualLaneOut
  ) => {
    out.tawafIdx = -1;
    out.saiIdx = -1;
    if (mpy < 2.2) {
      const rMp = Math.hypot(mpx, mpz);
      if (rMp >= 12.6 && rMp <= 26.8) {
        const thetaMp = Math.atan2(mpz, mpx);
        let bestLap = -1;
        let bestDiff = 0.78;
        for (let lap = 0; lap < 7; lap++) {
          const diff = Math.abs(rMp - getTawafRingRadius(lap, thetaMp));
          if (diff < bestDiff) {
            bestDiff = diff;
            bestLap = lap;
          }
        }
        out.tawafIdx = bestLap;
      }
    }
    if (
      Math.abs(mpz) < 62.0 &&
      Math.abs(mpy - getMasaGroundHeightAt(mpx, mpz)) < 1.6
    ) {
      if (mpx >= 77.2 && mpx <= 84.9) {
        let bestRank = -1;
        let bestDiff = 0.92;
        for (let rank = 0; rank < 4; rank++) {
          const diff = Math.abs(mpx - (78.30 + rank * 1.85));
          if (diff < bestDiff) {
            bestDiff = diff;
            bestRank = rank;
          }
        }
        if (bestRank >= 0) out.saiIdx = bestRank * 2;
      } else if (mpx >= 62.8 && mpx <= 69.3) {
        let bestRank = -1;
        let bestDiff = 1.07;
        for (let rank = 0; rank < 3; rank++) {
          const diff = Math.abs(mpx - (68.20 - rank * 2.15));
          if (diff < bestDiff) {
            bestDiff = diff;
            bestRank = rank;
          }
        }
        if (bestRank >= 0) out.saiIdx = bestRank * 2 + 1;
      }
    }
    return out;
  };

  const steerManualWalk = (
    curX: number,
    curY: number,
    curZ: number,
    stepDx: number,
    stepDz: number,
    bodyRadius: number,
    dt: number,
    out: ManualWalkSteerOut = _manualSteerOut
  ): ManualWalkSteerOut => {
    _agentView.count = _lastTrackedCount;
    _agentView.yTolerance = 2.3;
    const clampedDt = Math.max(0.001, Math.min(dt || 0.016, 0.05));
    const laneAtPlayer = detectManualClearedLane(curX, curY, curZ);
    const inClearedLane = laneAtPlayer.tawafIdx >= 0 || laneAtPlayer.saiIdx >= 0;
    if (inClearedLane) {
      resetPlayerSteeringState(ctx.hero.manualWalkSteering);
      out.dx = stepDx;
      out.dz = stepDz;
      out.speedFactor = 1;
    } else {
      steerManualWalkStep(
        ctx.hero.manualWalkSteering,
        curX,
        curY,
        curZ,
        stepDx,
        stepDz,
        bodyRadius,
        clampedDt,
        _agentView,
        out,
        2.35
      );
    }
    const nextX = curX + out.dx;
    const nextZ = curZ + out.dz;
    const moveYaw =
      Math.hypot(stepDx, stepDz) > 1e-4 ? Math.atan2(stepDx, stepDz) : ctx.hero.manualWalkPlayer.yaw;
    resolvePlayerAgentNonPenetration(
      nextX,
      curY,
      nextZ,
      bodyRadius,
      moveYaw,
      ctx.hero.manualWalkSteering.preferredSide,
      _agentView,
      _nonPenOut,
      inClearedLane ? 0.04 : 0.14,
      2
    );
    out.dx = _nonPenOut.x - curX;
    out.dz = _nonPenOut.z - curZ;
    return out;
  };

  const update = (
    elapsed: number,
    tourPlaying: boolean = true,
    tourSpeed: number = 1,
    ritualMode: string = '',
    lapTimeFrac: number = 0,
    isOverheadView: boolean = true,
    ritualProgress: number = 0,
    cameraPos?: THREE.Vector3,
    qualityState?: AdaptiveQualityState,
    frustum?: THREE.Frustum
  ) => {
    void lapTimeFrac;
    _frameCount++;
    ctx.lighting.sky?.update(elapsed, cameraPos);
    const q = qualityState ?? DEFAULT_QUALITY_STATE;
    const hasCam = cameraPos !== undefined;
    const hasFrustum = frustum !== undefined;
    const camX = hasCam ? cameraPos.x : 0;
    const camY = hasCam ? cameraPos.y : 0;
    const camZ = hasCam ? cameraPos.z : 0;
    const midDistSq = q.lodMidDist * q.lodMidDist;
    const gridCutoffSq = (q.lodMidDist + 12) * (q.lodMidDist + 12);
    const densityPct = Math.round(THREE.MathUtils.clamp(q.crowdDensityRatio ?? 1, 0.25, 1) * 100);
    const heroState = ctx.hero.state;
    const frameDt =
      _lastUpdateElapsed < 0 ? 0 : THREE.MathUtils.clamp(elapsed - _lastUpdateElapsed, 0, 0.1);
    _lastUpdateElapsed = elapsed;
    const livePrayer = ctx.makkahLivePrayer;
    if (livePrayer) {
      livePrayer.update(elapsed, cameraPos, {
        isTourActive: Boolean(ritualMode),
        qualityState: q,
        frustum,
      });
    }
    const liveCircScale = livePrayer ? livePrayer.circulationSpeedScale : 1;
    const liveUmrahDensity = livePrayer
      ? THREE.MathUtils.clamp(livePrayer.umrahDensityScale ?? 1, 0, 1)
      : 1;
    const umrahDensityPct = Math.round(densityPct * liveUmrahDensity);
    const hideForLiveCong = Boolean(livePrayer?.hideConflictingSceneCrowd);
    const restoredFromLiveCong = _prevHideForLiveCong && !hideForLiveCong;
    if (hideForLiveCong !== _prevHideForLiveCong) {
      _prevHideForLiveCong = hideForLiveCong;
      const showNormalCrowd = !hideForLiveCong;
      for (let i = 0; i < walkInsts.crowdInstList.length; i++) {
        walkInsts.crowdInstList[i].visible = showNormalCrowd;
      }
      for (let i = 0; i < walkInsts.crowdLowInstList.length; i++) {
        walkInsts.crowdLowInstList[i].visible = showNormalCrowd;
      }
      walkInsts.crowdShadowInst.visible = showNormalCrowd;
      for (let i = 0; i < seatInsts.seatedInstList.length; i++) {
        seatInsts.seatedInstList[i].visible = showNormalCrowd;
      }
      for (let i = 0; i < seatInsts.seatedLowInstList.length; i++) {
        seatInsts.seatedLowInstList[i].visible = showNormalCrowd;
      }
      seatInsts.seatShadowInst.visible = showNormalCrowd;
      for (let w = 0; w < wheelchairAgents.length; w++) {
        wheelchairAgents[w].group.visible = showNormalCrowd;
      }
      for (let c = 0; c < electricCartAgents.length; c++) {
        electricCartAgents[c].group.visible = showNormalCrowd;
      }
      if (showNormalCrowd) {
        walkerLodState.fill(255);
        seatLodState.fill(255);
      }
    }
    const effRemoteStride =
      livePrayer && liveCircScale < 0.99 && !hideForLiveCong
        ? Math.max(q.remoteAnimStride, q.tier >= 2 ? 6 : 4)
        : q.remoteAnimStride;
    const crowdSpeedScale = (tourPlaying ? tourSpeed : 0) * liveCircScale;
    const crowdSimDt = frameDt * crowdSpeedScale;
    _crowdSimTime += crowdSimDt;
    const targetOp = ctx.roof.currentCutawayMode === 0 ? 1 : 0;
    for (let i = 0; i < roofMaterials.length; i++) {
      const mat = roofMaterials[i];
      if (Math.abs(targetOp - mat.opacity) > 0.005) {
        mat.opacity += (targetOp - mat.opacity) * 0.14;
        if (Math.abs(targetOp - mat.opacity) <= 0.005) {
          mat.opacity = targetOp;
        }
      } else if (mat.opacity !== targetOp) {
        mat.opacity = targetOp;
      }
      const nextTransparent = mat.opacity < 0.995;
      if (mat.transparent !== nextTransparent) {
        mat.transparent = nextTransparent;
        mat.needsUpdate = true;
      }
      mat.depthWrite = !nextTransparent;
      mat.visible = mat.opacity > 0.005;
    }

    if (gateHighlightRing.visible) {
      const scale = 1 + Math.sin(elapsed * 3.5) * 0.08;
      gateHighlightRing.scale.set(scale, scale, 1);
    }

    if (ctx.nav.currentCurve && pathOrbs.length > 0) {
      for (let i = 0; i < pathOrbs.length; i++) {
        const t = ((elapsed * 0.22) + i / pathOrbs.length) % 1;
        ctx.nav.currentCurve.getPointAt(t, _orbPos);
        const gy = getHaramGroundHeightAt(_orbPos.x, _orbPos.z) + 0.015;
        pathOrbs[i].position.set(_orbPos.x, gy, _orbPos.z);
      }
    }

    if (ctx.nav.landmarkGateCurve && landmarkGateOrbs.length > 0) {
      for (let i = 0; i < landmarkGateOrbs.length; i++) {
        const u = (elapsed * 0.14 + i / landmarkGateOrbs.length) % 1;
        ctx.nav.landmarkGateCurve.getPointAt(u, _orbPos);
        landmarkGateOrbs[i].position.copy(_orbPos).setY(_orbPos.y + 0.2);
      }
    }

    if (makkahLandmarksGroup && makkahLandmarksGroup.visible) {
      const makkahSecTotal = ((Date.now() / 1000) + 3 * 3600) % 43200;
      const hourRotZ = -((makkahSecTotal / 43200) * Math.PI * 2);
      const minuteRotZ = -(((makkahSecTotal % 3600) / 3600) * Math.PI * 2);
      for (let i = 0; i < clockHandPivots.length; i++) {
        clockHandPivots[i].hourPivot.rotation.z = hourRotZ;
        clockHandPivots[i].minutePivot.rotation.z = minuteRotZ;
      }
      if (hasCam && landmarkLabelSprites.length > 0) {
        for (let i = 0; i < landmarkLabelSprites.length; i++) {
          const entry = landmarkLabelSprites[i];
          const sp = entry.sprite;
          const dx = camX - sp.position.x;
          const dy = camY - sp.position.y;
          const dz = camZ - sp.position.z;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
          const hScale = THREE.MathUtils.clamp(
            dist * 0.052,
            entry.baseScale * 0.85,
            entry.baseScale * 2.15
          );
          sp.scale.set(hScale * entry.aspect, hScale, 1);
        }
      }
    }

    const isOverheadRitual =
      isOverheadView &&
      (ritualMode === 'arrival' ||
        ritualMode === 'gate-entry' ||
        ritualMode === 'black-stone' ||
        ritualMode === 'tawaf-7' ||
        ritualMode === 'maqam-prayer' ||
        ritualMode === 'zamzam' ||
        ritualMode === 'safa-dua' ||
        ritualMode === 'sai-7' ||
        ritualMode === 'marwah-tahallul' ||
        ritualMode === 'miqat' ||
        ritualMode === 'makkah_reihram' ||
        ritualMode === 'haram_tawaf_umrah' ||
        ritualMode === 'haram_tawaf_qudum' ||
        ritualMode === 'haram_tawaf_ifadah' ||
        ritualMode === 'haram_tawaf_wada' ||
        ritualMode === 'haram_maqam' ||
        ritualMode === 'haram_zamzam' ||
        ritualMode === 'haram_safa_approach' ||
        ritualMode === 'haram_sai' ||
        ritualMode === 'haram_tahallul_umrah');
    let showMasaOverhead = true;
    if (masaOverheadMeshes.length > 0) {
      const hideMasaOverhead =
        ctx.roof.currentCutawayMode >= 2 ||
        (isOverheadView &&
          (ritualMode === 'sai-7' ||
            ritualMode === 'safa-dua' ||
            ritualMode === 'marwah-tahallul' ||
            ritualMode === 'haram_tahallul_umrah' ||
            ritualMode === 'zamzam' ||
            ritualMode === 'haram_zamzam' ||
            ritualMode === 'gate-entry'));
      showMasaOverhead = !hideMasaOverhead;
      for (let i = 0; i < masaOverheadMeshes.length; i++) {
        masaOverheadMeshes[i].visible = showMasaOverhead;
      }
    }
    barberOverheadGroup.visible =
      ctx.roof.currentCutawayMode === 0 &&
      !(isOverheadView && (ritualMode === 'marwah-tahallul' || ritualMode === 'haram_tahallul_umrah'));

    // Keep secondary PointLights stable per preset/tier so Three.js never recompiles shaders mid-walk
    const enableInteriorPointLights = q.tier < 2 && ctx.lighting.currentPreset !== 'day';
    for (let i = 0; i < nightGlowLights.length; i++) {
      const light = nightGlowLights[i];
      light.visible = enableInteriorPointLights && light.intensity > 0.01;
    }
    barberInteriorLight.visible =
      q.tier < 2 &&
      barberInteriorLight.intensity > 0.01 &&
      barberShopGroup.visible &&
      (ctx.lighting.currentPreset !== 'day' ||
        ritualMode === 'marwah-tahallul' ||
        ritualMode === 'haram_tahallul_umrah');

    const isEnteringBlackStone =
      ritualMode === 'gate-entry' ||
      (ritualMode.startsWith('haram_tawaf_') && ritualProgress < 0.12);
    const distToBsEntry = Math.hypot(heroState.x - 9.62, heroState.z - 9.62);
    const isMoving = crowdSpeedScale > 0;

    let activeTawafIdx =
      ctx.rituals.currentActiveTawafLap >= 1 && ctx.rituals.currentActiveTawafLap <= 7
        ? ctx.rituals.currentActiveTawafLap - 1
        : -1;
    let activeSaiIdx =
      ctx.rituals.currentActiveSaiLap >= 1 && ctx.rituals.currentActiveSaiLap <= 7
        ? ctx.rituals.currentActiveSaiLap - 1
        : -1;
    if (!heroGroup.visible && ctx.hero.manualWalkPlayer.active) {
      const detected = detectManualClearedLane(
        ctx.hero.manualWalkPlayer.x,
        ctx.hero.manualWalkPlayer.y,
        ctx.hero.manualWalkPlayer.z
      );
      if (activeTawafIdx < 0) activeTawafIdx = detected.tawafIdx;
      if (activeSaiIdx < 0) activeSaiIdx = detected.saiIdx;
    }
    const activeLaneChanged =
      activeTawafIdx !== _prevActiveTawafIdx || activeSaiIdx !== _prevActiveSaiIdx;

    const p0 = hasFrustum ? frustum.planes[0] : null;
    const p0nx = p0 ? p0.normal.x : 0;
    const p0nz = p0 ? p0.normal.z : 0;
    const p0c = p0 ? p0.constant : 0;
    const cutawayNow = ctx.roof.currentCutawayMode;
    const tourCrowdOnly = Boolean(ctx.crowd.tourCrowdOnly);
    const camOrFrustumChanged =
      !hasCam ||
      Math.abs(camX - _prevCamX) > 0.02 ||
      Math.abs(camY - _prevCamY) > 0.02 ||
      Math.abs(camZ - _prevCamZ) > 0.02 ||
      Math.abs(p0nx - _prevP0nx) > 0.002 ||
      Math.abs(p0nz - _prevP0nz) > 0.002 ||
      Math.abs(p0c - _prevP0c) > 0.02;
    const viewChanged =
      camOrFrustumChanged ||
      cutawayNow !== _prevCutaway ||
      tourCrowdOnly !== _prevTourCrowdOnly ||
      midDistSq !== _prevMidDistSq ||
      densityPct !== _prevDensityPct ||
      umrahDensityPct !== _prevUmrahDensityPct ||
      showMasaOverhead !== _lastShowMasaOverhead ||
      ritualMode !== _prevRitualMode ||
      Math.abs(ritualProgress - _prevRitualProgress) > 1e-5 ||
      activeLaneChanged;
    const heroMoved =
      heroState.visible !== _prevHeroVisible ||
      Math.abs(heroState.x - _prevHeroX) > 0.05 ||
      Math.abs(heroState.z - _prevHeroZ) > 0.05;

    if (isMoving || heroMoved) {
      _pausedSettledFrames = 0;
    } else {
      _pausedSettledFrames++;
    }
    const runWalkersAndGrid =
      !hideForLiveCong &&
      (restoredFromLiveCong ||
        isMoving ||
        _pausedSettledFrames <= 1 ||
        heroMoved ||
        viewChanged ||
        (heroGroup.visible && heroState.walking));
    if (hideForLiveCong) {
      _lastTrackedCount = 0;
    }

    let trackedCount = 0;
    let totalDynamicCount = 0;
    if (runWalkersAndGrid) {
    for (let i = 0; i < totalWalkers; i++) {
      const seed = walkingSeeds[i];
      const cullKey = seed.parentSeedIndex >= 0 ? seed.parentSeedIndex : i;
      const isTourExcludedWalker =
        tourCrowdOnly &&
        (seed.arena === 'plaza_walk' ||
          (seed.arena === 'zamzam_drinker' &&
            !(
              Math.hypot(seed.baseX, seed.baseZ) < 42.5 ||
              (seed.baseX > 58 && seed.baseX < 89 && Math.abs(seed.baseZ) < 82)
            )));
      const isUmrahRitualWalker =
        seed.arena === 'mataf_inner' ||
        seed.arena === 'mataf' ||
        seed.arena === 'masa' ||
        seed.arena === 'masa_upper' ||
        seed.arena === 'kaaba_static';
      const effDensityPct = isUmrahRitualWalker ? umrahDensityPct : densityPct;
      if ((effDensityPct < 100 && ((cullKey * 37 + 13) % 100) >= effDensityPct) || isTourExcludedWalker) {
        walkerMovable[i] = 0;
        if (walkerLodState[i] !== 2) {
          writeWalkerParts(i, seed, -9999, -100, -9999, 0, 0, 0, false, 0, 2);
        }
        agentX[trackedCount] = -9999;
        agentY[trackedCount] = -100;
        agentZ[trackedCount] = -9999;
        agentR[trackedCount] = 0.01;
        trackedCount++;
        continue;
      }
      _pose.hasCustomPose = false;
      _pose.showCup = false;

      if (seed.arena === 'mataf_inner') {
        const t = (_crowdSimTime * seed.speed + seed.phase) % 1;
        sampleInnerKaabaTawafPoint(seed.lap, t, _crowdPos);
        sampleInnerKaabaTawafPoint(seed.lap, (t + 0.015) % 1, _crowdNext);
        const segDist = Math.hypot(_crowdNext.x - _crowdPos.x, _crowdNext.z - _crowdPos.z);
        const baseYaw = Math.atan2(_crowdNext.x - _crowdPos.x, _crowdNext.z - _crowdPos.z);
        resolveMatafCollisions(_crowdPos);
        const ramalActive = seed.lap <= 1 && !seed.isFemale && !seed.isElderly && !seed.isChild;
        const speedMps = (segDist / 0.015) * seed.speed;
        const stepLen = computeStepLength({
          harwalahBlend: ramalActive ? 0.32 : 0,
          isFemale: seed.isFemale,
          isChild: seed.isChild,
          heightScale: seed.heightScale,
        });
        if (isMoving) {
          walkerStridePhase[i] = (walkerStridePhase[i] + crowdSimDt * computeStrideFrequency(speedMps, stepLen)) % (Math.PI * 200);
        }
        evaluateCrowdWalkGait(
          walkerStridePhase[i],
          speedMps,
          {
            harwalahBlend: ramalActive ? 0.32 : 0,
            isFemale: seed.isFemale,
            isChild: seed.isChild,
            armSwingScale: seed.isFemale ? 0.72 : 1.0,
          },
          _walkGait
        );
        walkerMovable[i] = 1;
        walkerNomX[i] = _crowdPos.x;
        walkerNomY[i] = 0.06;
        walkerNomZ[i] = _crowdPos.z;
        walkerNomYaw[i] = baseYaw;
        walkerSwing[i] = isMoving ? _walkGait.legSwing * (seed.isElderly ? 0.68 : 0.76) : 0;
        walkerBob[i] = isMoving ? _walkGait.bob : 0;
        walkerHarwalah[i] = ramalActive ? 1 : 0;
      } else if (seed.arena === 'mataf') {
        const ownerIdx = seed.parentSeedIndex >= 0 ? seed.parentSeedIndex : i;
        const effLap = resolveEffectiveTawafLap(ownerIdx, seed.lap, activeTawafIdx);
        if (effLap !== prevEffectiveTawafLap[i]) {
          walkerOffX[i] = 0;
          walkerOffZ[i] = 0;
          prevEffectiveTawafLap[i] = effLap;
        }
        walkerEffectiveLap[i] = effLap;

        const t = (_crowdSimTime * seed.speed + seed.phase) % 1;
        sampleTawafPoint(effLap, t, _crowdPos);
        sampleTawafPoint(effLap, (t + 0.012) % 1, _crowdNext);

        if (seed.isChild && seed.parentSeedIndex >= 0) {
          const childOffDir =
            activeTawafIdx >= 0 && effLap === activeTawafIdx - 1 ? -1 : 1;
          const radialChildOff = seed.childRadialOffset * childOffDir;
          const rCur = Math.hypot(_crowdPos.x, _crowdPos.z) || 1;
          _crowdPos.x += (_crowdPos.x / rCur) * radialChildOff;
          _crowdPos.z += (_crowdPos.z / rCur) * radialChildOff;
          const rNext = Math.hypot(_crowdNext.x, _crowdNext.z) || 1;
          _crowdNext.x += (_crowdNext.x / rNext) * radialChildOff;
          _crowdNext.z += (_crowdNext.z / rNext) * radialChildOff;
        }

        const segDist = Math.hypot(_crowdNext.x - _crowdPos.x, _crowdNext.z - _crowdPos.z);
        const baseYaw = Math.atan2(_crowdNext.x - _crowdPos.x, _crowdNext.z - _crowdPos.z);
        resolveMatafCollisions(_crowdPos);
        const ramalActive = effLap < 3 && !seed.isFemale && !seed.isElderly && !seed.isChild;
        const speedMps = (segDist / 0.012) * seed.speed;
        const stepLen = computeStepLength({
          harwalahBlend: ramalActive ? 0.30 : 0,
          isFemale: seed.isFemale,
          isChild: seed.isChild,
          heightScale: seed.heightScale,
        });
        if (isMoving) {
          walkerStridePhase[i] = (walkerStridePhase[i] + crowdSimDt * computeStrideFrequency(speedMps, stepLen)) % (Math.PI * 200);
        }
        evaluateCrowdWalkGait(
          walkerStridePhase[i],
          speedMps,
          {
            harwalahBlend: ramalActive ? 0.30 : 0,
            isFemale: seed.isFemale,
            isChild: seed.isChild,
            armSwingScale: seed.isFemale ? 0.72 : 1.0,
          },
          _walkGait
        );
        walkerMovable[i] = 1;
        walkerNomX[i] = _crowdPos.x;
        walkerNomY[i] = 0.06;
        walkerNomZ[i] = _crowdPos.z;
        walkerNomYaw[i] = baseYaw;
        walkerSwing[i] = isMoving ? _walkGait.legSwing * (seed.isElderly ? 0.65 : 0.78) : 0;
        walkerBob[i] = isMoving ? _walkGait.bob : 0;
        walkerHarwalah[i] = ramalActive ? 1 : 0;
      } else if (seed.arena === 'masa' || seed.arena === 'masa_upper') {
        const isUpper = seed.arena === 'masa_upper';
        if (isUpper && !showMasaOverhead) {
          walkerMovable[i] = 0;
          _crowdPos.set(-9999, -100, -9999);
          if (walkerLodState[i] !== 2) {
            writeWalkerParts(i, seed, -9999, -100, -9999, 0, 0, 0, false, 0, 2);
          }
          agentX[trackedCount] = -9999;
          agentY[trackedCount] = -100;
          agentZ[trackedCount] = -9999;
          agentR[trackedCount] = 0.01;
          trackedCount++;
          continue;
        }
        const MASA_CROWD_WALK_END = 0.84;
        const MASA_CROWD_SPEED_MULT = 0.30;

        const cycle = (_crowdSimTime * seed.speed * MASA_CROWD_SPEED_MULT + seed.phase) % 1;
        const isEvenHalf = cycle < 0.5;
        const halfT = isEvenHalf ? cycle * 2 : (cycle - 0.5) * 2;
        const evenLap = seed.evenLap ?? (seed.lap % 2 === 0 ? seed.lap : (seed.lap + 1) % 7);
        const oddLap = seed.oddLap ?? (seed.lap % 2 === 1 ? seed.lap : Math.min(5, seed.lap + 1));
        const ownerIdx = seed.parentSeedIndex >= 0 ? seed.parentSeedIndex : i;
        const nominalActiveLap = isEvenHalf ? evenLap : oddLap;
        const nominalNextLap = isEvenHalf ? oddLap : evenLap;
        const activeLap = isUpper
          ? nominalActiveLap
          : resolveEffectiveMasaLap(ownerIdx, nominalActiveLap, activeSaiIdx);
        const nextLap = isUpper
          ? nominalNextLap
          : resolveEffectiveMasaLap(ownerIdx, nominalNextLap, activeSaiIdx);

        if (!isUpper) {
          if (activeLap !== prevEffectiveMasaLap[i]) {
            walkerOffX[i] = 0;
            walkerOffZ[i] = 0;
            prevEffectiveMasaLap[i] = activeLap;
          }
          walkerEffectiveLap[i] = activeLap;
        }

        let childOff = seed.isChild && seed.parentSeedIndex >= 0 ? seed.childRadialOffset : 0;
        if (childOff !== 0 && !isUpper && activeSaiIdx >= 0 && (activeLap & 1) === (activeSaiIdx & 1)) {
          if ((activeLap & 1) === 0 && activeLap === activeSaiIdx - 2) {
            childOff = -Math.abs(childOff);
          } else if ((activeLap & 1) === 1 && activeLap === activeSaiIdx + 2) {
            childOff = -Math.abs(childOff);
          }
        }
        const safaX = (seed.safaStandX ?? masaX - 2.4) + childOff;
        const safaZ = seed.safaStandZ ?? 66.85;
        const marwahX = (seed.marwahStandX ?? masaX + 2.4) + childOff;
        const marwahZ = seed.marwahStandZ ?? -66.85;

        const startStandX = isEvenHalf ? safaX : marwahX;
        const startStandZ = isEvenHalf ? safaZ : marwahZ;
        const destStandX = isEvenHalf ? marwahX : safaX;
        const destStandZ = isEvenHalf ? marwahZ : safaZ;
        const activeHarwalah = !seed.isFemale && !seed.isElderly && !seed.isChild && activeLap <= 1;
        const nextHarwalah = !seed.isFemale && !seed.isElderly && !seed.isChild && nextLap <= 1;

        walkerGoingNorth[i] = isEvenHalf ? 1 : 0;

        if (halfT < MASA_CROWD_WALK_END) {
          const walkFrac = halfT / MASA_CROWD_WALK_END;
          const w0 = Math.min(0.988, walkFrac);
          const w1 = Math.min(1, w0 + 0.012);
          sampleMasaRoundTrip(walkFrac, activeLap, startStandX, startStandZ, destStandX, destStandZ, activeHarwalah, childOff, isUpper, _crowdPos);
          sampleMasaRoundTrip(w0, activeLap, startStandX, startStandZ, destStandX, destStandZ, activeHarwalah, childOff, isUpper, _masaTmpPos);
          sampleMasaRoundTrip(w1, activeLap, startStandX, startStandZ, destStandX, destStandZ, activeHarwalah, childOff, isUpper, _crowdNext);

          const nearSummit =
            walkFrac < MASA_CROWD_DEPART_BLEND || walkFrac > 1 - MASA_CROWD_ARRIVE_BLEND;
          const maxExtentZ = nearSummit ? 67.85 : MASA_RAMP_END_Z;
          walkerMaxExtentZ[i] = maxExtentZ;
          walkerSummitSnap[i] =
            walkFrac < 0.05
              ? 1 - walkFrac / 0.05
              : walkFrac > 0.94
                ? (walkFrac - 0.94) / 0.06
                : 0;

          resolveMasaCollisions(_crowdPos, isEvenHalf, maxExtentZ);
          const segDist = Math.hypot(_crowdNext.x - _masaTmpPos.x, _crowdNext.z - _masaTmpPos.z);
          const yaw = Math.atan2(_crowdNext.x - _masaTmpPos.x, _crowdNext.z - _masaTmpPos.z);
          const maleHarwalahLane = !seed.isFemale && !seed.isElderly && !seed.isChild && activeLap <= 1;
          const inGreenZone = _crowdPos.z >= 12.5 && _crowdPos.z <= 37.5;
          const harwalahActive = inGreenZone && maleHarwalahLane && !isUpper;
          // Smooth ramp across the green-marker boundaries (12.5..15.5m and 34.5..37.5m)
          const greenEdgeBlend =
            maleHarwalahLane && !isUpper
              ? smoothstep01(11.0, 14.5, _crowdPos.z) * (1 - smoothstep01(35.5, 39.0, _crowdPos.z))
              : 0;
          const dw = Math.max(0.002, w1 - w0);
          const walkFracRate = (seed.speed * MASA_CROWD_SPEED_MULT * 2) / MASA_CROWD_WALK_END;
          const speedMps = (segDist / dw) * walkFracRate;
          const stepLen = computeStepLength({
            harwalahBlend: greenEdgeBlend,
            isFemale: seed.isFemale,
            isChild: seed.isChild,
            heightScale: seed.heightScale,
          });
          if (isMoving) {
            walkerStridePhase[i] = (walkerStridePhase[i] + crowdSimDt * computeStrideFrequency(speedMps, stepLen)) % (Math.PI * 200);
          }
          evaluateCrowdWalkGait(
            walkerStridePhase[i],
            speedMps,
            {
              harwalahBlend: greenEdgeBlend,
              isFemale: seed.isFemale,
              isChild: seed.isChild,
              armSwingScale: seed.isFemale ? 0.72 : 1.0,
            },
            _walkGait
          );
          walkerMovable[i] = 1;
          walkerNomX[i] = _crowdPos.x;
          walkerNomY[i] = isUpper ? 7.36 : getMasaGroundHeightAt(_crowdPos.x, _crowdPos.z) + 0.01;
          walkerNomZ[i] = _crowdPos.z;
          walkerNomYaw[i] = yaw;
          walkerSwing[i] = isMoving ? _walkGait.legSwing * (seed.isElderly ? 0.62 : 0.76) : 0;
          walkerBob[i] = isMoving ? _walkGait.bob : 0;
          walkerHarwalah[i] = harwalahActive ? 1 : 0;
        } else {
          const stopT = THREE.MathUtils.clamp(
            (halfT - MASA_CROWD_WALK_END) / (1 - MASA_CROWD_WALK_END),
            0,
            1
          );
          sampleMasaRoundTrip(0.988, activeLap, startStandX, startStandZ, destStandX, destStandZ, activeHarwalah, childOff, isUpper, _masaTmpPos);
          const arriveYaw = Math.atan2(destStandX - _masaTmpPos.x, destStandZ - _masaTmpPos.z);
          sampleMasaRoundTrip(0.012, nextLap, destStandX, destStandZ, startStandX, startStandZ, nextHarwalah, childOff, isUpper, _crowdNext);
          const nextDepartYaw = Math.atan2(_crowdNext.x - destStandX, _crowdNext.z - destStandZ);
          const kaabaYaw = Math.atan2(-destStandX, -destStandZ);

          let standYaw = kaabaYaw;
          if (stopT < 0.18) {
            standYaw = lerpCrowdYaw(arriveYaw, kaabaYaw, smoothstep01(0, 0.18, stopT));
          } else if (stopT > 0.82) {
            standYaw = lerpCrowdYaw(kaabaYaw, nextDepartYaw, smoothstep01(0.82, 1.0, stopT));
          }

          const duaUp = smoothstep01(0.14, 0.26, stopT) * (1 - smoothstep01(0.76, 0.88, stopT));
          const duaWave = Math.sin(_crowdSimTime * 2.0 + seed.strideOffset) * 0.08 * duaUp;
          _pose.hasCustomPose = true;
          _pose.leanX = 0.03 * duaUp;
          _pose.headRx = -0.14 * duaUp + duaWave * 0.35;
          _pose.headRy = Math.sin(_crowdSimTime * 0.9 + seed.strideOffset) * 0.06 * duaUp;
          _pose.armLRx = -0.14 - 0.98 * duaUp + duaWave;
          _pose.armLRy = -0.20 * duaUp;
          _pose.armLRz = 0.06 + 0.08 * duaUp;
          _pose.armRRx = -0.14 - 0.98 * duaUp - duaWave * 0.6;
          _pose.armRRy = 0.20 * duaUp;
          _pose.armRRz = -0.06 - 0.08 * duaUp;

          const standY = isUpper ? 7.36 : getMasaGroundHeightAt(destStandX, destStandZ) + 0.01;
          const slopeZ = isUpper ? 0 : getMasaTerrainSlopeZ(destStandX, destStandZ);
          walkerMovable[i] = 0;
          walkerMaxExtentZ[i] = 67.85;
          walkerSummitSnap[i] = 1;
          _crowdPos.set(destStandX, standY, destStandZ);
          let standLod: 0 | 1 | 2 = 0;
          let standShowFace = true;
          if (hasFrustum) {
            _frustumSphere.center.set(destStandX, standY + 0.9, destStandZ);
            if (!frustum.intersectsSphere(_frustumSphere)) {
              standLod = 2;
            }
          }
          if (standLod !== 2 && hasCam) {
            const standDistSq =
              (destStandX - camX) * (destStandX - camX) +
              (standY - camY) * (standY - camY) +
              (destStandZ - camZ) * (destStandZ - camZ);
            if (standDistSq >= midDistSq) {
              standLod = 1;
              standShowFace = false;
            } else {
              standShowFace = standDistSq < FACE_DETAIL_DIST_SQ;
            }
          }
          if (
            standLod === 0 ||
            walkerLodState[i] !== standLod ||
            (standLod === 1 && (i + _frameCount) % effRemoteStride === 0)
          ) {
            writeWalkerParts(
              i,
              seed,
              destStandX,
              standY,
              destStandZ,
              standYaw,
              0,
              0,
              false,
              slopeZ,
              standLod,
              standShowFace
            );
          }
        }
      } else if (seed.arena === 'kaaba_static') {
        walkerMovable[i] = 0;
        const sim = _crowdSimTime * 1.8 + seed.strideOffset;
        const maxSide = seed.actionRole === 'black_stone_inner' ? 0.015 : 0.03;
        const sidestep = isMoving ? Math.sin(sim * 0.85) * maxSide : 0;
        const perpX = Math.cos(seed.baseYaw);
        const perpZ = -Math.sin(seed.baseYaw);
        const px = seed.baseX + perpX * sidestep;
        const pz = seed.baseZ + perpZ * sidestep;
        _crowdPos.set(px, seed.baseY, pz);

        _pose.hasCustomPose = true;
        if (seed.actionRole === 'black_stone_inner') {
          const reachWave = 0.5 + 0.5 * Math.sin(sim * 1.15);
          _pose.leanX = 0.22 + reachWave * 0.05;
          _pose.headRx = -0.06 + reachWave * 0.14;
          _pose.headRy = Math.sin(sim * 0.65) * 0.06;
          _pose.armRRx = -1.58 - reachWave * 0.1;
          _pose.armRRy = 0.1;
          _pose.armRRz = -0.04;
          _pose.armLRx = -1.48 - reachWave * 0.08;
          _pose.armLRy = -0.1;
          _pose.armLRz = 0.04;
        } else if (seed.actionRole === 'black_stone_queue') {
          const istilamCycle = Math.sin(sim * 1.05);
          _pose.leanX = 0.08 + Math.sin(sim * 0.85) * 0.03;
          _pose.headRx = -0.14 + Math.sin(sim * 1.1) * 0.05;
          _pose.headRy = Math.sin(sim * 0.65) * 0.1;
          _pose.armRRx = -0.95 + istilamCycle * 0.26;
          _pose.armRRy = 0.08;
          _pose.armRRz = -0.04;
          _pose.armLRx = -0.28 + Math.sin(sim * 0.9) * 0.08;
          _pose.armLRy = -0.08;
          _pose.armLRz = 0.08;
        } else {
          const isHatim = seed.baseZ < -4.5;
          const duaWave = Math.sin(sim * 0.95) * 0.025;
          _pose.leanX = (isHatim ? 0.16 : 0.18) + Math.sin(sim * 0.75) * 0.015;
          _pose.headRx = -0.18 + Math.sin(sim * 0.8) * 0.04;
          _pose.headRy = Math.sin(sim * 0.55) * 0.05;
          _pose.armLRx = (isHatim ? -1.4 : -1.52) + duaWave;
          _pose.armLRy = -0.08;
          _pose.armLRz = 0.04;
          _pose.armRRx = (isHatim ? -1.4 : -1.52) - duaWave * 0.8;
          _pose.armRRy = 0.08;
          _pose.armRRz = -0.04;
        }
        const footShuffle = isMoving ? Math.sin(sim * 1.6) * 0.04 : 0;
        const bob = isMoving ? Math.abs(Math.cos(sim * 1.6)) * 0.01 : 0;
        let kLod: 0 | 1 | 2 = 0;
        let kShowFace = true;
        if (hasFrustum) {
          _frustumSphere.center.set(px, seed.baseY + 0.9, pz);
          if (!frustum.intersectsSphere(_frustumSphere)) {
            kLod = 2;
          }
        }
        if (kLod !== 2 && hasCam) {
          const kDistSq =
            (px - camX) * (px - camX) +
            (seed.baseY - camY) * (seed.baseY - camY) +
            (pz - camZ) * (pz - camZ);
          if (kDistSq >= midDistSq) {
            kLod = 1;
            kShowFace = false;
          } else {
            kShowFace = kDistSq < FACE_DETAIL_DIST_SQ;
          }
        }
        if (
          kLod === 0 ||
          walkerLodState[i] !== kLod ||
          (kLod === 1 && (i + _frameCount) % effRemoteStride === 0)
        ) {
          writeWalkerParts(
            i,
            seed,
            px,
            seed.baseY,
            pz,
            seed.baseYaw,
            footShuffle,
            bob,
            false,
            0,
            kLod,
            kShowFace
          );
        }
      } else if (seed.arena === 'zamzam_drinker') {
        walkerMovable[i] = 0;
        const cycle = ((_crowdSimTime * 0.24 + seed.phase) % 1);
        const px = seed.baseX;
        const pz = seed.baseZ;
        _crowdPos.set(px, seed.baseY, pz);
        _pose.hasCustomPose = true;
        _pose.showCup = true;

        if (cycle < 0.28) {
          const u = Math.sin((cycle / 0.28) * Math.PI);
          _pose.leanX = 0.04 + u * 0.14;
          _pose.headRx = 0.18 * u;
          _pose.headRy = 0;
          _pose.armRRx = -0.78 - u * 0.34;
          _pose.armRRy = 0.06;
          _pose.armRRz = -0.06;
          _pose.armLRx = -0.22;
          _pose.armLRy = 0;
          _pose.armLRz = 0.08;
        } else if (cycle < 0.64) {
          const u = Math.sin(((cycle - 0.28) / 0.36) * Math.PI);
          _pose.leanX = -0.04 * u;
          _pose.headRx = -0.24 * u;
          _pose.headRy = 0;
          _pose.armRRx = -0.82 - u * 1.06;
          _pose.armRRy = 0.28 * u;
          _pose.armRRz = 0.06 * u;
          _pose.armLRx = -0.35 - u * 0.25;
          _pose.armLRy = -0.1;
          _pose.armLRz = 0.10;
        } else if (cycle < 0.86) {
          const u = Math.sin(((cycle - 0.64) / 0.22) * Math.PI);
          _pose.leanX = 0.02;
          _pose.headRx = -0.14 * u;
          _pose.headRy = Math.sin(_crowdSimTime * 1.4 + seed.strideOffset) * 0.1;
          _pose.armRRx = -0.72;
          _pose.armRRy = 0.08;
          _pose.armRRz = -0.05;
          _pose.armLRx = -0.35 - u * 0.78;
          _pose.armLRy = -0.18;
          _pose.armLRz = 0.12;
        } else {
          _pose.leanX = 0.02;
          _pose.headRx = 0;
          _pose.headRy = Math.sin(_crowdSimTime * 1.2 + seed.strideOffset) * 0.14;
          _pose.armRRx = -0.68;
          _pose.armRRy = 0.05;
          _pose.armRRz = -0.07;
          _pose.armLRx = -0.18;
          _pose.armLRy = 0;
          _pose.armLRz = 0.08;
        }
        const footShift = isMoving ? Math.sin(_crowdSimTime * 2.2 + seed.strideOffset) * 0.07 : 0;
        const bob = isMoving ? Math.abs(Math.cos(_crowdSimTime * 2.2 + seed.strideOffset)) * 0.016 : 0;
        let zLod: 0 | 1 | 2 = 0;
        let zShowFace = true;
        if (hasFrustum) {
          _frustumSphere.center.set(px, seed.baseY + 0.9, pz);
          if (!frustum.intersectsSphere(_frustumSphere)) {
            zLod = 2;
          }
        }
        if (zLod !== 2 && hasCam) {
          const zDistSq =
            (px - camX) * (px - camX) +
            (seed.baseY - camY) * (seed.baseY - camY) +
            (pz - camZ) * (pz - camZ);
          if (zDistSq >= midDistSq) {
            zLod = 1;
            zShowFace = false;
          } else {
            zShowFace = zDistSq < FACE_DETAIL_DIST_SQ;
          }
        }
        if (
          zLod === 0 ||
          walkerLodState[i] !== zLod ||
          (zLod === 1 && (i + _frameCount) % effRemoteStride === 0)
        ) {
          writeWalkerParts(
            i,
            seed,
            px,
            seed.baseY,
            pz,
            seed.baseYaw,
            footShift,
            bob,
            false,
            0,
            zLod,
            zShowFace
          );
        }
      } else if (seed.arena === 'plaza_walk' && seed.waypoints && seed.waypointDists && seed.totalPathDist) {
        const u = (_crowdSimTime * seed.speed + seed.phase) % 1;
        sampleWaypointLoop(seed.waypoints, seed.waypointDists, seed.totalPathDist, u, _crowdPos);
        sampleWaypointLoop(seed.waypoints, seed.waypointDists, seed.totalPathDist, (u + 0.015) % 1, _crowdNext);
        const dirDx = _crowdNext.x - _crowdPos.x;
        const dirDz = _crowdNext.z - _crowdPos.z;
        const dirLen = Math.hypot(dirDx, dirDz) || 1;
        if (seed.laneSpread !== 0) {
          const effectiveSpread = computeDoorwaySpread(
            _crowdPos.x,
            _crowdPos.z,
            seed.laneSpread,
            ctx.layout.doorways,
            0.48
          );
          const rightX = -dirDz / dirLen;
          const rightZ = dirDx / dirLen;
          _crowdPos.x += rightX * effectiveSpread;
          _crowdPos.z += rightZ * effectiveSpread;
          _crowdNext.x += rightX * effectiveSpread;
          _crowdNext.z += rightZ * effectiveSpread;
        }
        if (ctx.layout.colliders) {
          steerTowardsDoorwayIfBlocked(
            _crowdPos.x,
            _crowdPos.z,
            _crowdNext.x,
            _crowdNext.z,
            0.48,
            ctx.layout.colliders,
            ctx.layout.doorways,
            _haramSteerOut
          );
          _crowdNext.x = _haramSteerOut.x;
          _crowdNext.z = _haramSteerOut.z;
        }
        const prevX = walkerHasPrev[i] ? walkerPrevX[i] : _crowdPos.x;
        const prevZ = walkerHasPrev[i] ? walkerPrevZ[i] : _crowdPos.z;
        resolveSweptArchitectureStep(prevX, prevZ, _crowdPos.x, _crowdPos.z, 0.48, _haramSweepOut);
        _crowdPos.x = _haramSweepOut.x;
        _crowdPos.z = _haramSweepOut.z;
        const yaw = Math.atan2(_crowdNext.x - _crowdPos.x, _crowdNext.z - _crowdPos.z);
        const speedMps = seed.totalPathDist * seed.speed;
        const stepLen = computeStepLength({
          isFemale: seed.isFemale,
          isChild: seed.isChild,
          heightScale: seed.heightScale,
        });
        if (isMoving) {
          walkerStridePhase[i] = (walkerStridePhase[i] + crowdSimDt * computeStrideFrequency(speedMps, stepLen)) % (Math.PI * 200);
        }
        evaluateCrowdWalkGait(
          walkerStridePhase[i],
          speedMps,
          {
            isFemale: seed.isFemale,
            isChild: seed.isChild,
            armSwingScale: seed.isFemale ? 0.72 : 1.0,
          },
          _walkGait
        );
        walkerMovable[i] = 1;
        walkerNomX[i] = _crowdPos.x;
        walkerNomY[i] = getHaramGroundHeightAt(_crowdPos.x, _crowdPos.z);
        walkerNomZ[i] = _crowdPos.z;
        walkerNomYaw[i] = yaw;
        walkerSwing[i] = isMoving ? _walkGait.legSwing * (seed.isElderly ? 0.65 : 0.78) : 0;
        walkerBob[i] = isMoving ? _walkGait.bob : 0;
        walkerHarwalah[i] = 0;
      }

      if (walkerMovable[i] === 1) {
        const offDecay = isMoving ? Math.exp(-3.2 * Math.max(0.004, crowdSimDt)) : 1.0;
        agentX[trackedCount] = walkerNomX[i] + walkerOffX[i] * offDecay;
        agentY[trackedCount] = walkerNomY[i];
        agentZ[trackedCount] = walkerNomZ[i] + walkerOffZ[i] * offDecay;
        agentR[trackedCount] = seed.isChild ? 0.36 : seed.arena === 'plaza_walk' ? 0.48 : 0.46;
      } else {
        agentX[trackedCount] = _crowdPos.x;
        agentY[trackedCount] = _crowdPos.y;
        agentZ[trackedCount] = _crowdPos.z;
        agentR[trackedCount] = seed.isChild ? 0.36 : 0.46;
      }
      trackedCount++;
    }
    }

    if (
      !hideForLiveCong &&
      (restoredFromLiveCong || isMoving || _crowdSimTime !== _lastSeatedSimTime || viewChanged || _pausedSettledFrames <= 1)
    ) {
      for (let i = 0; i < totalSeated; i++) {
        const s = seatedSeeds[i];
        const seatCulled = densityPct < 100 && ((i * 41 + 7) % 100) >= densityPct;
        const seatTourExcluded = tourCrowdOnly && Math.hypot(s.x, s.z) >= 42.5;
        let seatLod: 0 | 1 | 2 =
          seatCulled || seatTourExcluded || (s.y > 5 && cutawayNow >= 2) ? 2 : 0;
        let seatShowFace = true;
        if (seatLod !== 2 && hasFrustum) {
          _frustumSphere.center.set(s.x, s.y + 0.65, s.z);
          if (!frustum.intersectsSphere(_frustumSphere)) {
            seatLod = 2;
          }
        }
        if (seatLod !== 2 && hasCam) {
          const sDistSq =
            (s.x - camX) * (s.x - camX) + (s.y - camY) * (s.y - camY) + (s.z - camZ) * (s.z - camZ);
          if (sDistSq >= midDistSq) {
            seatLod = 1;
            seatShowFace = false;
          } else {
            seatShowFace = sDistSq < FACE_DETAIL_DIST_SQ;
          }
        }
        if (
          seatLod === 0 ||
          seatLodState[i] !== seatLod ||
          (seatLod === 1 && (i + _frameCount) % (effRemoteStride * 2) === 0)
        ) {
          writeSeatedWorshipper(i, s, _crowdSimTime, seatLod, seatShowFace);
        }
      }
      _lastSeatedSimTime = _crowdSimTime;
      flushSeatedUpdates();
    }

    if (runWalkersAndGrid) {

    for (let w = 0; w < wheelchairAgents.length; w++) {
      const wc = wheelchairAgents[w];
      let wcYaw = 0;
      if (wc.arena === 'mataf') {
        const effWcLap =
          activeTawafIdx >= 0 && wc.lap === activeTawafIdx
            ? wc.lap === 5
              ? 4
              : 5
            : wc.lap;
        const t = (_crowdSimTime * wc.speed + wc.phase) % 1;
        sampleTawafPoint(effWcLap, t, _wcPos);
        sampleTawafPoint(effWcLap, (t + 0.015) % 1, _wcNext);
        wcYaw = Math.atan2(_wcNext.x - _wcPos.x, _wcNext.z - _wcPos.z);
        // Only detour wheelchairs around a STATIONARY player (never part in front of a moving player!)
        const wcHeroStationary =
          heroGroup.visible &&
          !(
            heroState.walking &&
            isMoving &&
            !heroState.praying &&
            !heroState.drinking &&
            !heroState.trimmingHair &&
            !heroState.raisingHands
          );
        const wcManualStationary =
          !heroGroup.visible && ctx.hero.manualWalkPlayer.active && !ctx.hero.manualWalkPlayer.moving;
        if (activeTawafIdx < 0 && (wcHeroStationary || wcManualStationary)) {
          const hwx = wcHeroStationary ? heroState.x + ctx.hero.avoidX : ctx.hero.manualWalkPlayer.x;
          const hwy = wcHeroStationary ? heroState.y : ctx.hero.manualWalkPlayer.y;
          const hwz = wcHeroStationary ? heroState.z + ctx.hero.avoidZ : ctx.hero.manualWalkPlayer.z;
          if (Math.abs(0.05 - hwy) < 2.2) {
            const wcHeroClear = (wcHeroStationary && isOverheadRitual ? 0.82 : 0.56) + 1.15;
            const dwx = _wcPos.x - hwx;
            const dwz = _wcPos.z - hwz;
            const dwDist = Math.hypot(dwx, dwz);
            if (dwDist < wcHeroClear + 2.35) {
              const arcT = 1 - smoothstep01(wcHeroClear, wcHeroClear + 2.35, dwDist);
              const smoothArc = arcT * arcT * (3 - 2 * arcT);
              const rWc = Math.hypot(_wcPos.x, _wcPos.z) || 1;
              const pushR = (wcHeroClear + 0.25) * smoothArc;
              _wcPos.x += (_wcPos.x / rWc) * pushR;
              _wcPos.z += (_wcPos.z / rWc) * pushR;
            }
          }
        }
        resolveMatafCollisions(_wcPos);
        if (activeTawafIdx >= 0) {
          const thetaWc = Math.atan2(_wcPos.z, _wcPos.x);
          const rActiveWc = getTawafRingRadius(activeTawafIdx, thetaWc);
          const rWcNow = Math.hypot(_wcPos.x, _wcPos.z) || 1;
          if (effWcLap < activeTawafIdx && rWcNow > rActiveWc - 1.25) {
            const s = (rActiveWc - 1.25) / rWcNow;
            _wcPos.x *= s;
            _wcPos.z *= s;
          } else if (effWcLap > activeTawafIdx && rWcNow < rActiveWc + 1.25) {
            const s = (rActiveWc + 1.25) / rWcNow;
            _wcPos.x *= s;
            _wcPos.z *= s;
          }
        }
        wc.group.position.set(_wcPos.x, 0.05, _wcPos.z);
        wc.group.rotation.y = wcYaw;
        if (isMoving) {
          wc.wheelAngle += 0.045 * crowdSpeedScale;
        }
      } else {
        const t = (_crowdSimTime * wc.speed + wc.phase) % 1;
        sampleMasaMobilityLoop(1.70, t, _wcPos);
        sampleMasaMobilityLoop(1.70, (t + 0.008) % 1, _wcNext);
        const wcDx = _wcNext.x - _wcPos.x;
        const wcDz = _wcNext.z - _wcPos.z;
        const wcDy = _wcNext.y - _wcPos.y;
        const wcHoriz = Math.hypot(wcDx, wcDz) || 1;
        wcYaw = Math.atan2(wcDx, wcDz);
        wc.group.position.set(_wcPos.x, _wcPos.y, _wcPos.z);
        wc.group.rotation.order = 'YXZ';
        wc.group.rotation.set(-Math.atan2(wcDy, wcHoriz), wcYaw, 0);
        if (isMoving) {
          wc.wheelAngle += 0.056 * crowdSpeedScale;
        }
      }

      const wcY = wc.arena === 'mataf' ? 0.05 : _wcPos.y;
      agentX[trackedCount] = _wcPos.x;
      agentY[trackedCount] = wcY;
      agentZ[trackedCount] = _wcPos.z;
      agentR[trackedCount] = 0.64;
      trackedCount++;
      if (wc.hasAttendant) {
        agentX[trackedCount] = _wcPos.x - Math.sin(wcYaw) * 0.78;
        agentY[trackedCount] = wcY;
        agentZ[trackedCount] = _wcPos.z - Math.cos(wcYaw) * 0.78;
        agentR[trackedCount] = 0.44;
        trackedCount++;
      }

      wc.wheelL.rotation.x = wc.wheelAngle;
      wc.wheelR.rotation.x = wc.wheelAngle;
      if (wc.hasAttendant && wc.attendantLegL && wc.attendantLegR) {
        const legS = isMoving ? Math.sin(_crowdSimTime * 5.0 + w) * 0.32 : 0;
        wc.attendantLegL.rotation.x = legS;
        wc.attendantLegR.rotation.x = -legS;
      } else if (!wc.hasAttendant) {
        const pump = isMoving ? Math.sin(_crowdSimTime * 4.5 + w) * 0.22 : 0;
        wc.armL.rotation.x = -0.58 + pump;
        wc.armR.rotation.x = -0.58 + pump;
      }
    }

    for (let c = 0; c < electricCartAgents.length; c++) {
      const cart = electricCartAgents[c];
      const t = (_crowdSimTime * cart.speed + cart.phase) % 1;
      sampleMasaMobilityLoop(cart.laneHalfOffset, t, _wcPos);
      sampleMasaMobilityLoop(cart.laneHalfOffset, (t + 0.008) % 1, _wcNext);
      const cartDx = _wcNext.x - _wcPos.x;
      const cartDz = _wcNext.z - _wcPos.z;
      const cartDy = _wcNext.y - _wcPos.y;
      const cartHoriz = Math.hypot(cartDx, cartDz) || 1;
      const cartYaw = Math.atan2(cartDx, cartDz);
      cart.group.position.set(_wcPos.x, _wcPos.y, _wcPos.z);
      cart.group.rotation.order = 'YXZ';
      cart.group.rotation.set(-Math.atan2(cartDy, cartHoriz), cartYaw, 0);
      if (isMoving) {
        cart.wheelAngle += 0.11 * crowdSpeedScale;
      }
      for (let wi = 0; wi < cart.wheels.length; wi++) {
        cart.wheels[wi].rotation.x = cart.wheelAngle;
      }

      agentX[trackedCount] = _wcPos.x;
      agentY[trackedCount] = _wcPos.y;
      agentZ[trackedCount] = _wcPos.z;
      agentR[trackedCount] = 0.95;
      trackedCount++;
    }

    totalDynamicCount = trackedCount;
    for (let sIdx = 0; sIdx < totalSeated; sIdx++) {
      if (densityPct < 100 && ((sIdx * 41 + 7) % 100) >= densityPct) continue;
      const sw = seatedSeeds[sIdx];
      if (tourCrowdOnly && Math.hypot(sw.x, sw.z) >= 42.5) continue;
      agentX[trackedCount] = sw.x;
      agentY[trackedCount] = sw.y;
      agentZ[trackedCount] = sw.z;
      agentR[trackedCount] = sw.kind === 'sleep' ? 1.15 : 0.52;
      trackedCount++;
    }

    const isMaqamPrayer = ritualMode === 'maqam-prayer' || ritualMode === 'haram_maqam';
    const isZamzamAfterMaqam = ritualMode === 'zamzam' || ritualMode === 'haram_zamzam';
    const showMaqamWorshippers = isMaqamPrayer || isZamzamAfterMaqam;
    const mp = isMaqamPrayer
      ? THREE.MathUtils.clamp(ritualProgress, 0, 1)
      : isZamzamAfterMaqam
        ? 1.0 + THREE.MathUtils.clamp(ritualProgress, 0, 1) * (24 / 34)
        : 0;

    for (let m = 0; m < maqamWorshippers.length; m++) {
      const mw = maqamWorshippers[m];
      if (!showMaqamWorshippers) {
        mw.rig.root.visible = false;
        continue;
      }

      let wVisible = true;
      let wx = mw.spotX;
      let wz = mw.spotZ;
      let wyaw = mw.qiblaYaw;
      let wWalking = false;
      let wPraying = false;
      let wSittingDhikr = false;
      let wPrayPhase = 0;

      if (mw.role === 'cycle') {
        const cyclePos = (mw.initPrayPhase + mp / mw.prayDuration) % 1;
        if (cyclePos < 0.84) {
          wPraying = true;
          wPrayPhase = (cyclePos / 0.84) * 0.9695;
        } else if (cyclePos < 0.96) {
          wSittingDhikr = true;
        } else {
          // Smooth stand-up readiness right before next Rak'ah Takbir
          wSittingDhikr = false;
        }
      } else if (mw.role === 'starting') {
        if (mp < mw.tStart) {
          wSittingDhikr = true;
        } else {
          const elapsedSinceStart = mp - mw.tStart;
          const dur = mw.prayDuration;
          const modSinceStart = elapsedSinceStart % (dur + 0.16);
          if (modSinceStart < dur) {
            wPraying = true;
            wPrayPhase = (modSinceStart / dur) * 0.9695;
          } else if (modSinceStart < dur + 0.12) {
            wSittingDhikr = true;
          } else {
            wSittingDhikr = false;
          }
        }
      } else if (mw.role === 'finishing') {
        const dhikrEnd = Math.min(mw.tTurn - 0.04, mw.tStart + 0.05);
        if (mp < mw.tStart) {
          wPraying = true;
          wPrayPhase = THREE.MathUtils.clamp(
            mw.initPrayPhase + (mp / Math.max(0.01, mw.tStart)) * (0.9695 - mw.initPrayPhase),
            0,
            0.9695
          );
        } else if (mp < dhikrEnd) {
          wSittingDhikr = true;
        } else if (mp < mw.tTurn) {
          const turnT = THREE.MathUtils.smoothstep(mp, dhikrEnd, mw.tTurn);
          const p0 = mw.waypoints[0];
          const p1 = mw.waypoints[1];
          const exitYaw = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]);
          wyaw = lerpCrowdYaw(mw.qiblaYaw, exitYaw, turnT);
        } else if (mp <= mw.tMoveEnd) {
          const walkU = (mp - mw.tTurn) / Math.max(0.01, mw.tMoveEnd - mw.tTurn);
          sampleMaqamPath(mw.waypoints, mw.segCumDist, mw.totalPathDist, walkU, _maqamPose);
          wx = _maqamPose.x;
          wz = _maqamPose.z;
          wyaw = _maqamPose.yaw;
          wWalking = tourPlaying;
        } else {
          // Continue walking past the exterior gate; ONLY hide once outside Haram walls AND outside camera view
          const n = mw.waypoints.length;
          const prevPt = mw.waypoints[n - 2];
          const endPt = mw.waypoints[n - 1];
          const edx = endPt[0] - prevPt[0];
          const edz = endPt[1] - prevPt[1];
          const edLen = Math.hypot(edx, edz) || 1;
          const extraDist = (mp - mw.tMoveEnd) * 32.0;
          wx = endPt[0] + (edx / edLen) * extraDist;
          wz = endPt[1] + (edz / edLen) * extraDist;
          wyaw = Math.atan2(edx, edz);
          wWalking = tourPlaying;
          const wyChk = getHaramGroundHeightAt(wx, wz);
          const insideWalls = isInsideHaramInterior(wx, wz);
          let inCameraView = true;
          if (frustum) {
            _maqamSphere.center.set(wx, wyChk + 0.9, wz);
            inCameraView = frustum.intersectsSphere(_maqamSphere);
          }
          if (!insideWalls && !inCameraView) {
            wVisible = false;
          }
        }
      } else {
        if (mp < mw.tStart) {
          const walkU = mp / Math.max(0.01, mw.tStart);
          sampleMaqamPath(mw.waypoints, mw.segCumDist, mw.totalPathDist, walkU, _maqamPose);
          wx = _maqamPose.x;
          wz = _maqamPose.z;
          wyaw = _maqamPose.yaw;
          wWalking = tourPlaying;
        } else if (mp < mw.tTurn) {
          const n = mw.waypoints.length;
          const prevPt = mw.waypoints[n - 2];
          const endPt = mw.waypoints[n - 1];
          const arrivalYaw = Math.atan2(endPt[0] - prevPt[0], endPt[1] - prevPt[1]);
          const turnT = THREE.MathUtils.smoothstep(mp, mw.tStart, mw.tTurn);
          wyaw = lerpCrowdYaw(arrivalYaw, mw.qiblaYaw, turnT);
        } else {
          const elapsedSinceStart = mp - mw.tTurn;
          const dur = mw.prayDuration;
          const modSinceStart = elapsedSinceStart % (dur + 0.16);
          if (modSinceStart < dur) {
            wPraying = true;
            wPrayPhase = (modSinceStart / dur) * 0.9695;
          } else if (modSinceStart < dur + 0.12) {
            wSittingDhikr = true;
          } else {
            wSittingDhikr = false;
          }
        }
      }

      mw.rig.root.visible = wVisible;
      if (!wVisible) continue;

      const wy = getHaramGroundHeightAt(wx, wz);
      mw.rig.root.position.set(wx, wy, wz);
      mw.rig.root.rotation.y = wyaw;

      const maqamSyncMode = ctx.crowd.prayerSyncMode ?? 'individual';
      const isMaqamCong = maqamSyncMode === 'congregational';
      _maqamAnimInput.visible = true;
      _maqamAnimInput.walking = wWalking;
      _maqamAnimInput.praying = wPraying;
      _maqamAnimInput.prayRakahs = isMaqamCong ? 4 : 2;
      _maqamAnimInput.prayPhase =
        wPraying && isMaqamCong
          ? computeCrowdPrayerPhase(elapsed, mw.initPrayPhase, 68, 'congregational') * 0.9695
          : wPrayPhase;
      _maqamAnimInput.sittingDhikr = wSittingDhikr;
      _maqamAnimInput.wearingRegularClothes = mw.regularClothes;
      _maqamAnimInput.barefoot = true;
      _maqamAnimInput.maleOutfit = mw.maleOutfit;
      _maqamAnimInput.maleHeadgear = mw.maleHeadgear;
      _maqamAnimInput.femaleStyle = mw.femaleStyle;
      _maqamAnimInput.facialHair = mw.facialHair;
      _maqamAnimInput.characterType = mw.charType;
      _maqamAnimInput.walkSpeedScale = 0.88;
      mw.rig.updateAnimation(_maqamAnimInput, elapsed + m * 0.73, isOverheadRitual);

      if (trackedCount < maxTrackedAgents) {
        agentX[trackedCount] = wx;
        agentY[trackedCount] = wy;
        agentZ[trackedCount] = wz;
        agentR[trackedCount] = wPraying ? 0.62 : 0.48;
        trackedCount++;
      }
    }

    // Unified Player Obstacle State:
    // - Stationary player (standing, praying, dua, sitting, drinking, paused, idle) -> Static Obstacle (NPCs glide smoothly around early)
    // - Moving player (walking/Tawaf/Sa'i/manual walk) -> NPCs ahead & beside DO NOT scatter or part!
    const heroIsActuallyMoving = Boolean(
      heroGroup.visible &&
        heroState.walking &&
        isMoving &&
        !heroState.praying &&
        !heroState.drinking &&
        !heroState.trimmingHair &&
        !heroState.raisingHands
    );
    if (heroGroup.visible) {
      _activePlayerObstacle.active = true;
      _activePlayerObstacle.moving = heroIsActuallyMoving;
      _activePlayerObstacle.x = heroState.x + ctx.hero.avoidX;
      _activePlayerObstacle.y = heroState.y;
      _activePlayerObstacle.z = heroState.z + ctx.hero.avoidZ;
      _activePlayerObstacle.yaw = ctx.hero.visualYaw;
      _activePlayerObstacle.radius = isOverheadRitual ? 0.82 : 0.54;
    } else if (ctx.hero.manualWalkPlayer.active) {
      _activePlayerObstacle.active = true;
      _activePlayerObstacle.moving = ctx.hero.manualWalkPlayer.moving;
      _activePlayerObstacle.x = ctx.hero.manualWalkPlayer.x;
      _activePlayerObstacle.y = ctx.hero.manualWalkPlayer.y;
      _activePlayerObstacle.z = ctx.hero.manualWalkPlayer.z;
      _activePlayerObstacle.yaw = ctx.hero.manualWalkPlayer.yaw;
      _activePlayerObstacle.radius = ctx.hero.manualWalkPlayer.radius;
    } else {
      _activePlayerObstacle.active = false;
      _activePlayerObstacle.moving = false;
    }

    const heroActiveForCrowd = _activePlayerObstacle.active;
    const heroCrowdX = _activePlayerObstacle.x;
    const heroCrowdZ = _activePlayerObstacle.z;

    const getDetourMode = (seed: (typeof walkingSeeds)[number]): NpcDetourMode => {
      if (seed.arena === 'mataf' || seed.arena === 'mataf_inner') return 'mataf_radial';
      if (seed.arena === 'masa' || seed.arena === 'masa_upper') return 'masa_corridor';
      return 'heading_lateral';
    };

    const isNpcHeroIsolated = (arena: (typeof walkingSeeds)[number]['arena']): boolean =>
      (activeTawafIdx >= 0 && (arena === 'mataf' || arena === 'mataf_inner')) ||
      (activeSaiIdx >= 0 && arena === 'masa');

    // Proactive smooth detour pass: only detours around a STATIONARY player (never in cleared Tawaf/Sa'i arenas)
    if (heroActiveForCrowd) {
      for (let i = 0; i < totalWalkers; i++) {
        if (walkerMovable[i] === 0) continue;
        const seed = walkingSeeds[i];
        if (isNpcHeroIsolated(seed.arena)) continue;
        applyNpcAvoidStaticPlayer(
          i,
          agentX[i],
          agentZ[i],
          walkerNomX[i],
          walkerNomZ[i],
          agentY[i],
          walkerNomYaw[i],
          agentR[i],
          getDetourMode(seed),
          _activePlayerObstacle,
          true,
          _detourOut
        );
        agentX[i] = _detourOut.x;
        agentZ[i] = _detourOut.z;
      }
    }

    const activeGridCount = Math.min(trackedCount, crowdGridNext.length);
    const SEP_ITERS = 3;
    for (let iter = 0; iter < SEP_ITERS; iter++) {
      crowdGridHead.fill(-1);
      for (let k = 0; k < activeGridCount; k++) {
        const ax = agentX[k];
        if (ax < -9000) continue;
        const cx = Math.floor(ax / CROWD_GRID_CELL);
        const cz = Math.floor(agentZ[k] / CROWD_GRID_CELL);
        const bucket = ((cx * 73856093) ^ (cz * 19349663)) & 2047;
        crowdGridNext[k] = crowdGridHead[bucket];
        crowdGridHead[bucket] = k;
      }

      for (let i = 0; i < totalWalkers; i++) {
        if (walkerMovable[i] === 0) continue;
        let x = agentX[i];
        let z = agentZ[i];
        const yi = agentY[i];
        const seed = walkingSeeds[i];
        if (hasCam) {
          const cdx = x - camX;
          const cdz = z - camZ;
          const nearHero =
            heroActiveForCrowd &&
            !isNpcHeroIsolated(seed.arena) &&
            Math.abs(x - heroCrowdX) < 6.0 &&
            Math.abs(z - heroCrowdZ) < 6.0;
          if (!nearHero && cdx * cdx + cdz * cdz > gridCutoffSq) continue;
        }
        const ri = agentR[i];
        const cx = Math.floor(x / CROWD_GRID_CELL);
        const cz = Math.floor(z / CROWD_GRID_CELL);

        for (let ox = -1; ox <= 1; ox++) {
          for (let oz = -1; oz <= 1; oz++) {
            const bucket = (((cx + ox) * 73856093) ^ ((cz + oz) * 19349663)) & 2047;
            let j = crowdGridHead[bucket];
            while (j >= 0) {
              if (j !== i && Math.abs(yi - agentY[j]) <= 2.1) {
                const dx = x - agentX[j];
                const dz = z - agentZ[j];
                const minSep = ri + agentR[j] + 0.18;
                if (Math.abs(dx) < minSep && Math.abs(dz) < minSep) {
                  const dSq = dx * dx + dz * dz;
                  if (dSq < minSep * minSep) {
                    const dist = Math.sqrt(dSq);
                    let ux = 1;
                    let uz = 0;
                    if (dist > 1e-4) {
                      ux = dx / dist;
                      uz = dz / dist;
                    } else {
                      const angFallback = (i * 1.618) % (Math.PI * 2);
                      ux = Math.cos(angFallback);
                      uz = Math.sin(angFallback);
                    }
                    const otherMovable = j < totalWalkers && walkerMovable[j] === 1;
                    const push = (minSep - dist) * (otherMovable ? 0.56 : 0.98);
                    x += ux * push;
                    z += uz * push;
                  }
                }
              }
              j = crowdGridNext[j];
            }
          }
        }

        if (seed.arena === 'plaza_walk') {
          const prevSepX = walkerHasPrev[i] ? walkerPrevX[i] : walkerNomX[i];
          const prevSepZ = walkerHasPrev[i] ? walkerPrevZ[i] : walkerNomZ[i];
          resolveSweptArchitectureStep(prevSepX, prevSepZ, x, z, 0.48, _haramSweepOut);
          x = _haramSweepOut.x;
          z = _haramSweepOut.z;
        } else if (seed.arena === 'mataf' || seed.arena === 'mataf_inner') {
          _sepPos.set(x, 0, z);
          resolveMatafCollisions(_sepPos);
          x = _sepPos.x;
          z = _sepPos.z;
        } else if (seed.arena === 'masa' || seed.arena === 'masa_upper') {
          _sepPos.set(x, 0, z);
          resolveMasaCollisions(
            _sepPos,
            walkerGoingNorth[i] === 1,
            walkerMaxExtentZ[i] || MASA_RAMP_END_Z
          );
          x = _sepPos.x;
          z = _sepPos.z;
        }

        // Hard immovable exclusion circle ONLY when player is STATIONARY (never in cleared Tawaf/Sa'i arenas)
        if (heroActiveForCrowd && !_activePlayerObstacle.moving && !isNpcHeroIsolated(seed.arena)) {
          applyNpcAvoidStaticPlayer(
            i,
            x,
            z,
            walkerNomX[i],
            walkerNomZ[i],
            yi,
            walkerNomYaw[i],
            ri,
            getDetourMode(seed),
            _activePlayerObstacle,
            false,
            _detourOut
          );
          x = _detourOut.x;
          z = _detourOut.z;
        }

        if (isNpcHeroIsolated(seed.arena)) {
          clampPointOutOfActiveLane(
            seed.arena,
            walkerEffectiveLap[i],
            x,
            z,
            activeTawafIdx,
            activeSaiIdx,
            _laneClampOut
          );
          x = _laneClampOut.x;
          z = _laneClampOut.z;
        }

        agentX[i] = x;
        agentZ[i] = z;
      }
    }

    _pose.hasCustomPose = false;
    _pose.showCup = false;
    for (let i = 0; i < totalWalkers; i++) {
      if (walkerMovable[i] === 0) continue;
      const seed = walkingSeeds[i];
      const snapT = seed.arena === 'masa' || seed.arena === 'masa_upper' ? walkerSummitSnap[i] : 0;
      let fx = snapT > 0 ? THREE.MathUtils.lerp(agentX[i], walkerNomX[i], snapT) : agentX[i];
      let fz = snapT > 0 ? THREE.MathUtils.lerp(agentZ[i], walkerNomZ[i], snapT) : agentZ[i];
      if (heroActiveForCrowd && !_activePlayerObstacle.moving && !isNpcHeroIsolated(seed.arena)) {
        applyNpcAvoidStaticPlayer(
          i,
          fx,
          fz,
          walkerNomX[i],
          walkerNomZ[i],
          agentY[i],
          walkerNomYaw[i],
          agentR[i],
          getDetourMode(seed),
          _activePlayerObstacle,
          false,
          _detourOut
        );
        fx = _detourOut.x;
        fz = _detourOut.z;
      }
      if (seed.arena === 'plaza_walk') {
        const prevFinX = walkerHasPrev[i] ? walkerPrevX[i] : walkerNomX[i];
        const prevFinZ = walkerHasPrev[i] ? walkerPrevZ[i] : walkerNomZ[i];
        resolveSweptArchitectureStep(prevFinX, prevFinZ, fx, fz, 0.48, _haramSweepOut);
        fx = _haramSweepOut.x;
        fz = _haramSweepOut.z;
        walkerPrevX[i] = fx;
        walkerPrevZ[i] = fz;
        walkerHasPrev[i] = 1;
      }
      if (isNpcHeroIsolated(seed.arena)) {
        clampPointOutOfActiveLane(
          seed.arena,
          walkerEffectiveLap[i],
          fx,
          fz,
          activeTawafIdx,
          activeSaiIdx,
          _laneClampOut
        );
        fx = _laneClampOut.x;
        fz = _laneClampOut.z;
      }
      agentX[i] = fx;
      agentZ[i] = fz;
      walkerOffX[i] = THREE.MathUtils.clamp(fx - walkerNomX[i], -3.6, 3.6);
      walkerOffZ[i] = THREE.MathUtils.clamp(fz - walkerNomZ[i], -3.6, 3.6);
      const isMasaGround = seed.arena === 'masa';
      const finalY = isMasaGround
        ? getMasaGroundHeightAt(fx, fz) + 0.01
        : seed.arena === 'plaza_walk'
          ? getHaramGroundHeightAt(fx, fz)
          : walkerNomY[i];
      const slopeZ = isMasaGround ? getMasaTerrainSlopeZ(fx, fz) : 0;
      let wLod: 0 | 1 | 2 = 0;
      let wShowFace = true;
      if (hasFrustum) {
        _frustumSphere.center.set(fx, finalY + 0.9, fz);
        if (!frustum.intersectsSphere(_frustumSphere)) {
          wLod = 2;
        }
      }
      if (wLod !== 2 && hasCam) {
        const wDistSq =
          (fx - camX) * (fx - camX) + (finalY - camY) * (finalY - camY) + (fz - camZ) * (fz - camZ);
        if (wDistSq >= midDistSq) {
          wLod = 1;
          wShowFace = false;
        } else {
          wShowFace = wDistSq < FACE_DETAIL_DIST_SQ;
        }
      }
      if (
        wLod === 0 ||
        walkerLodState[i] !== wLod ||
        activeLaneChanged ||
        (wLod === 1 && (i + _frameCount) % effRemoteStride === 0)
      ) {
        writeWalkerParts(
          i,
          seed,
          fx,
          finalY,
          fz,
          walkerNomYaw[i],
          walkerSwing[i],
          walkerBob[i],
          walkerHarwalah[i] === 1,
          slopeZ,
          wLod,
          wShowFace
        );
      }
    }

    flushWalkerUpdates();
    _lastTrackedCount = trackedCount;
    } else if (hideForLiveCong) {
      for (let m = 0; m < maqamWorshippers.length; m++) {
        maqamWorshippers[m].rig.root.visible = false;
      }
    }

    _prevCamX = camX;
    _prevCamY = camY;
    _prevCamZ = camZ;
    _prevP0nx = p0nx;
    _prevP0nz = p0nz;
    _prevP0c = p0c;
    _prevCutaway = cutawayNow;
    _prevTourCrowdOnly = tourCrowdOnly;
    _prevMidDistSq = midDistSq;
    _prevDensityPct = densityPct;
    _prevUmrahDensityPct = umrahDensityPct;
    _prevHeroX = heroState.x;
    _prevHeroZ = heroState.z;
    _prevHeroVisible = heroState.visible;
    _lastShowMasaOverhead = showMasaOverhead;
    _prevRitualMode = ritualMode;
    _prevRitualProgress = ritualProgress;
    _prevActiveTawafIdx = activeTawafIdx;
    _prevActiveSaiIdx = activeSaiIdx;
    void totalDynamicCount;

    if (heroGroup.visible) {
      const heroScale = isOverheadRitual ? 1.85 : 1;
      heroRig.halo.visible = isOverheadRitual && (tawaf7Group.visible || sai7Group.visible);

      const stepDt = Math.max(0.001, Math.min(frameDt || 0.016, 0.05));
      const heroBodyR = isOverheadRitual ? 0.62 : 0.42;
      const steering = ctx.hero.steering;
      if (
        Math.hypot(
          heroState.x + ctx.hero.avoidX - ctx.hero.worldPrevX,
          heroState.z + ctx.hero.avoidZ - ctx.hero.worldPrevZ
        ) > 10.0
      ) {
        ctx.hero.avoidX = 0;
        ctx.hero.avoidZ = 0;
        resetPlayerSteeringState(steering);
      }

      _agentView.count = _lastTrackedCount > 0 ? _lastTrackedCount : trackedCount;
      _agentView.yTolerance = 2.25;

      const lockHeroToClearedLane = activeTawafIdx >= 0 || activeSaiIdx >= 0;

      if (heroState.walking) {
        if (lockHeroToClearedLane) {
          // Active Tawaf/Sa'i lane is cleared: lock hero strictly on nominal path & heading with zero lateral lean/swerve toward adjacent lanes
          ctx.hero.avoidX = 0;
          ctx.hero.avoidZ = 0;
          resetPlayerSteeringState(steering);

          const hx = heroState.x;
          const hz = heroState.z;
          let yawErr = heroState.yaw - ctx.hero.visualYaw;
          while (yawErr > Math.PI) yawErr -= Math.PI * 2;
          while (yawErr < -Math.PI) yawErr += Math.PI * 2;
          ctx.hero.visualYaw += yawErr * (1 - Math.exp(-8.5 * stepDt));

          heroRig.updateAnimation(heroState, elapsed, isOverheadRitual);
          updateHeroGroundAndHalo(hx, hz, heroState.y, ctx.hero.visualYaw, heroScale);
          ctx.hero.worldPrevX = hx;
          ctx.hero.worldPrevZ = hz;
        } else {
          // Taper near ritual endpoints (Safa/Marwah summits & Black Stone entry alignment)
          let taper = 1;
          if (heroState.x >= masaX - 4.0 && heroState.z >= 60.0) {
            taper *= 1 - smoothstep01(60.0, MASA_SUMMIT_STAND_Z, heroState.z);
          }
          let bsRelaxBoost = 0;
          if (isEnteringBlackStone && distToBsEntry < 10.5) {
            const bsTaper = smoothstep01(1.8, 10.5, distToBsEntry);
            taper *= bsTaper;
            bsRelaxBoost = 1 - bsTaper;
          }

          // Gentle environmental side bias (favor outward radial ring near Kaaba, stay inside Masa lane)
          let sideBias = 0;
          const rFromKaaba = Math.hypot(heroState.x, heroState.z);
          if (rFromKaaba < 15.5 && heroState.x < 30) {
            // In CCW Tawaf, Kaaba is on the left (-rightX), so positive bias favors steering outward (right)
            sideBias = 0.36;
          } else if (heroState.x >= masaX - 15.0 && heroState.x <= masaX + 15.0) {
            const laneDx = heroState.x - masaX;
            const goingNorth = Math.cos(heroState.yaw) < 0;
            if (Math.abs(laneDx) > 8.5) {
              sideBias = (laneDx > 0 ? -0.32 : 0.32) * (goingNorth ? -1 : 1);
            }
          }

          steering.offsetX = ctx.hero.avoidX;
          steering.offsetZ = ctx.hero.avoidZ;
          computeForwardConeSteering(steering, _agentView, {
            nomX: heroState.x,
            nomY: heroState.y,
            nomZ: heroState.z,
            yaw: heroState.yaw,
            bodyRadius: heroBodyR,
            dt: stepDt,
            detectionRange: 2.4,
            coneCosHalf: COS_45_DEG,
            maxOffset: isOverheadRitual ? 1.85 : 1.55,
            taper,
            relaxBoost: bsRelaxBoost,
            sideBias,
            minSpeedFactor: 0.34,
            steerLambda: 4.6,
            returnLambda: 2.2,
            maxLateralSpeed: 2.25 * Math.max(0.75, Math.min(2.2, tourSpeed)),
          });

          let hx = heroState.x + steering.offsetX;
          let hz = heroState.z + steering.offsetZ;

          // Hard non-penetration clamp against ALL active agents (both static & moving NPCs, wheelchairs, carts!)
          resolvePlayerAgentNonPenetration(
            hx,
            heroState.y,
            hz,
            heroBodyR,
            heroState.yaw,
            steering.preferredSide,
            _agentView,
            _nonPenOut,
            0.14,
            2
          );
          hx = _nonPenOut.x;
          hz = _nonPenOut.z;

          resolveSweptArchitectureStep(
            ctx.hero.worldPrevX,
            ctx.hero.worldPrevZ,
            hx,
            hz,
            heroBodyR + 0.26,
            _heroSweepOut
          );
          hx = _heroSweepOut.x;
          hz = _heroSweepOut.z;

          // Re-smooth tiny residual push delta so camera never micro-jitters when grazing two pilgrims
          const targetAvoidX = THREE.MathUtils.clamp(hx - heroState.x, -2.35, 2.35);
          const targetAvoidZ = THREE.MathUtils.clamp(hz - heroState.z, -2.35, 2.35);
          ctx.hero.avoidX = targetAvoidX;
          ctx.hero.avoidZ = targetAvoidZ;
          steering.offsetX = targetAvoidX;
          steering.offsetZ = targetAvoidZ;

          const moveDx = hx - ctx.hero.worldPrevX;
          const moveDz = hz - ctx.hero.worldPrevZ;
          const moveDist = Math.hypot(moveDx, moveDz);
          let targetYaw = heroState.yaw;
          if (moveDist > 0.012 && moveDist < 1.5) {
            const moveYaw = Math.atan2(moveDx, moveDz);
            let deltaYaw = moveYaw - heroState.yaw;
            while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
            while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
            targetYaw = heroState.yaw + THREE.MathUtils.clamp(deltaYaw, -0.28, 0.28);
          }
          let yawErr = targetYaw - ctx.hero.visualYaw;
          while (yawErr > Math.PI) yawErr -= Math.PI * 2;
          while (yawErr < -Math.PI) yawErr += Math.PI * 2;
          ctx.hero.visualYaw += yawErr * (1 - Math.exp(-4.4 * stepDt));

          // Match hero leg cadence to crowd throttle factor so feet never slide when slowing in dense crowds
          const origWalkScale = heroState.walkSpeedScale;
          heroState.walkSpeedScale =
            (origWalkScale ?? 1) * THREE.MathUtils.lerp(0.52, 1.0, steering.speedFactor);
          heroRig.updateAnimation(heroState, elapsed, isOverheadRitual);
          heroState.walkSpeedScale = origWalkScale;

          updateHeroGroundAndHalo(hx, hz, heroState.y, ctx.hero.visualYaw, heroScale);
          ctx.hero.worldPrevX = hx;
          ctx.hero.worldPrevZ = hz;
        }
      } else {
        // Stationary hero: recover speedFactor smoothly and gently settle offset without stepping into any agent
        let hx = heroState.x;
        let hz = heroState.z;
        if (lockHeroToClearedLane) {
          ctx.hero.avoidX = 0;
          ctx.hero.avoidZ = 0;
          resetPlayerSteeringState(steering);
        } else {
          steering.speedFactor += (1 - steering.speedFactor) * (1 - Math.exp(-3.2 * stepDt));
          steering.preferredSide = 0;
          steering.clearTimer = 0;

          const relaxAlpha = 1 - Math.exp(-2.6 * stepDt);
          let dAvoidX = -ctx.hero.avoidX * relaxAlpha;
          let dAvoidZ = -ctx.hero.avoidZ * relaxAlpha;
          const dAvoidLen = Math.hypot(dAvoidX, dAvoidZ);
          const maxRelaxStep = 1.15 * Math.max(0.4, tourSpeed) * stepDt;
          if (dAvoidLen > maxRelaxStep && dAvoidLen > 1e-5) {
            const s = maxRelaxStep / dAvoidLen;
            dAvoidX *= s;
            dAvoidZ *= s;
          }
          const candX = heroState.x + ctx.hero.avoidX + dAvoidX;
          const candZ = heroState.z + ctx.hero.avoidZ + dAvoidZ;
          resolveSweptArchitectureStep(
            ctx.hero.worldPrevX,
            ctx.hero.worldPrevZ,
            candX,
            candZ,
            heroBodyR + 0.26,
            _heroSweepOut
          );
          hx = _heroSweepOut.x;
          hz = _heroSweepOut.z;
          ctx.hero.avoidX = hx - heroState.x;
          ctx.hero.avoidZ = hz - heroState.z;
          steering.offsetX = ctx.hero.avoidX;
          steering.offsetZ = ctx.hero.avoidZ;
        }

        let yawErr = heroState.yaw - ctx.hero.visualYaw;
        while (yawErr > Math.PI) yawErr -= Math.PI * 2;
        while (yawErr < -Math.PI) yawErr += Math.PI * 2;
        ctx.hero.visualYaw += yawErr * (1 - Math.exp(-6.5 * stepDt));

        heroRig.updateAnimation(heroState, elapsed, isOverheadRitual);
        updateHeroGroundAndHalo(hx, hz, heroState.y, ctx.hero.visualYaw, heroScale);
        ctx.hero.worldPrevX = hx;
        ctx.hero.worldPrevZ = hz;
      }
    }

    const showBarbers =
      barberShopGroup.visible &&
      (!tourCrowdOnly || ritualMode === 'marwah-tahallul' || ritualMode === 'haram_tahallul_umrah');
    for (let b = 0; b < barberRigs.length; b++) {
      const barber = barberRigs[b];
      barber.rig.root.visible = showBarbers;
      if (showBarbers) {
        _barberAnimInput.facialHair = b === 0 ? 'light_beard' : 'mustache';
        barber.rig.updateAnimation(
          _barberAnimInput,
          elapsed + barber.phaseOffset,
          isOverheadRitual
        );
      }
    }
  };

  const dispose = () => {
    showPathForGate(null);
    setLandmarkToGatePath(null);
    ctx.makkahLivePrayer?.dispose();
    disposables.forEach((d) => {
      try {
        d.dispose();
      } catch {}
    });
  };

  return { update, steerManualWalk, dispose };
}
