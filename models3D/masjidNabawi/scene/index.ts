import * as THREE from 'three';
import {
  isInsideNabawiFootprint,
  NABAWI_UMBRELLA_COORDS,
  NabawiGateInfo,
} from '../masjidNabawi3DData';
import { createNabawiCrowdSystem } from '../nabawiCrowdSystem';
import {
  enforceSweptNonTunnelingStep,
  Vec2Out,
} from '../../shared/crowdAndPrayer/unifiedCrowdAvoidance';
import type { LightingPreset } from '../../shared/environment/realisticSkyDome';
import type { PrayerSyncMode } from '../../shared/crowdAndPrayer/unifiedPrayerSystem';
import type { AdaptiveQualityState } from '../../shared/performance/threePerformanceOptimizer';
import {
  BAQI_BOUNDS,
  BuildMasjidNabawiSceneOptions,
  createNabawiSceneContext,
  MadinahLivePrayerSnapshot,
  NabawiSceneHandles,
} from './typesAndContext';
import { buildMosqueShellAndGates } from './mosqueShellAndGatesBuilder';
import { buildMinaretsAndGreenDome } from './minaretsAndGreenDomeBuilder';
import { buildUmbrellas } from './umbrellasBuilder';
import { buildPlazaServices } from './plazaServicesBuilder';
import { buildInteriorArchitecture } from './interiorArchitectureBuilder';
import { buildRawdahAndHujrah } from './rawdahAndHujrahBuilder';
import { buildBaqiCemetery } from './baqiCemeteryBuilder';
import { MadinahLivePrayerManager } from '../../../madinah-live-prayer/madinahLivePrayerManager.js';

export type {
  NabawiSceneHandles,
  BuildMasjidNabawiSceneOptions,
  MadinahPrayerId,
  MadinahPrayerStageJump,
  MadinahLivePrayerPhase,
  MadinahLivePrayerSnapshot,
  MadinahLivePrayerHandles,
} from './typesAndContext';

export function buildMasjidNabawiScene(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl = false,
  options?: BuildMasjidNabawiSceneOptions
): NabawiSceneHandles {
  const ctx = createNabawiSceneContext(renderer, isSoftwareGl);
  const madinahLivePrayerMgr = new MadinahLivePrayerManager(ctx);
  ctx.madinahLivePrayer = madinahLivePrayerMgr as unknown as NonNullable<typeof ctx.madinahLivePrayer>;

  const {
    root,
    disposables,
    maxAniso,
    D,
    wallAabbs,
    circleCols,
    nabawiDoorways,
    nabawiColliders,
    occluderMeshes,
    gateHitboxes,
    skyDome,
    lights: {
      ambientLight,
      hemiLight,
      sunLight,
      fillLight,
      rawdahGlowLight,
      hujrahGlowLight,
    },
    mats: {
      goldMat,
      nightGoldGlowMat,
      greenDomeMat,
      greenDomeRibbedMat,
      greenDomeDrumMat,
      interiorGoldCapMat,
      interiorCupolaMat,
      ptfeCanopyTopMat,
      ptfeCanopyUnderMat,
      ptfePeakTopMat,
      ptfePeakUnderMat,
      umbLanternGlassMat,
      lampGlowMat,
    },
    envCompensatedMats,
    lightingSyncedCallbacks,
    courtyardCenters,
    umbState,
    domesState,
  } = ctx;

  // =========================================================================
  // SYNCHRONOUS FRAME 0: CORE PLAZA, MOSQUE SHELL, GATES, MINARETS & GREEN DOME
  // =========================================================================
  buildMosqueShellAndGates(ctx);
  buildMinaretsAndGreenDome(ctx);
  root.updateMatrixWorld(true);

  // =========================================================================
  // COLLISION, RAYCASTING & TIME-OF-DAY LIGHTING CONTROLS
  // =========================================================================
  const _ray = new THREE.Raycaster();
  const _rayHits: THREE.Intersection[] = [];

  const raycastStructure = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    nearDist = 0.1,
    farDist = 500,
    outPoint?: THREE.Vector3
  ): number => {
    _ray.set(origin, dir);
    _ray.near = nearDist;
    _ray.far = farDist;
    _rayHits.length = 0;
    _ray.intersectObjects(occluderMeshes, false, _rayHits);
    if (_rayHits.length > 0) {
      const hitDist = _rayHits[0].distance;
      if (outPoint) {
        outPoint.copy(origin).addScaledVector(dir, hitDist);
      }
      return hitDist;
    }
    return Infinity;
  };

  const _visDir = new THREE.Vector3();
  const isWorldPointVisible = (
    camPos: THREE.Vector3,
    targetPoint: THREE.Vector3,
    clearanceMargin = 1.2
  ): boolean => {
    _visDir.subVectors(targetPoint, camPos);
    const dist = _visDir.length();
    if (dist <= clearanceMargin + 0.5) return true;
    _visDir.divideScalar(dist);
    const hitDist = raycastStructure(camPos, _visDir, 0.25, dist - clearanceMargin);
    return hitDist === Infinity;
  };

  const _walkOut = new THREE.Vector3();
  const _nabawiWalkSweepOut: Vec2Out = { x: 0, z: 0 };
  let _nabawiLastWalkX = NaN;
  let _nabawiLastWalkZ = NaN;
  const { minX: baqiMinX, maxX: baqiMaxX, minZ: baqiMinZ, maxZ: baqiMaxZ } = BAQI_BOUNDS;

  const resolveWalkCollision = (
    x: number,
    z: number,
    bodyRadius = 0.65,
    out = _walkOut
  ): THREE.Vector3 => {
    const clampedX = THREE.MathUtils.clamp(x, -D.plazaHalfW - 14, 332);
    const clampedZ = THREE.MathUtils.clamp(z, D.fenceNorthZ - 14, D.fenceSouthZ + 14);

    if (
      Number.isFinite(_nabawiLastWalkX) &&
      Number.isFinite(_nabawiLastWalkZ) &&
      Math.hypot(clampedX - _nabawiLastWalkX, clampedZ - _nabawiLastWalkZ) <= 3.2
    ) {
      enforceSweptNonTunnelingStep(
        _nabawiLastWalkX,
        _nabawiLastWalkZ,
        clampedX,
        clampedZ,
        bodyRadius,
        nabawiColliders,
        _nabawiWalkSweepOut,
        3.2
      );
    } else {
      enforceSweptNonTunnelingStep(
        clampedX,
        clampedZ,
        clampedX,
        clampedZ,
        bodyRadius,
        nabawiColliders,
        _nabawiWalkSweepOut,
        3.2
      );
    }

    const rx = THREE.MathUtils.clamp(_nabawiWalkSweepOut.x, -D.plazaHalfW - 14, 332);
    const rz = THREE.MathUtils.clamp(_nabawiWalkSweepOut.z, D.fenceNorthZ - 14, D.fenceSouthZ + 14);
    _nabawiLastWalkX = rx;
    _nabawiLastWalkZ = rz;

    const insideMosque = isInsideNabawiFootprint(rx, rz, 0);
    const onPlaza =
      Math.abs(rx) <= D.plazaHalfW &&
      rz >= -D.plazaHalfD + D.plazaCenterZ &&
      rz <= D.plazaHalfD + D.plazaCenterZ;
    const insideBaqi = rx >= baqiMinX && rx <= baqiMaxX && rz >= baqiMinZ && rz <= baqiMaxZ;
    const onBaqiAvenue =
      rx > D.plazaHalfW && rx < baqiMinX && rz >= -18.0 && rz <= D.fenceSouthZ + 1.5;
    out.set(
      rx,
      insideMosque ? D.floorY : onPlaza ? 0.09 : insideBaqi ? 0.03 : onBaqiAvenue ? -0.02 : -0.07,
      rz
    );
    return out;
  };

  const _sunsetSkySunPos = new THREE.Vector3(-160, 28, -65);
  let lastLightingArgs: {
    preset: LightingPreset;
    scene: THREE.Scene;
    hasEnvMap: boolean;
    isEcoMode: boolean;
  } | null = null;

  const applyLighting = (
    preset: LightingPreset,
    scene: THREE.Scene,
    hasEnvMap = true,
    isEcoMode = false
  ) => {
    lastLightingArgs = { preset, scene, hasEnvMap, isEcoMode };
    const noEnv = !hasEnvMap;
    const fullBrightEco = isEcoMode || noEnv;

    for (let i = 0; i < envCompensatedMats.length; i++) {
      const entry = envCompensatedMats[i];
      if (noEnv) {
        // Without PMREM RoomEnvironment, high metalness reflects black(0); soften to diffuse reflectance so colors stay light & crisp
        entry.mat.metalness = Math.min(0.14, entry.baseMetalness * 0.2);
        entry.mat.roughness = Math.max(entry.baseRoughness, 0.45);
        if (entry.noEnvEmissiveHex !== undefined) {
          entry.mat.emissive.setHex(entry.noEnvEmissiveHex);
          entry.mat.emissiveIntensity = 0.22;
        }
      } else {
        entry.mat.metalness = entry.baseMetalness;
        entry.mat.roughness = entry.baseRoughness;
        entry.mat.emissive.setHex(entry.baseEmissiveHex);
        if (entry.noEnvEmissiveHex !== undefined) {
          entry.mat.emissiveIntensity = 0;
        }
      }
    }

    if (preset === 'day') {
      sunLight.position.set(135, 145, -90);
      sunLight.color.setHex(0xfff7e6);
      sunLight.intensity = fullBrightEco ? 2.05 : 1.9;
      hemiLight.color.setHex(0xf8fbff);
      hemiLight.groundColor.setHex(fullBrightEco ? 0xd8c8b4 : 0xa89278);
      hemiLight.intensity = fullBrightEco ? 1.55 : 0.98;
      ambientLight.color.setHex(0xfffaf0);
      ambientLight.intensity = fullBrightEco ? 0.85 : 0.22;
      fillLight.color.setHex(0xdbeafe);
      fillLight.intensity = fullBrightEco ? 0.72 : 0.45;
      rawdahGlowLight.intensity = fullBrightEco ? 1.85 : 1.3;
      hujrahGlowLight.intensity = fullBrightEco ? 1.45 : 0.9;

      goldMat.emissiveIntensity = noEnv ? 0.32 : 0.15;
      interiorGoldCapMat.emissiveIntensity = noEnv ? 0.28 : 0.12;
      interiorCupolaMat.emissiveIntensity = noEnv ? 0.24 : 0.16;
      nightGoldGlowMat.emissiveIntensity = noEnv ? 0.72 : 0.52;
      greenDomeMat.emissiveIntensity = noEnv ? 0.20 : 0.10;
      greenDomeRibbedMat.emissiveIntensity = noEnv ? 0.22 : 0.12;
      greenDomeDrumMat.emissiveIntensity = noEnv ? 0.16 : 0.08;
      lampGlowMat.emissiveIntensity = 0.55;
      umbLanternGlassMat.emissiveIntensity = 0.12;
      ptfeCanopyTopMat.emissiveIntensity = noEnv ? 0.14 : 0.05;
      ptfeCanopyUnderMat.emissiveIntensity = noEnv ? 0.16 : 0.07;
      ptfePeakTopMat.emissiveIntensity = noEnv ? 0.14 : 0.05;
      ptfePeakUnderMat.emissiveIntensity = noEnv ? 0.16 : 0.07;

      skyDome.setPreset('day', sunLight.position);
      scene.fog = new THREE.FogExp2(skyDome.horizonColors.day, 0.0014);
    } else if (preset === 'sunset') {
      if (fullBrightEco) {
        // Eco + Sunset: preserve warm golden sunset sky while giving full Daytime illumination strength across courtyard & interior
        sunLight.position.set(135, 145, -90);
        sunLight.color.setHex(0xfff5e4);
        sunLight.intensity = 2.05;
        hemiLight.color.setHex(0xfff8ef);
        hemiLight.groundColor.setHex(0xd8c8b4);
        hemiLight.intensity = 1.55;
        ambientLight.color.setHex(0xfff9ee);
        ambientLight.intensity = 0.85;
        fillLight.color.setHex(0xdbeafe);
        fillLight.intensity = 0.72;
        rawdahGlowLight.intensity = 2.6;
        hujrahGlowLight.intensity = 2.2;
      } else {
        sunLight.position.set(-160, 28, -65);
        sunLight.color.setHex(0xffa95c);
        sunLight.intensity = 1.45;
        hemiLight.color.setHex(0xffd4b2);
        hemiLight.groundColor.setHex(0x473832);
        hemiLight.intensity = 0.78;
        ambientLight.color.setHex(0xffe7d1);
        ambientLight.intensity = 0.18;
        fillLight.color.setHex(0x88a2d6);
        fillLight.intensity = 0.36;
        rawdahGlowLight.intensity = 2.4;
        hujrahGlowLight.intensity = 2.0;
      }

      goldMat.emissiveIntensity = noEnv ? 0.36 : 0.15;
      interiorGoldCapMat.emissiveIntensity = noEnv ? 0.32 : 0.16;
      interiorCupolaMat.emissiveIntensity = noEnv ? 0.38 : 0.28;
      nightGoldGlowMat.emissiveIntensity = noEnv ? 1.05 : 0.85;
      greenDomeMat.emissiveIntensity = noEnv ? 0.32 : 0.22;
      greenDomeRibbedMat.emissiveIntensity = noEnv ? 0.34 : 0.24;
      greenDomeDrumMat.emissiveIntensity = noEnv ? 0.24 : 0.16;
      lampGlowMat.emissiveIntensity = 1.25;
      umbLanternGlassMat.emissiveIntensity = 1.05;
      ptfeCanopyTopMat.emissiveIntensity = noEnv ? 0.22 : 0.14;
      ptfeCanopyUnderMat.emissiveIntensity = noEnv ? 0.26 : 0.18;
      ptfePeakTopMat.emissiveIntensity = noEnv ? 0.22 : 0.14;
      ptfePeakUnderMat.emissiveIntensity = noEnv ? 0.26 : 0.18;

      skyDome.setPreset('sunset', _sunsetSkySunPos);
      scene.fog = new THREE.FogExp2(skyDome.horizonColors.sunset, 0.0017);
    } else {
      if (fullBrightEco) {
        // Eco + Night: keep starry night sky & illuminated lanterns while delivering full Daytime light strength across mosque & worshippers
        sunLight.position.set(135, 145, -90);
        sunLight.color.setHex(0xf6f9ff);
        sunLight.intensity = 2.05;
        hemiLight.color.setHex(0xf8fbff);
        hemiLight.groundColor.setHex(0xd8c8b4);
        hemiLight.intensity = 1.55;
        ambientLight.color.setHex(0xfafcff);
        ambientLight.intensity = 0.85;
        fillLight.color.setHex(0xdbeafe);
        fillLight.intensity = 0.72;
        rawdahGlowLight.intensity = 3.5;
        hujrahGlowLight.intensity = 2.9;
      } else {
        sunLight.position.set(-90, 125, -155);
        sunLight.color.setHex(0x9fc2ff);
        sunLight.intensity = 0.58;
        hemiLight.color.setHex(0x3a5386);
        hemiLight.groundColor.setHex(0x28211b);
        hemiLight.intensity = 0.72;
        ambientLight.color.setHex(0xbfd4f8);
        ambientLight.intensity = 0.16;
        fillLight.color.setHex(0x6d89bd);
        fillLight.intensity = 0.28;
        rawdahGlowLight.intensity = 3.2;
        hujrahGlowLight.intensity = 2.6;
      }

      goldMat.emissiveIntensity = noEnv ? 0.34 : 0.15;
      interiorGoldCapMat.emissiveIntensity = noEnv ? 0.34 : 0.20;
      interiorCupolaMat.emissiveIntensity = noEnv ? 0.46 : 0.34;
      nightGoldGlowMat.emissiveIntensity = noEnv ? 1.75 : 1.65;
      greenDomeMat.emissiveIntensity = noEnv ? 0.48 : 0.38;
      greenDomeRibbedMat.emissiveIntensity = noEnv ? 0.52 : 0.42;
      greenDomeDrumMat.emissiveIntensity = noEnv ? 0.38 : 0.30;
      lampGlowMat.emissiveIntensity = 2.1;
      umbLanternGlassMat.emissiveIntensity = 1.65;
      ptfeCanopyTopMat.emissiveIntensity = noEnv ? 0.28 : 0.22;
      ptfeCanopyUnderMat.emissiveIntensity = noEnv ? 0.36 : 0.28;
      ptfePeakTopMat.emissiveIntensity = noEnv ? 0.28 : 0.22;
      ptfePeakUnderMat.emissiveIntensity = noEnv ? 0.36 : 0.28;

      skyDome.setPreset('night', sunLight.position);
      scene.fog = new THREE.FogExp2(skyDome.horizonColors.night, 0.0016);
    }

    for (let i = 0; i < lightingSyncedCallbacks.length; i++) {
      lightingSyncedCallbacks[i](preset, noEnv, fullBrightEco);
    }
  };

  // =========================================================================
  // INCREMENTAL / DEFERRED BUILD STAGES (FRAMES 1..6 VIA requestAnimationFrame)
  // =========================================================================
  let disposed = false;
  let pendingRafId: number | null = null;

  const initCrowdStage = () => {
    const crowdSystem = createNabawiCrowdSystem({
      root,
      maxAniso,
      wallAabbs,
      circleCols,
      doorways: nabawiDoorways,
      umbrellaCoords: NABAWI_UMBRELLA_COORDS,
      fountainCoords: ctx.fountainCoords,
      extZamzamSpots: ctx.extZamzamSpots,
      interiorColCoords: ctx.columnCoords,
      courtyardCenters,
    });
    ctx.crowdSystem = crowdSystem;
    crowdSystem.setPrayerSyncMode?.(ctx.prayerSyncMode);
    if (ctx.pendingManualWalkPlayer) {
      const p = ctx.pendingManualWalkPlayer;
      crowdSystem.setManualWalkPlayer(p.active, p.moving, p.x, p.y, p.z, p.yaw, p.radius);
    }
    ctx.collidersReady = true;
    if (madinahLivePrayerMgr.getSnapshot().active) {
      madinahLivePrayerMgr._refreshImmediate();
    } else {
      madinahLivePrayerMgr.schedulePrewarm();
    }
  };

  const stages: Array<() => void> = [
    () => buildUmbrellas(ctx),
    () => buildPlazaServices(ctx),
    () => buildInteriorArchitecture(ctx),
    () => buildRawdahAndHujrah(ctx),
    () => buildBaqiCemetery(ctx),
    () => initCrowdStage(),
  ];

  const runStageSync = (stageFn: () => void) => {
    stageFn();
    root.updateMatrixWorld(true);
    if (lastLightingArgs) {
      applyLighting(
        lastLightingArgs.preset,
        lastLightingArgs.scene,
        lastLightingArgs.hasEnvMap,
        lastLightingArgs.isEcoMode
      );
    }
  };

  const shouldDefer =
    options?.deferBuild !== false && typeof requestAnimationFrame !== 'undefined';

  if (!shouldDefer) {
    for (let i = 0; i < stages.length; i++) {
      runStageSync(stages[i]);
    }
  } else {
    let stageIdx = 0;
    const scheduleNextStage = () => {
      if (disposed || stageIdx >= stages.length) {
        pendingRafId = null;
        return;
      }
      pendingRafId = requestAnimationFrame(() => {
        pendingRafId = null;
        if (disposed) return;
        runStageSync(stages[stageIdx++]);
        scheduleNextStage();
      });
    };
    scheduleNextStage();
  }

  return {
    root,
    sunLight,
    gateHitboxes,
    applyLighting,
    setUmbrellasTargetOpen: (open: boolean, instant = false) => {
      umbState.targetOpen = open ? 1.0 : 0.0;
      if (instant) {
        umbState.linearProgress = umbState.targetOpen;
        umbState.openFactor = umbState.targetOpen;
        if (ctx.applyUmbrellaArticulation) {
          ctx.applyUmbrellaArticulation(umbState.openFactor);
          umbState.lastApplied = umbState.openFactor;
        } else {
          umbState.lastApplied = -1.0;
        }
      }
    },
    getUmbrellaOpenFactor: () => umbState.linearProgress,
    setSlidingDomesTargetOpen: (open: boolean) => {
      domesState.targetOpen = open ? 1.0 : 0.0;
    },
    getSlidingDomesOpenFactor: () => domesState.openFactor,
    setHighlightGate: (gate: NabawiGateInfo | null) => {
      if (!ctx.gateHighlightRing) return;
      if (!gate) {
        ctx.gateHighlightRing.visible = false;
        return;
      }
      ctx.gateHighlightRing.visible = true;
      ctx.gateHighlightRing.position.set(gate.position[0], 0.34, gate.position[2]);
    },
    setPrayerSyncMode: (mode: PrayerSyncMode) => {
      ctx.prayerSyncMode = mode;
      ctx.crowdSystem?.setPrayerSyncMode?.(mode);
    },
    madinahLivePrayer: {
      getSnapshot: () => madinahLivePrayerMgr.getSnapshot() as unknown as MadinahLivePrayerSnapshot,
      subscribe: (listener) =>
        madinahLivePrayerMgr.subscribe(
          listener as unknown as (snap: ReturnType<typeof madinahLivePrayerMgr.getSnapshot>) => void
        ),
      setAutoLiveEnabled: (enabled) => madinahLivePrayerMgr.setAutoLiveEnabled(enabled),
      startPreviewPrayer: (prayerId, opts) => madinahLivePrayerMgr.startPreviewPrayer(prayerId, opts),
      jumpPreviewToStage: (stage) => madinahLivePrayerMgr.jumpPreviewToStage(stage),
      setPreviewTimeScale: (scale) => madinahLivePrayerMgr.setPreviewTimeScale(scale),
      setPreviewPaused: (paused) => madinahLivePrayerMgr.setPreviewPaused(paused),
      stopPreviewMode: () => madinahLivePrayerMgr.stopPreviewMode(),
      toggleAudioMute: () => madinahLivePrayerMgr.toggleAudioMute(),
      setAudioMuted: (muted) => madinahLivePrayerMgr.setAudioMuted(muted),
      unlockAudio: (forceUnmute?: boolean) => madinahLivePrayerMgr.unlockAudio(forceUnmute),
    },
    setManualWalkPlayer: (
      active: boolean,
      moving: boolean,
      x: number,
      y: number,
      z: number,
      yaw: number,
      radius?: number
    ) => {
      ctx.pendingManualWalkPlayer = { active, moving, x, y, z, yaw, radius };
      ctx.crowdSystem?.setManualWalkPlayer(active, moving, x, y, z, yaw, radius);
    },
    steerManualWalk: (
      curX: number,
      curY: number,
      curZ: number,
      stepDx: number,
      stepDz: number,
      bodyRadius: number,
      dt: number,
      out?: { dx: number; dz: number; speedFactor: number }
    ) => {
      if (ctx.crowdSystem) {
        return ctx.crowdSystem.steerManualWalk(
          curX,
          curY,
          curZ,
          stepDx,
          stepDz,
          bodyRadius,
          dt,
          out
        );
      }
      if (out) {
        out.dx = stepDx;
        out.dz = stepDz;
        out.speedFactor = 1;
        return out;
      }
      return { dx: stepDx, dz: stepDz, speedFactor: 1 };
    },
    raycastStructure,
    resolveWalkCollision,
    isWorldPointVisible,
    update: (() => {
      const _frustum = new THREE.Frustum();
      const _projScreenMat = new THREE.Matrix4();
      return (
        elapsed: number,
        delta: number,
        cameraPos?: THREE.Vector3,
        camera?: THREE.Camera,
        qualityState?: AdaptiveQualityState
      ) => {
        skyDome.update(elapsed, cameraPos);

        // Smooth, majestic constant-rate hydraulic unfolding/closing (~11s) matching real Madinah videos
        if (Math.abs(umbState.linearProgress - umbState.targetOpen) > 0.0002) {
          const step = Math.max(0.0005, delta * 0.092);
          if (umbState.linearProgress < umbState.targetOpen) {
            umbState.linearProgress = Math.min(umbState.targetOpen, umbState.linearProgress + step);
          } else {
            umbState.linearProgress = Math.max(umbState.targetOpen, umbState.linearProgress - step);
          }
          umbState.openFactor = THREE.MathUtils.smoothstep(umbState.linearProgress, 0, 1);
        }
        if (ctx.applyUmbrellaArticulation && Math.abs(umbState.openFactor - umbState.lastApplied) > 0.0004) {
          ctx.applyUmbrellaArticulation(umbState.openFactor);
          umbState.lastApplied = umbState.openFactor;
        }

        // Smooth motorized sliding of the 27 courtyard domes
        if (Math.abs(domesState.openFactor - domesState.targetOpen) > 0.0004) {
          domesState.openFactor = THREE.MathUtils.damp(
            domesState.openFactor,
            domesState.targetOpen,
            2.4,
            delta
          );
          if (Math.abs(domesState.openFactor - domesState.targetOpen) < 0.001) {
            domesState.openFactor = domesState.targetOpen;
          }
        }
        if (ctx.applySlidingDomesPosition && Math.abs(domesState.openFactor - domesState.lastApplied) > 0.0005) {
          ctx.applySlidingDomesPosition(domesState.openFactor);
          domesState.lastApplied = domesState.openFactor;
        }

        let activeFrustum: THREE.Frustum | undefined;
        if (camera) {
          camera.updateMatrixWorld();
          _projScreenMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
          _frustum.setFromProjectionMatrix(_projScreenMat);
          activeFrustum = _frustum;
        }

        madinahLivePrayerMgr.update(elapsed, cameraPos, {
          qualityState,
          frustum: activeFrustum,
        });
        ctx.crowdSystem?.update(elapsed, delta, cameraPos, camera);
      };
    })(),
    dispose: () => {
      disposed = true;
      if (pendingRafId !== null && typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(pendingRafId);
        pendingRafId = null;
      }
      madinahLivePrayerMgr.dispose();
      ctx.crowdSystem?.dispose();
      disposables.forEach((d) => {
        try {
          d.dispose();
        } catch {}
      });
    },
  };
}
