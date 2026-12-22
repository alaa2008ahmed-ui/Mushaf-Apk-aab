import * as THREE from 'three';
import type { HaramSceneHandles, MakkahLivePrayerSnapshot, PrayerSyncMode } from './typesAndPaths';
import { createSceneContext } from './materialsAndContext';
import { buildArchitectureCore } from './architectureCore';
import { buildMasaAndExpansion } from './masaAndExpansion';
import { buildNavigationAndLandmarks } from './navigationAndLandmarks';
import { buildCollisionAndVisibility, initGroundTerrain } from './terrainAndCollision';
import { buildLightingAndTourVisuals } from './lightingAndTourVisuals';
import { buildCrowdWalkers } from './crowdWalkers';
import { buildCrowdWorshippersAndVehicles } from './crowdWorshippersAndVehicles';
import { initCrowdPoses } from './crowdPoses';
import { createSceneUpdateLoop } from './sceneUpdateLoop';
import { buildKaabaInteriorGroup } from './kaabaInteriorBuilder';
import { MakkahLivePrayerManager } from '../../../makkah-live-prayer/makkahLivePrayerManager.js';

export {
  BARBER_CENTER_X,
  getKaabaSanctuaryBoundaryR,
  getMasaFloorSlabY,
  getMasaGroundHeightAt,
  getMasaTerrainSlopeZ,
  MASA_BASE_FLOOR_Y,
  MASA_RAMP_END_Z,
  MASA_RAMP_START_Z,
  MASA_ROCK_SUMMIT_Y,
  MASA_SUMMIT_STAND_Z,
  MASA_SUMMIT_TERRACE_Y,
  sampleInnerKaabaTawafPoint,
  sampleMasaMobilityLoop,
  sampleSaiPoint,
  sampleTawafPoint,
} from './typesAndPaths';

export type {
  FemaleOutfitStyle,
  FootwearStyle,
  HaramSceneHandles,
  HeroCharacterType,
  HeroHairStyle,
  LightingPreset,
  MakkahLivePrayerHandles,
  MakkahLivePrayerSnapshot,
  MakkahPrayerId,
  MakkahPrayerPhase,
  MakkahPrayerStageJump,
  MakkahPrayerWindowMeta,
  MaleHeadgearStyle,
  MaleOutfitStyle,
  PrayerRakahCount,
  PrayerSyncMode,
  TourHeroState,
} from './typesAndPaths';

export function buildMasjidHaramScene(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): HaramSceneHandles {
  const ctx = createSceneContext(renderer, isSoftwareGl);

  buildArchitectureCore(ctx);
  buildMasaAndExpansion(ctx);
  buildNavigationAndLandmarks(ctx);
  initGroundTerrain(ctx);
  buildLightingAndTourVisuals(ctx);
  buildCrowdWalkers(ctx);
  buildCrowdWorshippersAndVehicles(ctx);
  initCrowdPoses(ctx);
  buildCollisionAndVisibility(ctx);

  const makkahLivePrayerMgr = new MakkahLivePrayerManager(ctx);
  ctx.makkahLivePrayer = makkahLivePrayerMgr as unknown as NonNullable<typeof ctx.makkahLivePrayer>;

  const { update, steerManualWalk, dispose } = createSceneUpdateLoop(ctx);

  let kaabaInteriorGroup: THREE.Group | null = null;
  let isInteriorActive = false;
  let surroundingLandmarksWanted = true;
  const savedChildVisibility = new Map<THREE.Object3D, boolean>();
  const _interiorBgColor = new THREE.Color(0x05140d);

  const setSurroundingLandmarksVisible = (visible: boolean) => {
    surroundingLandmarksWanted = visible;
    const grp = ctx.objs.makkahLandmarksGroup;
    if (!grp) return;
    if (isInteriorActive) {
      grp.visible = false;
      savedChildVisibility.set(grp, visible);
    } else {
      grp.visible = visible;
    }
  };

  const setKaabaInteriorMode = (enabled: boolean, scene?: THREE.Scene) => {
    if (enabled) {
      if (!kaabaInteriorGroup) {
        kaabaInteriorGroup = buildKaabaInteriorGroup(ctx);
        ctx.root.add(kaabaInteriorGroup);
      }
      if (!isInteriorActive) {
        savedChildVisibility.clear();
        for (let i = 0; i < ctx.root.children.length; i++) {
          const child = ctx.root.children[i];
          if (child === kaabaInteriorGroup) continue;
          savedChildVisibility.set(child, child.visible);
          child.visible = false;
        }
        isInteriorActive = true;
      }
      kaabaInteriorGroup.visible = true;
      if (scene) {
        scene.fog = null;
        scene.background = _interiorBgColor;
      }
    } else {
      if (kaabaInteriorGroup) {
        kaabaInteriorGroup.visible = false;
      }
      if (isInteriorActive) {
        for (let i = 0; i < ctx.root.children.length; i++) {
          const child = ctx.root.children[i];
          if (child === kaabaInteriorGroup) continue;
          if (savedChildVisibility.has(child)) {
            child.visible = savedChildVisibility.get(child)!;
          }
        }
        savedChildVisibility.clear();
        isInteriorActive = false;
        if (ctx.objs.makkahLandmarksGroup) {
          ctx.objs.makkahLandmarksGroup.visible = surroundingLandmarksWanted;
        }
      }
      if (scene) {
        ctx.lighting.applyLighting(ctx.lighting.currentPreset, scene);
      }
    }
  };

  return {
    root: ctx.root,
    roofMeshes: ctx.roof.roofMeshes,
    roofMaterials: ctx.roof.roofMaterials,
    gateHitboxes: ctx.layout.gateHitboxes,
    gateHighlightRing: ctx.objs.gateHighlightRing,
    pathGroup: ctx.nav.pathGroup,
    makkahLandmarksGroup: ctx.objs.makkahLandmarksGroup,
    sunLight: ctx.lighting.sunLight,
    fillLight: ctx.lighting.fillLight,
    hemiLight: ctx.lighting.hemiLight,
    nightGlowLights: ctx.lighting.nightGlowLights,
    emissiveGoldMat: ctx.mats.emissiveGoldMat,
    greenMasaMat: ctx.mats.greenMasaMat,
    applyLighting: ctx.lighting.applyLighting,
    setRoofCutaway: ctx.lighting.setRoofCutaway,
    showPathForGate: ctx.nav.showPathForGate,
    setRitualOverlay: ctx.rituals.setRitualOverlay,
    setZamzamToSafaPath: ctx.rituals.setZamzamToSafaPath,
    setLandmarkToGatePath: ctx.nav.setLandmarkToGatePath,
    sampleLandmarkToGatePoint: ctx.nav.sampleLandmarkToGatePoint,
    getLandmarkToGateLength: ctx.nav.getLandmarkToGateLength,
    setTourHeroState: ctx.hero.setTourHeroState,
    getTourHeroPosition: ctx.hero.getTourHeroPosition,
    getHeroCrowdSpeedFactor: () => ctx.hero.steering.speedFactor,
    setManualWalkPlayer: (active, moving, x, y, z, yaw, radius = 0.56) => {
      const p = ctx.hero.manualWalkPlayer;
      p.active = active;
      p.moving = moving;
      p.x = x;
      p.y = y;
      p.z = z;
      p.yaw = yaw;
      p.radius = radius;
    },
    steerManualWalk,
    isWorldPointVisible: ctx.terrain.isWorldPointVisible,
    raycastHaramStructure: ctx.terrain.raycastHaramStructure,
    resolveTourCameraOcclusion: ctx.terrain.resolveTourCameraOcclusion,
    resolveWalkCollision: ctx.terrain.resolveWalkCollision,
    getGroundHeightAt: ctx.terrain.getHaramGroundHeightAt,
    setTourCrowdFilter: (tourOnly: boolean) => {
      ctx.crowd.tourCrowdOnly = tourOnly;
    },
    setPrayerSyncMode: (mode: PrayerSyncMode) => {
      ctx.crowd.prayerSyncMode = mode;
    },
    setSurroundingLandmarksVisible,
    setKaabaInteriorMode,
    makkahLivePrayer: {
      getSnapshot: () => makkahLivePrayerMgr.getSnapshot() as unknown as MakkahLivePrayerSnapshot,
      subscribe: (listener) =>
        makkahLivePrayerMgr.subscribe(
          listener as unknown as (snap: ReturnType<typeof makkahLivePrayerMgr.getSnapshot>) => void
        ),
      setAutoLiveEnabled: (enabled) => makkahLivePrayerMgr.setAutoLiveEnabled(enabled),
      startPreviewPrayer: (prayerId, opts) => makkahLivePrayerMgr.startPreviewPrayer(prayerId, opts),
      jumpPreviewToStage: (stage) => makkahLivePrayerMgr.jumpPreviewToStage(stage),
      setPreviewTimeScale: (scale) => makkahLivePrayerMgr.setPreviewTimeScale(scale),
      setPreviewPaused: (paused) => makkahLivePrayerMgr.setPreviewPaused(paused),
      stopPreviewMode: () => makkahLivePrayerMgr.stopPreviewMode(),
      toggleAudioMute: () => makkahLivePrayerMgr.toggleAudioMute(),
      setAudioMuted: (muted) => makkahLivePrayerMgr.setAudioMuted(muted),
      unlockAudio: (forceUnmute?: boolean) => makkahLivePrayerMgr.unlockAudio(forceUnmute),
    },
    update,
    dispose,
  };
}
