import * as THREE from 'three';
import type { ArticulatedPrayerPool } from '../../shared/crowdAndPrayer/articulatedPrayerInstancedPool';
import {
  HARAM_GATES,
  HaramGateInfo,
  RitualOverlayMode,
} from '../masjidHaram3DData';
import {
  createCalligraphyPlaqueTexture,
  createClockCrestTexture,
  createClockFaceTexture,
  createClockMashrabiyaTexture,
  createColumnMarbleTexture,
  createDomeInteriorTexture,
  createFacadeStoneTexture,
  createGraniteRockTexture,
  createHaramCeilingCofferTexture,
  createKaabaRoofTexture,
  createKiswahTexture,
  createMakkahDesertGroundTexture,
  createMasaFloorTexture,
  createMashrabiyaTexture,
  createMatafMarbleTexture,
  createPrayerCarpetTexture,
  createRooftopTerraceTexture,
  createRooftopWalkwayTexture,
  createZamzamSignTexture,
} from '../masjidHaram3DTextures';
import { HaramArchContext, MinaretTier } from '../masjidHaramArchitecture';
import {
  acquireSharedCharacterAssets,
  type CharacterTextureBundle,
  type CrowdCharacterGeometries,
  type HeroCharacterRig,
  type LowDetailCrowdCharacterGeometries,
} from '../../shared/characters/haramCharacters3D';
import type { PrayerSyncMode } from '../../shared/crowdAndPrayer/unifiedPrayerSystem';
import {
  createPlayerObstacleState,
  createPlayerSteeringState,
  type DoorwayPortal,
  type ObstacleColliderSet,
  type PlayerObstacleState,
  type PlayerSteeringState,
  type Vec2Out,
} from '../../shared/crowdAndPrayer/unifiedCrowdAvoidance';
import type {
  CarpetWorshipperSeed,
  ElectricCartAgent,
  LightingPreset,
  MakkahLivePrayerHandles,
  MaqamWorshipperConfig,
  TourHeroState,
  WalkingCrowdSeed,
  WheelchairAgent,
} from './typesAndPaths';
import {
  type AdaptiveQualityState,
  detectLowEndDevice,
} from '../../shared/performance/threePerformanceOptimizer';
import type { RealisticSkySystem } from '../../shared/environment/realisticSkyDome';
import type { LandmarkLabelSpriteEntry } from './makkahLandmarksBuilder';

export interface GateJambObb {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  rotY: number;
}

export interface GateThresholdZone {
  cx: number;
  cz: number;
  cosY: number;
  sinY: number;
  halfW: number;
  halfD: number;
  topY: number;
}

export interface HaramSceneContext {
  renderer: THREE.WebGLRenderer;
  maxAniso: number;
  isSoftwareGl: boolean;
  root: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
  track: <T extends { dispose: () => void }>(item: T) => T;
  dummy: THREE.Object3D;
  curvePoints: THREE.Vector3[];

  textures: {
    kiswahPlainTex: THREE.CanvasTexture;
    kiswahSitaraTex: THREE.CanvasTexture;
    kaabaRoofTex: THREE.CanvasTexture;
    safaPlaqueTex: THREE.CanvasTexture;
    marwahPlaqueTex: THREE.CanvasTexture;
    charTextures: CharacterTextureBundle;
  };

  mats: {
    matafMat: THREE.MeshStandardMaterial;
    masaFloorMat: THREE.MeshStandardMaterial;
    plazaMat: THREE.MeshStandardMaterial;
    carpetMat: THREE.MeshLambertMaterial;
    stoneMat: THREE.MeshLambertMaterial;
    warmGraniteMat: THREE.MeshLambertMaterial;
    darkMarbleMat: THREE.MeshStandardMaterial;
    whiteMarbleMat: THREE.MeshStandardMaterial;
    bronzeMat: THREE.MeshStandardMaterial;
    mashrabiyaMat: THREE.MeshStandardMaterial;
    goldMat: THREE.MeshStandardMaterial;
    chromeMat: THREE.MeshStandardMaterial;
    darkGreenMarbleMat: THREE.MeshStandardMaterial;
    coolerBeigeMat: THREE.MeshStandardMaterial;
    coolerLidMat: THREE.MeshStandardMaterial;
    coolBlueTapMat: THREE.MeshStandardMaterial;
    zamzamSignMat: THREE.MeshStandardMaterial;
    emissiveGoldMat: THREE.MeshStandardMaterial;
    lampGlowMat: THREE.MeshStandardMaterial;
    greenMasaMat: THREE.MeshStandardMaterial;
    greenNeonMat: THREE.MeshStandardMaterial;
    domeMat: THREE.MeshStandardMaterial;
    canopyMat: THREE.MeshLambertMaterial;
    rockMat: THREE.MeshLambertMaterial;
    emeraldDomeMat: THREE.MeshStandardMaterial;
    libraryPlaqueMat: THREE.MeshStandardMaterial;
    clockHousingMat: THREE.MeshStandardMaterial;
    clockMashrabiyaMat: THREE.MeshStandardMaterial;
    clockCrestMat: THREE.MeshStandardMaterial;
    clockBandMat: THREE.MeshStandardMaterial;
    clockDialMat: THREE.MeshStandardMaterial;
    clockHandDarkMat: THREE.MeshStandardMaterial;
    roofMatStandard: THREE.MeshLambertMaterial;
    roofMatAccent: THREE.MeshLambertMaterial;
    columnMarbleMat: THREE.MeshStandardMaterial;
    darkGranitePlinthMat: THREE.MeshStandardMaterial;
    columnBrassVentMat: THREE.MeshStandardMaterial;
    ceilingCofferMat: THREE.MeshStandardMaterial;
    domeSoffitMat: THREE.MeshStandardMaterial;
    roofWhiteMarbleMat: THREE.MeshStandardMaterial;
    roofStoneMat: THREE.MeshLambertMaterial;
    roofGoldMat: THREE.MeshStandardMaterial;
    roofDomeMat: THREE.MeshStandardMaterial;
    roofMashrabiyaMat: THREE.MeshStandardMaterial;
    roofLampGlowMat: THREE.MeshStandardMaterial;
    rooftopWalkwayMat: THREE.MeshLambertMaterial;
    mushafWoodMat: THREE.MeshStandardMaterial;
    mushafPageMat: THREE.MeshStandardMaterial;
    contactShadowMat: THREE.MeshBasicMaterial;
    desertGroundMat: THREE.MeshLambertMaterial;
    exteriorRoadMat: THREE.MeshLambertMaterial;
  };

  archCtx: HaramArchContext;
  createPointedArchBayGeometry: (
    bayW: number,
    bayH: number,
    archSpan: number,
    springY: number,
    apexY: number,
    depth: number
  ) => THREE.BufferGeometry;
  createPointedArchTrimGeometry: (
    archSpan: number,
    springY: number,
    apexY: number,
    trimThickness: number,
    depth: number
  ) => THREE.BufferGeometry;
  buildArchedSaudiWall: (
    parent: THREE.Group,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    wallH?: number,
    bayTargetW?: number
  ) => void;

  decals: {
    createFlatGroundRibbon: (
      curve: THREE.CatmullRomCurve3,
      segments: number,
      halfWidth: number,
      groundSampler: (x: number, z: number, curveY: number) => number,
      yBias?: number
    ) => THREE.BufferGeometry;
    flatChevronGeo: THREE.BufferGeometry;
    flatFloorOrbGeo: THREE.CircleGeometry;
    flatOrbDecalMat: THREE.MeshBasicMaterial;
  };

  roof: {
    upperRoofMeshes: THREE.Object3D[];
    lowerRoofMeshes: THREE.Object3D[];
    roofMeshes: THREE.Mesh[];
    roofMaterials: THREE.Material[];
    currentCutawayMode: number;
  };

  layout: {
    colmanRacks: Array<{ x: number; z: number; rotY: number; barrels: number }>;
    drinkingFountains: Array<{ x: number; z: number; rotY: number; taps: number }>;
    mushafStands: Array<{ x: number; z: number; rotY: number }>;
    umbrellaPositions: Array<[number, number]>;
    plazaLampCoords: Array<[number, number]>;
    pillarPositions: Array<[number, number, number]>;
    wallBayCoords: Array<[number, number, number, number]>;
    curbCoords: Array<[number, number, number]>;
    centralColStations: number[];
    expColCoords: Array<[number, number]>;
    expCornerVerts: Array<[number, number]>;
    minaretPlacements: Array<{ x: number; z: number; tier: MinaretTier; scale?: number }>;
    gateHitboxes: THREE.Mesh[];
    gateJambObbs: GateJambObb[];
    archPierObbs: GateJambObb[];
    gateThresholdZones: GateThresholdZone[];
    doorways: DoorwayPortal[];
    colliders?: ObstacleColliderSet;
    outerMosquePolyXZ: Array<[number, number]>;
    safaWalkPolyXZ: Array<[number, number]>;
    safaThresholdTopY: number;
    isNearGateAngle: (ang: number, threshold?: number, usePerGateSize?: boolean) => boolean;
  };

  objs: {
    kaabaMesh: THREE.Mesh;
    parapet: THREE.Mesh;
    hatimWall: THREE.Mesh;
    matafGroup: THREE.Group;
    fahdWingGroup: THREE.Group;
    masaGroup: THREE.Group;
    masaOverheadMeshes: THREE.Object3D[];
    walkableGroundMeshes: THREE.Object3D[];
    expGroup: THREE.Group;
    minaretsGroup: THREE.Group;
    gatesGroup: THREE.Group;
    gateHighlightRing: THREE.Mesh;
    landmarksGroup: THREE.Group;
    makkahLandmarksGroup: THREE.Group;
    landmarkLabelsGroup: THREE.Group;
    landmarkLabelSprites: LandmarkLabelSpriteEntry[];
    disposeMakkahLandmarks: () => void;
    umbBaseInst: THREE.InstancedMesh;
    umbMastInst: THREE.InstancedMesh;
    umbCanopyInst: THREE.InstancedMesh;
    umbCapInst: THREE.InstancedMesh;
    lampPoleInst: THREE.InstancedMesh;
    barberShopGroup: THREE.Group;
    barberWallGroup: THREE.Group;
    barberOverheadGroup: THREE.Group;
    barberRigs: Array<{ rig: HeroCharacterRig; phaseOffset: number }>;
    barberInteriorLight: THREE.PointLight;
    clockHandPivots: Array<{ hourPivot: THREE.Group; minutePivot: THREE.Group }>;
    applyClockTowerLighting?: (preset: LightingPreset) => void;
    applyLandmarksLighting?: (preset: LightingPreset) => void;
  };

  nav: {
    pathGroup: THREE.Group;
    pathOrbs: THREE.Mesh[];
    currentCurve: THREE.CatmullRomCurve3 | null;
    landmarkGateCurve: THREE.CatmullRomCurve3 | null;
    landmarkGateOrbs: THREE.Mesh[];
    showPathForGate: (
      gate: HaramGateInfo | null,
      customWaypoints?: Array<[number, number, number]> | null
    ) => void;
    setLandmarkToGatePath: (
      waypoints: Array<[number, number, number]> | null,
      destinationGate?: HaramGateInfo | null
    ) => void;
    sampleLandmarkToGatePoint: (t: number, out: THREE.Vector3) => boolean;
    getLandmarkToGateLength: () => number;
  };

  terrain: {
    getHaramGroundHeightAt: (x: number, z: number) => number;
    isInsideHaramInterior: (x: number, z: number) => boolean;
    resolveArchitectureCollision: (pos: THREE.Vector3, bodyRadius: number) => void;
    resolveSweptArchitectureStep: (
      prevX: number,
      prevZ: number,
      candX: number,
      candZ: number,
      bodyRadius: number,
      out: Vec2Out
    ) => void;
    resolveWalkCollision: (x: number, z: number, bodyRadius?: number, out?: THREE.Vector3) => THREE.Vector3;
    resolveMatafCollisions: (pos: THREE.Vector3) => void;
    resolveMasaCollisions: (
      pos: THREE.Vector3,
      isGoingNorth: boolean,
      maxExtentZ?: number
    ) => void;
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
  };

  lighting: {
    hemiLight: THREE.HemisphereLight;
    sunLight: THREE.DirectionalLight;
    fillLight: THREE.DirectionalLight;
    nightGlowLights: THREE.PointLight[];
    currentPreset: LightingPreset;
    applyLighting: (preset: LightingPreset, scene: THREE.Scene) => void;
    setRoofCutaway: (cutaway: boolean | number) => void;
    sky?: RealisticSkySystem;
  };

  rituals: {
    tawaf7Group: THREE.Group;
    sai7Group: THREE.Group;
    tawafRingCurves: THREE.CatmullRomCurve3[];
    tawafOrbs: Array<{ mesh: THREE.Mesh; lap: number; phase: number }>;
    saiLapCurves: THREE.CatmullRomCurve3[];
    saiOrbs: Array<{ mesh: THREE.Mesh; lap: number; phase: number }>;
    currentActiveTawafLap: number;
    currentActiveSaiLap: number;
    setRitualOverlay: (mode: RitualOverlayMode, activeTawafLap?: number, activeSaiLap?: number) => void;
    setZamzamToSafaPath: (visible: boolean) => void;
  };

  hero: {
    rig: HeroCharacterRig;
    group: THREE.Group;
    state: TourHeroState;
    lastRawX: number;
    lastRawZ: number;
    worldPrevX: number;
    worldPrevZ: number;
    avoidX: number;
    avoidZ: number;
    steering: PlayerSteeringState;
    manualWalkPlayer: PlayerObstacleState;
    manualWalkSteering: PlayerSteeringState;
    visualYaw: number;
    safePos: THREE.Vector3;
    updateHeroGroundAndHalo: (
      hx: number,
      hz: number,
      stateY: number,
      visualYaw: number,
      heroScale: number
    ) => void;
    setTourHeroState: (state: TourHeroState) => void;
    getTourHeroPosition: (out?: THREE.Vector3) => THREE.Vector3;
    maqamWorshippers: MaqamWorshipperConfig[];
    sampleMaqamPath: (
      pts: Array<[number, number]>,
      cum: number[],
      totalDist: number,
      uRaw: number,
      out: { x: number; z: number; yaw: number }
    ) => void;
  };

  crowd: {
    geos: CrowdCharacterGeometries;
    lowGeos: LowDetailCrowdCharacterGeometries;
    skinBaseMat: THREE.MeshLambertMaterial;
    clothBaseMat: THREE.MeshLambertMaterial;
    ihramBaseMat: THREE.MeshLambertMaterial;
    hairBaseMat: THREE.MeshLambertMaterial;
    faceFeatureMat: THREE.MeshLambertMaterial;
    faceScleraMat: THREE.MeshLambertMaterial;
    faceGlintMat: THREE.MeshBasicMaterial;
    faceLipMat: THREE.MeshLambertMaterial;
    crowdAgalMat: THREE.MeshLambertMaterial;
    caneMat: THREE.MeshLambertMaterial;
    shemaghCheckMat?: THREE.MeshLambertMaterial;
    batikBaseMat?: THREE.MeshLambertMaterial;
    sarongBaseMat?: THREE.MeshLambertMaterial;
    songkokBaseMat?: THREE.MeshLambertMaterial;
    walkingSeeds: WalkingCrowdSeed[];
    totalWalkers: number;
    tourCrowdOnly: boolean;
    prayerSyncMode?: PrayerSyncMode;
    prayerPool?: ArticulatedPrayerPool;
    matafOuterPattern: string[];
    palettes: {
      SKIN_TONES: number[];
      FEMALE_ABAYA_TONES: number[];
      FEMALE_SHAYLA_TONES: number[];
      MALE_THOBE_TONES: number[];
      MALE_SHIRT_TONES: number[];
      MALE_TSHIRT_TONES: number[];
      MALE_TROUSER_TONES: number[];
      MALE_JEANS_TONES: number[];
      MALE_SUIT_TONES: number[];
      MALE_TRACKSUIT_TONES: number[];
      TAQIYAH_TONES: number[];
      SHEMAGH_TONES: number[];
      HAIR_TONES: number[];
      ELDERLY_MALE_HAIR_TONES: number[];
    };
    walkInsts: {
      crowdHeadInst: THREE.InstancedMesh;
      crowdFaceScleraInst: THREE.InstancedMesh;
      crowdFaceInst: THREE.InstancedMesh;
      crowdFaceGlintInst: THREE.InstancedMesh;
      crowdFaceLipsInst: THREE.InstancedMesh;
      crowdBeardInst: THREE.InstancedMesh;
      crowdLightBeardInst: THREE.InstancedMesh;
      crowdMustacheInst: THREE.InstancedMesh;
      crowdTorsoInst: THREE.InstancedMesh;
      crowdCoveredRidaInst: THREE.InstancedMesh;
      crowdShirtTorsoInst: THREE.InstancedMesh;
      crowdBatikTorsoInst: THREE.InstancedMesh;
      crowdSuitJacketInst: THREE.InstancedMesh;
      crowdIzarInst: THREE.InstancedMesh;
      crowdThobeInst: THREE.InstancedMesh;
      crowdKameezSkirtInst: THREE.InstancedMesh;
      crowdSarongWrapInst: THREE.InstancedMesh;
      crowdDjellabaHoodInst: THREE.InstancedMesh;
      crowdTrouserPelvisInst: THREE.InstancedMesh;
      crowdTrouserLegLInst: THREE.InstancedMesh;
      crowdTrouserLegRInst: THREE.InstancedMesh;
      crowdAbayaInst: THREE.InstancedMesh;
      crowdHijabInst: THREE.InstancedMesh;
      crowdKhimarInst: THREE.InstancedMesh;
      crowdNiqabInst: THREE.InstancedMesh;
      crowdHairInst: THREE.InstancedMesh;
      crowdShortHairInst: THREE.InstancedMesh;
      crowdTaqiyahInst: THREE.InstancedMesh;
      crowdSongkokInst: THREE.InstancedMesh;
      crowdShemaghInst: THREE.InstancedMesh;
      crowdGhutraInst: THREE.InstancedMesh;
      crowdAgalInst: THREE.InstancedMesh;
      crowdSashInst: THREE.InstancedMesh;
      crowdArmLInst: THREE.InstancedMesh;
      crowdArmRInst: THREE.InstancedMesh;
      crowdShortSleeveLInst: THREE.InstancedMesh;
      crowdShortSleeveRInst: THREE.InstancedMesh;
      crowdBatikShortSleeveLInst: THREE.InstancedMesh;
      crowdBatikShortSleeveRInst: THREE.InstancedMesh;
      crowdHandLInst: THREE.InstancedMesh;
      crowdHandRInst: THREE.InstancedMesh;
      crowdLegLInst: THREE.InstancedMesh;
      crowdLegRInst: THREE.InstancedMesh;
      crowdSandalLInst: THREE.InstancedMesh;
      crowdSandalRInst: THREE.InstancedMesh;
      crowdSneakerLInst: THREE.InstancedMesh;
      crowdSneakerRInst: THREE.InstancedMesh;
      crowdDressShoeLInst: THREE.InstancedMesh;
      crowdDressShoeRInst: THREE.InstancedMesh;
      crowdFemaleFlatLInst: THREE.InstancedMesh;
      crowdFemaleFlatRInst: THREE.InstancedMesh;
      crowdCaneInst: THREE.InstancedMesh;
      crowdCupInst: THREE.InstancedMesh;
      crowdInstList: THREE.InstancedMesh[];
      crowdHeadLowInst: THREE.InstancedMesh;
      crowdTorsoLowInst: THREE.InstancedMesh;
      crowdCoveredRidaLowInst: THREE.InstancedMesh;
      crowdIzarLowInst: THREE.InstancedMesh;
      crowdThobeLowInst: THREE.InstancedMesh;
      crowdTrouserPelvisLowInst: THREE.InstancedMesh;
      crowdAbayaLowInst: THREE.InstancedMesh;
      crowdHijabLowInst: THREE.InstancedMesh;
      crowdKhimarLowInst: THREE.InstancedMesh;
      crowdArmLLowInst: THREE.InstancedMesh;
      crowdArmRLowInst: THREE.InstancedMesh;
      crowdHandLLowInst: THREE.InstancedMesh;
      crowdHandRLowInst: THREE.InstancedMesh;
      crowdLegLLowInst: THREE.InstancedMesh;
      crowdLegRLowInst: THREE.InstancedMesh;
      crowdLowInstList: THREE.InstancedMesh[];
      crowdShadowInst: THREE.InstancedMesh;
    };
    seatedSeeds: CarpetWorshipperSeed[];
    totalSeated: number;
    seatInsts: {
      seatHeadInst: THREE.InstancedMesh;
      seatFaceScleraInst: THREE.InstancedMesh;
      seatFaceInst: THREE.InstancedMesh;
      seatFaceGlintInst: THREE.InstancedMesh;
      seatFaceLipsInst: THREE.InstancedMesh;
      seatBeardInst: THREE.InstancedMesh;
      seatLightBeardInst: THREE.InstancedMesh;
      seatMustacheInst: THREE.InstancedMesh;
      seatTorsoInst: THREE.InstancedMesh;
      seatCoveredRidaInst: THREE.InstancedMesh;
      seatShirtTorsoInst: THREE.InstancedMesh;
      seatBatikTorsoInst: THREE.InstancedMesh;
      seatSuitJacketInst: THREE.InstancedMesh;
      seatIzarInst: THREE.InstancedMesh;
      seatThobeInst: THREE.InstancedMesh;
      seatThobeLowerInst: THREE.InstancedMesh;
      seatDjellabaHoodInst: THREE.InstancedMesh;
      seatTrouserPelvisInst: THREE.InstancedMesh;
      seatTrouserLegLInst: THREE.InstancedMesh;
      seatTrouserLegRInst: THREE.InstancedMesh;
      seatAbayaInst: THREE.InstancedMesh;
      seatAbayaLowerInst: THREE.InstancedMesh;
      seatLowerInst: THREE.InstancedMesh;
      seatHijabInst: THREE.InstancedMesh;
      seatKhimarInst: THREE.InstancedMesh;
      seatNiqabInst: THREE.InstancedMesh;
      seatHairInst: THREE.InstancedMesh;
      seatTaqiyahInst: THREE.InstancedMesh;
      seatSongkokInst: THREE.InstancedMesh;
      seatShemaghInst: THREE.InstancedMesh;
      seatGhutraInst: THREE.InstancedMesh;
      seatAgalInst: THREE.InstancedMesh;
      seatArmLInst: THREE.InstancedMesh;
      seatArmRInst: THREE.InstancedMesh;
      seatShortSleeveLInst: THREE.InstancedMesh;
      seatShortSleeveRInst: THREE.InstancedMesh;
      seatHandLInst: THREE.InstancedMesh;
      seatHandRInst: THREE.InstancedMesh;
      seatLegLInst: THREE.InstancedMesh;
      seatLegRInst: THREE.InstancedMesh;
      seatMushafCoverInst: THREE.InstancedMesh;
      seatMushafPagesInst: THREE.InstancedMesh;
      seatRehalInst: THREE.InstancedMesh;
      seatedInstList: THREE.InstancedMesh[];
      seatHeadLowInst: THREE.InstancedMesh;
      seatTorsoLowInst: THREE.InstancedMesh;
      seatCoveredRidaLowInst: THREE.InstancedMesh;
      seatIzarLowInst: THREE.InstancedMesh;
      seatThobeLowInst: THREE.InstancedMesh;
      seatThobeLowerLowInst: THREE.InstancedMesh;
      seatTrouserPelvisLowInst: THREE.InstancedMesh;
      seatAbayaLowInst: THREE.InstancedMesh;
      seatAbayaLowerLowInst: THREE.InstancedMesh;
      seatLowerLowInst: THREE.InstancedMesh;
      seatHijabLowInst: THREE.InstancedMesh;
      seatKhimarLowInst: THREE.InstancedMesh;
      seatArmLLowInst: THREE.InstancedMesh;
      seatArmRLowInst: THREE.InstancedMesh;
      seatHandLLowInst: THREE.InstancedMesh;
      seatHandRLowInst: THREE.InstancedMesh;
      seatLegLLowInst: THREE.InstancedMesh;
      seatLegRLowInst: THREE.InstancedMesh;
      seatedLowInstList: THREE.InstancedMesh[];
      seatShadowInst: THREE.InstancedMesh;
    };
    wheelchairAgents: WheelchairAgent[];
    electricCartAgents: ElectricCartAgent[];
    maxTrackedAgents: number;
    agentX: Float32Array;
    agentY: Float32Array;
    agentZ: Float32Array;
    agentR: Float32Array;
    walkerOffX: Float32Array;
    walkerOffZ: Float32Array;
    walkerNomX: Float32Array;
    walkerNomY: Float32Array;
    walkerNomZ: Float32Array;
    walkerNomYaw: Float32Array;
    walkerSwing: Float32Array;
    walkerBob: Float32Array;
    walkerHarwalah: Uint8Array;
    walkerMovable: Uint8Array;
    walkerGoingNorth: Uint8Array;
    walkerMaxExtentZ: Float32Array;
    walkerSummitSnap: Float32Array;
    walkerLodState: Uint8Array;
    seatLodState: Uint8Array;
    crowdGridHead: Int32Array;
    crowdGridNext: Int32Array;
    poseState: {
      hasCustomPose: boolean;
      leanX: number;
      headRx: number;
      headRy: number;
      armLRx: number;
      armLRy: number;
      armLRz: number;
      armRRx: number;
      armRRy: number;
      armRRz: number;
      showCup: boolean;
    };
    writeWalkerParts: (
      idx: number,
      seed: WalkingCrowdSeed,
      wx: number,
      wy: number,
      wz: number,
      yaw: number,
      swing: number,
      bob: number,
      harwalahLean: boolean,
      groundSlopeZ?: number,
      lodMode?: 0 | 1 | 2,
      showFaceDetails?: boolean
    ) => void;
    writeSeatedWorshipper: (
      idx: number,
      s: CarpetWorshipperSeed,
      simTime: number,
      lodMode?: 0 | 1 | 2,
      showFaceDetails?: boolean
    ) => void;
    flushWalkerUpdates: () => void;
    flushSeatedUpdates: () => void;
  };

  makkahLivePrayer?: MakkahLivePrayerHandles & {
    shouldPauseCirculation: boolean;
    circulationSpeedScale: number;
    umrahDensityScale?: number;
    hideConflictingSceneCrowd: boolean;
    update: (
      elapsedSec: number,
      cameraPos?: THREE.Vector3,
      options?: {
        isTourActive?: boolean;
        qualityState?: AdaptiveQualityState;
        frustum?: THREE.Frustum;
      }
    ) => void;
    dispose: () => void;
  };
}

export function createSceneContext(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): HaramSceneContext {
  const maxAniso = isSoftwareGl
    ? 1
    : Math.min(detectLowEndDevice() ? 2 : 8, renderer.capabilities.getMaxAnisotropy());
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const dummy = new THREE.Object3D();
  const curvePoints: THREE.Vector3[] = [];

  // --- Procedural Textures ---
  const kiswahPlainTex = track(createKiswahTexture(false, maxAniso));
  const kiswahSitaraTex = track(createKiswahTexture(true, maxAniso));
  const kaabaRoofTex = track(createKaabaRoofTexture(maxAniso));
  const matafTex = track(createMatafMarbleTexture(maxAniso));
  const carpetTex = track(createPrayerCarpetTexture(maxAniso));
  const stoneTex = track(createFacadeStoneTexture(maxAniso));
  const mashrabiyaTex = track(createMashrabiyaTexture(maxAniso));
  const masaFloorTex = track(createMasaFloorTexture(maxAniso));
  const rockTex = track(createGraniteRockTexture(maxAniso));
  const desertGroundTex = track(createMakkahDesertGroundTexture(72, maxAniso));
  const safaPlaqueTex = track(
    createCalligraphyPlaqueTexture('جبل الصفا', 'إِنَّ الصَّفَا وَالْمَرْوَةَ مِن شَعَائِرِ اللَّهِ', '#0a3d2e', maxAniso)
  );
  const marwahPlaqueTex = track(
    createCalligraphyPlaqueTexture('جبل المروة', 'إِنَّ الصَّفَا وَالْمَرْوَةَ مِن شَعَائِرِ اللَّهِ', '#0a3d2e', maxAniso)
  );
  const zamzamSignTex = track(createZamzamSignTexture(maxAniso));
  const clockFaceTex = track(createClockFaceTexture(maxAniso));
  const clockCrestTex = track(createClockCrestTexture('اللَّهُ أَكْبَرُ', true, maxAniso));
  const clockBandTex = track(
    createClockCrestTexture('سُبْحَانَ اللَّهِ وَبِحَمْدِهِ · سُبْحَانَ اللَّهِ الْعَظِيمِ', false, maxAniso)
  );
  const clockMashrabiyaTex = track(createClockMashrabiyaTexture(maxAniso));
  const libraryPlaqueTex = track(
    createCalligraphyPlaqueTexture('مكتبة مكة المكرمة', 'شعب علي · أمام باب السلام', '#0a3d2e', maxAniso)
  );
  const columnMarbleTex = track(createColumnMarbleTexture(maxAniso));
  const ceilingCofferTex = track(createHaramCeilingCofferTexture(maxAniso));
  const domeInteriorTex = track(createDomeInteriorTexture(maxAniso));
  const rooftopTerraceTex = track(createRooftopTerraceTexture(maxAniso));
  const rooftopWalkwayTex = track(createRooftopWalkwayTexture(maxAniso));

  const sharedCharAssets = acquireSharedCharacterAssets(maxAniso);
  track({ dispose: () => sharedCharAssets.release() });
  const charTextures = sharedCharAssets.charTextures;

  // --- Shared PBR Materials ---
  const matafMat = track(
    new THREE.MeshStandardMaterial({
      map: matafTex,
      color: 0xf2f0eb,
      roughness: 0.35,
      metalness: 0.04,
      envMapIntensity: 0.38,
    })
  );
  const masaFloorMat = track(
    new THREE.MeshStandardMaterial({ map: masaFloorTex, color: 0xffffff, roughness: 0.12, metalness: 0.08 })
  );
  const plazaMat = track(
    new THREE.MeshStandardMaterial({
      map: matafTex,
      color: 0xf2f0eb,
      roughness: 0.35,
      metalness: 0.04,
      envMapIntensity: 0.38,
    })
  );
  const carpetMat = track(
    new THREE.MeshLambertMaterial({
      map: carpetTex,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const stoneMat = track(
    new THREE.MeshLambertMaterial({ map: stoneTex, color: 0xf4ede0 })
  );
  const warmGraniteMat = track(new THREE.MeshLambertMaterial({ color: 0x7b6a58 }));
  const darkMarbleMat = track(new THREE.MeshStandardMaterial({ color: 0x35302a, roughness: 0.34, metalness: 0.14 }));
  const whiteMarbleMat = track(new THREE.MeshStandardMaterial({ color: 0xfaf8f5, roughness: 0.25, metalness: 0.06 }));
  const bronzeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x6b5134,
      roughness: 0.36,
      metalness: 0.56,
      emissive: new THREE.Color(0x3a2815),
      emissiveIntensity: 0.16,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const mashrabiyaMat = track(
    new THREE.MeshStandardMaterial({
      map: mashrabiyaTex,
      roughness: 0.45,
      metalness: 0.35,
      emissive: new THREE.Color(0x8c6222),
      emissiveIntensity: 0.22,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xebc55b,
      roughness: 0.20,
      metalness: 0.76,
      emissive: new THREE.Color(0x9a7316),
      emissiveIntensity: 0.28,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.20,
      metalness: 0.65,
      emissive: new THREE.Color(0x64748b),
      emissiveIntensity: 0.22,
    })
  );
  const darkGreenMarbleMat = track(new THREE.MeshStandardMaterial({ color: 0x1a382c, roughness: 0.28, metalness: 0.12 }));
  const coolerBeigeMat = track(new THREE.MeshStandardMaterial({ color: 0xf2ebdc, roughness: 0.38, metalness: 0.06 }));
  const coolerLidMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.14 }));
  const coolBlueTapMat = track(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.24, metalness: 0.28 }));
  const zamzamSignMat = track(
    new THREE.MeshStandardMaterial({
      map: zamzamSignTex,
      emissive: new THREE.Color(0x064e3b),
      emissiveIntensity: 0.35,
      roughness: 0.32,
      metalness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const emissiveGoldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf5d46e,
      emissive: new THREE.Color(0xdca935),
      emissiveIntensity: 0.28,
      roughness: 0.24,
      metalness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const lampGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff7d6,
      emissive: new THREE.Color(0xfde68a),
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.1,
    })
  );
  const greenMasaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: new THREE.Color(0x059669),
      emissiveIntensity: 1.2,
      roughness: 0.22,
      metalness: 0.18,
    })
  );
  const greenNeonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x6ee7b7,
      emissive: new THREE.Color(0x10b981),
      emissiveIntensity: 1.85,
      roughness: 0.15,
      metalness: 0.1,
    })
  );
  const domeMat = track(new THREE.MeshStandardMaterial({ color: 0xf7f3eb, roughness: 0.36, metalness: 0.06 }));
  const canopyMat = track(
    new THREE.MeshLambertMaterial({ color: 0xf8f3e8, side: THREE.DoubleSide })
  );
  const rockMat = track(
    new THREE.MeshLambertMaterial({ map: rockTex, flatShading: true })
  );
  const emeraldDomeMat = track(new THREE.MeshStandardMaterial({ color: 0x0f513b, roughness: 0.32, metalness: 0.25 }));
  const libraryPlaqueMat = track(
    new THREE.MeshStandardMaterial({
      map: libraryPlaqueTex,
      emissive: new THREE.Color(0x0a3d2e),
      emissiveIntensity: 0.35,
      roughness: 0.34,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const desertGroundMat = track(
    new THREE.MeshLambertMaterial({
      map: desertGroundTex,
      color: 0xd6bfa2,
    })
  );
  const exteriorRoadMat = track(
    new THREE.MeshLambertMaterial({
      color: 0x57524c,
    })
  );
  const clockHousingMat = track(new THREE.MeshStandardMaterial({ color: 0x0b3326, roughness: 0.36, metalness: 0.32 }));
  const clockMashrabiyaMat = track(
    new THREE.MeshStandardMaterial({
      map: clockMashrabiyaTex,
      emissiveMap: clockMashrabiyaTex,
      emissive: new THREE.Color(0x10b981),
      emissiveIntensity: 0.16,
      roughness: 0.38,
      metalness: 0.4,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const clockCrestMat = track(
    new THREE.MeshStandardMaterial({
      map: clockCrestTex,
      emissiveMap: clockCrestTex,
      emissive: new THREE.Color(0xfef3c7),
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.25,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const clockBandMat = track(
    new THREE.MeshStandardMaterial({
      map: clockBandTex,
      emissiveMap: clockBandTex,
      emissive: new THREE.Color(0xfde68a),
      emissiveIntensity: 0.32,
      roughness: 0.3,
      metalness: 0.25,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const clockDialMat = track(
    new THREE.MeshStandardMaterial({
      map: clockFaceTex,
      emissiveMap: clockFaceTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.22,
      roughness: 0.24,
      metalness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const clockHandDarkMat = track(new THREE.MeshStandardMaterial({ color: 0x0c1a15, roughness: 0.28, metalness: 0.48 }));

  const roofMatStandard = track(
    new THREE.MeshLambertMaterial({ map: rooftopTerraceTex, color: 0xf4eee4, transparent: true, opacity: 1 })
  );
  const roofMatAccent = track(
    new THREE.MeshLambertMaterial({ map: rooftopTerraceTex, color: 0xfcf9f2, transparent: true, opacity: 1 })
  );
  const columnMarbleMat = track(
    new THREE.MeshStandardMaterial({
      map: columnMarbleTex,
      color: 0xfbf7ef,
      roughness: 0.24,
      metalness: 0.05,
      envMapIntensity: 0.42,
    })
  );
  const darkGranitePlinthMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3a2e24,
      roughness: 0.24,
      metalness: 0.16,
      envMapIntensity: 0.38,
    })
  );
  const columnBrassVentMat = track(
    new THREE.MeshStandardMaterial({
      map: mashrabiyaTex,
      color: 0xdcb554,
      roughness: 0.32,
      metalness: 0.56,
      emissive: new THREE.Color(0x8a6918),
      emissiveIntensity: 0.22,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const ceilingCofferMat = track(
    new THREE.MeshStandardMaterial({
      map: ceilingCofferTex,
      color: 0xfaf5eb,
      roughness: 0.44,
      metalness: 0.12,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 1,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    })
  );
  const domeSoffitMat = track(
    new THREE.MeshStandardMaterial({
      map: domeInteriorTex,
      color: 0xfbf4e4,
      roughness: 0.36,
      metalness: 0.16,
      side: THREE.BackSide,
      transparent: true,
      opacity: 1,
    })
  );
  const roofWhiteMarbleMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfaf8f5, roughness: 0.25, metalness: 0.06, transparent: true, opacity: 1 })
  );
  const roofStoneMat = track(
    new THREE.MeshLambertMaterial({ map: stoneTex, color: 0xf4ede0, transparent: true, opacity: 1 })
  );
  const roofGoldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xebc55b,
      roughness: 0.20,
      metalness: 0.76,
      emissive: new THREE.Color(0x9a7316),
      emissiveIntensity: 0.28,
      transparent: true,
      opacity: 1,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const roofDomeMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf7f3eb, roughness: 0.36, metalness: 0.06, transparent: true, opacity: 1 })
  );
  const roofMashrabiyaMat = track(
    new THREE.MeshStandardMaterial({
      map: mashrabiyaTex,
      roughness: 0.45,
      metalness: 0.35,
      emissive: new THREE.Color(0x8c6222),
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 1,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const roofLampGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff7d6,
      emissive: new THREE.Color(0xfde68a),
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.1,
      transparent: true,
      opacity: 1,
    })
  );
  const rooftopWalkwayMat = track(
    new THREE.MeshLambertMaterial({
      map: rooftopWalkwayTex,
      color: 0xf7f4ec,
      transparent: true,
      opacity: 1,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const mushafWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4c2b14,
      roughness: 0.36,
      metalness: 0.12,
    })
  );
  const mushafPageMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfbf5e6,
      roughness: 0.42,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const contactShadowMat = track(
    new THREE.MeshBasicMaterial({
      map: charTextures.contactShadowMap,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );

  const pointedArchGeoCache = new Map<string, THREE.BufferGeometry>();
  const createPointedArchBayGeometry = (
    bayW: number,
    bayH: number,
    archSpan: number,
    springY: number,
    apexY: number,
    depth: number
  ) => {
    const key = `${bayW}|${bayH}|${archSpan}|${springY}|${apexY}|${depth}`;
    const cached = pointedArchGeoCache.get(key);
    if (cached) return cached;

    const hw = bayW / 2;
    const hs = archSpan / 2;
    const outer = new THREE.Shape();
    outer.moveTo(-hw, 0);
    outer.lineTo(-hw, bayH);
    for (let k = 1; k <= 8; k++) {
      outer.lineTo(-hw + (k / 8) * bayW, bayH);
    }
    outer.lineTo(hw, 0);
    outer.lineTo(hs, 0);
    outer.lineTo(hs, springY);
    outer.quadraticCurveTo(hs * 0.92, apexY * 0.94, 0, apexY);
    outer.quadraticCurveTo(-hs * 0.92, apexY * 0.94, -hs, springY);
    outer.lineTo(-hs, 0);
    outer.closePath();

    const geo = track(new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: false, curveSegments: 12 }));
    geo.translate(0, 0, -depth / 2);
    pointedArchGeoCache.set(key, geo);
    return geo;
  };

  const pointedArchTrimGeoCache = new Map<string, THREE.BufferGeometry>();
  const createPointedArchTrimGeometry = (
    archSpan: number,
    springY: number,
    apexY: number,
    trimThickness: number,
    depth: number
  ) => {
    const key = `trim|${archSpan}|${springY}|${apexY}|${trimThickness}|${depth}`;
    const cached = pointedArchTrimGeoCache.get(key);
    if (cached) return cached;

    // Protrude +0.04m physically inside the marble arch soffit so inner curve never Z-fights with stone arch body
    const innerProtrude = 0.04;
    const hsIn = Math.max(0.2, archSpan / 2 - innerProtrude);
    const apexIn = apexY - innerProtrude;
    const hsOut = archSpan / 2 + trimThickness;
    const apexOut = apexY + trimThickness;
    const trim = new THREE.Shape();
    trim.moveTo(-hsOut, springY);
    trim.quadraticCurveTo(-hsOut * 0.92, apexOut * 0.94, 0, apexOut);
    trim.quadraticCurveTo(hsOut * 0.92, apexOut * 0.94, hsOut, springY);
    trim.lineTo(hsIn, springY);
    trim.quadraticCurveTo(hsIn * 0.92, apexIn * 0.94, 0, apexIn);
    trim.quadraticCurveTo(-hsIn * 0.92, apexIn * 0.94, -hsIn, springY);
    trim.closePath();

    const geo = track(new THREE.ExtrudeGeometry(trim, { depth, bevelEnabled: false, curveSegments: 12 }));
    geo.translate(0, 0, -depth / 2);
    pointedArchTrimGeoCache.set(key, geo);
    return geo;
  };

  const buildArchedSaudiWall = (
    parent: THREE.Group,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    wallH = 14.0,
    bayTargetW = 5.2
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const totalLen = Math.hypot(dx, dz);
    if (totalLen < 0.8) return;
    const ry = Math.atan2(dx, dz) - Math.PI / 2;
    const bays = Math.max(1, Math.round(totalLen / bayTargetW));
    const bayW = totalLen / bays;

    const wallMesh = new THREE.Mesh(track(new THREE.BoxGeometry(totalLen, wallH, 1.45)), stoneMat);
    wallMesh.position.set((x1 + x2) / 2, wallH / 2, (z1 + z2) / 2);
    wallMesh.rotation.y = ry;
    parent.add(wallMesh);

    const dadoMesh = new THREE.Mesh(track(new THREE.BoxGeometry(totalLen + 0.1, 2.2, 1.62)), warmGraniteMat);
    dadoMesh.position.set((x1 + x2) / 2, 1.1, (z1 + z2) / 2);
    dadoMesh.rotation.y = ry;
    parent.add(dadoMesh);

    const corniceMesh = new THREE.Mesh(track(new THREE.BoxGeometry(totalLen + 0.15, 0.5, 1.72)), whiteMarbleMat);
    corniceMesh.position.set((x1 + x2) / 2, wallH + 0.18, (z1 + z2) / 2);
    corniceMesh.rotation.y = ry;
    parent.add(corniceMesh);

    const parapetMesh = new THREE.Mesh(track(new THREE.BoxGeometry(totalLen, 0.9, 0.72)), whiteMarbleMat);
    parapetMesh.position.set((x1 + x2) / 2, wallH + 0.85, (z1 + z2) / 2);
    parapetMesh.rotation.y = ry;
    parent.add(parapetMesh);

    const winW = Math.min(3.1, bayW * 0.6);
    const bayWinGeo = track(new THREE.BoxGeometry(winW, 6.8, 1.62));
    const bayFrameGeo = track(new THREE.BoxGeometry(winW + 0.36, 7.2, 1.54));
    const baySillGeo = track(new THREE.BoxGeometry(winW + 0.5, 0.26, 1.8));
    const pierGeo = track(new THREE.BoxGeometry(0.62, wallH + 0.25, 1.66));

    const winInst = track(new THREE.InstancedMesh(bayWinGeo, mashrabiyaMat, bays));
    const frameInst = track(new THREE.InstancedMesh(bayFrameGeo, whiteMarbleMat, bays));
    const sillInst = track(new THREE.InstancedMesh(baySillGeo, goldMat, bays));
    const pierInst = bays > 1 ? track(new THREE.InstancedMesh(pierGeo, stoneMat, bays - 1)) : null;

    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, ry, 0);
    for (let b = 0; b < bays; b++) {
      const f = (b + 0.5) / bays;
      const bx = x1 + dx * f;
      const bz = z1 + dz * f;

      dummy.position.set(bx, 7.3, bz);
      dummy.updateMatrix();
      winInst.setMatrixAt(b, dummy.matrix);
      frameInst.setMatrixAt(b, dummy.matrix);

      dummy.position.set(bx, 3.65, bz);
      dummy.updateMatrix();
      sillInst.setMatrixAt(b, dummy.matrix);

      if (b > 0 && pierInst) {
        const pf = b / bays;
        dummy.position.set(x1 + dx * pf, wallH / 2 + 0.1, z1 + dz * pf);
        dummy.updateMatrix();
        pierInst.setMatrixAt(b - 1, dummy.matrix);
      }
    }
    winInst.instanceMatrix.needsUpdate = true;
    winInst.computeBoundingSphere();
    frameInst.instanceMatrix.needsUpdate = true;
    frameInst.computeBoundingSphere();
    sillInst.instanceMatrix.needsUpdate = true;
    sillInst.computeBoundingSphere();
    parent.add(winInst, frameInst, sillInst);
    if (pierInst) {
      pierInst.instanceMatrix.needsUpdate = true;
      pierInst.computeBoundingSphere();
      parent.add(pierInst);
    }
  };

  const archCtx: HaramArchContext = {
    mats: {
      stoneMat,
      whiteMarbleMat,
      warmGraniteMat,
      darkMarbleMat,
      goldMat,
      emissiveGoldMat,
      bronzeMat,
      mashrabiyaMat,
      domeMat,
      lampGlowMat,
      roofMatStandard,
      roofMatAccent,
      columnMarbleMat,
      darkGranitePlinthMat,
      columnBrassVentMat,
      ceilingCofferMat,
      domeSoffitMat,
      roofWhiteMarbleMat,
      roofStoneMat,
      roofGoldMat,
      roofDomeMat,
      roofMashrabiyaMat,
      roofLampGlowMat,
      rooftopWalkwayMat,
      mushafWoodMat,
      mushafPageMat,
    },
    track,
    isSoftwareGl,
    geoCache: new Map<string, THREE.BufferGeometry>(),
  };

  // Shared flat decal ribbon builder & geometries
  const createFlatGroundRibbon = (
    curve: THREE.CatmullRomCurve3,
    segments: number,
    halfWidth: number,
    groundSampler: (x: number, z: number, curveY: number) => number,
    yBias = 0.011
  ): THREE.BufferGeometry => {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const pt = new THREE.Vector3();
    const tan = new THREE.Vector3();

    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      curve.getPointAt(u, pt);
      curve.getTangentAt(u, tan);
      const lenXZ = Math.hypot(tan.x, tan.z) || 1;
      const nx = -tan.z / lenXZ;
      const nz = tan.x / lenXZ;

      const lx = pt.x - nx * halfWidth;
      const lz = pt.z - nz * halfWidth;
      const rx = pt.x + nx * halfWidth;
      const rz = pt.z + nz * halfWidth;

      const gyL = groundSampler(lx, lz, pt.y);
      const gyC = groundSampler(pt.x, pt.z, pt.y);
      const gyR = groundSampler(rx, rz, pt.y);
      const yFlat = Math.max(gyL, gyC, gyR) + yBias;

      positions.push(lx, yFlat, lz, rx, yFlat, rz);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, u, 1, u);

      if (i < segments) {
        const base = i * 2;
        indices.push(base, base + 2, base + 1);
        indices.push(base + 1, base + 2, base + 3);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  };

  const flatChevronShape = new THREE.Shape();
  flatChevronShape.moveTo(0, 0.24);
  flatChevronShape.lineTo(-0.18, -0.14);
  flatChevronShape.lineTo(0, -0.05);
  flatChevronShape.lineTo(0.18, -0.14);
  flatChevronShape.closePath();
  const flatChevronGeo = track(new THREE.ShapeGeometry(flatChevronShape));
  flatChevronGeo.rotateX(Math.PI / 2);

  const flatFloorOrbGeo = track(new THREE.CircleGeometry(0.17, 16));
  flatFloorOrbGeo.rotateX(-Math.PI / 2);

  const flatOrbDecalMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xa7f3d0,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      side: THREE.DoubleSide,
    })
  );

  // Riwaq Circular Colonnade & Gate Passage Openings
  const circularGateOpenings: Array<{ ang: number; isMajor: boolean }> = HARAM_GATES.filter(
    (g) =>
      g.direction !== 'expansion' &&
      g.id !== 'gate-13' &&
      g.id !== 'gate-15' &&
      g.id !== 'gate-19' &&
      g.id !== 'gate-22' &&
      g.id !== 'gate-25'
  ).map((g) => ({
    ang: Math.atan2(g.position[2], g.position[0]),
    isMajor: Boolean(g.isMajor),
  }));
  circularGateOpenings.push({ ang: Math.atan2(24, -58), isMajor: true });

  const isNearGateAngle = (ang: number, threshold?: number, usePerGateSize = false) => {
    for (let i = 0; i < circularGateOpenings.length; i++) {
      let diff = Math.abs(ang - circularGateOpenings[i].ang);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      const limit = usePerGateSize
        ? circularGateOpenings[i].isMajor
          ? Math.max(0.112, threshold ?? 0)
          : 0.088
        : threshold ?? 0.088;
      if (diff < limit) return true;
    }
    return false;
  };

  return {
    renderer,
    maxAniso,
    isSoftwareGl,
    root,
    disposables,
    track,
    dummy,
    curvePoints,
    textures: {
      kiswahPlainTex,
      kiswahSitaraTex,
      kaabaRoofTex,
      safaPlaqueTex,
      marwahPlaqueTex,
      charTextures,
    },
    mats: {
      matafMat,
      masaFloorMat,
      plazaMat,
      carpetMat,
      stoneMat,
      warmGraniteMat,
      darkMarbleMat,
      whiteMarbleMat,
      bronzeMat,
      mashrabiyaMat,
      goldMat,
      chromeMat,
      darkGreenMarbleMat,
      coolerBeigeMat,
      coolerLidMat,
      coolBlueTapMat,
      zamzamSignMat,
      emissiveGoldMat,
      lampGlowMat,
      greenMasaMat,
      greenNeonMat,
      domeMat,
      canopyMat,
      rockMat,
      emeraldDomeMat,
      libraryPlaqueMat,
      clockHousingMat,
      clockMashrabiyaMat,
      clockCrestMat,
      clockBandMat,
      clockDialMat,
      clockHandDarkMat,
      roofMatStandard,
      roofMatAccent,
      columnMarbleMat,
      darkGranitePlinthMat,
      columnBrassVentMat,
      ceilingCofferMat,
      domeSoffitMat,
      roofWhiteMarbleMat,
      roofStoneMat,
      roofGoldMat,
      roofDomeMat,
      roofMashrabiyaMat,
      roofLampGlowMat,
      rooftopWalkwayMat,
      mushafWoodMat,
      mushafPageMat,
      contactShadowMat,
      desertGroundMat,
      exteriorRoadMat,
    },
    archCtx,
    createPointedArchBayGeometry,
    createPointedArchTrimGeometry,
    buildArchedSaudiWall,
    decals: {
      createFlatGroundRibbon,
      flatChevronGeo,
      flatFloorOrbGeo,
      flatOrbDecalMat,
    },
    roof: {
      upperRoofMeshes: [],
      lowerRoofMeshes: [],
      roofMeshes: [],
      roofMaterials: [
        roofMatStandard,
        roofMatAccent,
        ceilingCofferMat,
        domeSoffitMat,
        roofWhiteMarbleMat,
        roofStoneMat,
        roofGoldMat,
        roofDomeMat,
        roofMashrabiyaMat,
        roofLampGlowMat,
        rooftopWalkwayMat,
      ],
      currentCutawayMode: 0,
    },
    layout: {
      colmanRacks: [],
      drinkingFountains: [],
      mushafStands: [],
      umbrellaPositions: [],
      plazaLampCoords: [],
      pillarPositions: [],
      wallBayCoords: [],
      curbCoords: [],
      centralColStations: [],
      expColCoords: [],
      expCornerVerts: [],
      minaretPlacements: [],
      gateHitboxes: [],
      gateJambObbs: [],
      archPierObbs: [],
      gateThresholdZones: [],
      doorways: [],
      outerMosquePolyXZ: [],
      safaWalkPolyXZ: [],
      safaThresholdTopY: 0.15,
      isNearGateAngle,
    },
    objs: {
      masaOverheadMeshes: [],
      walkableGroundMeshes: [],
      barberRigs: [],
      clockHandPivots: [],
      landmarkLabelSprites: [],
      disposeMakkahLandmarks: () => {},
    } as HaramSceneContext['objs'],
    nav: {
      pathOrbs: [],
      currentCurve: null,
      landmarkGateCurve: null,
      landmarkGateOrbs: [],
    } as unknown as HaramSceneContext['nav'],
    terrain: {} as HaramSceneContext['terrain'],
    lighting: {
      nightGlowLights: [],
      currentPreset: 'day',
    } as unknown as HaramSceneContext['lighting'],
    rituals: {
      tawafRingCurves: [],
      tawafOrbs: [],
      saiLapCurves: [],
      saiOrbs: [],
      currentActiveTawafLap: 0,
      currentActiveSaiLap: 0,
    } as unknown as HaramSceneContext['rituals'],
    hero: {
      state: {
        visible: false,
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        walking: false,
        characterType: 'man',
      },
      lastRawX: 0,
      lastRawZ: 0,
      worldPrevX: 0,
      worldPrevZ: 0,
      avoidX: 0,
      avoidZ: 0,
      steering: createPlayerSteeringState(),
      manualWalkPlayer: createPlayerObstacleState(),
      manualWalkSteering: createPlayerSteeringState(),
      visualYaw: 0,
      safePos: new THREE.Vector3(),
      maqamWorshippers: [],
    } as unknown as HaramSceneContext['hero'],
    crowd: {
      geos: sharedCharAssets.crowdGeos,
      lowGeos: sharedCharAssets.crowdLowGeos,
      tourCrowdOnly: false,
      prayerSyncMode: 'individual',
    } as HaramSceneContext['crowd'],
  };
}
