import * as THREE from 'three';
import {
  HARAM_DIMENSIONS,
  HaramGateInfo,
  RitualOverlayMode,
} from '../masjidHaram3DData';
import type {
  FemaleOutfitStyle,
  FootwearStyle,
  HeroCharacterRig,
  HeroCharacterType,
  HeroHairStyle,
  MaleFacialHairStyle,
  MaleHeadgearStyle,
  MaleOutfitStyle,
} from '../../shared/characters/haramCharacters3D';
import type { AdaptiveQualityState } from '../../shared/performance/threePerformanceOptimizer';
import type { PrayerRakahCount, PrayerSyncMode } from '../../shared/crowdAndPrayer/unifiedPrayerSystem';
import type { RecitationDisplayInfo } from '../../shared/crowdAndPrayer/livePrayerAudioSequencer';

export type LightingPreset = 'day' | 'sunset' | 'night';
export type {
  FemaleOutfitStyle,
  FootwearStyle,
  HeroCharacterType,
  HeroHairStyle,
  MaleFacialHairStyle,
  MaleHeadgearStyle,
  MaleOutfitStyle,
  PrayerRakahCount,
  PrayerSyncMode,
};

export type PrayerRakahCountExport = PrayerRakahCount;

export type MakkahPrayerId = 'fajr' | 'dhuhr' | 'jumuah' | 'asr' | 'maghrib' | 'isha';
export type MakkahPrayerPhase =
  | 'NORMAL'
  | 'ADHAN_PREPARATION'
  | 'PRAYING'
  | 'POST_PRAYER_PEACE'
  | 'DESPAWNING';
export type MakkahPrayerStageJump =
  | 'preparation'
  | 'praying'
  | 'tasleem'
  | 'post_peace'
  | 'despawning';

export interface MakkahPrayerWindowMeta {
  id: MakkahPrayerId;
  nameAr: string;
  nameEn: string;
  rakahs: 2 | 3 | 4;
  preSunnahRakahs?: 2 | 4;
  postSunnahRakahs?: 0 | 2;
  iqamahDelayMin: number;
  lightingHint: LightingPreset;
  adhanMakkahClock: string;
  iqamahMakkahClock: string;
}

export interface MakkahLivePrayerSnapshot {
  active: boolean;
  isPreview: boolean;
  autoLiveEnabled: boolean;
  makkahClock: string;
  phase: MakkahPrayerPhase;
  prayer: MakkahPrayerWindowMeta | null;
  rakahs: number;
  currentRakah: number;
  currentRukn: string;
  isStaticHold?: boolean;
  prayerElapsedSec: number;
  prayerDurationSec: number;
  prepRemainingSec: number;
  adhanRemainingSec?: number;
  adhanElapsedSec?: number;
  isPreAdhan?: boolean;
  isAdhanActive?: boolean;
  umrahPaused?: boolean;
  janazahActive?: boolean;
  iqamahStandActive?: boolean;
  fillProgress: number;
  despawnProgress: number;
  nextPrayer: MakkahPrayerWindowMeta | null;
  nextPrayerInSec: number;
  previewTimeScale: number;
  previewPaused: boolean;
  totalWorshippers: number;
  zoneCounts: [number, number, number, number];
  postPeaceDurationSec: number;
  despawnDurationSec: number;
  audioMuted?: boolean;
  autoplayBlocked?: boolean;
  audioStepKind?: string;
  recitationInfo?: RecitationDisplayInfo | null;
}

export interface MakkahLivePrayerHandles {
  getSnapshot: () => MakkahLivePrayerSnapshot;
  subscribe: (listener: (snap: MakkahLivePrayerSnapshot) => void) => () => void;
  setAutoLiveEnabled: (enabled: boolean) => void;
  startPreviewPrayer: (
    prayerId?: MakkahPrayerId,
    opts?: {
      startStage?: MakkahPrayerStageJump;
      prepRemainingSec?: number;
      timeScale?: number;
    }
  ) => void;
  jumpPreviewToStage: (stage: MakkahPrayerStageJump) => void;
  setPreviewTimeScale: (scale: number) => void;
  setPreviewPaused: (paused: boolean) => void;
  stopPreviewMode: () => void;
  toggleAudioMute: () => boolean;
  setAudioMuted: (muted: boolean) => void;
  unlockAudio: (forceUnmute?: boolean) => void;
}
export const BARBER_CENTER_X = 70;
export const BARBER_CENTER_Z = -130;

export interface TourHeroState {
  visible: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  walking: boolean;
  praying?: boolean;
  prayPhase?: number;
  prayRakahs?: PrayerRakahCount;
  raisingHands?: boolean;
  pointingRightHand?: boolean;
  drinking?: boolean;
  harwalah?: boolean;
  idtiba?: boolean;
  hairShort?: boolean;
  hairStyle?: HeroHairStyle;
  trimmingHair?: boolean;
  wearingRegularClothes?: boolean;
  barefoot?: boolean;
  wearingSocks?: boolean;
  hasDjellabaHood?: boolean;
  maleOutfit?: MaleOutfitStyle;
  maleHeadgear?: MaleHeadgearStyle;
  femaleStyle?: FemaleOutfitStyle;
  facialHair?: MaleFacialHairStyle;
  footwear?: FootwearStyle;
  characterType?: HeroCharacterType;
  walkSpeedScale?: number;
}

export interface HaramSceneHandles {
  root: THREE.Group;
  roofMeshes: THREE.Mesh[];
  roofMaterials: THREE.Material[];
  gateHitboxes: THREE.Mesh[];
  gateHighlightRing: THREE.Mesh;
  pathGroup: THREE.Group;
  makkahLandmarksGroup: THREE.Group;
  sunLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  nightGlowLights: THREE.PointLight[];
  emissiveGoldMat: THREE.MeshStandardMaterial;
  greenMasaMat: THREE.MeshStandardMaterial;
  applyLighting: (preset: LightingPreset, scene: THREE.Scene) => void;
  setRoofCutaway: (cutaway: boolean | number) => void;
  showPathForGate: (
    gate: HaramGateInfo | null,
    customWaypoints?: Array<[number, number, number]> | null
  ) => void;
  setRitualOverlay: (mode: RitualOverlayMode, activeTawafLap?: number, activeSaiLap?: number) => void;
  setZamzamToSafaPath: (visible: boolean) => void;
  setLandmarkToGatePath: (
    waypoints: Array<[number, number, number]> | null,
    destinationGate?: HaramGateInfo | null
  ) => void;
  sampleLandmarkToGatePoint: (t: number, out: THREE.Vector3) => boolean;
  getLandmarkToGateLength: () => number;
  setTourHeroState: (state: TourHeroState) => void;
  getTourHeroPosition: (out?: THREE.Vector3) => THREE.Vector3;
  getHeroCrowdSpeedFactor: () => number;
  setManualWalkPlayer: (
    active: boolean,
    moving: boolean,
    x: number,
    y: number,
    z: number,
    yaw: number,
    radius?: number
  ) => void;
  steerManualWalk: (
    curX: number,
    curY: number,
    curZ: number,
    stepDx: number,
    stepDz: number,
    bodyRadius: number,
    dt: number,
    out?: { dx: number; dz: number; speedFactor: number }
  ) => { dx: number; dz: number; speedFactor: number };
  isWorldPointVisible: (
    cameraPos: THREE.Vector3,
    targetPoint: THREE.Vector3,
    clearanceMargin?: number
  ) => boolean;
  raycastHaramStructure: (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    nearDist?: number,
    farDist?: number,
    outPoint?: THREE.Vector3
  ) => number;
  resolveTourCameraOcclusion: (
    focusPoint: THREE.Vector3,
    desiredCamPos: THREE.Vector3,
    outCamPos?: THREE.Vector3,
    minDist?: number,
    preferredCamPos?: THREE.Vector3,
    centerRayOnly?: boolean
  ) => THREE.Vector3;
  resolveWalkCollision: (
    x: number,
    z: number,
    bodyRadius?: number,
    out?: THREE.Vector3
  ) => THREE.Vector3;
  getGroundHeightAt: (x: number, z: number) => number;
  setTourCrowdFilter: (tourOnly: boolean) => void;
  setPrayerSyncMode: (mode: PrayerSyncMode) => void;
  setSurroundingLandmarksVisible: (visible: boolean) => void;
  setKaabaInteriorMode: (enabled: boolean, scene?: THREE.Scene) => void;
  makkahLivePrayer: MakkahLivePrayerHandles;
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
  dispose: () => void;
}

export type CrowdArchetype =
  | 'man'
  | 'woman'
  | 'youth_m'
  | 'youth_f'
  | 'child_m'
  | 'child_f'
  | 'elderly_m'
  | 'elderly_f';

export type CrowdArena =
  | 'mataf'
  | 'mataf_inner'
  | 'masa'
  | 'masa_upper'
  | 'kaaba_static'
  | 'zamzam_drinker'
  | 'plaza_walk';

export type KaabaActionRole =
  | 'black_stone_inner'
  | 'black_stone_queue'
  | 'kaaba_dua'
  | 'zamzam';

export interface WalkingCrowdSeed {
  arena: CrowdArena;
  archetype: CrowdArchetype;
  isFemale: boolean;
  isElderly: boolean;
  isChild: boolean;
  isIhram: boolean;
  hasTaqiyah: boolean;
  maleOutfit: MaleOutfitStyle;
  maleHeadgear: MaleHeadgearStyle;
  femaleStyle: FemaleOutfitStyle;
  facialHair: MaleFacialHairStyle;
  outdoorFootwear: FootwearStyle;
  shortSleeves: boolean;
  usesGhutra?: boolean;
  usesBatikTexture?: boolean;
  hasKameezSkirt?: boolean;
  hasSarongWrap?: boolean;
  hasDjellabaHood?: boolean;
  wearingSocks?: boolean;
  sockHex?: number;
  sarongHex?: number;
  parentSeedIndex: number;
  childRadialOffset: number;
  lap: number;
  phase: number;
  speed: number;
  heightScale: number;
  widthScale: number;
  strideOffset: number;
  skinHex: number;
  garmentHex: number;
  pantsHex: number;
  shirtOrJacketHex: number;
  shoeHex: number;
  hijabOrHairHex: number;
  taqiyahHex: number;
  shemaghHex: number;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseYaw: number;
  laneSpread: number;
  actionRole?: KaabaActionRole;
  waypoints?: Array<[number, number, number]>;
  waypointDists?: number[];
  totalPathDist?: number;
  evenLap?: number;
  oddLap?: number;
  safaStandX?: number;
  safaStandZ?: number;
  marwahStandX?: number;
  marwahStandZ?: number;
}

export interface CarpetWorshipperSeed {
  kind: 'pray' | 'quran' | 'sit' | 'sleep';
  isFemale: boolean;
  isElderly: boolean;
  isIhram: boolean;
  hasTaqiyah: boolean;
  maleOutfit: MaleOutfitStyle;
  maleHeadgear: MaleHeadgearStyle;
  femaleStyle: FemaleOutfitStyle;
  facialHair: MaleFacialHairStyle;
  shortSleeves: boolean;
  usesGhutra?: boolean;
  usesBatikTexture?: boolean;
  hasKameezSkirt?: boolean;
  hasSarongWrap?: boolean;
  hasDjellabaHood?: boolean;
  wearingSocks?: boolean;
  sockHex?: number;
  sarongHex?: number;
  sitVariant: number;
  sleepSide: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  heightScale: number;
  widthScale: number;
  skinHex: number;
  garmentHex: number;
  pantsHex: number;
  shirtOrJacketHex: number;
  hijabOrHairHex: number;
  taqiyahHex: number;
  shemaghHex: number;
  coverHex: number;
  hasRehal: boolean;
}

export interface WheelchairAgent {
  arena: 'mataf' | 'masa';
  lap: number;
  phase: number;
  speed: number;
  hasAttendant: boolean;
  group: THREE.Group;
  wheelL: THREE.Group;
  wheelR: THREE.Group;
  attendantLegL?: THREE.Mesh;
  attendantLegR?: THREE.Mesh;
  armL: THREE.Mesh;
  armR: THREE.Mesh;
  wheelAngle: number;
}

export interface ElectricCartAgent {
  laneHalfOffset: number;
  phase: number;
  speed: number;
  group: THREE.Group;
  wheels: THREE.Group[];
  wheelAngle: number;
}

export type MaqamWorshipperRole = 'cycle' | 'starting' | 'finishing' | 'arriving';

export interface MaqamWorshipperConfig {
  role: MaqamWorshipperRole;
  rig: HeroCharacterRig;
  spotX: number;
  spotZ: number;
  qiblaYaw: number;
  waypoints: Array<[number, number]>;
  segCumDist: number[];
  totalPathDist: number;
  tStart: number;
  tTurn: number;
  tMoveEnd: number;
  prayDuration: number;
  initPrayPhase: number;
  charType: HeroCharacterType;
  regularClothes: boolean;
  maleOutfit?: MaleOutfitStyle;
  maleHeadgear?: MaleHeadgearStyle;
  femaleStyle?: FemaleOutfitStyle;
  facialHair?: MaleFacialHairStyle;
}

export function getKaabaSanctuaryBoundaryR(theta: number): number {
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  const rectR = Math.min(
    3.64 / Math.max(0.02, Math.abs(cosT)),
    4.14 / Math.max(0.02, Math.abs(sinT))
  );
  if (sinT >= 0) return rectR;
  const hijrR = -4.45 * sinT + Math.sqrt(Math.max(0, 19.8025 * sinT * sinT + 1.82));
  return Math.max(rectR, hijrR);
}

export function sampleInnerKaabaTawafPoint(
  ringIndex0to3: number,
  t0to1: number,
  out = new THREE.Vector3()
): THREE.Vector3 {
  const theta = Math.PI / 4 - t0to1 * Math.PI * 2;
  const baseR = getKaabaSanctuaryBoundaryR(theta);
  let dTheta = theta - 0.859;
  while (dTheta > Math.PI) dTheta -= Math.PI * 2;
  while (dTheta < -Math.PI) dTheta += Math.PI * 2;
  // Curve smoothly around the dense Black Stone crowd pocket at the SE corner
  const blackStoneBulge = Math.exp(-(dTheta * dTheta) / 0.22) * 2.15;
  const ringOffset = 1.08 + ringIndex0to3 * 0.98;
  let r = baseR + ringOffset + blackStoneBulge;

  // Smoothly curve inner Tawaf rings clear of Maqam Ibrahim's octagonal base on the East side
  const maqamAngle = Math.atan2(HARAM_DIMENSIONS.maqamZ, HARAM_DIMENSIONS.maqamX);
  const maqamDist = Math.hypot(HARAM_DIMENSIONS.maqamX, HARAM_DIMENSIONS.maqamZ);
  let dMaqam = theta - maqamAngle;
  while (dMaqam > Math.PI) dMaqam -= Math.PI * 2;
  while (dMaqam < -Math.PI) dMaqam += Math.PI * 2;
  const maqamZone = Math.exp(-(dMaqam * dMaqam) / 0.14);
  const maxInnerR = maqamDist - 1.65;
  if (r > maxInnerR && maqamZone > 0.01) {
    r = THREE.MathUtils.lerp(r, maxInnerR, maqamZone);
  }

  return out.set(Math.cos(theta) * r, 0.2, Math.sin(theta) * r);
}

export function sampleTawafPoint(
  lapIndex0to6: number,
  t0to1: number,
  out = new THREE.Vector3()
): THREE.Vector3 {
  const theta = Math.PI / 4 - t0to1 * Math.PI * 2;
  const rBase = 13.6 + lapIndex0to6 * 1.45;
  const hijrClearance = Math.max(0, -Math.sin(theta)) * 2.1;
  const maqamAngle = Math.atan2(HARAM_DIMENSIONS.maqamZ, HARAM_DIMENSIONS.maqamX);
  const maqamOuterClearR = Math.hypot(HARAM_DIMENSIONS.maqamX, HARAM_DIMENSIONS.maqamZ) + 1.85;
  let dMaqam = theta - maqamAngle;
  while (dMaqam > Math.PI) dMaqam -= Math.PI * 2;
  while (dMaqam < -Math.PI) dMaqam += Math.PI * 2;
  const maqamGuard = Math.exp(-(dMaqam * dMaqam) / 0.12) * Math.max(0, maqamOuterClearR - rBase);
  const r = rBase + hijrClearance + maqamGuard;
  return out.set(Math.cos(theta) * r, 0.2, Math.sin(theta) * r);
}

export const MASA_BASE_FLOOR_Y = 0.15;
export const MASA_SUMMIT_TERRACE_Y = 2.20;
export const MASA_ROCK_SUMMIT_Y = 2.68;
export const MASA_RAMP_START_Z = 46.0;
export const MASA_RAMP_END_Z = 65.5;
export const MASA_SUMMIT_STAND_Z = 67.2;

export const smoothstep01 = (edge0: number, edge1: number, x: number): number => {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * Architectural marble floor slab top surface along Z inside ground-floor Al-Mas'a:
 * - Middle ~70% (|z| <= 46.0, including Harwalah z in [12.5..37.5]) is completely flat at 0.15.
 * - Final ~15% approaching Safa (+Z) and Marwah (-Z) (46.0 <= |z| <= 65.5) smoothly ramps up to 2.20.
 * - Elevated Safa/Marwah summit terrace (65.5 <= |z| <= 75.5) holds level at 2.20,
 *   then descends cleanly (75.5..81.0) to 0.15 at Bab Al-Safa / Bab Al-Marwah exterior thresholds.
 */
export function getMasaFloorSlabY(z: number): number {
  const az = Math.abs(z);
  if (az <= MASA_RAMP_START_Z) return MASA_BASE_FLOOR_Y;
  if (az < MASA_RAMP_END_Z) {
    return (
      MASA_BASE_FLOOR_Y +
      smoothstep01(MASA_RAMP_START_Z, MASA_RAMP_END_Z, az) *
        (MASA_SUMMIT_TERRACE_Y - MASA_BASE_FLOOR_Y)
    );
  }
  if (az <= 75.5) return MASA_SUMMIT_TERRACE_Y;
  if (az < 81.0) {
    return (
      MASA_SUMMIT_TERRACE_Y -
      smoothstep01(75.5, 81.0, az) * (MASA_SUMMIT_TERRACE_Y - MASA_BASE_FLOOR_Y)
    );
  }
  return MASA_BASE_FLOOR_Y;
}

/**
 * Walkable ground elevation inside ground-floor Al-Mas'a including the sloped granite
 * rock shelf atop Mount Safa (+Z) and Mount Marwah (-Z).
 */
export function getMasaGroundHeightAt(x: number, z: number): number {
  const masaX = HARAM_DIMENSIONS.masaX;
  if (x < masaX - 14.5 || x > masaX + 14.5 || Math.abs(z) > 82.0) {
    return MASA_BASE_FLOOR_Y;
  }
  const slabY = getMasaFloorSlabY(z);
  const az = Math.abs(z);
  const dx = Math.abs(x - masaX);
  if (az <= MASA_RAMP_END_Z || az >= 73.5 || dx >= 9.5) {
    return slabY;
  }
  const rockRiseZ =
    az < 67.0
      ? smoothstep01(MASA_RAMP_END_Z, 67.0, az)
      : az <= 72.2
        ? 1
        : 1 - smoothstep01(72.2, 73.5, az);
  const rockScaleX = 1 - smoothstep01(6.8, 9.5, dx);
  return slabY + rockRiseZ * rockScaleX * (MASA_ROCK_SUMMIT_Y - MASA_SUMMIT_TERRACE_Y);
}

/**
 * Finite-difference longitudinal terrain slope (dy / dz) inside ground-floor Al-Mas'a.
 */
export function getMasaTerrainSlopeZ(x: number, z: number): number {
  const eps = 0.25;
  return (getMasaGroundHeightAt(x, z + eps) - getMasaGroundHeightAt(x, z - eps)) / (2 * eps);
}

export function sampleSaiPoint(
  lapIndex0to6: number,
  t0to1: number,
  out = new THREE.Vector3(),
  customY?: number
): THREE.Vector3 {
  const isGoingNorth = lapIndex0to6 % 2 === 0; // Laps 1,3,5,7 Safa -> Marwah
  const laneRank = Math.floor(lapIndex0to6 / 2);
  // Keep pedestrian tracks centered inside the widened 2x marble naves between central columns [70.22..76.58] and outer colonnades [60.94..85.86]
  const laneX = isGoingNorth ? 78.30 + laneRank * 1.85 : 68.20 - laneRank * 2.15;
  const z = isGoingNorth
    ? MASA_RAMP_END_Z - t0to1 * (MASA_RAMP_END_Z * 2)
    : -MASA_RAMP_END_Z + t0to1 * (MASA_RAMP_END_Z * 2);
  // Gentle curve inward toward center axis (x=HARAM_DIMENSIONS.masaX) ONLY past the central colonnades (|z| > 58.2) at Safa/Marwah ends
  const endBlend = Math.max(0, 1 - Math.min(t0to1, 1 - t0to1) / 0.040);
  const smoothBlend = endBlend * endBlend * (3 - 2 * endBlend);
  const x = THREE.MathUtils.lerp(laneX, HARAM_DIMENSIONS.masaX, smoothBlend * 0.72);
  const y = customY !== undefined ? customY : getMasaGroundHeightAt(x, z);
  return out.set(x, y, z);
}

/**
 * Samples a continuous, constant-speed closed bidirectional loop inside Al-Mas'a's
 * central mobility corridor (East lane x = masaX + laneHalfOffset going North Safa -> Marwah,
 * West lane x = masaX - laneHalfOffset returning South Marwah -> Safa, with smooth U-turns at both ends).
 */
export function sampleMasaMobilityLoop(
  laneHalfOffset: number,
  t0to1: number,
  out = new THREE.Vector3()
): THREE.Vector3 {
  const masaX = HARAM_DIMENSIONS.masaX;
  const straightHalfZ = 57.4;
  const turnRadiusZ = 1.95;
  const straightLen = straightHalfZ * 2;
  const turnLen = Math.PI * ((laneHalfOffset + turnRadiusZ) * 0.5);
  const totalLen = straightLen * 2 + turnLen * 2;
  const wrapped = ((t0to1 % 1) + 1) % 1;
  let d = wrapped * totalLen;

  if (d < straightLen) {
    // East lane: Northbound (Safa +Z -> Marwah -Z)
    const u = d / straightLen;
    const x = masaX + laneHalfOffset;
    const z = straightHalfZ - u * straightLen;
    return out.set(x, getMasaGroundHeightAt(x, z), z);
  }
  d -= straightLen;
  if (d < turnLen) {
    // Marwah smooth U-turn (-Z end)
    const theta = (d / turnLen) * Math.PI;
    const x = masaX + Math.cos(theta) * laneHalfOffset;
    const z = -straightHalfZ - Math.sin(theta) * turnRadiusZ;
    return out.set(x, getMasaGroundHeightAt(x, z), z);
  }
  d -= turnLen;
  if (d < straightLen) {
    // West lane: Southbound (Marwah -Z -> Safa +Z)
    const u = d / straightLen;
    const x = masaX - laneHalfOffset;
    const z = -straightHalfZ + u * straightLen;
    return out.set(x, getMasaGroundHeightAt(x, z), z);
  }
  d -= straightLen;
  // Safa smooth U-turn (+Z end)
  const theta = (d / turnLen) * Math.PI;
  const x = masaX - Math.cos(theta) * laneHalfOffset;
  const z = straightHalfZ + Math.sin(theta) * turnRadiusZ;
  return out.set(x, getMasaGroundHeightAt(x, z), z);
}

const SAI_CORRIDOR_LEN = MASA_RAMP_END_Z * 2; // 131m (+65.5 to -65.5)
const SAI_FAST_SPEED_MULT = 1.7;
const SAI_FAST_WEIGHT = 25 / SAI_FAST_SPEED_MULT;
export const SAI_EVEN_U_START = (MASA_RAMP_END_Z - 37.5) / SAI_CORRIDOR_LEN;
export const SAI_EVEN_U_END = (MASA_RAMP_END_Z - 12.5) / SAI_CORRIDOR_LEN;
export const SAI_ODD_U_START = (12.5 + MASA_RAMP_END_Z) / SAI_CORRIDOR_LEN;
export const SAI_ODD_U_END = (37.5 + MASA_RAMP_END_Z) / SAI_CORRIDOR_LEN;
const SAI_TOTAL_TIME_WEIGHT =
  (MASA_RAMP_END_Z - 37.5) + SAI_FAST_WEIGHT + (12.5 + MASA_RAMP_END_Z);
const SAI_EVEN_T_START = (MASA_RAMP_END_Z - 37.5) / SAI_TOTAL_TIME_WEIGHT;
const SAI_EVEN_T_END = ((MASA_RAMP_END_Z - 37.5) + SAI_FAST_WEIGHT) / SAI_TOTAL_TIME_WEIGHT;
const SAI_ODD_T_START = (12.5 + MASA_RAMP_END_Z) / SAI_TOTAL_TIME_WEIGHT;
const SAI_ODD_T_END = ((12.5 + MASA_RAMP_END_Z) + SAI_FAST_WEIGHT) / SAI_TOTAL_TIME_WEIGHT;

export const mapSaiSpeedProgress = (t: number, lapIdx: number): number => {
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  const isEven = lapIdx % 2 === 0;
  const tStart = isEven ? SAI_EVEN_T_START : SAI_ODD_T_START;
  const tEnd = isEven ? SAI_EVEN_T_END : SAI_ODD_T_END;
  const uStart = isEven ? SAI_EVEN_U_START : SAI_ODD_U_START;
  const uEnd = isEven ? SAI_EVEN_U_END : SAI_ODD_U_END;
  if (clamped < tStart) {
    return (clamped / tStart) * uStart;
  }
  if (clamped <= tEnd) {
    return uStart + ((clamped - tStart) / (tEnd - tStart)) * (uEnd - uStart);
  }
  return uEnd + ((clamped - tEnd) / (1 - tEnd)) * (1 - uEnd);
};

export const mergePartGeometries = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const nonIndexed = parts.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g.clone();
    if (!ni.getAttribute('normal')) ni.computeVertexNormals();
    g.dispose();
    return ni;
  });
  let totalVerts = 0;
  for (let i = 0; i < nonIndexed.length; i++) {
    totalVerts += nonIndexed[i].getAttribute('position').count;
  }
  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  const uvArr = new Float32Array(totalVerts * 2);
  let offset = 0;
  for (let i = 0; i < nonIndexed.length; i++) {
    const p = nonIndexed[i].getAttribute('position');
    const n = nonIndexed[i].getAttribute('normal');
    const uv = nonIndexed[i].getAttribute('uv');
    for (let v = 0; v < p.count; v++) {
      const idx = (offset + v) * 3;
      const idx2 = (offset + v) * 2;
      posArr[idx] = p.getX(v);
      posArr[idx + 1] = p.getY(v);
      posArr[idx + 2] = p.getZ(v);
      if (n) {
        normArr[idx] = n.getX(v);
        normArr[idx + 1] = n.getY(v);
        normArr[idx + 2] = n.getZ(v);
      }
      if (uv) {
        uvArr[idx2] = uv.getX(v);
        uvArr[idx2 + 1] = uv.getY(v);
      } else {
        uvArr[idx2] = p.getX(v) * 0.5 + 0.5;
        uvArr[idx2 + 1] = p.getY(v) * 0.5 + 0.5;
      }
    }
    offset += p.count;
    nonIndexed[i].dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  merged.computeBoundingSphere();
  return merged;
};

export const lerpCrowdYaw = (a: number, b: number, t: number): number => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

export const sampleWaypointLoop = (
  waypoints: Array<[number, number, number]>,
  dists: number[],
  totalDist: number,
  u0to1: number,
  out: THREE.Vector3
) => {
  const wrapped = ((u0to1 % 1) + 1) % 1;
  const targetD = wrapped * totalDist;
  const count = waypoints.length;
  for (let i = 0; i < count; i++) {
    const d0 = dists[i];
    const d1 = dists[i + 1];
    if (targetD <= d1 || i === count - 1) {
      const span = Math.max(0.001, d1 - d0);
      const f = THREE.MathUtils.clamp((targetD - d0) / span, 0, 1);
      const p0 = waypoints[i];
      const p1 = waypoints[(i + 1) % count];
      return out.set(
        THREE.MathUtils.lerp(p0[0], p1[0], f),
        THREE.MathUtils.lerp(p0[1], p1[1], f),
        THREE.MathUtils.lerp(p0[2], p1[2], f)
      );
    }
  }
  return out.set(waypoints[0][0], waypoints[0][1], waypoints[0][2]);
};
