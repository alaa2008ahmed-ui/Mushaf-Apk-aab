import * as THREE from 'three';
import {
  NABAWI_DIMENSIONS,
  NABAWI_FOOTPRINT_POLYGON,
  NabawiGateInfo,
} from '../masjidNabawi3DData';
import {
  createAcGrilleLouverTexture,
  createCourtyardAblaqStoneTexture,
  createCourtyardColumnTexture,
  createCourtyardLatticeTexture,
  createCourtyardSpandrelStoneTexture,
  createDatePalmFrondTexture,
  createDatePalmTrunkTexture,
  createGreenDomeDrumTexture,
  createGreenDomeRibbedTexture,
  createGreenDomeWhiteBaseTexture,
  createInteriorAblaqStoneTexture,
  createInteriorGoldCapitalTexture,
  createInteriorGreyImpostTexture,
  createInteriorHistoricCupolaTexture,
  createInteriorMarbleColumnTexture,
  createInteriorSpandrelStoneTexture,
  createMetallicDomeDrumTexture,
  createMinaretArchLanternTexture,
  createMinaretBalconyLatticeTexture,
  createMinaretExpansionChevronTexture,
  createMinaretMamlukChevronTexture,
  createMinaretStoneShaftTexture,
  createMushafCabinetWoodTexture,
  createMushafVolumeTexture,
  createNabawiCourtyardMarbleTexture,
  createNabawiRoofSurfaceTexture,
  createOldHaramAblaqStoneTexture,
  createOldHaramRedShaftTexture,
  createOldHaramStoneImpostTexture,
  createOldHaramStoneShaftTexture,
  createRawdahCorinthianCapitalTexture,
  createRawdahDadoTexture,
  createRawdahNeckCollarTexture,
  createRawdahShaftTexture,
  createRibbedMetallicDomeTexture,
  createUmbrellaCanopyTopTexture,
  createUmbrellaCanopyUnderTexture,
  createUmbrellaCapitalTexture,
  createUmbrellaClosedCapTexture,
  createUmbrellaClosedSleeveTexture,
  createUmbrellaGraniteShaftTexture,
  createUmbrellaGreyCollarTexture,
  createUmbrellaLanternGlassTexture,
} from '../masjidNabawi3DTextures';
import {
  createRealisticSkyDome,
  type LightingPreset,
  type RealisticSkySystem,
} from '../../shared/environment/realisticSkyDome';
import type {
  DoorwayPortal,
  ObstacleColliderSet,
} from '../../shared/crowdAndPrayer/unifiedCrowdAvoidance';
import type { PrayerSyncMode } from '../../shared/crowdAndPrayer/unifiedPrayerSystem';
import type { AdaptiveQualityState } from '../../shared/performance/threePerformanceOptimizer';
import type { NabawiCrowdSystemHandles } from '../nabawiCrowdSystem';
import type { RecitationDisplayInfo } from '../../shared/crowdAndPrayer/livePrayerAudioSequencer';

export type MadinahPrayerId = 'fajr' | 'dhuhr' | 'jumuah' | 'asr' | 'maghrib' | 'isha';
export type MadinahPrayerStageJump =
  | 'preparation'
  | 'praying'
  | 'tasleem'
  | 'post_peace'
  | 'despawning';
export type MadinahLivePrayerPhase =
  | 'NORMAL'
  | 'ADHAN_PREPARATION'
  | 'PRAYING'
  | 'POST_PRAYER_PEACE'
  | 'DESPAWNING';

export interface MadinahLivePrayerSnapshot {
  active: boolean;
  isPreview: boolean;
  autoLiveEnabled: boolean;
  madinahClock: string;
  phase: MadinahLivePrayerPhase;
  prayer: {
    id: MadinahPrayerId;
    nameAr: string;
    nameEn: string;
    rakahs: 2 | 3 | 4;
    preSunnahRakahs?: 2 | 4;
    postSunnahRakahs?: 0 | 2;
    iqamahDelayMin: number;
    prayerDurSec: number;
  } | null;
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
  crowdPaused?: boolean;
  crowdSpeedScale?: number;
  crowdDensityScale?: number;
  janazahActive?: boolean;
  janazahElapsedSec?: number;
  janazahDurationSec?: number;
  iqamahStandActive?: boolean;
  fillProgress: number;
  despawnProgress: number;
  nextPrayer: {
    id: MadinahPrayerId;
    nameAr: string;
    nameEn: string;
    rakahs: 2 | 3 | 4;
    adhanMadinahClock: string;
    iqamahMadinahClock: string;
  } | null;
  nextPrayerInSec: number;
  previewTimeScale: number;
  previewPaused: boolean;
  totalWorshippers: number;
  zoneCounts: [number, number, number, number];
  audioMuted?: boolean;
  autoplayBlocked?: boolean;
  audioStepKind?: string;
  recitationInfo?: RecitationDisplayInfo | null;
}

export interface MadinahLivePrayerHandles {
  getSnapshot: () => MadinahLivePrayerSnapshot;
  subscribe: (listener: (snap: MadinahLivePrayerSnapshot) => void) => () => void;
  setAutoLiveEnabled: (enabled: boolean) => void;
  startPreviewPrayer: (
    prayerId: MadinahPrayerId,
    opts?: {
      startStage?: MadinahPrayerStageJump;
      prepRemainingSec?: number;
      timeScale?: number;
    }
  ) => void;
  jumpPreviewToStage: (stage: MadinahPrayerStageJump) => void;
  setPreviewTimeScale: (scale: number) => void;
  setPreviewPaused: (paused: boolean) => void;
  stopPreviewMode: () => void;
  toggleAudioMute: () => boolean;
  setAudioMuted: (muted: boolean) => void;
  unlockAudio: (forceUnmute?: boolean) => void;
}

export interface NabawiSceneHandles {
  root: THREE.Group;
  sunLight: THREE.DirectionalLight;
  gateHitboxes: THREE.Mesh[];
  applyLighting: (
    preset: LightingPreset,
    scene: THREE.Scene,
    hasEnvMap?: boolean,
    isEcoMode?: boolean
  ) => void;
  setUmbrellasTargetOpen: (open: boolean, instant?: boolean) => void;
  getUmbrellaOpenFactor: () => number;
  setSlidingDomesTargetOpen: (open: boolean) => void;
  getSlidingDomesOpenFactor: () => number;
  setHighlightGate: (gate: NabawiGateInfo | null) => void;
  setPrayerSyncMode: (mode: PrayerSyncMode) => void;
  madinahLivePrayer: MadinahLivePrayerHandles;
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
  raycastStructure: (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    nearDist?: number,
    farDist?: number,
    outPoint?: THREE.Vector3
  ) => number;
  resolveWalkCollision: (
    x: number,
    z: number,
    bodyRadius?: number,
    out?: THREE.Vector3
  ) => THREE.Vector3;
  isWorldPointVisible: (
    camPos: THREE.Vector3,
    targetPoint: THREE.Vector3,
    clearanceMargin?: number
  ) => boolean;
  update: (
    elapsed: number,
    delta: number,
    cameraPos?: THREE.Vector3,
    camera?: THREE.Camera,
    qualityState?: AdaptiveQualityState
  ) => void;
  dispose: () => void;
}

export interface BuildMasjidNabawiSceneOptions {
  /**
   * When true (default in browser), builds core plaza/mosque/minarets/Green Dome immediately
   * and schedules secondary heavy sections (umbrellas, plaza kiosks, interior details, Rawdah,
   * Baqi', and crowd system) incrementally across subsequent animation frames so the 3D view
   * opens without main-thread stutter.
   */
  deferBuild?: boolean;
}

export interface WallAabb {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CircleCol {
  x: number;
  z: number;
  r: number;
}

export interface EnvCompensatedMatEntry {
  mat: THREE.MeshStandardMaterial;
  baseMetalness: number;
  baseRoughness: number;
  baseEmissiveHex: number;
  noEnvEmissiveHex?: number;
}

export const BAQI_BOUNDS = {
  minX: 188.0,
  maxX: 324.0,
  minZ: -10.0,
  maxZ: 128.0,
  gateZ: 52.0,
  gateHalfW: 5.0,
  wallH: 4.5,
} as const;

export interface PendingManualWalkPlayerState {
  active: boolean;
  moving: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  radius?: number;
}

export interface NabawiSceneContext {
  root: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
  track: <T extends { dispose: () => void }>(item: T) => T;
  mergeStaticGeos: (parts: THREE.BufferGeometry[]) => THREE.BufferGeometry;
  maxAniso: number;
  D: typeof NABAWI_DIMENSIONS;
  wallAabbs: WallAabb[];
  circleCols: CircleCol[];
  nabawiDoorways: DoorwayPortal[];
  nabawiColliders: ObstacleColliderSet;
  collidersReady: boolean;
  pushLocalGateAabb: (
    gx: number,
    gz: number,
    rotY: number,
    lx: number,
    lz: number,
    hx: number,
    hz: number
  ) => void;
  occluderMeshes: THREE.Object3D[];
  gateHitboxes: THREE.Mesh[];
  _dummy: THREE.Object3D;

  skyDome: RealisticSkySystem;
  lights: {
    ambientLight: THREE.AmbientLight;
    hemiLight: THREE.HemisphereLight;
    sunLight: THREE.DirectionalLight;
    fillLight: THREE.DirectionalLight;
    rawdahGlowLight: THREE.PointLight;
    hujrahGlowLight: THREE.PointLight;
  };

  textures: {
    marbleTex: THREE.CanvasTexture;
    interiorMarbleTex: THREE.CanvasTexture;
    ptfeCanopyTopTex: THREE.CanvasTexture;
    ptfeCanopyUnderTex: THREE.CanvasTexture;
  };

  mats: {
    creamMarbleMat: THREE.MeshStandardMaterial;
    darkGraniteMat: THREE.MeshStandardMaterial;
    warmStoneMat: THREE.MeshStandardMaterial;
    goldMat: THREE.MeshStandardMaterial;
    nightGoldGlowMat: THREE.MeshStandardMaterial;
    bronzeMat: THREE.MeshStandardMaterial;
    greenDomeMat: THREE.MeshStandardMaterial;
    greenDomeRibbedMat: THREE.MeshStandardMaterial;
    greenDomeDrumMat: THREE.MeshStandardMaterial;
    greenDomeWhiteBaseMat: THREE.MeshStandardMaterial;
    whiteMasonryMat: THREE.MeshStandardMaterial;
    ribbedMetallicDomeMat: THREE.MeshStandardMaterial;
    metallicDomeDrumMat: THREE.MeshStandardMaterial;
    roofPavingMat: THREE.MeshStandardMaterial;
    interiorMarbleMat: THREE.MeshStandardMaterial;
    interiorGoldCapMat: THREE.MeshStandardMaterial;
    interiorGreyImpostMat: THREE.MeshStandardMaterial;
    interiorAblaqMat: THREE.MeshStandardMaterial;
    interiorSpandrelMat: THREE.MeshStandardMaterial;
    interiorCupolaMat: THREE.MeshStandardMaterial;
    darkAcVentMat: THREE.MeshStandardMaterial;
    acBezelMat: THREE.MeshStandardMaterial;
    rawdahDadoMat: THREE.MeshStandardMaterial;
    rawdahShaftMat: THREE.MeshStandardMaterial;
    rawdahNeckCollarMat: THREE.MeshStandardMaterial;
    rawdahCapMat: THREE.MeshStandardMaterial;
    terracottaRimMat: THREE.MeshStandardMaterial;
    oldHaramRedShaftMat: THREE.MeshStandardMaterial;
    oldHaramStoneShaftMat: THREE.MeshStandardMaterial;
    oldHaramImpostMat: THREE.MeshStandardMaterial;
    oldHaramAblaqMat: THREE.MeshStandardMaterial;
    courtyardFloralShaftMat: THREE.MeshStandardMaterial;
    courtyardAblaqMat: THREE.MeshStandardMaterial;
    courtyardSpandrelMat: THREE.MeshStandardMaterial;
    courtyardLatticeMat: THREE.MeshStandardMaterial;
    darkWoodMat: THREE.MeshStandardMaterial;
    mushafWoodMat: THREE.MeshStandardMaterial;
    mushafBooksMat: THREE.MeshStandardMaterial;
    mushafPagesMat: THREE.MeshStandardMaterial;
    chromeMat: THREE.MeshStandardMaterial;
    whiteSteelMat: THREE.MeshStandardMaterial;
    ptfeCanopyTopMat: THREE.MeshStandardMaterial;
    ptfeCanopyUnderMat: THREE.MeshStandardMaterial;
    ptfePeakTopMat: THREE.MeshStandardMaterial;
    ptfePeakUnderMat: THREE.MeshStandardMaterial;
    umbPlinthMat: THREE.MeshStandardMaterial;
    umbGraniteMat: THREE.MeshStandardMaterial;
    umbCapitalMat: THREE.MeshStandardMaterial;
    umbGreyCollarMat: THREE.MeshStandardMaterial;
    umbChampagneArmMat: THREE.MeshStandardMaterial;
    umbFanMat: THREE.MeshStandardMaterial;
    umbFanInnerMat: THREE.MeshStandardMaterial;
    umbLanternGlassMat: THREE.MeshStandardMaterial;
    umbClosedSleeveMat: THREE.MeshStandardMaterial;
    umbClosedCapMat: THREE.MeshStandardMaterial;
    lampGlowMat: THREE.MeshStandardMaterial;
    minaretStoneMat: THREE.MeshStandardMaterial;
    minaretStoneWarmMat: THREE.MeshStandardMaterial;
    minaretLatticeMat: THREE.MeshStandardMaterial;
    minaretExpChevronMat: THREE.MeshStandardMaterial;
    minaretMamlukChevronMat: THREE.MeshStandardMaterial;
    minaretArchLanternMat: THREE.MeshStandardMaterial;
    minaretDarkVoidMat: THREE.MeshStandardMaterial;
    minaretIronRailMat: THREE.MeshStandardMaterial;
    minaretBrickAccentMat: THREE.MeshStandardMaterial;
    marblePlazaMat: THREE.MeshStandardMaterial;
    palmTrunkMat: THREE.MeshStandardMaterial;
    palmFrondMat: THREE.MeshStandardMaterial;
  };

  envCompensatedMats: EnvCompensatedMatEntry[];
  registerEnvCompensatedMat: (entry: EnvCompensatedMatEntry) => void;
  lightingSyncedCallbacks: Array<
    (preset: LightingPreset, noEnv: boolean, fullBrightEco: boolean) => void
  >;

  mosqueFootprintShape: THREE.Shape;
  polyN: number;
  courtyardCenters: Array<[number, number]>;
  isInInternalCourtyard: (x: number, z: number, margin?: number) => boolean;

  fountainCoords: Array<[number, number]>;
  extZamzamSpots: Array<{ x: number; z: number; rotY: number }>;
  columnCoords: Array<[number, number]>;
  rawdahCompanionCols: Array<{ x: number; z: number; labelAr: string; xzScale?: number }>;
  minaretCrescentGroup: THREE.Mesh[];

  gateHighlightRing: THREE.Mesh | null;
  crowdSystem: NabawiCrowdSystemHandles | null;
  madinahLivePrayer?: MadinahLivePrayerHandles & {
    shouldPauseCrowd?: boolean;
    crowdSpeedScale?: number;
    crowdDensityScale?: number;
    hideConflictingSceneCrowd?: boolean;
  };
  prayerSyncMode: PrayerSyncMode;
  pendingManualWalkPlayer: PendingManualWalkPlayerState | null;

  umbState: {
    linearProgress: number;
    openFactor: number;
    targetOpen: number;
    lastApplied: number;
  };
  applyUmbrellaArticulation: ((openFactor: number) => void) | null;

  domesState: {
    openFactor: number;
    targetOpen: number;
    lastApplied: number;
  };
  applySlidingDomesPosition: ((openFactor: number) => void) | null;

  buildFinialStemParts: (
    parts: THREE.BufferGeometry[],
    baseY: number,
    scale?: number
  ) => number;
  buildRibbedDomeLathe: (
    profile: THREE.Vector2[],
    radialSegs: number,
    ribCount: number,
    ribDepth: number
  ) => THREE.BufferGeometry;
  buildHistoricOctPlinthGeo: (
    baseR?: number,
    topR?: number,
    h?: number
  ) => THREE.BufferGeometry;
  buildGoldCapitalGeo: (flareTop?: number, capH?: number) => THREE.BufferGeometry;
  buildGreyImpostGeo: () => THREE.BufferGeometry;
  getSharedGreyImpostGeo: () => THREE.BufferGeometry;
}

export function createNabawiSceneContext(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl = false
): NabawiSceneContext {
  const root = new THREE.Group();
  root.name = 'masjidNabawiRoot';

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const mergeStaticGeos = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
    const converted = parts.map((g) => (g.index ? g.toNonIndexed() : g));
    let totalVerts = 0;
    for (const g of converted) totalVerts += g.attributes.position.count;
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const uv = new Float32Array(totalVerts * 2);
    let o3 = 0;
    let o2 = 0;
    for (let i = 0; i < converted.length; i++) {
      const g = converted[i];
      const pAttr = g.attributes.position;
      const nAttr = g.attributes.normal;
      const uAttr = g.attributes.uv;
      for (let v = 0; v < pAttr.count; v++) {
        pos[o3] = pAttr.getX(v);
        pos[o3 + 1] = pAttr.getY(v);
        pos[o3 + 2] = pAttr.getZ(v);
        if (nAttr) {
          norm[o3] = nAttr.getX(v);
          norm[o3 + 1] = nAttr.getY(v);
          norm[o3 + 2] = nAttr.getZ(v);
        }
        if (uAttr) {
          uv[o2] = uAttr.getX(v);
          uv[o2 + 1] = uAttr.getY(v);
        }
        o3 += 3;
        o2 += 2;
      }
      if (converted[i] !== parts[i]) converted[i].dispose();
      parts[i].dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return merged;
  };

  const maxAniso = isSoftwareGl
    ? 2
    : Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 4);

  const D = NABAWI_DIMENSIONS;
  const wallAabbs: WallAabb[] = [];
  const circleCols: CircleCol[] = [];
  const nabawiDoorways: DoorwayPortal[] = [];
  const nabawiColliders: ObstacleColliderSet = { aabbs: wallAabbs, circles: circleCols };
  const pushLocalGateAabb = (
    gx: number,
    gz: number,
    rotY: number,
    lx: number,
    lz: number,
    hx: number,
    hz: number
  ) => {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const wx = gx + lx * cos + lz * sin;
    const wz = gz - lx * sin + lz * cos;
    const rx = Math.abs(cos) * hx + Math.abs(sin) * hz;
    const rz = Math.abs(sin) * hx + Math.abs(cos) * hz;
    wallAabbs.push({ minX: wx - rx, maxX: wx + rx, minZ: wz - rz, maxZ: wz + rz });
  };
  const occluderMeshes: THREE.Object3D[] = [];
  const gateHitboxes: THREE.Mesh[] = [];
  const _dummy = new THREE.Object3D();

  // Shared PBR Materials
  const creamMarbleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xefe9de,
      roughness: 0.36,
      metalness: 0.04,
    })
  );
  const darkGraniteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4c3f37,
      roughness: 0.45,
      metalness: 0.08,
    })
  );
  const warmStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdfd0b8,
      roughness: 0.55,
      metalness: 0.05,
    })
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6be53,
      roughness: 0.24,
      metalness: 0.88,
      emissive: 0x4a3408,
      emissiveIntensity: 0.15,
    })
  );
  const nightGoldGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4cf67,
      roughness: 0.22,
      metalness: 0.82,
      emissive: 0xffc645,
      emissiveIntensity: 0.42,
    })
  );
  const bronzeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8d672b,
      roughness: 0.35,
      metalness: 0.78,
    })
  );
  const greenDomeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2a5a27,
      roughness: 0.42,
      metalness: 0.14,
      emissive: 0x05200e,
      emissiveIntensity: 0.14,
    })
  );
  const greenDomeRibbedTex = track(createGreenDomeRibbedTexture(maxAniso));
  const greenDomeRibbedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: greenDomeRibbedTex,
      roughness: 0.44,
      metalness: 0.12,
      emissive: 0x07240d,
      emissiveIntensity: 0.14,
    })
  );
  const greenDomeDrumTex = track(createGreenDomeDrumTexture(maxAniso));
  const greenDomeDrumMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: greenDomeDrumTex,
      roughness: 0.48,
      metalness: 0.08,
      emissive: 0x051c0a,
      emissiveIntensity: 0.10,
    })
  );
  const greenDomeWhiteBaseTex = track(createGreenDomeWhiteBaseTexture(maxAniso));
  const greenDomeWhiteBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: greenDomeWhiteBaseTex,
      roughness: 0.50,
      metalness: 0.03,
    })
  );
  const whiteMasonryMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4f1ea,
      roughness: 0.48,
      metalness: 0.03,
    })
  );
  const ribbedMetallicDomeTex = track(createRibbedMetallicDomeTexture(maxAniso));
  const ribbedMetallicDomeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ribbedMetallicDomeTex,
      roughness: 0.34,
      metalness: 0.42,
    })
  );
  const metallicDomeDrumTex = track(createMetallicDomeDrumTexture(maxAniso));
  const metallicDomeDrumMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: metallicDomeDrumTex,
      roughness: 0.52,
      metalness: 0.04,
    })
  );
  const roofPavingTex = track(createNabawiRoofSurfaceTexture(maxAniso));
  const roofPavingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roofPavingTex,
      roughness: 0.44,
      metalness: 0.04,
    })
  );
  // Photorealistic Interior Materials
  const interiorMarbleTex = track(createInteriorMarbleColumnTexture(maxAniso));
  const interiorMarbleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: interiorMarbleTex,
      roughness: 0.24,
      metalness: 0.04,
    })
  );
  const interiorGoldCapTex = track(createInteriorGoldCapitalTexture(maxAniso));
  const interiorGoldCapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: interiorGoldCapTex,
      roughness: 0.26,
      metalness: 0.84,
      emissive: 0x3b2a06,
      emissiveIntensity: 0.14,
    })
  );
  const interiorGreyImpostTex = track(createInteriorGreyImpostTexture(maxAniso));
  const interiorGreyImpostMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: interiorGreyImpostTex,
      roughness: 0.54,
      metalness: 0.05,
    })
  );
  const interiorAblaqTex = track(createInteriorAblaqStoneTexture(maxAniso));
  const interiorAblaqMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: interiorAblaqTex,
      roughness: 0.46,
      metalness: 0.04,
    })
  );
  const interiorSpandrelTex = track(createInteriorSpandrelStoneTexture(maxAniso));
  const interiorSpandrelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: interiorSpandrelTex,
      roughness: 0.52,
      metalness: 0.04,
    })
  );
  const interiorCupolaTex = track(createInteriorHistoricCupolaTexture(maxAniso));
  const interiorCupolaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: interiorCupolaTex,
      roughness: 0.34,
      metalness: 0.28,
      emissive: 0x3b1f09,
      emissiveIntensity: 0.16,
      side: THREE.BackSide,
    })
  );
  const darkAcVentTex = track(createAcGrilleLouverTexture(maxAniso));
  const darkAcVentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: darkAcVentTex,
      roughness: 0.46,
      metalness: 0.34,
    })
  );
  const acBezelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xa68c5e,
      roughness: 0.32,
      metalness: 0.68,
    })
  );
  const rawdahDadoMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createRawdahDadoTexture(maxAniso)),
      roughness: 0.28,
      metalness: 0.14,
    })
  );
  const rawdahShaftMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createRawdahShaftTexture(maxAniso)),
      roughness: 0.24,
      metalness: 0.05,
    })
  );
  const rawdahNeckCollarMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createRawdahNeckCollarTexture(maxAniso)),
      roughness: 0.34,
      metalness: 0.28,
    })
  );
  const rawdahCapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createRawdahCorinthianCapitalTexture(maxAniso)),
      roughness: 0.26,
      metalness: 0.84,
      emissive: 0x3b2a06,
      emissiveIntensity: 0.14,
    })
  );
  const terracottaRimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8b463b,
      roughness: 0.46,
      metalness: 0.12,
    })
  );
  const oldHaramRedShaftMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createOldHaramRedShaftTexture(maxAniso)),
      roughness: 0.28,
      metalness: 0.06,
    })
  );
  const oldHaramStoneShaftMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createOldHaramStoneShaftTexture(maxAniso)),
      roughness: 0.56,
      metalness: 0.04,
    })
  );
  const oldHaramImpostMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createOldHaramStoneImpostTexture(maxAniso)),
      roughness: 0.52,
      metalness: 0.05,
    })
  );
  const oldHaramAblaqMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createOldHaramAblaqStoneTexture(maxAniso)),
      roughness: 0.52,
      metalness: 0.04,
    })
  );
  const courtyardFloralShaftMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createCourtyardColumnTexture(maxAniso)),
      roughness: 0.26,
      metalness: 0.08,
    })
  );
  const courtyardAblaqMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createCourtyardAblaqStoneTexture(maxAniso)),
      roughness: 0.46,
      metalness: 0.05,
    })
  );
  const courtyardSpandrelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createCourtyardSpandrelStoneTexture(maxAniso)),
      roughness: 0.48,
      metalness: 0.04,
    })
  );
  const courtyardLatticeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createCourtyardLatticeTexture(maxAniso)),
      roughness: 0.58,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const darkWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4e321d,
      roughness: 0.62,
      metalness: 0.06,
    })
  );
  const mushafWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createMushafCabinetWoodTexture(maxAniso)),
      roughness: 0.48,
      metalness: 0.06,
    })
  );
  const mushafBooksMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createMushafVolumeTexture(maxAniso)),
      roughness: 0.42,
      metalness: 0.18,
    })
  );
  const mushafPagesMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4edd8,
      roughness: 0.84,
      metalness: 0.02,
    })
  );
  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.25,
      metalness: 0.85,
    })
  );
  const whiteSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.32,
      metalness: 0.42,
    })
  );
  const ptfeCanopyTopTex = track(createUmbrellaCanopyTopTexture(maxAniso));
  const ptfeCanopyUnderTex = track(createUmbrellaCanopyUnderTexture(maxAniso));
  const ptfeCanopyTopMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ptfeCanopyTopTex,
      roughness: 0.54,
      metalness: 0.02,
      emissive: 0x3b352c,
      emissiveIntensity: 0.06,
      side: THREE.BackSide,
    })
  );
  const ptfeCanopyUnderMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ptfeCanopyUnderTex,
      roughness: 0.56,
      metalness: 0.02,
      emissive: 0x26353a,
      emissiveIntensity: 0.07,
      side: THREE.FrontSide,
    })
  );
  const ptfePeakTopMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ptfeCanopyTopTex,
      roughness: 0.54,
      metalness: 0.02,
      emissive: 0x3b352c,
      emissiveIntensity: 0.06,
      side: THREE.FrontSide,
    })
  );
  const ptfePeakUnderMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ptfeCanopyUnderTex,
      roughness: 0.56,
      metalness: 0.02,
      emissive: 0x26353a,
      emissiveIntensity: 0.07,
      side: THREE.BackSide,
    })
  );
  const umbPlinthMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf7f5ef,
      roughness: 0.24,
      metalness: 0.05,
    })
  );
  const umbGraniteTex = track(createUmbrellaGraniteShaftTexture(maxAniso));
  const umbGraniteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: umbGraniteTex,
      roughness: 0.22,
      metalness: 0.06,
    })
  );
  const umbCapitalTex = track(createUmbrellaCapitalTexture(maxAniso));
  const umbCapitalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: umbCapitalTex,
      roughness: 0.30,
      metalness: 0.58,
    })
  );
  const umbGreyCollarTex = track(createUmbrellaGreyCollarTexture(maxAniso));
  const umbGreyCollarMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: umbGreyCollarTex,
      roughness: 0.28,
      metalness: 0.22,
    })
  );
  const umbChampagneArmMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf9fafb,
      roughness: 0.26,
      metalness: 0.30,
    })
  );
  const umbFanMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfafafa,
      roughness: 0.26,
      metalness: 0.14,
    })
  );
  const umbFanInnerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9aa3c,
      roughness: 0.26,
      metalness: 0.78,
    })
  );
  const umbLanternGlassTex = track(createUmbrellaLanternGlassTexture(maxAniso));
  const umbLanternGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: umbLanternGlassTex,
      emissive: 0xffd278,
      emissiveIntensity: 0.12,
      roughness: 0.24,
      metalness: 0.2,
    })
  );
  const umbClosedSleeveTex = track(createUmbrellaClosedSleeveTexture(maxAniso));
  const umbClosedSleeveMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: umbClosedSleeveTex,
      roughness: 0.30,
      metalness: 0.12,
    })
  );
  const umbClosedCapTex = track(createUmbrellaClosedCapTexture(maxAniso));
  const umbClosedCapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: umbClosedCapTex,
      roughness: 0.30,
      metalness: 0.22,
    })
  );
  const lampGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffd275,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    })
  );
  const minaretStoneTex = track(createMinaretStoneShaftTexture(maxAniso));
  const minaretStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: minaretStoneTex,
      roughness: 0.56,
      metalness: 0.04,
    })
  );
  const minaretStoneWarmMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe7d6bf,
      roughness: 0.54,
      metalness: 0.04,
    })
  );
  const minaretLatticeTex = track(createMinaretBalconyLatticeTexture(maxAniso));
  const minaretLatticeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: minaretLatticeTex,
      roughness: 0.55,
      metalness: 0.04,
    })
  );
  const minaretExpChevronTex = track(createMinaretExpansionChevronTexture(maxAniso));
  const minaretExpChevronMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: minaretExpChevronTex,
      roughness: 0.54,
      metalness: 0.05,
    })
  );
  const minaretMamlukChevronTex = track(createMinaretMamlukChevronTexture(maxAniso));
  const minaretMamlukChevronMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: minaretMamlukChevronTex,
      roughness: 0.54,
      metalness: 0.04,
    })
  );
  const minaretArchLanternTex = track(createMinaretArchLanternTexture(maxAniso));
  const minaretArchLanternMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: minaretArchLanternTex,
      roughness: 0.52,
      metalness: 0.05,
    })
  );
  const minaretDarkVoidMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x261e17,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const minaretIronRailMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2c3338,
      roughness: 0.42,
      metalness: 0.55,
    })
  );
  const minaretBrickAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7d2922,
      roughness: 0.62,
      metalness: 0.04,
    })
  );
  const marbleTex = track(createNabawiCourtyardMarbleTexture(34, 28, maxAniso));
  const marblePlazaMat = track(
    new THREE.MeshStandardMaterial({
      map: marbleTex,
      roughness: 0.38,
      metalness: 0.04,
    })
  );
  const palmTrunkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createDatePalmTrunkTexture(maxAniso)),
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const palmFrondMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createDatePalmFrondTexture(maxAniso)),
      transparent: false,
      alphaTest: 0.5,
      depthWrite: true,
      side: THREE.DoubleSide,
      roughness: 0.64,
      metalness: 0.04,
    })
  );

  // =========================================================================
  // STAGE 0: LIGHTING & REALISTIC SKY DOME
  // =========================================================================
  const skyDome = createRealisticSkyDome(track, 720);
  root.add(skyDome.group);

  const ambientLight = new THREE.AmbientLight(0xfff9ee, 0.25);
  root.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0xf8fbff, 0xa89278, 0.95);
  root.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff7e6, 1.85);
  sunLight.position.set(135, 145, -90);
  root.add(sunLight);

  const fillLight = new THREE.DirectionalLight(0xbfd8ff, 0.45);
  fillLight.position.set(-120, 75, 110);
  root.add(fillLight);

  const rawdahGlowLight = new THREE.PointLight(0xffe199, 1.4, 54, 1.2);
  rawdahGlowLight.position.set(27, 8.8, 46);
  root.add(rawdahGlowLight);

  const hujrahGlowLight = new THREE.PointLight(0xffe8a3, 1.1, 34, 1.3);
  hujrahGlowLight.position.set(36, 7.2, 54.5);
  root.add(hujrahGlowLight);

  // Build stepped polygon THREE.Shape matching real Al-Masjid an-Nabawi footprint
  const mosqueFootprintShape = (() => {
    const sh = new THREE.Shape();
    NABAWI_FOOTPRINT_POLYGON.forEach(([px, pz], idx) => {
      if (idx === 0) sh.moveTo(px, -pz);
      else sh.lineTo(px, -pz);
    });
    sh.closePath();
    return sh;
  })();
  const polyN = NABAWI_FOOTPRINT_POLYGON.length;

  const courtyardCenters: Array<[number, number]> = [
    [-50, -10],
    [0, -20],
    [50, -10],
  ];

  const isInInternalCourtyard = (x: number, z: number, margin = 0): boolean => {
    for (const [cx, cz] of courtyardCenters) {
      if (Math.abs(x - cx) < 15 - margin && Math.abs(z - cz) < 15 - margin) {
        return true;
      }
    }
    return false;
  };

  // Core env-compensated materials registry
  const envCompensatedMats: EnvCompensatedMatEntry[] = [
    { mat: creamMarbleMat, baseMetalness: 0.04, baseRoughness: 0.36, baseEmissiveHex: 0x000000 },
    { mat: darkGraniteMat, baseMetalness: 0.08, baseRoughness: 0.45, baseEmissiveHex: 0x000000 },
    { mat: warmStoneMat, baseMetalness: 0.05, baseRoughness: 0.55, baseEmissiveHex: 0x000000 },
    { mat: roofPavingMat, baseMetalness: 0.04, baseRoughness: 0.44, baseEmissiveHex: 0x000000 },
    { mat: goldMat, baseMetalness: 0.88, baseRoughness: 0.24, baseEmissiveHex: 0x4a3408 },
    { mat: nightGoldGlowMat, baseMetalness: 0.82, baseRoughness: 0.22, baseEmissiveHex: 0xffc645 },
    { mat: bronzeMat, baseMetalness: 0.78, baseRoughness: 0.35, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x261a08 },
    { mat: chromeMat, baseMetalness: 0.85, baseRoughness: 0.25, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x2d3748 },
    { mat: whiteSteelMat, baseMetalness: 0.42, baseRoughness: 0.32, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x1e242b },
    { mat: greenDomeMat, baseMetalness: 0.14, baseRoughness: 0.42, baseEmissiveHex: 0x05200e },
    { mat: greenDomeRibbedMat, baseMetalness: 0.12, baseRoughness: 0.44, baseEmissiveHex: 0x07240d },
    { mat: greenDomeDrumMat, baseMetalness: 0.08, baseRoughness: 0.48, baseEmissiveHex: 0x051c0a },
    { mat: greenDomeWhiteBaseMat, baseMetalness: 0.03, baseRoughness: 0.50, baseEmissiveHex: 0x000000 },
    { mat: whiteMasonryMat, baseMetalness: 0.03, baseRoughness: 0.48, baseEmissiveHex: 0x000000 },
    { mat: ribbedMetallicDomeMat, baseMetalness: 0.42, baseRoughness: 0.34, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x22262b },
    { mat: metallicDomeDrumMat, baseMetalness: 0.04, baseRoughness: 0.52, baseEmissiveHex: 0x000000 },
    { mat: interiorMarbleMat, baseMetalness: 0.04, baseRoughness: 0.24, baseEmissiveHex: 0x000000 },
    { mat: interiorGoldCapMat, baseMetalness: 0.84, baseRoughness: 0.26, baseEmissiveHex: 0x3b2a06 },
    { mat: interiorGreyImpostMat, baseMetalness: 0.05, baseRoughness: 0.54, baseEmissiveHex: 0x000000 },
    { mat: interiorAblaqMat, baseMetalness: 0.04, baseRoughness: 0.46, baseEmissiveHex: 0x000000 },
    { mat: interiorSpandrelMat, baseMetalness: 0.04, baseRoughness: 0.52, baseEmissiveHex: 0x000000 },
    { mat: interiorCupolaMat, baseMetalness: 0.28, baseRoughness: 0.34, baseEmissiveHex: 0x3b1f09 },
    { mat: darkAcVentMat, baseMetalness: 0.34, baseRoughness: 0.46, baseEmissiveHex: 0x000000 },
    { mat: acBezelMat, baseMetalness: 0.68, baseRoughness: 0.32, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x241d11 },
    { mat: mushafWoodMat, baseMetalness: 0.06, baseRoughness: 0.48, baseEmissiveHex: 0x000000 },
    { mat: mushafBooksMat, baseMetalness: 0.18, baseRoughness: 0.42, baseEmissiveHex: 0x000000 },
    { mat: mushafPagesMat, baseMetalness: 0.02, baseRoughness: 0.84, baseEmissiveHex: 0x000000 },
    { mat: rawdahDadoMat, baseMetalness: 0.14, baseRoughness: 0.28, baseEmissiveHex: 0x000000 },
    { mat: rawdahShaftMat, baseMetalness: 0.05, baseRoughness: 0.24, baseEmissiveHex: 0x000000 },
    { mat: rawdahNeckCollarMat, baseMetalness: 0.28, baseRoughness: 0.34, baseEmissiveHex: 0x000000 },
    { mat: rawdahCapMat, baseMetalness: 0.84, baseRoughness: 0.26, baseEmissiveHex: 0x3b2a06 },
    { mat: terracottaRimMat, baseMetalness: 0.12, baseRoughness: 0.46, baseEmissiveHex: 0x000000 },
    { mat: oldHaramRedShaftMat, baseMetalness: 0.06, baseRoughness: 0.28, baseEmissiveHex: 0x000000 },
    { mat: oldHaramStoneShaftMat, baseMetalness: 0.04, baseRoughness: 0.56, baseEmissiveHex: 0x000000 },
    { mat: oldHaramImpostMat, baseMetalness: 0.05, baseRoughness: 0.52, baseEmissiveHex: 0x000000 },
    { mat: oldHaramAblaqMat, baseMetalness: 0.04, baseRoughness: 0.52, baseEmissiveHex: 0x000000 },
    { mat: courtyardFloralShaftMat, baseMetalness: 0.08, baseRoughness: 0.26, baseEmissiveHex: 0x000000 },
    { mat: courtyardAblaqMat, baseMetalness: 0.05, baseRoughness: 0.46, baseEmissiveHex: 0x000000 },
    { mat: courtyardSpandrelMat, baseMetalness: 0.04, baseRoughness: 0.48, baseEmissiveHex: 0x000000 },
    { mat: courtyardLatticeMat, baseMetalness: 0.04, baseRoughness: 0.58, baseEmissiveHex: 0x000000 },
    { mat: ptfeCanopyTopMat, baseMetalness: 0.02, baseRoughness: 0.54, baseEmissiveHex: 0x3b352c },
    { mat: ptfeCanopyUnderMat, baseMetalness: 0.02, baseRoughness: 0.56, baseEmissiveHex: 0x26353a },
    { mat: ptfePeakTopMat, baseMetalness: 0.02, baseRoughness: 0.54, baseEmissiveHex: 0x3b352c },
    { mat: ptfePeakUnderMat, baseMetalness: 0.02, baseRoughness: 0.56, baseEmissiveHex: 0x26353a },
    { mat: umbPlinthMat, baseMetalness: 0.05, baseRoughness: 0.24, baseEmissiveHex: 0x000000 },
    { mat: umbGraniteMat, baseMetalness: 0.06, baseRoughness: 0.22, baseEmissiveHex: 0x000000 },
    { mat: umbCapitalMat, baseMetalness: 0.58, baseRoughness: 0.30, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x261a08 },
    { mat: umbGreyCollarMat, baseMetalness: 0.22, baseRoughness: 0.28, baseEmissiveHex: 0x000000 },
    { mat: umbChampagneArmMat, baseMetalness: 0.30, baseRoughness: 0.26, baseEmissiveHex: 0x000000 },
    { mat: umbFanMat, baseMetalness: 0.14, baseRoughness: 0.26, baseEmissiveHex: 0x000000 },
    { mat: umbFanInnerMat, baseMetalness: 0.78, baseRoughness: 0.26, baseEmissiveHex: 0x000000, noEnvEmissiveHex: 0x2c2008 },
    { mat: umbClosedSleeveMat, baseMetalness: 0.12, baseRoughness: 0.30, baseEmissiveHex: 0x000000 },
    { mat: umbClosedCapMat, baseMetalness: 0.22, baseRoughness: 0.30, baseEmissiveHex: 0x000000 },
    { mat: minaretStoneMat, baseMetalness: 0.04, baseRoughness: 0.56, baseEmissiveHex: 0x000000 },
    { mat: minaretStoneWarmMat, baseMetalness: 0.04, baseRoughness: 0.54, baseEmissiveHex: 0x000000 },
    { mat: minaretLatticeMat, baseMetalness: 0.04, baseRoughness: 0.55, baseEmissiveHex: 0x000000 },
    { mat: minaretExpChevronMat, baseMetalness: 0.05, baseRoughness: 0.54, baseEmissiveHex: 0x000000 },
    { mat: minaretMamlukChevronMat, baseMetalness: 0.04, baseRoughness: 0.54, baseEmissiveHex: 0x000000 },
    { mat: minaretArchLanternMat, baseMetalness: 0.05, baseRoughness: 0.52, baseEmissiveHex: 0x000000 },
    { mat: minaretIronRailMat, baseMetalness: 0.55, baseRoughness: 0.42, baseEmissiveHex: 0x000000 },
    { mat: minaretBrickAccentMat, baseMetalness: 0.04, baseRoughness: 0.62, baseEmissiveHex: 0x000000 },
  ];

  const registerEnvCompensatedMat = (entry: EnvCompensatedMatEntry) => {
    envCompensatedMats.push(entry);
  };

  // Shared Pure Geometry Helpers
  const buildFinialStemParts = (
    parts: THREE.BufferGeometry[],
    baseY: number,
    scale = 1.0
  ): number => {
    const stemH = 3.8 * scale;
    const rod = new THREE.CylinderGeometry(0.11 * scale, 0.16 * scale, stemH, 10);
    rod.translate(0, baseY + stemH * 0.5, 0);
    parts.push(rod);
    const orb1 = new THREE.SphereGeometry(0.32 * scale, 12, 10);
    orb1.translate(0, baseY + 0.72 * scale, 0);
    parts.push(orb1);
    const orb2 = new THREE.SphereGeometry(0.24 * scale, 10, 8);
    orb2.translate(0, baseY + 1.85 * scale, 0);
    parts.push(orb2);
    const orb3 = new THREE.SphereGeometry(0.18 * scale, 10, 8);
    orb3.translate(0, baseY + 2.85 * scale, 0);
    parts.push(orb3);
    return baseY + stemH + 0.52 * scale;
  };

  const buildRibbedDomeLathe = (
    profile: THREE.Vector2[],
    radialSegs: number,
    ribCount: number,
    ribDepth: number
  ): THREE.BufferGeometry => {
    const geo = new THREE.LatheGeometry(profile, radialSegs);
    if (ribDepth > 0 && ribCount > 0) {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const r = Math.hypot(x, z);
        if (r > 0.35) {
          const theta = Math.atan2(z, x);
          const wave = Math.pow(Math.abs(Math.sin(theta * ribCount * 0.5)), 6);
          const scale = (r + ribDepth * wave) / r;
          pos.setX(i, x * scale);
          pos.setZ(i, z * scale);
        }
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }
    return geo;
  };

  const buildHistoricOctPlinthGeo = (
    baseR = 0.86,
    topR = 0.56,
    h = 0.72
  ): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const step1 = new THREE.CylinderGeometry(baseR, baseR + 0.05, h * 0.56, 8);
    step1.rotateY(Math.PI / 8);
    step1.translate(0, h * 0.28, 0);
    parts.push(step1);

    const step2 = new THREE.CylinderGeometry(topR + 0.12, baseR * 0.88, h * 0.24, 16);
    step2.translate(0, h * 0.68, 0);
    parts.push(step2);

    const neck = new THREE.CylinderGeometry(topR, topR + 0.10, h * 0.20, 20);
    neck.translate(0, h * 0.90, 0);
    parts.push(neck);
    return mergeStaticGeos(parts);
  };

  const buildGoldCapitalGeo = (flareTop = 0.60, capH = 0.92): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const botRing = new THREE.CylinderGeometry(0.54, 0.52, 0.10, 20);
    botRing.translate(0, 0.05, 0);
    parts.push(botRing);

    const segsU = 24;
    const segsV = 6;
    const r0 = 0.48;
    const pos: number[] = [];
    const uv: number[] = [];
    const idxList: number[] = [];

    for (let iv = 0; iv <= segsV; iv++) {
      const fv = iv / segsV;
      const y = 0.08 + fv * capH;
      const tSq = Math.pow(fv, 1.25);
      for (let iu = 0; iu <= segsU; iu++) {
        const fu = iu / segsU;
        const ang = fu * Math.PI * 2 + Math.PI / 4;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        const cx = r0 * cosA;
        const cz = r0 * sinA;
        const m = Math.max(Math.abs(cosA), Math.abs(sinA), 1e-4);
        const sx = (cosA / m) * flareTop;
        const sz = (sinA / m) * flareTop;
        pos.push(THREE.MathUtils.lerp(cx, sx, tSq), y, THREE.MathUtils.lerp(cz, sz, tSq));
        uv.push(fu, 1 - fv);
      }
    }
    const stride = segsU + 1;
    for (let iv = 0; iv < segsV; iv++) {
      for (let iu = 0; iu < segsU; iu++) {
        const a = iv * stride + iu;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        idxList.push(a, d, b, a, c, d);
      }
    }
    const flare = new THREE.BufferGeometry();
    flare.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    flare.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    flare.setIndex(idxList);
    flare.computeVertexNormals();
    parts.push(flare);

    const abacusW = flareTop * 2.12;
    const abacus = new THREE.BoxGeometry(abacusW, 0.12, abacusW);
    abacus.translate(0, 0.08 + capH + 0.06, 0);
    parts.push(abacus);
    return mergeStaticGeos(parts);
  };

  const buildGreyImpostGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const main = new THREE.BoxGeometry(1.34, 0.62, 1.34);
    main.translate(0, 0.39, 0);
    parts.push(main);

    const botTrim = new THREE.BoxGeometry(1.42, 0.08, 1.42);
    botTrim.translate(0, 0.04, 0);
    parts.push(botTrim);

    const topTrim = new THREE.BoxGeometry(1.44, 0.10, 1.44);
    topTrim.translate(0, 0.74, 0);
    parts.push(topTrim);
    return mergeStaticGeos(parts);
  };

  let cachedSharedGreyImpostGeo: THREE.BufferGeometry | null = null;
  const getSharedGreyImpostGeo = (): THREE.BufferGeometry => {
    if (!cachedSharedGreyImpostGeo) {
      cachedSharedGreyImpostGeo = track(buildGreyImpostGeo());
    }
    return cachedSharedGreyImpostGeo;
  };

  return {
    root,
    disposables,
    track,
    mergeStaticGeos,
    maxAniso,
    D,
    wallAabbs,
    circleCols,
    nabawiDoorways,
    nabawiColliders,
    collidersReady: false,
    pushLocalGateAabb,
    occluderMeshes,
    gateHitboxes,
    _dummy,
    skyDome,
    lights: {
      ambientLight,
      hemiLight,
      sunLight,
      fillLight,
      rawdahGlowLight,
      hujrahGlowLight,
    },
    textures: {
      marbleTex,
      interiorMarbleTex,
      ptfeCanopyTopTex,
      ptfeCanopyUnderTex,
    },
    mats: {
      creamMarbleMat,
      darkGraniteMat,
      warmStoneMat,
      goldMat,
      nightGoldGlowMat,
      bronzeMat,
      greenDomeMat,
      greenDomeRibbedMat,
      greenDomeDrumMat,
      greenDomeWhiteBaseMat,
      whiteMasonryMat,
      ribbedMetallicDomeMat,
      metallicDomeDrumMat,
      roofPavingMat,
      interiorMarbleMat,
      interiorGoldCapMat,
      interiorGreyImpostMat,
      interiorAblaqMat,
      interiorSpandrelMat,
      interiorCupolaMat,
      darkAcVentMat,
      acBezelMat,
      rawdahDadoMat,
      rawdahShaftMat,
      rawdahNeckCollarMat,
      rawdahCapMat,
      terracottaRimMat,
      oldHaramRedShaftMat,
      oldHaramStoneShaftMat,
      oldHaramImpostMat,
      oldHaramAblaqMat,
      courtyardFloralShaftMat,
      courtyardAblaqMat,
      courtyardSpandrelMat,
      courtyardLatticeMat,
      darkWoodMat,
      mushafWoodMat,
      mushafBooksMat,
      mushafPagesMat,
      chromeMat,
      whiteSteelMat,
      ptfeCanopyTopMat,
      ptfeCanopyUnderMat,
      ptfePeakTopMat,
      ptfePeakUnderMat,
      umbPlinthMat,
      umbGraniteMat,
      umbCapitalMat,
      umbGreyCollarMat,
      umbChampagneArmMat,
      umbFanMat,
      umbFanInnerMat,
      umbLanternGlassMat,
      umbClosedSleeveMat,
      umbClosedCapMat,
      lampGlowMat,
      minaretStoneMat,
      minaretStoneWarmMat,
      minaretLatticeMat,
      minaretExpChevronMat,
      minaretMamlukChevronMat,
      minaretArchLanternMat,
      minaretDarkVoidMat,
      minaretIronRailMat,
      minaretBrickAccentMat,
      marblePlazaMat,
      palmTrunkMat,
      palmFrondMat,
    },
    envCompensatedMats,
    registerEnvCompensatedMat,
    lightingSyncedCallbacks: [],
    mosqueFootprintShape,
    polyN,
    courtyardCenters,
    isInInternalCourtyard,
    fountainCoords: [],
    extZamzamSpots: [],
    columnCoords: [],
    rawdahCompanionCols: [
      { x: 34.45, z: 52.30, labelAr: 'المواجهة الشريفة', xzScale: 0.78 },
    ],
    minaretCrescentGroup: [],
    gateHighlightRing: null,
    crowdSystem: null,
    prayerSyncMode: 'individual',
    pendingManualWalkPlayer: null,
    umbState: {
      linearProgress: 1.0,
      openFactor: 1.0,
      targetOpen: 1.0,
      lastApplied: -1.0,
    },
    applyUmbrellaArticulation: null,
    domesState: {
      openFactor: 0.0,
      targetOpen: 0.0,
      lastApplied: -1.0,
    },
    applySlidingDomesPosition: null,
    buildFinialStemParts,
    buildRibbedDomeLathe,
    buildHistoricOctPlinthGeo,
    buildGoldCapitalGeo,
    buildGreyImpostGeo,
    getSharedGreyImpostGeo,
  };
}
