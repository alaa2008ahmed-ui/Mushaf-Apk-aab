import * as THREE from 'three';
import {
  createAbayaClothTextures,
  createBatikPatternTexture,
  createContactShadowTexture,
  createHairStrandTexture,
  createIhramClothTextures,
  createSarongCheckTexture,
  createShemaghPatternTexture,
  createSkinPbrTextures,
} from '../../masjidHaram/masjidHaram3DTextures';
import {
  computeUnifiedHeroPrayerJoints,
  createEmptyHeroPrayerJoints,
  createEmptySalahPose,
  evaluateUnifiedSalahCycle,
  type PrayerRakahCount,
  type PrayerSyncMode,
  type UnifiedHeroPrayerJoints,
  type UnifiedSalahPose,
  UnifiedPrayerAnimator,
} from '../crowdAndPrayer/unifiedPrayerSystem';
import {
  computeGaitJoints,
  computeIdleJoints,
  computeLieDownTransitionJoints,
  computeSittingJoints,
  computeSleepingJoints,
  computeStateCrossFadeLambda,
  computeStepLength,
  computeStrideFrequency,
  createEmptyHumanJoints,
  type LocomotionState,
  type SitActivity,
  type SitPostureStyle,
  type SleepPostureStyle,
} from './unifiedHumanLocomotionSystem';

export {
  evaluateUnifiedSalahCycle,
  UnifiedPrayerAnimator,
  type LocomotionState,
  type PrayerRakahCount,
  type PrayerSyncMode,
  type SitActivity,
  type SitPostureStyle,
  type SleepPostureStyle,
  type UnifiedSalahPose,
};

export type HeroCharacterType = 'man' | 'woman' | 'child_m' | 'child_f';

export type MaleOutfitStyle =
  | 'ihram'
  | 'thobe'
  | 'shalwar_kameez'
  | 'batik'
  | 'baju_sarong'
  | 'african_kaftan'
  | 'turkish_modern'
  | 'shirt_trousers'
  | 'tshirt_jeans'
  | 'formal_suit'
  | 'tracksuit';

export type MaleHeadgearStyle = 'none' | 'taqiyah' | 'shemagh' | 'ghutra' | 'songkok';
export type MaleFacialHairStyle = 'full_beard' | 'light_beard' | 'mustache' | 'none';
export type FemaleOutfitStyle =
  | 'abaya_hijab'
  | 'abaya_niqab'
  | 'female_ihram'
  | 'female_ihram_niqab';
export type FootwearStyle = 'barefoot' | 'sandal' | 'sneaker' | 'dress_shoe' | 'female_flat';
export type HeroHairStyle = 'long' | 'short_stubble' | 'shaved';

export interface HeroCharacterAppearanceOptions {
  barefoot?: boolean;
  wearingSocks?: boolean;
  maleOutfit?: MaleOutfitStyle;
  maleHeadgear?: MaleHeadgearStyle;
  femaleStyle?: FemaleOutfitStyle;
  facialHair?: MaleFacialHairStyle;
  hairStyle?: HeroHairStyle;
  footwear?: FootwearStyle;
  showApron?: boolean;
  shortSleeves?: boolean;
  hasDjellabaHood?: boolean;
}

export interface CharacterTextureBundle {
  ihramColorMap: THREE.CanvasTexture;
  ihramBumpMap: THREE.CanvasTexture;
  ihramRoughnessMap: THREE.CanvasTexture;
  abayaColorMap?: THREE.CanvasTexture;
  abayaBumpMap: THREE.CanvasTexture;
  abayaRoughnessMap: THREE.CanvasTexture;
  shemaghPatternMap: THREE.CanvasTexture;
  batikPatternMap: THREE.CanvasTexture;
  sarongPatternMap: THREE.CanvasTexture;
  skinColorMap: THREE.CanvasTexture;
  skinRoughnessMap: THREE.CanvasTexture;
  hairBumpMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
}

export interface SalahCyclePose {
  takbirRaise: number;
  qiyamFold: number;
  rukuAmt: number;
  kneelAmt: number;
  sujoodAmt: number;
  julusSitAmt: number;
  tasleemYaw: number;
}

/**
 * Evaluates an authentic Islamic prayer cycle via the centralized UnifiedPrayerSystem.
 * Defaults to 2 Rak'ahs for backward compatibility; pass `rakahs` (2 | 3 | 4) for full sequences.
 */
export function evaluateSalahCycle(
  rawPhase: number,
  out?: SalahCyclePose,
  rakahs: PrayerRakahCount = 2
): SalahCyclePose {
  const unified = evaluateUnifiedSalahCycle(rawPhase, rakahs, _salahCompatScratch);
  if (out) {
    out.takbirRaise = unified.takbirRaise;
    out.qiyamFold = unified.qiyamFold;
    out.rukuAmt = unified.rukuAmt;
    out.kneelAmt = unified.kneelAmt;
    out.sujoodAmt = unified.sujoodAmt;
    out.julusSitAmt = unified.julusSitAmt;
    out.tasleemYaw = unified.tasleemYaw;
    return out;
  }
  return {
    takbirRaise: unified.takbirRaise,
    qiyamFold: unified.qiyamFold,
    rukuAmt: unified.rukuAmt,
    kneelAmt: unified.kneelAmt,
    sujoodAmt: unified.sujoodAmt,
    julusSitAmt: unified.julusSitAmt,
    tasleemYaw: unified.tasleemYaw,
  };
}

const _salahCompatScratch: UnifiedSalahPose = createEmptySalahPose();
const _heroUnifiedPose: UnifiedSalahPose = createEmptySalahPose();
const _heroPrayerJoints = createEmptyHeroPrayerJoints();
const _heroHumanJoints = createEmptyHumanJoints();

const dampVal = (cur: number, target: number, lambda: number, dt: number, snap: boolean): number =>
  snap ? target : THREE.MathUtils.damp(cur, target, lambda, dt);

export interface HeroCharacterAnimationInput {
  visible: boolean;
  walking: boolean;
  praying?: boolean;
  prayPhase?: number; // 0..1 single complete prayer progress
  prayRakahs?: PrayerRakahCount; // 2 (default), 3 (Maghrib), or 4 (Dhuhr/Asr/Isha)
  sittingDhikr?: boolean;
  /** General anatomical floor sitting (`cross_legged` / `knees_bent` / `lean_rest` / `iftirash`) */
  sitting?: boolean;
  sitStyle?: SitPostureStyle;
  sitActivity?: SitActivity;
  /** Grounded anatomical sleeping/rest (`right_side` Sunnah w/ palm under cheek, or `supine`) */
  sleeping?: boolean;
  sleepStyle?: SleepPostureStyle;
  /** Optional 0..1 progress through smooth 4-stage stand -> sit -> brace hand -> lie-down transition */
  sleepTransition?: number;
  raisingHands?: boolean;
  pointingRightHand?: boolean;
  drinking?: boolean;
  crouching?: boolean;
  throwingPhase?: number; // 0 = not throwing, 0..1 = active arm throw arc
  trimmingHair?: boolean; // gentle female Tahallul hair-tip trimming gesture
  harwalah?: boolean;
  idtiba?: boolean;
  hairShort?: boolean;
  hairStyle?: HeroHairStyle;
  wearingRegularClothes?: boolean;
  barefoot?: boolean;
  maleOutfit?: MaleOutfitStyle;
  maleHeadgear?: MaleHeadgearStyle;
  femaleStyle?: FemaleOutfitStyle;
  facialHair?: MaleFacialHairStyle;
  footwear?: FootwearStyle;
  characterType?: HeroCharacterType;
  walkSpeedScale?: number;
  /** Optional explicit world travel speed (m/s) for exact stride-frequency locking */
  speedMps?: number;
  /** Optional pre-solved prayer joint angles (e.g. Makkah Imam master clock at 0.00s lag) */
  externalPrayerJoints?: UnifiedHeroPrayerJoints;
}

export interface HeroCharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  beacon: THREE.Mesh;
  halo: THREE.Mesh;
  shadow: THREE.Mesh;
  setAppearance: (
    type: HeroCharacterType,
    idtiba: boolean,
    hairShort: boolean,
    regularClothes?: boolean,
    options?: HeroCharacterAppearanceOptions
  ) => void;
  updateAnimation: (
    input: HeroCharacterAnimationInput,
    elapsed: number,
    isOverheadRitual: boolean
  ) => void;
}

export interface HeroCharacterRigOptions {
  showIndicators?: boolean;
  skinHex?: number;
  hairHex?: number;
  thobeHex?: number;
  abayaHex?: number;
  hijabHex?: number;
  shirtHex?: number;
  pantsHex?: number;
  suitHex?: number;
  shoeHex?: number;
  apronHex?: number;
  showApron?: boolean;
  facialHair?: MaleFacialHairStyle;
  shadowGeo?: THREE.BufferGeometry;
  shadowMat?: THREE.Material;
}

export interface CrowdCharacterGeometries {
  cHeadGeo: THREE.BufferGeometry;
  cFaceScleraGeo: THREE.BufferGeometry;
  cFaceDetailGeo: THREE.BufferGeometry;
  cFaceGlintGeo: THREE.BufferGeometry;
  cFaceLipsGeo: THREE.BufferGeometry;
  cMaleBeardGeo: THREE.BufferGeometry;
  cLightBeardGeo: THREE.BufferGeometry;
  cMustacheGeo: THREE.BufferGeometry;
  cHairCapGeo: THREE.BufferGeometry;
  cShortHairGeo: THREE.BufferGeometry;
  cTorsoGeo: THREE.BufferGeometry;
  cShirtTorsoGeo: THREE.BufferGeometry;
  cSuitJacketGeo: THREE.BufferGeometry;
  cIzarGeo: THREE.BufferGeometry;
  cThobeGeo: THREE.BufferGeometry;
  cThobeLowerGeo: THREE.BufferGeometry;
  cKameezSkirtGeo: THREE.BufferGeometry;
  cSarongWrapGeo: THREE.BufferGeometry;
  cDjellabaHoodGeo: THREE.BufferGeometry;
  cTrouserPelvisGeo: THREE.BufferGeometry;
  cTrouserTubeGeo: THREE.BufferGeometry;
  cSashGeo: THREE.BufferGeometry;
  cCoveredRidaGeo: THREE.BufferGeometry;
  cAbayaGeo: THREE.BufferGeometry;
  cAbayaLowerGeo: THREE.BufferGeometry;
  cHijabGeo: THREE.BufferGeometry;
  cKhimarGeo: THREE.BufferGeometry;
  cNiqabGeo: THREE.BufferGeometry;
  cArmGeo: THREE.BufferGeometry;
  cUpperSleeveGeo: THREE.BufferGeometry;
  cHandGeo: THREE.BufferGeometry;
  cHandRGeo: THREE.BufferGeometry;
  cLegBareGeo: THREE.BufferGeometry;
  cSandalGeo: THREE.BufferGeometry;
  cSneakerGeo: THREE.BufferGeometry;
  cDressShoeGeo: THREE.BufferGeometry;
  cFemaleFlatGeo: THREE.BufferGeometry;
  cTaqiyahGeo: THREE.BufferGeometry;
  cSongkokGeo: THREE.BufferGeometry;
  cShemaghGeo: THREE.BufferGeometry;
  cAgalGeo: THREE.BufferGeometry;
  cSeatedLowerGeo: THREE.BufferGeometry;
  cFemaleKneelingAbayaGeo: THREE.BufferGeometry;
  wcThighGeo: THREE.BufferGeometry;
  wcSeatedCalfGeo: THREE.BufferGeometry;
  wcSeatedArmGeo: THREE.BufferGeometry;
  wcSeatedHandGeo: THREE.BufferGeometry;
  cShadowGeo: THREE.BufferGeometry;
  // Articulated hero-parity instanced prayer limb geometries (shared across all 4 3D models)
  pPelvisWrapGeo: THREE.BufferGeometry;
  pUpperArmGeo: THREE.BufferGeometry;
  pShortSleeveGeo: THREE.BufferGeometry;
  pForearmGeo: THREE.BufferGeometry;
  pHandLGeo: THREE.BufferGeometry;
  pHandRGeo: THREE.BufferGeometry;
  pTashFistRGeo: THREE.BufferGeometry;
  pSababahRGeo: THREE.BufferGeometry;
  pThighGeo: THREE.BufferGeometry;
  pCalfGeo: THREE.BufferGeometry;
  pFootGeo: THREE.BufferGeometry;
}

export interface LowDetailCrowdCharacterGeometries {
  cHeadGeoLow: THREE.BufferGeometry;
  cTorsoGeoLow: THREE.BufferGeometry;
  cIzarGeoLow: THREE.BufferGeometry;
  cThobeGeoLow: THREE.BufferGeometry;
  cThobeLowerGeoLow: THREE.BufferGeometry;
  cTrouserPelvisGeoLow: THREE.BufferGeometry;
  cAbayaGeoLow: THREE.BufferGeometry;
  cAbayaLowerGeoLow: THREE.BufferGeometry;
  cHijabGeoLow: THREE.BufferGeometry;
  cKhimarGeoLow: THREE.BufferGeometry;
  cArmGeoLow: THREE.BufferGeometry;
  cHandGeoLow: THREE.BufferGeometry;
  cLegBareGeoLow: THREE.BufferGeometry;
  cSeatedLowerGeoLow: THREE.BufferGeometry;
}

export interface SharedCharacterAssetsHandle {
  charTextures: CharacterTextureBundle;
  crowdGeos: CrowdCharacterGeometries;
  crowdLowGeos: LowDetailCrowdCharacterGeometries;
  release: () => void;
}

export function mergeSculptedParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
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
      const idx3 = (offset + v) * 3;
      const idx2 = (offset + v) * 2;
      posArr[idx3] = p.getX(v);
      posArr[idx3 + 1] = p.getY(v);
      posArr[idx3 + 2] = p.getZ(v);
      if (n) {
        normArr[idx3] = n.getX(v);
        normArr[idx3 + 1] = n.getY(v);
        normArr[idx3 + 2] = n.getZ(v);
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
}

/**
 * Sculpts realistic multi-harmonic cloth folds & vertical/diagonal wrinkles into a mesh.
 */
function applyClothFolds(
  geo: THREE.BufferGeometry,
  freqTheta: number,
  ampTheta: number,
  twistY: number,
  yFadeMin = 0,
  yFadeMax = 1
): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.025) continue;
    const theta = Math.atan2(z, x);
    const yNorm = THREE.MathUtils.clamp((y - yFadeMin) / Math.max(0.01, yFadeMax - yFadeMin), 0, 1);
    const fade = 0.45 + 0.55 * Math.sin(yNorm * Math.PI * 0.85 + 0.25);
    const fold =
      Math.sin(theta * freqTheta + y * twistY) * ampTheta +
      Math.cos(theta * (freqTheta * 1.75) - y * (twistY * 0.7)) * (ampTheta * 0.45);
    const scale = 1 + (fold * fade) / r;
    pos.setX(i, x * scale);
    pos.setZ(i, z * scale);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth curved cloth drape strip (replaces flat boxy tails/plackets with tapered soft folds).
 */
function createDrapedClothTailGeometry(
  width: number,
  height: number,
  thickness = 0.014,
  curveZ = 0.012
): THREE.BufferGeometry {
  const segW = 6;
  const segH = 8;
  const g = new THREE.BoxGeometry(width, height, thickness, segW, segH, 1);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const vNorm = THREE.MathUtils.clamp((y + height * 0.5) / height, 0, 1); // 0 bottom, 1 top
    const taper = THREE.MathUtils.lerp(1.06, 0.88, vNorm);
    const xArch = Math.pow(Math.abs(x) / Math.max(0.01, width * 0.5), 1.6);
    const fold = Math.sin(x * 42 + y * 10) * 0.0042 * (1 - vNorm * 0.4);
    const drape = -Math.sin(vNorm * Math.PI) * curveZ;
    pos.setX(i, x * taper);
    pos.setZ(i, z - xArch * 0.012 + fold + drape);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/**
 * Sculpts an anatomical cranium + cheekbones + brow ridge + orbital sockets + jaw + chin from a sphere.
 */
function sculptAnatomicalCranium(
  radius: number,
  wSeg: number,
  hSeg: number,
  isChild = false
): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(radius, wSeg, hSeg);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const nx = x / radius;
    const ny = y / radius;
    const nz = z / radius;

    // Head proportion: slight oval cranium, softer/rounder for children
    x *= isChild ? 0.94 : 0.87;
    y *= isChild ? 1.02 : 1.07;
    z *= isChild ? 0.98 : 0.99;

    // Temporal flatness near temples for natural facial framing
    if (ny > -0.1 && ny < 0.45 && Math.abs(nx) > 0.65 && nz > -0.25) {
      x -= Math.sign(x) * radius * 0.032 * (Math.abs(nx) - 0.65);
    }

    // Brow ridge & glabella protruding gently forward
    if (nz > 0.35 && ny > 0.14 && ny < 0.55) {
      z += radius * 0.070 * (nz - 0.35);
    }

    // Smooth orbital eye socket recess (left/right of nose bridge)
    if (nz > 0.42 && ny > -0.06 && ny < 0.25 && Math.abs(nx) > 0.13 && Math.abs(nx) < 0.58) {
      const eyeCenter = 1 - Math.abs(Math.abs(nx) - 0.33) / 0.25;
      const vertCenter = 1 - Math.abs(ny - 0.09) / 0.16;
      const recess = Math.max(0, eyeCenter) * Math.max(0, vertCenter);
      z -= radius * 0.092 * recess;
    }

    // Zygomatic cheekbones
    if (nz > 0.25 && ny > -0.24 && ny < 0.06 && Math.abs(nx) > 0.30 && Math.abs(nx) < 0.72) {
      const cheek = Math.max(0, 1 - Math.abs(Math.abs(nx) - 0.5) / 0.22);
      x += Math.sign(x) * radius * 0.038 * cheek;
      z += radius * 0.048 * cheek;
    }

    // Subtle upper maxilla / philtrum fullness above lips
    if (nz > 0.55 && ny > -0.52 && ny < -0.24 && Math.abs(nx) < 0.28) {
      const mFactor = (1 - Math.abs(nx) / 0.28) * Math.sin(((ny + 0.52) / 0.28) * Math.PI);
      z += radius * 0.025 * mFactor;
    }

    // Taper lower jaw & sculpt defined anatomical chin prominence
    if (ny < -0.15) {
      const tJaw = Math.min(1, (-0.15 - ny) / 0.85);
      const jawNarrow = isChild ? 0.22 : 0.32;
      x *= 1 - tJaw * jawNarrow;
      if (nz > 0.2) {
        z += radius * (isChild ? 0.035 : 0.082) * tJaw * (nz - 0.2);
      }
      y -= radius * (isChild ? 0.045 : 0.115) * tJaw * (nz > 0 ? 1 : 0.4);
    }

    // Back occipital curve slightly elongated
    if (nz < -0.2 && ny > -0.3) {
      z -= radius * 0.055 * (-nz - 0.2);
    }

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/**
 * Seamless lofted anatomical nose (glabella root -> nasal bridge -> dorsal tip -> septum + lateral alae nostrils).
 */
function createSculptedNoseGeometry(scale = 1, highDetail = true): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const seg = highDetail ? 10 : 7;
  const rows = highDetail ? 7 : 5;
  const rings = [
    { y: 0.024, z: 0.104, rx: 0.0085, rz: 0.008 }, // glabella between brows
    { y: 0.011, z: 0.108, rx: 0.0080, rz: 0.011 }, // upper bridge
    { y: -0.004, z: 0.114, rx: 0.0090, rz: 0.013 }, // mid dorsum
    { y: -0.018, z: 0.120, rx: 0.0115, rz: 0.015 }, // supratip break
    { y: -0.026, z: 0.122, rx: 0.0120, rz: 0.013 }, // nasal tip
    { y: -0.033, z: 0.111, rx: 0.0075, rz: 0.008 }, // columella / base
  ];
  const stride = seg + 1;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const fIdx = v * (rings.length - 1);
    const i0 = Math.min(rings.length - 2, Math.floor(fIdx));
    const t = fIdx - i0;
    const r0 = rings[i0];
    const r1 = rings[i0 + 1];
    const cy = THREE.MathUtils.lerp(r0.y, r1.y, t) * scale;
    const cz = THREE.MathUtils.lerp(r0.z, r1.z, t) * scale;
    const rx = THREE.MathUtils.lerp(r0.rx, r1.rx, t) * scale;
    const rz = THREE.MathUtils.lerp(r0.rz, r1.rz, t) * scale;
    for (let c = 0; c <= seg; c++) {
      const u = c / seg;
      const theta = u * Math.PI * 2;
      pos.push(Math.cos(theta) * rx, cy, cz + Math.sin(theta) * rz);
      uvs.push(u, v);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < seg; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  }
  const bridge = new THREE.BufferGeometry();
  bridge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bridge.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  bridge.setIndex(idx);
  bridge.computeVertexNormals();
  parts.push(bridge);

  // Soft lateral nostril wings (alae)
  [-1, 1].forEach((side) => {
    const ala = new THREE.SphereGeometry(0.0085 * scale, highDetail ? 8 : 6, 6);
    ala.scale(1.0, 0.85, 1.12);
    ala.translate(side * 0.0115 * scale, -0.027 * scale, 0.112 * scale);
    parts.push(ala);
  });

  return mergeSculptedParts(parts);
}

/**
 * Creates sculpted 3D human head mesh (cranium, seamless nose & nostrils, helix ears, contoured neck-to-trapezius base).
 */
function createSculptedHeadGeometry(scale = 1, highDetail = true, isChild = false): THREE.BufferGeometry {
  const wSeg = highDetail ? 24 : 10;
  const hSeg = highDetail ? 18 : 8;

  const parts: THREE.BufferGeometry[] = [];
  parts.push(sculptAnatomicalCranium(0.118 * scale, wSeg, hSeg, isChild));
  parts.push(createSculptedNoseGeometry(scale, highDetail));

  // Sculpted ears (outer helix rim + inner concha shell + earlobe)
  [-1, 1].forEach((side) => {
    const ear = new THREE.SphereGeometry(0.024 * scale, highDetail ? 10 : 7, 8);
    ear.scale(0.36, 1.05, 0.68);
    ear.rotateY(side * 0.18);
    ear.translate(side * 0.103 * scale, -0.014 * scale, -0.008 * scale);
    parts.push(ear);

    if (highDetail) {
      const helix = new THREE.TorusGeometry(0.018 * scale, 0.0042 * scale, 5, 10, Math.PI * 1.45);
      helix.scale(0.65, 1.15, 0.85);
      helix.rotateY(side * (Math.PI * 0.5 - 0.18));
      helix.translate(side * 0.106 * scale, -0.012 * scale, -0.009 * scale);
      parts.push(helix);

      const lobe = new THREE.SphereGeometry(0.0072 * scale, 6, 5);
      lobe.scale(0.65, 1.0, 0.82);
      lobe.translate(side * 0.103 * scale, -0.036 * scale, -0.005 * scale);
      parts.push(lobe);
    }
  });

  // Sculpted neck tapering softly down into trapezius/clavicle base (strictly bottom-to-top)
  const neckProfile = [
    new THREE.Vector2(0.0, -0.215 * scale),
    new THREE.Vector2(0.090 * scale, -0.205 * scale),
    new THREE.Vector2(0.082 * scale, -0.175 * scale),
    new THREE.Vector2(0.068 * scale, -0.148 * scale),
    new THREE.Vector2(0.056 * scale, -0.118 * scale),
    new THREE.Vector2(0.052 * scale, -0.075 * scale),
    new THREE.Vector2(0.0, -0.064 * scale),
  ];
  const neck = new THREE.LatheGeometry(neckProfile, highDetail ? 16 : 8);
  neck.scale(0.98, 1, 1.04);
  neck.translate(0, 0, -0.005 * scale);
  parts.push(neck);

  return mergeSculptedParts(parts);
}

/**
 * Eye sclera (almond-shaped white eyeballs seated inside the sculpted sockets).
 */
function createFaceScleraGeometry(scale = 1, highDetail = true): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    const sclera = new THREE.SphereGeometry(0.0148 * scale, highDetail ? 12 : 8, 8);
    sclera.scale(1.20, 0.72, 0.74);
    sclera.translate(side * 0.036 * scale, 0.011 * scale, 0.098 * scale);
    parts.push(sclera);
  });
  return mergeSculptedParts(parts);
}

/**
 * Iris/pupil, upper eyelid creases, and contoured 3D eyebrows.
 */
function createFaceIrisAndBrowsGeometry(scale = 1, highDetail = true): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    // Rich dark iris + pupil
    const iris = new THREE.SphereGeometry(0.0085 * scale, highDetail ? 10 : 7, 7);
    iris.scale(1.0, 1.0, 0.56);
    iris.translate(side * 0.036 * scale, 0.011 * scale, 0.1066 * scale);
    parts.push(iris);

    // Subtle upper eyelid arc
    const lidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.021 * scale, 0.0135 * scale, 0.104 * scale),
      new THREE.Vector3(side * 0.036 * scale, 0.0198 * scale, 0.1065 * scale),
      new THREE.Vector3(side * 0.051 * scale, 0.0132 * scale, 0.099 * scale),
    ]);
    parts.push(new THREE.TubeGeometry(lidCurve, highDetail ? 7 : 4, 0.0027 * scale, 5, false));

    // Curved anatomical eyebrow arching gently laterally
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.017 * scale, 0.032 * scale, 0.108 * scale),
      new THREE.Vector3(side * 0.036 * scale, 0.0385 * scale, 0.107 * scale),
      new THREE.Vector3(side * 0.056 * scale, 0.032 * scale, 0.098 * scale),
    ]);
    parts.push(new THREE.TubeGeometry(browCurve, highDetail ? 8 : 5, 0.0046 * scale, 5, false));
  });
  return mergeSculptedParts(parts);
}

/**
 * Crisp specular corneal catchlights giving human eyes lifelike sparkle (لمعة العين).
 */
function createFaceEyeGlintGeometry(scale = 1, highDetail = true): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  [-1, 1].forEach((side) => {
    const glint = new THREE.SphereGeometry(0.0024 * scale, highDetail ? 7 : 5, 5);
    glint.scale(1.0, 1.0, 0.55);
    glint.translate((side * 0.036 + 0.0028) * scale, 0.014 * scale, 0.1105 * scale);
    parts.push(glint);
  });
  return mergeSculptedParts(parts);
}

/**
 * Natural 3D upper & lower lips with contoured Cupid's bow and oral commissures.
 */
function createFaceLipsGeometry(scale = 1, highDetail = true): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const upperLip = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.020 * scale, -0.0545 * scale, 0.098 * scale),
    new THREE.Vector3(-0.0075 * scale, -0.0498 * scale, 0.1065 * scale),
    new THREE.Vector3(0, -0.0518 * scale, 0.1075 * scale),
    new THREE.Vector3(0.0075 * scale, -0.0498 * scale, 0.1065 * scale),
    new THREE.Vector3(0.020 * scale, -0.0545 * scale, 0.098 * scale),
  ]);
  parts.push(new THREE.TubeGeometry(upperLip, highDetail ? 9 : 5, 0.0042 * scale, 5, false));

  const lowerLip = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0175 * scale, -0.056 * scale, 0.097 * scale),
    new THREE.Vector3(-0.006 * scale, -0.0598 * scale, 0.1055 * scale),
    new THREE.Vector3(0.006 * scale, -0.0598 * scale, 0.1055 * scale),
    new THREE.Vector3(0.0175 * scale, -0.056 * scale, 0.097 * scale),
  ]);
  parts.push(new THREE.TubeGeometry(lowerLip, highDetail ? 8 : 5, 0.005 * scale, 5, false));

  return mergeSculptedParts(parts);
}

/**
 * Sculpted realistic hair with natural strand ridges, temple sideburns, and back flow.
 */
function createSculptedHairGeometry(
  scale = 1,
  croppedShort = false,
  highDetail = true
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const crown = new THREE.SphereGeometry(
    0.123 * scale,
    highDetail ? 18 : 10,
    highDetail ? 12 : 7,
    0,
    Math.PI * 2,
    0,
    croppedShort ? Math.PI * 0.50 : Math.PI * 0.56
  );
  crown.scale(0.90, 1.07, 1.01);
  // Subtle wavy hair strand grooves on surface
  const pos = crown.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const strand = Math.sin(ang * 16 + y * 24) * 0.0032 * scale;
    const r = Math.hypot(x, z) || 1;
    pos.setX(i, x + (x / r) * strand);
    pos.setZ(i, z + (z / r) * strand);
  }
  pos.needsUpdate = true;
  crown.computeVertexNormals();
  crown.rotateX(-0.24);
  crown.translate(0, 0.019 * scale, -0.014 * scale);
  parts.push(crown);

  if (!croppedShort) {
    // Back layered hair volume & nape strands
    const backFlow = new THREE.CylinderGeometry(
      0.114 * scale,
      0.122 * scale,
      0.125 * scale,
      highDetail ? 14 : 8,
      2,
      false,
      Math.PI * 0.54,
      Math.PI * 0.92
    );
    applyClothFolds(backFlow, 14, 0.004 * scale, 10, -0.07 * scale, 0.06 * scale);
    backFlow.scale(0.90, 1, 0.95);
    backFlow.translate(0, -0.045 * scale, -0.022 * scale);
    parts.push(backFlow);

    // Sideburn locks framing temples
    [-1, 1].forEach((side) => {
      const lock = new THREE.SphereGeometry(0.024 * scale, 8, 6);
      lock.scale(0.45, 1.65, 0.88);
      lock.translate(side * 0.098 * scale, 0.005 * scale, 0.024 * scale);
      parts.push(lock);
    });
  }

  return mergeSculptedParts(parts);
}

/**
 * Realistic male facial hair variants: full beard, light trimmed beard/stubble, or groomed mustache only.
 */
function createFacialHairGeometry(
  scale = 1,
  style: Exclude<MaleFacialHairStyle, 'none'> = 'full_beard',
  highDetail = true
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  if (style === 'full_beard' || style === 'light_beard') {
    const isLight = style === 'light_beard';
    const jawBeard = new THREE.CylinderGeometry(
      (isLight ? 0.079 : 0.084) * scale,
      (isLight ? 0.066 : 0.071) * scale,
      (isLight ? 0.056 : 0.074) * scale,
      highDetail ? 14 : 8,
      2,
      false,
      -Math.PI * 0.43,
      Math.PI * 0.86
    );
    applyClothFolds(
      jawBeard,
      18,
      (isLight ? 0.0014 : 0.0026) * scale,
      8,
      -0.04 * scale,
      0.04 * scale
    );
    jawBeard.scale(0.88, 1, 0.94);
    jawBeard.translate(0, (isLight ? -0.066 : -0.071) * scale, 0.020 * scale);
    parts.push(jawBeard);

    const chinBeard = new THREE.SphereGeometry(
      (isLight ? 0.036 : 0.046) * scale,
      highDetail ? 12 : 8,
      8
    );
    chinBeard.scale(isLight ? 0.90 : 0.92, isLight ? 0.72 : 0.95, isLight ? 0.62 : 0.80);
    chinBeard.translate(0, (isLight ? -0.088 : -0.096) * scale, 0.066 * scale);
    parts.push(chinBeard);
  }

  // Natural mustache framing upper lip (shared across full beard, light beard, and mustache-only)
  const rStache = style === 'mustache' ? 0.0064 : style === 'light_beard' ? 0.0046 : 0.0060;
  const stache = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.032 * scale, -0.0485 * scale, 0.090 * scale),
    new THREE.Vector3(-0.013 * scale, -0.0422 * scale, 0.105 * scale),
    new THREE.Vector3(0.013 * scale, -0.0422 * scale, 0.105 * scale),
    new THREE.Vector3(0.032 * scale, -0.0485 * scale, 0.090 * scale),
  ]);
  parts.push(new THREE.TubeGeometry(stache, highDetail ? 8 : 6, rStache * scale, 5, false));

  return mergeSculptedParts(parts);
}

/**
 * Anatomically sculpted human torso (centered at y = 0, spanning -0.25 pelvis to +0.265 collar):
 * Natural sloping trapezius shoulders, collarbone contour, pectoral fullness, tapered waist, and spinal S-curve.
 */
function createAnatomicalTorsoGeometry(
  isFemale = false,
  isChild = false,
  highDetail = true
): THREE.BufferGeometry {
  const segR = highDetail ? 20 : 10;
  const rings: Array<{ y: number; rx: number; rz: number; zOff: number }> = isFemale
    ? [
        { y: -0.320, rx: 0.0, rz: 0.0, zOff: -0.005 },
        { y: -0.315, rx: 0.140, rz: 0.106, zOff: -0.005 },
        { y: -0.245, rx: 0.155, rz: 0.122, zOff: -0.005 },
        { y: -0.155, rx: 0.146, rz: 0.114, zOff: -0.008 },
        { y: -0.065, rx: 0.132, rz: 0.102, zOff: -0.004 }, // feminine waist
        { y: 0.045, rx: 0.152, rz: 0.118, zOff: 0.008 },
        { y: 0.145, rx: 0.168, rz: 0.120, zOff: 0.006 },
        { y: 0.195, rx: 0.165, rz: 0.108, zOff: 0.001 },
        { y: 0.228, rx: 0.138, rz: 0.090, zOff: -0.004 }, // sloping trapezius
        { y: 0.265, rx: 0.072, rz: 0.068, zOff: -0.006 }, // neck collar
        { y: 0.270, rx: 0.0, rz: 0.0, zOff: -0.006 },
      ]
    : isChild
      ? [
          { y: -0.310, rx: 0.0, rz: 0.0, zOff: 0 },
          { y: -0.305, rx: 0.128, rz: 0.100, zOff: 0 },
          { y: -0.235, rx: 0.138, rz: 0.115, zOff: 0 },
          { y: -0.12, rx: 0.135, rz: 0.112, zOff: 0 },
          { y: 0.02, rx: 0.142, rz: 0.114, zOff: 0.004 },
          { y: 0.14, rx: 0.155, rz: 0.112, zOff: 0.004 },
          { y: 0.205, rx: 0.148, rz: 0.098, zOff: -0.002 },
          { y: 0.235, rx: 0.118, rz: 0.084, zOff: -0.004 },
          { y: 0.260, rx: 0.074, rz: 0.070, zOff: -0.005 },
          { y: 0.265, rx: 0.0, rz: 0.0, zOff: -0.005 },
        ]
      : [
          { y: -0.320, rx: 0.0, rz: 0.0, zOff: -0.006 },
          { y: -0.315, rx: 0.142, rz: 0.108, zOff: -0.006 },
          { y: -0.245, rx: 0.158, rz: 0.122, zOff: -0.006 }, // iliac pelvis
          { y: -0.145, rx: 0.150, rz: 0.116, zOff: -0.008 }, // lower abdomen
          { y: -0.045, rx: 0.148, rz: 0.114, zOff: -0.002 }, // tapered waist
          { y: 0.065, rx: 0.178, rz: 0.132, zOff: 0.010 }, // ribcage / lats
          { y: 0.155, rx: 0.194, rz: 0.134, zOff: 0.008 }, // pectoral chest
          { y: 0.200, rx: 0.190, rz: 0.116, zOff: 0.000 }, // upper clavicle slope
          { y: 0.234, rx: 0.154, rz: 0.094, zOff: -0.005 }, // sloping trapezius
          { y: 0.268, rx: 0.082, rz: 0.076, zOff: -0.006 }, // collar base
          { y: 0.273, rx: 0.0, rz: 0.0, zOff: -0.006 },
        ];

  const ringCount = rings.length;
  const cols = segR + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < ringCount; r++) {
    const ring = rings[r];
    const v = r / (ringCount - 1);
    for (let c = 0; c < cols; c++) {
      const u = c / segR;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const frontBulge = sinT > 0 && r >= 3 && r <= 4 ? 1 + 0.08 * sinT : 1;
      const x = cosT * ring.rx;
      const y = ring.y;
      const z = sinT * ring.rz * frontBulge + ring.zOff;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < ringCount - 1; r++) {
    for (let c = 0; c < segR; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const torsoLoft = new THREE.BufferGeometry();
  torsoLoft.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  torsoLoft.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  torsoLoft.setIndex(indices);
  torsoLoft.computeVertexNormals();

  // Natural anatomical deltoid shoulder caps sloping slightly downward
  const shX = isFemale ? 0.175 : isChild ? 0.160 : 0.200;
  const shR = isFemale ? 0.056 : isChild ? 0.052 : 0.066;
  const shL = new THREE.SphereGeometry(shR, highDetail ? 10 : 8, 8);
  shL.scale(0.95, 1.04, 0.92);
  shL.translate(shX, 0.192, -0.002);
  const shRgt = new THREE.SphereGeometry(shR, highDetail ? 10 : 8, 8);
  shRgt.scale(0.95, 1.04, 0.92);
  shRgt.translate(-shX, 0.192, -0.002);

  return mergeSculptedParts([torsoLoft, shL, shRgt]);
}

/**
 * Sculpted Hand with Palm + Thumb + 4 Natural Two-Segment Gently Curled Fingers (origin at wrist y = 0).
 */
function createSculptedHandGeometry(side: -1 | 1, highDetail = true, scale = 1): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const seg = highDetail ? 8 : 6;

  // Sculpted palm
  const palm = new THREE.SphereGeometry(0.035 * scale, seg, seg);
  palm.scale(0.45, 1.30, 0.90);
  palm.translate(0, -0.043 * scale, 0.003 * scale);
  parts.push(palm);

  // Thumb angled naturally forward/inward
  const thumb = new THREE.CapsuleGeometry(0.0084 * scale, 0.028 * scale, 3, 5);
  thumb.rotateX(-0.55);
  thumb.rotateZ(side * -0.45);
  thumb.translate(side * -0.008 * scale, -0.046 * scale, 0.029 * scale);
  parts.push(thumb);

  // 4 fingers (Index, Middle, Ring, Little) with relaxed natural arch
  const fingerSpecs = [
    { z: 0.019, len: 0.022, r: 0.0070, y1: -0.084, y2: -0.105 },
    { z: 0.007, len: 0.025, r: 0.0072, y1: -0.086, y2: -0.109 },
    { z: -0.006, len: 0.022, r: 0.0068, y1: -0.085, y2: -0.106 },
    { z: -0.018, len: 0.018, r: 0.0060, y1: -0.082, y2: -0.099 },
  ];
  fingerSpecs.forEach((f) => {
    const prox = new THREE.CapsuleGeometry(f.r * scale, f.len * scale, 2, 5);
    prox.rotateZ(side * 0.06);
    prox.translate(side * -0.002 * scale, f.y1 * scale, f.z * scale);
    parts.push(prox);

    if (highDetail) {
      const dist = new THREE.CapsuleGeometry(f.r * 0.86 * scale, f.len * 0.85 * scale, 2, 5);
      dist.rotateZ(side * 0.22);
      dist.translate(side * -0.005 * scale, f.y2 * scale, f.z * scale);
      parts.push(dist);
    }
  });

  return mergeSculptedParts(parts);
}

/**
 * Sculpted Sunnah Tashahhud right hand (side = -1, origin at wrist y = 0):
 * Closed ring/fist of thumb + middle + ring + little fingers, plus a separate
 * articulated right index finger (السبابة اليمنى) pivoted at the MCP knuckle.
 */
function createTashahhudRightHandGeometries(
  scale = 1
): { fistGeo: THREE.BufferGeometry; indexFingerGeo: THREE.BufferGeometry } {
  const fistParts: THREE.BufferGeometry[] = [];

  // Compact palm folded slightly inward toward +X (inner side of right hand)
  const palm = new THREE.SphereGeometry(0.034 * scale, 8, 8);
  palm.scale(0.56, 1.18, 0.88);
  palm.translate(0.003 * scale, -0.041 * scale, 0.002 * scale);
  fistParts.push(palm);

  // Curled middle, ring, and little fingers folded into palm
  const curledSpecs = [
    { z: 0.006, r: 0.0076, y: -0.068, x: 0.014 },
    { z: -0.006, r: 0.0072, y: -0.066, x: 0.014 },
    { z: -0.017, r: 0.0064, y: -0.062, x: 0.013 },
  ];
  curledSpecs.forEach((f) => {
    const knuckle = new THREE.CapsuleGeometry(f.r * scale, 0.022 * scale, 2, 5);
    knuckle.rotateZ(1.05);
    knuckle.translate(f.x * scale, f.y * scale, f.z * scale);
    fistParts.push(knuckle);

    const tip = new THREE.SphereGeometry(f.r * 0.92 * scale, 5, 5);
    tip.translate((f.x + 0.006) * scale, (f.y + 0.012) * scale, f.z * scale);
    fistParts.push(tip);
  });

  // Thumb forming a ring with the middle finger (تحليق الوسطى بالإبهام)
  const thumb = new THREE.CapsuleGeometry(0.0086 * scale, 0.030 * scale, 3, 5);
  thumb.rotateX(0.45);
  thumb.rotateZ(0.85);
  thumb.translate(0.017 * scale, -0.056 * scale, 0.018 * scale);
  fistParts.push(thumb);

  // Separate extended right index finger (Sababah), origin at MCP knuckle (0, 0, 0), extending along -Y
  const idxParts: THREE.BufferGeometry[] = [];
  const prox = new THREE.CapsuleGeometry(0.0072 * scale, 0.026 * scale, 3, 6);
  prox.translate(0, -0.015 * scale, 0);
  idxParts.push(prox);
  const dist = new THREE.CapsuleGeometry(0.0060 * scale, 0.022 * scale, 3, 6);
  dist.rotateX(-0.08);
  dist.translate(0, -0.037 * scale, 0.001 * scale);
  idxParts.push(dist);

  return {
    fistGeo: mergeSculptedParts(fistParts),
    indexFingerGeo: mergeSculptedParts(idxParts),
  };
}

/**
 * Sculpted anatomical foot (heel, arch, instep, and 5 toes) at local origin (sole bottom at y = 0).
 */
function createSculptedFootParts(
  highDetail = true,
  withIhramSandal = true
): { footGeo: THREE.BufferGeometry; sandalGeo: THREE.BufferGeometry } {
  const footParts: THREE.BufferGeometry[] = [];
  const sandalParts: THREE.BufferGeometry[] = [];
  const seg = highDetail ? 10 : 7;

  // Heel
  const heel = new THREE.SphereGeometry(0.038, seg, 7);
  heel.scale(0.92, 0.85, 1.15);
  heel.translate(0, 0.042, -0.025);
  footParts.push(heel);

  // Arch / midfoot instep
  const mid = new THREE.CylinderGeometry(0.034, 0.041, 0.115, seg);
  mid.scale(1.06, 1, 0.62);
  mid.rotateX(Math.PI / 2 - 0.14);
  mid.translate(0, 0.042, 0.040);
  footParts.push(mid);

  // Forefoot ball
  const ball = new THREE.SphereGeometry(0.041, seg, 7);
  ball.scale(1.08, 0.56, 1.05);
  ball.translate(0, 0.034, 0.092);
  footParts.push(ball);

  // 5 sculpted toes (exposing toes naturally in sandal)
  const toeOffsets = [
    { x: -0.024, z: 0.128, r: 0.0105, l: 0.020 }, // Big toe toward inner midline when mirrored, or uniform
    { x: -0.009, z: 0.130, r: 0.0085, l: 0.018 },
    { x: 0.005, z: 0.128, r: 0.0078, l: 0.016 },
    { x: 0.018, z: 0.123, r: 0.0072, l: 0.014 },
    { x: 0.029, z: 0.116, r: 0.0064, l: 0.012 },
  ];
  toeOffsets.forEach((t) => {
    const toe = new THREE.SphereGeometry(t.r, 6, 5);
    toe.scale(0.92, 0.82, t.l / t.r);
    toe.translate(t.x, 0.028, t.z);
    footParts.push(toe);
  });

  if (withIhramSandal) {
    // Authentic Open Leather Ihram Sandal (flat contoured sole + twin open cross straps exposing heels & toes)
    const soleShape = new THREE.Shape();
    soleShape.moveTo(-0.038, -0.055);
    soleShape.quadraticCurveTo(0, -0.072, 0.038, -0.055);
    soleShape.quadraticCurveTo(0.050, 0.03, 0.048, 0.105);
    soleShape.quadraticCurveTo(0, 0.148, -0.048, 0.105);
    soleShape.quadraticCurveTo(-0.050, 0.03, -0.038, -0.055);

    const sole = new THREE.ExtrudeGeometry(soleShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    sole.rotateX(Math.PI / 2);
    sole.translate(0, 0.018, 0.018);
    sandalParts.push(sole);

    // Front leather cross-strap (leaves toes open)
    const strap1 = new THREE.TorusGeometry(0.046, 0.0085, 6, 12, Math.PI);
    strap1.scale(1.06, 0.82, 1.35);
    strap1.translate(0, 0.020, 0.088);
    sandalParts.push(strap1);

    // Mid-instep leather strap (leaves ankle & heel exposed as per Sunnah)
    const strap2 = new THREE.TorusGeometry(0.044, 0.0085, 6, 12, Math.PI);
    strap2.scale(1.04, 0.96, 1.35);
    strap2.translate(0, 0.024, 0.032);
    sandalParts.push(strap2);
  }

  return {
    footGeo: mergeSculptedParts(footParts),
    sandalGeo:
      sandalParts.length > 0
        ? mergeSculptedParts(sandalParts)
        : new THREE.BufferGeometry(),
  };
}

/**
 * Creates sculpted pleated cotton Izar (waist-to-mid-calf wrap with vertical pleats,
 * rolled waist tuck, and overlapping front cotton fold panel).
 */
function createSculptedIzarGeometry(scaleY = 1, highDetail = true): THREE.BufferGeometry {
  const seg = highDetail ? 22 : 10;
  const profile = [
    new THREE.Vector2(0.0, 0.34 * scaleY),
    new THREE.Vector2(0.205, 0.35 * scaleY),
    new THREE.Vector2(0.202, 0.42 * scaleY),
    new THREE.Vector2(0.198, 0.50 * scaleY),
    new THREE.Vector2(0.194, 0.59 * scaleY),
    new THREE.Vector2(0.190, 0.68 * scaleY),
    new THREE.Vector2(0.184, 0.77 * scaleY),
    new THREE.Vector2(0.178, 0.85 * scaleY),
    new THREE.Vector2(0.181, 0.90 * scaleY),
    new THREE.Vector2(0.186, 0.94 * scaleY),
    new THREE.Vector2(0.192, 0.96 * scaleY),
    new THREE.Vector2(0.0, 0.964 * scaleY),
  ];
  const skirt = new THREE.LatheGeometry(profile, seg);
  applyClothFolds(skirt, 9, 0.011, 5.5, 0.34 * scaleY, 0.96 * scaleY);
  skirt.scale(1.08, 1, 0.88);

  // Rolled tucked top waistband of Izar
  const waistRoll = new THREE.TorusGeometry(0.182, 0.026, 8, seg);
  applyClothFolds(waistRoll, 7, 0.007, 12, -0.03, 0.03);
  waistRoll.rotateX(Math.PI / 2);
  waistRoll.scale(1.08, 1, 0.88);
  waistRoll.translate(0, 0.945 * scaleY, 0);

  // Front overlapping cloth pleat drape (smooth curved fold strip)
  const pleat = createDrapedClothTailGeometry(0.096, 0.56 * scaleY, 0.018, 0.014);
  pleat.translate(0.032, 0.645 * scaleY, 0.168);

  return mergeSculptedParts([skirt, waistRoll, pleat]);
}

/**
 * Creates authentic Sunnah Idtiba' Rida' wrap (centered around torso origin y = 0):
 * - Smooth, body-hugging lofted cotton cloth shell (no puffy rings or bulging tubes)
 * - Passes cleanly UNDER right armpit (-X), leaving right shoulder, deltoid & upper chest bare
 * - Wraps diagonally with fine cotton folds across chest & back up over the LEFT shoulder (+X)
 * - Includes a fitted left-shoulder cap draping onto the upper left deltoid + soft back tail.
 */
function createSculptedIdtibaRidaGeometry(highDetail = true): THREE.BufferGeometry {
  const seg = highDetail ? 36 : 12;
  const rows = highDetail ? 10 : 6;
  const parts: THREE.BufferGeometry[] = [];

  // Torso cross-section envelope matching createAnatomicalTorsoGeometry + cloth thickness
  const sampleTorsoEnvelope = (y: number): { rx: number; rz: number; zOff: number } => {
    const t = THREE.MathUtils.clamp((y + 0.245) / 0.513, 0, 1);
    let rx: number;
    let rz: number;
    let zOff: number;
    if (t < 0.39) {
      const u = t / 0.39;
      rx = THREE.MathUtils.lerp(0.168, 0.160, u);
      rz = THREE.MathUtils.lerp(0.132, 0.124, u);
      zOff = THREE.MathUtils.lerp(-0.006, -0.002, u);
    } else if (t < 0.78) {
      const u = (t - 0.39) / 0.39;
      rx = THREE.MathUtils.lerp(0.160, 0.206, u);
      rz = THREE.MathUtils.lerp(0.124, 0.144, u);
      zOff = THREE.MathUtils.lerp(-0.002, 0.008, u);
    } else {
      const u = (t - 0.78) / 0.22;
      rx = THREE.MathUtils.lerp(0.206, 0.118, u * 0.85);
      rz = THREE.MathUtils.lerp(0.144, 0.104, u * 0.85);
      zOff = THREE.MathUtils.lerp(0.008, -0.004, u);
    }
    return { rx, rz, zOff };
  };

  const cols = seg + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    for (let c = 0; c <= seg; c++) {
      const u = c / seg;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta); // +1 = Left (+X), -1 = Right (-X)
      const sinT = Math.sin(theta); // +1 = Front (+Z), -1 = Back (-Z)

      // Smooth diagonal upper edge: low under right armpit (-X, y=0.02), rising smoothly over left shoulder (+X, y=0.258)
      const leftWeight = THREE.MathUtils.clamp((cosT + 1) * 0.5, 0, 1);
      const diagS = leftWeight * leftWeight * (3 - 2 * leftWeight);
      const yTop = THREE.MathUtils.lerp(0.018, 0.258, diagS);
      const yBot = -0.305;
      const y = THREE.MathUtils.lerp(yBot, yTop, v);

      const env = sampleTorsoEnvelope(y);
      const waistTuck = v < 0.22 ? THREE.MathUtils.lerp(0.84, 1.0, v / 0.22) : 1.0;
      const frontBulge = sinT > 0 && y > 0.02 && y < 0.18 ? 1 + 0.08 * sinT : 1;
      const foldWave =
        (Math.sin(theta * 11 + y * 18) * 0.0045 +
          Math.cos(theta * 17 - y * 13) * 0.0022) *
        (0.45 + 0.55 * v);
      // Slight soft hem tuck at the upper diagonal edge (no thick ring)
      const hemLip = v > 0.88 ? Math.sin(((v - 0.88) / 0.12) * Math.PI) * 0.006 : 0;

      const x = cosT * (env.rx + 0.015 + foldWave + hemLip) * waistTuck;
      const z = sinT * (env.rz * frontBulge + 0.015 + foldWave + hemLip) * waistTuck + env.zOff;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < seg; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const wrapShell = new THREE.BufferGeometry();
  wrapShell.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  wrapShell.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  wrapShell.setIndex(indices);
  wrapShell.computeVertexNormals();
  parts.push(wrapShell);

  // Fitted Left-Shoulder (+X) Rida' drape cap hugging smoothly over the left collarbone & top deltoid
  const capSeg = highDetail ? 14 : 8;
  const capGeo = new THREE.SphereGeometry(0.086, capSeg, 9, 0, Math.PI * 2, 0, Math.PI * 0.58);
  capGeo.scale(1.06, 0.72, 1.34);
  applyClothFolds(capGeo, 7, 0.0035, 10, -0.05, 0.06);
  capGeo.rotateZ(-0.34);
  capGeo.translate(0.172, 0.212, 0.0);
  parts.push(capGeo);

  // Thin pleated Rida' corner tail draped neatly down the back of the left shoulder (+X, -Z)
  const backTail = createDrapedClothTailGeometry(0.148, 0.30, 0.014, 0.010);
  backTail.rotateX(0.05);
  backTail.rotateZ(-0.06);
  backTail.translate(0.120, 0.065, -0.136);
  parts.push(backTail);

  return mergeSculptedParts(parts);
}

/**
 * Smooth upper-torso shell overlay for full-length robes (Thobe / Abaya) when spine pitches in Ruku/Sujood.
 */
function createUpperRobeShellGeometry(highDetail = true): THREE.BufferGeometry {
  const seg = highDetail ? 22 : 16;
  const drapeProfile = [
    new THREE.Vector2(0.0, -0.255),
    new THREE.Vector2(0.186, -0.245),
    new THREE.Vector2(0.178, -0.07),
    new THREE.Vector2(0.205, 0.12),
    new THREE.Vector2(0.198, 0.22),
    new THREE.Vector2(0.102, 0.265),
    new THREE.Vector2(0.0, 0.27),
  ];
  const torsoCloth = new THREE.LatheGeometry(drapeProfile, seg);
  applyClothFolds(torsoCloth, 10, 0.008, 6.5, -0.25, 0.26);
  torsoCloth.scale(1.13, 1, 0.78);
  return torsoCloth;
}

/**
 * Authentic Covered Cotton Rida' wrapped cleanly over BOTH shoulders (no short shirt sleeves or crew-neck collar):
 * - Body-hugging lofted cotton cloth shell with V-draped neckline and vertical folds
 * - Layered diagonal front cloth fold crossing from left shoulder toward right waist
 * - Organic shoulder drape caps + draped back fold matching the wrapped Ihram aesthetic.
 */
function createCoveredRidaGeometry(highDetail = true): THREE.BufferGeometry {
  const seg = highDetail ? 34 : 12;
  const rows = highDetail ? 10 : 6;
  const parts: THREE.BufferGeometry[] = [];

  const sampleTorsoEnvelope = (y: number): { rx: number; rz: number; zOff: number } => {
    const t = THREE.MathUtils.clamp((y + 0.245) / 0.513, 0, 1);
    let rx: number;
    let rz: number;
    let zOff: number;
    if (t < 0.39) {
      const u = t / 0.39;
      rx = THREE.MathUtils.lerp(0.168, 0.160, u);
      rz = THREE.MathUtils.lerp(0.132, 0.124, u);
      zOff = THREE.MathUtils.lerp(-0.006, -0.002, u);
    } else if (t < 0.78) {
      const u = (t - 0.39) / 0.39;
      rx = THREE.MathUtils.lerp(0.160, 0.206, u);
      rz = THREE.MathUtils.lerp(0.124, 0.144, u);
      zOff = THREE.MathUtils.lerp(-0.002, 0.008, u);
    } else {
      const u = (t - 0.78) / 0.22;
      rx = THREE.MathUtils.lerp(0.206, 0.118, u * 0.85);
      rz = THREE.MathUtils.lerp(0.144, 0.104, u * 0.85);
      zOff = THREE.MathUtils.lerp(0.008, -0.004, u);
    }
    return { rx, rz, zOff };
  };

  // Base inner wrapped Rida' sheet dipping slightly at front center (V-wrap drape, no t-shirt neckline)
  const cols = seg + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    for (let c = 0; c <= seg; c++) {
      const u = c / seg;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // High over both shoulders (|cosT| near 1 -> 0.258), dipping slightly at front V-overlap (sinT > 0)
      const frontDip = sinT > 0 ? Math.pow(sinT, 1.5) * 0.085 : Math.pow(-sinT, 1.8) * 0.025;
      const yTop = 0.258 - frontDip;
      const yBot = -0.305;
      const y = THREE.MathUtils.lerp(yBot, yTop, v);

      const env = sampleTorsoEnvelope(y);
      const waistTuck = v < 0.22 ? THREE.MathUtils.lerp(0.84, 1.0, v / 0.22) : 1.0;
      const foldWave =
        (Math.sin(theta * 11 + y * 17) * 0.0048 +
          Math.cos(theta * 17 - y * 13) * 0.0024) *
        (0.45 + 0.55 * v);
      const hemLip = v > 0.88 ? Math.sin(((v - 0.88) / 0.12) * Math.PI) * 0.005 : 0;

      const x = cosT * (env.rx + 0.015 + foldWave + hemLip) * waistTuck;
      const z = sinT * (env.rz + 0.015 + foldWave + hemLip) * waistTuck + env.zOff;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < seg; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const wrapShell = new THREE.BufferGeometry();
  wrapShell.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  wrapShell.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  wrapShell.setIndex(indices);
  wrapShell.computeVertexNormals();
  parts.push(wrapShell);

  // Diagonal folded Rida' cloth lapel sweeping from Left shoulder (+X) down across front chest to Right waist (-X)
  const lapelSeg = highDetail ? 26 : 10;
  const lapelRows = 6;
  const lPos: number[] = [];
  const lUvs: number[] = [];
  const lIdx: number[] = [];
  const lCols = lapelSeg + 1;
  for (let r = 0; r <= lapelRows; r++) {
    const v = r / lapelRows;
    for (let c = 0; c <= lapelSeg; c++) {
      const u = c / lapelSeg;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Left shoulder (+X) high -> Right underarm/hip (-X) lower diagonal fold
      const leftWeight = THREE.MathUtils.clamp((cosT + 1) * 0.5, 0, 1);
      const diagS = leftWeight * leftWeight * (3 - 2 * leftWeight);
      const yTop = THREE.MathUtils.lerp(-0.02, 0.256, diagS);
      const yBot = THREE.MathUtils.lerp(-0.275, 0.01, diagS);
      const y = THREE.MathUtils.lerp(yBot, yTop, v);
      const env = sampleTorsoEnvelope(y);
      const waistTuck = v < 0.18 ? THREE.MathUtils.lerp(0.86, 1.0, v / 0.18) : 1.0;
      const fold = Math.sin(theta * 12 + y * 16) * 0.0035;
      // Slightly prouder thickness (+0.021) so the folded diagonal wrap edge reads clearly over the base layer
      const edgeLip = v > 0.85 ? Math.sin(((v - 0.85) / 0.15) * Math.PI) * 0.005 : 0;
      lPos.push(
        cosT * (env.rx + 0.021 + fold + edgeLip) * waistTuck,
        y,
        sinT * (env.rz + 0.021 + fold + edgeLip) * waistTuck + env.zOff
      );
      lUvs.push(u, v);
    }
  }
  for (let r = 0; r < lapelRows; r++) {
    for (let c = 0; c < lapelSeg; c++) {
      const a = r * lCols + c;
      const b = a + 1;
      const d = (r + 1) * lCols + c;
      const e = d + 1;
      lIdx.push(a, d, b);
      lIdx.push(b, d, e);
    }
  }
  const diagLapel = new THREE.BufferGeometry();
  diagLapel.setAttribute('position', new THREE.Float32BufferAttribute(lPos, 3));
  diagLapel.setAttribute('uv', new THREE.Float32BufferAttribute(lUvs, 2));
  diagLapel.setIndex(lIdx);
  diagLapel.computeVertexNormals();
  parts.push(diagLapel);

  // Draped shoulder caps hugging collarbone & top deltoid cleanly on both shoulders (no sleeve cuffs)
  const capSeg = highDetail ? 14 : 8;
  [-1, 1].forEach((side) => {
    const capGeo = new THREE.SphereGeometry(0.084, capSeg, 9, 0, Math.PI * 2, 0, Math.PI * 0.56);
    capGeo.scale(1.04, 0.66, 1.32);
    applyClothFolds(capGeo, 7, 0.0032, 10, -0.05, 0.06);
    capGeo.rotateZ(side * -0.34);
    capGeo.translate(side * 0.172, 0.214, 0.0);
    parts.push(capGeo);
  });

  // Soft pleated Rida' end draped over the back shoulder
  const backTail = createDrapedClothTailGeometry(0.16, 0.30, 0.014, 0.010);
  backTail.rotateX(0.05);
  backTail.rotateZ(-0.07);
  backTail.translate(0.115, 0.062, -0.138);
  parts.push(backTail);

  return mergeSculptedParts(parts);
}

/**
 * Creates a sculpted, tailored modest Abaya / Jilbab (hem y = 0.062 to neckline y = 1.435)
 * with outward-facing normals, smooth sloped shoulder yoke, draped hem, and a closed
 * recessed underside cone sealing the bottom cavity around the ankles.
 */
function createFlowingAbayaGeometry(highDetail = true): THREE.BufferGeometry {
  const seg = highDetail ? 28 : 10;
  const rows = highDetail ? 26 : 12;
  const parts: THREE.BufferGeometry[] = [];
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = seg + 1;

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const y = THREE.MathUtils.lerp(0.062, 1.435, v);
    let rx: number;
    let rz: number;
    if (v < 0.62) {
      const k = v / 0.62;
      rx = THREE.MathUtils.lerp(0.274, 0.176, Math.pow(k, 0.85));
      rz = THREE.MathUtils.lerp(0.216, 0.142, Math.pow(k, 0.85));
    } else if (v < 0.78) {
      const k = (v - 0.62) / 0.16;
      rx = THREE.MathUtils.lerp(0.176, 0.168, Math.sin(k * Math.PI * 0.5));
      rz = THREE.MathUtils.lerp(0.142, 0.136, Math.sin(k * Math.PI * 0.5));
    } else if (v < 0.91) {
      const k = (v - 0.78) / 0.13;
      const smoothK = k * k * (3 - 2 * k);
      rx = THREE.MathUtils.lerp(0.168, 0.194, smoothK);
      rz = THREE.MathUtils.lerp(0.136, 0.144, smoothK);
    } else {
      const k = (v - 0.91) / 0.09;
      const smoothK = k * k * (3 - 2 * k);
      rx = THREE.MathUtils.lerp(0.194, 0.098, smoothK);
      rz = THREE.MathUtils.lerp(0.144, 0.090, smoothK);
    }

    for (let c = 0; c <= seg; c++) {
      const u = c / seg;
      const theta = u * Math.PI * 2;
      const skirtWave = (1 - Math.min(1, v / 0.74)) * 0.010 * Math.sin(theta * 10 + v * 5.0);
      const centerPleat = Math.exp(-Math.pow((theta - Math.PI * 0.5) * 4.5, 2)) * 0.006 * (1 - v * 0.45);
      const bustEase =
        v > 0.74 && v < 0.91 && Math.sin(theta) > 0
          ? Math.sin(((v - 0.74) / 0.17) * Math.PI) * Math.sin(theta) * 0.013
          : 0;
      const shoulderEase =
        v > 0.80 && v < 0.96
          ? Math.sin(((v - 0.80) / 0.16) * Math.PI) * Math.pow(Math.abs(Math.cos(theta)), 2) * 0.014
          : 0;
      const x = Math.cos(theta) * (rx + skirtWave + shoulderEase);
      const z = Math.sin(theta) * (rz + skirtWave * 0.85) + bustEase + centerPleat;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < seg; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      // Outward-facing winding (matches FrontSide normals)
      indices.push(a, d, b, b, d, e);
    }
  }
  const abayaBody = new THREE.BufferGeometry();
  abayaBody.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  abayaBody.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  abayaBody.setIndex(indices);
  abayaBody.computeVertexNormals();
  parts.push(abayaBody);

  // Closed recessed underside funnel sealing bottom hem into inner core around the ankles
  const underRings: Array<{ y: number; rx: number; rz: number }> = [
    { y: 0.062, rx: 0.274, rz: 0.216 },
    { y: 0.056, rx: 0.266, rz: 0.209 },
    { y: 0.072, rx: 0.232, rz: 0.180 },
    { y: 0.165, rx: 0.155, rz: 0.122 },
    { y: 0.340, rx: 0.105, rz: 0.084 },
    { y: 0.355, rx: 0.0, rz: 0.0 },
  ];
  const uPos: number[] = [];
  const uUvs: number[] = [];
  const uIdx: number[] = [];
  for (let r = 0; r < underRings.length; r++) {
    const ring = underRings[r];
    const v = r / (underRings.length - 1);
    for (let c = 0; c <= seg; c++) {
      const u = c / seg;
      const theta = u * Math.PI * 2;
      const wave = r < 2 ? 0.010 * Math.sin(theta * 10) : 0;
      uPos.push(
        Math.cos(theta) * Math.max(0, ring.rx + (ring.rx > 0 ? wave : 0)),
        ring.y,
        Math.sin(theta) * Math.max(0, ring.rz + (ring.rz > 0 ? wave * 0.85 : 0))
      );
      uUvs.push(u, v);
    }
  }
  for (let r = 0; r < underRings.length - 1; r++) {
    for (let c = 0; c < seg; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      // Downward & inward-facing winding to seal the underside visually from low/side/back angles
      uIdx.push(a, b, d, b, e, d);
    }
  }
  const abayaUnderside = new THREE.BufferGeometry();
  abayaUnderside.setAttribute('position', new THREE.Float32BufferAttribute(uPos, 3));
  abayaUnderside.setAttribute('uv', new THREE.Float32BufferAttribute(uUvs, 2));
  abayaUnderside.setIndex(uIdx);
  abayaUnderside.computeVertexNormals();
  parts.push(abayaUnderside);

  const neckRim = new THREE.TorusGeometry(0.090, 0.010, 6, highDetail ? 18 : 10);
  neckRim.rotateX(Math.PI / 2);
  neckRim.scale(1.0, 1.0, 0.92);
  neckRim.translate(0, 1.425, 0.002);
  parts.push(neckRim);

  return mergeSculptedParts(parts);
}

/**
 * Tailored modest Saudi Thobe / Qamis worn by men & boys (ankle-length straight-cut robe + collar + front placket).
 */
function createSaudiThobeGeometry(highDetail = true): THREE.BufferGeometry {
  const seg = highDetail ? 22 : 10;
  const parts: THREE.BufferGeometry[] = [];
  const profile = [
    new THREE.Vector2(0.0, 0.065),
    new THREE.Vector2(0.242, 0.075),
    new THREE.Vector2(0.238, 0.16),
    new THREE.Vector2(0.233, 0.26),
    new THREE.Vector2(0.228, 0.36),
    new THREE.Vector2(0.222, 0.45),
    new THREE.Vector2(0.215, 0.55),
    new THREE.Vector2(0.208, 0.66),
    new THREE.Vector2(0.200, 0.77),
    new THREE.Vector2(0.195, 0.86),
    new THREE.Vector2(0.194, 0.94),
    new THREE.Vector2(0.197, 1.02),
    new THREE.Vector2(0.201, 1.11),
    new THREE.Vector2(0.202, 1.20),
    new THREE.Vector2(0.200, 1.29),
    new THREE.Vector2(0.194, 1.36),
    new THREE.Vector2(0.104, 1.445),
    new THREE.Vector2(0.0, 1.45),
  ];
  const thobe = new THREE.LatheGeometry(profile, seg);
  applyClothFolds(thobe, 8, 0.006, 4.5, 0.08, 1.42);
  thobe.scale(1.06, 1, 0.85);
  parts.push(thobe);

  // Upright tailored Saudi mandarin collar + contoured curved placket + pocket (no harsh boxes)
  const collar = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 1.425),
      new THREE.Vector2(0.104, 1.426),
      new THREE.Vector2(0.096, 1.448),
      new THREE.Vector2(0.092, 1.468),
      new THREE.Vector2(0.0, 1.470),
    ],
    highDetail ? 16 : 10
  );
  collar.scale(0.98, 1, 1.02);
  collar.translate(0, 0, 0.004);
  parts.push(collar);

  const placket = createDrapedClothTailGeometry(0.028, 0.34, 0.008, 0.003);
  placket.translate(0, 1.24, 0.168);
  parts.push(placket);

  const pocket = createDrapedClothTailGeometry(0.062, 0.074, 0.006, 0.002);
  pocket.translate(0.082, 1.24, 0.162);
  parts.push(pocket);

  return mergeSculptedParts(parts);
}

/**
 * Closed-waist waist-to-hem lower Abaya skirt (y = 0.062..0.955) for instanced praying crowds
 * so the torso bends cleanly in Ruku while the skirt stays coaxially aligned with hips.
 */
function createLowerAbayaSkirtGeometry(): THREE.BufferGeometry {
  const seg = 10;
  const rows = 8;
  const stride = seg + 1;
  const parts: THREE.BufferGeometry[] = [];
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const vNorm = r / rows;
    const vFull = vNorm * 0.625;
    const y = THREE.MathUtils.lerp(0.062, 0.945, vNorm);
    const k = vFull / 0.62;
    const rx = k <= 1 ? THREE.MathUtils.lerp(0.274, 0.176, Math.pow(k, 0.85)) : 0.176;
    const rz = k <= 1 ? THREE.MathUtils.lerp(0.216, 0.142, Math.pow(k, 0.85)) : 0.142;
    for (let c = 0; c <= seg; c++) {
      const u = c / seg;
      const theta = u * Math.PI * 2;
      const skirtWave = (1 - Math.min(1, vFull / 0.74)) * 0.010 * Math.sin(theta * 10 + vFull * 5.0);
      const centerPleat =
        Math.exp(-Math.pow((theta - Math.PI * 0.5) * 4.5, 2)) * 0.006 * (1 - vFull * 0.45);
      pos.push(
        Math.cos(theta) * (rx + skirtWave),
        y,
        Math.sin(theta) * (rz + skirtWave * 0.85) + centerPleat
      );
      uvs.push(u, vNorm);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < seg; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  }
  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  skirtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  skirtGeo.setIndex(idx);
  skirtGeo.computeVertexNormals();
  parts.push(skirtGeo);

  // Top waist dome seal + bottom recessed ankle funnel
  const topCap = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.176, 0.945),
      new THREE.Vector2(0.125, 0.960),
      new THREE.Vector2(0.0, 0.966),
    ],
    seg
  );
  topCap.scale(1.0, 1.0, 142 / 176);
  parts.push(topCap);

  const underFunnel = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.34),
      new THREE.Vector2(0.105, 0.33),
      new THREE.Vector2(0.155, 0.165),
      new THREE.Vector2(0.245, 0.062),
      new THREE.Vector2(0.274, 0.062),
    ],
    seg
  );
  underFunnel.scale(1.0, 1.0, 216 / 274);
  parts.push(underFunnel);

  return mergeSculptedParts(parts);
}

/**
 * Sleek, non-bulbous contoured kneeling/sujud Abaya wrap following folded thighs, knees,
 * and tucked shins (width ~0.34m, hip height 0.23m sloping down to 0.09m at knees).
 */
function createFemaleKneelingAbayaGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.20, 0.008);
  shape.lineTo(0.23, 0.008);
  shape.quadraticCurveTo(0.255, 0.055, 0.235, 0.098);
  shape.lineTo(0.01, 0.228);
  shape.quadraticCurveTo(-0.075, 0.242, -0.145, 0.222);
  shape.quadraticCurveTo(-0.195, 0.145, -0.21, 0.065);
  shape.closePath();

  const innerW = 0.27;
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: innerW,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.024,
    bevelSegments: 2,
    curveSegments: 4,
  });
  g.translate(0, 0, -innerW * 0.5);
  g.rotateY(-Math.PI * 0.5);
  g.computeVertexNormals();
  return g;
}

/**
 * Closed-waist waist-to-hem lower Saudi Thobe skirt (y = 0.065..0.96) for instanced praying crowds.
 */
function createLowerThobeSkirtGeometry(): THREE.BufferGeometry {
  const profile = [
    new THREE.Vector2(0.0, 0.065),
    new THREE.Vector2(0.242, 0.075),
    new THREE.Vector2(0.232, 0.28),
    new THREE.Vector2(0.218, 0.50),
    new THREE.Vector2(0.205, 0.72),
    new THREE.Vector2(0.194, 0.94),
    new THREE.Vector2(0.0, 0.964),
  ];
  const lower = new THREE.LatheGeometry(profile, 10);
  applyClothFolds(lower, 8, 0.006, 4.5, 0.08, 0.94);
  lower.scale(1.06, 1, 0.85);
  return lower;
}

/**
 * Seamless sculpted Shayla / Hijab hood (covering 100% of hair, ears, upper forehead hairline, under-chin & neck,
 * leaving strictly ONLY eyes, nose, mouth & cheeks exposed when Niqab is off)
 * plus a compact collar-to-chest Khimar scarf drape seated cleanly below the chin and inside the arm sockets.
 */
function createSculptedHijabAndKhimar(
  headScale = 1,
  highDetail = true
): {
  hijabGeo: THREE.BufferGeometry;
  khimarGeo: THREE.BufferGeometry;
} {
  const seg = highDetail ? 28 : 10;
  const hSeg = highDetail ? 20 : 8;

  // 1) Smooth sculpted Shayla hood in head-local space with tight oval framing eyes, nose, cheeks & lips only
  const hood = new THREE.SphereGeometry(0.138 * headScale, seg, hSeg);
  hood.scale(1.02, 1.14, 1.10);
  const hPos = hood.getAttribute('position');
  for (let i = 0; i < hPos.count; i++) {
    let x = hPos.getX(i);
    let y = hPos.getY(i);
    let z = hPos.getZ(i);

    const sx = x / headScale;
    const sy = y / headScale;
    const sz = z / headScale;

    if (sz < 0.02) {
      const ang = Math.atan2(sz, sx);
      const wave = Math.sin(ang * 9 + sy * 16) * 0.004 * headScale;
      x += Math.sign(x || 1) * wave * 0.55;
      z -= Math.abs(wave) * 0.55;
    }

    if (sz > 0.015) {
      // Strictly frame ONLY eyebrows/eyes, nose, cheeks, and lips (hairline & ears remain 100% veiled)
      const rxFace = 0.078;
      const ryFace = 0.076;
      const yCenter = -0.018;
      const dx = sx / rxFace;
      const dy = (sy - yCenter) / ryFace;
      const ellip = dx * dx + dy * dy;
      if (ellip < 1.0) {
        const t = 1 - ellip;
        const targetZ = THREE.MathUtils.lerp(0.068 * headScale, 0.016 * headScale, t);
        z = Math.min(z, targetZ);
      } else if (ellip < 1.35) {
        const rimT = (ellip - 1.0) / 0.35;
        const maxRimZ = THREE.MathUtils.lerp(0.078 * headScale, 0.120 * headScale, rimT);
        z = Math.min(z, maxRimZ);
      }
    }

    hPos.setXYZ(i, x, y, z);
  }
  hPos.needsUpdate = true;
  hood.computeVertexNormals();
  hood.translate(0, 0.010 * headScale, -0.015 * headScale);

  // 2) Snug closed neck wimple sealing throat, under-chin & nape smoothly into top of Khimar
  const wimpleProfile = [
    new THREE.Vector2(0.0, -0.228 * headScale),
    new THREE.Vector2(0.104 * headScale, -0.218 * headScale),
    new THREE.Vector2(0.098 * headScale, -0.155 * headScale),
    new THREE.Vector2(0.088 * headScale, -0.098 * headScale),
    new THREE.Vector2(0.0, -0.092 * headScale),
  ];
  const neckWimple = new THREE.LatheGeometry(wimpleProfile, seg);
  applyClothFolds(neckWimple, 9, 0.0028 * headScale, 11, -0.22 * headScale, -0.10 * headScale);
  neckWimple.scale(0.98, 1, 1.02);
  neckWimple.translate(0, 0, -0.012 * headScale);

  // 3) Tapered back-head Shayla drape flowing inward into the Khimar shoulder yoke (zero horizontal shelf)
  const backShaylaProfile = [
    new THREE.Vector2(0.0, -0.245 * headScale),
    new THREE.Vector2(0.096 * headScale, -0.232 * headScale),
    new THREE.Vector2(0.114 * headScale, -0.175 * headScale),
    new THREE.Vector2(0.124 * headScale, -0.105 * headScale),
    new THREE.Vector2(0.114 * headScale, -0.025 * headScale),
    new THREE.Vector2(0.0, -0.015 * headScale),
  ];
  const backShayla = new THREE.LatheGeometry(backShaylaProfile, seg);
  applyClothFolds(backShayla, 8, 0.0032 * headScale, 9, -0.23 * headScale, -0.02 * headScale);
  backShayla.scale(0.95, 1, 0.90);
  backShayla.translate(0, 0, -0.024 * headScale);

  const hijabGeo = mergeSculptedParts([hood, neckWimple, backShayla]);

  // 4) Smooth continuous shoulder-drape Khimar capelet bridging neck/hijab seamlessly over shoulders & chest/back
  const kRows = highDetail ? 14 : 7;
  const kCols = seg;
  const kPos: number[] = [];
  const kUvs: number[] = [];
  const kIdx: number[] = [];
  const kStride = kCols + 1;

  for (let r = 0; r <= kRows; r++) {
    const v = r / kRows;
    const y = THREE.MathUtils.lerp(-0.235, 0.115, v);
    let rx: number;
    let rz: number;
    if (v >= 0.64) {
      const k = (v - 0.64) / 0.36;
      const s = k * k * (3 - 2 * k);
      rx = THREE.MathUtils.lerp(0.214, 0.096, s);
      rz = THREE.MathUtils.lerp(0.152, 0.092, s);
    } else if (v >= 0.08) {
      const k = (v - 0.08) / 0.56;
      const s = Math.sin(k * Math.PI * 0.5);
      rx = THREE.MathUtils.lerp(0.184, 0.214, s);
      rz = THREE.MathUtils.lerp(0.142, 0.152, s);
    } else {
      // Soft inward hem tuck into upper torso so bottom edge looks tailored & continuous
      const k = v / 0.08;
      rx = THREE.MathUtils.lerp(0.168, 0.184, k);
      rz = THREE.MathUtils.lerp(0.132, 0.142, k);
    }

    for (let c = 0; c <= kCols; c++) {
      const u = c / kCols;
      const theta = u * Math.PI * 2;
      const frontDrop = Math.max(0, Math.sin(theta)) * (1 - v) * 0.044;
      const backDrop = Math.max(0, -Math.sin(theta)) * (1 - v) * 0.026;
      const shoulderSlouch =
        Math.pow(Math.abs(Math.cos(theta)), 2) *
        Math.max(0, 1 - Math.abs(v - 0.66) * 2.2) *
        -0.020;
      const drapeFold = Math.sin(theta * 9 + v * 6.0) * 0.0038 * (1 - v * 0.45);
      const x = Math.cos(theta) * (rx + drapeFold);
      const z = Math.sin(theta) * (rz + drapeFold * 0.8) + 0.002;
      kPos.push(x, y - frontDrop - backDrop + shoulderSlouch, z);
      kUvs.push(u, v);
    }
  }
  for (let r = 0; r < kRows; r++) {
    for (let c = 0; c < kCols; c++) {
      const a = r * kStride + c;
      const b = a + 1;
      const d = (r + 1) * kStride + c;
      const e = d + 1;
      // Outward-facing winding (was inverted previously, causing outer Khimar surface to cull!)
      kIdx.push(a, d, b, b, d, e);
    }
  }
  const khimarGeo = new THREE.BufferGeometry();
  khimarGeo.setAttribute('position', new THREE.Float32BufferAttribute(kPos, 3));
  khimarGeo.setAttribute('uv', new THREE.Float32BufferAttribute(kUvs, 2));
  khimarGeo.setIndex(kIdx);
  khimarGeo.computeVertexNormals();

  return { hijabGeo, khimarGeo };
}

/**
 * Sculpted 3D Niqab veil in head-local space: forehead band seated cleanly above eyebrows (+0.0445..+0.114)
 * + contoured nose/cheek/jaw/neck veil leaving strictly ONLY eyes and eyebrows exposed.
 */
function createSculptedNiqabGeometry(headScale = 1, highDetail = true): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const cols = highDetail ? 22 : 10;
  const rows = highDetail ? 12 : 6;

  // 1) Upper forehead tie-band (bottom edge +0.0445 clears eyebrow peaks at +0.0426; top tucks deeply into hood)
  const bandPos: number[] = [];
  const bandUvs: number[] = [];
  const bandIdx: number[] = [];
  for (let r = 0; r <= 3; r++) {
    const v = r / 3;
    const y = THREE.MathUtils.lerp(0.0445, 0.114, v) * headScale;
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const theta = THREE.MathUtils.lerp(-Math.PI * 0.56, Math.PI * 0.56, u);
      const radius = (0.130 + Math.sin(v * Math.PI) * 0.004) * headScale;
      const x = Math.sin(theta) * radius * 0.96;
      const z = Math.cos(theta) * radius * 1.05 - 0.003 * headScale;
      bandPos.push(x, y, z);
      bandUvs.push(u, v);
    }
  }
  const stride = cols + 1;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      bandIdx.push(a, b, d, b, e, d);
    }
  }
  const bandGeo = new THREE.BufferGeometry();
  bandGeo.setAttribute('position', new THREE.Float32BufferAttribute(bandPos, 3));
  bandGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bandUvs, 2));
  bandGeo.setIndex(bandIdx);
  bandGeo.computeVertexNormals();
  parts.push(bandGeo);

  // 2) Lower Niqab face veil & neck drape (below eye slit y = -0.002 down to y = -0.242)
  const veilPos: number[] = [];
  const veilUvs: number[] = [];
  const veilIdx: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const theta = THREE.MathUtils.lerp(-Math.PI * 0.56, Math.PI * 0.56, u);
      const centerWeight = Math.cos(theta);
      const yTop = (-0.002 + Math.pow(Math.max(0, centerWeight), 2.6) * 0.007) * headScale;
      const yBot = (-0.242 + Math.abs(theta) * 0.016) * headScale;
      const y = THREE.MathUtils.lerp(yBot, yTop, v);

      const noseClear =
        Math.exp(-Math.pow(theta * 2.9, 2)) * Math.exp(-Math.pow((v - 0.74) * 3.1, 2)) * 0.025 * headScale;
      const fold = Math.sin(theta * 14 + v * 7) * 0.0024 * headScale * (1 - v * 0.55);
      const rBase = (0.129 + (1 - v) * 0.015) * headScale + noseClear + fold;
      const x = Math.sin(theta) * rBase * 0.95;
      const z = Math.cos(theta) * rBase * 1.04 - 0.003 * headScale;
      veilPos.push(x, y, z);
      veilUvs.push(u, v);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      veilIdx.push(a, b, d, b, e, d);
    }
  }
  const veilGeo = new THREE.BufferGeometry();
  veilGeo.setAttribute('position', new THREE.Float32BufferAttribute(veilPos, 3));
  veilGeo.setAttribute('uv', new THREE.Float32BufferAttribute(veilUvs, 2));
  veilGeo.setIndex(veilIdx);
  veilGeo.computeVertexNormals();
  parts.push(veilGeo);

  return mergeSculptedParts(parts);
}

/**
 * Traditional Gulf Arab Shemagh / Ghutra headcloth + black double-cord Agal headband in head-local space.
 */
function createSculptedShemaghParts(
  headScale = 1,
  highDetail = true
): { shemaghGeo: THREE.BufferGeometry; agalGeo: THREE.BufferGeometry } {
  const seg = highDetail ? 26 : 12;
  const hSeg = highDetail ? 16 : 8;

  // Crown hood framed cleanly above brows & cheekbones
  const hood = new THREE.SphereGeometry(0.132 * headScale, seg, hSeg);
  hood.scale(0.99, 1.08, 1.05);
  const pos = hood.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const sx = x / headScale;
    const sy = y / headScale;
    const sz = z / headScale;
    if (sz > 0.022 && sy < 0.056) {
      const rx = 0.088;
      const ry = 0.088;
      const dx = sx / rx;
      const dy = (sy - -0.016) / ry;
      const ellip = dx * dx + dy * dy;
      if (ellip < 1.0) {
        z = Math.min(z, THREE.MathUtils.lerp(0.055 * headScale, 0.012 * headScale, 1 - ellip));
      } else if (ellip < 1.3) {
        const rimT = (ellip - 1.0) / 0.3;
        z = Math.min(z, THREE.MathUtils.lerp(0.068 * headScale, 0.114 * headScale, rimT));
      }
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  hood.computeVertexNormals();
  hood.translate(0, 0.012 * headScale, -0.010 * headScale);

  // Flowing back & side Ghutra/Shemagh drape falling over nape & shoulders
  const drapeArc = new THREE.CylinderGeometry(
    0.128 * headScale,
    0.168 * headScale,
    0.27 * headScale,
    seg,
    4,
    false,
    Math.PI * 0.38,
    Math.PI * 1.24
  );
  applyClothFolds(drapeArc, 10, 0.005 * headScale, 9, -0.14 * headScale, 0.12 * headScale);
  drapeArc.scale(1.03, 1, 0.96);
  drapeArc.translate(0, -0.105 * headScale, -0.016 * headScale);

  const shemaghGeo = mergeSculptedParts([hood, drapeArc]);

  // Black double-cord Agal ring seated snugly atop the Shemagh crown
  const agalParts: THREE.BufferGeometry[] = [];
  [0.064, 0.084].forEach((yRing) => {
    const cord = new THREE.TorusGeometry(0.126 * headScale, 0.0115 * headScale, 7, highDetail ? 22 : 10);
    cord.rotateX(Math.PI / 2 - 0.18);
    cord.scale(0.99, 1.0, 1.04);
    cord.translate(0, yRing * headScale, -0.008 * headScale);
    agalParts.push(cord);
  });
  const agalGeo = mergeSculptedParts(agalParts);

  return { shemaghGeo, agalGeo };
}

/**
 * South Asian / West African knee-length Kameez tunic / Kaftan skirt shell (y = 0.48..0.97) worn over loose Shalwar trousers.
 */
function createKameezSkirtGeometry(highDetail = true): THREE.BufferGeometry {
  const seg = highDetail ? 18 : 10;
  const profile = [
    new THREE.Vector2(0.0, 0.475),
    new THREE.Vector2(0.222, 0.485),
    new THREE.Vector2(0.212, 0.63),
    new THREE.Vector2(0.198, 0.78),
    new THREE.Vector2(0.186, 0.96),
    new THREE.Vector2(0.0, 0.972),
  ];
  const skirt = new THREE.LatheGeometry(profile, seg);
  applyClothFolds(skirt, 7, 0.007, 4.2, 0.48, 0.96);
  skirt.scale(1.07, 1, 0.86);
  return skirt;
}

/**
 * Southeast Asian Kain Samping / Sarong waist wrap over Baju Melayu trousers (y = 0.45..0.955).
 */
function createSarongWrapGeometry(highDetail = true): THREE.BufferGeometry {
  const seg = highDetail ? 18 : 10;
  const profile = [
    new THREE.Vector2(0.0, 0.455),
    new THREE.Vector2(0.214, 0.465),
    new THREE.Vector2(0.208, 0.65),
    new THREE.Vector2(0.198, 0.86),
    new THREE.Vector2(0.194, 0.952),
    new THREE.Vector2(0.0, 0.962),
  ];
  const sarong = new THREE.LatheGeometry(profile, seg);
  applyClothFolds(sarong, 8, 0.006, 5.0, 0.46, 0.95);
  sarong.scale(1.09, 1, 0.89);

  const hemPleat = createDrapedClothTailGeometry(0.10, 0.46, 0.015, 0.008);
  hemPleat.translate(0.028, 0.70, 0.172);
  return mergeSculptedParts([sarong, hemPleat]);
}

/**
 * Maghrebi / Moroccan Djellaba rear draped Qob hood resting against upper back (spine-torso frame).
 */
function createDjellabaHoodGeometry(highDetail = true): THREE.BufferGeometry {
  const seg = highDetail ? 12 : 7;
  const hood = new THREE.ConeGeometry(0.098, 0.25, seg);
  hood.rotateX(-1.12);
  hood.scale(1.02, 0.78, 1.15);
  hood.translate(0, 0.165, -0.148);
  return hood;
}

/**
 * Traditional Indonesian/Malaysian oval-crowned velvet Songkok cap in head-local space.
 */
function createSongkokCapGeometry(headScale = 1, highDetail = true): THREE.BufferGeometry {
  const seg = highDetail ? 18 : 10;
  const cap = new THREE.CylinderGeometry(0.106 * headScale, 0.114 * headScale, 0.095 * headScale, seg, 1);
  cap.scale(0.88, 1.0, 1.05);
  cap.rotateX(-0.14);
  cap.translate(0, 0.088 * headScale, -0.008 * headScale);
  return cap;
}

/**
 * Tailored collared dress-shirt / casual shirt torso in spine-torso center frame (y = -0.25..+0.27).
 */
function createCollaredShirtTorsoGeometry(highDetail = true): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const base = createAnatomicalTorsoGeometry(false, false, highDetail);
  base.scale(1.045, 1.01, 1.055);
  applyClothFolds(base, 10, 0.0035, 6, -0.22, 0.22);
  parts.push(base);

  // Folded shirt collar + contoured collar points + curved placket + chest pocket
  const collarRing = new THREE.TorusGeometry(0.088, 0.016, 7, highDetail ? 18 : 10);
  collarRing.rotateX(Math.PI / 2 + 0.12);
  collarRing.scale(0.96, 1.0, 1.05);
  collarRing.translate(0, 0.252, 0.004);
  parts.push(collarRing);

  [-1, 1].forEach((side) => {
    const pointShape = new THREE.Shape();
    pointShape.moveTo(-0.014, 0.018);
    pointShape.lineTo(0.014, 0.014);
    pointShape.lineTo(0.008, -0.018);
    pointShape.lineTo(-0.010, -0.010);
    pointShape.closePath();
    const point = new THREE.ExtrudeGeometry(pointShape, {
      depth: 0.005,
      bevelEnabled: true,
      bevelThickness: 0.0015,
      bevelSize: 0.0015,
      bevelSegments: 2,
    });
    point.rotateZ(side * 0.35);
    point.rotateX(-0.18);
    point.translate(side * 0.034, 0.222, 0.102);
    parts.push(point);
  });

  const placket = createDrapedClothTailGeometry(0.026, 0.42, 0.008, 0.004);
  placket.translate(0, 0.01, 0.135);
  parts.push(placket);

  const pocket = createDrapedClothTailGeometry(0.054, 0.062, 0.006, 0.002);
  pocket.translate(0.078, 0.08, 0.136);
  parts.push(pocket);

  return mergeSculptedParts(parts);
}

/**
 * Tailored formal/semi-formal suit blazer (notched lapels, back collar, structured shoulders, pocket flaps) over dress shirt.
 */
function createSuitJacketGeometry(highDetail = true): THREE.BufferGeometry {
  const seg = highDetail ? 20 : 10;
  const parts: THREE.BufferGeometry[] = [];

  // Jacket shell covering shoulders down to upper thigh (-0.34..+0.25) with open front V-notch at chest
  const rows = 8;
  const cols = seg;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = cols + 1;

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const y = THREE.MathUtils.lerp(-0.335, 0.235, v);
    const rx =
      v < 0.35
        ? THREE.MathUtils.lerp(0.186, 0.172, v / 0.35)
        : v < 0.78
          ? THREE.MathUtils.lerp(0.172, 0.212, (v - 0.35) / 0.43)
          : THREE.MathUtils.lerp(0.212, 0.125, (v - 0.78) / 0.22);
    const rz =
      v < 0.35
        ? THREE.MathUtils.lerp(0.146, 0.136, v / 0.35)
        : v < 0.78
          ? THREE.MathUtils.lerp(0.136, 0.156, (v - 0.35) / 0.43)
          : THREE.MathUtils.lerp(0.156, 0.106, (v - 0.78) / 0.22);

    const vCutTheta = v > 0.50 ? ((v - 0.50) / 0.50) * 0.32 : 0.0;
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const theta = THREE.MathUtils.lerp(Math.PI * 0.5 + vCutTheta, Math.PI * 2.5 - vCutTheta, u);
      const x = Math.cos(theta) * rx;
      const z = Math.sin(theta) * rz;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }
  const coat = new THREE.BufferGeometry();
  coat.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  coat.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  coat.setIndex(indices);
  coat.computeVertexNormals();
  parts.push(coat);

  // Back collar rim around neck + tailored notched lapels (extruded bevel) + rounded pocket flaps + shoulder pads
  const backCollar = new THREE.TorusGeometry(0.098, 0.015, 6, 14, Math.PI * 1.15);
  backCollar.rotateX(Math.PI / 2);
  backCollar.rotateY(-Math.PI * 0.08);
  backCollar.translate(0, 0.238, -0.012);
  parts.push(backCollar);

  const lapelShape = new THREE.Shape();
  lapelShape.moveTo(-0.022, 0.115);
  lapelShape.lineTo(0.024, 0.105);
  lapelShape.lineTo(0.018, -0.115);
  lapelShape.lineTo(-0.016, -0.115);
  lapelShape.closePath();

  [-1, 1].forEach((side) => {
    const lapel = new THREE.ExtrudeGeometry(lapelShape, {
      depth: 0.010,
      bevelEnabled: true,
      bevelThickness: 0.0025,
      bevelSize: 0.0025,
      bevelSegments: 2,
    });
    lapel.rotateZ(side * -0.18);
    lapel.rotateY(side * 0.22);
    lapel.translate(side * 0.056, 0.135, 0.142);
    parts.push(lapel);

    const flap = createDrapedClothTailGeometry(0.070, 0.020, 0.007, 0.002);
    flap.rotateY(side * 0.14);
    flap.translate(side * 0.112, -0.135, 0.136);
    parts.push(flap);

    const shCap = new THREE.SphereGeometry(0.072, 8, 6);
    shCap.scale(0.98, 0.92, 0.96);
    shCap.translate(side * 0.205, 0.195, -0.002);
    parts.push(shCap);
  });

  return mergeSculptedParts(parts);
}

/**
 * Tailored barber shop apron (neck loop, front bib & waist skirt) in spineGroup center frame.
 */
function createBarberApronGeometry(highDetail = true): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rows = highDetail ? 8 : 5;
  const cols = 10;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const stride = cols + 1;

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const y = THREE.MathUtils.lerp(-0.46, 0.18, v);
    const halfArc = THREE.MathUtils.lerp(0.46 * Math.PI, 0.28 * Math.PI, v);
    const rx = v < 0.45 ? 0.195 : 0.185;
    const rz = v < 0.45 ? 0.155 : 0.158;
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const theta = THREE.MathUtils.lerp(Math.PI * 0.5 - halfArc, Math.PI * 0.5 + halfArc, u);
      pos.push(Math.cos(theta) * rx, y, Math.sin(theta) * rz + 0.008);
      uvs.push(u, v);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      idx.push(a, b, d, b, e, d);
    }
  }
  const bib = new THREE.BufferGeometry();
  bib.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bib.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  bib.setIndex(idx);
  bib.computeVertexNormals();
  parts.push(bib);

  // Neck strap & front contoured tool pocket
  const strap = new THREE.TorusGeometry(0.088, 0.009, 5, 14, Math.PI);
  strap.rotateX(-0.4);
  strap.translate(0, 0.18, 0.03);
  parts.push(strap);

  const pocket = createDrapedClothTailGeometry(0.175, 0.115, 0.010, 0.004);
  pocket.translate(0, -0.14, 0.165);
  parts.push(pocket);

  return mergeSculptedParts(parts);
}

/**
 * Tailored trouser pelvis/waist brief bridging upper legs seamlessly (character ground space y = 0.72..0.98).
 */
function createTrouserPelvisGeometry(highDetail = true): THREE.BufferGeometry {
  const seg = highDetail ? 18 : 10;
  const parts: THREE.BufferGeometry[] = [];
  const profile = [
    new THREE.Vector2(0.0, 0.72),
    new THREE.Vector2(0.172, 0.73),
    new THREE.Vector2(0.178, 0.84),
    new THREE.Vector2(0.170, 0.96),
    new THREE.Vector2(0.0, 0.97),
  ];
  const brief = new THREE.LatheGeometry(profile, seg);
  brief.scale(1.06, 1, 0.84);
  parts.push(brief);

  // Subtle tailored waistband rim
  const band = new THREE.TorusGeometry(0.174, 0.018, 7, seg);
  band.rotateX(Math.PI / 2);
  band.scale(1.07, 1, 0.85);
  band.translate(0, 0.952, 0);
  parts.push(band);

  return mergeSculptedParts(parts);
}

/**
 * Tailored trouser / jeans / track-pant leg tube in hipPivot local frame (y = 0..-0.735 above ankle/shoes).
 */
function createTrouserTubeGeometry(highDetail = true): THREE.BufferGeometry {
  const seg = highDetail ? 14 : 9;
  const profile = [
    new THREE.Vector2(0.0, -0.775),
    new THREE.Vector2(0.044, -0.768),
    new THREE.Vector2(0.056, -0.730),
    new THREE.Vector2(0.068, -0.54),
    new THREE.Vector2(0.072, -0.37),
    new THREE.Vector2(0.080, -0.19),
    new THREE.Vector2(0.086, 0.0),
    new THREE.Vector2(0.0, 0.015),
  ];
  const tube = new THREE.LatheGeometry(profile, seg);
  applyClothFolds(tube, 5, 0.0035, 5, -0.76, 0.0);
  return tube;
}

/**
 * Helper to create a smooth contoured footwear outsole matching natural human footprint silhouette.
 */
function createContouredSoleGeometry(width: number, thickness: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const hw = width * 0.5;
  s.moveTo(-hw * 0.78, -0.055);
  s.quadraticCurveTo(0, -0.072, hw * 0.78, -0.055);
  s.quadraticCurveTo(hw * 1.04, 0.03, hw, 0.105);
  s.quadraticCurveTo(0, 0.150, -hw, 0.105);
  s.quadraticCurveTo(-hw * 1.04, 0.03, -hw * 0.78, -0.055);
  const sole = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  sole.rotateX(Math.PI / 2);
  sole.translate(0, thickness + 0.002, 0.018);
  return sole;
}

/**
 * Creates outdoor footwear geometries grounded strictly at y = 0 bottom sole in foot-local space:
 * - sneakerGeo: Athletic sneaker with sculpted outsole, rounded toe cap & padded collar
 * - dressShoeGeo: Sleek classic leather oxford/derby shoe with subtle heel
 * - femaleFlatGeo: Modest closed flat shoe tucked cleanly beneath full-length Abaya/robe
 */
function createCivilianFootwearParts(highDetail = true): {
  sneakerGeo: THREE.BufferGeometry;
  dressShoeGeo: THREE.BufferGeometry;
  femaleFlatGeo: THREE.BufferGeometry;
} {
  const seg = highDetail ? 12 : 8;

  // 1) Athletic Sneaker
  const snkParts: THREE.BufferGeometry[] = [];
  const snkUpper = new THREE.CylinderGeometry(0.042, 0.049, 0.185, seg);
  snkUpper.scale(1.05, 1, 0.65);
  snkUpper.rotateX(Math.PI / 2);
  snkUpper.translate(0, 0.036, 0.040);
  snkParts.push(snkUpper);

  const snkToe = new THREE.SphereGeometry(0.048, seg, 7);
  snkToe.scale(1.06, 0.68, 1.15);
  snkToe.translate(0, 0.032, 0.104);
  snkParts.push(snkToe);

  const snkCollar = new THREE.CylinderGeometry(0.043, 0.046, 0.062, seg);
  snkCollar.scale(1.02, 1, 1.14);
  snkCollar.translate(0, 0.056, -0.022);
  snkParts.push(snkCollar);

  snkParts.push(createContouredSoleGeometry(0.098, 0.015));
  const sneakerGeo = mergeSculptedParts(snkParts);

  // 2) Classic Dress Shoe
  const drsParts: THREE.BufferGeometry[] = [];
  const drsBody = new THREE.CylinderGeometry(0.036, 0.046, 0.190, seg);
  drsBody.scale(0.98, 1, 0.56);
  drsBody.rotateX(Math.PI / 2);
  drsBody.translate(0, 0.032, 0.042);
  drsParts.push(drsBody);

  const drsToe = new THREE.SphereGeometry(0.042, seg, 7);
  drsToe.scale(0.98, 0.58, 1.28);
  drsToe.translate(0, 0.026, 0.110);
  drsParts.push(drsToe);

  const drsHeelCup = new THREE.CylinderGeometry(0.041, 0.044, 0.054, seg);
  drsHeelCup.scale(0.98, 1, 1.10);
  drsHeelCup.translate(0, 0.048, -0.024);
  drsParts.push(drsHeelCup);

  drsParts.push(createContouredSoleGeometry(0.090, 0.011));
  const dressShoeGeo = mergeSculptedParts(drsParts);

  // 3) Modest Woman's Closed Flat Shoe (compact & rounded so it sits cleanly under Abaya hem)
  const fltParts: THREE.BufferGeometry[] = [];
  const fltBody = new THREE.CylinderGeometry(0.036, 0.043, 0.168, seg);
  fltBody.scale(0.98, 1, 0.48);
  fltBody.rotateX(Math.PI / 2);
  fltBody.translate(0, 0.024, 0.034);
  fltParts.push(fltBody);

  const fltToe = new THREE.SphereGeometry(0.040, seg, 6);
  fltToe.scale(0.98, 0.52, 1.10);
  fltToe.translate(0, 0.021, 0.094);
  fltParts.push(fltToe);

  const fltHeel = new THREE.CylinderGeometry(0.038, 0.041, 0.038, seg);
  fltHeel.translate(0, 0.026, -0.022);
  fltParts.push(fltHeel);
  const femaleFlatGeo = mergeSculptedParts(fltParts);

  return { sneakerGeo, dressShoeGeo, femaleFlatGeo };
}

/**
 * Creates the Hero Pilgrim Hierarchical Skeletal Rig supporting Man, Woman, Boy Child & Girl Child,
 * complete with 3D facial features, fingers, bare feet/open Ihram sandals, folded cotton Ihram
 * (with true Sunnah Idtiba' mode), modest Abaya/Hijab, contact shadow, and smooth gait animation.
 */
export function createHeroCharacterRig(
  track: <T extends { dispose: () => void }>(item: T) => T,
  tex: CharacterTextureBundle,
  emissiveGoldMat: THREE.MeshStandardMaterial,
  options?: HeroCharacterRigOptions
): HeroCharacterRig {
  const showIndicators = options?.showIndicators ?? true;
  const ihramWhiteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.ihramColorMap,
      bumpMap: tex.ihramBumpMap,
      bumpScale: 0.018,
      roughnessMap: tex.ihramRoughnessMap,
      roughness: 0.84,
      metalness: 0.02,
      emissive: new THREE.Color(0xfef9c3),
      emissiveIntensity: 0.06,
    })
  );
  const ihramPleatMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf5f2eb,
      map: tex.ihramColorMap,
      bumpMap: tex.ihramBumpMap,
      bumpScale: 0.022,
      roughnessMap: tex.ihramRoughnessMap,
      roughness: 0.88,
      metalness: 0.01,
    })
  );
  const abayaCrepeMat = track(
    new THREE.MeshStandardMaterial({
      color: options?.abayaHex ?? 0x1b1c22,
      ...(tex.abayaColorMap ? { map: tex.abayaColorMap } : {}),
      bumpMap: tex.abayaBumpMap,
      bumpScale: 0.024,
      roughnessMap: tex.abayaRoughnessMap,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const hijabSilkMat = track(
    new THREE.MeshStandardMaterial({
      color: options?.hijabHex ?? 0x22252e,
      ...(tex.abayaColorMap ? { map: tex.abayaColorMap } : {}),
      bumpMap: tex.abayaBumpMap,
      bumpScale: 0.020,
      roughnessMap: tex.abayaRoughnessMap,
      roughness: 0.68,
      metalness: 0.04,
    })
  );
  const femaleIhramMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfbfbfa,
      ...(tex.abayaColorMap ? { map: tex.abayaColorMap } : {}),
      bumpMap: tex.abayaBumpMap,
      bumpScale: 0.018,
      roughnessMap: tex.abayaRoughnessMap,
      roughness: 0.82,
      metalness: 0.02,
    })
  );
  const shirtClothMat = track(
    new THREE.MeshStandardMaterial({
      color: options?.shirtHex ?? 0x475569,
      ...(tex.abayaColorMap ? { map: tex.abayaColorMap } : {}),
      bumpMap: tex.ihramBumpMap,
      bumpScale: 0.014,
      roughness: 0.76,
      metalness: 0.02,
    })
  );
  const pantsClothMat = track(
    new THREE.MeshStandardMaterial({
      color: options?.pantsHex ?? 0x1e293b,
      ...(tex.abayaColorMap ? { map: tex.abayaColorMap } : {}),
      bumpMap: tex.abayaBumpMap,
      bumpScale: 0.014,
      roughness: 0.84,
      metalness: 0.02,
    })
  );
  const suitClothMat = track(
    new THREE.MeshStandardMaterial({
      color: options?.suitHex ?? 0x1f2937,
      ...(tex.abayaColorMap ? { map: tex.abayaColorMap } : {}),
      bumpMap: tex.abayaBumpMap,
      bumpScale: 0.015,
      roughness: 0.72,
      metalness: 0.04,
    })
  );
  const batikClothMat = track(
    new THREE.MeshStandardMaterial({
      color: options?.shirtHex ?? 0x8b6a4e,
      map: tex.batikPatternMap,
      bumpMap: tex.ihramBumpMap,
      bumpScale: 0.014,
      roughness: 0.78,
      metalness: 0.02,
    })
  );
  const sarongClothMat = track(
    new THREE.MeshStandardMaterial({
      color: options?.pantsHex ?? 0x5a6978,
      map: tex.sarongPatternMap,
      bumpMap: tex.abayaBumpMap,
      bumpScale: 0.016,
      roughness: 0.80,
      metalness: 0.02,
    })
  );
  const shemaghClothMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.shemaghPatternMap,
      bumpMap: tex.ihramBumpMap,
      bumpScale: 0.014,
      roughness: 0.78,
      metalness: 0.02,
    })
  );
  const ghutraClothMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      map: tex.ihramColorMap,
      bumpMap: tex.ihramBumpMap,
      bumpScale: 0.014,
      roughness: 0.78,
      metalness: 0.02,
    })
  );
  const songkokBlackMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x16181e,
      roughness: 0.86,
      metalness: 0.02,
    })
  );
  const agalBlackMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.55,
      metalness: 0.08,
    })
  );
  const barberApronMat = track(
    new THREE.MeshStandardMaterial({
      color: options?.apronHex ?? 0x14532d,
      ...(tex.abayaColorMap ? { map: tex.abayaColorMap } : {}),
      bumpMap: tex.abayaBumpMap,
      bumpScale: 0.014,
      roughness: 0.74,
      metalness: 0.03,
    })
  );
  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: options?.skinHex ?? 0xd8a378,
      map: tex.skinColorMap,
      roughnessMap: tex.skinRoughnessMap,
      roughness: 0.62,
      metalness: 0.02,
    })
  );
  const lipMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb56d61,
      roughness: 0.54,
      metalness: 0.02,
    })
  );
  const scleraMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfafaf8,
      roughness: 0.32,
      metalness: 0.02,
    })
  );
  const eyeGlintMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.75,
      roughness: 0.08,
      metalness: 0.05,
    })
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: options?.hairHex ?? 0x1e1612,
      bumpMap: tex.hairBumpMap,
      bumpScale: 0.014,
      roughness: 0.84,
      metalness: 0.04,
    })
  );
  const irisBrowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x140f0d,
      roughness: 0.34,
      metalness: 0.05,
    })
  );
  const sandalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c3a21,
      roughness: 0.76,
      metalness: 0.06,
    })
  );
  const shoeMat = track(
    new THREE.MeshStandardMaterial({
      color: options?.shoeHex ?? 0x1e293b,
      roughness: 0.54,
      metalness: 0.08,
    })
  );
  const sockMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2b303a,
      roughness: 0.88,
      metalness: 0.0,
    })
  );
  const root = new THREE.Group();
  root.visible = false;

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // 7-Bone Skeleton driving SkinnedMesh garments & upper torso (Abaya, Thobe, Izar, Rida, Torso, Trousers)
  const rootBone = new THREE.Bone();
  const pelvisBone = new THREE.Bone();
  pelvisBone.position.set(0, 0.85, 0);
  const spineBone = new THREE.Bone();
  spineBone.position.set(0, 0.07, 0);
  const thighLBone = new THREE.Bone();
  thighLBone.position.set(0.098, 0, 0);
  const thighRBone = new THREE.Bone();
  thighRBone.position.set(-0.098, 0, 0);
  const skirtCalfLBone = new THREE.Bone();
  skirtCalfLBone.position.set(0, -0.38, 0);
  const skirtCalfRBone = new THREE.Bone();
  skirtCalfRBone.position.set(0, -0.38, 0);

  pelvisBone.add(spineBone, thighLBone, thighRBone);
  thighLBone.add(skirtCalfLBone);
  thighRBone.add(skirtCalfRBone);
  rootBone.add(pelvisBone);
  bodyPivot.add(rootBone);

  const heroSkeleton = track(
    new THREE.Skeleton([
      rootBone,
      pelvisBone,
      spineBone,
      thighLBone,
      thighRBone,
      skirtCalfLBone,
      skirtCalfRBone,
    ])
  );

  // Assign smooth spine-pelvis-thigh-calf vertex weights in character rest space
  const applyGarmentSkinAttributes = (geo: THREE.BufferGeometry, isIzarGarment = false) => {
    const posAttr = geo.getAttribute('position');
    const count = posAttr.count;
    const skinIndices = new Uint16Array(count * 4);
    const skinWeights = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const sideL = THREE.MathUtils.smoothstep(x, -0.06, 0.06);
      let w0 = 0;
      let w1 = 0;
      let w2 = 0;
      let w3 = 0;
      let i0 = 2;
      let i1 = 1;
      let i2 = 3;
      let i3 = 4;

      if (isIzarGarment) {
        if (y >= 0.85) {
          const tSp = THREE.MathUtils.smoothstep(y, 0.85, 0.965) * 0.48;
          i0 = 2;
          i1 = 1;
          i2 = 3;
          i3 = 4;
          w0 = tSp;
          w1 = 1 - tSp;
          w2 = 0;
          w3 = 0;
        } else if (y >= 0.62) {
          const pv = THREE.MathUtils.smoothstep(y, 0.62, 0.85);
          const rem = 1 - pv;
          i0 = 1;
          i1 = 3;
          i2 = 4;
          i3 = 2;
          w0 = pv;
          w1 = rem * sideL;
          w2 = rem * (1 - sideL);
          w3 = 0;
        } else if (y >= 0.48) {
          i0 = 3;
          i1 = 4;
          i2 = 1;
          i3 = 5;
          w0 = sideL;
          w1 = 1 - sideL;
        } else {
          const tCalf = THREE.MathUtils.smoothstep(0.48 - y, 0.0, 0.14);
          const tThigh = 1 - tCalf;
          i0 = 3;
          i1 = 4;
          i2 = 5;
          i3 = 6;
          w0 = tThigh * sideL;
          w1 = tThigh * (1 - sideL);
          w2 = tCalf * sideL;
          w3 = tCalf * (1 - sideL);
        }
      } else if (y >= 0.98) {
        i0 = 2;
        i1 = 1;
        i2 = 3;
        i3 = 4;
        w0 = 1.0;
      } else if (y >= 0.83) {
        const tSp = THREE.MathUtils.smoothstep(y, 0.83, 0.98);
        i0 = 2;
        i1 = 1;
        i2 = 3;
        i3 = 4;
        w0 = tSp;
        w1 = 1 - tSp;
      } else if (y >= 0.60) {
        const wPelv = THREE.MathUtils.smoothstep(y, 0.60, 0.83);
        const rem = 1 - wPelv;
        i0 = 1;
        i1 = 3;
        i2 = 4;
        i3 = 5;
        w0 = wPelv;
        w1 = rem * sideL;
        w2 = rem * (1 - sideL);
      } else if (y >= 0.47) {
        i0 = 3;
        i1 = 4;
        i2 = 1;
        i3 = 5;
        w0 = sideL;
        w1 = 1 - sideL;
      } else {
        const tCalf = THREE.MathUtils.smoothstep(0.47 - y, 0.0, 0.15);
        const tThigh = 1 - tCalf;
        i0 = 3;
        i1 = 4;
        i2 = 5;
        i3 = 6;
        w0 = tThigh * sideL;
        w1 = tThigh * (1 - sideL);
        w2 = tCalf * sideL;
        w3 = tCalf * (1 - sideL);
      }

      const sum = w0 + w1 + w2 + w3 || 1;
      const off = i * 4;
      skinIndices[off] = i0;
      skinIndices[off + 1] = i1;
      skinIndices[off + 2] = i2;
      skinIndices[off + 3] = i3;
      skinWeights[off] = w0 / sum;
      skinWeights[off + 1] = w1 / sum;
      skinWeights[off + 2] = w2 / sum;
      skinWeights[off + 3] = w3 / sum;
    }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    return geo;
  };

  // Smoothly skin upper-torso & Rida geometries across pelvisBone <-> spineBone in character rest space
  const applyUpperTorsoSkinAttributes = (geo: THREE.BufferGeometry, allowThighBelowPelvis = false) => {
    geo.translate(0, 1.175, 0);
    const posAttr = geo.getAttribute('position');
    const count = posAttr.count;
    const skinIndices = new Uint16Array(count * 4);
    const skinWeights = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const sideL = THREE.MathUtils.smoothstep(x, -0.06, 0.06);
      const off = i * 4;
      if (y >= 1.00) {
        skinIndices[off] = 2;
        skinWeights[off] = 1.0;
      } else if (y >= 0.85 || !allowThighBelowPelvis) {
        const tSp = THREE.MathUtils.smoothstep(y, 0.85, 1.00);
        skinIndices[off] = 2;
        skinIndices[off + 1] = 1;
        skinWeights[off] = tSp;
        skinWeights[off + 1] = 1 - tSp;
      } else {
        const tPv = THREE.MathUtils.smoothstep(y, 0.70, 0.85);
        const rem = 1 - tPv;
        skinIndices[off] = 1;
        skinIndices[off + 1] = 3;
        skinIndices[off + 2] = 4;
        skinWeights[off] = tPv;
        skinWeights[off + 1] = rem * sideL;
        skinWeights[off + 2] = rem * (1 - sideL);
      }
    }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    return geo;
  };

  // Pelvis & Lower Garments (hinged at hip y = 0.85)
  const pelvisGroup = new THREE.Group();
  pelvisGroup.name = 'heroPelvisGroup';
  pelvisGroup.position.set(0, 0.85, 0);
  bodyPivot.add(pelvisGroup);

  const thobeClothMat = track(
    new THREE.MeshStandardMaterial({
      color: options?.thobeHex ?? 0xf8fafc,
      ...(tex.abayaColorMap ? { map: tex.abayaColorMap } : {}),
      bumpMap: tex.ihramBumpMap,
      bumpScale: 0.015,
      roughnessMap: tex.ihramRoughnessMap,
      roughness: 0.78,
      metalness: 0.02,
    })
  );

  bodyPivot.updateMatrixWorld(true);

  const izarGeo = track(applyGarmentSkinAttributes(createSculptedIzarGeometry(1, true), true));
  const izarMesh = new THREE.SkinnedMesh(izarGeo, ihramWhiteMat);
  izarMesh.frustumCulled = false;
  izarMesh.bind(heroSkeleton);

  const abayaGeo = track(applyGarmentSkinAttributes(createFlowingAbayaGeometry(true), false));
  const femaleAbayaMesh = new THREE.SkinnedMesh(abayaGeo, abayaCrepeMat);
  femaleAbayaMesh.frustumCulled = false;
  femaleAbayaMesh.visible = false;
  femaleAbayaMesh.bind(heroSkeleton);

  const thobeGeo = track(applyGarmentSkinAttributes(createSaudiThobeGeometry(true), false));
  const maleThobeMesh = new THREE.SkinnedMesh(thobeGeo, thobeClothMat);
  maleThobeMesh.name = 'heroMaleThobe';
  maleThobeMesh.frustumCulled = false;
  maleThobeMesh.visible = false;
  maleThobeMesh.bind(heroSkeleton);

  const kameezSkirtGeo = track(applyGarmentSkinAttributes(createKameezSkirtGeometry(true), false));
  const kameezSkirtMesh = new THREE.SkinnedMesh(kameezSkirtGeo, thobeClothMat);
  kameezSkirtMesh.frustumCulled = false;
  kameezSkirtMesh.visible = false;
  kameezSkirtMesh.bind(heroSkeleton);

  const sarongWrapGeo = track(applyGarmentSkinAttributes(createSarongWrapGeometry(true), false));
  const sarongWrapMesh = new THREE.SkinnedMesh(sarongWrapGeo, sarongClothMat);
  sarongWrapMesh.frustumCulled = false;
  sarongWrapMesh.visible = false;
  sarongWrapMesh.bind(heroSkeleton);

  const djellabaHoodGeo = track(applyUpperTorsoSkinAttributes(createDjellabaHoodGeometry(true)));
  const djellabaHoodMesh = new THREE.SkinnedMesh(djellabaHoodGeo, thobeClothMat);
  djellabaHoodMesh.frustumCulled = false;
  djellabaHoodMesh.visible = false;
  djellabaHoodMesh.bind(heroSkeleton);

  const trouserPelvisGeo = track(
    applyGarmentSkinAttributes(createTrouserPelvisGeometry(true), true)
  );
  const trouserPelvisMesh = new THREE.SkinnedMesh(trouserPelvisGeo, pantsClothMat);
  trouserPelvisMesh.frustumCulled = false;
  trouserPelvisMesh.visible = false;
  trouserPelvisMesh.bind(heroSkeleton);

  const maleTorsoGeo = track(applyUpperTorsoSkinAttributes(createAnatomicalTorsoGeometry(false, false, true)));
  const maleTorsoMesh = new THREE.SkinnedMesh(maleTorsoGeo, skinMat);
  maleTorsoMesh.frustumCulled = false;
  maleTorsoMesh.bind(heroSkeleton);

  const shirtTorsoGeo = track(applyUpperTorsoSkinAttributes(createCollaredShirtTorsoGeometry(true)));
  const shirtTorsoMesh = new THREE.SkinnedMesh(shirtTorsoGeo, shirtClothMat);
  shirtTorsoMesh.frustumCulled = false;
  shirtTorsoMesh.visible = false;
  shirtTorsoMesh.bind(heroSkeleton);

  const suitJacketGeo = track(applyUpperTorsoSkinAttributes(createSuitJacketGeometry(true), true));
  const suitJacketMesh = new THREE.SkinnedMesh(suitJacketGeo, suitClothMat);
  suitJacketMesh.frustumCulled = false;
  suitJacketMesh.visible = false;
  suitJacketMesh.bind(heroSkeleton);

  const barberApronGeo = track(applyUpperTorsoSkinAttributes(createBarberApronGeometry(true), true));
  const barberApronMesh = new THREE.SkinnedMesh(barberApronGeo, barberApronMat);
  barberApronMesh.frustumCulled = false;
  barberApronMesh.visible = Boolean(options?.showApron);
  barberApronMesh.bind(heroSkeleton);

  const idtibaRidaGeo = track(applyUpperTorsoSkinAttributes(createSculptedIdtibaRidaGeometry(true)));
  const idtibaMesh = new THREE.SkinnedMesh(idtibaRidaGeo, ihramWhiteMat);
  idtibaMesh.frustumCulled = false;
  idtibaMesh.visible = false;
  idtibaMesh.bind(heroSkeleton);

  const coveredRidaGeo = track(applyUpperTorsoSkinAttributes(createCoveredRidaGeometry(true)));
  const coveredRidaMesh = new THREE.SkinnedMesh(coveredRidaGeo, ihramWhiteMat);
  coveredRidaMesh.frustumCulled = false;
  coveredRidaMesh.bind(heroSkeleton);

  bodyPivot.add(
    izarMesh,
    femaleAbayaMesh,
    maleThobeMesh,
    kameezSkirtMesh,
    sarongWrapMesh,
    djellabaHoodMesh,
    trouserPelvisMesh,
    maleTorsoMesh,
    shirtTorsoMesh,
    suitJacketMesh,
    barberApronMesh,
    idtibaMesh,
    coveredRidaMesh
  );

  // Upper Spine hinged on pelvisGroup (0.85 + 0.07 = 0.92 rest)
  const spineGroup = new THREE.Group();
  spineGroup.name = 'heroSpineGroup';
  spineGroup.position.set(0, 0.07, 0);
  pelvisGroup.add(spineGroup);

  // Upper-torso overlay for full-length robes (legacy hidden slot)
  const upperRobeOverlayGeo = track(createUpperRobeShellGeometry(true));
  const upperRobeOverlayMesh = new THREE.Mesh(upperRobeOverlayGeo, abayaCrepeMat);
  upperRobeOverlayMesh.position.y = 0.255;
  upperRobeOverlayMesh.visible = false;

  // Draped cloth ends (smooth curved fold strip with secondary sway during walking)
  const backClothTail = new THREE.Mesh(
    track(createDrapedClothTailGeometry(0.15, 0.28, 0.015, 0.012)),
    ihramPleatMat
  );
  backClothTail.position.set(0.11, 0.415, -0.155);
  backClothTail.visible = false;

  spineGroup.add(backClothTail, upperRobeOverlayMesh);

  // Anatomical Neck-Base Pivot & Realistic 3D Head Group
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.505, -0.004);
  spineGroup.add(neckPivot);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.170, 0.014); // 0.505 + 0.170 = 0.675 relative to spineGroup (1.595 world rest)
  neckPivot.add(headGroup);

  const adultHeadMesh = new THREE.Mesh(track(createSculptedHeadGeometry(1.06, true, false)), skinMat);
  const scleraMesh = new THREE.Mesh(track(createFaceScleraGeometry(1.06, true)), scleraMat);
  const irisBrowMesh = new THREE.Mesh(track(createFaceIrisAndBrowsGeometry(1.06, true)), irisBrowMat);
  const eyeGlintMesh = new THREE.Mesh(track(createFaceEyeGlintGeometry(1.06, true)), eyeGlintMat);
  const lipsMesh = new THREE.Mesh(track(createFaceLipsGeometry(1.06, true)), lipMat);

  const longHairMesh = new THREE.Mesh(track(createSculptedHairGeometry(1.06, false, true)), hairMat);
  const shortHairMesh = new THREE.Mesh(track(createSculptedHairGeometry(1.06, true, true)), hairMat);
  shortHairMesh.visible = false;

  const taqiyahWhiteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      ...(tex.abayaColorMap ? { map: tex.abayaColorMap } : {}),
      bumpMap: tex.ihramBumpMap,
      bumpScale: 0.012,
      roughnessMap: tex.ihramRoughnessMap,
      roughness: 0.76,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  const maleTaqiyahGeo = track(
    (() => {
      const g = new THREE.SphereGeometry(0.133, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.45);
      g.scale(0.91, 1.0, 1.02);
      g.rotateX(-0.17);
      g.translate(0, 0.022, -0.010);
      return g;
    })()
  );
  const maleTaqiyahMesh = new THREE.Mesh(maleTaqiyahGeo, taqiyahWhiteMat);
  maleTaqiyahMesh.visible = false;

  const maleSongkokMesh = new THREE.Mesh(
    track(createSongkokCapGeometry(1.06, true)),
    songkokBlackMat
  );
  maleSongkokMesh.visible = false;

  const { shemaghGeo, agalGeo } = createSculptedShemaghParts(1.06, true);
  const shemaghGeoTracked = track(shemaghGeo);
  const maleShemaghMesh = new THREE.Mesh(shemaghGeoTracked, shemaghClothMat);
  maleShemaghMesh.visible = false;
  const maleAgalMesh = new THREE.Mesh(track(agalGeo), agalBlackMat);
  maleAgalMesh.visible = false;

  const fullBeardMesh = new THREE.Mesh(
    track(createFacialHairGeometry(1.06, 'full_beard', true)),
    hairMat
  );
  const lightBeardMesh = new THREE.Mesh(
    track(createFacialHairGeometry(1.06, 'light_beard', true)),
    hairMat
  );
  lightBeardMesh.visible = false;
  const mustacheMesh = new THREE.Mesh(
    track(createFacialHairGeometry(1.06, 'mustache', true)),
    hairMat
  );
  mustacheMesh.visible = false;

  const { hijabGeo, khimarGeo } = createSculptedHijabAndKhimar(1.06, true);
  const femaleHijabMesh = new THREE.Mesh(track(hijabGeo), hijabSilkMat);
  femaleHijabMesh.visible = false;

  const femaleKhimarMesh = new THREE.Mesh(track(khimarGeo), hijabSilkMat);
  femaleKhimarMesh.position.set(0, 0.42, -0.002);
  femaleKhimarMesh.visible = false;
  spineGroup.add(femaleKhimarMesh);

  const femaleNiqabMesh = new THREE.Mesh(track(createSculptedNiqabGeometry(1.06, true)), abayaCrepeMat);
  femaleNiqabMesh.visible = false;

  headGroup.add(
    adultHeadMesh,
    scleraMesh,
    irisBrowMesh,
    eyeGlintMesh,
    lipsMesh,
    longHairMesh,
    shortHairMesh,
    maleTaqiyahMesh,
    maleSongkokMesh,
    maleShemaghMesh,
    maleAgalMesh,
    fullBeardMesh,
    lightBeardMesh,
    mustacheMesh,
    femaleHijabMesh,
    femaleNiqabMesh
  );

  // Articulated Anatomical Legs (Hip -> Thigh -> Knee -> Calf -> Foot + Footwear) — strictly bottom-to-top profiles
  const thighProfile = [
    new THREE.Vector2(0.0, -0.38),
    new THREE.Vector2(0.052, -0.37),
    new THREE.Vector2(0.056, -0.28),
    new THREE.Vector2(0.065, -0.16),
    new THREE.Vector2(0.071, -0.02),
    new THREE.Vector2(0.0, 0),
  ];
  const thighGeo = track(new THREE.LatheGeometry(thighProfile, 14));
  const kneeGeo = track(new THREE.SphereGeometry(0.054, 10, 8));
  const calfProfile = [
    new THREE.Vector2(0.0, -0.440),
    new THREE.Vector2(0.032, -0.425),
    new THREE.Vector2(0.037, -0.34), // tapered ankle
    new THREE.Vector2(0.049, -0.22),
    new THREE.Vector2(0.060, -0.12), // gastrocnemius calf curve
    new THREE.Vector2(0.053, -0.02),
    new THREE.Vector2(0.0, 0),
  ];
  const calfGeo = track(new THREE.LatheGeometry(calfProfile, 14));

  // Trouser thigh & calf meshes for knee-articulated pants (bottom-to-top outward normals)
  const trouserThighGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.38),
        new THREE.Vector2(0.072, -0.37),
        new THREE.Vector2(0.079, -0.18),
        new THREE.Vector2(0.084, -0.02),
        new THREE.Vector2(0.0, 0.01),
      ],
      12
    )
  );
  const trouserKneeGeo = track(new THREE.SphereGeometry(0.071, 10, 8));
  const trouserCalfGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.438),
        new THREE.Vector2(0.042, -0.422),
        new THREE.Vector2(0.054, -0.35),
        new THREE.Vector2(0.067, -0.15),
        new THREE.Vector2(0.071, -0.02),
        new THREE.Vector2(0.0, 0),
      ],
      12
    )
  );

  const { footGeo, sandalGeo } = createSculptedFootParts(true, true);
  track(footGeo);
  track(sandalGeo);
  const { sneakerGeo, dressShoeGeo, femaleFlatGeo } = createCivilianFootwearParts(true);
  track(sneakerGeo);
  track(dressShoeGeo);
  track(femaleFlatGeo);

  const createHeroLeg = (side: -1 | 1) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * 0.098, 0, 0);

    const thigh = new THREE.Mesh(thighGeo, skinMat);
    const trouserThigh = new THREE.Mesh(trouserThighGeo, pantsClothMat);
    trouserThigh.visible = false;

    const calfPivot = new THREE.Group();
    calfPivot.position.set(0, -0.38, 0);

    const knee = new THREE.Mesh(kneeGeo, skinMat);
    const calf = new THREE.Mesh(calfGeo, skinMat);
    const trouserKnee = new THREE.Mesh(trouserKneeGeo, pantsClothMat);
    trouserKnee.visible = false;
    const trouserCalf = new THREE.Mesh(trouserCalfGeo, pantsClothMat);
    trouserCalf.visible = false;

    const footPivot = new THREE.Group();
    footPivot.position.set(0, -0.468, 0.01); // 0.85 - 0.38 - 0.468 = +0.002 (sole sits flush on floor!)
    const foot = new THREE.Mesh(footGeo, skinMat);
    const sandal = new THREE.Mesh(sandalGeo, sandalMat);
    const sneaker = new THREE.Mesh(sneakerGeo, shoeMat);
    sneaker.visible = false;
    const dressShoe = new THREE.Mesh(dressShoeGeo, shoeMat);
    dressShoe.visible = false;
    const femaleFlat = new THREE.Mesh(femaleFlatGeo, shoeMat);
    femaleFlat.visible = false;
    footPivot.add(foot, sandal, sneaker, dressShoe, femaleFlat);

    calfPivot.add(knee, calf, trouserKnee, trouserCalf, footPivot);
    hipPivot.add(thigh, trouserThigh, calfPivot);
    return {
      hipPivot,
      calfPivot,
      footPivot,
      thigh,
      trouserThigh,
      knee,
      calf,
      trouserKnee,
      trouserCalf,
      foot,
      sandal,
      sneaker,
      dressShoe,
      femaleFlat,
    };
  };

  const heroLegR = createHeroLeg(-1);
  const heroLegL = createHeroLeg(1);
  pelvisGroup.add(heroLegL.hipPivot, heroLegR.hipPivot);

  // Articulated Anatomical Arms & Spherical-Dome Capped Sleeves (bottom-to-top outward normals)
  const upperArmProfile = [
    new THREE.Vector2(0.0, -0.26),
    new THREE.Vector2(0.044, -0.255),
    new THREE.Vector2(0.051, -0.18),
    new THREE.Vector2(0.057, -0.10),
    new THREE.Vector2(0.062, -0.02),
    new THREE.Vector2(0.061, 0.012),
    new THREE.Vector2(0.050, 0.038),
    new THREE.Vector2(0.028, 0.055),
    new THREE.Vector2(0.0, 0.061),
  ];
  const upperArmGeo = track(new THREE.LatheGeometry(upperArmProfile, 12));
  const elbowGeo = track(new THREE.SphereGeometry(0.046, 10, 8));
  const forearmProfile = [
    new THREE.Vector2(0.0, -0.242),
    new THREE.Vector2(0.031, -0.235),
    new THREE.Vector2(0.039, -0.14),
    new THREE.Vector2(0.046, -0.06),
    new THREE.Vector2(0.045, -0.018),
    new THREE.Vector2(0.0, 0),
  ];
  const forearmGeo = track(new THREE.LatheGeometry(forearmProfile, 12));
  // Rounded shoulder-dome upper sleeve (seamless spherical shoulder cap across full ROM)
  const sleeveProfile = [
    new THREE.Vector2(0.0, -0.268),
    new THREE.Vector2(0.058, -0.264),
    new THREE.Vector2(0.062, -0.14),
    new THREE.Vector2(0.064, -0.02),
    new THREE.Vector2(0.062, 0.015),
    new THREE.Vector2(0.052, 0.042),
    new THREE.Vector2(0.030, 0.058),
    new THREE.Vector2(0.0, 0.064),
  ];
  const sleeveGeo = track(applyClothFolds(new THREE.LatheGeometry(sleeveProfile, 12), 8, 0.0035, 9, -0.26, 0.04));
  const shortSleeveGeo = track(
    applyClothFolds(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.150),
          new THREE.Vector2(0.062, -0.145),
          new THREE.Vector2(0.064, -0.02),
          new THREE.Vector2(0.061, 0.015),
          new THREE.Vector2(0.048, 0.042),
          new THREE.Vector2(0.0, 0.060),
        ],
        12
      ),
      8,
      0.0035,
      9,
      -0.14,
      0.04
    )
  );
  // Smooth tapered sleeve over elbow -> wrist cuff
  const forearmSleeveProfile = [
    new THREE.Vector2(0.0, -0.242),
    new THREE.Vector2(0.052, -0.238),
    new THREE.Vector2(0.054, -0.13),
    new THREE.Vector2(0.058, -0.02),
    new THREE.Vector2(0.048, 0.022),
    new THREE.Vector2(0.0, 0.036),
  ];
  const forearmSleeveGeo = track(
    applyClothFolds(new THREE.LatheGeometry(forearmSleeveProfile, 12), 8, 0.0035, 9, -0.23, 0.02)
  );
  const idtibaLeftCapGeo = track(
    applyClothFolds(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.125),
          new THREE.Vector2(0.062, -0.120),
          new THREE.Vector2(0.066, -0.030),
          new THREE.Vector2(0.062, 0.012),
          new THREE.Vector2(0.048, 0.038),
          new THREE.Vector2(0.0, 0.054),
        ],
        12
      ),
      7,
      0.003,
      9,
      -0.11,
      0.03
    )
  );

  const createHeroArm = (side: -1 | 1) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * 0.205, 0.450, 0); // Tightly nested in torso shoulder socket

    const upperArm = new THREE.Mesh(upperArmGeo, skinMat);
    const upperSleeve = new THREE.Mesh(sleeveGeo, ihramWhiteMat);
    const shortSleeve = new THREE.Mesh(shortSleeveGeo, shirtClothMat);
    shortSleeve.visible = false;
    const idtibaCap = new THREE.Mesh(idtibaLeftCapGeo, ihramWhiteMat);
    idtibaCap.visible = false;

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.26, 0);
    const elbow = new THREE.Mesh(elbowGeo, skinMat);
    const forearm = new THREE.Mesh(forearmGeo, skinMat);
    const forearmSleeve = new THREE.Mesh(forearmSleeveGeo, abayaCrepeMat);
    forearmSleeve.visible = false;

    const wristPivot = new THREE.Group();
    wristPivot.position.set(0, -0.24, 0.004);

    const handGeo = track(createSculptedHandGeometry(side, true, 1.0));
    const hand = new THREE.Mesh(handGeo, skinMat);
    wristPivot.add(hand);

    // Sculpted Tashahhud right hand (closed ring fist + articulated pointing index finger / Sababah)
    let tashahhudFist: THREE.Mesh | null = null;
    let sababahPivot: THREE.Group | null = null;
    let sababahMesh: THREE.Mesh | null = null;
    if (side === -1) {
      const { fistGeo, indexFingerGeo } = createTashahhudRightHandGeometries(1.0);
      tashahhudFist = new THREE.Mesh(track(fistGeo), skinMat);
      tashahhudFist.visible = false;
      sababahPivot = new THREE.Group();
      sababahPivot.position.set(0, -0.068, 0.019);
      sababahMesh = new THREE.Mesh(track(indexFingerGeo), skinMat);
      sababahPivot.add(sababahMesh);
      sababahPivot.visible = false;
      wristPivot.add(tashahhudFist, sababahPivot);
    }

    elbowPivot.add(elbow, forearm, forearmSleeve, wristPivot);
    shoulderPivot.add(upperArm, upperSleeve, shortSleeve, idtibaCap, elbowPivot);
    return {
      shoulderPivot,
      elbowPivot,
      wristPivot,
      upperArm,
      upperSleeve,
      shortSleeve,
      idtibaCap,
      elbow,
      forearm,
      forearmSleeve,
      hand,
      tashahhudFist,
      sababahPivot,
      sababahMesh,
    };
  };

  const heroArmR = createHeroArm(-1);
  heroArmR.shoulderPivot.name = 'heroShoulderR';
  const heroArmL = createHeroArm(1);
  heroArmL.shoulderPivot.name = 'heroShoulderL';
  spineGroup.add(heroArmL.shoulderPivot, heroArmR.shoulderPivot);

  const heroZamzamCupMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
      roughness: 0.42,
      metalness: 0.02,
    })
  );
  const heroZamzamCupMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.036, 0.024, 0.088, 14)),
    heroZamzamCupMat
  );
  const heroZamzamCupRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.0355, 0.0028, 6, 14)),
    heroZamzamCupMat
  );
  heroZamzamCupRim.rotation.x = Math.PI / 2;
  heroZamzamCupRim.position.y = 0.043;
  heroZamzamCupMesh.add(heroZamzamCupRim);
  heroZamzamCupMesh.position.set(0.012, -0.056, 0.032);
  heroZamzamCupMesh.rotation.x = Math.PI * 0.42;
  heroZamzamCupMesh.visible = false;
  heroArmR.hand.add(heroZamzamCupMesh);

  // Refined Golden Halo + Small Downward-Pointing Overhead Arrow Beacon
  const heroHalo = new THREE.Mesh(
    track(new THREE.RingGeometry(0.55, 0.76, 40)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      })
    )
  );
  heroHalo.rotation.x = -Math.PI / 2;
  heroHalo.position.y = 0.038;
  heroHalo.renderOrder = 4;

  const arrowTipGeo = new THREE.ConeGeometry(0.095, 0.14, 16);
  arrowTipGeo.rotateX(Math.PI);
  arrowTipGeo.translate(0, -0.05, 0);
  const arrowShaftGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.125, 14);
  arrowShaftGeo.translate(0, 0.0825, 0);
  const heroBeacon = new THREE.Mesh(
    track(mergeSculptedParts([arrowTipGeo, arrowShaftGeo])),
    emissiveGoldMat
  );
  heroBeacon.position.y = 1.98;
  heroHalo.visible = showIndicators;
  heroBeacon.visible = showIndicators;

  const heroShadowGeo =
    options?.shadowGeo ??
    (() => {
      const g = track(new THREE.PlaneGeometry(1, 1));
      g.rotateX(-Math.PI / 2);
      return g;
    })();
  const heroShadowMat =
    options?.shadowMat ??
    track(
      new THREE.MeshBasicMaterial({
        map: tex.contactShadowMap,
        color: 0xffffff,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
  const heroShadow = new THREE.Mesh(heroShadowGeo, heroShadowMat);
  heroShadow.position.y = 0.015;
  heroShadow.scale.set(0.76, 1, 0.78);
  heroShadow.renderOrder = 2;
  heroShadow.castShadow = false;
  heroShadow.receiveShadow = false;

  root.add(heroShadow, heroHalo, heroBeacon);

  // Disable dynamic shadow-map casting/receiving on every character part for peak mobile performance
  bodyPivot.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });

  let currentCharType: HeroCharacterType = 'man';
  let currentMaleOutfit: MaleOutfitStyle = 'ihram';
  let currentFemaleStyle: FemaleOutfitStyle = 'abaya_hijab';
  let defaultFacialHair: MaleFacialHairStyle = options?.facialHair ?? 'light_beard';

  const applyFacialHair = (style: MaleFacialHairStyle, visible: boolean) => {
    fullBeardMesh.visible = visible && style === 'full_beard';
    lightBeardMesh.visible = visible && style === 'light_beard';
    mustacheMesh.visible = visible && style === 'mustache';
  };

  // Persistent smooth IK/FK damping channels & distance-locked gait phase (zero per-frame allocations)
  let prevElapsed = -1;
  let stridePhase = 0;
  let prevRootX = Number.NaN;
  let prevRootZ = Number.NaN;
  let smoothedSpeedMps = 1.3;
  let harwalahBlend = 0;
  let prevLocState: LocomotionState = 'idle';
  let stateTransitionAge = 10;
  const smooth = {
    bodyY: 0,
    bodyZ: 0,
    bodyRx: 0,
    bodyRy: 0,
    bodyRz: 0,
    pelvisRx: 0,
    pelvisRy: 0,
    pelvisRz: 0,
    spinePy: 0.07,
    spinePz: 0,
    spineRx: 0,
    spineRy: 0,
    spineRz: 0,
    neckRx: 0,
    headRx: 0,
    headRy: 0,
    headRz: 0,
    legL_hx: 0,
    legL_hy: 0,
    legL_hz: 0,
    legR_hx: 0,
    legR_hy: 0,
    legR_hz: 0,
    legL_cx: 0,
    legL_cy: 0,
    legR_cx: 0,
    legR_cy: 0,
    legL_fx: 0,
    legL_fz: 0,
    legR_fx: 0,
    legR_fz: 0,
    armL_sx: 0,
    armL_sy: 0,
    armL_sz: 0.055,
    armL_ex: -0.14,
    armL_ey: 0,
    armL_ez: 0,
    wristL_rx: 0,
    wristL_ry: 0,
    wristL_rz: 0,
    armR_sx: 0,
    armR_sy: 0,
    armR_sz: -0.055,
    armR_ex: -0.14,
    armR_ey: 0,
    armR_ez: 0,
    wristR_rx: 0,
    wristR_ry: 0,
    wristR_rz: 0,
    sababahPitch: 0,
    tashahhudAmt: 0,
    tailRx: 0,
  };

  const applyHeroFootwear = (footwear: FootwearStyle, _isFemale: boolean, wearingSocks = false) => {
    const barefoot = footwear === 'barefoot';
    const isSandal = footwear === 'sandal';
    const isSneaker = footwear === 'sneaker';
    const isDress = footwear === 'dress_shoe';
    const isFemaleFlat = footwear === 'female_flat';

    [heroLegL, heroLegR].forEach((leg) => {
      leg.foot.visible = barefoot || isSandal;
      leg.foot.material = barefoot && wearingSocks ? sockMat : skinMat;
      leg.sandal.visible = isSandal;
      leg.sneaker.visible = isSneaker;
      leg.dressShoe.visible = isDress;
      leg.femaleFlat.visible = isFemaleFlat;
    });
  };

  let lastAppInitialized = false;
  let lastAppType: HeroCharacterType = 'man';
  let lastAppIdtiba = false;
  let lastAppHairShort = false;
  let lastAppHairStyle: HeroHairStyle | undefined = undefined;
  let lastAppRegularClothes = false;
  let lastAppBarefoot = true;
  let lastAppWearingSocks = false;
  let lastAppHasDjellabaHood = false;
  let lastAppMaleOutfit: MaleOutfitStyle | undefined = undefined;
  let lastAppMaleHeadgear: MaleHeadgearStyle | undefined = undefined;
  let lastAppFemaleStyle: FemaleOutfitStyle | undefined = undefined;
  let lastAppFacialHair: MaleFacialHairStyle = defaultFacialHair;
  let lastAppFootwear: FootwearStyle | undefined = undefined;
  let lastAppShowApron: boolean | undefined = undefined;
  let lastAppShortSleeves = false;

  const setAppearance = (
    type: HeroCharacterType,
    idtiba: boolean,
    hairShort: boolean,
    regularClothes = false,
    appearanceOpts?: HeroCharacterAppearanceOptions
  ) => {
    const isBarefoot = Boolean(idtiba) || (appearanceOpts?.barefoot ?? !regularClothes);
    const resolvedWearingSocks = Boolean(isBarefoot && appearanceOpts?.wearingSocks && regularClothes);
    const resolvedHasDjellabaHood = Boolean(appearanceOpts?.hasDjellabaHood);
    const resolvedFacialHair = appearanceOpts?.facialHair ?? defaultFacialHair;
    const resolvedHairStyle: HeroHairStyle =
      appearanceOpts?.hairStyle ?? (hairShort ? 'shaved' : 'long');
    const resolvedMaleOutfit = appearanceOpts?.maleOutfit;
    const resolvedMaleHeadgear = appearanceOpts?.maleHeadgear;
    const resolvedFemaleStyle = appearanceOpts?.femaleStyle;
    const resolvedFootwear = appearanceOpts?.footwear;
    const resolvedShowApron = appearanceOpts?.showApron;
    const resolvedShortSleeves = Boolean(appearanceOpts?.shortSleeves);

    if (
      lastAppInitialized &&
      lastAppType === type &&
      lastAppIdtiba === idtiba &&
      lastAppHairShort === hairShort &&
      lastAppHairStyle === resolvedHairStyle &&
      lastAppRegularClothes === regularClothes &&
      lastAppBarefoot === isBarefoot &&
      lastAppWearingSocks === resolvedWearingSocks &&
      lastAppHasDjellabaHood === resolvedHasDjellabaHood &&
      lastAppMaleOutfit === resolvedMaleOutfit &&
      lastAppMaleHeadgear === resolvedMaleHeadgear &&
      lastAppFemaleStyle === resolvedFemaleStyle &&
      lastAppFacialHair === resolvedFacialHair &&
      lastAppFootwear === resolvedFootwear &&
      lastAppShowApron === resolvedShowApron &&
      lastAppShortSleeves === resolvedShortSleeves
    ) {
      return;
    }

    lastAppInitialized = true;
    lastAppType = type;
    lastAppIdtiba = idtiba;
    lastAppHairShort = hairShort;
    lastAppHairStyle = resolvedHairStyle;
    lastAppRegularClothes = regularClothes;
    lastAppBarefoot = isBarefoot;
    lastAppWearingSocks = resolvedWearingSocks;
    lastAppHasDjellabaHood = resolvedHasDjellabaHood;
    lastAppMaleOutfit = resolvedMaleOutfit;
    lastAppMaleHeadgear = resolvedMaleHeadgear;
    lastAppFemaleStyle = resolvedFemaleStyle;
    lastAppFacialHair = resolvedFacialHair;
    lastAppFootwear = resolvedFootwear;
    lastAppShowApron = resolvedShowApron;
    lastAppShortSleeves = resolvedShortSleeves;

    currentCharType = type;
    const isFemale = type === 'woman' || type === 'child_f';
    const isChild = type === 'child_m' || type === 'child_f';
    if (appearanceOpts?.facialHair !== undefined) {
      defaultFacialHair = appearanceOpts.facialHair;
    }

    if (appearanceOpts?.showApron !== undefined) {
      barberApronMesh.visible = appearanceOpts.showApron;
    }

    // Child vs Adult natural body & head ratios (children have proportionally fuller head)
    if (isChild) {
      bodyPivot.scale.set(0.68, 0.67, 0.68);
      headGroup.scale.set(1.22, 1.22, 1.22); // effective world head ~0.82 vs body 0.67
    } else if (isFemale) {
      bodyPivot.scale.set(0.92, 0.94, 0.92);
      headGroup.scale.set(0.96, 0.96, 0.96);
    } else {
      bodyPivot.scale.set(1, 1, 1);
      headGroup.scale.set(1, 1, 1);
    }
    const shadowScale = isChild ? 0.68 : isFemale ? 0.94 : 1.0;
    heroShadow.scale.set(0.76 * shadowScale, 1, 0.78 * shadowScale);

    if (isFemale) {
      const femaleStyle: FemaleOutfitStyle =
        appearanceOpts?.femaleStyle ?? (isChild ? 'female_ihram' : 'abaya_hijab');
      currentFemaleStyle = femaleStyle;
      const isWhiteIhram =
        femaleStyle === 'female_ihram' || femaleStyle === 'female_ihram_niqab';
      const isNiqab =
        (femaleStyle === 'abaya_niqab' || femaleStyle === 'female_ihram_niqab') && !isChild;

      const clothMat = isWhiteIhram ? femaleIhramMat : abayaCrepeMat;
      const veilMat = isWhiteIhram ? femaleIhramMat : hijabSilkMat;
      femaleAbayaMesh.material = clothMat;
      femaleHijabMesh.material = veilMat;
      femaleKhimarMesh.material = veilMat;
      femaleNiqabMesh.material = isWhiteIhram ? femaleIhramMat : veilMat;
      heroArmL.upperSleeve.material = clothMat;
      heroArmR.upperSleeve.material = clothMat;
      heroArmL.forearmSleeve.material = clothMat;
      heroArmR.forearmSleeve.material = clothMat;

      izarMesh.visible = false;
      maleThobeMesh.visible = false;
      kameezSkirtMesh.visible = false;
      sarongWrapMesh.visible = false;
      djellabaHoodMesh.visible = false;
      trouserPelvisMesh.visible = false;
      femaleAbayaMesh.visible = true;
      maleTorsoMesh.visible = false;
      shirtTorsoMesh.visible = false;
      suitJacketMesh.visible = false;
      idtibaMesh.visible = false;
      backClothTail.visible = false;
      coveredRidaMesh.visible = false;
      maleTaqiyahMesh.visible = false;
      maleSongkokMesh.visible = false;
      maleShemaghMesh.visible = false;
      maleAgalMesh.visible = false;

      // Smoothly seat Khimar over shoulders & tuck female upper arms cleanly inside raglan shoulder contour
      femaleKhimarMesh.position.set(0, 0.425, -0.002);
      heroArmL.shoulderPivot.position.set(0.162, 0.430, 0);
      heroArmR.shoulderPivot.position.set(-0.162, 0.430, 0);
      [heroArmL, heroArmR].forEach((arm) => {
        arm.upperArm.scale.set(0.84, 0.96, 0.84);
        arm.upperSleeve.scale.set(0.84, 0.96, 0.84);
      });

      // Hijab & Khimar veil hair/neck; Niqab covers lower face & forehead leaving ONLY eyes & eyebrows
      longHairMesh.visible = false;
      shortHairMesh.visible = false;
      applyFacialHair('none', false);
      femaleHijabMesh.visible = true;
      femaleKhimarMesh.visible = true;
      femaleNiqabMesh.visible = isNiqab;

      // Full long modest sleeves covering entire arms, with natural skin-toned sculpted hands emerging from cuffs
      heroArmL.upperArm.material = clothMat;
      heroArmR.upperArm.material = clothMat;
      heroArmL.elbow.material = clothMat;
      heroArmR.elbow.material = clothMat;
      heroArmL.forearm.material = clothMat;
      heroArmR.forearm.material = clothMat;
      heroArmL.hand.material = skinMat;
      heroArmR.hand.material = skinMat;
      if (heroArmR.tashahhudFist) heroArmR.tashahhudFist.material = skinMat;
      if (heroArmR.sababahMesh) heroArmR.sababahMesh.material = skinMat;
      heroArmL.upperSleeve.visible = true;
      heroArmR.upperSleeve.visible = true;
      heroArmL.shortSleeve.visible = false;
      heroArmR.shortSleeve.visible = false;
      heroArmL.forearmSleeve.visible = true;
      heroArmR.forearmSleeve.visible = true;
      heroArmL.idtibaCap.visible = false;
      heroArmR.idtibaCap.visible = false;

      // Connect slim lower legs/ankles from inside closed Abaya underside solidly into feet/shoes
      heroLegL.hipPivot.position.x = 0.072;
      heroLegR.hipPivot.position.x = -0.072;
      [heroLegL, heroLegR].forEach((leg) => {
        leg.thigh.visible = false;
        leg.knee.visible = false;
        leg.trouserThigh.visible = false;
        leg.trouserKnee.visible = false;
        leg.calf.material = skinMat;
        leg.calf.scale.set(0.76, 1.0, 0.76);
        leg.trouserCalf.material = clothMat;
        leg.trouserCalf.scale.set(0.74, 1.0, 0.74);
        leg.calf.visible = isBarefoot;
        leg.trouserCalf.visible = !isBarefoot;
      });
      applyHeroFootwear(isBarefoot ? 'barefoot' : 'female_flat', true, resolvedWearingSocks);
    } else if (regularClothes || (appearanceOpts?.maleOutfit && appearanceOpts.maleOutfit !== 'ihram')) {
      const maleOutfit: MaleOutfitStyle =
        appearanceOpts?.maleOutfit && appearanceOpts.maleOutfit !== 'ihram'
          ? appearanceOpts.maleOutfit
          : 'thobe';
      currentMaleOutfit = maleOutfit;
      const isThobe = maleOutfit === 'thobe';
      const isKameez = maleOutfit === 'shalwar_kameez' || maleOutfit === 'african_kaftan';
      const isSarong = maleOutfit === 'baju_sarong';
      const isBatik = maleOutfit === 'batik';
      const isSuit = maleOutfit === 'formal_suit';
      const isShortSleeve =
        maleOutfit === 'tshirt_jeans' || Boolean(appearanceOpts?.shortSleeves);

      heroArmL.shoulderPivot.position.set(0.205, 0.450, 0);
      heroArmR.shoulderPivot.position.set(-0.205, 0.450, 0);
      [heroArmL, heroArmR].forEach((arm) => {
        arm.upperArm.scale.set(1, 1, 1);
        arm.upperSleeve.scale.set(1, 1, 1);
      });
      heroLegL.hipPivot.position.x = 0.098;
      heroLegR.hipPivot.position.x = -0.098;
      [heroLegL, heroLegR].forEach((leg) => {
        leg.calf.scale.set(1, 1, 1);
        leg.trouserCalf.scale.set(1, 1, 1);
      });

      izarMesh.visible = false;
      femaleAbayaMesh.visible = false;
      idtibaMesh.visible = false;
      backClothTail.visible = false;
      coveredRidaMesh.visible = false;
      femaleHijabMesh.visible = false;
      femaleKhimarMesh.visible = false;
      femaleNiqabMesh.visible = false;
      applyFacialHair(appearanceOpts?.facialHair ?? defaultFacialHair, !isChild);

      const upperMat = isThobe || isKameez || isSarong
        ? thobeClothMat
        : isBatik
          ? batikClothMat
          : isSuit
            ? suitClothMat
            : shirtClothMat;

      if (isThobe) {
        maleThobeMesh.visible = true;
        kameezSkirtMesh.visible = false;
        sarongWrapMesh.visible = false;
        djellabaHoodMesh.visible = resolvedHasDjellabaHood;
        trouserPelvisMesh.visible = false;
        maleTorsoMesh.visible = false;
        shirtTorsoMesh.visible = false;
        suitJacketMesh.visible = false;
      } else {
        maleThobeMesh.visible = false;
        kameezSkirtMesh.visible = isKameez;
        sarongWrapMesh.visible = isSarong;
        djellabaHoodMesh.visible = false;
        trouserPelvisMesh.visible = true;
        maleTorsoMesh.visible = false;
        shirtTorsoMesh.visible = true;
        suitJacketMesh.visible = isSuit;
        shirtTorsoMesh.material = isSuit ? ihramWhiteMat : isBatik ? batikClothMat : shirtClothMat;
      }

      // Arms
      [heroArmL, heroArmR].forEach((arm) => {
        arm.hand.material = skinMat;
        if (arm.tashahhudFist) arm.tashahhudFist.material = skinMat;
        if (arm.sababahMesh) arm.sababahMesh.material = skinMat;
        arm.idtibaCap.visible = false;
        if (isShortSleeve && !isThobe) {
          arm.upperArm.material = skinMat;
          arm.elbow.material = skinMat;
          arm.forearm.material = skinMat;
          arm.upperSleeve.visible = false;
          arm.forearmSleeve.visible = false;
          arm.shortSleeve.material = upperMat;
          arm.shortSleeve.visible = true;
        } else {
          arm.upperArm.material = upperMat;
          arm.elbow.material = upperMat;
          arm.forearm.material = upperMat;
          arm.upperSleeve.material = upperMat;
          arm.forearmSleeve.material = upperMat;
          arm.upperSleeve.visible = true;
          arm.forearmSleeve.visible = true;
          arm.shortSleeve.visible = false;
        }
      });

      // Headgear for civilian males (Shemagh/Ghutra ONLY on Gulf thobe; Songkok on SE Asian; Taqiyah or bare otherwise)
      const headgear: MaleHeadgearStyle =
        appearanceOpts?.maleHeadgear ?? (isThobe ? 'taqiyah' : 'none');
      const useShemagh = headgear === 'shemagh';
      const useGhutra = headgear === 'ghutra';
      const useSongkok = headgear === 'songkok';
      const useTaqiyah = headgear === 'taqiyah';
      maleTaqiyahMesh.visible = useTaqiyah;
      maleSongkokMesh.visible = useSongkok;
      maleShemaghMesh.material = useGhutra ? ghutraClothMat : shemaghClothMat;
      maleShemaghMesh.visible = useShemagh || useGhutra;
      maleAgalMesh.visible = useShemagh || useGhutra;

      if (useShemagh || useGhutra || useTaqiyah || useSongkok) {
        longHairMesh.visible = false;
        shortHairMesh.material = hairMat;
        shortHairMesh.scale.set(0.93, 0.91, 0.93);
        shortHairMesh.position.set(0, -0.008, 0.002);
        shortHairMesh.visible = resolvedHairStyle !== 'shaved';
      } else if (resolvedHairStyle === 'shaved') {
        longHairMesh.visible = false;
        shortHairMesh.visible = false;
      } else if (resolvedHairStyle === 'short_stubble') {
        longHairMesh.visible = false;
        shortHairMesh.material = hairMat;
        shortHairMesh.scale.set(0.915, 0.905, 0.920);
        shortHairMesh.position.set(0, -0.012, 0.002);
        shortHairMesh.visible = true;
      } else {
        shortHairMesh.material = hairMat;
        shortHairMesh.scale.set(1, 1, 1);
        shortHairMesh.position.set(0, 0, 0);
        longHairMesh.visible = !isChild;
        shortHairMesh.visible = isChild;
      }

      // Legs & trousers (hide bare legs inside Thobe & Trousers so skin never clips through clothes)
      [heroLegL, heroLegR].forEach((leg) => {
        if (isThobe) {
          leg.thigh.visible = false;
          leg.knee.visible = false;
          leg.calf.visible = false;
          leg.trouserThigh.visible = false;
          leg.trouserKnee.visible = false;
          leg.trouserCalf.visible = false;
        } else {
          leg.thigh.visible = false;
          leg.knee.visible = false;
          leg.calf.visible = false;
          leg.trouserThigh.material = isSuit ? suitClothMat : pantsClothMat;
          leg.trouserKnee.material = isSuit ? suitClothMat : pantsClothMat;
          leg.trouserCalf.material = isSuit ? suitClothMat : pantsClothMat;
          leg.trouserThigh.visible = true;
          leg.trouserKnee.visible = true;
          leg.trouserCalf.visible = true;
        }
      });

      // Footwear: strict barefoot indoors / carpets; outfit-matched outdoors
      let outdoorShoe: FootwearStyle = 'dress_shoe';
      if (resolvedFootwear && resolvedFootwear !== 'barefoot') {
        outdoorShoe = resolvedFootwear;
      } else if (isThobe || isKameez || isSarong) outdoorShoe = 'sandal';
      else if (maleOutfit === 'tshirt_jeans' || maleOutfit === 'tracksuit') outdoorShoe = 'sneaker';
      applyHeroFootwear(isBarefoot ? 'barefoot' : outdoorShoe, false, resolvedWearingSocks);
    } else {
      // Male or Boy Child in Authentic Two-Piece Cotton Ihram
      currentMaleOutfit = 'ihram';
      heroArmL.shoulderPivot.position.set(0.205, 0.450, 0);
      heroArmR.shoulderPivot.position.set(-0.205, 0.450, 0);
      [heroArmL, heroArmR].forEach((arm) => {
        arm.upperArm.scale.set(1, 1, 1);
        arm.upperSleeve.scale.set(1, 1, 1);
      });
      heroLegL.hipPivot.position.x = 0.098;
      heroLegR.hipPivot.position.x = -0.098;
      [heroLegL, heroLegR].forEach((leg) => {
        leg.calf.scale.set(1, 1, 1);
        leg.trouserCalf.scale.set(1, 1, 1);
        leg.thigh.visible = true;
        leg.knee.visible = true;
        leg.calf.visible = true;
      });
      heroArmL.upperArm.material = skinMat;
      heroArmR.upperArm.material = skinMat;
      heroArmL.elbow.material = skinMat;
      heroArmR.elbow.material = skinMat;
      heroArmL.forearm.material = skinMat;
      heroArmR.forearm.material = skinMat;
      heroArmL.hand.material = skinMat;
      heroArmR.hand.material = skinMat;
      if (heroArmR.tashahhudFist) heroArmR.tashahhudFist.material = skinMat;
      if (heroArmR.sababahMesh) heroArmR.sababahMesh.material = skinMat;
      heroArmL.upperSleeve.material = ihramWhiteMat;
      heroArmR.upperSleeve.material = ihramWhiteMat;

      izarMesh.visible = true;
      femaleAbayaMesh.visible = false;
      maleThobeMesh.visible = false;
      kameezSkirtMesh.visible = false;
      sarongWrapMesh.visible = false;
      djellabaHoodMesh.visible = false;
      trouserPelvisMesh.visible = false;
      maleTorsoMesh.visible = true;
      shirtTorsoMesh.visible = false;
      suitJacketMesh.visible = false;

      // Idtiba': Right shoulder (-X) & right arm uncovered! Left shoulder (+X) covered cleanly.
      idtibaMesh.visible = idtiba;
      backClothTail.visible = idtiba;
      coveredRidaMesh.visible = !idtiba;
      heroArmL.upperSleeve.visible = false;
      heroArmR.upperSleeve.visible = false;
      heroArmL.shortSleeve.visible = false;
      heroArmR.shortSleeve.visible = false;
      heroArmL.idtibaCap.visible = idtiba;
      heroArmR.idtibaCap.visible = false;
      heroArmL.forearmSleeve.visible = false;
      heroArmR.forearmSleeve.visible = false;

      femaleHijabMesh.visible = false;
      femaleKhimarMesh.visible = false;
      femaleNiqabMesh.visible = false;
      maleTaqiyahMesh.visible = false;
      maleSongkokMesh.visible = false;
      maleShemaghMesh.visible = false;
      maleAgalMesh.visible = false;
      applyFacialHair(appearanceOpts?.facialHair ?? defaultFacialHair, !isChild);
      if (resolvedHairStyle === 'shaved') {
        longHairMesh.visible = false;
        shortHairMesh.visible = false;
      } else if (resolvedHairStyle === 'short_stubble') {
        longHairMesh.visible = false;
        shortHairMesh.material = hairMat;
        shortHairMesh.scale.set(0.915, 0.905, 0.920);
        shortHairMesh.position.set(0, -0.012, 0.002);
        shortHairMesh.visible = true;
      } else {
        shortHairMesh.material = hairMat;
        shortHairMesh.scale.set(1, 1, 1);
        shortHairMesh.position.set(0, 0, 0);
        longHairMesh.visible = !isChild;
        shortHairMesh.visible = isChild;
      }

      // Barefoot inside Masjid al-Haram / rituals; open leather sandals ONLY outdoors
      [heroLegL, heroLegR].forEach((leg) => {
        leg.thigh.material = skinMat;
        leg.knee.material = skinMat;
        leg.calf.material = skinMat;
        leg.trouserThigh.visible = false;
        leg.trouserKnee.visible = false;
        leg.trouserCalf.visible = false;
      });
      const ihramOutdoorFootwear: FootwearStyle =
        resolvedFootwear && resolvedFootwear !== 'barefoot' ? resolvedFootwear : 'sandal';
      applyHeroFootwear(isBarefoot ? 'barefoot' : ihramOutdoorFootwear, false, false);
    }
  };

  const updateAnimation = (
    input: HeroCharacterAnimationInput,
    elapsed: number,
    isOverheadRitual: boolean
  ) => {
    const heroScale = isOverheadRitual ? 1.85 : 1;
    root.scale.setScalar(heroScale);
    const charType = input.characterType || currentCharType;
    const isFemale = charType === 'woman' || charType === 'child_f';
    const isChild = charType === 'child_m' || charType === 'child_f';
    const regularClothes = Boolean(input.wearingRegularClothes);

    if (showIndicators) {
      const haloPulse = (isOverheadRitual ? 1.25 : 1) * (1 + Math.sin(elapsed * 4.2) * 0.08);
      heroHalo.scale.set(haloPulse, haloPulse, 1);
    }

    const snap = prevElapsed < 0 || elapsed < prevElapsed || elapsed - prevElapsed > 0.35;
    const dt = snap ? 1 : Math.min(0.1, Math.max(0.001, elapsed - prevElapsed));
    prevElapsed = elapsed;

    const breathe = Math.sin(elapsed * 2.1) * 0.015;
    upperRobeOverlayMesh.visible = false;

    const showCup = Boolean(input.drinking && !input.walking && !input.praying && !input.sleeping);
    heroZamzamCupMesh.visible = showCup;

    // Classify active locomotion state for 0.35–0.5s smooth cross-fade damping
    const curLocState: LocomotionState = input.praying
      ? 'pray'
      : input.sleeping
        ? 'sleep'
        : input.sitting || input.sittingDhikr
          ? 'sit'
          : input.crouching
            ? 'crouch'
            : showCup || input.trimmingHair || (input.throwingPhase && input.throwingPhase > 0) || input.pointingRightHand || input.raisingHands
              ? 'ritual'
              : input.walking
                ? input.harwalah
                  ? 'harwalah'
                  : 'walk'
                : 'idle';

    if (snap) {
      prevLocState = curLocState;
      stateTransitionAge = 10;
      prevRootX = root.position.x;
      prevRootZ = root.position.z;
      harwalahBlend = input.walking && input.harwalah ? 1 : 0;
    } else {
      if (curLocState !== prevLocState) {
        prevLocState = curLocState;
        stateTransitionAge = 0;
      } else {
        stateTransitionAge = Math.min(10, stateTransitionAge + dt);
      }
      harwalahBlend = THREE.MathUtils.damp(
        harwalahBlend,
        input.walking && input.harwalah ? 1 : 0,
        5.5,
        dt
      );
    }

    // Auto-sense actual world displacement speed (divided by heroScale for overhead ritual scaling)
    // so foot contact speed matches ground travel without tile sliding across all 4 viewers,
    // while honoring walkSpeedScale and clamping cleanly so long compressed tour corridors
    // never produce frantic Olympic-sprint leg frequencies.
    const walkScale = THREE.MathUtils.clamp(input.walkSpeedScale ?? 1, 0.35, 2.2);
    const nominalWalkSpeed =
      THREE.MathUtils.lerp(
        isChild ? 0.96 : isFemale ? 1.12 : 1.24,
        isChild ? 1.72 : isFemale ? 1.96 : 2.18,
        harwalahBlend
      ) * walkScale;
    let activeSpeedMps = nominalWalkSpeed;
    if (input.speedMps !== undefined) {
      activeSpeedMps = Math.max(0, input.speedMps);
    } else if (!snap && Number.isFinite(prevRootX) && Number.isFinite(prevRootZ) && dt > 0.0005) {
      const dx = root.position.x - prevRootX;
      const dz = root.position.z - prevRootZ;
      const disp = Math.hypot(dx, dz) / Math.max(1, heroScale * 0.72);
      // Use measured displacement when moving continuously (ignore instant step teleports > 3.5m)
      if (disp > 0.002 && disp < 3.5) {
        const instSpeed = disp / dt;
        const maxWalkCap = (isChild ? 1.45 : isFemale ? 1.60 : 1.74) * walkScale;
        const maxHarwalahCap = (isChild ? 2.18 : isFemale ? 2.40 : 2.65) * walkScale;
        const maxCap = THREE.MathUtils.lerp(maxWalkCap, maxHarwalahCap, harwalahBlend);
        activeSpeedMps = THREE.MathUtils.clamp(instSpeed * Math.min(1, walkScale), 0.28, maxCap);
      }
    }
    prevRootX = root.position.x;
    prevRootZ = root.position.z;
    smoothedSpeedMps = snap
      ? activeSpeedMps
      : THREE.MathUtils.damp(smoothedSpeedMps, activeSpeedMps, 9.0, dt);

    // Zero-exception barefoot enforcement during prayer, seated dhikr, Tawaf idtiba', or harwalah
    if (
      (input.praying || input.sittingDhikr || input.idtiba || input.harwalah) &&
      (heroLegL.sandal.visible ||
        heroLegL.sneaker.visible ||
        heroLegL.dressShoe.visible ||
        heroLegL.femaleFlat.visible)
    ) {
      applyHeroFootwear('barefoot', isFemale);
      lastAppBarefoot = true;
      lastAppFootwear = 'barefoot';
    }

    // Keep connected female ankles visible when standing/walking/bowing; hide only during deep kneel/sit
    if (isFemale) {
      const showFemaleCalves = !input.praying && !input.sittingDhikr && !input.sitting && !input.sleeping;
      const isHeroBarefoot =
        heroLegL.foot.visible &&
        !heroLegL.sandal.visible &&
        !heroLegL.sneaker.visible &&
        !heroLegL.dressShoe.visible &&
        !heroLegL.femaleFlat.visible;
      heroLegL.calf.visible = showFemaleCalves && isHeroBarefoot;
      heroLegL.trouserCalf.visible = showFemaleCalves && !isHeroBarefoot;
      heroLegR.calf.visible = showFemaleCalves && isHeroBarefoot;
      heroLegR.trouserCalf.visible = showFemaleCalves && !isHeroBarefoot;
    }

    // Target skeleton pose channels (initialized from living standing idle by default)
    const idleJ = computeIdleJoints(elapsed, 0, { isFemale, isChild }, _heroHumanJoints);
    let tBodyY = idleJ.bodyY;
    let tBodyZ = idleJ.bodyZ;
    let tBodyRx = idleJ.bodyRx;
    let tBodyRy = idleJ.bodyRy;
    let tBodyRz = idleJ.bodyRz;
    let tPelvisRx = idleJ.pelvisRx;
    let tPelvisRy = idleJ.pelvisRy;
    let tPelvisRz = idleJ.pelvisRz;
    const tSpinePy = 0.07;
    const tSpinePz = 0;
    let tSpineRx = idleJ.spineRx;
    let tSpineRy = idleJ.spineRy;
    let tSpineRz = idleJ.spineRz;
    let tHeadRx = idleJ.headRx;
    let tHeadRy = idleJ.headRy;
    let tHeadRz = idleJ.headRz;
    let tLegL_hx = idleJ.legL_hx;
    let tLegL_hy = idleJ.legL_hy;
    let tLegL_hz = idleJ.legL_hz;
    let tLegR_hx = idleJ.legR_hx;
    let tLegR_hy = idleJ.legR_hy;
    let tLegR_hz = idleJ.legR_hz;
    let tLegL_cx = idleJ.legL_cx;
    let tLegL_cy = idleJ.legL_cy;
    let tLegR_cx = idleJ.legR_cx;
    let tLegR_cy = idleJ.legR_cy;
    let tLegL_fx = idleJ.legL_fx;
    let tLegL_fz = idleJ.legL_fz;
    let tLegR_fx = idleJ.legR_fx;
    let tLegR_fz = idleJ.legR_fz;
    let tArmL_sx = idleJ.armL_sx;
    let tArmL_sy = idleJ.armL_sy;
    let tArmL_sz = idleJ.armL_sz;
    let tArmL_ex = idleJ.armL_ex;
    let tArmL_ey = idleJ.armL_ey;
    let tArmL_ez = idleJ.armL_ez;
    let tWristL_rx = idleJ.wristL_rx;
    let tWristL_ry = idleJ.wristL_ry;
    let tWristL_rz = idleJ.wristL_rz;
    let tArmR_sx = idleJ.armR_sx;
    let tArmR_sy = idleJ.armR_sy;
    let tArmR_sz = idleJ.armR_sz;
    let tArmR_ex = idleJ.armR_ex;
    let tArmR_ey = idleJ.armR_ey;
    let tArmR_ez = idleJ.armR_ez;
    let tWristR_rx = idleJ.wristR_rx;
    let tWristR_ry = idleJ.wristR_ry;
    let tWristR_rz = idleJ.wristR_rz;
    let tSababahPitch = 0;
    let tTashahhudAmt = 0;
    let tTailRx = 0;

    const applyHumanJoints = (hj: typeof _heroHumanJoints) => {
      tBodyY = hj.bodyY;
      tBodyZ = hj.bodyZ;
      tBodyRx = hj.bodyRx;
      tBodyRy = hj.bodyRy;
      tBodyRz = hj.bodyRz;
      tPelvisRx = hj.pelvisRx;
      tPelvisRy = hj.pelvisRy;
      tPelvisRz = hj.pelvisRz;
      tSpineRx = hj.spineRx;
      tSpineRy = hj.spineRy;
      tSpineRz = hj.spineRz;
      tHeadRx = hj.headRx;
      tHeadRy = hj.headRy;
      tHeadRz = hj.headRz;
      tLegL_hx = hj.legL_hx;
      tLegL_hy = hj.legL_hy;
      tLegL_hz = hj.legL_hz;
      tLegL_cx = hj.legL_cx;
      tLegL_cy = hj.legL_cy;
      tLegL_fx = hj.legL_fx;
      tLegL_fz = hj.legL_fz;
      tLegR_hx = hj.legR_hx;
      tLegR_hy = hj.legR_hy;
      tLegR_hz = hj.legR_hz;
      tLegR_cx = hj.legR_cx;
      tLegR_cy = hj.legR_cy;
      tLegR_fx = hj.legR_fx;
      tLegR_fz = hj.legR_fz;
      tArmL_sx = hj.armL_sx;
      tArmL_sy = hj.armL_sy;
      tArmL_sz = hj.armL_sz;
      tArmL_ex = hj.armL_ex;
      tArmL_ey = hj.armL_ey;
      tArmL_ez = hj.armL_ez;
      tWristL_rx = hj.wristL_rx;
      tWristL_ry = hj.wristL_ry;
      tWristL_rz = hj.wristL_rz;
      tArmR_sx = hj.armR_sx;
      tArmR_sy = hj.armR_sy;
      tArmR_sz = hj.armR_sz;
      tArmR_ex = hj.armR_ex;
      tArmR_ey = hj.armR_ey;
      tArmR_ez = hj.armR_ez;
      tWristR_rx = hj.wristR_rx;
      tWristR_ry = hj.wristR_ry;
      tWristR_rz = hj.wristR_rz;
    };
    // (Remaining joint channels initialized above from living standing idle)

    if (input.praying) {
      const j =
        input.externalPrayerJoints ??
        (() => {
          const rakahs: PrayerRakahCount = input.prayRakahs ?? 2;
          const defaultDur = rakahs === 4 ? 76 : rakahs === 3 ? 58 : 42;
          const rawP = input.prayPhase !== undefined ? input.prayPhase : (elapsed % defaultDur) / defaultDur;
          const pose = evaluateUnifiedSalahCycle(rawP, rakahs, _heroUnifiedPose, elapsed);

          if (isFemale) {
            const showStandingCalves = pose.kneelAmt <= 0.25;
            const isHeroBarefoot = heroLegL.foot.visible && !heroLegL.sandal.visible;
            heroLegL.calf.visible = showStandingCalves && isHeroBarefoot;
            heroLegL.trouserCalf.visible = showStandingCalves && !isHeroBarefoot;
            heroLegR.calf.visible = showStandingCalves && isHeroBarefoot;
            heroLegR.trouserCalf.visible = showStandingCalves && !isHeroBarefoot;
          }

          return computeUnifiedHeroPrayerJoints(
            pose,
            { isFemale, isChild, breathe: Math.sin(elapsed * 2.1) },
            _heroPrayerJoints
          );
        })();

      tBodyY = j.bodyY;
      tBodyZ = j.bodyZ;
      tBodyRx = j.bodyRx;
      tBodyRy = 0;
      tBodyRz = 0;
      tPelvisRx = j.pelvisRx;
      tPelvisRy = j.pelvisRy;
      tPelvisRz = 0;
      tSpineRx = j.spineRx;
      tSpineRy = 0;
      tSpineRz = 0;
      tHeadRx = j.headRx;
      tHeadRy = j.headRy;
      tHeadRz = 0;

      tLegL_hx = j.legL_hx;
      tLegL_hy = j.legL_hy;
      tLegL_hz = j.legL_hz;
      tLegL_cx = j.legL_cx;
      tLegL_cy = j.legL_cy;
      tLegL_fx = j.legL_fx;
      tLegL_fz = j.legL_fz;

      tLegR_hx = j.legR_hx;
      tLegR_hy = j.legR_hy;
      tLegR_hz = j.legR_hz;
      tLegR_cx = j.legR_cx;
      tLegR_cy = j.legR_cy;
      tLegR_fx = j.legR_fx;
      tLegR_fz = j.legR_fz;

      tArmL_sx = j.armL_sx;
      tArmL_sy = j.armL_sy;
      tArmL_sz = j.armL_sz;
      tArmL_ex = j.armL_ex;
      tArmL_ey = j.armL_ey;
      tArmL_ez = j.armL_ez;
      tWristL_rx = j.wristL_rx;
      tWristL_ry = j.wristL_ry;
      tWristL_rz = j.wristL_rz;

      tArmR_sx = j.armR_sx;
      tArmR_sy = j.armR_sy;
      tArmR_sz = j.armR_sz;
      tArmR_ex = j.armR_ex;
      tArmR_ey = j.armR_ey;
      tArmR_ez = j.armR_ez;
      tWristR_rx = j.wristR_rx;
      tWristR_ry = j.wristR_ry;
      tWristR_rz = j.wristR_rz;

      tTashahhudAmt = j.tashahhudFingerAmt;
      tSababahPitch = j.tashahhudFingerPitch;
    } else if (input.sleeping) {
      // Ground-snapped Sunnah right-side sleeping (palm under cheek) or supine rest,
      // supporting smooth 4-stage stand -> sit -> brace hand -> lie-down transition!
      const sleepStyle: SleepPostureStyle = input.sleepStyle ?? 'right_side';
      const sj =
        input.sleepTransition !== undefined
          ? computeLieDownTransitionJoints(
              input.sleepTransition,
              sleepStyle,
              elapsed,
              0,
              { isFemale, isChild },
              _heroHumanJoints
            )
          : computeSleepingJoints(sleepStyle, elapsed, 0, { isFemale, isChild }, _heroHumanJoints);
      applyHumanJoints(sj);
    } else if (input.sitting || input.sittingDhikr) {
      // Unified anatomical floor sitting (defaults to seamless post-prayer Iftirash for sittingDhikr)
      const sitStyle: SitPostureStyle =
        input.sitStyle ?? (input.sittingDhikr ? 'iftirash' : 'cross_legged');
      const sitActivity: SitActivity =
        input.sitActivity ?? (input.sittingDhikr ? 'dua' : 'rest');
      const sj = computeSittingJoints(
        sitStyle,
        sitActivity,
        elapsed,
        0,
        { isFemale, isChild },
        _heroHumanJoints
      );
      applyHumanJoints(sj);
    } else if (showCup) {
      const sipWave = Math.pow(0.5 - 0.5 * Math.cos(elapsed * 2.55), 1.35);
      tSpineRx = -0.01 - sipWave * 0.03 + breathe * 0.4;
      tHeadRx = -0.02 - sipWave * 0.14;
      tArmL_sx = -0.06;
      tArmL_sz = 0.06;
      tArmL_ex = -0.22;
      tArmR_sx = -0.68 - sipWave * 0.42;
      tArmR_sy = 0.36 + sipWave * 0.18;
      tArmR_sz = -0.08 + sipWave * 0.10;
      tArmR_ex = -1.10 - sipWave * 0.88;
      tArmR_ey = 0.08 + sipWave * 0.10;
      tWristR_rx = -0.10 + sipWave * 0.32;
      tWristR_rz = 0.22;
    } else if (input.trimmingHair) {
      const snipWave = Math.sin(elapsed * 5.2);
      tSpineRx = breathe * 0.4;
      tHeadRx = 0.08;
      tHeadRy = -0.10;
      tArmL_sx = -0.88;
      tArmL_sy = 0.26;
      tArmL_sz = -0.14;
      tArmL_ex = -1.52;
      tArmL_ez = -0.32;
      tArmR_sx = -1.16 + snipWave * 0.04;
      tArmR_sy = -0.20;
      tArmR_sz = 0.18;
      tArmR_ex = -1.68 + snipWave * 0.11;
      tArmR_ez = 0.26;
    } else if (input.crouching) {
      const reach = 0.5 + 0.5 * Math.sin(elapsed * 3.2);
      tBodyY = -0.085;
      tBodyRx = 0.08;
      tSpineRx = 0.68;
      tHeadRx = 0.22;
      tLegL_hx = -0.46;
      tLegR_hx = -0.46;
      tLegL_cx = 0.86;
      tLegR_cx = 0.86;
      tLegL_fx = -0.34;
      tLegR_fx = -0.34;
      tArmL_sx = -0.68;
      tArmL_sz = 0.08;
      tArmL_ex = -0.35;
      tArmR_sx = -1.18 - reach * 0.28;
      tArmR_sz = -0.06;
      tArmR_ex = -0.20;
    } else if (input.throwingPhase && input.throwingPhase > 0) {
      const p = THREE.MathUtils.clamp(input.throwingPhase, 0, 1);
      const windup = Math.sin(p * Math.PI);
      const forwardSnap = p < 0.4 ? -p * 2.5 : THREE.MathUtils.lerp(-1.0, 1.35, (p - 0.4) / 0.6);
      tSpineRx = 0.06 * windup;
      tSpineRy = -0.14 * Math.sin(p * Math.PI * 1.3);
      tLegL_hx = 0.14;
      tLegR_hx = -0.14;
      tLegL_cx = 0.12;
      tLegR_cx = 0.08;
      tArmL_sx = -0.18;
      tArmL_sz = 0.08;
      tArmL_ex = -0.45;
      tArmR_sx = -1.95 + forwardSnap * 0.85;
      tArmR_sy = 0.10;
      tArmR_sz = -0.12;
      tArmR_ex = -0.75 + p * 0.55;
    } else if (input.pointingRightHand) {
      tArmL_sz = 0.06;
      tArmL_ex = -0.18;
      tArmR_sx = -1.38 + Math.sin(elapsed * 2.6) * 0.05;
      tArmR_sz = -0.05;
      tArmR_ex = -0.28;
    } else if (input.raisingHands) {
      tSpineRx = -0.03 + breathe * 0.5;
      tHeadRx = -0.06;
      const duaFloat = Math.sin(elapsed * 2.2) * 0.055;
      tArmL_sx = -1.08 + duaFloat;
      tArmL_sy = 0.14;
      tArmL_sz = -0.10;
      tArmL_ex = -1.05;
      tArmL_ez = -0.16;
      tArmR_sx = -1.08 + duaFloat;
      tArmR_sy = -0.14;
      tArmR_sz = 0.10;
      tArmR_ex = -1.05;
      tArmR_ez = 0.16;
    } else if (input.walking) {
      // Speed-locked stride integration (zero foot sliding on speed/Harwalah changes!)
      const stepLen = computeStepLength({
        harwalahBlend,
        isFemale,
        isChild,
      });
      const omega = computeStrideFrequency(smoothedSpeedMps, stepLen);
      if (snap) {
        stridePhase = elapsed * omega;
      } else {
        stridePhase = (stridePhase + dt * omega) % (Math.PI * 200);
      }

      const gj = computeGaitJoints(
        stridePhase,
        elapsed,
        {
          harwalahBlend,
          isFemale,
          isChild,
          speedMps: smoothedSpeedMps,
          armSwingScale: isFemale ? 0.72 : 1.0,
        },
        _heroHumanJoints
      );
      applyHumanJoints(gj);
      tTailRx = 0.06 + harwalahBlend * 0.12 + Math.sin(stridePhase) * (0.08 + harwalahBlend * 0.08);
    }

    const tNeckRx = tHeadRx * 0.72;
    const tHeadLocalRx = tHeadRx * 0.28;

    // Silky 0.35–0.5s state cross-fade on locomotion transitions; crisp tracking during steady gait/prayer
    const isSteadyGait = curLocState === 'walk' || curLocState === 'harwalah';
    const isSlowPosture = curLocState === 'sit' || curLocState === 'sleep';
    const dampLambda =
      curLocState === 'pray' && input.externalPrayerJoints
        ? stateTransitionAge > 0.35
          ? 64
          : 26
        : curLocState === 'pray' && stateTransitionAge > 0.42
          ? 22
          : computeStateCrossFadeLambda(stateTransitionAge, isSteadyGait, isSlowPosture);

    smooth.bodyY = dampVal(smooth.bodyY, tBodyY, dampLambda, dt, snap);
    smooth.bodyZ = dampVal(smooth.bodyZ, tBodyZ, dampLambda, dt, snap);
    smooth.bodyRx = dampVal(smooth.bodyRx, tBodyRx, dampLambda, dt, snap);
    smooth.bodyRy = dampVal(smooth.bodyRy, tBodyRy, dampLambda, dt, snap);
    smooth.bodyRz = dampVal(smooth.bodyRz, tBodyRz, dampLambda, dt, snap);
    smooth.pelvisRx = dampVal(smooth.pelvisRx, tPelvisRx, dampLambda, dt, snap);
    smooth.pelvisRy = dampVal(smooth.pelvisRy, tPelvisRy, dampLambda, dt, snap);
    smooth.pelvisRz = dampVal(smooth.pelvisRz, tPelvisRz, dampLambda, dt, snap);
    smooth.spinePy = dampVal(smooth.spinePy, tSpinePy, dampLambda, dt, snap);
    smooth.spinePz = dampVal(smooth.spinePz, tSpinePz, dampLambda, dt, snap);
    smooth.spineRx = dampVal(smooth.spineRx, tSpineRx, dampLambda, dt, snap);
    smooth.spineRy = dampVal(smooth.spineRy, tSpineRy, dampLambda, dt, snap);
    smooth.spineRz = dampVal(smooth.spineRz, tSpineRz, dampLambda, dt, snap);
    smooth.neckRx = dampVal(smooth.neckRx, tNeckRx, dampLambda, dt, snap);
    smooth.headRx = dampVal(smooth.headRx, tHeadLocalRx, dampLambda, dt, snap);
    smooth.headRy = dampVal(smooth.headRy, tHeadRy, dampLambda, dt, snap);
    smooth.headRz = dampVal(smooth.headRz, tHeadRz, dampLambda, dt, snap);

    smooth.legL_hx = dampVal(smooth.legL_hx, tLegL_hx, dampLambda, dt, snap);
    smooth.legL_hy = dampVal(smooth.legL_hy, tLegL_hy, dampLambda, dt, snap);
    smooth.legL_hz = dampVal(smooth.legL_hz, tLegL_hz, dampLambda, dt, snap);
    smooth.legR_hx = dampVal(smooth.legR_hx, tLegR_hx, dampLambda, dt, snap);
    smooth.legR_hy = dampVal(smooth.legR_hy, tLegR_hy, dampLambda, dt, snap);
    smooth.legR_hz = dampVal(smooth.legR_hz, tLegR_hz, dampLambda, dt, snap);
    smooth.legL_cx = dampVal(smooth.legL_cx, tLegL_cx, dampLambda, dt, snap);
    smooth.legL_cy = dampVal(smooth.legL_cy, tLegL_cy, dampLambda, dt, snap);
    smooth.legR_cx = dampVal(smooth.legR_cx, tLegR_cx, dampLambda, dt, snap);
    smooth.legR_cy = dampVal(smooth.legR_cy, tLegR_cy, dampLambda, dt, snap);
    smooth.legL_fx = dampVal(smooth.legL_fx, tLegL_fx, dampLambda, dt, snap);
    smooth.legL_fz = dampVal(smooth.legL_fz, tLegL_fz, dampLambda, dt, snap);
    smooth.legR_fx = dampVal(smooth.legR_fx, tLegR_fx, dampLambda, dt, snap);
    smooth.legR_fz = dampVal(smooth.legR_fz, tLegR_fz, dampLambda, dt, snap);

    smooth.armL_sx = dampVal(smooth.armL_sx, tArmL_sx, dampLambda, dt, snap);
    smooth.armL_sy = dampVal(smooth.armL_sy, tArmL_sy, dampLambda, dt, snap);
    smooth.armL_sz = dampVal(smooth.armL_sz, tArmL_sz, dampLambda, dt, snap);
    smooth.armL_ex = dampVal(smooth.armL_ex, tArmL_ex, dampLambda, dt, snap);
    smooth.armL_ey = dampVal(smooth.armL_ey, tArmL_ey, dampLambda, dt, snap);
    smooth.armL_ez = dampVal(smooth.armL_ez, tArmL_ez, dampLambda, dt, snap);
    smooth.wristL_rx = dampVal(smooth.wristL_rx, tWristL_rx, dampLambda, dt, snap);
    smooth.wristL_ry = dampVal(smooth.wristL_ry, tWristL_ry, dampLambda, dt, snap);
    smooth.wristL_rz = dampVal(smooth.wristL_rz, tWristL_rz, dampLambda, dt, snap);

    smooth.armR_sx = dampVal(smooth.armR_sx, tArmR_sx, dampLambda, dt, snap);
    smooth.armR_sy = dampVal(smooth.armR_sy, tArmR_sy, dampLambda, dt, snap);
    smooth.armR_sz = dampVal(smooth.armR_sz, tArmR_sz, dampLambda, dt, snap);
    smooth.armR_ex = dampVal(smooth.armR_ex, tArmR_ex, dampLambda, dt, snap);
    smooth.armR_ey = dampVal(smooth.armR_ey, tArmR_ey, dampLambda, dt, snap);
    smooth.armR_ez = dampVal(smooth.armR_ez, tArmR_ez, dampLambda, dt, snap);
    smooth.wristR_rx = dampVal(smooth.wristR_rx, tWristR_rx, dampLambda, dt, snap);
    smooth.wristR_ry = dampVal(smooth.wristR_ry, tWristR_ry, dampLambda, dt, snap);
    smooth.wristR_rz = dampVal(smooth.wristR_rz, tWristR_rz, dampLambda, dt, snap);

    smooth.sababahPitch = dampVal(smooth.sababahPitch, tSababahPitch, 20, dt, snap);
    smooth.tashahhudAmt = dampVal(smooth.tashahhudAmt, tTashahhudAmt, 20, dt, snap);
    smooth.tailRx = dampVal(smooth.tailRx, tTailRx, dampLambda, dt, snap);

    bodyPivot.position.set(0, smooth.bodyY, smooth.bodyZ);
    bodyPivot.rotation.set(smooth.bodyRx, smooth.bodyRy, smooth.bodyRz);
    pelvisGroup.rotation.set(smooth.pelvisRx, smooth.pelvisRy, smooth.pelvisRz);
    spineGroup.position.set(0, smooth.spinePy, smooth.spinePz);
    spineGroup.rotation.set(smooth.spineRx, smooth.spineRy, smooth.spineRz);
    neckPivot.rotation.set(smooth.neckRx, smooth.headRy * 0.45, smooth.headRz * 0.35);
    headGroup.rotation.set(smooth.headRx, smooth.headRy * 0.55, smooth.headRz * 0.65);
    backClothTail.rotation.set(smooth.tailRx, 0, 0);

    heroLegL.hipPivot.rotation.set(smooth.legL_hx, smooth.legL_hy, smooth.legL_hz);
    heroLegR.hipPivot.rotation.set(smooth.legR_hx, smooth.legR_hy, smooth.legR_hz);
    heroLegL.calfPivot.rotation.set(smooth.legL_cx, smooth.legL_cy, 0);
    heroLegR.calfPivot.rotation.set(smooth.legR_cx, smooth.legR_cy, 0);
    heroLegL.footPivot.rotation.set(smooth.legL_fx, 0, smooth.legL_fz);
    heroLegR.footPivot.rotation.set(smooth.legR_fx, 0, smooth.legR_fz);

    // Sync 7-bone garment skeleton identically to rig transforms + fold lower calf hem flat in kneel/sit/sujood
    pelvisBone.rotation.set(smooth.pelvisRx, smooth.pelvisRy, smooth.pelvisRz);
    spineBone.position.set(0, smooth.spinePy, smooth.spinePz);
    spineBone.rotation.set(smooth.spineRx, smooth.spineRy, smooth.spineRz);
    const isCrossLeggedSit = (input.sitting || input.sittingDhikr) && input.sitStyle === 'cross_legged';
    thighLBone.rotation.set(
      isCrossLeggedSit ? -1.42 : smooth.legL_hx,
      isCrossLeggedSit ? 0.32 : smooth.legL_hy * 0.35,
      isCrossLeggedSit ? 0.24 : smooth.legL_hz * 0.5
    );
    thighRBone.rotation.set(
      isCrossLeggedSit ? -1.42 : smooth.legR_hx,
      isCrossLeggedSit ? -0.32 : smooth.legR_hy * 0.35,
      isCrossLeggedSit ? -0.24 : smooth.legR_hz * 0.5
    );
    const kneelWeightL = THREE.MathUtils.clamp((smooth.legL_cx - 0.35) / 1.92, 0, 1);
    const kneelWeightR = THREE.MathUtils.clamp((smooth.legR_cx - 0.35) / 1.92, 0, 1);
    skirtCalfLBone.rotation.x = smooth.legL_cx;
    skirtCalfRBone.rotation.x = smooth.legR_cx;
    skirtCalfLBone.scale.set(1 + 0.05 * kneelWeightL, 1, 1 - 0.78 * kneelWeightL);
    skirtCalfRBone.scale.set(1 + 0.05 * kneelWeightR, 1, 1 - 0.78 * kneelWeightR);

    heroArmL.shoulderPivot.rotation.set(smooth.armL_sx, smooth.armL_sy, smooth.armL_sz);
    heroArmR.shoulderPivot.rotation.set(smooth.armR_sx, smooth.armR_sy, smooth.armR_sz);
    heroArmL.elbowPivot.rotation.set(smooth.armL_ex, smooth.armL_ey, smooth.armL_ez);
    heroArmR.elbowPivot.rotation.set(smooth.armR_ex, smooth.armR_ey, smooth.armR_ez);
    heroArmL.wristPivot.rotation.set(smooth.wristL_rx, smooth.wristL_ry, smooth.wristL_rz);
    heroArmR.wristPivot.rotation.set(smooth.wristR_rx, smooth.wristR_ry, smooth.wristR_rz);

    // Swap right hand to Sunnah closed ring fist + articulated pointing index finger (Sababah) during Tashahhud
    const showSababah = smooth.tashahhudAmt > 0.35 && !showCup;
    heroArmR.hand.visible = !showSababah;
    if (heroArmR.tashahhudFist) heroArmR.tashahhudFist.visible = showSababah;
    if (heroArmR.sababahPivot) {
      heroArmR.sababahPivot.visible = showSababah;
      heroArmR.sababahPivot.rotation.x = smooth.sababahPitch;
    }

    const shadowScale = isChild ? 0.68 : isFemale ? 0.94 : 1.0;
    const totalSpineRx = smooth.pelvisRx + smooth.spineRx;
    const lieAmt = THREE.MathUtils.clamp(-smooth.bodyRx / (Math.PI * 0.5), 0, 1);
    if (lieAmt > 0.08) {
      heroShadow.scale.set(
        THREE.MathUtils.lerp(0.80, 0.86, lieAmt) * shadowScale,
        1,
        THREE.MathUtils.lerp(0.86, 2.08, lieAmt) * shadowScale
      );
      heroShadow.position.z = -0.09 * lieAmt * shadowScale;
    } else if (input.praying) {
      const kneelWeight = THREE.MathUtils.clamp((smooth.legL_cx - 0.35) / 1.92, 0, 1);
      const forwardBow = Math.max(0, Math.sin(THREE.MathUtils.clamp(totalSpineRx, 0, Math.PI * 0.65)));
      heroShadow.scale.set(
        (0.76 + 0.08 * kneelWeight) * shadowScale,
        1,
        (0.78 + 0.10 * kneelWeight + 0.36 * forwardBow) * shadowScale
      );
      heroShadow.position.z = 0.14 * forwardBow * shadowScale;
    } else if (input.sitting || input.sittingDhikr) {
      heroShadow.scale.set(
        (isCrossLeggedSit ? 1.02 : 0.86) * shadowScale,
        1,
        0.98 * shadowScale
      );
      heroShadow.position.z = 0.08 * shadowScale;
    } else if (input.crouching) {
      heroShadow.scale.set(0.81 * shadowScale, 1, 0.89 * shadowScale);
      heroShadow.position.z = 0.08 * shadowScale;
    } else if (input.walking) {
      const strideSpread = Math.abs(Math.sin(stridePhase));
      heroShadow.scale.set(
        0.76 * shadowScale,
        1,
        (0.82 + strideSpread * (0.14 + harwalahBlend * 0.12)) * shadowScale
      );
      heroShadow.position.z = 0.02 * shadowScale;
    } else {
      heroShadow.scale.set(0.76 * shadowScale, 1, 0.78 * shadowScale);
      heroShadow.position.z = 0;
    }

    if (showIndicators) {
      const pelvisTiltDrop = 0.07 * (1 - Math.cos(THREE.MathUtils.clamp(pelvisGroup.rotation.x, 0, Math.PI * 0.5)));
      const spineDrop =
        pelvisTiltDrop +
        0.62 * (1 - Math.cos(THREE.MathUtils.clamp(totalSpineRx, 0, Math.PI * 0.5)));
      const crouchDrop = input.crouching ? 0.18 : 0;
      const lieDrop = lieAmt * 1.24;
      const rawDrop = Math.max(Math.max(0, -bodyPivot.position.y) + spineDrop + crouchDrop, lieDrop);
      const poseDropY = rawDrop * (isChild ? 0.68 : isFemale ? 0.94 : 1.0);
      const beaconBaseY = (isChild ? 1.48 : isFemale ? 1.88 : 1.98) - poseDropY;
      heroBeacon.rotation.y = elapsed * 2.0;
      heroBeacon.position.y = beaconBaseY + Math.sin(elapsed * 3.5) * 0.03;
    }
  };

  return {
    root,
    bodyPivot,
    beacon: heroBeacon,
    halo: heroHalo,
    shadow: heroShadow,
    setAppearance,
    updateAnimation,
  };
}

/**
 * Generates shared high-detail sculpted anatomical geometries for ALL 1,500+ instanced crowd pilgrims,
 * seated carpet worshippers, wheelchair riders, and electric cart passengers (zero extra draw calls).
 */
export function createCrowdCharacterGeometries(
  track: <T extends { dispose: () => void }>(item: T) => T
): CrowdCharacterGeometries {
  const cHeadGeo = track(createSculptedHeadGeometry(0.95, false, false));
  const cFaceScleraGeo = track(createFaceScleraGeometry(0.95, false));
  const cFaceDetailGeo = track(createFaceIrisAndBrowsGeometry(0.95, false));
  const cFaceGlintGeo = track(createFaceEyeGlintGeometry(0.95, false));
  const cFaceLipsGeo = track(createFaceLipsGeometry(0.95, false));
  const cMaleBeardGeo = track(createFacialHairGeometry(0.95, 'full_beard', false));
  const cLightBeardGeo = track(createFacialHairGeometry(0.95, 'light_beard', false));
  const cMustacheGeo = track(createFacialHairGeometry(0.95, 'mustache', false));
  const cHairCapGeo = track(createSculptedHairGeometry(0.95, false, false));
  const cShortHairGeo = track(createSculptedHairGeometry(0.95, true, false));
  const cTorsoGeo = track(createAnatomicalTorsoGeometry(false, false, false));
  const cShirtTorsoGeo = track(createCollaredShirtTorsoGeometry(false));
  const cSuitJacketGeo = track(createSuitJacketGeometry(false));
  const cIzarGeo = track(createSculptedIzarGeometry(1.0, false));
  const cThobeGeo = track(createSaudiThobeGeometry(false));
  const cThobeLowerGeo = track(createLowerThobeSkirtGeometry());
  const cKameezSkirtGeo = track(createKameezSkirtGeometry(false));
  const cSarongWrapGeo = track(createSarongWrapGeometry(false));
  const cDjellabaHoodGeo = track(createDjellabaHoodGeometry(false));
  const cTrouserPelvisGeo = track(createTrouserPelvisGeometry(false));
  const cTrouserTubeGeo = track(createTrouserTubeGeometry(false));
  const cSashGeo = track(createSculptedIdtibaRidaGeometry(false));
  const cCoveredRidaGeo = track(createCoveredRidaGeometry(false));
  const cAbayaGeo = track(createFlowingAbayaGeometry(false));
  const cAbayaLowerGeo = track(createLowerAbayaSkirtGeometry());
  const { hijabGeo, khimarGeo } = createSculptedHijabAndKhimar(0.95, false);
  const cHijabGeo = track(hijabGeo);
  const cKhimarGeo = track(khimarGeo);
  const cNiqabGeo = track(createSculptedNiqabGeometry(0.95, false));

  // Articulated Crowd Arm (bottom-to-top outward normals with tapered organic shoulder top)
  const cUpperArm = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, -0.24),
      new THREE.Vector2(0.044, -0.235),
      new THREE.Vector2(0.050, -0.12),
      new THREE.Vector2(0.048, -0.015),
      new THREE.Vector2(0.038, 0.020),
      new THREE.Vector2(0.0, 0.038),
    ],
    10
  );
  const cElbow = new THREE.SphereGeometry(0.044, 8, 7);
  cElbow.translate(0, -0.24, 0);
  const cForearm = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, -0.22),
      new THREE.Vector2(0.038, -0.215),
      new THREE.Vector2(0.043, -0.09),
      new THREE.Vector2(0.044, -0.015),
      new THREE.Vector2(0.0, 0),
    ],
    10
  );
  cForearm.rotateX(-0.22);
  cForearm.translate(0, -0.24, 0);
  const cArmGeo = track(mergeSculptedParts([cUpperArm, cElbow, cForearm]));

  // Short-sleeve cap in exact arm-pivot local frame for T-shirts & short-sleeve shirts
  const cUpperSleeveRaw = applyClothFolds(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.145),
        new THREE.Vector2(0.058, -0.140),
        new THREE.Vector2(0.061, -0.02),
        new THREE.Vector2(0.050, 0.024),
        new THREE.Vector2(0.0, 0.048),
      ],
      10
    ),
    8,
    0.0035,
    8,
    -0.14,
    0.04
  );
  const cUpperSleeveGeo = track(cUpperSleeveRaw);

  // Separate Crowd Hands in exact arm-pivot local frame (L & mirrored R so sleeves stay garment-colored while palms align symmetrically)
  const cHand = createSculptedHandGeometry(1, false, 0.88);
  cHand.rotateX(-0.22);
  cHand.translate(0, -0.45, 0.048);
  const cHandGeo = track(cHand);

  const cHandR = createSculptedHandGeometry(-1, false, 0.88);
  cHandR.rotateX(-0.22);
  cHandR.translate(0, -0.45, 0.048);
  const cHandRGeo = track(cHandR);

  // Articulated Crowd Leg (bottom-to-top outward normals: thigh -> knee -> calf -> foot)
  const cThigh = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, -0.36),
      new THREE.Vector2(0.048, -0.35),
      new THREE.Vector2(0.056, -0.18),
      new THREE.Vector2(0.062, -0.02),
      new THREE.Vector2(0.0, 0),
    ],
    9
  );
  const cKnee = new THREE.SphereGeometry(0.049, 7, 6);
  cKnee.translate(0, -0.36, 0.005);
  const cCalf = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, -0.415),
      new THREE.Vector2(0.029, -0.405),
      new THREE.Vector2(0.036, -0.34),
      new THREE.Vector2(0.052, -0.13),
      new THREE.Vector2(0.049, -0.02),
      new THREE.Vector2(0.0, 0),
    ],
    9
  );
  cCalf.translate(0, -0.36, 0);
  const { footGeo: crowdFoot, sandalGeo: crowdSandal } = createSculptedFootParts(false, true);
  crowdFoot.translate(0, -0.796, 0.005);
  crowdSandal.translate(0, -0.796, 0.005);
  const cLegBareGeo = track(mergeSculptedParts([cThigh, cKnee, cCalf, crowdFoot]));
  const cSandalGeo = track(crowdSandal);

  const { sneakerGeo: crowdSneaker, dressShoeGeo: crowdDressShoe, femaleFlatGeo: crowdFemaleFlat } =
    createCivilianFootwearParts(false);
  crowdSneaker.translate(0, -0.796, 0.005);
  crowdDressShoe.translate(0, -0.796, 0.005);
  crowdFemaleFlat.translate(0, -0.796, 0.005);
  const cSneakerGeo = track(crowdSneaker);
  const cDressShoeGeo = track(crowdDressShoe);
  const cFemaleFlatGeo = track(crowdFemaleFlat);

  // Sculpted Taqiyah (knitted Islamic prayer skullcap) + Gulf Shemagh & Agal
  const cTaqiyahGeo = track(
    (() => {
      const g = new THREE.SphereGeometry(0.124, 13, 8, 0, Math.PI * 2, 0, Math.PI * 0.43);
      g.scale(0.905, 1.05, 1.01);
      g.rotateX(-0.18);
      g.translate(0, 0.023, -0.010);
      return g;
    })()
  );
  const cSongkokGeo = track(createSongkokCapGeometry(0.95, false));
  const { shemaghGeo: crowdShemagh, agalGeo: crowdAgal } = createSculptedShemaghParts(0.95, false);
  const cShemaghGeo = track(crowdShemagh);
  const cAgalGeo = track(crowdAgal);

  // Compact folded seated cushion for cross-legged carpet worshippers (non-bulbous, hip-height <= 0.22m)
  const cSeatedLowerProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.215, 0.015),
    new THREE.Vector2(0.208, 0.095),
    new THREE.Vector2(0.175, 0.185),
    new THREE.Vector2(0.142, 0.222),
    new THREE.Vector2(0.0, 0.228),
  ];
  const cSeatedLowerGeo = track(
    applyClothFolds(new THREE.LatheGeometry(cSeatedLowerProfile, 12), 7, 0.005, 6, 0.015, 0.22)
  );
  cSeatedLowerGeo.scale(1.02, 1, 1.04);
  const cFemaleKneelingAbayaGeo = track(createFemaleKneelingAbayaGeometry());

  // Contoured anatomical limbs for wheelchair & electric-cart characters (smooth Lathe curves, zero raw cylinders)
  const wcThighGeo = track(
    (() => {
      const g = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.18),
          new THREE.Vector2(0.056, -0.17),
          new THREE.Vector2(0.065, -0.02),
          new THREE.Vector2(0.072, 0.14),
          new THREE.Vector2(0.0, 0.17),
        ],
        10
      );
      g.rotateX(Math.PI / 2);
      return g;
    })()
  );
  const wcSeatedCalfGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.18),
        new THREE.Vector2(0.036, -0.17),
        new THREE.Vector2(0.054, -0.02),
        new THREE.Vector2(0.055, 0.15),
        new THREE.Vector2(0.0, 0.17),
      ],
      10
    )
  );

  const wcArmTube = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, -0.37),
      new THREE.Vector2(0.033, -0.36),
      new THREE.Vector2(0.044, -0.22),
      new THREE.Vector2(0.045, -0.18),
      new THREE.Vector2(0.051, -0.06),
      new THREE.Vector2(0.048, 0.0),
      new THREE.Vector2(0.0, 0.02),
    ],
    10
  );
  const wcSeatedArmGeo = track(wcArmTube);
  const wcHand = createSculptedHandGeometry(1, false, 0.82);
  wcHand.translate(0, -0.37, 0);
  const wcSeatedHandGeo = track(wcHand);

  const cShadowGeo = track(new THREE.PlaneGeometry(1, 1));
  cShadowGeo.rotateX(-Math.PI / 2);

  // ── Shared Articulated Hero-Parity Instanced Prayer Limbs ──────────────────
  // Exact bone lengths & local pivot origins matching createHeroCharacterRig + computeUnifiedHeroPrayerJoints:
  //   pelvis (0,0.85,0) -> hip (±0.098,0,0) -> calf (0,-0.38,0) -> foot (0,-0.468,0.01)
  //   spine  (0,0.07,0) -> shoulder (±0.205,0.450,0) -> elbow (0,-0.26,0) -> wrist (0,-0.24,0.004)
  const pPelvisWrapRaw = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, -0.155),
      new THREE.Vector2(0.118, -0.145),
      new THREE.Vector2(0.156, -0.075),
      new THREE.Vector2(0.164, 0.005),
      new THREE.Vector2(0.154, 0.085),
      new THREE.Vector2(0.132, 0.138),
      new THREE.Vector2(0.0, 0.148),
    ],
    10
  );
  pPelvisWrapRaw.scale(1.14, 1.0, 0.88);
  const pPelvisWrapGeo = track(pPelvisWrapRaw);

  const pUpperArmGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.262),
        new THREE.Vector2(0.046, -0.256),
        new THREE.Vector2(0.053, -0.16),
        new THREE.Vector2(0.059, -0.05),
        new THREE.Vector2(0.059, 0.010),
        new THREE.Vector2(0.048, 0.036),
        new THREE.Vector2(0.025, 0.052),
        new THREE.Vector2(0.0, 0.058),
      ],
      9
    )
  );

  const pShortSleeveGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.148),
        new THREE.Vector2(0.062, -0.142),
        new THREE.Vector2(0.065, -0.02),
        new THREE.Vector2(0.061, 0.014),
        new THREE.Vector2(0.048, 0.040),
        new THREE.Vector2(0.0, 0.058),
      ],
      9
    )
  );

  const pElbowCap = new THREE.SphereGeometry(0.047, 7, 6);
  const pForearmTube = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, -0.242),
      new THREE.Vector2(0.034, -0.236),
      new THREE.Vector2(0.041, -0.13),
      new THREE.Vector2(0.047, -0.04),
      new THREE.Vector2(0.046, 0.0),
      new THREE.Vector2(0.0, 0.008),
    ],
    9
  );
  const pForearmGeo = track(mergeSculptedParts([pElbowCap, pForearmTube]));

  const pHandLGeo = track(createSculptedHandGeometry(1, false, 0.96));
  const pHandRGeo = track(createSculptedHandGeometry(-1, false, 0.96));
  const pTashParts = createTashahhudRightHandGeometries(0.96);
  const pTashFistRGeo = track(pTashParts.fistGeo);
  const pSababahRGeo = track(pTashParts.indexFingerGeo);

  const pThighGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.386),
        new THREE.Vector2(0.060, -0.376),
        new THREE.Vector2(0.071, -0.22),
        new THREE.Vector2(0.080, -0.06),
        new THREE.Vector2(0.076, 0.015),
        new THREE.Vector2(0.058, 0.050),
        new THREE.Vector2(0.0, 0.066),
      ],
      9
    )
  );

  const pKneeCap = new THREE.SphereGeometry(0.060, 7, 6);
  const pCalfTube = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, -0.456),
      new THREE.Vector2(0.039, -0.446),
      new THREE.Vector2(0.048, -0.34),
      new THREE.Vector2(0.060, -0.14),
      new THREE.Vector2(0.059, -0.015),
      new THREE.Vector2(0.0, 0.01),
    ],
    9
  );
  const pCalfGeo = track(mergeSculptedParts([pKneeCap, pCalfTube]));

  const pFootParts = createSculptedFootParts(false, true);
  pFootParts.sandalGeo.dispose();
  const pFootGeo = track(pFootParts.footGeo);

  return {
    cHeadGeo,
    cFaceScleraGeo,
    cFaceDetailGeo,
    cFaceGlintGeo,
    cFaceLipsGeo,
    cMaleBeardGeo,
    cLightBeardGeo,
    cMustacheGeo,
    cHairCapGeo,
    cShortHairGeo,
    cTorsoGeo,
    cShirtTorsoGeo,
    cSuitJacketGeo,
    cIzarGeo,
    cThobeGeo,
    cThobeLowerGeo,
    cKameezSkirtGeo,
    cSarongWrapGeo,
    cDjellabaHoodGeo,
    cTrouserPelvisGeo,
    cTrouserTubeGeo,
    cSashGeo,
    cCoveredRidaGeo,
    cAbayaGeo,
    cAbayaLowerGeo,
    cHijabGeo,
    cKhimarGeo,
    cNiqabGeo,
    cArmGeo,
    cUpperSleeveGeo,
    cHandGeo,
    cHandRGeo,
    cLegBareGeo,
    cSandalGeo,
    cSneakerGeo,
    cDressShoeGeo,
    cFemaleFlatGeo,
    cTaqiyahGeo,
    cSongkokGeo,
    cShemaghGeo,
    cAgalGeo,
    cSeatedLowerGeo,
    cFemaleKneelingAbayaGeo,
    wcThighGeo,
    wcSeatedCalfGeo,
    wcSeatedArmGeo,
    wcSeatedHandGeo,
    cShadowGeo,
    pPelvisWrapGeo,
    pUpperArmGeo,
    pShortSleeveGeo,
    pForearmGeo,
    pHandLGeo,
    pHandRGeo,
    pTashFistRGeo,
    pSababahRGeo,
    pThighGeo,
    pCalfGeo,
    pFootGeo,
  };
}

/**
 * Generates ultra-lightweight low-segment LOD geometries (~85% fewer triangles) for distant background pilgrims
 * in outer arcades/plazas while preserving exact silhouettes, proportions, and local origins.
 */
export function createLowDetailCrowdCharacterGeometries(
  track: <T extends { dispose: () => void }>(item: T) => T
): LowDetailCrowdCharacterGeometries {
  const cHeadGeoLow = track(
    (() => {
      const cranium = new THREE.SphereGeometry(0.112, 8, 6);
      cranium.scale(0.87, 1.07, 0.99);
      const neck = new THREE.CylinderGeometry(0.052, 0.072, 0.11, 6);
      neck.translate(0, -0.125, -0.005);
      return mergeSculptedParts([cranium, neck]);
    })()
  );

  const cTorsoGeoLow = track(
    (() => {
      const g = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.320),
          new THREE.Vector2(0.142, -0.315),
          new THREE.Vector2(0.156, -0.24),
          new THREE.Vector2(0.148, -0.045),
          new THREE.Vector2(0.186, 0.145),
          new THREE.Vector2(0.165, 0.215),
          new THREE.Vector2(0.082, 0.265),
          new THREE.Vector2(0.0, 0.270),
        ],
        8
      );
      g.scale(1.04, 1, 0.78);
      return g;
    })()
  );

  const cIzarGeoLow = track(
    (() => {
      const g = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.34),
          new THREE.Vector2(0.205, 0.35),
          new THREE.Vector2(0.194, 0.65),
          new THREE.Vector2(0.188, 0.955),
          new THREE.Vector2(0.0, 0.964),
        ],
        8
      );
      g.scale(1.08, 1, 0.88);
      return g;
    })()
  );

  const cThobeGeoLow = track(
    (() => {
      const g = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.065),
          new THREE.Vector2(0.242, 0.075),
          new THREE.Vector2(0.214, 0.55),
          new THREE.Vector2(0.198, 0.94),
          new THREE.Vector2(0.202, 1.24),
          new THREE.Vector2(0.102, 1.445),
          new THREE.Vector2(0.0, 1.465),
        ],
        8
      );
      g.scale(1.06, 1, 0.85);
      return g;
    })()
  );

  const cThobeLowerGeoLow = track(
    (() => {
      const g = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.065),
          new THREE.Vector2(0.242, 0.075),
          new THREE.Vector2(0.218, 0.52),
          new THREE.Vector2(0.194, 0.94),
          new THREE.Vector2(0.0, 0.964),
        ],
        8
      );
      g.scale(1.06, 1, 0.85);
      return g;
    })()
  );

  const cTrouserPelvisGeoLow = track(
    (() => {
      const g = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.72),
          new THREE.Vector2(0.175, 0.74),
          new THREE.Vector2(0.182, 0.95),
          new THREE.Vector2(0.0, 0.965),
        ],
        8
      );
      g.scale(1.04, 1, 0.84);
      return g;
    })()
  );

  const cAbayaGeoLow = track(
    (() => {
      const g = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.062),
          new THREE.Vector2(0.274, 0.075),
          new THREE.Vector2(0.215, 0.55),
          new THREE.Vector2(0.176, 0.92),
          new THREE.Vector2(0.194, 1.28),
          new THREE.Vector2(0.098, 1.435),
          new THREE.Vector2(0.0, 1.44),
        ],
        8
      );
      g.scale(1.0, 1, 0.80);
      return g;
    })()
  );

  const cAbayaLowerGeoLow = track(
    (() => {
      const g = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.062),
          new THREE.Vector2(0.274, 0.075),
          new THREE.Vector2(0.218, 0.50),
          new THREE.Vector2(0.176, 0.945),
          new THREE.Vector2(0.0, 0.964),
        ],
        8
      );
      g.scale(1.0, 1, 0.80);
      return g;
    })()
  );

  const cHijabGeoLow = track(
    (() => {
      const hood = new THREE.SphereGeometry(0.132, 8, 6);
      hood.scale(1.0, 1.12, 1.06);
      const neck = new THREE.CylinderGeometry(0.088, 0.118, 0.14, 7);
      neck.translate(0, -0.14, -0.005);
      return mergeSculptedParts([hood, neck]);
    })()
  );

  const cKhimarGeoLow = track(
    (() => {
      const g = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.18),
          new THREE.Vector2(0.215, -0.16),
          new THREE.Vector2(0.205, 0.06),
          new THREE.Vector2(0.135, 0.24),
          new THREE.Vector2(0.0, 0.26),
        ],
        8
      );
      g.scale(1.02, 1, 0.86);
      return g;
    })()
  );

  const cArmGeoLow = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.46),
        new THREE.Vector2(0.036, -0.45),
        new THREE.Vector2(0.044, -0.24),
        new THREE.Vector2(0.048, -0.02),
        new THREE.Vector2(0.0, 0.032),
      ],
      6
    )
  );

  const cHandGeoLow = track(
    (() => {
      const g = new THREE.SphereGeometry(0.032, 5, 4);
      g.scale(0.55, 1.35, 0.9);
      g.translate(0, -0.49, 0.045);
      return g;
    })()
  );

  const cLegBareGeoLow = track(
    (() => {
      const leg = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.77),
          new THREE.Vector2(0.034, -0.75),
          new THREE.Vector2(0.050, -0.36),
          new THREE.Vector2(0.060, -0.02),
          new THREE.Vector2(0.0, 0),
        ],
        6
      );
      const foot = new THREE.BoxGeometry(0.072, 0.048, 0.16);
      foot.translate(0, -0.772, 0.045);
      return mergeSculptedParts([leg, foot]);
    })()
  );

  const cSeatedLowerGeoLow = track(
    (() => {
      const g = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.215, 0.015),
          new THREE.Vector2(0.188, 0.15),
          new THREE.Vector2(0.142, 0.222),
          new THREE.Vector2(0.0, 0.228),
        ],
        8
      );
      g.scale(1.02, 1, 1.04);
      return g;
    })()
  );

  return {
    cHeadGeoLow,
    cTorsoGeoLow,
    cIzarGeoLow,
    cThobeGeoLow,
    cThobeLowerGeoLow,
    cTrouserPelvisGeoLow,
    cAbayaGeoLow,
    cAbayaLowerGeoLow,
    cHijabGeoLow,
    cKhimarGeoLow,
    cArmGeoLow,
    cHandGeoLow,
    cLegBareGeoLow,
    cSeatedLowerGeoLow,
  };
}

let sharedAssetsEntry: {
  refCount: number;
  charTextures: CharacterTextureBundle;
  crowdGeos: CrowdCharacterGeometries;
  crowdLowGeos: LowDetailCrowdCharacterGeometries;
  disposables: Array<{ dispose: () => void }>;
} | null = null;

/**
 * Ref-counted shared character textures & high/low LOD geometries across simultaneous Haram + Mashair scenes.
 * Automatically frees all shared GPU textures & geometry buffers when all active scenes dispose.
 */
export function acquireSharedCharacterAssets(maxAniso: number): SharedCharacterAssetsHandle {
  if (!sharedAssetsEntry) {
    const disposables: Array<{ dispose: () => void }> = [];
    const localTrack = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const ihramClothTex = createIhramClothTextures(maxAniso);
    const abayaClothTex = createAbayaClothTextures(maxAniso);
    const shemaghPatternTex = localTrack(createShemaghPatternTexture(maxAniso));
    const batikPatternTex = localTrack(createBatikPatternTexture(maxAniso));
    const sarongPatternTex = localTrack(createSarongCheckTexture(maxAniso));
    const skinPbrTex = createSkinPbrTextures(maxAniso);
    const hairStrandBumpTex = localTrack(createHairStrandTexture(maxAniso));
    const contactShadowTex = localTrack(createContactShadowTexture(maxAniso));
    localTrack(ihramClothTex.colorMap);
    localTrack(ihramClothTex.bumpMap);
    localTrack(ihramClothTex.roughnessMap);
    localTrack(abayaClothTex.colorMap);
    localTrack(abayaClothTex.bumpMap);
    localTrack(abayaClothTex.roughnessMap);
    localTrack(skinPbrTex.colorMap);
    localTrack(skinPbrTex.roughnessMap);

    const charTextures: CharacterTextureBundle = {
      ihramColorMap: ihramClothTex.colorMap,
      ihramBumpMap: ihramClothTex.bumpMap,
      ihramRoughnessMap: ihramClothTex.roughnessMap,
      abayaColorMap: abayaClothTex.colorMap,
      abayaBumpMap: abayaClothTex.bumpMap,
      abayaRoughnessMap: abayaClothTex.roughnessMap,
      shemaghPatternMap: shemaghPatternTex,
      batikPatternMap: batikPatternTex,
      sarongPatternMap: sarongPatternTex,
      skinColorMap: skinPbrTex.colorMap,
      skinRoughnessMap: skinPbrTex.roughnessMap,
      hairBumpMap: hairStrandBumpTex,
      contactShadowMap: contactShadowTex,
    };

    const crowdGeos = createCrowdCharacterGeometries(localTrack);
    const crowdLowGeos = createLowDetailCrowdCharacterGeometries(localTrack);

    sharedAssetsEntry = {
      refCount: 0,
      charTextures,
      crowdGeos,
      crowdLowGeos,
      disposables,
    };
  }

  const entry = sharedAssetsEntry;
  entry.refCount++;
  let released = false;

  return {
    charTextures: entry.charTextures,
    crowdGeos: entry.crowdGeos,
    crowdLowGeos: entry.crowdLowGeos,
    release: () => {
      if (released) return;
      released = true;
      entry.refCount = Math.max(0, entry.refCount - 1);
      if (entry.refCount === 0 && sharedAssetsEntry === entry) {
        sharedAssetsEntry = null;
        for (let i = 0; i < entry.disposables.length; i++) {
          try {
            entry.disposables[i].dispose();
          } catch {
            // ignore
          }
        }
      }
    },
  };
}
