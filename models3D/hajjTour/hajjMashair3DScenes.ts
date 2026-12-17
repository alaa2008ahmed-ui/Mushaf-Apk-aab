import * as THREE from 'three';
import { JamaratPillarId, MasharSiteId } from './hajj3DTourData';
import {
  createBarberShopSignTexture,
  createFacadeStoneTexture,
  createGraniteRockTexture,
  createMashrabiyaTexture,
  createPlazaMarbleTexture,
  createPrayerCarpetTexture,
  getTextureResolutionScale,
} from '../masjidHaram/masjidHaram3DTextures';
import {
  createMakkahMinaretBuilder,
  createSaudiRibbedDome,
  HaramArchContext,
} from '../masjidHaram/masjidHaramArchitecture';
import {
  acquireSharedCharacterAssets,
  createHeroCharacterRig,
  FemaleOutfitStyle,
  FootwearStyle,
  HeroCharacterAnimationInput,
  HeroCharacterRig,
  HeroCharacterType,
  HeroHairStyle,
  MaleFacialHairStyle,
  MaleHeadgearStyle,
  MaleOutfitStyle,
} from '../shared/characters/haramCharacters3D';
import {
  computeCrowdPrayerPhase,
  createEmptySalahPose,
  evaluateUnifiedSalahCycle,
  type PrayerRakahCount,
  type PrayerSyncMode,
} from '../shared/crowdAndPrayer/unifiedPrayerSystem';
import {
  createArticulatedPrayerPool,
  createArticulatedPrayerUpperTransforms,
} from '../shared/crowdAndPrayer/articulatedPrayerInstancedPool';
import {
  computeSittingJoints,
  computeStepLength,
  computeStrideFrequency,
  createEmptyCrowdWalkGait,
  createEmptyHumanJoints,
  evaluateCrowdWalkGait,
  type GaitOptions,
  type PostureOptions,
  type SitActivity,
  type SitPostureStyle,
} from '../shared/characters/unifiedHumanLocomotionSystem';
import { LightingPreset } from '../masjidHaram/masjidHaram3DScene';
import {
  applyNpcAvoidStaticPlayer,
  computeForwardConeSteering,
  COS_45_DEG,
  createPlayerObstacleState,
  createPlayerSteeringState,
  resetPlayerSteeringState,
  resolvePlayerAgentNonPenetration,
  type AgentArrayView,
  type Vec2Out,
} from '../shared/crowdAndPrayer/unifiedCrowdAvoidance';
import {
  DEFAULT_QUALITY_STATE,
  disposeTrackedItems,
  StaticMergeAccumulator,
  type AdaptiveQualityState,
} from '../shared/performance/threePerformanceOptimizer';
import { createRealisticSkyDome } from '../shared/environment/realisticSkyDome';
import {
  resolveCulturalVisitorAttire,
  type AttireSceneZone,
} from '../shared/characters/unifiedCharacterAttire';

let _mashairPrayerSyncMode: PrayerSyncMode = 'individual';
const _mashairHumanJoints = createEmptyHumanJoints();
const _mashairWalkGait = createEmptyCrowdWalkGait();
const _mashairGaitOpts: GaitOptions = { isFemale: false };
const _mashairPostureOpts: PostureOptions = { isFemale: false, variant: 0, supineHandsOnBelly: false };

export type MashairOutsideId = Exclude<MasharSiteId, 'haram'>;

export const MASHAIR_SITE_COORDS = {
  khayfZ: -78,
  khayfCarpetCenterZ: -61.2,
  khayfCarpetTargetZ: -57.5,
  hadyX: 220,
  hadyZ: 16,
  halqX: -220,
  halqZ: -14,
} as const;

export interface MashairHeroConfig {
  site: MashairOutsideId;
  characterType: HeroCharacterType;
  hairShort: boolean;
  hairStyle?: HeroHairStyle;
  trimmingHair?: boolean;
  wearingRegularClothes: boolean;
  barefoot?: boolean;
  wearingSocks?: boolean;
  hasDjellabaHood?: boolean;
  footwear?: FootwearStyle;
  maleOutfit?: MaleOutfitStyle;
  maleHeadgear?: MaleHeadgearStyle;
  facialHair?: MaleFacialHairStyle;
  femaleStyle?: FemaleOutfitStyle;
  praying?: boolean;
  prayPhase?: number;
  prayRakahs?: PrayerRakahCount;
  raisingHands?: boolean;
  crouching?: boolean;
  walking?: boolean;
  harwalah?: boolean;
  activePillar?: JamaratPillarId;
  /** Optional custom position override relative to site origin */
  pos?: [number, number, number];
  yaw?: number;
}

export interface MashairSceneHandles {
  root: THREE.Group;
  sunLight?: THREE.DirectionalLight;
  siteGroups: Record<MashairOutsideId, THREE.Group>;
  interactiveMeshes: THREE.Object3D[];
  applyLighting: (preset: LightingPreset, scene: THREE.Scene, activeSite: MashairOutsideId) => void;
  setActiveSite: (site: MashairOutsideId | null) => void;
  setHeroConfig: (cfg: MashairHeroConfig) => void;
  setPrayerSyncMode?: (mode: PrayerSyncMode) => void;
  triggerPebbleThrow: (pillar: JamaratPillarId) => void;
  resetJamaratPebbles: () => void;
  triggerPickPebbles: () => void;
  getCameraPreset: (
    site: MashairOutsideId,
    activePillar?: JamaratPillarId,
    isPortrait?: boolean
  ) => { pos: [number, number, number]; target: [number, number, number] };
  getHeroWorldPosition: (out?: THREE.Vector3) => THREE.Vector3;
  getHeroCrowdSpeedFactor: () => number;
  resolveTourCameraOcclusion: (
    focusPoint: THREE.Vector3,
    desiredCamPos: THREE.Vector3,
    outCamPos?: THREE.Vector3,
    minDist?: number,
    preferredCamPos?: THREE.Vector3
  ) => THREE.Vector3;
  update: (
    delta: number,
    elapsed: number,
    playing: boolean,
    speed: number,
    cameraPos?: THREE.Vector3,
    qualityState?: AdaptiveQualityState,
    frustum?: THREE.Frustum,
    ritualKind?: string,
    isOverheadView?: boolean
  ) => void;
  dispose: () => void;
}

function makeCanvasSignTexture(
  titleAr: string,
  subtitleEn: string,
  bgColor = '#065f46',
  borderColor = '#fbbf24',
  textColor = '#ffffff',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const s = getTextureResolutionScale();
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(128, Math.round(512 * s));
  canvas.height = Math.max(64, Math.round(192 * s));
  const ctx = canvas.getContext('2d')!;
  ctx.scale(canvas.width / 512, canvas.height / 192);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 172);
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let fontSize = 40;
  ctx.font = `bold ${fontSize}px "Amiri", "Cairo", sans-serif`;
  while (ctx.measureText(titleAr).width > 450 && fontSize > 18) {
    fontSize -= 2;
    ctx.font = `bold ${fontSize}px "Amiri", "Cairo", sans-serif`;
  }
  ctx.fillText(titleAr, 256, 72);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(subtitleEn, 256, 134);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeGravelFloorTexture(
  baseHex: string,
  speckLight: string,
  speckDark: string,
  repeat = 26,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const s = getTextureResolutionScale();
  const dim = Math.max(128, Math.round(512 * s));
  const canvas = document.createElement('canvas');
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dim / 512, dim / 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  const speckCount = Math.round(7500 * s);
  for (let i = 0; i < speckCount; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * 512;
    const py = Math.abs(y) * 512;
    const r = 0.8 + (i % 4) * 0.7;
    ctx.fillStyle = i % 3 === 0 ? speckLight : speckDark;
    ctx.globalAlpha = 0.28 + (i % 5) * 0.08;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeTentFabricTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const s = getTextureResolutionScale();
  const dim = Math.max(64, Math.round(256 * s));
  const canvas = document.createElement('canvas');
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dim / 256, dim / 256);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let x = 0; x < 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function buildHajjMashairScenes(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): MashairSceneHandles {
  const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const disposables: Array<{ dispose: () => void }> = [];
  const siteDisposables: Record<MashairOutsideId, Array<{ dispose: () => void }>> = {
    mina: [],
    arafat: [],
    muzdalifah: [],
    jamarat: [],
  };
  let activeTrackTarget: Array<{ dispose: () => void }> = disposables;
  const track = <T extends { dispose: () => void }>(item: T): T => {
    activeTrackTarget.push(item);
    return item;
  };
  const trackRoot = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  root.visible = false;

  // =========================================================================
  // SHARED LIGHTS & SKY CELESTIAL ELEMENTS
  // =========================================================================
  const ambientLight = new THREE.AmbientLight(0xfffdf8, 0.42);
  const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0xcab598, 0.95);
  const sunLight = new THREE.DirectionalLight(0xfff6e5, 2.05);
  sunLight.position.set(110, 145, 90);
  sunLight.castShadow = false;
  const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.65);
  fillLight.position.set(-90, 75, -110);
  root.add(ambientLight, hemiLight, sunLight, fillLight);

  const skySystem = createRealisticSkyDome(trackRoot, 680);
  root.add(skySystem.group);

  // Shared Textures & Materials
  const stoneTex = track(createFacadeStoneTexture(maxAniso));
  const marbleTex = track(createPlazaMarbleTexture(maxAniso));
  const rockTex = track(createGraniteRockTexture(maxAniso));
  const mashrabiyaTex = track(createMashrabiyaTexture(maxAniso));
  const carpetTex = track(createPrayerCarpetTexture(maxAniso));
  const tentTex = track(makeTentFabricTexture(maxAniso));
  const desertSandTex = track(makeGravelFloorTexture('#cfb58d', '#e4d1b0', '#b2976e', 76, maxAniso));
  const muzdalifahGravelTex = track(makeGravelFloorTexture('#928779', '#b5aa9c', '#70675b', 80, maxAniso));

  const stoneMat = track(
    new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xf1e6d2, roughness: 0.72, metalness: 0.04 })
  );
  const whiteMarbleMat = track(
    new THREE.MeshStandardMaterial({ map: marbleTex, color: 0xfafaf9, roughness: 0.34, metalness: 0.05 })
  );
  const warmGraniteMat = track(
    new THREE.MeshStandardMaterial({ map: rockTex, color: 0xc2b098, roughness: 0.8, metalness: 0.04 })
  );
  const darkMarbleMat = track(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.36, metalness: 0.14 })
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.28, metalness: 0.85 })
  );
  const emissiveGoldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.85,
      roughness: 0.3,
      metalness: 0.4,
    })
  );
  const bronzeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x785630, roughness: 0.42, metalness: 0.65 })
  );
  const mashrabiyaMat = track(
    new THREE.MeshStandardMaterial({ map: mashrabiyaTex, color: 0x92400e, roughness: 0.55, metalness: 0.3 })
  );
  const domeMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.35, metalness: 0.08 })
  );
  const greenDomeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.36, metalness: 0.16 })
  );
  const lampGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: new THREE.Color(0xfde68a),
      emissiveIntensity: 0.85,
      roughness: 0.2,
    })
  );
  const mountainMat = track(
    new THREE.MeshStandardMaterial({
      map: rockTex,
      color: 0x967e68,
      roughness: 0.9,
      metalness: 0.03,
      flatShading: true,
    })
  );
  const desertFloorMat = track(
    new THREE.MeshStandardMaterial({ map: desertSandTex, roughness: 0.9, metalness: 0.02 })
  );
  const asphaltRoadMat = track(
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.86, metalness: 0.04 })
  );
  const curbStoneMat = track(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72, metalness: 0.05 })
  );
  const tentMat = track(
    new THREE.MeshStandardMaterial({
      map: tentTex,
      color: 0xf8fafc,
      roughness: 0.72,
      metalness: 0.02,
      emissive: new THREE.Color(0xfef3c7),
      emissiveIntensity: 0.04,
    })
  );
  const tentTrimMat = track(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65, metalness: 0.1 })
  );
  const tentDoorMat = track(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8, metalness: 0.04 })
  );
  const foliageMat = track(
    new THREE.MeshStandardMaterial({ color: 0x2f6b3c, roughness: 0.84, metalness: 0.02 })
  );
  const trunkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9, metalness: 0.02 })
  );
  const carpetMat = track(
    new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.88, metalness: 0.02 })
  );
  const woodFenceMat = track(
    new THREE.MeshStandardMaterial({ color: 0x855e3c, roughness: 0.85, metalness: 0.03 })
  );
  const woolWhiteMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf3f0e8, roughness: 0.94, metalness: 0.01 })
  );
  const yellowPaintMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55, metalness: 0.05 })
  );

  const muzdalifahFloorMat = trackRoot(
    new THREE.MeshStandardMaterial({ map: muzdalifahGravelTex, roughness: 0.94, metalness: 0.03 })
  );
  const tentBaseGeo = trackRoot(new THREE.BoxGeometry(7.2, 2.7, 7.2));
  const tentRoofGeo = trackRoot(new THREE.ConeGeometry(5.5, 3.2, 4));
  tentRoofGeo.rotateY(Math.PI / 4);
  const tentStripeGeo = trackRoot(new THREE.BoxGeometry(7.35, 0.32, 7.35));
  const tentDoorGeo = trackRoot(new THREE.BoxGeometry(1.5, 2.0, 7.38));
  const lampPoleGeo = trackRoot(new THREE.CylinderGeometry(0.14, 0.2, 6.2, 8));
  const lampHeadGeo = trackRoot(new THREE.SphereGeometry(0.42, 8, 8));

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
      roofMatStandard: stoneMat,
      roofMatAccent: whiteMarbleMat,
      columnMarbleMat: whiteMarbleMat,
      darkGranitePlinthMat: warmGraniteMat,
      columnBrassVentMat: goldMat,
      ceilingCofferMat: stoneMat,
      domeSoffitMat: domeMat,
      roofWhiteMarbleMat: whiteMarbleMat,
      roofStoneMat: stoneMat,
      roofGoldMat: goldMat,
      roofDomeMat: domeMat,
      roofMashrabiyaMat: mashrabiyaMat,
      roofLampGlowMat: lampGlowMat,
      rooftopWalkwayMat: stoneMat,
      mushafWoodMat: woodFenceMat,
      mushafPageMat: whiteMarbleMat,
    },
    track: trackRoot,
    isSoftwareGl,
    geoCache: new Map(),
  };
  const buildMinaret = createMakkahMinaretBuilder(archCtx);

  // Helper: Islamic Pointed Arch Bay Builder (InstancedMesh batched)
  const buildArcadeColonnade = (
    parent: THREE.Group,
    bays: number,
    baySpan: number,
    height: number,
    zPos: number,
    depth = 1.6
  ) => {
    const totalW = bays * baySpan;
    const colGeo = track(new THREE.CylinderGeometry(0.38, 0.45, height * 0.72, 10));
    const capGeo = track(new THREE.BoxGeometry(1.15, 0.45, 1.15));
    const spandrelGeo = track(new THREE.BoxGeometry(baySpan, height * 0.28, depth));
    const archTrimGeo = track(
      new THREE.TorusGeometry(baySpan * 0.42, 0.16, 6, 14, Math.PI)
    );

    const colInst = track(new THREE.InstancedMesh(colGeo, whiteMarbleMat, bays + 1));
    const capInst = track(new THREE.InstancedMesh(capGeo, goldMat, bays + 1));
    const spandrelInst = track(new THREE.InstancedMesh(spandrelGeo, stoneMat, bays));
    const archInst = track(new THREE.InstancedMesh(archTrimGeo, goldMat, bays));
    const d = new THREE.Object3D();

    for (let i = 0; i <= bays; i++) {
      const x = -totalW / 2 + i * baySpan;
      d.position.set(x, height * 0.36, zPos);
      d.rotation.set(0, 0, 0);
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      colInst.setMatrixAt(i, d.matrix);

      d.position.set(x, height * 0.72, zPos);
      d.updateMatrix();
      capInst.setMatrixAt(i, d.matrix);
    }

    for (let i = 0; i < bays; i++) {
      const cx = -totalW / 2 + (i + 0.5) * baySpan;
      d.position.set(cx, height * 0.86, zPos);
      d.updateMatrix();
      spandrelInst.setMatrixAt(i, d.matrix);

      d.position.set(cx, height * 0.68, zPos + depth * 0.46);
      d.updateMatrix();
      archInst.setMatrixAt(i, d.matrix);
    }

    [colInst, capInst, spandrelInst, archInst].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      parent.add(im);
    });
  };

  // Helper to build a natural jagged mountain ridge cluster (360° seamless perimeter)
  const buildMountainRange = (
    parent: THREE.Group,
    peaks: Array<{ x: number; z: number; rx: number; rz: number; h: number; rot?: number }>,
    baseY = 0
  ) => {
    const baseCone = track(new THREE.ConeGeometry(1, 1, 7, 2));
    const pos = baseCone.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      if (vy < 0.45 && vy > -0.48) {
        const jitter = Math.sin(vx * 7.3 + vz * 11.1 + vy * 5.7) * 0.18;
        pos.setX(i, vx * (1 + jitter));
        pos.setZ(i, vz * (1 - jitter * 0.8));
      }
    }
    pos.needsUpdate = true;
    baseCone.computeVertexNormals();

    const inst = track(new THREE.InstancedMesh(baseCone, mountainMat, peaks.length));
    const dummy = new THREE.Object3D();
    peaks.forEach((p, idx) => {
      dummy.position.set(p.x, baseY + p.h * 0.46, p.z);
      dummy.rotation.set(0, p.rot ?? idx * 0.7, 0);
      dummy.scale.set(p.rx, p.h, p.rz);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.userData.noCameraOcclusion = true;
    parent.add(inst);
  };

  // Helper to build a framed Arabic/English monument sign board
  const buildSignPost = (
    titleAr: string,
    subtitleEn: string,
    bgHex: string,
    w = 9,
    h = 3.4,
    postH = 4.2
  ): THREE.Group => {
    const g = new THREE.Group();
    const tex = track(makeCanvasSignTexture(titleAr, subtitleEn, bgHex, '#fbbf24', '#ffffff', maxAniso));
    const boardMat = track(
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.08 })
    );
    const board = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, 0.3)), boardMat);
    board.position.y = postH + h * 0.5;
    const postGeo = track(new THREE.CylinderGeometry(0.18, 0.22, postH, 8));
    [-w * 0.36, w * 0.36].forEach((px) => {
      const p = new THREE.Mesh(postGeo, darkMarbleMat);
      p.position.set(px, postH * 0.5, 0);
      g.add(p);
    });
    g.add(board);
    return g;
  };

  // Helper to build a sculpted Date Palm tree
  const buildPalmCluster = (parent: THREE.Group, coords: Array<[number, number]>) => {
    if (coords.length === 0) return;
    const palmTrunkGeo = track(new THREE.CylinderGeometry(0.24, 0.38, 6.2, 7));
    const palmCrownGeo = track(new THREE.ConeGeometry(2.6, 1.8, 7));
    palmCrownGeo.rotateX(Math.PI);
    const tInst = track(new THREE.InstancedMesh(palmTrunkGeo, trunkMat, coords.length));
    const cInst = track(new THREE.InstancedMesh(palmCrownGeo, foliageMat, coords.length));
    const d = new THREE.Object3D();
    coords.forEach(([px, pz], idx) => {
      d.position.set(px, 3.1, pz);
      d.rotation.set(0, idx * 0.9, 0);
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      tInst.setMatrixAt(idx, d.matrix);
      d.position.set(px, 6.6, pz);
      d.updateMatrix();
      cInst.setMatrixAt(idx, d.matrix);
    });
    tInst.instanceMatrix.needsUpdate = true;
    cInst.instanceMatrix.needsUpdate = true;
    tInst.computeBoundingSphere();
    cInst.computeBoundingSphere();
    parent.add(tInst, cInst);
  };

  // =========================================================================
  // HERO CHARACTER RIG & SHARED CACHED CHARACTER ASSETS
  // =========================================================================
  const sharedAssets = acquireSharedCharacterAssets(maxAniso);
  disposables.push({ dispose: sharedAssets.release });
  const { charTextures, crowdGeos, crowdLowGeos } = sharedAssets;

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

  const heroRig: HeroCharacterRig = createHeroCharacterRig(track, charTextures, emissiveGoldMat, {
    shadowGeo: crowdGeos.cShadowGeo,
    shadowMat: contactShadowMat,
  });
  heroRig.root.visible = true;
  heroRig.halo.visible = false;
  root.add(heroRig.root);

  // =========================================================================
  // FULL-FIDELITY CROWD INSTANCING + DISTANCE LOD (DIVERSE REALISTIC MESHES)
  // =========================================================================
  const crowdSkinBaseMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: charTextures.skinColorMap,
    })
  );
  const crowdClothBaseMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: charTextures.abayaColorMap,
      bumpMap: charTextures.abayaBumpMap,
      bumpScale: 0.017,
    })
  );
  const crowdIhramBaseMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: charTextures.ihramColorMap,
      bumpMap: charTextures.ihramBumpMap,
      bumpScale: 0.016,
    })
  );
  const crowdHairBaseMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      bumpMap: charTextures.hairBumpMap,
      bumpScale: 0.01,
    })
  );
  const crowdSandalMat = track(
    new THREE.MeshLambertMaterial({ color: 0x5c3a21 })
  );
  const crowdShoeBaseMat = track(
    new THREE.MeshLambertMaterial({ color: 0xffffff })
  );
  const crowdAgalMat = track(
    new THREE.MeshLambertMaterial({ color: 0x111827 })
  );
  const crowdHairFeatureMat = track(
    new THREE.MeshLambertMaterial({ color: 0x15100e })
  );
  const crowdEyeWhiteMat = track(
    new THREE.MeshLambertMaterial({ color: 0xfafaf8 })
  );
  const crowdEyeGlintMat = track(
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  const crowdLipMat = track(
    new THREE.MeshLambertMaterial({ color: 0xb0685c })
  );
  const crowdShemaghCheckMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: charTextures.shemaghPatternMap,
      bumpMap: charTextures.abayaBumpMap,
      bumpScale: 0.015,
    })
  );
  const crowdBatikBaseMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: charTextures.batikPatternMap,
      bumpMap: charTextures.abayaBumpMap,
      bumpScale: 0.014,
    })
  );
  const crowdSarongBaseMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: charTextures.sarongPatternMap,
      bumpMap: charTextures.abayaBumpMap,
      bumpScale: 0.015,
    })
  );
  const crowdSongkokBaseMat = track(
    new THREE.MeshLambertMaterial({ color: 0x18181f })
  );

  const M_SKIN_TONES = [
    0xf5d6bc,
    0xecc3a3,
    0xdba87e,
    0xc88e60,
    0xae7248,
    0x8d5738,
    0x6b3e24,
    0x59321c,
  ];
  const M_HAIR_TONES = [0x1b1512, 0x2b2019, 0x3a2b20, 0x241a14];

  interface PrayerCycleSpec {
    cycleDuration: number;
    timeOffset: number;
    prayDuration: number;
    dhikrDuration?: number;
    standUpSec?: number;
    stayContinuous?: boolean;
    walkSpeed?: number;
    arriveWaypoints: ReadonlyArray<readonly [number, number]>;
    departWaypoints: ReadonlyArray<readonly [number, number]>;
    arriveWalkSec: number;
    departWalkSec: number;
    groundY?: (x: number, z: number) => number;
    isBarefootAt?: (x: number, z: number) => boolean;
    isInsidePerimeter?: (x: number, z: number) => boolean;
  }

  interface MashairCrowdSeed {
    x: number;
    y: number;
    z: number;
    yaw: number;
    isFemale: boolean;
    raisingHands?: boolean;
    praying?: boolean;
    onCarpet?: boolean;
    phase: number;
    walkRadius?: number;
    speed?: number;
    allowCivilian?: boolean;
    cullGroupId?: number;
    prayerCycle?: PrayerCycleSpec;
    posture?: 'sit';
    sitStyle?: SitPostureStyle;
    sitActivity?: SitActivity;
  }

  interface PrecomputedPrayerPath {
    arriveCum: number[];
    arriveTotal: number;
    arriveEndYaw: number;
    departCum: number[];
    departTotal: number;
    departStartYaw: number;
    departEndX: number;
    departEndZ: number;
    departEndDirX: number;
    departEndDirZ: number;
  }

  const buildCrowdPathDist = (
    pts: ReadonlyArray<readonly [number, number]>
  ): { cum: number[]; total: number } => {
    const cum: number[] = [0];
    let total = 0;
    for (let k = 1; k < pts.length; k++) {
      total += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
      cum.push(total);
    }
    return { cum, total: Math.max(0.001, total) };
  };

  const sampleCrowdPolyline = (
    pts: ReadonlyArray<readonly [number, number]>,
    cum: number[],
    totalDist: number,
    uRaw: number,
    out: { x: number; z: number }
  ) => {
    const u = THREE.MathUtils.clamp(uRaw, 0, 1);
    const targetDist = u * totalDist;
    let segIdx = 0;
    for (let k = 0; k < cum.length - 1; k++) {
      if (targetDist >= cum[k]) segIdx = k;
    }
    const d0 = cum[segIdx];
    const d1 = cum[segIdx + 1] ?? d0 + 0.001;
    const segT = THREE.MathUtils.clamp((targetDist - d0) / Math.max(0.0001, d1 - d0), 0, 1);
    const p0 = pts[segIdx];
    const p1 = pts[segIdx + 1] ?? p0;
    out.x = THREE.MathUtils.lerp(p0[0], p1[0], segT);
    out.z = THREE.MathUtils.lerp(p0[1], p1[1], segT);
  };

  const lerpAngleShort = (a: number, b: number, t: number): number => {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * THREE.MathUtils.clamp(t, 0, 1);
  };

  interface ResolvedCrowdTraits {
    isFemale: boolean;
    isIhram: boolean;
    maleOutfit: MaleOutfitStyle;
    maleHeadgear: MaleHeadgearStyle;
    facialHair: MaleFacialHairStyle;
    femaleStyle: FemaleOutfitStyle;
    footwear: FootwearStyle;
    shortSleeves: boolean;
    hasTaqiyah: boolean;
    usesGhutra: boolean;
    usesBatikTexture: boolean;
    hasKameezSkirt: boolean;
    hasSarongWrap: boolean;
    hasDjellabaHood: boolean;
    wearingSocks: boolean;
    skinHex: number;
    garmentHex: number;
    pantsHex: number;
    shirtOrJacketHex: number;
    sarongHex: number;
    hairHex: number;
    taqiyahHex: number;
    shemaghHex: number;
    shoeHex: number;
    sockHex: number;
  }

  type MashairCrowdHandle = {
    updateCrowd: (
      t: number,
      cameraPos?: THREE.Vector3,
      qualityState?: AdaptiveQualityState,
      frustum?: THREE.Frustum
    ) => void;
    agentView: AgentArrayView;
  };

  const _mashairPlayerObstacle = createPlayerObstacleState();
  const _mashairHeroSteering = createPlayerSteeringState();
  const _mashairDetourOut: Vec2Out = { x: 0, z: 0 };
  const _mashairResolveOut: Vec2Out = { x: 0, z: 0 };
  let _heroNomX = 0;
  let _heroNomY = 0;
  let _heroNomZ = 0;
  let _heroNomYaw = 0;
  let _heroRawY: number | null = null;
  let _heroLastSite: MashairOutsideId | null = null;
  let _mashairHeroVisualYaw = 0;
  let _mashairHeroYawInit = false;

  const createStaticOrGentleCrowd = (
    parent: THREE.Group,
    seeds: MashairCrowdSeed[],
    allowCivilianDefault = false
  ): MashairCrowdHandle => {
    const count = seeds.length;
    const prayerPaths: Array<PrecomputedPrayerPath | null> = seeds.map((s) => {
      const pc = s.prayerCycle;
      if (!pc) return null;
      const arr = buildCrowdPathDist(pc.arriveWaypoints);
      const dep = buildCrowdPathDist(pc.departWaypoints);
      const nA = pc.arriveWaypoints.length;
      const aPrev = pc.arriveWaypoints[Math.max(0, nA - 2)];
      const aLast = pc.arriveWaypoints[nA - 1];
      const arriveEndYaw =
        Math.hypot(aLast[0] - aPrev[0], aLast[1] - aPrev[1]) > 1e-4
          ? Math.atan2(aLast[0] - aPrev[0], aLast[1] - aPrev[1])
          : s.yaw;
      const d0 = pc.departWaypoints[0];
      const d1 = pc.departWaypoints[Math.min(1, pc.departWaypoints.length - 1)];
      const departStartYaw =
        Math.hypot(d1[0] - d0[0], d1[1] - d0[1]) > 1e-4
          ? Math.atan2(d1[0] - d0[0], d1[1] - d0[1])
          : s.yaw;
      const nD = pc.departWaypoints.length;
      const dPrev = pc.departWaypoints[Math.max(0, nD - 2)];
      const dLast = pc.departWaypoints[nD - 1];
      const dTailX = dLast[0] - dPrev[0];
      const dTailZ = dLast[1] - dPrev[1];
      const dTailLen = Math.hypot(dTailX, dTailZ);
      const departEndDirX = dTailLen > 1e-4 ? dTailX / dTailLen : Math.sin(departStartYaw);
      const departEndDirZ = dTailLen > 1e-4 ? dTailZ / dTailLen : Math.cos(departStartYaw);
      return {
        arriveCum: arr.cum,
        arriveTotal: arr.total,
        arriveEndYaw,
        departCum: dep.cum,
        departTotal: dep.total,
        departStartYaw,
        departEndX: dLast[0],
        departEndZ: dLast[1],
        departEndDirX,
        departEndDirZ,
      };
    });
    const _pcPos = { x: 0, z: 0 };
    const _pcBack = { x: 0, z: 0 };
    const _pcFront = { x: 0, z: 0 };
    let prevCrowdSig = '';
    const traits: ResolvedCrowdTraits[] = seeds.map((s, idx) => {
      const salt = idx * 37 + 13;
      const allowCiv = s.allowCivilian ?? allowCivilianDefault;
      const zone: AttireSceneZone = allowCiv ? 'hajj_post_tahallul' : 'hajj_ihram_ritual';
      const attire = resolveCulturalVisitorAttire({
        seed: salt,
        isFemale: s.isFemale,
        zone,
        isIndoorOrRitualNoShoes: false,
        prevSignature: prevCrowdSig,
      });
      prevCrowdSig = attire.signature;

      const skinHex = M_SKIN_TONES[salt % M_SKIN_TONES.length];
      const wearingSocks =
        !attire.isIhram &&
        (s.isFemale
          ? salt % 100 < 38
          : (attire.maleOutfit === 'shirt_trousers' ||
              attire.maleOutfit === 'tshirt_jeans' ||
              attire.maleOutfit === 'formal_suit' ||
              attire.maleOutfit === 'tracksuit' ||
              attire.maleOutfit === 'turkish_modern' ||
              attire.maleOutfit === 'batik') &&
            salt % 100 < 48);

      return {
        isFemale: s.isFemale,
        isIhram: attire.isIhram,
        maleOutfit: attire.maleOutfit,
        maleHeadgear: attire.maleHeadgear,
        facialHair: attire.facialHair,
        femaleStyle: attire.femaleStyle,
        footwear: attire.footwear,
        shortSleeves: attire.shortSleeves,
        hasTaqiyah: attire.hasTaqiyah,
        usesGhutra: attire.usesGhutra,
        usesBatikTexture: attire.usesBatikTexture,
        hasKameezSkirt: attire.hasKameezSkirt,
        hasSarongWrap: attire.hasSarongWrap,
        hasDjellabaHood: attire.hasDjellabaHood,
        wearingSocks,
        skinHex,
        garmentHex: attire.garmentHex,
        pantsHex: attire.pantsHex,
        shirtOrJacketHex: attire.shirtOrJacketHex,
        sarongHex: attire.sarongHex,
        hairHex: s.isFemale
          ? attire.headgearHex
          : M_HAIR_TONES[salt % M_HAIR_TONES.length],
        taqiyahHex: attire.taqiyahHex,
        shemaghHex: attire.usesGhutra ? 0xfaf8f5 : 0xffffff,
        shoeHex: attire.shoeHex,
        sockHex: attire.sockHex,
      };
    });

    const headInst = track(new THREE.InstancedMesh(crowdGeos.cHeadGeo, crowdSkinBaseMat, count));
    const scleraInst = track(new THREE.InstancedMesh(crowdGeos.cFaceScleraGeo, crowdEyeWhiteMat, count));
    const detailInst = track(new THREE.InstancedMesh(crowdGeos.cFaceDetailGeo, crowdHairFeatureMat, count));
    const glintInst = track(new THREE.InstancedMesh(crowdGeos.cFaceGlintGeo, crowdEyeGlintMat, count));
    const lipsInst = track(new THREE.InstancedMesh(crowdGeos.cFaceLipsGeo, crowdLipMat, count));
    const beardInst = track(new THREE.InstancedMesh(crowdGeos.cMaleBeardGeo, crowdHairBaseMat, count));
    const lightBeardInst = track(new THREE.InstancedMesh(crowdGeos.cLightBeardGeo, crowdHairBaseMat, count));
    const mustacheInst = track(new THREE.InstancedMesh(crowdGeos.cMustacheGeo, crowdHairBaseMat, count));
    const torsoInst = track(new THREE.InstancedMesh(crowdGeos.cTorsoGeo, crowdClothBaseMat, count));
    const coveredRidaInst = track(new THREE.InstancedMesh(crowdGeos.cCoveredRidaGeo, crowdIhramBaseMat, count));
    const shirtTorsoInst = track(new THREE.InstancedMesh(crowdGeos.cShirtTorsoGeo, crowdClothBaseMat, count));
    const batikTorsoInst = track(new THREE.InstancedMesh(crowdGeos.cShirtTorsoGeo, crowdBatikBaseMat, count));
    const suitJacketInst = track(new THREE.InstancedMesh(crowdGeos.cSuitJacketGeo, crowdClothBaseMat, count));
    const izarInst = track(new THREE.InstancedMesh(crowdGeos.cIzarGeo, crowdIhramBaseMat, count));
    const thobeInst = track(new THREE.InstancedMesh(crowdGeos.cThobeGeo, crowdClothBaseMat, count));
    const thobeLowerInst = track(new THREE.InstancedMesh(crowdGeos.cThobeLowerGeo, crowdClothBaseMat, count));
    const kameezSkirtInst = track(new THREE.InstancedMesh(crowdGeos.cKameezSkirtGeo, crowdClothBaseMat, count));
    const sarongWrapInst = track(new THREE.InstancedMesh(crowdGeos.cSarongWrapGeo, crowdSarongBaseMat, count));
    const djellabaHoodInst = track(new THREE.InstancedMesh(crowdGeos.cDjellabaHoodGeo, crowdClothBaseMat, count));
    const trouserPelvisInst = track(new THREE.InstancedMesh(crowdGeos.cTrouserPelvisGeo, crowdClothBaseMat, count));
    const trouserLegLInst = track(new THREE.InstancedMesh(crowdGeos.cTrouserTubeGeo, crowdClothBaseMat, count));
    const trouserLegRInst = track(new THREE.InstancedMesh(crowdGeos.cTrouserTubeGeo, crowdClothBaseMat, count));
    const seatedLowerInst = track(new THREE.InstancedMesh(crowdGeos.cSeatedLowerGeo, crowdClothBaseMat, count));
    const abayaInst = track(new THREE.InstancedMesh(crowdGeos.cAbayaGeo, crowdClothBaseMat, count));
    const abayaLowerInst = track(new THREE.InstancedMesh(crowdGeos.cAbayaLowerGeo, crowdClothBaseMat, count));
    const hijabInst = track(new THREE.InstancedMesh(crowdGeos.cHijabGeo, crowdClothBaseMat, count));
    const khimarInst = track(new THREE.InstancedMesh(crowdGeos.cKhimarGeo, crowdClothBaseMat, count));
    const niqabInst = track(new THREE.InstancedMesh(crowdGeos.cNiqabGeo, crowdClothBaseMat, count));
    const hairInst = track(new THREE.InstancedMesh(crowdGeos.cHairCapGeo, crowdHairBaseMat, count));
    const shortHairInst = track(new THREE.InstancedMesh(crowdGeos.cShortHairGeo, crowdHairBaseMat, count));
    const taqiyahInst = track(new THREE.InstancedMesh(crowdGeos.cTaqiyahGeo, crowdClothBaseMat, count));
    const songkokInst = track(new THREE.InstancedMesh(crowdGeos.cSongkokGeo, crowdSongkokBaseMat, count));
    const shemaghInst = track(new THREE.InstancedMesh(crowdGeos.cShemaghGeo, crowdShemaghCheckMat, count));
    const ghutraInst = track(new THREE.InstancedMesh(crowdGeos.cShemaghGeo, crowdClothBaseMat, count));
    const agalInst = track(new THREE.InstancedMesh(crowdGeos.cAgalGeo, crowdAgalMat, count));
    const armLInst = track(new THREE.InstancedMesh(crowdGeos.cArmGeo, crowdClothBaseMat, count));
    const armRInst = track(new THREE.InstancedMesh(crowdGeos.cArmGeo, crowdClothBaseMat, count));
    const shortSleeveLInst = track(new THREE.InstancedMesh(crowdGeos.cUpperSleeveGeo, crowdClothBaseMat, count));
    const shortSleeveRInst = track(new THREE.InstancedMesh(crowdGeos.cUpperSleeveGeo, crowdClothBaseMat, count));
    const batikShortSleeveLInst = track(new THREE.InstancedMesh(crowdGeos.cUpperSleeveGeo, crowdBatikBaseMat, count));
    const batikShortSleeveRInst = track(new THREE.InstancedMesh(crowdGeos.cUpperSleeveGeo, crowdBatikBaseMat, count));
    const handLInst = track(new THREE.InstancedMesh(crowdGeos.cHandGeo, crowdClothBaseMat, count));
    const handRInst = track(new THREE.InstancedMesh(crowdGeos.cHandRGeo, crowdClothBaseMat, count));
    const legLInst = track(new THREE.InstancedMesh(crowdGeos.cLegBareGeo, crowdSkinBaseMat, count));
    const legRInst = track(new THREE.InstancedMesh(crowdGeos.cLegBareGeo, crowdSkinBaseMat, count));
    const sandalLInst = track(new THREE.InstancedMesh(crowdGeos.cSandalGeo, crowdSandalMat, count));
    const sandalRInst = track(new THREE.InstancedMesh(crowdGeos.cSandalGeo, crowdSandalMat, count));
    const sneakerLInst = track(new THREE.InstancedMesh(crowdGeos.cSneakerGeo, crowdShoeBaseMat, count));
    const sneakerRInst = track(new THREE.InstancedMesh(crowdGeos.cSneakerGeo, crowdShoeBaseMat, count));
    const dressShoeLInst = track(new THREE.InstancedMesh(crowdGeos.cDressShoeGeo, crowdShoeBaseMat, count));
    const dressShoeRInst = track(new THREE.InstancedMesh(crowdGeos.cDressShoeGeo, crowdShoeBaseMat, count));
    const femaleFlatLInst = track(new THREE.InstancedMesh(crowdGeos.cFemaleFlatGeo, crowdShoeBaseMat, count));
    const femaleFlatRInst = track(new THREE.InstancedMesh(crowdGeos.cFemaleFlatGeo, crowdShoeBaseMat, count));

    const allInst = [
      headInst,
      scleraInst,
      detailInst,
      glintInst,
      lipsInst,
      beardInst,
      lightBeardInst,
      mustacheInst,
      torsoInst,
      coveredRidaInst,
      shirtTorsoInst,
      batikTorsoInst,
      suitJacketInst,
      izarInst,
      thobeInst,
      thobeLowerInst,
      kameezSkirtInst,
      sarongWrapInst,
      djellabaHoodInst,
      trouserPelvisInst,
      trouserLegLInst,
      trouserLegRInst,
      seatedLowerInst,
      abayaInst,
      abayaLowerInst,
      hijabInst,
      khimarInst,
      niqabInst,
      hairInst,
      shortHairInst,
      taqiyahInst,
      songkokInst,
      shemaghInst,
      ghutraInst,
      agalInst,
      armLInst,
      armRInst,
      shortSleeveLInst,
      shortSleeveRInst,
      batikShortSleeveLInst,
      batikShortSleeveRInst,
      handLInst,
      handRInst,
      legLInst,
      legRInst,
      sandalLInst,
      sandalRInst,
      sneakerLInst,
      sneakerRInst,
      dressShoeLInst,
      dressShoeRInst,
      femaleFlatLInst,
      femaleFlatRInst,
    ];
    const headLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cHeadGeoLow, crowdSkinBaseMat, count));
    const torsoLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cTorsoGeoLow, crowdClothBaseMat, count));
    const coveredRidaLowInst = track(new THREE.InstancedMesh(crowdGeos.cCoveredRidaGeo, crowdIhramBaseMat, count));
    const izarLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cIzarGeoLow, crowdIhramBaseMat, count));
    const thobeLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cThobeGeoLow, crowdClothBaseMat, count));
    const thobeLowerLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cThobeLowerGeoLow, crowdClothBaseMat, count));
    const trouserPelvisLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cTrouserPelvisGeoLow, crowdClothBaseMat, count));
    const seatedLowerLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cSeatedLowerGeoLow, crowdClothBaseMat, count));
    const abayaLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cAbayaGeoLow, crowdClothBaseMat, count));
    const abayaLowerLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cAbayaLowerGeoLow, crowdClothBaseMat, count));
    const hijabLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cHijabGeoLow, crowdClothBaseMat, count));
    const khimarLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cKhimarGeoLow, crowdClothBaseMat, count));
    const armLLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cArmGeoLow, crowdClothBaseMat, count));
    const armRLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cArmGeoLow, crowdClothBaseMat, count));
    const handLLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cHandGeoLow, crowdClothBaseMat, count));
    const handRLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cHandGeoLow, crowdClothBaseMat, count));
    const legLLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cLegBareGeoLow, crowdClothBaseMat, count));
    const legRLowInst = track(new THREE.InstancedMesh(crowdLowGeos.cLegBareGeoLow, crowdClothBaseMat, count));

    const lowInstList = [
      headLowInst,
      torsoLowInst,
      coveredRidaLowInst,
      izarLowInst,
      thobeLowInst,
      thobeLowerLowInst,
      trouserPelvisLowInst,
      seatedLowerLowInst,
      abayaLowInst,
      abayaLowerLowInst,
      hijabLowInst,
      khimarLowInst,
      armLLowInst,
      armRLowInst,
      handLLowInst,
      handRLowInst,
      legLLowInst,
      legRLowInst,
    ];

    const hiOnlyInst = allInst;
    allInst.forEach((im) => {
      im.userData.noCameraOcclusion = true;
      im.frustumCulled = false;
      parent.add(im);
    });

    const dummy = new THREE.Object3D();
    dummy.position.set(0, -100, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    const _zeroMat = dummy.matrix.clone();

    lowInstList.forEach((im) => {
      im.userData.noCameraOcclusion = true;
      im.frustumCulled = false;
      for (let i = 0; i < count; i++) {
        im.setMatrixAt(i, _zeroMat);
      }
      im.instanceMatrix.needsUpdate = true;
      parent.add(im);
    });

    const shadowInst = track(new THREE.InstancedMesh(crowdGeos.cShadowGeo, contactShadowMat, count));
    shadowInst.userData.noCameraOcclusion = true;
    shadowInst.frustumCulled = false;
    shadowInst.castShadow = false;
    shadowInst.receiveShadow = false;
    shadowInst.renderOrder = 1;
    parent.add(shadowInst);

    const hasPrayingSeeds = seeds.some((s) => Boolean(s.praying || s.prayerCycle || s.posture));
    const prayerPool = hasPrayingSeeds
      ? createArticulatedPrayerPool(
          crowdGeos,
          crowdClothBaseMat,
          crowdSkinBaseMat,
          count,
          track,
          false
        )
      : null;
    if (prayerPool) {
      prayerPool.group.traverse((obj) => {
        obj.userData.noCameraOcclusion = true;
      });
      parent.add(prayerPool.group);
    }

    const _c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const tr = traits[i];
      const usesPants = !tr.isFemale && !tr.isIhram && tr.maleOutfit !== 'thobe' && tr.maleOutfit !== 'african_kaftan';
      _c.setHex(tr.skinHex);
      headInst.setColorAt(i, _c);
      headLowInst.setColorAt(i, _c);
      _c.setHex(tr.wearingSocks ? tr.sockHex : tr.skinHex);
      legLInst.setColorAt(i, _c);
      legRInst.setColorAt(i, _c);
      _c.setHex(usesPants ? tr.pantsHex : tr.skinHex);
      legLLowInst.setColorAt(i, _c);
      legRLowInst.setColorAt(i, _c);

      _c.setHex(tr.skinHex);
      handLInst.setColorAt(i, _c);
      handRInst.setColorAt(i, _c);
      handLLowInst.setColorAt(i, _c);
      handRLowInst.setColorAt(i, _c);

      const armHex = tr.isFemale
        ? tr.garmentHex
        : tr.isIhram
          ? tr.skinHex
          : tr.shortSleeves
            ? tr.skinHex
            : tr.shirtOrJacketHex;
      _c.setHex(armHex);
      armLInst.setColorAt(i, _c);
      armRInst.setColorAt(i, _c);
      armLLowInst.setColorAt(i, _c);
      armRLowInst.setColorAt(i, _c);

      const torsoHex = tr.isFemale
        ? tr.garmentHex
        : tr.isIhram
          ? tr.skinHex
          : tr.maleOutfit === 'formal_suit'
            ? 0xf8fafc
            : tr.shirtOrJacketHex;
      _c.setHex(torsoHex);
      torsoInst.setColorAt(i, _c);
      torsoLowInst.setColorAt(i, _c);
      _c.setHex(0xfdfcf9);
      coveredRidaInst.setColorAt(i, _c);
      coveredRidaLowInst.setColorAt(i, _c);

      _c.setHex(tr.shirtOrJacketHex);
      shirtTorsoInst.setColorAt(i, _c);
      batikTorsoInst.setColorAt(i, _c);
      suitJacketInst.setColorAt(i, _c);
      shortSleeveLInst.setColorAt(i, _c);
      shortSleeveRInst.setColorAt(i, _c);
      batikShortSleeveLInst.setColorAt(i, _c);
      batikShortSleeveRInst.setColorAt(i, _c);

      _c.setHex(tr.hasSarongWrap ? tr.sarongHex : tr.pantsHex);
      trouserPelvisInst.setColorAt(i, _c);
      trouserLegLInst.setColorAt(i, _c);
      trouserLegRInst.setColorAt(i, _c);
      trouserPelvisLowInst.setColorAt(i, _c);
      _c.setHex(tr.sarongHex);
      sarongWrapInst.setColorAt(i, _c);

      _c.setHex(tr.garmentHex);
      izarInst.setColorAt(i, _c);
      thobeInst.setColorAt(i, _c);
      thobeLowerInst.setColorAt(i, _c);
      kameezSkirtInst.setColorAt(i, _c);
      djellabaHoodInst.setColorAt(i, _c);
      abayaInst.setColorAt(i, _c);
      abayaLowerInst.setColorAt(i, _c);
      izarLowInst.setColorAt(i, _c);
      thobeLowInst.setColorAt(i, _c);
      thobeLowerLowInst.setColorAt(i, _c);
      abayaLowInst.setColorAt(i, _c);
      abayaLowerLowInst.setColorAt(i, _c);

      _c.setHex(tr.hasSarongWrap ? tr.sarongHex : usesPants ? tr.pantsHex : tr.garmentHex);
      seatedLowerInst.setColorAt(i, _c);
      seatedLowerLowInst.setColorAt(i, _c);

      _c.setHex(tr.hairHex);
      hijabInst.setColorAt(i, _c);
      khimarInst.setColorAt(i, _c);
      hijabLowInst.setColorAt(i, _c);
      khimarLowInst.setColorAt(i, _c);
      _c.setHex(
        tr.femaleStyle === 'female_ihram' || tr.femaleStyle === 'female_ihram_niqab'
          ? 0xf8fafc
          : tr.femaleStyle === 'abaya_niqab'
            ? tr.garmentHex
            : tr.hairHex
      );
      niqabInst.setColorAt(i, _c);
      _c.setHex(tr.hairHex);
      hairInst.setColorAt(i, _c);
      shortHairInst.setColorAt(i, _c);
      beardInst.setColorAt(i, _c);
      lightBeardInst.setColorAt(i, _c);
      mustacheInst.setColorAt(i, _c);

      _c.setHex(tr.taqiyahHex);
      taqiyahInst.setColorAt(i, _c);

      _c.setHex(0xffffff);
      shemaghInst.setColorAt(i, _c);
      _c.setHex(tr.shemaghHex);
      ghutraInst.setColorAt(i, _c);

      _c.setHex(tr.shoeHex);
      sneakerLInst.setColorAt(i, _c);
      sneakerRInst.setColorAt(i, _c);
      dressShoeLInst.setColorAt(i, _c);
      dressShoeRInst.setColorAt(i, _c);
      femaleFlatLInst.setColorAt(i, _c);
      femaleFlatRInst.setColorAt(i, _c);

      if (prayerPool && (seeds[i].praying || seeds[i].prayerCycle || seeds[i].posture)) {
        prayerPool.configureAgent(i, {
          skinColor: tr.skinHex,
          upperArmColor: tr.isFemale
            ? tr.garmentHex
            : tr.isIhram
              ? tr.skinHex
              : tr.shortSleeves
                ? tr.skinHex
                : tr.shirtOrJacketHex,
          forearmColor: tr.isFemale
            ? tr.garmentHex
            : tr.isIhram
              ? tr.skinHex
              : tr.shortSleeves
                ? tr.skinHex
                : tr.shirtOrJacketHex,
          shortSleeveColor: tr.shirtOrJacketHex,
          lowerGarmentColor: tr.hasSarongWrap
            ? tr.sarongHex
            : usesPants
              ? tr.pantsHex
              : tr.isIhram
                ? 0xfdfcf9
                : tr.garmentHex,
          footColor: tr.isFemale ? tr.garmentHex : tr.wearingSocks ? tr.sockHex : tr.skinHex,
          hasShortSleeve: !tr.isFemale && !tr.isIhram && Boolean(tr.shortSleeves),
          isFemale: tr.isFemale,
          garmentKind: tr.isFemale
            ? 'robe'
            : tr.isIhram
              ? 'ihram'
              : usesPants
                ? 'trousers'
                : 'robe',
        });
      }
    }
    [
      headInst,
      beardInst,
      lightBeardInst,
      mustacheInst,
      torsoInst,
      coveredRidaInst,
      shirtTorsoInst,
      batikTorsoInst,
      suitJacketInst,
      izarInst,
      thobeInst,
      thobeLowerInst,
      kameezSkirtInst,
      sarongWrapInst,
      djellabaHoodInst,
      trouserPelvisInst,
      trouserLegLInst,
      trouserLegRInst,
      seatedLowerInst,
      abayaInst,
      abayaLowerInst,
      hijabInst,
      khimarInst,
      niqabInst,
      hairInst,
      shortHairInst,
      taqiyahInst,
      shemaghInst,
      ghutraInst,
      armLInst,
      armRInst,
      shortSleeveLInst,
      shortSleeveRInst,
      batikShortSleeveLInst,
      batikShortSleeveRInst,
      handLInst,
      handRInst,
      legLInst,
      legRInst,
      sneakerLInst,
      sneakerRInst,
      dressShoeLInst,
      dressShoeRInst,
      femaleFlatLInst,
      femaleFlatRInst,
      ...lowInstList,
    ].forEach((im) => {
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    });
    prayerPool?.commitColors();

    const _zeroEl = _zeroMat.elements;
    const zeroScale = (im: THREE.InstancedMesh, i: number) => {
      (im.instanceMatrix.array as Float32Array).set(_zeroEl, i * 16);
    };
    const clearList = (list: THREE.InstancedMesh[], i: number) => {
      const base = i * 16;
      for (let k = 0; k < list.length; k++) {
        (list[k].instanceMatrix.array as Float32Array).set(_zeroEl, base);
      }
    };
    const lodState = new Uint8Array(count).fill(255);
    const activeBucket = new Uint8Array(count);
    const shadowActive = new Uint8Array(count);
    let hiCount = 0;
    let lowCount = 0;
    let shadowCount = 0;
    let hiDirty = false;
    let lowDirty = false;
    let shadowDirty = false;
    let crowdFrameCount = 0;
    const _crowdSphere = new THREE.Sphere(new THREE.Vector3(), 3.1);

    let _pIdx = 0;
    let _pWx = 0;
    let _pWy = 0;
    let _pWz = 0;
    let _pCosY = 1;
    let _pSinY = 0;
    let _pYaw = 0;
    let _pIsLow = false;
    let _pUsesBatikTorso = false;
    let _pUsesShirtTorso = false;
    let _pUsesSuitJacket = false;
    let _pActiveHead: THREE.InstancedMesh = headInst;
    let _pActiveTorso: THREE.InstancedMesh = torsoInst;
    let _pActiveTraits: ResolvedCrowdTraits = traits[0];

    const place = (
      im: THREE.InstancedMesh,
      lx: number,
      ly: number,
      lz: number,
      rx = 0,
      ry = 0,
      rz = 0,
      sx = 1,
      sy = 1,
      sz = 1
    ) => {
      const te = im.instanceMatrix.array as Float32Array;
      const o = _pIdx * 16;
      if (sx <= 0.001 || sy <= 0.001 || sz <= 0.001) {
        te.set(_zeroEl, o);
        return;
      }
      const c = ry === 0 ? _pCosY : Math.cos(_pYaw + ry);
      const d = ry === 0 ? _pSinY : Math.sin(_pYaw + ry);

      if (rx === 0 && rz === 0) {
        te[o] = c * sx;
        te[o + 1] = 0;
        te[o + 2] = -d * sx;
        te[o + 3] = 0;

        te[o + 4] = 0;
        te[o + 5] = sy;
        te[o + 6] = 0;
        te[o + 7] = 0;

        te[o + 8] = d * sz;
        te[o + 9] = 0;
        te[o + 10] = c * sz;
        te[o + 11] = 0;
      } else {
        const a = rx === 0 ? 1 : Math.cos(rx);
        const b = rx === 0 ? 0 : Math.sin(rx);
        const e = rz === 0 ? 1 : Math.cos(rz);
        const f = rz === 0 ? 0 : Math.sin(rz);
        const ce = c * e;
        const cf = c * f;
        const de = d * e;
        const df = d * f;

        te[o] = (ce + df * b) * sx;
        te[o + 1] = a * f * sx;
        te[o + 2] = (cf * b - de) * sx;
        te[o + 3] = 0;

        te[o + 4] = (de * b - cf) * sy;
        te[o + 5] = a * e * sy;
        te[o + 6] = (df + ce * b) * sy;
        te[o + 7] = 0;

        te[o + 8] = a * d * sz;
        te[o + 9] = -b * sz;
        te[o + 10] = a * c * sz;
        te[o + 11] = 0;
      }

      te[o + 12] = _pWx + lx * _pCosY + lz * _pSinY;
      te[o + 13] = _pWy + ly;
      te[o + 14] = _pWz - lx * _pSinY + lz * _pCosY;
      te[o + 15] = 1;
    };

    const placeTorso = (ty: number, tz: number, trx: number, tryYaw = 0) => {
      if (_pIsLow) {
        place(_pActiveTorso, 0, ty, tz, trx, tryYaw, 0);
        if (!_pActiveTraits.isFemale && _pActiveTraits.isIhram) {
          place(coveredRidaLowInst, 0, ty, tz, trx, tryYaw, 0);
        } else {
          zeroScale(coveredRidaLowInst, _pIdx);
        }
        return;
      }
      if (_pUsesBatikTorso) {
        zeroScale(torsoInst, _pIdx);
        zeroScale(coveredRidaInst, _pIdx);
        zeroScale(shirtTorsoInst, _pIdx);
        place(batikTorsoInst, 0, ty, tz, trx, tryYaw, 0);
        zeroScale(suitJacketInst, _pIdx);
        zeroScale(djellabaHoodInst, _pIdx);
      } else if (_pUsesShirtTorso) {
        zeroScale(torsoInst, _pIdx);
        zeroScale(coveredRidaInst, _pIdx);
        place(shirtTorsoInst, 0, ty, tz, trx, tryYaw, 0);
        zeroScale(batikTorsoInst, _pIdx);
        zeroScale(suitJacketInst, _pIdx);
        zeroScale(djellabaHoodInst, _pIdx);
      } else if (_pUsesSuitJacket) {
        place(torsoInst, 0, ty, tz, trx, tryYaw, 0);
        zeroScale(coveredRidaInst, _pIdx);
        zeroScale(shirtTorsoInst, _pIdx);
        zeroScale(batikTorsoInst, _pIdx);
        place(suitJacketInst, 0, ty, tz, trx, tryYaw, 0);
        zeroScale(djellabaHoodInst, _pIdx);
      } else {
        place(torsoInst, 0, ty, tz, trx, tryYaw, 0);
        if (!_pActiveTraits.isFemale && _pActiveTraits.isIhram) {
          place(coveredRidaInst, 0, ty, tz, trx, tryYaw, 0);
        } else {
          zeroScale(coveredRidaInst, _pIdx);
        }
        zeroScale(shirtTorsoInst, _pIdx);
        zeroScale(batikTorsoInst, _pIdx);
        zeroScale(suitJacketInst, _pIdx);
        if (_pActiveTraits.hasDjellabaHood) {
          place(djellabaHoodInst, 0, ty, tz, trx, tryYaw, 0);
        } else {
          zeroScale(djellabaHoodInst, _pIdx);
        }
      }
    };

    const placeHeadBlock = (hx: number, hy: number, hz: number, rx = 0, ry = 0, rz = 0) => {
      place(_pActiveHead, hx, hy, hz, rx, ry, rz);
      if (_pIsLow) return;
      place(scleraInst, hx, hy, hz, rx, ry, rz);
      place(detailInst, hx, hy, hz, rx, ry, rz);
      place(glintInst, hx, hy, hz, rx, ry, rz);
      place(lipsInst, hx, hy, hz, rx, ry, rz);
    };

    const placeFootwear = (lzBase: number, legRx: number, lSwing: number, visible = true) => {
      if (_pIsLow) return;
      const snkS = visible && _pActiveTraits.footwear === 'sneaker' ? 1 : 0;
      const sndS = visible && _pActiveTraits.footwear === 'sandal' ? 1 : 0;
      const drsS = visible && _pActiveTraits.footwear === 'dress_shoe' ? 1 : 0;
      const fltS = visible && _pActiveTraits.footwear === 'female_flat' ? 0.92 : 0;
      const rxL = legRx !== 0 ? legRx : lSwing;
      const rxR = legRx !== 0 ? legRx : -lSwing;
      const legX = _pActiveTraits.isFemale ? 0.072 : 0.092;
      place(sandalLInst, legX, 0.80, lzBase, rxL, 0, 0, sndS, sndS, sndS);
      place(sandalRInst, -legX, 0.80, lzBase, rxR, 0, 0, sndS, sndS, sndS);
      place(sneakerLInst, legX, 0.80, lzBase, rxL, 0, 0, snkS, snkS, snkS);
      place(sneakerRInst, -legX, 0.80, lzBase, rxR, 0, 0, snkS, snkS, snkS);
      place(dressShoeLInst, legX, 0.80, lzBase, rxL, 0, 0, drsS, drsS, drsS);
      place(dressShoeRInst, -legX, 0.80, lzBase, rxR, 0, 0, drsS, drsS, drsS);
      place(femaleFlatLInst, legX, 0.80, lzBase, rxL, 0, 0, fltS, fltS, fltS);
      place(femaleFlatRInst, -legX, 0.80, lzBase, rxR, 0, 0, fltS, fltS, fltS);
    };

    const _mashairSalahPose = createEmptySalahPose();
    const _mashairPrayerUpper = createArticulatedPrayerUpperTransforms();
    const agentX = new Float32Array(count);
    const agentY = new Float32Array(count);
    const agentZ = new Float32Array(count);
    const agentR = new Float32Array(count);
    const walkerOffX = new Float32Array(count);
    const walkerOffZ = new Float32Array(count);
    agentX.fill(-99999);
    const agentView: AgentArrayView = {
      x: agentX,
      y: agentY,
      z: agentZ,
      r: agentR,
      count,
      yTolerance: 2.6,
    };

    const writeAll = (
      t: number,
      cameraPos?: THREE.Vector3,
      qualityState?: AdaptiveQualityState,
      frustum?: THREE.Frustum
    ) => {
      const q = qualityState ?? DEFAULT_QUALITY_STATE;
      const hasCam = cameraPos !== undefined;
      const hasFrustum = frustum !== undefined;
      const camX = hasCam ? cameraPos.x : 0;
      const camY = hasCam ? cameraPos.y : 0;
      const camZ = hasCam ? cameraPos.z : 0;
      const midDistSq = q.lodMidDist * q.lodMidDist;
      const densityPct = Math.round(THREE.MathUtils.clamp(q.crowdDensityRatio ?? 1, 0.25, 1) * 100);
      const curFrame = crowdFrameCount++;

      for (let i = 0; i < count; i++) {
        const s = seeds[i];
        const tr = traits[i];
        const pc = s.prayerCycle;
        const pPath = prayerPaths[i];
        const prevLod = lodState[i];
        const prevBucket = activeBucket[i];
        const cullKey = s.cullGroupId ?? i;

        if (densityPct < 100 && ((cullKey * 37 + 13) % 100) >= densityPct) {
          if (prevBucket === 1) {
            clearList(hiOnlyInst, i);
            hiCount--;
            hiDirty = true;
          } else if (prevBucket === 2) {
            clearList(lowInstList, i);
            lowCount--;
            lowDirty = true;
          } else if (prevLod !== 2) {
            clearList(hiOnlyInst, i);
            clearList(lowInstList, i);
            hiDirty = true;
            lowDirty = true;
          }
          if (shadowActive[i] || prevLod !== 2) {
            zeroScale(shadowInst, i);
            if (shadowActive[i]) {
              shadowActive[i] = 0;
              shadowCount--;
            }
            shadowDirty = true;
          }
          prayerPool?.hideAt(i);
          activeBucket[i] = 0;
          lodState[i] = 2;
          agentX[i] = -99999;
          continue;
        }

        let wx = s.x;
        let wy = s.y;
        let wz = s.z;
        let yaw = s.yaw;
        let swing = 0;
        let armSwing = 0;
        let walkBob = 0;
        let walkLean = 0;
        let torsoTwistRy = 0;
        let headYawStab = 0;
        let walkShadowScaleZ = 0.78;
        let isPrayingNow = Boolean(s.praying);
        let isSeatedDhikrNow = false;
        const postureMode = s.posture;
        let prayCyclePhase = 0;
        let isOffstage = false;
        let isAnimated = false;
        _mashairGaitOpts.isFemale = tr.isFemale;

        if (pc && pPath) {
          isAnimated = true;
          const rawMod = (t + pc.timeOffset) % pc.cycleDuration;
          const u = rawMod < 0 ? rawMod + pc.cycleDuration : rawMod;
          const dhikrDur = pc.dhikrDuration ?? 4.0;
          const standDur = pc.standUpSec ?? 0.9;

          if (pc.stayContinuous) {
            // 80% Stay Worshippers: Continuous in-place cycle (2 Rak'ahs -> seated dhikr/dua -> smooth stand-up -> next prayer loop)
            const tPrayEnd = pc.prayDuration;
            const tDhikrEnd = tPrayEnd + dhikrDur;
            const tStandEnd = tDhikrEnd + standDur;
            if (u < tPrayEnd) {
              isPrayingNow = true;
              prayCyclePhase = THREE.MathUtils.clamp(
                (u / Math.max(0.01, pc.prayDuration)) * 0.97,
                0,
                0.97
              );
            } else if (u < tDhikrEnd) {
              isPrayingNow = true;
              isSeatedDhikrNow = true;
            } else if (u < tStandEnd) {
              isPrayingNow = true;
              prayCyclePhase =
                0.97 + 0.026 * THREE.MathUtils.smoothstep(u, tDhikrEnd, tStandEnd);
            } else {
              isPrayingNow = true;
              prayCyclePhase = 0.998;
            }
          } else {
            // 20% Departing Worshippers: Arrive from outer edge -> pray -> seated dhikr -> smooth stand -> turn -> walk out past exterior perimeter & camera frustum
            const tArriveEnd = pc.arriveWalkSec;
            const tTurnInEnd = tArriveEnd + 0.8;
            const tPrayEnd = tTurnInEnd + pc.prayDuration;
            const tDhikrEnd = tPrayEnd + dhikrDur;
            const tStandEnd = tDhikrEnd + standDur;
            const tTurnOutEnd = tStandEnd + 0.8;
            const tDepartEnd = tTurnOutEnd + pc.departWalkSec;

            if (u < tArriveEnd) {
              isPrayingNow = false;
              const walkFrac = u / Math.max(0.01, pc.arriveWalkSec);
              sampleCrowdPolyline(pc.arriveWaypoints, pPath.arriveCum, pPath.arriveTotal, walkFrac, _pcPos);
              sampleCrowdPolyline(pc.arriveWaypoints, pPath.arriveCum, pPath.arriveTotal, walkFrac - 0.03, _pcBack);
              sampleCrowdPolyline(pc.arriveWaypoints, pPath.arriveCum, pPath.arriveTotal, walkFrac + 0.03, _pcFront);
              wx = _pcPos.x;
              wz = _pcPos.z;
              wy = pc.groundY ? pc.groundY(wx, wz) : s.y;
              const dx = _pcFront.x - _pcBack.x;
              const dz = _pcFront.z - _pcBack.z;
              yaw = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : pPath.arriveEndYaw;
              const walkFade =
                THREE.MathUtils.smoothstep(walkFrac, 0, 0.04) *
                (1 - THREE.MathUtils.smoothstep(walkFrac, 0.95, 1));
              const speedMps = pPath.arriveTotal / Math.max(0.01, pc.arriveWalkSec);
              const stepLen = computeStepLength(_mashairGaitOpts);
              const omega = computeStrideFrequency(speedMps, stepLen);
              evaluateCrowdWalkGait(u * omega + s.phase, speedMps, _mashairGaitOpts, _mashairWalkGait);
              swing = _mashairWalkGait.legSwing * walkFade;
              armSwing = _mashairWalkGait.armSwing * walkFade;
              walkBob = _mashairWalkGait.bob * walkFade;
              walkLean = _mashairWalkGait.forwardLean * walkFade;
              torsoTwistRy = _mashairWalkGait.torsoTwistRy * walkFade;
              headYawStab = _mashairWalkGait.headYawStab * walkFade;
              walkShadowScaleZ = THREE.MathUtils.lerp(0.78, _mashairWalkGait.shadowScaleZ, walkFade);
            } else if (u < tTurnInEnd) {
              isPrayingNow = false;
              yaw = lerpAngleShort(
                pPath.arriveEndYaw,
                s.yaw,
                THREE.MathUtils.smoothstep(u, tArriveEnd, tTurnInEnd)
              );
            } else if (u < tPrayEnd) {
              isPrayingNow = true;
              prayCyclePhase = THREE.MathUtils.clamp(
                ((u - tTurnInEnd) / Math.max(0.01, pc.prayDuration)) * 0.97,
                0,
                0.97
              );
            } else if (u < tDhikrEnd) {
              isPrayingNow = true;
              isSeatedDhikrNow = true;
            } else if (u < tStandEnd) {
              isPrayingNow = true;
              prayCyclePhase =
                0.97 + 0.026 * THREE.MathUtils.smoothstep(u, tDhikrEnd, tStandEnd);
            } else if (u < tTurnOutEnd) {
              isPrayingNow = false;
              yaw = lerpAngleShort(
                s.yaw,
                pPath.departStartYaw,
                THREE.MathUtils.smoothstep(u, tStandEnd, tTurnOutEnd)
              );
            } else if (u < tDepartEnd) {
              isPrayingNow = false;
              const walkFrac = (u - tTurnOutEnd) / Math.max(0.01, pc.departWalkSec);
              sampleCrowdPolyline(pc.departWaypoints, pPath.departCum, pPath.departTotal, walkFrac, _pcPos);
              sampleCrowdPolyline(pc.departWaypoints, pPath.departCum, pPath.departTotal, walkFrac - 0.03, _pcBack);
              sampleCrowdPolyline(pc.departWaypoints, pPath.departCum, pPath.departTotal, walkFrac + 0.03, _pcFront);
              wx = _pcPos.x;
              wz = _pcPos.z;
              wy = pc.groundY ? pc.groundY(wx, wz) : s.y;
              const dx = _pcFront.x - _pcBack.x;
              const dz = _pcFront.z - _pcBack.z;
              yaw = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : pPath.departStartYaw;
              const walkFade = THREE.MathUtils.smoothstep(walkFrac, 0, 0.04);
              const speedMps = pPath.departTotal / Math.max(0.01, pc.departWalkSec);
              const stepLen = computeStepLength(_mashairGaitOpts);
              const omega = computeStrideFrequency(speedMps, stepLen);
              evaluateCrowdWalkGait(
                (u - tTurnOutEnd) * omega + s.phase,
                speedMps,
                _mashairGaitOpts,
                _mashairWalkGait
              );
              swing = _mashairWalkGait.legSwing * walkFade;
              armSwing = _mashairWalkGait.armSwing * walkFade;
              walkBob = _mashairWalkGait.bob * walkFade;
              walkLean = _mashairWalkGait.forwardLean * walkFade;
              torsoTwistRy = _mashairWalkGait.torsoTwistRy * walkFade;
              headYawStab = _mashairWalkGait.headYawStab * walkFade;
              walkShadowScaleZ = THREE.MathUtils.lerp(0.78, _mashairWalkGait.shadowScaleZ, walkFade);
            } else {
              // Extrapolate walking outward until BOTH outside perimeter AND outside camera frustum
              isPrayingNow = false;
              const exitSpeedMps = pc.walkSpeed ?? 1.45;
              const extraDist = (u - tDepartEnd) * exitSpeedMps;
              wx = pPath.departEndX + pPath.departEndDirX * extraDist;
              wz = pPath.departEndZ + pPath.departEndDirZ * extraDist;
              wy = pc.groundY ? pc.groundY(wx, wz) : s.y;
              yaw = Math.atan2(pPath.departEndDirX, pPath.departEndDirZ);
              const stepLen = computeStepLength(_mashairGaitOpts);
              const depOmega = computeStrideFrequency(
                pPath.departTotal / Math.max(0.01, pc.departWalkSec),
                stepLen
              );
              const exitOmega = computeStrideFrequency(exitSpeedMps, stepLen);
              evaluateCrowdWalkGait(
                pc.departWalkSec * depOmega + (u - tDepartEnd) * exitOmega + s.phase,
                exitSpeedMps,
                _mashairGaitOpts,
                _mashairWalkGait
              );
              swing = _mashairWalkGait.legSwing;
              armSwing = _mashairWalkGait.armSwing;
              walkBob = _mashairWalkGait.bob;
              walkLean = _mashairWalkGait.forwardLean;
              torsoTwistRy = _mashairWalkGait.torsoTwistRy;
              headYawStab = _mashairWalkGait.headYawStab;
              walkShadowScaleZ = _mashairWalkGait.shadowScaleZ;
              const insidePerimeter = pc.isInsidePerimeter ? pc.isInsidePerimeter(wx, wz) : false;
              let inCameraView = false;
              if (hasFrustum) {
                _crowdSphere.center.set(wx, wy + 0.9, wz);
                inCameraView = frustum.intersectsSphere(_crowdSphere);
              }
              if (!insidePerimeter && !inCameraView) {
                isOffstage = true;
              }
            }
          }
        } else {
          const walkR = s.praying || postureMode ? 0 : (s.walkRadius ?? 0);
          isAnimated =
            walkR > 0 || Boolean(s.praying) || Boolean(s.raisingHands) || Boolean(postureMode);
          const angVel = s.speed ?? 0.3;
          const ang = walkR > 0 ? t * angVel + s.phase : 0;
          wx = walkR > 0 ? s.x + Math.cos(ang) * walkR : s.x;
          wz = walkR > 0 ? s.z + Math.sin(ang) * walkR : s.z;
          yaw = walkR > 0 ? Math.atan2(-Math.sin(ang), Math.cos(ang)) : s.yaw;
          if (walkR > 0) {
            const speedMps = Math.abs(angVel) * walkR;
            const stepLen = computeStepLength(_mashairGaitOpts);
            const omega = computeStrideFrequency(speedMps, stepLen);
            evaluateCrowdWalkGait(t * omega + s.phase, speedMps, _mashairGaitOpts, _mashairWalkGait);
            swing = _mashairWalkGait.legSwing;
            armSwing = _mashairWalkGait.armSwing;
            walkBob = _mashairWalkGait.bob;
            walkLean = _mashairWalkGait.forwardLean;
            torsoTwistRy = _mashairWalkGait.torsoTwistRy;
            headYawStab = _mashairWalkGait.headYawStab;
            walkShadowScaleZ = _mashairWalkGait.shadowScaleZ;
          }
          if (isPrayingNow) {
            const syncDur = 34;
            prayCyclePhase = computeCrowdPrayerPhase(
              t * (_mashairPrayerSyncMode === 'congregational' ? 1 : (s.speed ?? 1)),
              s.phase,
              syncDur,
              _mashairPrayerSyncMode
            );
          }
        }

        if (!isOffstage) {
          const isNpcWalking =
            Math.abs(swing) > 0.015 ||
            (!isPrayingNow && !isSeatedDhikrNow && !postureMode && (s.walkRadius ?? 0) > 0);
          if (isNpcWalking && _mashairPlayerObstacle.active) {
            const baseWx = wx;
            const baseWz = wz;
            const decayedX = baseWx + walkerOffX[i] * 0.84;
            const decayedZ = baseWz + walkerOffZ[i] * 0.84;
            applyNpcAvoidStaticPlayer(
              i,
              decayedX,
              decayedZ,
              baseWx,
              baseWz,
              wy,
              yaw,
              0.46,
              'heading_lateral',
              _mashairPlayerObstacle,
              true,
              _mashairDetourOut,
              2.4,
              2.35,
              0.22
            );
            walkerOffX[i] = THREE.MathUtils.clamp(_mashairDetourOut.x - baseWx, -2.4, 2.4);
            walkerOffZ[i] = THREE.MathUtils.clamp(_mashairDetourOut.z - baseWz, -2.4, 2.4);
            wx = baseWx + walkerOffX[i];
            wz = baseWz + walkerOffZ[i];
            if (Math.abs(walkerOffX[i]) > 0.008 || Math.abs(walkerOffZ[i]) > 0.008) {
              isAnimated = true;
              if (pc?.groundY) {
                wy = pc.groundY(wx, wz);
              }
            }
          } else if (walkerOffX[i] !== 0 || walkerOffZ[i] !== 0) {
            walkerOffX[i] *= 0.82;
            walkerOffZ[i] *= 0.82;
            if (Math.abs(walkerOffX[i]) < 0.004) walkerOffX[i] = 0;
            if (Math.abs(walkerOffZ[i]) < 0.004) walkerOffZ[i] = 0;
            wx += walkerOffX[i];
            wz += walkerOffZ[i];
            isAnimated = true;
            if (pc?.groundY) {
              wy = pc.groundY(wx, wz);
            }
          }
          agentX[i] = wx;
          agentY[i] = wy;
          agentZ[i] = wz;
          agentR[i] = isPrayingNow ? 0.56 : 0.46;
        } else {
          agentX[i] = -99999;
          walkerOffX[i] = 0;
          walkerOffZ[i] = 0;
        }

        let lodMode: 0 | 1 | 2 = isOffstage ? 2 : 0;
        if (lodMode !== 2 && hasFrustum) {
          _crowdSphere.center.set(wx, wy + 0.9, wz);
          if (!frustum.intersectsSphere(_crowdSphere)) {
            lodMode = 2;
          }
        }
        if (lodMode !== 2 && hasCam) {
          const dSq =
            (wx - camX) * (wx - camX) + (wy - camY) * (wy - camY) + (wz - camZ) * (wz - camZ);
          if (dSq >= midDistSq) {
            lodMode = 1;
          }
        }

        if (lodMode === 2) {
          if (prevBucket === 1) {
            clearList(hiOnlyInst, i);
            hiCount--;
            hiDirty = true;
          } else if (prevBucket === 2) {
            clearList(lowInstList, i);
            lowCount--;
            lowDirty = true;
          } else if (prevLod !== 2) {
            clearList(hiOnlyInst, i);
            clearList(lowInstList, i);
            hiDirty = true;
            lowDirty = true;
          }
          if (shadowActive[i] || prevLod !== 2) {
            zeroScale(shadowInst, i);
            if (shadowActive[i]) {
              shadowActive[i] = 0;
              shadowCount--;
            }
            shadowDirty = true;
          }
          prayerPool?.hideAt(i);
          activeBucket[i] = 0;
          lodState[i] = 2;
          continue;
        }

        const isLow = lodMode === 1;
        if (prevLod === lodMode && (!isAnimated || (isLow && !isPrayingNow && (i + curFrame) % q.remoteAnimStride !== 0))) {
          continue;
        }

        if (isLow) {
          if (prevBucket === 1) {
            clearList(hiOnlyInst, i);
            hiCount--;
            hiDirty = true;
          }
          if (prevBucket !== 2) {
            lowCount++;
            activeBucket[i] = 2;
          }
          lodState[i] = 1;
          lowDirty = true;
        } else {
          if (prevBucket === 2) {
            clearList(lowInstList, i);
            lowCount--;
            lowDirty = true;
          }
          if (prevBucket !== 1) {
            hiCount++;
            activeBucket[i] = 1;
          }
          lodState[i] = 0;
          hiDirty = true;
        }

        const activeHead = isLow ? headLowInst : headInst;
        const activeTorso = isLow ? torsoLowInst : torsoInst;
        const activeCoveredRida = isLow ? coveredRidaLowInst : coveredRidaInst;
        const activeIzar = isLow ? izarLowInst : izarInst;
        const activeThobe = isLow ? thobeLowInst : thobeInst;
        const activeThobeLower = isLow ? thobeLowerLowInst : thobeLowerInst;
        const activeTrouserPelvis = isLow ? trouserPelvisLowInst : trouserPelvisInst;
        const activeSeatedLower = isLow ? seatedLowerLowInst : seatedLowerInst;
        const activeAbaya = isLow ? abayaLowInst : abayaInst;
        const activeAbayaLower = isLow ? abayaLowerLowInst : abayaLowerInst;
        const activeHijab = isLow ? hijabLowInst : hijabInst;
        const activeKhimar = isLow ? khimarLowInst : khimarInst;
        const activeArmL = isLow ? armLLowInst : armLInst;
        const activeArmR = isLow ? armRLowInst : armRInst;
        const activeHandL = isLow ? handLLowInst : handLInst;
        const activeHandR = isLow ? handRLowInst : handRInst;
        const activeLegL = isLow ? legLLowInst : legLInst;
        const activeLegR = isLow ? legRLowInst : legRInst;

        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);

        const usesBatikTorso = !tr.isFemale && tr.usesBatikTexture;
        const usesShirtTorso =
          !tr.isFemale &&
          !usesBatikTorso &&
          (tr.maleOutfit === 'shirt_trousers' ||
            tr.maleOutfit === 'turkish_modern' ||
            tr.maleOutfit === 'baju_sarong' ||
            tr.maleOutfit === 'shalwar_kameez');
        const usesSuitJacket = !tr.isFemale && tr.maleOutfit === 'formal_suit';
        const usesTrousers =
          !tr.isFemale &&
          !tr.isIhram &&
          tr.maleOutfit !== 'thobe' &&
          tr.maleOutfit !== 'african_kaftan';
        const usesShemagh = !tr.isFemale && tr.maleHeadgear === 'shemagh';
        const usesGhutra = !tr.isFemale && tr.maleHeadgear === 'ghutra';
        const usesSongkok = !tr.isFemale && tr.maleHeadgear === 'songkok';
        const showHair = !tr.isFemale && tr.isIhram ? 1 : 0;
        const showShortHair =
          !tr.isFemale && !tr.isIhram && !usesShemagh && !usesGhutra ? 1 : 0;
        const showTaqiyah = !tr.isFemale && tr.hasTaqiyah ? 1 : 0;
        const showSongkok = usesSongkok ? 1 : 0;
        const showShemagh = usesShemagh ? 1 : 0;
        const showGhutra = usesGhutra ? 1 : 0;
        const showAgal = usesShemagh || usesGhutra ? 1 : 0;
        const showNiqab =
          tr.isFemale &&
          (tr.femaleStyle === 'abaya_niqab' || tr.femaleStyle === 'female_ihram_niqab')
            ? 1
            : 0;
        const armX = tr.isFemale ? 0.164 : 0.19;
        const plainSs = !tr.isFemale && tr.shortSleeves && !usesBatikTorso ? 1 : 0;
        const batikSs = !tr.isFemale && tr.shortSleeves && usesBatikTorso ? 1 : 0;

        _pIdx = i;
        _pWx = wx;
        _pWy = wy;
        _pWz = wz;
        _pCosY = cosY;
        _pSinY = sinY;
        _pYaw = yaw;
        _pIsLow = isLow;
        _pUsesBatikTorso = usesBatikTorso;
        _pUsesShirtTorso = usesShirtTorso;
        _pUsesSuitJacket = usesSuitJacket;
        _pActiveHead = activeHead;
        _pActiveTorso = activeTorso;
        _pActiveTraits = tr;

        if (!shadowActive[i]) {
          shadowActive[i] = 1;
          shadowCount++;
        }
        shadowDirty = true;

        const isBarefootNow =
          isPrayingNow ||
          Boolean(postureMode) ||
          Boolean(s.onCarpet) ||
          Boolean(s.praying) ||
          wy >= 0.65 ||
          (pc?.isBarefootAt !== undefined && pc.isBarefootAt(wx, wz));

        if (isPrayingNow || postureMode) {
          // Zero-scale legacy rigid single-stick arms, legs, conical bell skirts, and shoes
          zeroScale(activeIzar, i);
          zeroScale(activeThobe, i);
          zeroScale(activeThobeLower, i);
          zeroScale(activeTrouserPelvis, i);
          zeroScale(activeSeatedLower, i);
          zeroScale(activeAbaya, i);
          zeroScale(activeAbayaLower, i);
          zeroScale(activeLegL, i);
          zeroScale(activeLegR, i);
          zeroScale(activeArmL, i);
          zeroScale(activeArmR, i);
          zeroScale(activeHandL, i);
          zeroScale(activeHandR, i);
          if (!isLow) {
            zeroScale(kameezSkirtInst, i);
            zeroScale(sarongWrapInst, i);
            zeroScale(trouserLegLInst, i);
            zeroScale(trouserLegRInst, i);
            zeroScale(shortSleeveLInst, i);
            zeroScale(shortSleeveRInst, i);
            zeroScale(batikShortSleeveLInst, i);
            zeroScale(batikShortSleeveRInst, i);
          }
          placeFootwear(0, 0, 0, false);

          let localShX = 0;
          let localShZ = 0;

          if (isPrayingNow) {
            if (isSeatedDhikrNow) {
              _mashairSalahPose.takbirRaise = 0;
              _mashairSalahPose.qiyamFold = 0;
              _mashairSalahPose.itidalAmt = 0;
              _mashairSalahPose.rukuAmt = 0;
              _mashairSalahPose.kneelAmt = 1.0;
              _mashairSalahPose.sujoodAmt = 0;
              _mashairSalahPose.julusSitAmt = 1.0;
              _mashairSalahPose.tashahhudAmt = 0;
              _mashairSalahPose.indexFingerPoint = 0;
              _mashairSalahPose.indexFingerOsc = 0;
              _mashairSalahPose.tasleemYaw = Math.sin(t * 0.85 + s.phase) * 0.045;
            } else {
              evaluateUnifiedSalahCycle(prayCyclePhase, 2, _mashairSalahPose, t);
            }

            if (prayerPool) {
              prayerPool.writePrayerPose(
                i,
                wx,
                wy,
                wz,
                yaw,
                1,
                1,
                _mashairSalahPose,
                _mashairPrayerUpper,
                isSeatedDhikrNow ? 'dhikr' : 'salah'
              );
            }

            localShZ =
              0.16 * _mashairSalahPose.rukuAmt +
              0.18 * _mashairSalahPose.sujoodAmt -
              0.04 * _mashairSalahPose.julusSitAmt;
          } else {
            _mashairPostureOpts.isFemale = tr.isFemale;
            _mashairPostureOpts.variant = ((i * 5) % 9) / 4 - 1;
            _mashairPostureOpts.supineHandsOnBelly = false;
            computeSittingJoints(
              s.sitStyle ?? (i % 4 === 0 ? 'knees_bent' : i % 4 === 1 ? 'lean_rest' : 'cross_legged'),
              s.sitActivity ?? (i % 3 === 0 ? 'dua' : i % 3 === 1 ? 'tasbeeh' : 'rest'),
              t,
              s.phase / 6.2831853,
              _mashairPostureOpts,
              _mashairHumanJoints
            );
            prayerPool?.writeJointPose(
              i,
              wx,
              wy,
              wz,
              yaw,
              1,
              1,
              _mashairHumanJoints,
              _mashairPrayerUpper
            );
            localShX = _mashairHumanJoints.shadowLocalX;
            localShZ = _mashairHumanJoints.shadowLocalZ;
          }

          place(
            shadowInst,
            localShX,
            0.018,
            localShZ,
            0,
            0,
            0,
            _mashairPrayerUpper.shadowScaleX,
            1,
            _mashairPrayerUpper.shadowScaleZ
          );

          // Apply exact hierarchical spine & head world matrices matching HeroCharacterRig
          const tMat = _mashairPrayerUpper.torsoMatrix;
          const hMat = _mashairPrayerUpper.headMatrix;

          activeHead.setMatrixAt(i, hMat);
          if (!isLow) {
            scleraInst.setMatrixAt(i, hMat);
            detailInst.setMatrixAt(i, hMat);
            glintInst.setMatrixAt(i, hMat);
            lipsInst.setMatrixAt(i, hMat);
          }

          if (tr.isFemale) {
            activeTorso.setMatrixAt(i, tMat);
            zeroScale(activeCoveredRida, i);
            activeHijab.setMatrixAt(i, hMat);
            activeKhimar.setMatrixAt(i, _mashairPrayerUpper.khimarMatrix);
            if (!isLow) {
              zeroScale(shirtTorsoInst, i);
              zeroScale(batikTorsoInst, i);
              zeroScale(suitJacketInst, i);
              zeroScale(djellabaHoodInst, i);
              zeroScale(hairInst, i);
              zeroScale(shortHairInst, i);
              zeroScale(taqiyahInst, i);
              zeroScale(songkokInst, i);
              zeroScale(shemaghInst, i);
              zeroScale(ghutraInst, i);
              zeroScale(agalInst, i);
              zeroScale(beardInst, i);
              zeroScale(lightBeardInst, i);
              zeroScale(mustacheInst, i);
              niqabInst.setMatrixAt(i, showNiqab ? hMat : _zeroMat);
            }
          } else {
            zeroScale(activeHijab, i);
            zeroScale(activeKhimar, i);
            if (isLow) {
              activeTorso.setMatrixAt(i, tMat);
              coveredRidaLowInst.setMatrixAt(i, tr.isIhram ? tMat : _zeroMat);
            } else if (usesBatikTorso) {
              zeroScale(torsoInst, i);
              zeroScale(coveredRidaInst, i);
              zeroScale(shirtTorsoInst, i);
              batikTorsoInst.setMatrixAt(i, tMat);
              zeroScale(suitJacketInst, i);
              zeroScale(djellabaHoodInst, i);
            } else if (usesShirtTorso) {
              zeroScale(torsoInst, i);
              zeroScale(coveredRidaInst, i);
              shirtTorsoInst.setMatrixAt(i, tMat);
              zeroScale(batikTorsoInst, i);
              zeroScale(suitJacketInst, i);
              zeroScale(djellabaHoodInst, i);
            } else if (usesSuitJacket) {
              torsoInst.setMatrixAt(i, tMat);
              zeroScale(coveredRidaInst, i);
              zeroScale(shirtTorsoInst, i);
              zeroScale(batikTorsoInst, i);
              suitJacketInst.setMatrixAt(i, tMat);
              zeroScale(djellabaHoodInst, i);
            } else {
              torsoInst.setMatrixAt(i, tMat);
              coveredRidaInst.setMatrixAt(i, tr.isIhram ? tMat : _zeroMat);
              zeroScale(shirtTorsoInst, i);
              zeroScale(batikTorsoInst, i);
              zeroScale(suitJacketInst, i);
              djellabaHoodInst.setMatrixAt(i, tr.hasDjellabaHood ? tMat : _zeroMat);
            }
            if (!isLow) {
              zeroScale(niqabInst, i);
              hairInst.setMatrixAt(i, showHair ? hMat : _zeroMat);
              shortHairInst.setMatrixAt(i, showShortHair ? hMat : _zeroMat);
              taqiyahInst.setMatrixAt(i, showTaqiyah ? hMat : _zeroMat);
              songkokInst.setMatrixAt(i, showSongkok ? hMat : _zeroMat);
              shemaghInst.setMatrixAt(i, showShemagh ? hMat : _zeroMat);
              ghutraInst.setMatrixAt(i, showGhutra ? hMat : _zeroMat);
              agalInst.setMatrixAt(i, showAgal ? hMat : _zeroMat);
              beardInst.setMatrixAt(i, tr.facialHair === 'full_beard' ? hMat : _zeroMat);
              lightBeardInst.setMatrixAt(i, tr.facialHair === 'light_beard' ? hMat : _zeroMat);
              mustacheInst.setMatrixAt(i, tr.facialHair === 'mustache' ? hMat : _zeroMat);
            }
          }
          continue;
        }

        prayerPool?.hideAt(i);

        // Ground shadow stays planted while upper body applies natural vertical walk bob
        place(shadowInst, 0, 0.018, 0, 0, 0, 0, 0.74, 1, walkShadowScaleZ);
        zeroScale(activeSeatedLower, i);
        zeroScale(activeAbayaLower, i);
        zeroScale(activeThobeLower, i);
        const duaLift = s.raisingHands ? -1.05 + Math.sin(t * 1.4 + s.phase) * 0.032 : 0;
        const armRxL = s.raisingHands ? duaLift : -armSwing;
        const armRxR = s.raisingHands ? duaLift : armSwing;
        const standingOnCarpet = isBarefootNow;
        const headRy = headYawStab;
        const headY = 1.56 + walkBob;
        const leanZ = walkLean * 0.35;

        if (tr.isFemale) {
          placeHeadBlock(0, headY, 0.010 + leanZ, 0, headRy, 0);
          zeroScale(activeTorso, i);
          zeroScale(activeCoveredRida, i);
          zeroScale(activeIzar, i);
          zeroScale(activeThobe, i);
          zeroScale(activeTrouserPelvis, i);
          if (!isLow) {
            zeroScale(shirtTorsoInst, i);
            zeroScale(batikTorsoInst, i);
            zeroScale(suitJacketInst, i);
            zeroScale(kameezSkirtInst, i);
            zeroScale(sarongWrapInst, i);
            zeroScale(djellabaHoodInst, i);
            if (!standingOnCarpet) {
              place(trouserLegLInst, 0.072, 0.80 + walkBob * 0.4, 0, swing * 0.22, 0, 0, 0.74, 1.0, 0.74);
              place(trouserLegRInst, -0.072, 0.80 + walkBob * 0.4, 0, -swing * 0.22, 0, 0, 0.74, 1.0, 0.74);
              zeroScale(legLInst, i);
              zeroScale(legRInst, i);
            } else {
              zeroScale(trouserLegLInst, i);
              zeroScale(trouserLegRInst, i);
              place(legLInst, 0.072, 0.80 + walkBob * 0.4, 0, swing * 0.22, 0, 0, 0.74, 1.0, 0.74);
              place(legRInst, -0.072, 0.80 + walkBob * 0.4, 0, -swing * 0.22, 0, 0, 0.74, 1.0, 0.74);
            }
            zeroScale(hairInst, i);
            zeroScale(shortHairInst, i);
            zeroScale(taqiyahInst, i);
            zeroScale(songkokInst, i);
            zeroScale(shemaghInst, i);
            zeroScale(ghutraInst, i);
            zeroScale(agalInst, i);
            zeroScale(beardInst, i);
            zeroScale(lightBeardInst, i);
            zeroScale(mustacheInst, i);
            place(niqabInst, 0, headY, 0.010 + leanZ, 0, headRy, 0, showNiqab, showNiqab, showNiqab);
            zeroScale(shortSleeveLInst, i);
            zeroScale(shortSleeveRInst, i);
            zeroScale(batikShortSleeveLInst, i);
            zeroScale(batikShortSleeveRInst, i);
          } else {
            place(activeLegL, 0.072, 0.80 + walkBob * 0.4, 0, swing * 0.22, 0, 0, 0.74, 1.0, 0.74);
            place(activeLegR, -0.072, 0.80 + walkBob * 0.4, 0, -swing * 0.22, 0, 0, 0.74, 1.0, 0.74);
          }
          place(activeAbaya, 0, walkBob * 0.55, 0, walkLean * 0.45, torsoTwistRy * 0.5, 0);
          place(activeHijab, 0, headY, 0.010 + leanZ, 0, headRy, 0);
          place(activeKhimar, 0, 1.345 + walkBob, leanZ * 0.6, walkLean * 0.6, torsoTwistRy, 0);
          placeFootwear(0, 0, swing * 0.22, !standingOnCarpet);
          const shYawOff = Math.sin(torsoTwistRy) * armX;
          place(activeArmL, armX, 1.348 + walkBob, -shYawOff + leanZ * 0.5, armRxL, torsoTwistRy, 0.06);
          place(activeArmR, -armX, 1.348 + walkBob, shYawOff + leanZ * 0.5, armRxR, torsoTwistRy, -0.06);
          place(activeHandL, armX, 1.348 + walkBob, -shYawOff + leanZ * 0.5, armRxL, torsoTwistRy, 0.06);
          place(activeHandR, -armX, 1.348 + walkBob, shYawOff + leanZ * 0.5, armRxR, torsoTwistRy, -0.06);
        } else {
          placeHeadBlock(0, headY, leanZ, 0, headRy, 0);
          zeroScale(activeAbaya, i);
          zeroScale(activeHijab, i);
          zeroScale(activeKhimar, i);
          if (!isLow) zeroScale(niqabInst, i);
          placeTorso(1.16 + walkBob, leanZ * 0.45, walkLean, torsoTwistRy);
          if (tr.isIhram) {
            place(activeIzar, 0, walkBob * 0.5, 0);
            zeroScale(activeThobe, i);
            zeroScale(activeTrouserPelvis, i);
            if (!isLow) {
              zeroScale(kameezSkirtInst, i);
              zeroScale(sarongWrapInst, i);
              zeroScale(trouserLegLInst, i);
              zeroScale(trouserLegRInst, i);
            }
          } else if (usesTrousers) {
            zeroScale(activeIzar, i);
            zeroScale(activeThobe, i);
            place(activeTrouserPelvis, 0, walkBob * 0.5, 0);
            if (!isLow) {
              place(trouserLegLInst, 0.092, 0.80 + walkBob * 0.4, 0, swing, 0, 0);
              place(trouserLegRInst, -0.092, 0.80 + walkBob * 0.4, 0, -swing, 0, 0);
              if (tr.hasKameezSkirt) {
                place(kameezSkirtInst, 0, walkBob * 0.5, 0);
              } else {
                zeroScale(kameezSkirtInst, i);
              }
              if (tr.hasSarongWrap) {
                place(sarongWrapInst, 0, walkBob * 0.5, 0);
              } else {
                zeroScale(sarongWrapInst, i);
              }
            }
          } else {
            zeroScale(activeIzar, i);
            place(activeThobe, 0, walkBob * 0.5, 0);
            zeroScale(activeTrouserPelvis, i);
            if (!isLow) {
              zeroScale(kameezSkirtInst, i);
              zeroScale(sarongWrapInst, i);
              zeroScale(trouserLegLInst, i);
              zeroScale(trouserLegRInst, i);
            }
          }
          const shYawOff = Math.sin(torsoTwistRy) * 0.19;
          if (!isLow) {
            place(hairInst, 0, headY, leanZ, 0, headRy, 0, showHair, showHair, showHair);
            place(shortHairInst, 0, headY, leanZ, 0, headRy, 0, showShortHair, showShortHair, showShortHair);
            place(taqiyahInst, 0, headY + 0.004, leanZ, 0, headRy, 0, showTaqiyah, showTaqiyah, showTaqiyah);
            place(songkokInst, 0, headY, leanZ, 0, headRy, 0, showSongkok, showSongkok, showSongkok);
            place(shemaghInst, 0, headY, leanZ, 0, headRy, 0, showShemagh, showShemagh, showShemagh);
            place(ghutraInst, 0, headY, leanZ, 0, headRy, 0, showGhutra, showGhutra, showGhutra);
            place(agalInst, 0, headY, leanZ, 0, headRy, 0, showAgal, showAgal, showAgal);
            if (tr.facialHair === 'full_beard') {
              place(beardInst, 0, headY, leanZ, 0, headRy, 0);
              zeroScale(lightBeardInst, i);
              zeroScale(mustacheInst, i);
            } else if (tr.facialHair === 'light_beard') {
              zeroScale(beardInst, i);
              place(lightBeardInst, 0, headY, leanZ, 0, headRy, 0);
              zeroScale(mustacheInst, i);
            } else if (tr.facialHair === 'mustache') {
              zeroScale(beardInst, i);
              zeroScale(lightBeardInst, i);
              place(mustacheInst, 0, headY, leanZ, 0, headRy, 0);
            } else {
              zeroScale(beardInst, i);
              zeroScale(lightBeardInst, i);
              zeroScale(mustacheInst, i);
            }
            if (!standingOnCarpet && usesTrousers) {
              zeroScale(legLInst, i);
              zeroScale(legRInst, i);
            } else {
              place(legLInst, 0.092, 0.80 + walkBob * 0.4, 0, swing, 0, 0);
              place(legRInst, -0.092, 0.80 + walkBob * 0.4, 0, -swing, 0, 0);
            }
            place(shortSleeveLInst, 0.19, 1.38 + walkBob, -shYawOff + leanZ * 0.5, armRxL, torsoTwistRy, 0.06, plainSs, plainSs, plainSs);
            place(shortSleeveRInst, -0.19, 1.38 + walkBob, shYawOff + leanZ * 0.5, armRxR, torsoTwistRy, -0.06, plainSs, plainSs, plainSs);
            place(batikShortSleeveLInst, 0.19, 1.38 + walkBob, -shYawOff + leanZ * 0.5, armRxL, torsoTwistRy, 0.06, batikSs, batikSs, batikSs);
            place(batikShortSleeveRInst, -0.19, 1.38 + walkBob, shYawOff + leanZ * 0.5, armRxR, torsoTwistRy, -0.06, batikSs, batikSs, batikSs);
          } else {
            place(activeLegL, 0.092, 0.80 + walkBob * 0.4, 0, swing, 0, 0);
            place(activeLegR, -0.092, 0.80 + walkBob * 0.4, 0, -swing, 0, 0);
          }
          placeFootwear(0, 0, swing, !standingOnCarpet);
          place(activeArmL, 0.19, 1.38 + walkBob, -shYawOff + leanZ * 0.5, armRxL, torsoTwistRy, 0.06);
          place(activeArmR, -0.19, 1.38 + walkBob, shYawOff + leanZ * 0.5, armRxR, torsoTwistRy, -0.06);
          place(activeHandL, 0.19, 1.38 + walkBob, -shYawOff + leanZ * 0.5, armRxL, torsoTwistRy, 0.06);
          place(activeHandR, -0.19, 1.38 + walkBob, shYawOff + leanZ * 0.5, armRxR, torsoTwistRy, -0.06);
        }
      }
      const hasHi = hiCount > 0;
      const hasLow = lowCount > 0;
      for (let k = 0; k < allInst.length; k++) {
        const im = allInst[k];
        const wasVis = im.visible;
        im.visible = hasHi;
        if (hiDirty && (hasHi || wasVis)) im.instanceMatrix.needsUpdate = true;
        if (curFrame === 0) im.computeBoundingSphere();
      }
      for (let k = 0; k < lowInstList.length; k++) {
        const im = lowInstList[k];
        const wasVis = im.visible;
        im.visible = hasLow;
        if (lowDirty && (hasLow || wasVis)) im.instanceMatrix.needsUpdate = true;
        if (curFrame === 0) im.computeBoundingSphere();
      }
      const hasShadow = shadowCount > 0;
      const wasShadowVis = shadowInst.visible;
      shadowInst.visible = hasShadow;
      if (shadowDirty && (hasShadow || wasShadowVis)) shadowInst.instanceMatrix.needsUpdate = true;
      if (curFrame === 0) shadowInst.computeBoundingSphere();
      prayerPool?.flush();
      hiDirty = false;
      lowDirty = false;
      shadowDirty = false;
    };

    writeAll(0);
    return { updateCrowd: writeAll, agentView };
  };

  // =========================================================================
  // LAZY PER-SITE CONTAINER & SHARED SITE STATE (ON-DEMAND LOAD + AUTO-EVICT)
  // =========================================================================
  const minaGroup = new THREE.Group();
  minaGroup.visible = false;
  root.add(minaGroup);

  const arafatGroup = new THREE.Group();
  arafatGroup.visible = false;
  root.add(arafatGroup);

  const muzdalifahGroup = new THREE.Group();
  muzdalifahGroup.visible = false;
  root.add(muzdalifahGroup);

  const jamaratGroup = new THREE.Group();
  jamaratGroup.visible = false;
  root.add(jamaratGroup);

  const siteGroups: Record<MashairOutsideId, THREE.Group> = {
    mina: minaGroup,
    arafat: arafatGroup,
    muzdalifah: muzdalifahGroup,
    jamarat: jamaratGroup,
  };
  const siteBuilt: Record<MashairOutsideId, boolean> = {
    mina: false,
    arafat: false,
    muzdalifah: false,
    jamarat: false,
  };
  const interactiveMeshes: THREE.Object3D[] = [];
  const carpetPositions: Array<[number, number]> = [
    [-13, -12],
    [-6.5, -12],
    [0, -12],
    [6.5, -12],
    [13, -12],
    [-13, -3],
    [-6.5, -3],
    [0, -3],
    [6.5, -3],
    [13, -3],
    [-13, 6],
    [-6.5, 6],
    [0, 6],
    [6.5, 6],
    [13, 6],
  ];
  const jamaratBasinCenters: Record<JamaratPillarId, THREE.Vector3> = {
    sughra: new THREE.Vector3(0, 1.4, 48),
    wusta: new THREE.Vector3(0, 1.4, 0),
    aqabah: new THREE.Vector3(0, 1.4, -48),
  };
  const activeBasinHighlightRings: Partial<Record<JamaratPillarId, THREE.Mesh>> = {};
  const landedPebbleGroups: Record<JamaratPillarId, THREE.Mesh[]> = {
    sughra: [],
    wusta: [],
    aqabah: [],
  };
  let minaWarmLight: THREE.PointLight | null = null;
  let minaBarberShopGroup: THREE.Group | null = null;
  let minaBarberOverheadGroup: THREE.Group | null = null;
  let minaBarberInteriorLight: THREE.PointLight | null = null;
  const minaBarberRigs: Array<{ rig: HeroCharacterRig; phaseOffset: number }> = [];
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
  let currentLightingPreset: LightingPreset = 'day';
  let mhLight: THREE.PointLight | null = null;
  let pebbleRing: THREE.Mesh | null = null;
  let flyingPebble: THREE.Mesh | null = null;
  let minaCrowd: MashairCrowdHandle | null = null;
  let arafatCrowd: MashairCrowdHandle | null = null;
  let muzCrowd: MashairCrowdHandle | null = null;
  let jamaratIhramCrowd: MashairCrowdHandle | null = null;
  let jamaratCrowd: MashairCrowdHandle | null = null;
  let jamaratIhramCrowdGroup: THREE.Group | null = null;
  let jamaratPostCrowdGroup: THREE.Group | null = null;
  const _tDummy = new THREE.Object3D();

  // =========================================================================
  // SITE 1: مِشعر منى (MINA VALLEY + MASJID AL-KHAYF, + SEPARATED HADY & HALQ VALLEYS)
  // =========================================================================
  const buildMinaSite = () => {
    const minaFloor = new THREE.Mesh(track(new THREE.CircleGeometry(1200, 64)), desertFloorMat);
    minaFloor.rotation.x = -Math.PI / 2;
    minaFloor.userData.noCameraOcclusion = true;
    minaGroup.add(minaFloor);

    // Pedestrian paved avenues with granite sidewalks merged into static batches
    // Includes Central Mina Tent Camp avenues + East Hady Valley avenue (x=220) + West Halq Valley avenue (x=-220)
    const minaRoadAcc = new StaticMergeAccumulator();
    const aveRoadGeo = new THREE.BoxGeometry(10.0, 0.08, 152);
    const aveCurbGeo = new THREE.BoxGeometry(0.45, 0.14, 152);
    const crossRoadGeo = new THREE.BoxGeometry(156, 0.08, 7.5);
    const subAveRoadGeo = new THREE.BoxGeometry(11.0, 0.08, 76);
    const subAveCurbGeo = new THREE.BoxGeometry(0.45, 0.14, 76);
    const roadMergeMat = new THREE.Matrix4();

    [-28, 0, 28].forEach((ax) => {
      roadMergeMat.makeTranslation(ax, 0.04, 20);
      minaRoadAcc.addTransformedGeometry(aveRoadGeo, asphaltRoadMat, roadMergeMat);
      roadMergeMat.makeTranslation(ax - 5.2, 0.07, 20);
      minaRoadAcc.addTransformedGeometry(aveCurbGeo, curbStoneMat, roadMergeMat);
      roadMergeMat.makeTranslation(ax + 5.2, 0.07, 20);
      minaRoadAcc.addTransformedGeometry(aveCurbGeo, curbStoneMat, roadMergeMat);
    });
    [-38, 0, 45].forEach((az) => {
      roadMergeMat.makeTranslation(0, 0.04, az);
      minaRoadAcc.addTransformedGeometry(crossRoadGeo, asphaltRoadMat, roadMergeMat);
    });

    // Dedicated East Hady Valley Road (x = 220, z = 14..56)
    roadMergeMat.makeTranslation(MASHAIR_SITE_COORDS.hadyX, 0.04, 34);
    minaRoadAcc.addTransformedGeometry(subAveRoadGeo, asphaltRoadMat, roadMergeMat);
    roadMergeMat.makeTranslation(MASHAIR_SITE_COORDS.hadyX - 5.7, 0.07, 34);
    minaRoadAcc.addTransformedGeometry(subAveCurbGeo, curbStoneMat, roadMergeMat);
    roadMergeMat.makeTranslation(MASHAIR_SITE_COORDS.hadyX + 5.7, 0.07, 34);
    minaRoadAcc.addTransformedGeometry(subAveCurbGeo, curbStoneMat, roadMergeMat);

    // Dedicated West Halq Valley Road (x = -220, stopping flush at Barber Shop facade z = halqZ + 3.9 .. +48)
    const halqRoadStartZ = MASHAIR_SITE_COORDS.halqZ + 3.9;
    const halqRoadEndZ = 48;
    const halqRoadLen = halqRoadEndZ - halqRoadStartZ;
    const halqRoadCenterZ = (halqRoadStartZ + halqRoadEndZ) * 0.5;
    const halqRoadGeo = new THREE.BoxGeometry(11.0, 0.08, halqRoadLen);
    const halqCurbGeo = new THREE.BoxGeometry(0.45, 0.14, halqRoadLen);
    roadMergeMat.makeTranslation(MASHAIR_SITE_COORDS.halqX, 0.04, halqRoadCenterZ);
    minaRoadAcc.addTransformedGeometry(halqRoadGeo, asphaltRoadMat, roadMergeMat);
    roadMergeMat.makeTranslation(MASHAIR_SITE_COORDS.halqX - 5.7, 0.07, halqRoadCenterZ);
    minaRoadAcc.addTransformedGeometry(halqCurbGeo, curbStoneMat, roadMergeMat);
    roadMergeMat.makeTranslation(MASHAIR_SITE_COORDS.halqX + 5.7, 0.07, halqRoadCenterZ);
    minaRoadAcc.addTransformedGeometry(halqCurbGeo, curbStoneMat, roadMergeMat);

    aveRoadGeo.dispose();
    aveCurbGeo.dispose();
    crossRoadGeo.dispose();
    subAveRoadGeo.dispose();
    subAveCurbGeo.dispose();
    halqRoadGeo.dispose();
    halqCurbGeo.dispose();

    const minaRoadMeshes = minaRoadAcc.buildIntoGroup(minaGroup, track);
    minaRoadMeshes.forEach((m) => {
      m.userData.noCameraOcclusion = true;
    });

    // Signature White Fireproof Tents of Mina (grouped strictly in the central Mina camp valley, well clear of Masjid Al-Khayf plaza)
    const tentPositions: Array<[number, number]> = [];
    const blockXs = [-56, -44, -16, 16, 44, 56];
    const blockZs = [-30, -18, -8, 12, 22, 32, 54, 64, 74];
    for (const bx of blockXs) {
      for (const bz of blockZs) {
        tentPositions.push([bx, bz]);
      }
    }

    const tentBaseInst = track(new THREE.InstancedMesh(tentBaseGeo, tentMat, tentPositions.length));
    const tentRoofInst = track(new THREE.InstancedMesh(tentRoofGeo, tentMat, tentPositions.length));
    const tentTrimInst = track(new THREE.InstancedMesh(tentStripeGeo, tentTrimMat, tentPositions.length));
    const tentDoorInst = track(new THREE.InstancedMesh(tentDoorGeo, tentDoorMat, tentPositions.length));
    tentPositions.forEach(([tx, tz], i) => {
      _tDummy.position.set(tx, 1.35, tz);
      _tDummy.rotation.set(0, 0, 0);
      _tDummy.scale.set(1, 1, 1);
      _tDummy.updateMatrix();
      tentBaseInst.setMatrixAt(i, _tDummy.matrix);

      _tDummy.position.set(tx, 2.7 + 1.6, tz);
      _tDummy.updateMatrix();
      tentRoofInst.setMatrixAt(i, _tDummy.matrix);

      _tDummy.position.set(tx, 2.68, tz);
      _tDummy.updateMatrix();
      tentTrimInst.setMatrixAt(i, _tDummy.matrix);

      _tDummy.position.set(tx, 1.0, tz);
      _tDummy.updateMatrix();
      tentDoorInst.setMatrixAt(i, _tDummy.matrix);
    });
    [tentBaseInst, tentRoofInst, tentTrimInst, tentDoorInst].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      minaGroup.add(im);
    });

    // Masjid Al-Khayf (مسجد الخيف) set back in its own northern plaza at z = -78
    const khayfGroup = new THREE.Group();
    khayfGroup.position.set(0, 0, MASHAIR_SITE_COORDS.khayfZ);
    minaGroup.add(khayfGroup);

    const khayfPlinth = new THREE.Mesh(track(new THREE.BoxGeometry(56, 0.7, 40)), whiteMarbleMat);
    khayfPlinth.position.set(0, 0.35, 4);
    khayfPlinth.userData.noCameraOcclusion = true;
    const khayfHall = new THREE.Mesh(track(new THREE.BoxGeometry(46, 9.5, 22)), stoneMat);
    khayfHall.position.set(0, 5.2, -1);
    const khayfWindows = new THREE.Mesh(track(new THREE.BoxGeometry(40, 4.2, 22.3)), mashrabiyaMat);
    khayfWindows.position.set(0, 5.8, -1);
    const khayfParapet = new THREE.Mesh(track(new THREE.BoxGeometry(47.4, 1.2, 23.4)), whiteMarbleMat);
    khayfParapet.position.set(0, 10.2, -1);
    const khayfPortal = new THREE.Mesh(track(new THREE.BoxGeometry(9.2, 11.4, 2.6)), whiteMarbleMat);
    khayfPortal.position.set(0, 5.9, 10.6);
    const khayfPortalTrim = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 8.2, 2.8)), goldMat);
    khayfPortalTrim.position.set(0, 4.5, 10.65);
    const khayfCourtyardCarpet = new THREE.Mesh(track(new THREE.BoxGeometry(38, 0.06, 11.5)), carpetMat);
    khayfCourtyardCarpet.position.set(0, 0.72, 16.8);
    khayfCourtyardCarpet.userData.noCameraOcclusion = true;
    khayfGroup.add(
      khayfPlinth,
      khayfHall,
      khayfWindows,
      khayfParapet,
      khayfPortal,
      khayfPortalTrim,
      khayfCourtyardCarpet
    );
    buildArcadeColonnade(khayfGroup, 7, 6.2, 8.8, 12.2, 1.4);

    const khayfDome = createSaudiRibbedDome(archCtx, 4.6, 5.0, { domeMat: greenDomeMat });
    khayfDome.position.set(0, 10.6, -1);
    khayfGroup.add(khayfDome);
    [-13, 13].forEach((dx) => {
      const subDome = createSaudiRibbedDome(archCtx, 2.7, 3.0, { domeMat });
      subDome.position.set(dx, 10.6, -1);
      khayfGroup.add(subDome);
    });
    [-21, 21].forEach((mx) => {
      khayfGroup.add(buildMinaret(mx, 13, 'small', 0.62));
    });
    const khayfSign = buildSignPost('مسجد الخيف — مِشعر منى', 'Masjid Al-Khayf • Mina Valley', '#065f46', 11, 3.4, 3.2);
    khayfSign.position.set(-22.5, 0, 22.0);
    khayfSign.rotation.y = 0.24;
    khayfGroup.add(khayfSign);

    // Zone B: Dedicated Mina Saudi Hady & Adahi Project Complex in its own separated Eastern Valley (x = 220, z = 16)
    const hadyGroup = new THREE.Group();
    hadyGroup.position.set(MASHAIR_SITE_COORDS.hadyX, 0, MASHAIR_SITE_COORDS.hadyZ);
    minaGroup.add(hadyGroup);

    const hadyFloor = new THREE.Mesh(track(new THREE.BoxGeometry(18, 0.36, 16)), whiteMarbleMat);
    hadyFloor.position.set(0, 0.18, 0.5);
    hadyFloor.userData.noCameraOcclusion = true;

    const hadyMainHall = new THREE.Mesh(track(new THREE.BoxGeometry(13.6, 6.2, 7.6)), stoneMat);
    hadyMainHall.position.set(0, 3.45, -2.6);
    const hadyWindows = new THREE.Mesh(track(new THREE.BoxGeometry(11.4, 2.4, 7.8)), mashrabiyaMat);
    hadyWindows.position.set(0, 4.1, -2.6);
    const hadyParapet = new THREE.Mesh(track(new THREE.BoxGeometry(14.4, 0.7, 8.4)), whiteMarbleMat);
    hadyParapet.position.set(0, 6.85, -2.6);
    const hadyEntranceFrame = new THREE.Mesh(track(new THREE.BoxGeometry(4.8, 5.4, 1.2)), whiteMarbleMat);
    hadyEntranceFrame.position.set(0, 3.05, 1.45);
    const hadyEntranceDoor = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 4.0, 1.35)), greenDomeMat);
    hadyEntranceDoor.position.set(0, 2.35, 1.5);
    const hadyEntranceArch = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 0.45, 1.45)), goldMat);
    hadyEntranceArch.position.set(0, 4.5, 1.5);

    const hadyDome = createSaudiRibbedDome(archCtx, 2.5, 2.7, { domeMat: greenDomeMat });
    hadyDome.position.set(0, 7.2, -2.6);

    const hadyFasciaTex = track(
      makeCanvasSignTexture(
        'مشروع المملكة للإفادة من الهدي والأضاحي',
        'Saudi Project for Utilization of Hady & Adahi',
        '#065f46',
        '#fbbf24',
        '#ffffff',
        maxAniso
      )
    );
    const hadyFasciaMat = track(
      new THREE.MeshStandardMaterial({ map: hadyFasciaTex, roughness: 0.4, metalness: 0.08 })
    );
    const hadyFasciaBoard = new THREE.Mesh(track(new THREE.BoxGeometry(11.6, 2.1, 0.28)), hadyFasciaMat);
    hadyFasciaBoard.position.set(0, 5.9, 1.6);

    hadyGroup.add(
      hadyFloor,
      hadyMainHall,
      hadyWindows,
      hadyParapet,
      hadyEntranceFrame,
      hadyEntranceDoor,
      hadyEntranceArch,
      hadyDome,
      hadyFasciaBoard
    );

    const hadyPillarGeo = track(new THREE.CylinderGeometry(0.24, 0.28, 4.8, 8));
    const hadyPillarCoords: Array<[number, number]> = [
      [-5.6, 2.8],
      [-2.4, 2.8],
      [2.4, 2.8],
      [5.6, 2.8],
    ];
    const hadyPillarInst = track(new THREE.InstancedMesh(hadyPillarGeo, whiteMarbleMat, hadyPillarCoords.length));
    hadyPillarCoords.forEach(([px, pz], idx) => {
      _tDummy.position.set(px, 2.7, pz);
      _tDummy.rotation.set(0, 0, 0);
      _tDummy.scale.set(1, 1, 1);
      _tDummy.updateMatrix();
      hadyPillarInst.setMatrixAt(idx, _tDummy.matrix);
    });
    hadyPillarInst.instanceMatrix.needsUpdate = true;
    hadyPillarInst.computeBoundingSphere();
    hadyGroup.add(hadyPillarInst);
    const hadyPorticoRoof = new THREE.Mesh(track(new THREE.BoxGeometry(12.8, 0.5, 2.8)), whiteMarbleMat);
    hadyPorticoRoof.position.set(0, 5.2, 2.2);
    hadyGroup.add(hadyPorticoRoof);

    const hadySign = buildSignPost(
      'مشروع المملكة للإفادة من الهدي والأضاحي',
      'Hady & Adahi Center • Mina',
      '#065f46',
      10.4,
      2.9,
      2.8
    );
    hadySign.position.set(-13.8, 0, 7.2);
    hadySign.rotation.y = 0.34;
    hadyGroup.add(hadySign);
    void woodFenceMat;
    void woolWhiteMat;

    // Zone C: Pilgrims' Barber Shop (محل حلاقة الحجاج - الحلق والتقصير) in Western Mina Valley (x = -220, z = -14)
    const barberShopGroup = new THREE.Group();
    barberShopGroup.position.set(MASHAIR_SITE_COORDS.halqX, 0.08, MASHAIR_SITE_COORDS.halqZ);
    minaGroup.add(barberShopGroup);
    minaBarberShopGroup = barberShopGroup;

    const barberWallGroup = new THREE.Group();
    const barberOverheadGroup = new THREE.Group();
    barberShopGroup.add(barberWallGroup, barberOverheadGroup);
    minaBarberOverheadGroup = barberOverheadGroup;

    const chromeMat = track(
      new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.16, metalness: 0.9 })
    );
    const darkGreenMarbleMat = track(
      new THREE.MeshStandardMaterial({ color: 0x1a382c, roughness: 0.28, metalness: 0.12 })
    );
    const barberSignTex = track(createBarberShopSignTexture(maxAniso, 'hajj'));
    const barberSignMat = track(
      new THREE.MeshStandardMaterial({
        map: barberSignTex,
        emissive: new THREE.Color(0x0b4433),
        emissiveMap: barberSignTex,
        emissiveIntensity: 0.55,
        roughness: 0.28,
        metalness: 0.12,
      })
    );
    const barberGlassMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xcbeafe,
        roughness: 0.08,
        metalness: 0.22,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const barberMirrorMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.05,
        metalness: 0.94,
      })
    );
    const barberChairMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x0f3d2e,
        roughness: 0.42,
        metalness: 0.14,
      })
    );
    const barberWoodMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x6b4a32,
        roughness: 0.56,
        metalness: 0.06,
      })
    );
    const barberLedMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: new THREE.Color(0xfef3c7),
        emissiveIntensity: 1.25,
        roughness: 0.15,
      })
    );
    const barberPoleAccentMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: new THREE.Color(0x059669),
        emissiveIntensity: 0.65,
        roughness: 0.25,
      })
    );

    const barberFloor = new THREE.Mesh(
      track(new THREE.BoxGeometry(10.8, 0.06, 7.8)),
      whiteMarbleMat
    );
    barberFloor.position.set(0, 0.03, 0);
    barberFloor.userData.noCameraOcclusion = true;
    const barberMat = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.2, 0.025, 1.5)),
      darkGreenMarbleMat
    );
    barberMat.position.set(0, 0.065, 3.6);
    barberMat.userData.noCameraOcclusion = true;
    barberShopGroup.add(barberFloor, barberMat);

    const bBackWall = new THREE.Mesh(track(new THREE.BoxGeometry(11.0, 4.6, 0.45)), stoneMat);
    bBackWall.position.set(0, 2.3, -3.9);
    const bSideWallL = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 4.6, 8.2)), stoneMat);
    bSideWallL.position.set(-5.35, 2.3, 0);
    const bSideWallR = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 4.6, 8.2)), stoneMat);
    bSideWallR.position.set(5.35, 2.3, 0);

    [-3.65, 3.65].forEach((fx) => {
      const kneeWall = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.95, 0.36)), stoneMat);
      kneeWall.position.set(fx, 0.475, 3.92);
      const outerPilaster = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.62, 4.6, 0.56)),
        whiteMarbleMat
      );
      outerPilaster.position.set(fx < 0 ? -5.25 : 5.25, 2.3, 3.95);
      const doorJamb = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.42, 3.55, 0.52)),
        whiteMarbleMat
      );
      doorJamb.position.set(fx < 0 ? -1.96 : 1.96, 1.775, 3.95);

      const glassPane = new THREE.Mesh(track(new THREE.BoxGeometry(2.9, 2.55, 0.08)), barberGlassMat);
      glassPane.position.set(fx, 2.22, 3.92);
      glassPane.userData.noCameraOcclusion = true;

      const glassTopFrame = new THREE.Mesh(track(new THREE.BoxGeometry(3.3, 0.14, 0.24)), bronzeMat);
      glassTopFrame.position.set(fx, 3.52, 3.92);

      barberWallGroup.add(kneeWall, outerPilaster, doorJamb, glassTopFrame);
      barberShopGroup.add(glassPane);
    });

    const bFascia = new THREE.Mesh(track(new THREE.BoxGeometry(11.1, 1.28, 0.52)), stoneMat);
    bFascia.position.set(0, 4.18, 3.95);
    const bCornice = new THREE.Mesh(track(new THREE.BoxGeometry(11.4, 0.24, 8.55)), goldMat);
    bCornice.position.set(0, 4.74, 0);
    const bSignBoard = new THREE.Mesh(track(new THREE.BoxGeometry(7.6, 1.22, 0.16)), barberSignMat);
    bSignBoard.position.set(0, 4.14, 4.24);
    const bSignFrame = new THREE.Mesh(track(new THREE.BoxGeometry(7.82, 1.38, 0.1)), goldMat);
    bSignFrame.position.set(0, 4.14, 4.18);

    [-1.72, 1.72].forEach((dx) => {
      const doorLeaf = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 3.15, 0.95)), barberGlassMat);
      doorLeaf.position.set(dx, 1.62, 3.48);
      doorLeaf.userData.noCameraOcclusion = true;
      const doorEdge = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 3.15, 0.1)), goldMat);
      doorEdge.position.set(dx, 1.62, 3.02);
      doorEdge.userData.noCameraOcclusion = true;
      barberShopGroup.add(doorLeaf, doorEdge);
    });

    [-2.22, 2.22].forEach((px) => {
      const poleMount = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.12, 0.14, 0.18, 12)),
        goldMat
      );
      poleMount.position.set(px, 1.25, 4.26);
      const poleCore = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.1, 0.1, 0.86, 12)),
        barberLedMat
      );
      poleCore.position.set(px, 1.75, 4.26);
      const poleBand1 = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 12)),
        barberPoleAccentMat
      );
      poleBand1.position.set(px, 1.56, 4.26);
      const poleBand2 = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 12)),
        barberPoleAccentMat
      );
      poleBand2.position.set(px, 1.94, 4.26);
      const poleCap = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.12, 0.14, 0.18, 12)),
        goldMat
      );
      poleCap.position.set(px, 2.25, 4.26);
      barberWallGroup.add(poleMount, poleCore, poleBand1, poleBand2, poleCap);
    });

    barberWallGroup.add(bBackWall, bSideWallL, bSideWallR, bFascia, bCornice, bSignBoard, bSignFrame);

    const bRoofSlab = new THREE.Mesh(track(new THREE.BoxGeometry(11.3, 0.36, 8.45)), stoneMat);
    bRoofSlab.position.set(0, 4.92, 0);
    const bParapet = new THREE.Mesh(track(new THREE.BoxGeometry(11.1, 0.65, 8.25)), stoneMat);
    bParapet.position.set(0, 5.38, 0);
    const bCeilPanel = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 0.08, 4.8)), barberLedMat);
    bCeilPanel.position.set(0, 4.7, -0.3);
    barberOverheadGroup.add(bRoofSlab, bParapet, bCeilPanel);

    const bWoodPanel = new THREE.Mesh(track(new THREE.BoxGeometry(9.8, 3.2, 0.14)), barberWoodMat);
    bWoodPanel.position.set(0, 1.66, -3.62);
    const bCounter = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.96, 0.72)), whiteMarbleMat);
    bCounter.position.set(0, 0.52, -3.15);
    const bCounterTop = new THREE.Mesh(track(new THREE.BoxGeometry(3.3, 0.08, 0.8)), darkGreenMarbleMat);
    bCounterTop.position.set(0, 1.02, -3.15);
    barberShopGroup.add(bWoodPanel, bCounter, bCounterTop);

    const addBarberStation = (sx: number, sz: number, rotY: number) => {
      const st = new THREE.Group();
      st.position.set(sx, 0.06, sz);
      st.rotation.y = rotY;

      const mHalo = new THREE.Mesh(track(new THREE.BoxGeometry(1.56, 1.88, 0.08)), barberLedMat);
      mHalo.position.set(0, 1.82, -1.05);
      const mGlass = new THREE.Mesh(track(new THREE.BoxGeometry(1.36, 1.66, 0.1)), barberMirrorMat);
      mGlass.position.set(0, 1.82, -1.03);
      const shelf = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.09, 0.42)), barberWoodMat);
      shelf.position.set(0, 0.86, -0.84);

      const cBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.38, 0.42, 0.08, 16)), chromeMat);
      cBase.position.set(0, 0.04, 0);
      const cStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.1, 0.42, 12)), chromeMat);
      cStem.position.set(0, 0.28, 0);
      const cSeat = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.16, 0.64)), barberChairMat);
      cSeat.position.set(0, 0.54, 0.04);
      const cBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.64, 0.72, 0.15)), barberChairMat);
      cBack.position.set(0, 0.92, -0.24);
      const cHeadrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.2, 0.12)), barberChairMat);
      cHeadrest.position.set(0, 1.38, -0.26);
      const cFoot = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.06, 0.28)), chromeMat);
      cFoot.position.set(0, 0.18, 0.48);

      st.add(mHalo, mGlass, shelf, cBase, cStem, cSeat, cBack, cHeadrest, cFoot);
      barberShopGroup.add(st);
    };
    addBarberStation(-3.9, -0.3, Math.PI / 2);
    addBarberStation(3.9, -0.3, -Math.PI / 2);
    addBarberStation(-3.2, -2.55, 0);

    const barberSpecs = [
      { bx: -2.65, bz: -1.15, yaw: 0.65, skinHex: 0xc68e6b, hairHex: 0x1b1512, shirtHex: 0xf8fafc, pantsHex: 0x1e293b, apronHex: 0x0f5132, facialHair: 'light_beard' as const },
      { bx: 2.65, bz: -1.15, yaw: -0.65, skinHex: 0xd8a378, hairHex: 0x241a14, shirtHex: 0xf1f5f9, pantsHex: 0x1e293b, apronHex: 0x0f5132, facialHair: 'mustache' as const },
    ];
    minaBarberRigs.length = 0;
    barberSpecs.forEach((b, bIdx) => {
      const bRig = createHeroCharacterRig(track, charTextures, emissiveGoldMat, {
        showIndicators: false,
        skinHex: b.skinHex,
        hairHex: b.hairHex,
        shirtHex: b.shirtHex,
        pantsHex: b.pantsHex,
        shoeHex: 0x111827,
        apronHex: b.apronHex,
        showApron: true,
        shadowGeo: crowdGeos.cShadowGeo,
        shadowMat: contactShadowMat,
      });
      bRig.setAppearance('man', false, false, true, {
        barefoot: false,
        maleOutfit: 'shirt_trousers',
        maleHeadgear: 'none',
        facialHair: b.facialHair,
        showApron: true,
      });
      bRig.root.visible = true;
      bRig.root.position.set(b.bx, 0.06, b.bz);
      bRig.root.rotation.y = b.yaw;
      barberShopGroup.add(bRig.root);
      minaBarberRigs.push({ rig: bRig, phaseOffset: bIdx * 1.8 });
    });

    const barberInteriorLight = new THREE.PointLight(0xfff1d6, 2.8, 22, 1.25);
    barberInteriorLight.position.set(MASHAIR_SITE_COORDS.halqX, 3.98, MASHAIR_SITE_COORDS.halqZ - 0.5);
    minaGroup.add(barberInteriorLight);
    minaBarberInteriorLight = barberInteriorLight;

    // Mina Avenue Palm Trees & Street Lamps (strictly outside walking avenues |dx| >= 8.2)
    buildPalmCluster(minaGroup, [
      [-11.5, -36],
      [11.5, -36],
      [-11.5, 0],
      [11.5, 0],
      [-11.5, 36],
      [11.5, 36],
      [-23.5, 34],
      [23.5, -34],
      [MASHAIR_SITE_COORDS.hadyX - 11.5, 30],
      [MASHAIR_SITE_COORDS.hadyX + 11.5, 30],
      [MASHAIR_SITE_COORDS.halqX - 11.5, 2],
      [MASHAIR_SITE_COORDS.halqX + 11.5, 2],
    ]);

    const minaLampCoords: Array<[number, number]> = [
      [-24, -22],
      [24, -22],
      [-24, 22],
      [24, 22],
      [-8.0, -34],
      [8.0, 34],
      [MASHAIR_SITE_COORDS.hadyX - 7.8, 28],
      [MASHAIR_SITE_COORDS.hadyX + 7.8, 28],
      [MASHAIR_SITE_COORDS.halqX - 7.8, 4],
      [MASHAIR_SITE_COORDS.halqX + 7.8, 4],
    ];
    const minaLampPoleInst = track(new THREE.InstancedMesh(lampPoleGeo, darkMarbleMat, minaLampCoords.length));
    const minaLampHeadInst = track(new THREE.InstancedMesh(lampHeadGeo, lampGlowMat, minaLampCoords.length));
    minaLampCoords.forEach(([lx, lz], idx) => {
      _tDummy.position.set(lx, 3.1, lz);
      _tDummy.rotation.set(0, 0, 0);
      _tDummy.scale.set(1, 1, 1);
      _tDummy.updateMatrix();
      minaLampPoleInst.setMatrixAt(idx, _tDummy.matrix);
      _tDummy.position.set(lx, 6.4, lz);
      _tDummy.updateMatrix();
      minaLampHeadInst.setMatrixAt(idx, _tDummy.matrix);
    });
    [minaLampPoleInst, minaLampHeadInst].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      minaGroup.add(im);
    });
    minaWarmLight = new THREE.PointLight(0xfde68a, 1.5, 140, 1.1);
    minaWarmLight.position.set(0, 14, -46);
    minaGroup.add(minaWarmLight);

    // Mountain Ridges dividing Central Mina Valley, East Hady Valley (x=220), and West Halq Valley (x=-220)
    buildMountainRange(minaGroup, [
      // Central Mina perimeter + East/West visual divider spurs at x = ±108
      { x: -108, z: -85, rx: 46, rz: 54, h: 74 },
      { x: -108, z: -20, rx: 48, rz: 58, h: 82 },
      { x: -108, z: 45, rx: 46, rz: 56, h: 76 },
      { x: -108, z: 108, rx: 48, rz: 52, h: 66 },
      { x: 108, z: -85, rx: 46, rz: 54, h: 74 },
      { x: 108, z: -15, rx: 48, rz: 58, h: 84 },
      { x: 108, z: 50, rx: 46, rz: 56, h: 76 },
      { x: 108, z: 110, rx: 48, rz: 52, h: 66 },
      { x: -58, z: -136, rx: 58, rz: 44, h: 68 },
      { x: 0, z: -142, rx: 66, rz: 46, h: 74 },
      { x: 58, z: -136, rx: 58, rz: 44, h: 68 },
      { x: -58, z: 136, rx: 58, rz: 46, h: 62 },
      { x: 0, z: 142, rx: 64, rz: 48, h: 68 },
      { x: 58, z: 136, rx: 58, rz: 46, h: 62 },
      // East Hady Valley framing mountains
      { x: 220, z: -72, rx: 64, rz: 48, h: 72 },
      { x: 295, z: -28, rx: 52, rz: 58, h: 74 },
      { x: 300, z: 42, rx: 52, rz: 58, h: 70 },
      { x: 220, z: 115, rx: 68, rz: 48, h: 64 },
      // West Halq Valley framing mountains
      { x: -220, z: -96, rx: 64, rz: 48, h: 72 },
      { x: -298, z: -42, rx: 52, rz: 58, h: 74 },
      { x: -296, z: 28, rx: 52, rz: 58, h: 70 },
      { x: -220, z: 96, rx: 66, rz: 48, h: 64 },
    ]);

    const minaCrowdSeeds: MashairCrowdSeed[] = [];
    // Calm pilgrims on side avenues (strictly outside x=0 central avenue & no repetitive circular walking loops)
    for (let i = 0; i < 40; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lane = i % 4 < 2 ? side * 28 : side * 12.5;
      const zPos = -34 + ((i * 7.8) % 80);
      if (Math.abs(lane) < 6.0) continue;
      minaCrowdSeeds.push({
        x: lane + side * (0.8 + (i % 3) * 0.65),
        y: 0.08,
        z: zPos,
        yaw: i % 3 === 0 ? Math.PI : 0,
        isFemale: i % 3 === 2,
        phase: i * 0.7,
        walkRadius: 0,
      });
    }
    // Worshippers inside Masjid Al-Khayf courtyard carpet (Stage 9):
    // Each spot alternates 2 distinct worshippers who arrive, pray 2 full Rak'ahs, stand up, depart, and are replaced continuously.
    const minaKhayfGroundY = (x: number, z: number): number => {
      const stepUpPlinth =
        THREE.MathUtils.smoothstep(-z, 53.4, 54.4) *
        THREE.MathUtils.smoothstep(28.2 - Math.abs(x), 0, 0.8);
      const stepOnCarpet =
        THREE.MathUtils.smoothstep(-z, 55.1, 55.7) *
        THREE.MathUtils.smoothstep(19.2 - Math.abs(x), 0, 0.5);
      return 0.08 + stepUpPlinth * 0.62 + stepOnCarpet * 0.05;
    };
    const minaIsOnCarpet = (x: number, z: number): boolean =>
      (Math.abs(x) <= 19.6 && z <= -54.8 && z >= -67.6) ||
      (Math.abs(x) <= 26.0 && z <= -66.0 && z >= -96.0) ||
      (Math.abs(Math.abs(x) - 22.2) <= 1.9 &&
        (Math.abs(z + 18) <= 3.0 || Math.abs(z - 22) <= 3.0));

    const minaIsInsidePerimeter = (x: number, z: number): boolean =>
      Math.abs(x) <= 58 && z >= -98 && z <= 64;

    let minaSpotIdx = 0;
    const minaRowZs = [-62.8, -59.5];
    const minaColXs = [-13, -9.5, -6, 6, 9.5, 13];
    for (let r = 0; r < minaRowZs.length; r++) {
      const kz = minaRowZs[r];
      const isBackRow = r === 0;
      for (let c = 0; c < minaColXs.length; c++) {
        const kx = minaColXs[c];
        const side = kx < 0 ? -1 : 1;
        const laneX = kx + side * 1.65;
        const spotId = minaSpotIdx++;
        const exitsGate = (spotId * 7 + 3) % 10 >= 8;
        const prayDuration = 21.8 + ((spotId * 3) % 5) * 0.65;

        if (!exitsGate) {
          // 80% Continuous Worshippers: never leave or vanish; transition smoothly Pray -> Seated Dhikr -> Stand -> Pray Loop
          const dhikrDuration = 10.5 + (spotId % 4) * 2.2;
          const standUpSec = 0.9;
          const pauseBeforeNextSec = 0.65;
          const cycleDuration = prayDuration + dhikrDuration + standUpSec + pauseBeforeNextSec;
          const offset0 = ((spotId * 0.381966 + 0.11) % 1) * cycleDuration;
          minaCrowdSeeds.push({
            x: kx,
            y: 0.75,
            z: kz,
            yaw: Math.PI,
            isFemale: false,
            onCarpet: true,
            phase: ((spotId * 0.37) % 1) * Math.PI * 2,
            cullGroupId: 1000 + spotId,
            prayerCycle: {
              cycleDuration,
              timeOffset: offset0,
              prayDuration,
              dhikrDuration,
              standUpSec,
              stayContinuous: true,
              arriveWaypoints: [[kx, kz]],
              departWaypoints: [[kx, kz]],
              arriveWalkSec: 0,
              departWalkSec: 0,
              groundY: minaKhayfGroundY,
              isBarefootAt: minaIsOnCarpet,
            },
          });
        } else {
          // 20% Exiting Worshippers: arrive strictly from distant outer avenue edge, pray, dhikr, stand smoothly, walk all the way past exterior perimeter
          const arriveWaypoints: Array<[number, number]> = isBackRow
            ? [
                [side * 28.0, 74.0],
                [side * 28.0, 20.0],
                [side * 26.2, -39.5],
                [laneX, -52.2],
                [laneX, -60.5],
                [kx, kz],
              ]
            : [
                [side * 28.0, 74.0],
                [side * 28.0, 20.0],
                [side * 26.2, -39.5],
                [kx + side * 1.35, -52.2],
                [kx, kz],
              ];
          const departWaypoints: Array<[number, number]> = isBackRow
            ? [
                [kx, kz],
                [laneX, -61.5],
                [laneX, -56.8],
                [laneX, -51.5],
                [side * 26.2, -42.5],
                [side * 28.0, -18.0],
                [side * 28.0, 22.0],
                [side * 28.0, 74.0],
              ]
            : [
                [kx, kz],
                [kx + side * 1.35, -51.5],
                [side * 26.2, -42.5],
                [side * 28.0, -18.0],
                [side * 28.0, 22.0],
                [side * 28.0, 74.0],
              ];
          const dhikrDuration = 3.2;
          const standUpSec = 0.9;
          const arriveWalkSec = 42.0;
          const departWalkSec = 44.0;
          const halfCycle = Math.ceil(arriveWalkSec + 0.8 + prayDuration + dhikrDuration + standUpSec + 0.8 + 14.0);
          const cycleDuration = halfCycle * 2;
          const offset0 = arriveWalkSec + 0.8 + ((spotId * 0.381966) % 1) * (prayDuration * 0.45);
          const cullGroupId = 1000 + spotId;

          for (let slot = 0; slot < 2; slot++) {
            minaCrowdSeeds.push({
              x: kx,
              y: 0.75,
              z: kz,
              yaw: Math.PI,
              isFemale: false,
              onCarpet: true,
              phase: ((spotId * 0.37 + slot * 0.53) % 1) * Math.PI * 2,
              cullGroupId,
              prayerCycle: {
                cycleDuration,
                timeOffset: (offset0 + slot * halfCycle) % cycleDuration,
                prayDuration,
                dhikrDuration,
                standUpSec,
                walkSpeed: 1.5,
                arriveWaypoints,
                departWaypoints,
                arriveWalkSec,
                departWalkSec,
                groundY: minaKhayfGroundY,
                isBarefootAt: minaIsOnCarpet,
                isInsidePerimeter: minaIsInsidePerimeter,
              },
            });
          }
        }
      }
    }

    // Seated pilgrims in Masjid Al-Khayf courtyard flanks engaged in Dua & Tasbeeh
    // (strictly clear of praying columns |x|<=13 and exiting aisle laneX=±14.65; carpet spans |x|<=19.0, z∈[-66.95,-55.45])
    const khayfFlankRestSeeds: MashairCrowdSeed[] = [
      { x: -17.35, y: 0.75, z: -64.6, yaw: Math.PI, isFemale: false, onCarpet: true, phase: 0.4, posture: 'sit', sitStyle: 'cross_legged', sitActivity: 'dua' },
      { x: -17.35, y: 0.75, z: -60.2, yaw: Math.PI * 0.92, isFemale: false, onCarpet: true, phase: 1.9, posture: 'sit', sitStyle: 'cross_legged', sitActivity: 'tasbeeh' },
      { x: -17.35, y: 0.75, z: -57.3, yaw: Math.PI * 1.06, isFemale: false, onCarpet: true, phase: 3.1, posture: 'sit', sitStyle: 'knees_bent', sitActivity: 'dua' },
      { x: 17.35, y: 0.75, z: -64.4, yaw: Math.PI, isFemale: false, onCarpet: true, phase: 4.5, posture: 'sit', sitStyle: 'knees_bent', sitActivity: 'tasbeeh' },
      { x: 17.35, y: 0.75, z: -60.0, yaw: Math.PI * 1.08, isFemale: false, onCarpet: true, phase: 2.3, posture: 'sit', sitStyle: 'cross_legged', sitActivity: 'dua' },
      { x: 17.35, y: 0.75, z: -57.2, yaw: Math.PI * 0.94, isFemale: false, onCarpet: true, phase: 5.2, posture: 'sit', sitStyle: 'cross_legged', sitActivity: 'tasbeeh' },
    ];
    for (let k = 0; k < khayfFlankRestSeeds.length; k++) {
      minaCrowdSeeds.push(khayfFlankRestSeeds[k]);
    }

    // Shaded tent-side dhikr & dua mats in Central Mina camp valley (between tents |x|<=19.6 and sub-avenue |x|=28)
    const minaTentMatCoords: Array<[number, number]> = [
      [-22.2, -18],
      [22.2, -18],
      [-22.2, 22],
      [22.2, 22],
    ];
    const minaTentMatGeo = track(new THREE.BoxGeometry(3.2, 0.04, 5.4));
    const minaTentMatInst = track(new THREE.InstancedMesh(minaTentMatGeo, carpetMat, minaTentMatCoords.length));
    minaTentMatInst.userData.noCameraOcclusion = true;
    minaTentMatCoords.forEach(([mx, mz], idx) => {
      _tDummy.position.set(mx, 0.10, mz);
      _tDummy.rotation.set(0, 0, 0);
      _tDummy.scale.set(1, 1, 1);
      _tDummy.updateMatrix();
      minaTentMatInst.setMatrixAt(idx, _tDummy.matrix);
      const faceCenter = mx < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      minaCrowdSeeds.push(
        {
          x: mx,
          y: 0.12,
          z: mz - 1.35,
          yaw: faceCenter,
          isFemale: idx === 2,
          onCarpet: true,
          phase: idx * 1.7 + 0.5,
          posture: 'sit',
          sitStyle: idx % 2 === 0 ? 'knees_bent' : 'cross_legged',
          sitActivity: idx % 2 === 0 ? 'dua' : 'tasbeeh',
        },
        {
          x: mx,
          y: 0.12,
          z: mz + 1.45,
          yaw: faceCenter,
          isFemale: idx === 2,
          onCarpet: true,
          phase: idx * 2.1 + 1.2,
          posture: 'sit',
          sitStyle: idx % 2 === 0 ? 'cross_legged' : 'knees_bent',
          sitActivity: idx % 3 === 0 ? 'tasbeeh' : 'dua',
        }
      );
    });
    minaTentMatInst.instanceMatrix.needsUpdate = true;
    minaTentMatInst.computeBoundingSphere();
    minaGroup.add(minaTentMatInst);

    minaCrowd = createStaticOrGentleCrowd(minaGroup, minaCrowdSeeds, false);
  }; // end buildMinaSite

  // =========================================================================
  // SITE 2: مِشعر عرفات (ARAFAT PLAIN + JABAL AL-RAHMAH + MASJID NAMIRAH + BOUNDARY)
  // =========================================================================
  const buildArafatSite = () => {
  const arafatFloor = new THREE.Mesh(track(new THREE.CircleGeometry(1100, 64)), desertFloorMat);
  arafatFloor.rotation.x = -Math.PI / 2;
  arafatFloor.userData.noCameraOcclusion = true;
  arafatGroup.add(arafatFloor);

  // Jabal al-Rahmah (جبل الرحمة) — Sculpted Granite Rock Formation + Stone Stairway + Handrails + Obelisk
  const jabalGroup = new THREE.Group();
  jabalGroup.position.set(14, 0, -14);
  arafatGroup.add(jabalGroup);

  const boulderGeo = track(new THREE.DodecahedronGeometry(1, 1));
  const boulderSeeds: Array<[number, number, number, number, number, number]> = [];
  for (let ring = 0; ring < 3; ring++) {
    const rad = ring === 0 ? 28 : ring === 1 ? 19 : 11;
    const yBase = ring === 0 ? 3.8 : ring === 1 ? 11.2 : 17.5;
    const count = ring === 0 ? 18 : ring === 1 ? 14 : 9;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + ring * 0.35;
      // Leave front (+Z) stairway opening clear
      if (Math.sin(ang) > 0.78 && Math.abs(Math.cos(ang)) < 0.34) continue;
      boulderSeeds.push([
        Math.cos(ang) * rad,
        yBase,
        Math.sin(ang) * rad,
        5.5 - ring * 1.1 + (i % 3) * 0.9,
        4.6 - ring * 0.6 + (i % 2) * 1.2,
        5.2 - ring * 0.9,
      ]);
    }
  }
  const boulderInst = track(new THREE.InstancedMesh(boulderGeo, mountainMat, boulderSeeds.length));
  boulderSeeds.forEach(([bx, by, bz, sx, sy, sz], idx) => {
    _tDummy.position.set(bx, by, bz);
    _tDummy.rotation.set(idx * 0.3, idx * 0.9, idx * 0.2);
    _tDummy.scale.set(sx, sy, sz);
    _tDummy.updateMatrix();
    boulderInst.setMatrixAt(idx, _tDummy.matrix);
  });
  boulderInst.instanceMatrix.needsUpdate = true;
  boulderInst.computeBoundingSphere();
  jabalGroup.add(boulderInst);

  const hillTier1 = new THREE.Mesh(track(new THREE.CylinderGeometry(23, 33, 9.5, 11)), mountainMat);
  hillTier1.position.y = 4.75;
  const hillTier2 = new THREE.Mesh(track(new THREE.CylinderGeometry(13.5, 22, 8.5, 10)), mountainMat);
  hillTier2.position.y = 13.5;
  const hillSummit = new THREE.Mesh(track(new THREE.CylinderGeometry(7.2, 12.5, 5.2, 9)), mountainMat);
  hillSummit.position.y = 20.1;
  const summitPlaza = new THREE.Mesh(track(new THREE.CylinderGeometry(7.2, 7.6, 0.55, 14)), whiteMarbleMat);
  summitPlaza.position.y = 22.8;
  // Stepped pedestal & iconic white obelisk pillar (شاخصة جبل الرحمة البيضاء)
  const obeliskBase = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.9, 2.8)), whiteMarbleMat);
  obeliskBase.position.y = 23.4;
  const rahmahPillar = new THREE.Mesh(track(new THREE.BoxGeometry(1.45, 7.6, 1.45)), whiteMarbleMat);
  rahmahPillar.position.y = 27.6;
  const rahmahBand = new THREE.Mesh(track(new THREE.BoxGeometry(1.58, 0.35, 1.58)), goldMat);
  rahmahBand.position.y = 29.8;
  const rahmahCap = new THREE.Mesh(track(new THREE.ConeGeometry(1.15, 1.6, 4)), whiteMarbleMat);
  rahmahCap.rotation.y = Math.PI / 4;
  rahmahCap.position.y = 32.1;

  // Stone stairway + handrails ascending the front (+Z) face of Jabal al-Rahmah (InstancedMesh batched)
  const jabalStepGeo = track(new THREE.BoxGeometry(4.6, 0.7, 1.75));
  const railPostGeo = track(new THREE.CylinderGeometry(0.1, 0.1, 1.2, 6));
  const jabalStepInst = track(new THREE.InstancedMesh(jabalStepGeo, warmGraniteMat, 14));
  const jabalPostInst = track(new THREE.InstancedMesh(railPostGeo, whiteMarbleMat, 14));
  let postIdx = 0;
  for (let s = 0; s < 14; s++) {
    const sy = 0.6 + s * 1.55;
    const sz = 29.5 - s * 1.65;
    _tDummy.position.set(0, sy, sz);
    _tDummy.rotation.set(0, 0, 0);
    _tDummy.scale.set(1, 1, 1);
    _tDummy.updateMatrix();
    jabalStepInst.setMatrixAt(s, _tDummy.matrix);
    if (s % 2 === 0) {
      [-2.15, 2.15].forEach((rx) => {
        _tDummy.position.set(rx, sy + 0.85, sz);
        _tDummy.updateMatrix();
        jabalPostInst.setMatrixAt(postIdx++, _tDummy.matrix);
      });
    }
  }
  [jabalStepInst, jabalPostInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    jabalGroup.add(im);
  });
  jabalGroup.add(
    hillTier1,
    hillTier2,
    hillSummit,
    summitPlaza,
    obeliskBase,
    rahmahPillar,
    rahmahBand,
    rahmahCap
  );

  const jabalSign = buildSignPost('جبل الرحمة — عرفات', 'Jabal al-Rahmah • Plain of Arafat', '#0f766e', 10, 3.2, 3.0);
  jabalSign.position.set(27, 0, 18);
  jabalSign.rotation.y = -0.25;
  arafatGroup.add(jabalSign);

  // Masjid Namirah (مسجد نمرة) on the western edge of Arafat with Full Pointed-Arch Arcade
  const namirahGroup = new THREE.Group();
  namirahGroup.position.set(-76, 0, 6);
  namirahGroup.rotation.y = Math.PI / 2;
  arafatGroup.add(namirahGroup);

  const namirahPlinth = new THREE.Mesh(track(new THREE.BoxGeometry(68, 0.8, 42)), whiteMarbleMat);
  namirahPlinth.position.set(0, 0.4, 2);
  namirahPlinth.userData.noCameraOcclusion = true;
  const namirahHall = new THREE.Mesh(track(new THREE.BoxGeometry(58, 11.0, 26)), stoneMat);
  namirahHall.position.set(0, 6.2, -2);
  const namirahWindows = new THREE.Mesh(track(new THREE.BoxGeometry(52, 4.6, 26.3)), mashrabiyaMat);
  namirahWindows.position.set(0, 6.8, -2);
  const namirahRoofTrim = new THREE.Mesh(track(new THREE.BoxGeometry(59.4, 1.2, 27.4)), whiteMarbleMat);
  namirahRoofTrim.position.set(0, 12.1, -2);
  const namirahPortal = new THREE.Mesh(track(new THREE.BoxGeometry(10.5, 13.0, 2.8)), whiteMarbleMat);
  namirahPortal.position.set(0, 6.8, 11.6);
  const namirahCourtyardCarpet = new THREE.Mesh(track(new THREE.BoxGeometry(48, 0.06, 9.5)), carpetMat);
  namirahCourtyardCarpet.position.set(0, 0.82, 16.5);
  namirahCourtyardCarpet.userData.noCameraOcclusion = true;
  namirahGroup.add(
    namirahPlinth,
    namirahHall,
    namirahWindows,
    namirahRoofTrim,
    namirahPortal,
    namirahCourtyardCarpet
  );
  buildArcadeColonnade(namirahGroup, 9, 6.0, 9.5, 13.2, 1.5);

  const namirahCenterDome = createSaudiRibbedDome(archCtx, 5.4, 5.8, { domeMat });
  namirahCenterDome.position.set(0, 12.6, -2);
  namirahGroup.add(namirahCenterDome);
  [-16, 16].forEach((dx) => {
    const d = createSaudiRibbedDome(archCtx, 3.4, 3.6, { domeMat });
    d.position.set(dx, 12.6, -2);
    namirahGroup.add(d);
  });
  [-26, 26].forEach((mx) => {
    namirahGroup.add(buildMinaret(mx, 15, 'classic', 0.85));
    namirahGroup.add(buildMinaret(mx * 0.65, -14, 'small', 0.85));
  });

  const namirahSign = buildSignPost('مسجد نمرة — حدود عرفات', 'Masjid Namirah • Arafat Boundary', '#047857', 11, 3.4, 3.2);
  namirahSign.position.set(-44, 0, 26);
  arafatGroup.add(namirahSign);

  // Arafat Boundary Pillars (أعلام حدود عرفات الصفراء والبيضاء — InstancedMesh batched)
  const boundaryCoords: Array<[number, number]> = [
    [-46, 48],
    [-46, -34],
    [64, -44],
    [64, 48],
  ];
  const bBaseGeo = track(new THREE.BoxGeometry(1.6, 1.2, 1.6));
  const bShaftGeo = track(new THREE.BoxGeometry(1.0, 5.4, 1.0));
  const bTopGeo = track(new THREE.ConeGeometry(0.85, 1.4, 4));
  bTopGeo.rotateY(Math.PI / 4);
  const bBaseInst = track(new THREE.InstancedMesh(bBaseGeo, whiteMarbleMat, boundaryCoords.length));
  const bShaftInst = track(new THREE.InstancedMesh(bShaftGeo, yellowPaintMat, boundaryCoords.length));
  const bTopInst = track(new THREE.InstancedMesh(bTopGeo, whiteMarbleMat, boundaryCoords.length));
  boundaryCoords.forEach(([bx, bz], idx) => {
    _tDummy.rotation.set(0, 0, 0);
    _tDummy.scale.set(1, 1, 1);
    _tDummy.position.set(bx, 0.6, bz);
    _tDummy.updateMatrix();
    bBaseInst.setMatrixAt(idx, _tDummy.matrix);
    _tDummy.position.set(bx, 3.9, bz);
    _tDummy.updateMatrix();
    bShaftInst.setMatrixAt(idx, _tDummy.matrix);
    _tDummy.position.set(bx, 7.3, bz);
    _tDummy.updateMatrix();
    bTopInst.setMatrixAt(idx, _tDummy.matrix);
  });
  [bBaseInst, bShaftInst, bTopInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    arafatGroup.add(im);
  });

  // Arafat Neem Trees & Palm Oasis (kept clear of hero Wuquf walk path & camera corridor)
  const treeCoords: Array<[number, number]> = [
    [-26, 36],
    [-18, 50],
    [16, 52],
    [34, 36],
    [46, 18],
    [-34, -22],
    [-16, -38],
    [38, -42],
    [54, -18],
    [60, 12],
    [-40, 48],
    [22, 58],
  ];
  const trunkGeo = track(new THREE.CylinderGeometry(0.28, 0.42, 3.2, 7));
  const canopyGeo = track(new THREE.SphereGeometry(2.6, 9, 8));
  const trunkInst = track(new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length));
  const canopyInst = track(new THREE.InstancedMesh(canopyGeo, foliageMat, treeCoords.length));
  treeCoords.forEach(([tx, tz], idx) => {
    _tDummy.position.set(tx, 1.6, tz);
    _tDummy.rotation.set(0, idx * 0.8, 0);
    _tDummy.scale.set(1, 1, 1);
    _tDummy.updateMatrix();
    trunkInst.setMatrixAt(idx, _tDummy.matrix);

    _tDummy.position.set(tx, 4.2, tz);
    _tDummy.scale.set(1.15, 0.78, 1.15);
    _tDummy.updateMatrix();
    canopyInst.setMatrixAt(idx, _tDummy.matrix);
  });
  [trunkInst, canopyInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    arafatGroup.add(im);
  });
  buildPalmCluster(arafatGroup, [
    [-28, 14],
    [-28, 28],
    [40, 26],
    [42, -6],
  ]);

  // Arafat pilgrim shade tents
  const arafatTentCoords: Array<[number, number]> = [];
  for (let gx = -32; gx <= 72; gx += 16) {
    for (let gz = 54; gz <= 84; gz += 15) {
      arafatTentCoords.push([gx, gz]);
    }
  }
  const aTentBase = track(new THREE.InstancedMesh(tentBaseGeo, tentMat, arafatTentCoords.length));
  const aTentRoof = track(new THREE.InstancedMesh(tentRoofGeo, tentMat, arafatTentCoords.length));
  arafatTentCoords.forEach(([tx, tz], i) => {
    _tDummy.position.set(tx, 1.35, tz);
    _tDummy.rotation.set(0, 0, 0);
    _tDummy.scale.set(1.1, 0.95, 1.1);
    _tDummy.updateMatrix();
    aTentBase.setMatrixAt(i, _tDummy.matrix);
    _tDummy.position.set(tx, 4.1, tz);
    _tDummy.updateMatrix();
    aTentRoof.setMatrixAt(i, _tDummy.matrix);
  });
  [aTentBase, aTentRoof].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    arafatGroup.add(im);
  });

  // Full 360° distant Arafat mountains
  buildMountainRange(arafatGroup, [
    { x: -145, z: -115, rx: 56, rz: 54, h: 68 },
    { x: -152, z: -40, rx: 52, rz: 58, h: 62 },
    { x: -145, z: 50, rx: 54, rz: 58, h: 60 },
    { x: -135, z: 125, rx: 56, rz: 50, h: 58 },
    { x: -60, z: -138, rx: 64, rz: 48, h: 72 },
    { x: 25, z: -140, rx: 68, rz: 50, h: 76 },
    { x: 112, z: -115, rx: 58, rz: 52, h: 70 },
    { x: 148, z: -32, rx: 56, rz: 60, h: 68 },
    { x: 144, z: 58, rx: 52, rz: 56, h: 62 },
    { x: 118, z: 132, rx: 54, rz: 48, h: 58 },
    { x: 30, z: 148, rx: 66, rz: 48, h: 56 },
    { x: -55, z: 145, rx: 62, rz: 48, h: 54 },
  ]);

  const arafatCrowdSeeds: MashairCrowdSeed[] = [];
  for (let i = 0; i < 64; i++) {
    const angle = (i / 64) * Math.PI * 2;
    const rad = 33 + (i % 4) * 6.5;
    const cx = 14 + Math.cos(angle) * rad;
    const cz = -14 + Math.sin(angle) * rad;
    // Keep hero's walk path (-14,36)->(-5,30) and foreground camera corridor clear
    if (cx >= -19 && cx <= 5 && cz >= 22 && cz <= 44) continue;
    arafatCrowdSeeds.push({
      x: cx,
      y: 0,
      z: cz,
      yaw: Math.atan2(-76 - cx, 6 - cz),
      isFemale: i % 3 === 1,
      raisingHands: true,
      phase: (i * 0.37) % 1,
    });
  }
  arafatCrowd = createStaticOrGentleCrowd(arafatGroup, arafatCrowdSeeds);
  }; // end buildArafatSite

  // =========================================================================
  // SITE 3: مِشعر مزدلفة (MUZDALIFAH NIGHT VALLEY + CRESCENT MOON + PEBBLES)
  // =========================================================================
  const buildMuzdalifahSite = () => {
  const muzFloor = new THREE.Mesh(track(new THREE.CircleGeometry(1100, 64)), muzdalifahFloorMat);
  muzFloor.rotation.x = -Math.PI / 2;
  muzFloor.userData.noCameraOcclusion = true;
  muzdalifahGroup.add(muzFloor);

  // Masjid Al-Mash'ar Al-Haram (مسجد المشعر الحرام) set cleanly behind spacious prayer mat courtyard
  const masharHaramGroup = new THREE.Group();
  masharHaramGroup.position.set(0, 0, -46);
  muzdalifahGroup.add(masharHaramGroup);

  const mhPlinth = new THREE.Mesh(track(new THREE.BoxGeometry(56, 0.7, 34)), whiteMarbleMat);
  mhPlinth.position.set(0, 0.35, 2);
  mhPlinth.userData.noCameraOcclusion = true;
  const mhHall = new THREE.Mesh(track(new THREE.BoxGeometry(46, 9.0, 20)), whiteMarbleMat);
  mhHall.position.set(0, 5.0, -1);
  const mhWindows = new THREE.Mesh(track(new THREE.BoxGeometry(40, 4.0, 20.3)), mashrabiyaMat);
  mhWindows.position.set(0, 5.2, -1);
  const mhTrim = new THREE.Mesh(track(new THREE.BoxGeometry(47.4, 1.1, 21.4)), goldMat);
  mhTrim.position.set(0, 9.8, -1);
  const mhPortal = new THREE.Mesh(track(new THREE.BoxGeometry(8.8, 10.6, 2.4)), whiteMarbleMat);
  mhPortal.position.set(0, 5.5, 9.8);
  masharHaramGroup.add(mhPlinth, mhHall, mhWindows, mhTrim, mhPortal);
  buildArcadeColonnade(masharHaramGroup, 7, 6.2, 8.2, 11.4, 1.4);

  const mhDome = createSaudiRibbedDome(archCtx, 4.6, 5.0, { domeMat });
  mhDome.position.set(0, 10.2, -1);
  masharHaramGroup.add(mhDome);
  [-18, 18].forEach((mx) => {
    masharHaramGroup.add(buildMinaret(mx, 11, 'classic', 0.72));
  });
  mhLight = new THREE.PointLight(0xfde68a, 3.0, 110, 1.1);
  mhLight.position.set(0, 14, 14);
  masharHaramGroup.add(mhLight);

  const mhSign = buildSignPost('مسجد المشعر الحرام — مزدلفة', 'Masjid Al-Mash‘ar Al-Haram • Muzdalifah', '#1e293b', 11, 3.4, 3.0);
  mhSign.position.set(-20.5, 0, 19);
  mhSign.rotation.y = 0.25;
  masharHaramGroup.add(mhSign);

  // Muzdalifah Lantern Poles & Prayer Carpets (InstancedMesh batched)
  const muzLampCoords: Array<[number, number]> = [
    [-18, -4],
    [18, -4],
    [-18, 18],
    [18, 18],
  ];
  const mLampPoleInst = track(new THREE.InstancedMesh(lampPoleGeo, darkMarbleMat, muzLampCoords.length));
  const mLampHeadInst = track(new THREE.InstancedMesh(lampHeadGeo, lampGlowMat, muzLampCoords.length));
  muzLampCoords.forEach(([lx, lz], idx) => {
    _tDummy.rotation.set(0, 0, 0);
    _tDummy.scale.set(1, 1, 1);
    _tDummy.position.set(lx, 3.1, lz);
    _tDummy.updateMatrix();
    mLampPoleInst.setMatrixAt(idx, _tDummy.matrix);
    _tDummy.position.set(lx, 6.4, lz);
    _tDummy.updateMatrix();
    mLampHeadInst.setMatrixAt(idx, _tDummy.matrix);
  });
  [mLampPoleInst, mLampHeadInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    muzdalifahGroup.add(im);
  });

  const muzRestCarpetPositions: Array<[number, number]> = [
    [-13.0, 20.2],
    [-6.5, 20.2],
    [13.0, 15.0],
    [13.0, 20.4],
  ];
  const allMuzCarpetPositions: Array<[number, number]> = [
    ...carpetPositions,
    ...muzRestCarpetPositions,
  ];
  const muzCarpetGeo = track(new THREE.BoxGeometry(5.6, 0.05, 3.8));
  const muzCarpetInst = track(new THREE.InstancedMesh(muzCarpetGeo, carpetMat, allMuzCarpetPositions.length));
  muzCarpetInst.userData.noCameraOcclusion = true;
  allMuzCarpetPositions.forEach(([cx, cz], idx) => {
    _tDummy.position.set(cx, 0.03, cz);
    _tDummy.rotation.set(0, 0, 0);
    _tDummy.scale.set(1, 1, 1);
    _tDummy.updateMatrix();
    muzCarpetInst.setMatrixAt(idx, _tDummy.matrix);
  });
  muzCarpetInst.instanceMatrix.needsUpdate = true;
  muzCarpetInst.computeBoundingSphere();
  muzdalifahGroup.add(muzCarpetInst);

  // Interactive Pebble-Collection Spot in Muzdalifah (x = 3.2, z = 14)
  const pebbleSpotGroup = new THREE.Group();
  pebbleSpotGroup.position.set(3.2, 0.03, 14.0);
  muzdalifahGroup.add(pebbleSpotGroup);

  const pebbleRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    })
  );
  pebbleRing = new THREE.Mesh(track(new THREE.RingGeometry(1.5, 1.85, 28)), pebbleRingMat);
  pebbleRing.rotation.x = -Math.PI / 2;
  pebbleRing.position.y = 0.03;
  pebbleRing.visible = false;
  pebbleRing.userData.noCameraOcclusion = true;
  pebbleSpotGroup.add(pebbleRing);

  const pebbleGlowLight = new THREE.PointLight(0xfbbf24, 1.8, 16, 1.4);
  pebbleGlowLight.position.set(0, 1.4, 0);
  pebbleSpotGroup.add(pebbleGlowLight);

  const singlePebbleGeo = track(new THREE.DodecahedronGeometry(0.032, 0));
  const pebbleMat = track(
    new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.78, metalness: 0.08 })
  );
  const pebbleClusterInst = track(new THREE.InstancedMesh(singlePebbleGeo, pebbleMat, 36));
  pebbleClusterInst.userData.noCameraOcclusion = true;
  for (let i = 0; i < 36; i++) {
    const a = i * 2.39996;
    const r = 0.12 + Math.sqrt(i / 36) * 0.95;
    _tDummy.position.set(Math.cos(a) * r, 0.028, Math.sin(a) * r);
    _tDummy.rotation.set(i * 0.5, i * 0.9, 0);
    _tDummy.scale.setScalar(0.85 + (i % 4) * 0.12);
    _tDummy.updateMatrix();
    pebbleClusterInst.setMatrixAt(i, _tDummy.matrix);
  }
  pebbleClusterInst.instanceMatrix.needsUpdate = true;
  pebbleClusterInst.computeBoundingSphere();
  pebbleSpotGroup.add(pebbleClusterInst);

  const pebbleSpotSign = buildSignPost('التقاط حصى الجمرات', 'Collect Jamarat Pebbles', '#92400e', 5.2, 1.8, 2.2);
  pebbleSpotSign.position.set(4.6, 0, -2.8);
  pebbleSpotSign.rotation.y = -0.25;
  pebbleSpotGroup.add(pebbleSpotSign);

  const pebbleSpotHitbox = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.3, 2.3, 1.6, 16)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  pebbleSpotHitbox.position.y = 0.8;
  pebbleSpotHitbox.layers.set(1);
  pebbleSpotHitbox.userData = { action: 'pick-pebbles', noCameraOcclusion: true };
  pebbleSpotGroup.add(pebbleSpotHitbox);
  interactiveMeshes.push(pebbleSpotHitbox);

  buildMountainRange(muzdalifahGroup, [
    { x: -125, z: -75, rx: 52, rz: 54, h: 64 },
    { x: -130, z: 10, rx: 56, rz: 58, h: 68 },
    { x: -120, z: 95, rx: 50, rz: 52, h: 58 },
    { x: 125, z: -75, rx: 52, rz: 54, h: 66 },
    { x: 130, z: 10, rx: 56, rz: 58, h: 70 },
    { x: 120, z: 95, rx: 50, rz: 52, h: 60 },
    { x: -65, z: -132, rx: 58, rz: 45, h: 60 },
    { x: 0, z: -136, rx: 70, rz: 45, h: 64 },
    { x: 65, z: -132, rx: 58, rz: 45, h: 60 },
    { x: -55, z: 138, rx: 58, rz: 46, h: 56 },
    { x: 0, z: 142, rx: 66, rz: 48, h: 60 },
    { x: 55, z: 138, rx: 58, rz: 46, h: 56 },
  ]);

  const muzCrowdSeeds: MashairCrowdSeed[] = [];
  // Worshippers atop Muzdalifah prayer carpets (Stage 11):
  // Each spot alternates 2 distinct worshippers who arrive, pray 2 full Rak'ahs, stand up, depart, and are replaced continuously.
  const muzPrayerGroundY = (x: number, z: number): number => {
    const onCarpetBand =
      THREE.MathUtils.smoothstep(15.8 - Math.abs(x), 0, 0.4) *
      Math.max(
        THREE.MathUtils.smoothstep(1.9 - Math.abs(z + 12), 0, 0.35),
        THREE.MathUtils.smoothstep(1.9 - Math.abs(z + 3), 0, 0.35),
        THREE.MathUtils.smoothstep(1.9 - Math.abs(z - 6), 0, 0.35)
      );
    return 0.005 + onCarpetBand * 0.05;
  };
  const muzIsOnCarpet = (x: number, z: number): boolean =>
    (Math.abs(x) <= 16.2 &&
      (Math.abs(z + 12) <= 2.2 || Math.abs(z + 3) <= 2.2 || Math.abs(z - 6) <= 2.2)) ||
    (Math.abs(x) <= 28.5 && z <= -26.5 && z >= -64.0) ||
    muzRestCarpetPositions.some(
      ([cx, cz]) => Math.abs(x - cx) <= 3.1 && Math.abs(z - cz) <= 2.2
    );

  const muzIsInsidePerimeter = (x: number, z: number): boolean =>
    Math.abs(x) <= 58 && z >= -55 && z <= 48;

  let muzSpotIdx = 0;
  const muzRowZs = [-12, -3, 6];
  const muzColXs = [-14.2, -11.8, -7.7, -5.3, -1.2, 1.2, 5.3, 7.7, 11.8, 14.2];
  for (let r = 0; r < muzRowZs.length; r++) {
    const cz = muzRowZs[r];
    const zDepartAisle = cz === 6 ? 8.6 : cz + 2.8;
    const zArriveAisle = cz === 6 ? 9.3 : cz + 3.8;
    for (let c = 0; c < muzColXs.length; c++) {
      const cx = muzColXs[c];
      // Reserve center mat (0, 6) for the Hero pilgrim
      if (cz === 6 && Math.abs(cx) < 2.2) continue;
      const side = cx < 0 ? -1 : 1;
      const spotId = muzSpotIdx++;
      const exitsGate = (spotId * 7 + 3) % 10 >= 8;
      const prayDuration = 21.4 + ((spotId * 7) % 5) * 0.65;

      if (!exitsGate) {
        // 80% Continuous Worshippers: stay in place cycling Pray -> Seated Dhikr -> Smooth Stand -> Pray Loop
        const dhikrDuration = 10.0 + (spotId % 5) * 2.1;
        const standUpSec = 0.9;
        const pauseBeforeNextSec = 0.65;
        const cycleDuration = prayDuration + dhikrDuration + standUpSec + pauseBeforeNextSec;
        const offset0 = ((spotId * 0.381966 + 0.14) % 1) * cycleDuration;
        muzCrowdSeeds.push({
          x: cx,
          y: 0.055,
          z: cz,
          yaw: Math.PI,
          isFemale: false,
          onCarpet: true,
          phase: ((spotId * 0.37) % 1) * Math.PI * 2,
          cullGroupId: 2000 + spotId,
          prayerCycle: {
            cycleDuration,
            timeOffset: offset0,
            prayDuration,
            dhikrDuration,
            standUpSec,
            stayContinuous: true,
            arriveWaypoints: [[cx, cz]],
            departWaypoints: [[cx, cz]],
            arriveWalkSec: 0,
            departWalkSec: 0,
            groundY: muzPrayerGroundY,
            isBarefootAt: muzIsOnCarpet,
          },
        });
      } else {
        // 20% Exiting Worshippers: arrive from far perimeter edge, pray, dhikr, stand smoothly, walk outside perimeter & camera frustum
        const arriveWaypoints: Array<[number, number]> = [
          [side * 66.0, zArriveAisle],
          [side * 21.0, zArriveAisle],
          [cx, zArriveAisle],
          [cx, cz + 1.6],
          [cx, cz],
        ];
        const departWaypoints: Array<[number, number]> = [
          [cx, cz],
          [cx, zDepartAisle],
          [side * 21.0, zDepartAisle],
          [side * 66.0, Math.min(34.0, zDepartAisle + 12.0)],
        ];
        const dhikrDuration = 3.2;
        const standUpSec = 0.9;
        const arriveWalkSec = 30.0;
        const departWalkSec = 32.0;
        const halfCycle = Math.ceil(arriveWalkSec + 0.8 + prayDuration + dhikrDuration + standUpSec + 0.8 + 12.0);
        const cycleDuration = halfCycle * 2;
        const offset0 = arriveWalkSec + 0.8 + ((spotId * 0.381966) % 1) * (prayDuration * 0.45);
        const cullGroupId = 2000 + spotId;

        for (let slot = 0; slot < 2; slot++) {
          muzCrowdSeeds.push({
            x: cx,
            y: 0.055,
            z: cz,
            yaw: Math.PI,
            isFemale: false,
            onCarpet: true,
            phase: ((spotId * 0.37 + slot * 0.53) % 1) * Math.PI * 2,
            cullGroupId,
            prayerCycle: {
              cycleDuration,
              timeOffset: (offset0 + slot * halfCycle) % cycleDuration,
              prayDuration,
              dhikrDuration,
              standUpSec,
              walkSpeed: 1.45,
              arriveWaypoints,
              departWaypoints,
              arriveWalkSec,
              departWalkSec,
              groundY: muzPrayerGroundY,
              isBarefootAt: muzIsOnCarpet,
              isInsidePerimeter: muzIsInsidePerimeter,
            },
          });
        }
      }
    }
  }
  // Ordered side row of women worshippers (80% stay continuous Pray -> Seated Dhikr -> Loop, 20% walk out past outer perimeter)
  [-14.2, -11.8, -7.7, -5.3].forEach((fx) => {
    const spotId = muzSpotIdx++;
    const exitsGate = (spotId * 7 + 3) % 10 >= 8;
    const prayDuration = 21.6 + ((spotId * 7) % 5) * 0.65;

    if (!exitsGate) {
      const dhikrDuration = 10.5 + (spotId % 4) * 2.0;
      const standUpSec = 0.9;
      const pauseBeforeNextSec = 0.65;
      const cycleDuration = prayDuration + dhikrDuration + standUpSec + pauseBeforeNextSec;
      const offset0 = ((spotId * 0.381966 + 0.14) % 1) * cycleDuration;
      muzCrowdSeeds.push({
        x: fx,
        y: 0.005,
        z: 14.5,
        yaw: Math.PI,
        isFemale: true,
        onCarpet: true,
        phase: ((spotId * 0.37) % 1) * Math.PI * 2,
        cullGroupId: 2000 + spotId,
        prayerCycle: {
          cycleDuration,
          timeOffset: offset0,
          prayDuration,
          dhikrDuration,
          standUpSec,
          stayContinuous: true,
          arriveWaypoints: [[fx, 14.5]],
          departWaypoints: [[fx, 14.5]],
          arriveWalkSec: 0,
          departWalkSec: 0,
          groundY: muzPrayerGroundY,
          isBarefootAt: muzIsOnCarpet,
        },
      });
    } else {
      const arriveWaypoints: Array<[number, number]> = [
        [-66.0, 11.5],
        [-21.0, 11.5],
        [fx, 11.8],
        [fx, 14.5],
      ];
      const departWaypoints: Array<[number, number]> = [
        [fx, 14.5],
        [fx, 16.5],
        [-21.0, 15.8],
        [-66.0, 26.0],
      ];
      const dhikrDuration = 3.2;
      const standUpSec = 0.9;
      const arriveWalkSec = 28.0;
      const departWalkSec = 30.0;
      const halfCycle = Math.ceil(arriveWalkSec + 0.8 + prayDuration + dhikrDuration + standUpSec + 0.8 + 12.0);
      const cycleDuration = halfCycle * 2;
      const offset0 = arriveWalkSec + 0.8 + ((spotId * 0.381966) % 1) * (prayDuration * 0.45);
      const cullGroupId = 2000 + spotId;

      for (let slot = 0; slot < 2; slot++) {
        muzCrowdSeeds.push({
          x: fx,
          y: 0.005,
          z: 14.5,
          yaw: Math.PI,
          isFemale: true,
          onCarpet: true,
          phase: ((spotId * 0.37 + slot * 0.53) % 1) * Math.PI * 2,
          cullGroupId,
          prayerCycle: {
            cycleDuration,
            timeOffset: (offset0 + slot * halfCycle) % cycleDuration,
            prayDuration,
            dhikrDuration,
            standUpSec,
            walkSpeed: 1.45,
            arriveWaypoints,
            departWaypoints,
            arriveWalkSec,
            departWalkSec,
            groundY: muzPrayerGroundY,
            isBarefootAt: muzIsOnCarpet,
            isInsidePerimeter: muzIsInsidePerimeter,
          },
        });
      }
    }
  });

  // Seated pilgrims engaged in Dua & Tasbeeh on Muzdalifah outer side carpets
  // (generous >= 2.4m separation, strictly clear of hero mat (0,6), pebble spot (3.2,14), sign (7.8,11.2), and walking aisles)
  const muzOvernightRestSeeds: MashairCrowdSeed[] = [
    // Carpet [-13.0, 20.2] — women's dhikr & dua wing behind the women's row
    { x: -14.3, y: 0.055, z: 20.2, yaw: Math.PI, isFemale: true, onCarpet: true, phase: 0.3, posture: 'sit', sitStyle: 'cross_legged', sitActivity: 'dua' },
    { x: -11.6, y: 0.055, z: 20.1, yaw: Math.PI * 0.94, isFemale: true, onCarpet: true, phase: 1.7, posture: 'sit', sitStyle: 'cross_legged', sitActivity: 'dua' },
    // Carpet [-6.5, 20.2]
    { x: -7.8, y: 0.055, z: 20.2, yaw: Math.PI, isFemale: true, onCarpet: true, phase: 2.9, posture: 'sit', sitStyle: 'knees_bent', sitActivity: 'tasbeeh' },
    { x: -5.1, y: 0.055, z: 20.3, yaw: Math.PI * 1.07, isFemale: true, onCarpet: true, phase: 4.1, posture: 'sit', sitStyle: 'knees_bent', sitActivity: 'tasbeeh' },
    // Carpet [13.0, 15.0] — east outer flank clear of pebble spot
    { x: 11.7, y: 0.055, z: 15.0, yaw: Math.PI, isFemale: false, onCarpet: true, phase: 0.9, posture: 'sit', sitStyle: 'cross_legged', sitActivity: 'dua' },
    { x: 14.3, y: 0.055, z: 15.0, yaw: Math.PI, isFemale: false, onCarpet: true, phase: 3.4, posture: 'sit', sitStyle: 'knees_bent', sitActivity: 'tasbeeh' },
    // Carpet [13.0, 20.4]
    { x: 11.6, y: 0.055, z: 20.4, yaw: Math.PI, isFemale: false, onCarpet: true, phase: 2.2, posture: 'sit', sitStyle: 'cross_legged', sitActivity: 'dua' },
    { x: 14.2, y: 0.055, z: 19.6, yaw: Math.PI * 0.92, isFemale: false, onCarpet: true, phase: 5.0, posture: 'sit', sitStyle: 'knees_bent', sitActivity: 'dua' },
    { x: 14.3, y: 0.055, z: 21.4, yaw: Math.PI * 1.05, isFemale: false, onCarpet: true, phase: 1.1, posture: 'sit', sitStyle: 'cross_legged', sitActivity: 'tasbeeh' },
  ];
  for (let k = 0; k < muzOvernightRestSeeds.length; k++) {
    muzCrowdSeeds.push(muzOvernightRestSeeds[k]);
  }

  muzCrowd = createStaticOrGentleCrowd(muzdalifahGroup, muzCrowdSeeds);
  }; // end buildMuzdalifahSite

  // =========================================================================
  // SITE 4: منشأة الجمرات بمنى (COMPLETE MULTI-LEVEL BRIDGE + RAMPS + 3 BASINS)
  // =========================================================================
  const buildJamaratSite = () => {
  const jamaratValleyGround = new THREE.Mesh(track(new THREE.CircleGeometry(1100, 64)), desertFloorMat);
  jamaratValleyGround.rotation.x = -Math.PI / 2;
  jamaratValleyGround.position.y = -11;
  jamaratValleyGround.userData.noCameraOcclusion = true;
  jamaratGroup.add(jamaratValleyGround);

  const jamaratDeckMat = track(
    new THREE.MeshStandardMaterial({ map: marbleTex, color: 0xe2e8f0, roughness: 0.56, metalness: 0.08 })
  );
  const jamaratConcreteMat = track(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.68, metalness: 0.08 })
  );
  const jamaratCanopyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.52,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const basinWallMat = track(
    new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xd6cfc2, roughness: 0.52, metalness: 0.08 })
  );
  const pillarShakhisMat = track(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.48, metalness: 0.14 })
  );

  // Main Jamarat Bridge Platform (188m long along Z, 64m wide along X)
  const bridgeFloor = new THREE.Mesh(track(new THREE.BoxGeometry(64, 1.6, 188)), jamaratDeckMat);
  bridgeFloor.position.y = -0.8;
  bridgeFloor.userData.noCameraOcclusion = true;
  jamaratGroup.add(bridgeFloor);

  // Heavy Concrete Bridge Support Piers underneath down to valley ground (InstancedMesh batched)
  const pierGeo = track(new THREE.BoxGeometry(5.5, 11, 5.5));
  const pierInst = track(new THREE.InstancedMesh(pierGeo, jamaratConcreteMat, 8));
  let pierIdx = 0;
  [-24, 24].forEach((px) => {
    [-76, -32, 16, 64].forEach((pz) => {
      _tDummy.position.set(px, -6.2, pz);
      _tDummy.rotation.set(0, 0, 0);
      _tDummy.scale.set(1, 1, 1);
      _tDummy.updateMatrix();
      pierInst.setMatrixAt(pierIdx++, _tDummy.matrix);
    });
  });
  pierInst.instanceMatrix.needsUpdate = true;
  pierInst.computeBoundingSphere();
  jamaratGroup.add(pierInst);

  // Sloped Entry & Exit Pedestrian Ramps at +Z and -Z bridge ends
  const rampGeo = track(new THREE.BoxGeometry(52, 1.4, 58));
  const southRamp = new THREE.Mesh(rampGeo, jamaratDeckMat);
  southRamp.position.set(0, -5.8, 121);
  southRamp.rotation.x = 0.18;
  southRamp.userData.noCameraOcclusion = true;
  const northRamp = new THREE.Mesh(rampGeo, jamaratDeckMat);
  northRamp.position.set(0, -5.8, -121);
  northRamp.rotation.x = -0.18;
  northRamp.userData.noCameraOcclusion = true;
  jamaratGroup.add(southRamp, northRamp);

  // Side parapet barriers + Structural Columns (InstancedMesh batched)
  const wallGeo = track(new THREE.BoxGeometry(1.4, 2.2, 188));
  const wallInst = track(new THREE.InstancedMesh(wallGeo, jamaratConcreteMat, 2));
  [-31.2, 31.2].forEach((px, idx) => {
    _tDummy.position.set(px, 1.1, 0);
    _tDummy.rotation.set(0, 0, 0);
    _tDummy.scale.set(1, 1, 1);
    _tDummy.updateMatrix();
    wallInst.setMatrixAt(idx, _tDummy.matrix);
  });
  wallInst.instanceMatrix.needsUpdate = true;
  wallInst.computeBoundingSphere();
  jamaratGroup.add(wallInst);

  const colGeo = track(new THREE.CylinderGeometry(1.1, 1.25, 22, 12));
  const colInst = track(new THREE.InstancedMesh(colGeo, jamaratConcreteMat, 8));
  let colIdx = 0;
  [-26, 26].forEach((cx) => {
    [-72, -24, 24, 72].forEach((cz) => {
      _tDummy.position.set(cx, 11.0, cz);
      _tDummy.rotation.set(0, 0, 0);
      _tDummy.scale.set(1, 1, 1);
      _tDummy.updateMatrix();
      colInst.setMatrixAt(colIdx++, _tDummy.matrix);
    });
  });
  colInst.instanceMatrix.needsUpdate = true;
  colInst.computeBoundingSphere();
  jamaratGroup.add(colInst);

  // Overhead Canopy Ceiling Beam Lights
  const jamaratLamp = new THREE.PointLight(0xfef3c7, 1.6, 130, 1.0);
  jamaratLamp.position.set(0, 17, 0);
  jamaratGroup.add(jamaratLamp);

  const pillarConfigs: Array<{
    id: JamaratPillarId;
    z: number;
    titleAr: string;
    titleEn: string;
    badgeColor: string;
  }> = [
    {
      id: 'sughra',
      z: 48,
      titleAr: '1. الجمرة الصغرى',
      titleEn: '1. Small Jamrah (Al-Sughra)',
      badgeColor: '#0369a1',
    },
    {
      id: 'wusta',
      z: 0,
      titleAr: '2. الجمرة الوسطى',
      titleEn: '2. Middle Jamrah (Al-Wusta)',
      badgeColor: '#047857',
    },
    {
      id: 'aqabah',
      z: -48,
      titleAr: '3. جمرة العقبة الكبرى',
      titleEn: '3. Grand Jamrah (Al-Aqabah)',
      badgeColor: '#b45309',
    },
  ];

  // Pool of landed chickpea-sized pebbles inside basins so thrown stones stay visible
  const landedPebbleGeo = track(new THREE.DodecahedronGeometry(0.035, 0));

  pillarConfigs.forEach((cfg) => {
    const pg = new THREE.Group();
    pg.position.set(0, 0, cfg.z);
    jamaratGroup.add(pg);

    const basinOuter = new THREE.Mesh(
      track(new THREE.CylinderGeometry(8.8, 9.2, 1.5, 28, 1, true)),
      basinWallMat
    );
    basinOuter.scale.set(1.45, 1, 0.85);
    basinOuter.position.y = 0.75;
    const basinRim = new THREE.Mesh(
      track(new THREE.TorusGeometry(8.8, 0.38, 8, 32)),
      whiteMarbleMat
    );
    basinRim.rotation.x = Math.PI / 2;
    basinRim.scale.set(1.45, 0.85, 1);
    basinRim.position.y = 1.5;

    const pitFloor = new THREE.Mesh(
      track(new THREE.CircleGeometry(8.6, 28)),
      muzdalifahFloorMat
    );
    pitFloor.rotation.x = -Math.PI / 2;
    pitFloor.scale.set(1.42, 0.83, 1);
    pitFloor.position.y = 0.08;

    // Pre-existing natural pebble mound around base of Shakhis inside basin
    const moundGeo = track(new THREE.ConeGeometry(5.8, 0.55, 20));
    moundGeo.scale(1.3, 1, 0.75);
    const moundMesh = new THREE.Mesh(moundGeo, muzdalifahFloorMat);
    moundMesh.position.y = 0.25;

    // Central Jamarat Stone Wall/Pillar (الشاخص البيضاوي)
    const shakhis = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.6, 2.9, 13.5, 22)),
      pillarShakhisMat
    );
    shakhis.scale.set(1.75, 1, 0.55);
    shakhis.position.y = 6.75;
    const shakhisCrown = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.7, 2.7, 0.55, 22)),
      goldMat
    );
    shakhisCrown.scale.set(1.75, 1, 0.55);
    shakhisCrown.position.y = 13.5;

    // Overhead tensile roof beams & canopy ring (raised clear of camera angles)
    const canopyRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(19, 4.2, 6, 24)),
      jamaratCanopyMat
    );
    canopyRing.rotation.x = Math.PI / 2;
    canopyRing.scale.set(1.35, 0.9, 0.35);
    canopyRing.position.y = 22.0;

    // Eye-level Shakhis front plaque + basin-side standing signboard (always visible in Third-Person view)
    const shakhisFrontSign = buildSignPost(cfg.titleAr, cfg.titleEn, cfg.badgeColor, 7.6, 2.3, 0.05);
    shakhisFrontSign.position.set(0, 4.35, 1.56);
    shakhisFrontSign.traverse((obj) => {
      obj.userData.noCameraOcclusion = true;
    });

    const basinSideSign = buildSignPost(cfg.titleAr, cfg.titleEn, cfg.badgeColor, 7.2, 2.3, 2.1);
    basinSideSign.position.set(-9.6, 0, 6.2);
    basinSideSign.rotation.y = 0.34;
    basinSideSign.traverse((obj) => {
      obj.userData.noCameraOcclusion = true;
    });

    const overheadSign = buildSignPost(cfg.titleAr, cfg.titleEn, cfg.badgeColor, 12, 3.2, 0.1);
    overheadSign.position.set(0, 9.6, 0.2);
    overheadSign.traverse((obj) => {
      obj.userData.noCameraOcclusion = true;
    });

    const highlightRing = new THREE.Mesh(
      track(new THREE.RingGeometry(9.6, 10.6, 36)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        })
      )
    );
    highlightRing.rotation.x = -Math.PI / 2;
    highlightRing.scale.set(1.45, 0.85, 1);
    highlightRing.position.y = 0.09;
    highlightRing.visible = false;
    highlightRing.userData.noCameraOcclusion = true;
    activeBasinHighlightRings[cfg.id] = highlightRing;

    const basinHitbox = new THREE.Mesh(
      track(new THREE.CylinderGeometry(11.5, 11.5, 10, 16)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    basinHitbox.scale.set(1.35, 1, 0.85);
    basinHitbox.position.y = 5;
    basinHitbox.layers.set(1);
    basinHitbox.userData = { action: 'throw-jamarat', pillar: cfg.id, noCameraOcclusion: true };

    pg.add(
      basinOuter,
      basinRim,
      pitFloor,
      moundMesh,
      shakhis,
      shakhisCrown,
      canopyRing,
      shakhisFrontSign,
      basinSideSign,
      overheadSign,
      highlightRing,
      basinHitbox
    );

    // 7 landed pebble meshes inside the basin
    for (let k = 0; k < 7; k++) {
      const lp = new THREE.Mesh(landedPebbleGeo, emissiveGoldMat);
      lp.position.set(((k - 3) * 0.95), 0.32, 3.8 + (k % 3) * 0.7);
      lp.visible = false;
      pg.add(lp);
      landedPebbleGroups[cfg.id].push(lp);
    }
  });

  // Flying 3D Chickpea-Sized Pebble Projectile
  flyingPebble = new THREE.Mesh(
    track(new THREE.DodecahedronGeometry(0.042, 1)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: new THREE.Color(0xf59e0b),
        emissiveIntensity: 0.85,
        roughness: 0.3,
      })
    )
  );
  flyingPebble.visible = false;
  jamaratGroup.add(flyingPebble);

  // Jamarat Crowd around the 3 basins
  const jamaratCrowdSeeds: MashairCrowdSeed[] = [];
  pillarConfigs.forEach((cfg, pIdx) => {
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const rx = 16.5 + (i % 2) * 2.5;
      const rz = 10.5 + (i % 2) * 2.0;
      const cx = Math.cos(ang) * rx;
      const cz = cfg.z + Math.sin(ang) * rz;
      if (Math.hypot(cx - 0, cz - (cfg.z + 11.8)) < 4.2) continue;
      if (
        (cfg.id === 'sughra' || cfg.id === 'wusta') &&
        Math.hypot(cx - 15.8, cz - (cfg.z - 3.5)) < 4.8
      ) {
        continue;
      }
      if (cfg.id === 'aqabah' && cx < -4 && cz <= -34 && cz >= -54) {
        continue;
      }
      jamaratCrowdSeeds.push({
        x: cx,
        y: 0,
        z: cz,
        yaw: Math.atan2(-cx, cfg.z - cz),
        isFemale: (i + pIdx) % 3 === 0,
        raisingHands: i % 5 === 0,
        phase: i * 0.5 + pIdx,
      });
    }
  });
  jamaratIhramCrowdGroup = new THREE.Group();
  jamaratIhramCrowdGroup.visible = false;
  jamaratPostCrowdGroup = new THREE.Group();
  jamaratGroup.add(jamaratIhramCrowdGroup, jamaratPostCrowdGroup);
  jamaratIhramCrowd = createStaticOrGentleCrowd(jamaratIhramCrowdGroup, jamaratCrowdSeeds, false);
  jamaratCrowd = createStaticOrGentleCrowd(jamaratPostCrowdGroup, jamaratCrowdSeeds, true);

  // Full 360° Mountains framing Jamarat corridor outside the bridge, seated flush into valley floor
  buildMountainRange(
    jamaratGroup,
    [
      { x: -105, z: -85, rx: 45, rz: 50, h: 76 },
      { x: -105, z: 0, rx: 48, rz: 56, h: 84 },
      { x: -105, z: 85, rx: 46, rz: 52, h: 76 },
      { x: 105, z: -85, rx: 46, rz: 50, h: 78 },
      { x: 105, z: 0, rx: 48, rz: 56, h: 82 },
      { x: 105, z: 85, rx: 46, rz: 52, h: 74 },
      { x: -55, z: -165, rx: 56, rz: 46, h: 74 },
      { x: 55, z: -165, rx: 56, rz: 46, h: 74 },
      { x: -55, z: 165, rx: 56, rz: 46, h: 72 },
      { x: 55, z: 165, rx: 56, rz: 46, h: 72 },
    ],
    -11.5
  );
  }; // end buildJamaratSite

  const siteOccluders: Record<MashairOutsideId, THREE.Object3D[]> = {
    mina: [],
    arafat: [],
    muzdalifah: [],
    jamarat: [],
  };
  const siteOccluderBoxes: Record<MashairOutsideId, THREE.Box3[]> = {
    mina: [],
    arafat: [],
    muzdalifah: [],
    jamarat: [],
  };
  const collectSiteOccluders = (siteKey: MashairOutsideId) => {
    const list = siteOccluders[siteKey];
    const boxes = siteOccluderBoxes[siteKey];
    list.length = 0;
    boxes.length = 0;
    siteGroups[siteKey].updateMatrixWorld(true);
    siteGroups[siteKey].traverse((obj) => {
      if (obj === heroRig.root || heroRig.root.getObjectById(obj.id)) return;
      if (obj.userData?.noCameraOcclusion) return;
      if (!obj.matrixWorld.elements.every(Number.isFinite)) return;
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        if (mat && (mat as THREE.Material).visible === false) return;
        const b = new THREE.Box3().setFromObject(obj);
        if (!b.isEmpty()) {
          list.push(obj);
          boxes.push(b);
        }
      }
    });
  };

  const evictSite = (siteKey: MashairOutsideId) => {
    if (!siteBuilt[siteKey]) return;
    const g = siteGroups[siteKey];
    g.visible = false;
    g.clear();
    disposeTrackedItems(siteDisposables[siteKey]);
    siteOccluders[siteKey].length = 0;
    siteOccluderBoxes[siteKey].length = 0;
    siteBuilt[siteKey] = false;
    if (siteKey === 'mina') {
      minaWarmLight = null;
      minaBarberShopGroup = null;
      minaBarberOverheadGroup = null;
      minaBarberInteriorLight = null;
      minaBarberRigs.length = 0;
      minaCrowd = null;
    } else if (siteKey === 'arafat') {
      arafatCrowd = null;
    } else if (siteKey === 'muzdalifah') {
      mhLight = null;
      pebbleRing = null;
      muzCrowd = null;
      interactiveMeshes.length = 0;
    } else if (siteKey === 'jamarat') {
      flyingPebble = null;
      pendingLanding = null;
      throwAnimTimer = 0;
      jamaratIhramCrowd = null;
      jamaratCrowd = null;
      jamaratIhramCrowdGroup = null;
      jamaratPostCrowdGroup = null;
      landedPebbleGroups.sughra.length = 0;
      landedPebbleGroups.wusta.length = 0;
      landedPebbleGroups.aqabah.length = 0;
      delete activeBasinHighlightRings.sughra;
      delete activeBasinHighlightRings.wusta;
      delete activeBasinHighlightRings.aqabah;
    }
  };

  const ensureSiteBuilt = (siteKey: MashairOutsideId) => {
    if (siteBuilt[siteKey]) return;
    activeTrackTarget = siteDisposables[siteKey];
    try {
      if (siteKey === 'mina') buildMinaSite();
      else if (siteKey === 'arafat') buildArafatSite();
      else if (siteKey === 'muzdalifah') buildMuzdalifahSite();
      else buildJamaratSite();
      collectSiteOccluders(siteKey);
      siteBuilt[siteKey] = true;
    } finally {
      activeTrackTarget = disposables;
    }
  };

  let currentSite: MashairOutsideId | null = null;
  let currentHeroCfg: MashairHeroConfig = {
    site: 'mina',
    characterType: 'man',
    hairShort: false,
    wearingRegularClothes: false,
  };

  let throwAnimTimer = 0;
  const THROW_ANIM_DURATION = 0.78;
  const throwStartPos = new THREE.Vector3();
  const throwEndPos = new THREE.Vector3();
  const landedCounts: Record<JamaratPillarId, number> = {
    sughra: 0,
    wusta: 0,
    aqabah: 0,
  };

  let pickPebblesTimer = 0;
  const PICK_ANIM_DURATION = 1.6;

  const getDefaultHeroSpot = (
    site: MashairOutsideId,
    activePillar: JamaratPillarId = 'aqabah'
  ): { pos: [number, number, number]; yaw: number } => {
    if (site === 'mina') return { pos: [0, 0.08, 12], yaw: Math.PI };
    if (site === 'arafat') return { pos: [-4, 0.02, 28], yaw: Math.PI };
    if (site === 'muzdalifah') return { pos: [0.4, 0.04, 14.0], yaw: Math.PI * 0.65 };
    const pz = jamaratBasinCenters[activePillar].z;
    return { pos: [0, 0.04, pz + 11.8], yaw: Math.PI };
  };

  const setActiveSite = (site: MashairOutsideId | null) => {
    if (currentSite !== site) {
      mashairCrowdTime = 0;
    }
    currentSite = site;
    (Object.keys(siteGroups) as MashairOutsideId[]).forEach((k) => {
      if (k !== site) {
        evictSite(k);
      }
    });
    if (site !== null) {
      ensureSiteBuilt(site);
      siteGroups[site].visible = true;
    }
    root.visible = site !== null;
  };

  const getMashairGroundHeightAt = (
    site: MashairOutsideId,
    x: number,
    z: number
  ): number => {
    if (site === 'mina') {
      const khayfCarpetZ = MASHAIR_SITE_COORDS.khayfZ + 16.8;
      if (Math.abs(x) <= 19.0 && Math.abs(z - khayfCarpetZ) <= 5.75) return 0.75; // Masjid Al-Khayf courtyard carpet
      if (Math.abs(x) <= 28.0 && z >= MASHAIR_SITE_COORDS.khayfZ - 16.0 && z <= MASHAIR_SITE_COORDS.khayfZ + 24.0) return 0.70; // Masjid Al-Khayf marble plinth
      if (
        x >= MASHAIR_SITE_COORDS.hadyX - 9.0 &&
        x <= MASHAIR_SITE_COORDS.hadyX + 9.0 &&
        z >= MASHAIR_SITE_COORDS.hadyZ - 7.5 &&
        z <= MASHAIR_SITE_COORDS.hadyZ + 8.5
      ) {
        return 0.36; // Hady & Adahi terrace
      }
      if (Math.abs(x - MASHAIR_SITE_COORDS.halqX) <= 5.4) {
        const relZ = z - MASHAIR_SITE_COORDS.halqZ;
        if (relZ >= -3.9 && relZ <= 3.9) {
          return 0.14; // Barber shop interior marble floor (0.08 road base + 0.06 slab)
        }
        if (relZ > 3.9 && relZ <= 4.5) {
          return THREE.MathUtils.lerp(0.14, 0.08, (relZ - 3.9) / 0.6); // Entrance threshold ramp
        }
      }
      const onVertRoad =
        (Math.abs(x + 28) <= 5.0 || Math.abs(x) <= 5.0 || Math.abs(x - 28) <= 5.0) &&
        z >= -56 &&
        z <= 96;
      const onCrossRoad =
        (Math.abs(z + 38) <= 3.75 || Math.abs(z) <= 3.75 || Math.abs(z - 45) <= 3.75) &&
        Math.abs(x) <= 78;
      const onHadyRoad =
        Math.abs(x - MASHAIR_SITE_COORDS.hadyX) <= 5.5 && z >= -4 && z <= 72;
      const onHalqRoad =
        Math.abs(x - MASHAIR_SITE_COORDS.halqX) <= 5.5 &&
        z >= MASHAIR_SITE_COORDS.halqZ + 3.9 &&
        z <= 48;
      if (onVertRoad || onCrossRoad || onHadyRoad || onHalqRoad) return 0.08;
      return 0.0;
    }
    if (site === 'muzdalifah') {
      for (let i = 0; i < carpetPositions.length; i++) {
        const [cx, cz] = carpetPositions[i];
        if (Math.abs(x - cx) <= 2.8 && Math.abs(z - cz) <= 1.9) {
          return 0.055; // Prayer carpet top (y=0.03 + half-height 0.025)
        }
      }
      return 0.0;
    }
    return 0.0;
  };

  const _mashairHeroAppearanceOpts: {
    barefoot: boolean;
    wearingSocks?: boolean;
    hasDjellabaHood?: boolean;
    footwear?: FootwearStyle;
    maleOutfit: MaleOutfitStyle;
    maleHeadgear: MaleHeadgearStyle;
    facialHair: MaleFacialHairStyle;
    hairStyle?: HeroHairStyle;
    femaleStyle?: FemaleOutfitStyle;
  } = {
    barefoot: false,
    wearingSocks: false,
    hasDjellabaHood: false,
    footwear: undefined,
    maleOutfit: 'ihram',
    maleHeadgear: 'none',
    facialHair: 'full_beard',
    hairStyle: undefined,
    femaleStyle: undefined,
  };

  const setHeroConfig = (cfg: MashairHeroConfig) => {
    currentHeroCfg = cfg;
    const def = getDefaultHeroSpot(cfg.site, cfg.activePillar || 'aqabah');
    const [hx, rawHy, hz] = cfg.pos ?? def.pos;
    const surfaceY = getMashairGroundHeightAt(cfg.site, hx, hz);
    const hy = cfg.pos ? Math.max(surfaceY, rawHy) : surfaceY;
    const targetYaw = cfg.yaw ?? def.yaw;
    const jumped =
      _heroLastSite !== cfg.site ||
      Math.hypot(hx - _heroNomX, hz - _heroNomZ) > 5.5;
    _heroLastSite = cfg.site;
    _heroNomX = hx;
    _heroNomY = hy;
    _heroNomZ = hz;
    _heroNomYaw = targetYaw;
    _heroRawY = cfg.pos ? rawHy : null;
    if (jumped) {
      resetPlayerSteeringState(_mashairHeroSteering);
      _mashairHeroVisualYaw = targetYaw;
      _mashairHeroYawInit = true;
    } else if (!_mashairHeroYawInit) {
      _mashairHeroVisualYaw = targetYaw;
      _mashairHeroYawInit = true;
    }
    const placedX = hx + _mashairHeroSteering.offsetX;
    const placedZ = hz + _mashairHeroSteering.offsetZ;
    const placedSurfY = getMashairGroundHeightAt(cfg.site, placedX, placedZ);
    const placedY = cfg.pos ? Math.max(placedSurfY, rawHy) : placedSurfY;
    heroRig.root.position.set(placedX, placedY, placedZ);
    heroRig.root.rotation.y = _mashairHeroVisualYaw;

    const ringProbeR = 0.78;
    const diagR = ringProbeR * 0.7071;
    let ringMaxY = surfaceY;
    let py = getMashairGroundHeightAt(cfg.site, hx + ringProbeR, hz);
    if (py > ringMaxY) ringMaxY = py;
    py = getMashairGroundHeightAt(cfg.site, hx - ringProbeR, hz);
    if (py > ringMaxY) ringMaxY = py;
    py = getMashairGroundHeightAt(cfg.site, hx, hz + ringProbeR);
    if (py > ringMaxY) ringMaxY = py;
    py = getMashairGroundHeightAt(cfg.site, hx, hz - ringProbeR);
    if (py > ringMaxY) ringMaxY = py;
    py = getMashairGroundHeightAt(cfg.site, hx + diagR, hz + diagR);
    if (py > ringMaxY) ringMaxY = py;
    py = getMashairGroundHeightAt(cfg.site, hx - diagR, hz + diagR);
    if (py > ringMaxY) ringMaxY = py;
    py = getMashairGroundHeightAt(cfg.site, hx + diagR, hz - diagR);
    if (py > ringMaxY) ringMaxY = py;
    py = getMashairGroundHeightAt(cfg.site, hx - diagR, hz - diagR);
    if (py > ringMaxY) ringMaxY = py;

    heroRig.halo.rotation.set(-Math.PI / 2, 0, 0);
    heroRig.halo.position.y = Math.max(0.038, (ringMaxY - hy) + 0.038);

    heroRig.halo.visible = false;

    const isMashairHeroOnCarpet =
      cfg.site === 'mina'
        ? (Math.abs(hx) <= 19.6 && hz <= -54.8 && hz >= -67.6) ||
          (Math.abs(hx) <= 28.0 && hz <= -54.0 && hz >= -96.0) ||
          (Math.abs(Math.abs(hx) - 22.2) <= 1.9 &&
            (Math.abs(hz + 18) <= 3.0 || Math.abs(hz - 22) <= 3.0))
        : cfg.site === 'arafat'
          ? hx <= -53.8 && hx >= -96.5 && hz >= -28.5 && hz <= 40.5
          : cfg.site === 'muzdalifah'
            ? (Math.abs(hx) <= 16.2 &&
                (Math.abs(hz + 12) <= 2.2 || Math.abs(hz + 3) <= 2.2 || Math.abs(hz - 6) <= 2.2)) ||
              (Math.abs(hx) <= 28.5 && hz <= -26.5 && hz >= -64.0) ||
              (Math.abs(hx + 13.0) <= 3.1 && Math.abs(hz - 20.2) <= 2.2) ||
              (Math.abs(hx + 6.5) <= 3.1 && Math.abs(hz - 20.2) <= 2.2) ||
              (Math.abs(hx - 13.0) <= 3.1 &&
                (Math.abs(hz - 15.0) <= 2.2 || Math.abs(hz - 20.4) <= 2.2))
            : false;
    const forceHeroBarefoot = Boolean(
      cfg.barefoot || cfg.praying || isMashairHeroOnCarpet
    );
    _mashairHeroAppearanceOpts.barefoot = forceHeroBarefoot;
    _mashairHeroAppearanceOpts.wearingSocks = Boolean(cfg.wearingSocks && forceHeroBarefoot);
    _mashairHeroAppearanceOpts.hasDjellabaHood = Boolean(cfg.hasDjellabaHood);
    _mashairHeroAppearanceOpts.footwear = forceHeroBarefoot ? 'barefoot' : cfg.footwear;
    _mashairHeroAppearanceOpts.maleOutfit = cfg.wearingRegularClothes
      ? (cfg.maleOutfit ?? 'thobe')
      : 'ihram';
    _mashairHeroAppearanceOpts.maleHeadgear = cfg.wearingRegularClothes
      ? (cfg.maleHeadgear ?? 'taqiyah')
      : 'none';
    _mashairHeroAppearanceOpts.facialHair = cfg.facialHair ?? 'full_beard';
    _mashairHeroAppearanceOpts.hairStyle =
      cfg.characterType !== 'woman' && cfg.characterType !== 'child_f'
        ? cfg.hairStyle
        : 'long';
    _mashairHeroAppearanceOpts.femaleStyle = cfg.femaleStyle;

    heroRig.setAppearance(
      cfg.characterType,
      false, // NEVER Idtiba' outside Tawaf
      Boolean(cfg.hairShort) &&
        cfg.characterType !== 'woman' &&
        cfg.characterType !== 'child_f',
      cfg.wearingRegularClothes,
      _mashairHeroAppearanceOpts
    );

    if (activeBasinHighlightRings.sughra) activeBasinHighlightRings.sughra.visible = false;
    if (activeBasinHighlightRings.wusta) activeBasinHighlightRings.wusta.visible = false;
    if (activeBasinHighlightRings.aqabah) activeBasinHighlightRings.aqabah.visible = false;
  };

  let pendingLanding: { pillar: JamaratPillarId; idx: number } | null = null;

  const flushPendingLanding = () => {
    if (!pendingLanding) return;
    const { pillar, idx } = pendingLanding;
    pendingLanding = null;
    if (idx < landedPebbleGroups[pillar].length) {
      landedPebbleGroups[pillar][idx].visible = true;
    }
  };

  const resetJamaratPebbles = () => {
    throwAnimTimer = 0;
    pendingLanding = null;
    if (flyingPebble) flyingPebble.visible = false;
    (['sughra', 'wusta', 'aqabah'] as JamaratPillarId[]).forEach((pid) => {
      landedCounts[pid] = 0;
      landedPebbleGroups[pid].forEach((m) => {
        m.visible = false;
      });
    });
  };

  const triggerPebbleThrow = (pillar: JamaratPillarId) => {
    flushPendingLanding();
    throwAnimTimer = 0.001;
    const def = getDefaultHeroSpot('jamarat', pillar);
    const [hx, hy, hz] = currentHeroCfg.pos ?? def.pos;
    throwStartPos.set(hx - 0.24, hy + 1.54, hz - 0.16);
    const basin = jamaratBasinCenters[pillar];
    const idx = landedCounts[pillar];
    const scatterX = (idx - 3) * 0.85 + Math.sin(idx * 2.1) * 0.4;
    const scatterZ = 2.0 + (idx % 3) * 0.65;
    throwEndPos.set(basin.x + scatterX, 0.34, basin.z + scatterZ);
    if (flyingPebble) {
      flyingPebble.position.copy(throwStartPos);
      flyingPebble.visible = false;
    }

    if (idx < landedPebbleGroups[pillar].length) {
      const lp = landedPebbleGroups[pillar][idx];
      lp.position.set(scatterX, 0.32, scatterZ);
      lp.visible = false;
      landedCounts[pillar] = idx + 1;
      pendingLanding = { pillar, idx };
    }
  };

  const triggerPickPebbles = () => {
    pickPebblesTimer = 0.001;
  };

  const _mashairSkyColor = new THREE.Color();
  const applyLighting = (
    preset: LightingPreset,
    scene: THREE.Scene,
    activeSite: MashairOutsideId
  ) => {
    const effectivePreset = activeSite === 'muzdalifah' && preset === 'day' ? 'night' : preset;
    currentLightingPreset = effectivePreset;
    if (minaBarberInteriorLight) {
      minaBarberInteriorLight.intensity = effectivePreset === 'day' ? 2.6 : 3.2;
    }
    if (effectivePreset === 'day') {
      const horizonHex = skySystem.horizonColors.day;
      _mashairSkyColor.setHex(horizonHex);
      scene.background = _mashairSkyColor;
      scene.fog = new THREE.FogExp2(horizonHex, 0.00062);
      ambientLight.color.setHex(0xfffdf8);
      ambientLight.intensity = 0.42;
      hemiLight.color.setHex(0xe0f2fe);
      hemiLight.groundColor.setHex(0xcab598);
      hemiLight.intensity = 1.05;
      sunLight.color.setHex(0xfff6e5);
      sunLight.intensity = 2.15;
      sunLight.position.set(110, 145, 90);
      fillLight.color.setHex(0xbae6fd);
      fillLight.intensity = 0.65;
      fillLight.position.set(-90, 75, -110);
      lampGlowMat.emissiveIntensity = 0.35;
      tentMat.emissiveIntensity = 0.03;
      if (minaWarmLight) minaWarmLight.intensity = 0.4;
      if (mhLight) mhLight.intensity = 0.5;
    } else if (effectivePreset === 'sunset') {
      const horizonHex = skySystem.horizonColors.sunset;
      _mashairSkyColor.setHex(horizonHex);
      scene.background = _mashairSkyColor;
      scene.fog = new THREE.FogExp2(horizonHex, 0.00068);
      ambientLight.color.setHex(0xd6deed);
      ambientLight.intensity = 0.42;
      hemiLight.color.setHex(0x8ea4cc);
      hemiLight.groundColor.setHex(0x5c4738);
      hemiLight.intensity = 0.88;
      sunLight.color.setHex(0xffb35c);
      sunLight.intensity = 1.98;
      sunLight.position.set(-155, 22, -75);
      fillLight.color.setHex(0x738bb8);
      fillLight.intensity = 0.64;
      fillLight.position.set(90, 75, 110);
      lampGlowMat.emissiveIntensity = 1.15;
      tentMat.emissiveIntensity = 0.14;
      if (minaWarmLight) minaWarmLight.intensity = 1.6;
      if (mhLight) mhLight.intensity = 1.8;
    } else {
      const horizonHex = skySystem.horizonColors.night;
      _mashairSkyColor.setHex(horizonHex);
      scene.background = _mashairSkyColor;
      scene.fog = new THREE.FogExp2(horizonHex, 0.00068);
      ambientLight.color.setHex(0xb8c7dc);
      ambientLight.intensity = 0.94;
      hemiLight.color.setHex(0xcbe0f8);
      hemiLight.groundColor.setHex(0x7c7265);
      hemiLight.intensity = 1.42;
      sunLight.color.setHex(0xdbeafe);
      sunLight.intensity = 1.38;
      sunLight.position.set(-70, 125, -60);
      fillLight.color.setHex(0xfef3c7);
      fillLight.intensity = 1.48;
      fillLight.position.set(85, 85, 115);
      lampGlowMat.emissiveIntensity = 1.75;
      tentMat.emissiveIntensity = 0.28;
      if (minaWarmLight) minaWarmLight.intensity = 3.8;
      if (mhLight) mhLight.intensity = 4.6;
    }
    skySystem.setPreset(effectivePreset, sunLight.position);
  };

  const getCameraPreset = (
    site: MashairOutsideId,
    activePillar: JamaratPillarId = 'aqabah',
    isPortrait = false
  ): { pos: [number, number, number]; target: [number, number, number] } => {
    const distScale = isPortrait ? 1.25 : 1;
    if (site === 'mina') {
      return {
        pos: [22 * distScale, 14 * distScale, 34 * distScale],
        target: [0, 3.2, -12],
      };
    }
    if (site === 'arafat') {
      return {
        pos: [-20 * distScale, 14 * distScale, 50 * distScale],
        target: [6, 7.5, -4],
      };
    }
    if (site === 'muzdalifah') {
      return {
        pos: [11 * distScale, 8.5 * distScale, 25 * distScale],
        target: [1.5, 1.5, 4],
      };
    }
    const pz = jamaratBasinCenters[activePillar].z;
    return {
      pos: [14 * distScale, 9.5 * distScale, pz + 22 * distScale],
      target: [0, 3.2, pz + 2],
    };
  };

  const getHeroWorldPosition = (out = new THREE.Vector3()): THREE.Vector3 => {
    return out.copy(heroRig.root.position);
  };

  // =========================================================================
  // MASHAIR CAMERA OCCLUSION GUARD (ENSURES HERO IS NEVER BEHIND ANY BARRIER)
  // =========================================================================

  const _occRaycaster = new THREE.Raycaster();
  const _occDir = new THREE.Vector3();
  const _occCand = new THREE.Vector3();
  const _occBest = new THREE.Vector3();
  const _occPerp = new THREE.Vector3();
  const _occProbeStart = new THREE.Vector3();
  const _occProbeEnd = new THREE.Vector3();
  const _occSegBox = new THREE.Box3();
  const _occRayTest = new THREE.Ray();
  const _occSegA = new THREE.Vector3();
  const _occSegB = new THREE.Vector3();
  const _occBroadphase: THREE.Object3D[] = [];
  const _occYawOffsets = [0, 0.35, -0.35, 0.75, -0.75, 1.2, -1.2, 1.65, -1.65];
  const _occYOffsets = [0, 1.4, 2.8];
  const _occDistScales = [1.0, 0.72];

  const isMashairCameraZoneUnsafe = (site: MashairOutsideId, pt: THREE.Vector3): boolean => {
    if (site === 'mina' && Math.abs(pt.x) < 36 && pt.z < MASHAIR_SITE_COORDS.khayfZ + 16.5) {
      // Never allow camera behind Masjid Al-Khayf arcade, lattice windows, or golden portal wall
      return true;
    }
    if (site === 'jamarat') {
      // Never allow camera inside any Jamrah basin or Shakhis wall
      const pzs = [48, 0, -48];
      for (let i = 0; i < pzs.length; i++) {
        if (Math.abs(pt.x) < 13.0 && Math.abs(pt.z - pzs[i]) < 8.8) return true;
      }
    }
    return false;
  };

  const raycastMashairSeg = (
    site: MashairOutsideId,
    startPt: THREE.Vector3,
    dir: THREE.Vector3,
    nearDist: number,
    farDist: number
  ): number => {
    const list = siteOccluders[site];
    const boxes = siteOccluderBoxes[site];
    if (!list || list.length === 0) return Infinity;
    _occBroadphase.length = 0;
    _occSegA.copy(startPt).addScaledVector(dir, nearDist);
    _occSegB.copy(startPt).addScaledVector(dir, farDist);
    _occSegBox.makeEmpty();
    _occSegBox.expandByPoint(_occSegA);
    _occSegBox.expandByPoint(_occSegB);
    _occSegBox.expandByScalar(0.15);
    _occRayTest.set(startPt, dir);

    for (let i = 0; i < list.length; i++) {
      const box = boxes[i];
      if (!box.intersectsBox(_occSegBox) || !_occRayTest.intersectsBox(box)) continue;
      _occBroadphase.push(list[i]);
    }
    if (_occBroadphase.length === 0) return Infinity;
    _occRaycaster.set(startPt, dir);
    _occRaycaster.near = nearDist;
    _occRaycaster.far = farDist;
    const hits = _occRaycaster.intersectObjects(_occBroadphase, false);
    for (let i = 0; i < hits.length; i++) {
      if (Number.isFinite(hits[i].distance)) return hits[i].distance;
    }
    return Infinity;
  };

  const measureMashairLineBlock = (
    site: MashairOutsideId,
    fromPt: THREE.Vector3,
    toPt: THREE.Vector3
  ): number => {
    const list = siteOccluders[site];
    if (!list || list.length === 0) return Infinity;
    if (
      !Number.isFinite(fromPt.x) ||
      !Number.isFinite(fromPt.y) ||
      !Number.isFinite(fromPt.z) ||
      !Number.isFinite(toPt.x) ||
      !Number.isFinite(toPt.y) ||
      !Number.isFinite(toPt.z)
    ) {
      return Infinity;
    }
    const dist = fromPt.distanceTo(toPt);
    if (!Number.isFinite(dist) || dist < 0.5) return Infinity;
    _occDir.subVectors(toPt, fromPt).divideScalar(dist);
    const centerHit = raycastMashairSeg(site, fromPt, _occDir, 0.25, dist - 0.2);
    if (centerHit < Infinity) return centerHit;

    // Sideways thickness guard so signposts/pillars cannot clip camera frustum edges
    _occPerp.set(-_occDir.z, 0, _occDir.x);
    if (_occPerp.lengthSq() > 1e-4) {
      _occPerp.normalize();
      for (const s of [-0.55, 0.55]) {
        _occProbeStart.copy(fromPt).addScaledVector(_occPerp, s * 0.25);
        _occProbeEnd.copy(toPt).addScaledVector(_occPerp, s);
        const pDist = _occProbeStart.distanceTo(_occProbeEnd);
        if (!Number.isFinite(pDist) || pDist < 0.5) continue;
        _occDir.subVectors(_occProbeEnd, _occProbeStart).divideScalar(pDist);
        const sideHit = raycastMashairSeg(site, _occProbeStart, _occDir, 0.25, pDist - 0.15);
        if (sideHit < Infinity) return sideHit;
      }
    }
    return Infinity;
  };

  const resolveTourCameraOcclusion = (
    focusPoint: THREE.Vector3,
    desiredCamPos: THREE.Vector3,
    outCamPos = new THREE.Vector3(),
    minDist = 3.2,
    preferredCamPos?: THREE.Vector3
  ): THREE.Vector3 => {
    const site = currentSite;
    if (
      !site ||
      !Number.isFinite(desiredCamPos.x) ||
      !Number.isFinite(desiredCamPos.y) ||
      !Number.isFinite(desiredCamPos.z) ||
      !Number.isFinite(focusPoint.x) ||
      !Number.isFinite(focusPoint.y) ||
      !Number.isFinite(focusPoint.z)
    ) {
      return outCamPos.copy(desiredCamPos);
    }
    const validPref =
      preferredCamPos &&
      Number.isFinite(preferredCamPos.x) &&
      Number.isFinite(preferredCamPos.y) &&
      Number.isFinite(preferredCamPos.z)
        ? preferredCamPos
        : undefined;

    const directHit = measureMashairLineBlock(site, focusPoint, desiredCamPos);
    if (!isMashairCameraZoneUnsafe(site, desiredCamPos) && (!Number.isFinite(directHit) || directHit === Infinity)) {
      return outCamPos.copy(desiredCamPos);
    }

    const baseDx = desiredCamPos.x - focusPoint.x;
    const baseDz = desiredCamPos.z - focusPoint.z;
    const baseHorizR = Math.hypot(baseDx, baseDz);
    const baseDist = Math.hypot(baseHorizR, desiredCamPos.y - focusPoint.y);
    if (!Number.isFinite(baseDist) || baseDist < 0.5) return outCamPos.copy(desiredCamPos);

    const baseAzimuth = Math.atan2(baseDx, baseDz);
    const baseDy = desiredCamPos.y - focusPoint.y;
    const minY = Math.max(1.8, focusPoint.y - 0.2);

    let bestScore = Infinity;
    let foundClear = false;

    if (directHit > minDist + 1.0 && Number.isFinite(directHit)) {
      const pullFrac = (directHit - 1.0) / baseDist;
      _occCand.set(
        focusPoint.x + baseDx * pullFrac,
        Math.max(minY, focusPoint.y + baseDy * pullFrac),
        focusPoint.z + baseDz * pullFrac
      );
      if (!isMashairCameraZoneUnsafe(site, _occCand) && measureMashairLineBlock(site, focusPoint, _occCand) === Infinity) {
        foundClear = true;
        _occBest.copy(_occCand);
        bestScore = (1 - pullFrac) * 6.0 + (validPref ? _occCand.distanceTo(validPref) * 0.4 : 0);
      }
    }

    for (let dIdx = 0; dIdx < _occDistScales.length; dIdx++) {
      const ds = _occDistScales[dIdx];
      const candDist = Math.max(minDist, baseDist * ds);
      const scaleF = candDist / baseDist;
      const horizR = Math.max(2.6, baseHorizR * scaleF);
      const distPenalty = (1 - scaleF) * 8.0;
      if (foundClear && dIdx > 0 && bestScore <= distPenalty) break;
      if (foundClear && bestScore < 2.0) break;

      for (let yIdx = 0; yIdx < _occYOffsets.length; yIdx++) {
        const yOff = _occYOffsets[yIdx];
        const candY = Math.max(minY, focusPoint.y + baseDy * ds + yOff);
        const yPenalty = Math.abs(yOff) * 1.4;
        if (foundClear && distPenalty + yPenalty >= bestScore) continue;

        for (let aIdx = 0; aIdx < _occYawOffsets.length; aIdx++) {
          if (dIdx === 0 && yIdx === 0 && aIdx === 0) continue;
          const yawOff = _occYawOffsets[aIdx];
          const minPossibleScore = distPenalty + yPenalty + Math.abs(yawOff) * 3.5;
          if (foundClear && minPossibleScore >= bestScore) continue;

          const az = baseAzimuth + yawOff;
          _occCand.set(
            focusPoint.x + Math.sin(az) * horizR,
            candY,
            focusPoint.z + Math.cos(az) * horizR
          );
          if (!isMashairCameraZoneUnsafe(site, _occCand) && measureMashairLineBlock(site, focusPoint, _occCand) === Infinity) {
            const prefCost = validPref ? _occCand.distanceTo(validPref) * 0.45 : 0;
            const score = minPossibleScore + prefCost;
            if (!foundClear || score < bestScore) {
              foundClear = true;
              bestScore = score;
              _occBest.copy(_occCand);
              if (bestScore < 2.0) break;
            }
          }
        }
        if (foundClear && bestScore < 2.0) break;
      }
    }

    if (foundClear) return outCamPos.copy(_occBest);

    const safeFrac = THREE.MathUtils.clamp((directHit - 0.85) / baseDist, Math.min(0.95, minDist / baseDist), 0.95);
    return outCamPos.set(
      focusPoint.x + baseDx * safeFrac,
      Math.max(minY, focusPoint.y + baseDy * safeFrac),
      focusPoint.z + baseDz * safeFrac
    );
  };

  const _mashairHeroAnimInput: HeroCharacterAnimationInput = {
    visible: true,
    walking: false,
    praying: false,
    prayPhase: 0,
    raisingHands: false,
    crouching: false,
    harwalah: false,
    throwingPhase: 0,
    hairShort: false,
    trimmingHair: false,
    wearingRegularClothes: false,
    characterType: 'man',
    facialHair: 'full_beard',
  };

  let _lastCamX = NaN;
  let _lastCamY = NaN;
  let _lastCamZ = NaN;
  let _lastMidDist = -1;
  let _lastDensityRatio = -1;
  let _lastCrowdSite: MashairOutsideId | null = null;
  let _lastP0c = NaN;
  let _lastCrowdRitualKind = '';
  let mashairCrowdTime = 0;

  const update = (
    delta: number,
    elapsed: number,
    playing: boolean,
    speed: number,
    cameraPos?: THREE.Vector3,
    qualityState?: AdaptiveQualityState,
    frustum?: THREE.Frustum,
    ritualKind?: string,
    isOverheadView?: boolean
  ) => {
    if (!currentSite) return;
    void speed;
    skySystem.update(elapsed, cameraPos);

    const ritualKindStr = ritualKind ?? '';
    const ritualKindChanged = ritualKindStr !== _lastCrowdRitualKind;
    if (ritualKindChanged && (ritualKindStr === 'mina_tarwiyah' || ritualKindStr === 'muzdalifah_night')) {
      mashairCrowdTime = 0;
    }
    _lastCrowdRitualKind = ritualKindStr;
    if (playing) {
      mashairCrowdTime += delta;
    }

    let throwingPhase = 0;
    if (throwAnimTimer > 0) {
      throwAnimTimer += delta;
      if (throwAnimTimer >= THROW_ANIM_DURATION) {
        throwAnimTimer = 0;
        if (flyingPebble) flyingPebble.visible = false;
        flushPendingLanding();
      } else {
        const u = throwAnimTimer / THROW_ANIM_DURATION;
        throwingPhase = u;
        if (u > 0.28) {
          const flyT = (u - 0.28) / 0.72;
          if (flyingPebble) {
            flyingPebble.position.lerpVectors(throwStartPos, throwEndPos, flyT);
            flyingPebble.position.y += Math.sin(flyT * Math.PI) * 4.8;
            flyingPebble.rotation.set(flyT * 8, flyT * 10, 0);
            flyingPebble.visible = true;
          }
          if (flyT >= 0.92) {
            flushPendingLanding();
          }
        } else {
          if (flyingPebble) flyingPebble.visible = false;
        }
      }
    }

    let crouching = Boolean(currentHeroCfg.crouching);
    if (pickPebblesTimer > 0) {
      pickPebblesTimer += delta;
      if (pickPebblesTimer >= PICK_ANIM_DURATION) {
        pickPebblesTimer = 0;
      } else {
        crouching = true;
      }
    }

    const heroIsWalkingNow = Boolean(
      currentHeroCfg.walking &&
        playing &&
        !currentHeroCfg.praying &&
        !crouching &&
        !currentHeroCfg.raisingHands &&
        !currentHeroCfg.trimmingHair
    );

    // Expose current hero state to Mashair NPCs:
    // - Stationary hero => static obstacle that walking NPCs smoothly detour around.
    // - Moving hero => NPCs ahead & beside stay on their natural tracks undisturbed.
    _mashairPlayerObstacle.active = heroRig.root.visible;
    _mashairPlayerObstacle.moving = heroIsWalkingNow;
    _mashairPlayerObstacle.x = _heroNomX + _mashairHeroSteering.offsetX;
    _mashairPlayerObstacle.y = _heroNomY;
    _mashairPlayerObstacle.z = _heroNomZ + _mashairHeroSteering.offsetZ;
    _mashairPlayerObstacle.yaw = _mashairHeroVisualYaw;
    _mashairPlayerObstacle.radius = 0.48;

    const q = qualityState ?? DEFAULT_QUALITY_STATE;
    const cx = cameraPos ? cameraPos.x : NaN;
    const cy = cameraPos ? cameraPos.y : NaN;
    const cz = cameraPos ? cameraPos.z : NaN;
    const p0c = frustum ? frustum.planes[0].constant : NaN;
    const camOrStateChanged =
      currentSite !== _lastCrowdSite ||
      ritualKindChanged ||
      q.lodMidDist !== _lastMidDist ||
      q.crowdDensityRatio !== _lastDensityRatio ||
      (cameraPos !== undefined &&
        (Math.abs(cx - _lastCamX) > 0.25 ||
          Math.abs(cy - _lastCamY) > 0.25 ||
          Math.abs(cz - _lastCamZ) > 0.25)) ||
      (frustum !== undefined && Math.abs(p0c - _lastP0c) > 0.2);

    const isPreTahallulJamarat = currentSite === 'jamarat' && ritualKindStr === 'jamarat_aqabah';
    if (currentSite === 'jamarat') {
      if (jamaratIhramCrowdGroup) jamaratIhramCrowdGroup.visible = isPreTahallulJamarat;
      if (jamaratPostCrowdGroup) jamaratPostCrowdGroup.visible = !isPreTahallulJamarat;
    }

    const activeCrowd: MashairCrowdHandle | null =
      currentSite === 'mina'
        ? minaCrowd
        : currentSite === 'arafat'
          ? arafatCrowd
          : currentSite === 'muzdalifah'
            ? muzCrowd
            : isPreTahallulJamarat
              ? jamaratIhramCrowd
              : jamaratCrowd;

    if ((playing || camOrStateChanged) && activeCrowd) {
      activeCrowd.updateCrowd(mashairCrowdTime, cameraPos, qualityState, frustum);
      _lastCrowdSite = currentSite;
      _lastCamX = cx;
      _lastCamY = cy;
      _lastCamZ = cz;
      _lastMidDist = q.lodMidDist;
      _lastDensityRatio = q.crowdDensityRatio;
      _lastP0c = p0c;
    }

    // Dynamic forward-cone steering & non-penetration for moving Hero
    const steerDt = THREE.MathUtils.clamp(delta || 0.016, 0.001, 0.05);
    if (heroIsWalkingNow && activeCrowd) {
      const prevOffX = _mashairHeroSteering.offsetX;
      const prevOffZ = _mashairHeroSteering.offsetZ;
      computeForwardConeSteering(_mashairHeroSteering, activeCrowd.agentView, {
        nomX: _heroNomX,
        nomY: _heroNomY,
        nomZ: _heroNomZ,
        yaw: _heroNomYaw,
        bodyRadius: 0.42,
        dt: steerDt,
        detectionRange: 2.35,
        coneCosHalf: COS_45_DEG,
        maxOffset: 1.5,
        minSpeedFactor: 0.34,
        steerLambda: 4.6,
        returnLambda: 2.3,
        maxLateralSpeed: 2.2,
      });
      resolvePlayerAgentNonPenetration(
        _heroNomX + _mashairHeroSteering.offsetX,
        _heroNomY,
        _heroNomZ + _mashairHeroSteering.offsetZ,
        0.42,
        _heroNomYaw,
        _mashairHeroSteering.preferredSide,
        activeCrowd.agentView,
        _mashairResolveOut,
        0.14,
        2
      );
      const rawOffX = _mashairResolveOut.x - _heroNomX;
      const rawOffZ = _mashairResolveOut.z - _heroNomZ;
      const offLen = Math.hypot(rawOffX, rawOffZ);
      if (offLen > 1.65) {
        const s = 1.65 / offLen;
        _mashairHeroSteering.offsetX = rawOffX * s;
        _mashairHeroSteering.offsetZ = rawOffZ * s;
      } else {
        _mashairHeroSteering.offsetX = rawOffX;
        _mashairHeroSteering.offsetZ = rawOffZ;
      }

      const dOffX = (_mashairHeroSteering.offsetX - prevOffX) / steerDt;
      const dOffZ = (_mashairHeroSteering.offsetZ - prevOffZ) / steerDt;
      const rightX = -Math.cos(_heroNomYaw);
      const rightZ = Math.sin(_heroNomYaw);
      const latVel = dOffX * rightX + dOffZ * rightZ;
      const targetSteerYaw = _heroNomYaw + THREE.MathUtils.clamp(-latVel * 0.14, -0.26, 0.26);
      let yawDiff = targetSteerYaw - _mashairHeroVisualYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      _mashairHeroVisualYaw += yawDiff * (1 - Math.exp(-5.5 * steerDt));
    } else {
      _mashairHeroSteering.speedFactor +=
        (1 - _mashairHeroSteering.speedFactor) * (1 - Math.exp(-3.5 * steerDt));
      if (
        !currentHeroCfg.praying &&
        !crouching &&
        !currentHeroCfg.trimmingHair &&
        (Math.abs(_mashairHeroSteering.offsetX) > 1e-4 || Math.abs(_mashairHeroSteering.offsetZ) > 1e-4)
      ) {
        const relax = Math.exp(-1.2 * steerDt);
        _mashairHeroSteering.offsetX *= relax;
        _mashairHeroSteering.offsetZ *= relax;
        if (Math.hypot(_mashairHeroSteering.offsetX, _mashairHeroSteering.offsetZ) < 0.004) {
          _mashairHeroSteering.offsetX = 0;
          _mashairHeroSteering.offsetZ = 0;
        }
      }
      let yawDiff = _heroNomYaw - _mashairHeroVisualYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      _mashairHeroVisualYaw += yawDiff * (1 - Math.exp(-7.0 * steerDt));
    }

    const finalHeroX = _heroNomX + _mashairHeroSteering.offsetX;
    const finalHeroZ = _heroNomZ + _mashairHeroSteering.offsetZ;
    const finalSurfY = getMashairGroundHeightAt(currentSite, finalHeroX, finalHeroZ);
    const finalHeroY = _heroRawY !== null ? Math.max(finalSurfY, _heroRawY) : finalSurfY;
    heroRig.root.position.set(finalHeroX, finalHeroY, finalHeroZ);
    heroRig.root.rotation.y = _mashairHeroVisualYaw;

    _mashairHeroAnimInput.walking = Boolean(currentHeroCfg.walking && playing);
    _mashairHeroAnimInput.walkSpeedScale = heroIsWalkingNow
      ? THREE.MathUtils.lerp(0.55, 1.0, _mashairHeroSteering.speedFactor)
      : 1.0;
    _mashairHeroAnimInput.praying = currentHeroCfg.praying;
    _mashairHeroAnimInput.prayPhase = currentHeroCfg.prayPhase;
    _mashairHeroAnimInput.prayRakahs = currentHeroCfg.prayRakahs ?? 2;
    _mashairHeroAnimInput.raisingHands = currentHeroCfg.raisingHands;
    _mashairHeroAnimInput.crouching = crouching;
    _mashairHeroAnimInput.harwalah = currentHeroCfg.harwalah;
    _mashairHeroAnimInput.throwingPhase = throwingPhase;
    _mashairHeroAnimInput.hairShort =
      Boolean(currentHeroCfg.hairShort) &&
      currentHeroCfg.characterType !== 'woman' &&
      currentHeroCfg.characterType !== 'child_f';
    _mashairHeroAnimInput.trimmingHair = currentHeroCfg.trimmingHair;
    _mashairHeroAnimInput.wearingRegularClothes = currentHeroCfg.wearingRegularClothes;
    _mashairHeroAnimInput.characterType = currentHeroCfg.characterType;
    _mashairHeroAnimInput.facialHair = currentHeroCfg.facialHair ?? 'full_beard';
    heroRig.updateAnimation(_mashairHeroAnimInput, elapsed, false);

    if (currentSite === 'mina' && minaBarberShopGroup) {
      const isHalqStage = ritualKind === 'halq_tahallul_asghar';
      if (minaBarberOverheadGroup) {
        minaBarberOverheadGroup.visible = !(Boolean(isOverheadView) && isHalqStage);
      }
      if (minaBarberInteriorLight) {
        minaBarberInteriorLight.visible =
          q.tier < 2 &&
          minaBarberInteriorLight.intensity > 0.01 &&
          (currentLightingPreset !== 'day' || isHalqStage);
      }
      for (let b = 0; b < minaBarberRigs.length; b++) {
        const barber = minaBarberRigs[b];
        _barberAnimInput.facialHair = b === 0 ? 'light_beard' : 'mustache';
        barber.rig.updateAnimation(
          _barberAnimInput,
          elapsed + barber.phaseOffset,
          Boolean(isOverheadView)
        );
      }
    }

    if (currentSite === 'muzdalifah' && pebbleRing?.visible) {
      const pulse = 1 + Math.sin(elapsed * 3.5) * 0.08;
      pebbleRing.scale.set(pulse, pulse, 1);
    }
  };

  const dispose = () => {
    (['mina', 'arafat', 'muzdalifah', 'jamarat'] as MashairOutsideId[]).forEach(evictSite);
    disposeTrackedItems(disposables);
  };

  const setPrayerSyncMode = (mode: PrayerSyncMode) => {
    _mashairPrayerSyncMode = mode;
  };

  return {
    root,
    sunLight,
    siteGroups,
    interactiveMeshes,
    applyLighting,
    setActiveSite,
    setHeroConfig,
    setPrayerSyncMode,
    triggerPebbleThrow,
    resetJamaratPebbles,
    triggerPickPebbles,
    getCameraPreset,
    getHeroWorldPosition,
    getHeroCrowdSpeedFactor: () => _mashairHeroSteering.speedFactor,
    resolveTourCameraOcclusion,
    update,
    dispose,
  };
}
