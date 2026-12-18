import * as THREE from 'three';
import type { CrowdCharacterGeometries } from '../characters/haramCharacters3D';
import {
  computeUnifiedHeroPrayerJoints,
  createEmptyHeroPrayerJoints,
  type UnifiedHeroPrayerJoints,
  type UnifiedHeroPrayerOptions,
  type UnifiedSalahPose,
} from './unifiedPrayerSystem';
import type { UnifiedHumanJoints } from '../characters/unifiedHumanLocomotionSystem';

/**
 * Styling descriptor configured once per crowd worshipper slot when a scene initializes.
 * Controls garment sleeve coverage, skin/cloth/foot tinting, and drape thickness over articulated legs.
 */
export interface ArticulatedPrayerAgentStyle {
  skinColor: THREE.Color | number;
  upperArmColor: THREE.Color | number;
  forearmColor: THREE.Color | number;
  shortSleeveColor?: THREE.Color | number;
  lowerGarmentColor: THREE.Color | number;
  footColor?: THREE.Color | number;
  hasShortSleeve: boolean;
  isFemale: boolean;
  /** 'robe' (thobe/abaya/female ihram), 'ihram' (male 2-piece ihram), or 'trousers' (shirt/suit/jeans/tracksuit) */
  garmentKind: 'robe' | 'ihram' | 'trousers';
}

/**
 * Reusable upper-body world-space matrices computed alongside the articulated limbs so each
 * scene's existing torso, shirt, suit jacket, head, face, beard, hair, headgear, hijab, niqab,
 * and khimar InstancedMeshes match the EXACT same hierarchical skeleton as HeroCharacterRig.
 */
export interface ArticulatedPrayerUpperTransforms {
  torsoMatrix: THREE.Matrix4;
  headMatrix: THREE.Matrix4;
  khimarMatrix: THREE.Matrix4;
  shadowX: number;
  shadowZ: number;
  shadowScaleX: number;
  shadowScaleZ: number;
}

export function createArticulatedPrayerUpperTransforms(): ArticulatedPrayerUpperTransforms {
  return {
    torsoMatrix: new THREE.Matrix4(),
    headMatrix: new THREE.Matrix4(),
    khimarMatrix: new THREE.Matrix4(),
    shadowX: 0,
    shadowZ: 0,
    shadowScaleX: 0.78,
    shadowScaleZ: 0.84,
  };
}

export interface ArticulatedPrayerPool {
  readonly group: THREE.Group;
  readonly count: number;
  /** Call once at build time per agent slot to colorize limbs & choose sleeve/robe proportions. */
  configureAgent: (idx: number, style: ArticulatedPrayerAgentStyle) => void;
  /** Finalize instanceColor buffers after all `configureAgent` calls finish. */
  commitColors: () => void;
  /**
   * Computes exact HeroCharacterRig-parity hierarchical bone matrices for `pose` using
   * `computeUnifiedHeroPrayerJoints`, writes all articulated limbs (pelvis wrap, thighs, calves,
   * feet with left iftirash + right vertical nasb, upper arms, short sleeves, elbows+forearms,
   * articulated hands, Tashahhud closed ring fist + moving right index finger), and fills `outUpper`
   * for the caller's existing torso/head/face/headgear/khimar instanced meshes.
   */
  writePrayerPose: (
    idx: number,
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    scW: number,
    scH: number,
    pose: UnifiedSalahPose,
    outUpper: ArticulatedPrayerUpperTransforms,
    postMode?: 'salah' | 'dhikr' | 'dua' | 'mushaf'
  ) => void;
  /**
   * Writes ANY full anatomical `UnifiedHumanJoints` pose (cross-legged / knees-bent / lean-rest /
   * iftirash sitting, Quran reading, Sunnah right-side sleeping, supine rest, lie-down transition,
   * idle, walking, or Harwalah) directly onto the same 17 articulated InstancedMeshes with ZERO
   * extra draw calls and ZERO per-frame allocations.
   */
  writeJointPose: (
    idx: number,
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    scW: number,
    scH: number,
    joints: UnifiedHumanJoints,
    outUpper: ArticulatedPrayerUpperTransforms
  ) => void;
  /** Zero-scales all articulated limb instances for `idx` (O(1) no-op if already hidden). */
  hideAt: (idx: number) => void;
  /** Pushes `instanceMatrix.needsUpdate = true` only when at least one slot changed. */
  flush: () => void;
}

// ── Shared Zero-Allocation Forward-Kinematics Scratch Buffers ────────────────
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
const _tmpColor = new THREE.Color();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3(1, 1, 1);
const _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');

const _mRoot = new THREE.Matrix4();
const _mBody = new THREE.Matrix4();
const _mPelvis = new THREE.Matrix4();
const _mSpine = new THREE.Matrix4();
const _mNeck = new THREE.Matrix4();
const _mHead = new THREE.Matrix4();
const _mLocal = new THREE.Matrix4();

const _mShoulder = new THREE.Matrix4();
const _mElbow = new THREE.Matrix4();
const _mWrist = new THREE.Matrix4();
const _mSababah = new THREE.Matrix4();

const _mHip = new THREE.Matrix4();
const _mCalf = new THREE.Matrix4();
const _mFoot = new THREE.Matrix4();
const _mScaled = new THREE.Matrix4();

const _heroJoints: UnifiedHeroPrayerJoints = createEmptyHeroPrayerJoints();
const _maleOpts: UnifiedHeroPrayerOptions = { isFemale: false, isChild: false };
const _femaleOpts: UnifiedHeroPrayerOptions = { isFemale: true, isChild: false };

function setLocalTRS(
  out: THREE.Matrix4,
  px: number,
  py: number,
  pz: number,
  rx: number,
  ry: number,
  rz: number,
  sx = 1,
  sy = 1,
  sz = 1
): THREE.Matrix4 {
  _tmpPos.set(px, py, pz);
  _tmpEuler.set(rx, ry, rz, 'XYZ');
  _tmpQuat.setFromEuler(_tmpEuler);
  _tmpScale.set(sx, sy, sz);
  return out.compose(_tmpPos, _tmpQuat, _tmpScale);
}

function setColorFromAny(inst: THREE.InstancedMesh, idx: number, c: THREE.Color | number): void {
  if (typeof c === 'number') {
    _tmpColor.setHex(c);
    inst.setColorAt(idx, _tmpColor);
  } else {
    inst.setColorAt(idx, c);
  }
}

/**
 * Pure hierarchical FK matrix solver shared for both runtime instanced rendering AND offline
 * kinematics verification tests. Matches `HeroCharacterRig` bone coordinates identically.
 */
export function evaluateArticulatedJointHierarchy(
  wx: number,
  wy: number,
  wz: number,
  yaw: number,
  scW: number,
  scH: number,
  j: UnifiedHeroPrayerJoints & {
    bodyRy?: number;
    bodyRz?: number;
    pelvisRz?: number;
    spineRy?: number;
    spineRz?: number;
    headRz?: number;
  }
): {
  pelvis: THREE.Matrix4;
  spine: THREE.Matrix4;
  head: THREE.Matrix4;
} {
  const bodyRy = j.bodyRy ?? 0;
  const bodyRz = j.bodyRz ?? 0;
  const pelvisRz = j.pelvisRz ?? 0;
  const spineRy = j.spineRy ?? 0;
  const spineRz = j.spineRz ?? 0;
  const headRz = j.headRz ?? 0;

  setLocalTRS(_mRoot, wx, wy, wz, 0, yaw, 0, scW, scH, scW);
  setLocalTRS(_mLocal, 0, j.bodyY, j.bodyZ, j.bodyRx, bodyRy, bodyRz);
  _mBody.multiplyMatrices(_mRoot, _mLocal);

  setLocalTRS(_mLocal, 0, 0.85, 0, j.pelvisRx, j.pelvisRy, pelvisRz);
  _mPelvis.multiplyMatrices(_mBody, _mLocal);

  setLocalTRS(_mLocal, 0, 0.07, 0, j.spineRx, spineRy, spineRz);
  _mSpine.multiplyMatrices(_mPelvis, _mLocal);

  setLocalTRS(_mLocal, 0, 0.505, -0.004, 0, j.headRy * 0.45, headRz * 0.35);
  _mNeck.multiplyMatrices(_mSpine, _mLocal);

  // Crowd head uses 0.95 scale (slightly more compact than hero's 1.06), keeping forehead grounded in Sujood
  setLocalTRS(_mLocal, 0, 0.166, 0.014, j.headRx, j.headRy * 0.55, headRz * 0.65);
  _mHead.multiplyMatrices(_mNeck, _mLocal);

  return { pelvis: _mPelvis, spine: _mSpine, head: _mHead };
}

/**
 * Creates a batched `InstancedMesh` articulated limb pool giving every single praying crowd
 * character across Masjid al-Haram, Masjid an-Nabawi, Umrah 3D Tour, and Hajj Mashair the EXACT
 * same hierarchical Sunnah prayer animation as `HeroCharacterRig`:
 * - Takbir & Raf' al-Yadayn with bent elbows & open palms facing Qiblah at shoulder/ear level
 * - Qiyam with right palm resting directly OVER the back of left hand/wrist on the chest
 * - 90° flat horizontal Ruku with hands gripping both knees and flared elbows
 * - 7-limb Sujood with forehead/nose grounded, palms flat beside shoulders, elbows RAISED off floor,
 *   knees grounded, and upright feet resting on bent toes (nasb)
 * - Iftirash sitting (between Sujood & Tashahhud) with flattened horizontal left foot under seat
 *   and vertical upright right foot on bent toes, left palm flat on left thigh, right closed ring
 *   fist + articulated moving right index finger (السبابة) during Tashahhud
 * - Wide ±80° Tasleem head & neck turn right then left only at the final Tashahhud
 */
export function createArticulatedPrayerPool(
  geos: CrowdCharacterGeometries,
  clothMat: THREE.Material,
  skinMat: THREE.Material,
  count: number,
  track?: <T extends { dispose: () => void }>(item: T) => T,
  receiveShadow = false
): ArticulatedPrayerPool {
  const safeCount = Math.max(1, count);
  const group = new THREE.Group();
  group.name = 'articulatedPrayerLimbPool';

  const makeInst = (geo: THREE.BufferGeometry, mat: THREE.Material): THREE.InstancedMesh => {
    const inst = new THREE.InstancedMesh(geo, mat, safeCount);
    inst.frustumCulled = false;
    inst.castShadow = false;
    inst.receiveShadow = receiveShadow;
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < safeCount; i++) {
      inst.setMatrixAt(i, _zeroMat);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (track) track(inst);
    group.add(inst);
    return inst;
  };

  // Lower-body garments & anatomical feet
  const pelvisInst = makeInst(geos.pPelvisWrapGeo, clothMat);
  const maleIzarGeo = geos.cIzarGeo.clone();
  maleIzarGeo.translate(0, -0.85, 0);
  if (track) track(maleIzarGeo);
  const ihramIzarInst = makeInst(maleIzarGeo, clothMat);
  const thighLInst = makeInst(geos.pThighGeo, clothMat);
  const thighRInst = makeInst(geos.pThighGeo, clothMat);
  const calfLInst = makeInst(geos.pCalfGeo, clothMat);
  const calfRInst = makeInst(geos.pCalfGeo, clothMat);
  const footLInst = makeInst(geos.pFootGeo, skinMat);
  const footRInst = makeInst(geos.pFootGeo, skinMat);

  // Unified modest flowing Abaya lower skirt (standing/ruku/walking) & seated lower cushion (kneel/sujood)
  // so female worshippers NEVER exhibit split trouser legs at any posture.
  const femaleAbayaLowerGeo = geos.cAbayaLowerGeo.clone();
  femaleAbayaLowerGeo.translate(0, -0.85, 0);
  if (track) track(femaleAbayaLowerGeo);
  const femaleAbayaLowerInst = makeInst(femaleAbayaLowerGeo, clothMat);
  const femaleSeatedSkirtInst = makeInst(geos.cFemaleKneelingAbayaGeo, clothMat);

  // Upper-body articulated 2-segment arms, optional short sleeves, & wrist-pivoted hands
  const upperArmLInst = makeInst(geos.pUpperArmGeo, clothMat);
  const upperArmRInst = makeInst(geos.pUpperArmGeo, clothMat);
  const shortSleeveLInst = makeInst(geos.pShortSleeveGeo, clothMat);
  const shortSleeveRInst = makeInst(geos.pShortSleeveGeo, clothMat);
  const forearmLInst = makeInst(geos.pForearmGeo, clothMat);
  const forearmRInst = makeInst(geos.pForearmGeo, clothMat);
  const handLInst = makeInst(geos.pHandLGeo, skinMat);
  const handRInst = makeInst(geos.pHandRGeo, skinMat);
  const tashFistRInst = makeInst(geos.pTashFistRGeo, skinMat);
  const sababahRInst = makeInst(geos.pSababahRGeo, skinMat);

  const allInsts: THREE.InstancedMesh[] = [
    pelvisInst,
    ihramIzarInst,
    thighLInst,
    thighRInst,
    calfLInst,
    calfRInst,
    footLInst,
    footRInst,
    femaleAbayaLowerInst,
    femaleSeatedSkirtInst,
    upperArmLInst,
    upperArmRInst,
    shortSleeveLInst,
    shortSleeveRInst,
    forearmLInst,
    forearmRInst,
    handLInst,
    handRInst,
    tashFistRInst,
    sababahRInst,
  ];

  // Compact typed-array per-slot metadata (zero GC, cache-friendly)
  const active = new Uint8Array(safeCount);
  const hasShortSleeveArr = new Uint8Array(safeCount);
  const isFemaleArr = new Uint8Array(safeCount);
  /** 0 = trousers, 1 = male ihram, 2 = robe (thobe/abaya/female ihram) */
  const garmentKindArr = new Uint8Array(safeCount);

  let activeCount = 0;
  let dirty = false;
  group.visible = false;

  const configureAgent = (idx: number, style: ArticulatedPrayerAgentStyle) => {
    if (idx < 0 || idx >= safeCount) return;
    isFemaleArr[idx] = style.isFemale ? 1 : 0;
    hasShortSleeveArr[idx] = style.hasShortSleeve ? 1 : 0;
    garmentKindArr[idx] =
      style.garmentKind === 'robe' ? 2 : style.garmentKind === 'ihram' ? 1 : 0;

    const calfCol = style.garmentKind === 'ihram' ? style.skinColor : style.lowerGarmentColor;
    setColorFromAny(pelvisInst, idx, style.lowerGarmentColor);
    setColorFromAny(ihramIzarInst, idx, style.lowerGarmentColor);
    setColorFromAny(thighLInst, idx, style.lowerGarmentColor);
    setColorFromAny(thighRInst, idx, style.lowerGarmentColor);
    setColorFromAny(calfLInst, idx, calfCol);
    setColorFromAny(calfRInst, idx, calfCol);
    setColorFromAny(femaleAbayaLowerInst, idx, style.lowerGarmentColor);
    setColorFromAny(femaleSeatedSkirtInst, idx, style.lowerGarmentColor);

    const fCol = style.footColor !== undefined ? style.footColor : style.skinColor;
    setColorFromAny(footLInst, idx, fCol);
    setColorFromAny(footRInst, idx, fCol);

    setColorFromAny(upperArmLInst, idx, style.upperArmColor);
    setColorFromAny(upperArmRInst, idx, style.upperArmColor);
    const ssCol =
      style.shortSleeveColor !== undefined ? style.shortSleeveColor : style.upperArmColor;
    setColorFromAny(shortSleeveLInst, idx, ssCol);
    setColorFromAny(shortSleeveRInst, idx, ssCol);
    setColorFromAny(forearmLInst, idx, style.forearmColor);
    setColorFromAny(forearmRInst, idx, style.forearmColor);

    setColorFromAny(handLInst, idx, style.skinColor);
    setColorFromAny(handRInst, idx, style.skinColor);
    setColorFromAny(tashFistRInst, idx, style.skinColor);
    setColorFromAny(sababahRInst, idx, style.skinColor);
  };

  const commitColors = () => {
    for (let k = 0; k < allInsts.length; k++) {
      const cAttr = allInsts[k].instanceColor;
      if (cAttr) cAttr.needsUpdate = true;
    }
  };

  const hideAt = (idx: number) => {
    if (idx < 0 || idx >= safeCount || active[idx] === 0) return;
    active[idx] = 0;
    activeCount--;
    for (let k = 0; k < allInsts.length; k++) {
      allInsts[k].setMatrixAt(idx, _zeroMat);
    }
    dirty = true;
  };

  const writeArm = (
    idx: number,
    side: 1 | -1,
    sx: number,
    sy: number,
    sz: number,
    ex: number,
    ey: number,
    ez: number,
    wrx: number,
    wry: number,
    wrz: number,
    armThick: number,
    useShortSleeve: boolean,
    isTashRight: boolean,
    sababahPitch: number
  ) => {
    const shInst = side === 1 ? upperArmLInst : upperArmRInst;
    const ssInst = side === 1 ? shortSleeveLInst : shortSleeveRInst;
    const faInst = side === 1 ? forearmLInst : forearmRInst;
    const hdInst = side === 1 ? handLInst : handRInst;

    setLocalTRS(_mLocal, side * 0.205, 0.450, 0, sx, sy, sz);
    _mShoulder.multiplyMatrices(_mSpine, _mLocal);

    if (armThick !== 1) {
      _mLocal.makeScale(armThick, 1, armThick);
      _mScaled.multiplyMatrices(_mShoulder, _mLocal);
      shInst.setMatrixAt(idx, _mScaled);
    } else {
      shInst.setMatrixAt(idx, _mShoulder);
    }

    if (useShortSleeve) {
      ssInst.setMatrixAt(idx, _mShoulder);
    } else {
      ssInst.setMatrixAt(idx, _zeroMat);
    }

    setLocalTRS(_mLocal, 0, -0.26, 0, ex, ey, ez);
    _mElbow.multiplyMatrices(_mShoulder, _mLocal);

    if (armThick !== 1) {
      _mLocal.makeScale(armThick, 1, armThick);
      _mScaled.multiplyMatrices(_mElbow, _mLocal);
      faInst.setMatrixAt(idx, _mScaled);
    } else {
      faInst.setMatrixAt(idx, _mElbow);
    }

    setLocalTRS(_mLocal, 0, -0.24, 0.004, wrx, wry, wrz);
    _mWrist.multiplyMatrices(_mElbow, _mLocal);

    if (side === -1 && isTashRight) {
      hdInst.setMatrixAt(idx, _zeroMat);
      tashFistRInst.setMatrixAt(idx, _mWrist);
      // Articulated pointing right index finger (Sababah) at MCP knuckle
      setLocalTRS(_mLocal, 0, -0.068, 0.019, sababahPitch, 0, 0);
      _mSababah.multiplyMatrices(_mWrist, _mLocal);
      sababahRInst.setMatrixAt(idx, _mSababah);
    } else {
      hdInst.setMatrixAt(idx, _mWrist);
      if (side === -1) {
        tashFistRInst.setMatrixAt(idx, _zeroMat);
        sababahRInst.setMatrixAt(idx, _zeroMat);
      }
    }
  };

  const writeLeg = (
    idx: number,
    side: 1 | -1,
    hx: number,
    hy: number,
    hz: number,
    cx: number,
    cy: number,
    fx: number,
    fz: number,
    thighThick: number,
    calfThick: number,
    footScale: number
  ) => {
    const thInst = side === 1 ? thighLInst : thighRInst;
    const cfInst = side === 1 ? calfLInst : calfRInst;
    const ftInst = side === 1 ? footLInst : footRInst;

    setLocalTRS(_mLocal, side * 0.098, 0, 0, hx, hy, hz);
    _mHip.multiplyMatrices(_mPelvis, _mLocal);

    _mLocal.makeScale(thighThick, 1, thighThick);
    _mScaled.multiplyMatrices(_mHip, _mLocal);
    thInst.setMatrixAt(idx, _mScaled);

    setLocalTRS(_mLocal, 0, -0.38, 0, cx, cy, 0);
    _mCalf.multiplyMatrices(_mHip, _mLocal);

    _mLocal.makeScale(calfThick, 1, calfThick);
    _mScaled.multiplyMatrices(_mCalf, _mLocal);
    cfInst.setMatrixAt(idx, _mScaled);

    setLocalTRS(_mLocal, 0, -0.468, 0.01, fx, 0, fz);
    _mFoot.multiplyMatrices(_mCalf, _mLocal);

    if (footScale !== 1) {
      _mLocal.makeScale(footScale, footScale, footScale);
      _mScaled.multiplyMatrices(_mFoot, _mLocal);
      ftInst.setMatrixAt(idx, _mScaled);
    } else {
      ftInst.setMatrixAt(idx, _mFoot);
    }
  };

  const writePrayerPose = (
    idx: number,
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    scW: number,
    scH: number,
    pose: UnifiedSalahPose,
    outUpper: ArticulatedPrayerUpperTransforms,
    postMode: 'salah' | 'dhikr' | 'dua' | 'mushaf' = 'salah'
  ) => {
    if (idx < 0 || idx >= safeCount) return;
    const isFemale = isFemaleArr[idx] === 1;
    const gKind = garmentKindArr[idx];
    const hasSS = hasShortSleeveArr[idx] === 1;

    const j = computeUnifiedHeroPrayerJoints(
      pose,
      isFemale ? _femaleOpts : _maleOpts,
      _heroJoints
    );

    if (postMode !== 'salah') {
      // Seamless Iftirash sitting posture matching HeroCharacterRig (zero snap after Tasleem)
      j.bodyY = -0.588;
      j.bodyZ = -0.130;
      j.pelvisRx = 0.14;
      j.spineRx = postMode === 'mushaf' ? 0.18 : 0.10;
      j.tashahhudFingerAmt = 0;
      if (postMode === 'dua') {
        j.headRx = 0.22;
        j.armL_sx = -0.64; j.armL_sy = -0.26; j.armL_sz = 0.18;
        j.armL_ex = -1.28; j.armL_ey = 0.15; j.armL_ez = -0.12;
        j.wristL_rx = -0.35; j.wristL_ry = -0.55; j.wristL_rz = 0.18;
        j.armR_sx = -0.64; j.armR_sy = 0.26; j.armR_sz = -0.18;
        j.armR_ex = -1.28; j.armR_ey = -0.15; j.armR_ez = 0.12;
        j.wristR_rx = -0.35; j.wristR_ry = 0.55; j.wristR_rz = -0.18;
      } else if (postMode === 'mushaf') {
        j.headRx = 0.42;
        j.armL_sx = -0.50; j.armL_sy = -0.22; j.armL_sz = 0.14;
        j.armL_ex = -1.26; j.armL_ey = 0.10; j.armL_ez = -0.08;
        j.wristL_rx = -0.22; j.wristL_ry = -0.42; j.wristL_rz = 0.12;
        j.armR_sx = -0.50; j.armR_sy = 0.22; j.armR_sz = -0.14;
        j.armR_ex = -1.26; j.armR_ey = -0.10; j.armR_ez = 0.08;
        j.wristR_rx = -0.22; j.wristR_ry = 0.42; j.wristR_rz = -0.12;
      }
    }

    evaluateArticulatedJointHierarchy(wx, wy, wz, yaw, scW, scH, j);

    // Garment drape fullness so robes/thobes/abayas & ihram wrap modestly over bent knees/thighs
    // while female worshippers ALWAYS wear a single unified flowing Abaya / seated skirt (zero trousers).
    const pelvisSx = gKind === 2 ? 1.14 : gKind === 1 ? 1.16 : 1.02;
    const pelvisSz = gKind === 2 ? 1.12 : gKind === 1 ? 1.14 : 1.02;
    const thighThick = gKind === 2 ? 1.24 : gKind === 1 ? 1.28 : 1.05;
    const calfThick = gKind === 2 ? 1.18 : gKind === 1 ? 0.94 : 1.02;
    const armThick = gKind === 2 ? 1.08 : gKind === 1 ? 0.96 : hasSS ? 0.94 : 1.02;
    const footScale = isFemale ? 0.78 : 1.0;

    const kneel = pose.kneelAmt;
    if (isFemale) {
      // Strictly hide separated thigh/calf trouser tubes and pelvis brief on all women
      pelvisInst.setMatrixAt(idx, _zeroMat);
      ihramIzarInst.setMatrixAt(idx, _zeroMat);
      thighLInst.setMatrixAt(idx, _zeroMat);
      thighRInst.setMatrixAt(idx, _zeroMat);
      calfLInst.setMatrixAt(idx, _zeroMat);
      calfRInst.setMatrixAt(idx, _zeroMat);

      if (kneel < 0.48) {
        // Upright, Takbir, Qiyam, Ruku, or early descent -> flowing full-length ankle Abaya drape
        _mLocal.makeScale(1.06, 1.0 - 0.14 * kneel, 1.06 + 0.10 * kneel);
        _mScaled.multiplyMatrices(_mPelvis, _mLocal);
        femaleAbayaLowerInst.setMatrixAt(idx, _mScaled);
        femaleSeatedSkirtInst.setMatrixAt(idx, _zeroMat);
      } else {
        // Kneeling, Sujood, Jalsa, Tashahhud, or Post-Prayer Sitting -> contoured folded Abaya drape
        femaleAbayaLowerInst.setMatrixAt(idx, _zeroMat);
        const sinY = Math.sin(yaw);
        const cosY = Math.cos(yaw);
        const shiftZ = (-0.21 * pose.sujoodAmt) * scW;
        const liftT =
          pose.sujoodAmt <= 0.02
            ? Math.max(0, Math.min(1, (1 - kneel) / 0.52))
            : 0;
        setLocalTRS(
          _mScaled,
          wx + shiftZ * sinY,
          wy,
          wz + shiftZ * cosY,
          0,
          yaw,
          0,
          scW,
          (1.0 + liftT * 0.25) * scH,
          scW
        );
        femaleSeatedSkirtInst.setMatrixAt(idx, _mScaled);
      }

      // Compute grounded barefoot feet tucked discreetly at hem / behind skirt in Sujood
      setLocalTRS(_mLocal, 0.078, 0, 0, j.legL_hx, j.legL_hy, j.legL_hz);
      _mHip.multiplyMatrices(_mPelvis, _mLocal);
      setLocalTRS(_mLocal, 0, -0.38, 0, j.legL_cx, j.legL_cy, 0);
      _mCalf.multiplyMatrices(_mHip, _mLocal);
      setLocalTRS(_mLocal, 0, -0.468, 0.01, j.legL_fx, 0, j.legL_fz);
      _mFoot.multiplyMatrices(_mCalf, _mLocal);
      _mLocal.makeScale(footScale, footScale, footScale);
      _mScaled.multiplyMatrices(_mFoot, _mLocal);
      footLInst.setMatrixAt(idx, _mScaled);

      setLocalTRS(_mLocal, -0.078, 0, 0, j.legR_hx, j.legR_hy, j.legR_hz);
      _mHip.multiplyMatrices(_mPelvis, _mLocal);
      setLocalTRS(_mLocal, 0, -0.38, 0, j.legR_cx, j.legR_cy, 0);
      _mCalf.multiplyMatrices(_mHip, _mLocal);
      setLocalTRS(_mLocal, 0, -0.468, 0.01, j.legR_fx, 0, j.legR_fz);
      _mFoot.multiplyMatrices(_mCalf, _mLocal);
      _mLocal.makeScale(footScale, footScale, footScale);
      _mScaled.multiplyMatrices(_mFoot, _mLocal);
      footRInst.setMatrixAt(idx, _mScaled);
    } else if (gKind === 1 && kneel < 0.48 && postMode === 'salah') {
      // Male Ihram upright / Takbir / Qiyam / Ruku: sculpted wrapped cotton Izar skirt + bare lower legs & feet
      femaleAbayaLowerInst.setMatrixAt(idx, _zeroMat);
      femaleSeatedSkirtInst.setMatrixAt(idx, _zeroMat);
      pelvisInst.setMatrixAt(idx, _zeroMat);
      _mLocal.makeScale(1.02, 1.0, 1.02);
      _mScaled.multiplyMatrices(_mPelvis, _mLocal);
      ihramIzarInst.setMatrixAt(idx, _mScaled);

      writeLeg(
        idx,
        1,
        j.legL_hx,
        j.legL_hy,
        j.legL_hz,
        j.legL_cx,
        j.legL_cy,
        j.legL_fx,
        j.legL_fz,
        0.0001,
        calfThick,
        footScale
      );
      writeLeg(
        idx,
        -1,
        j.legR_hx,
        j.legR_hy,
        j.legR_hz,
        j.legR_cx,
        j.legR_cy,
        j.legR_fx,
        j.legR_fz,
        0.0001,
        calfThick,
        footScale
      );
      thighLInst.setMatrixAt(idx, _zeroMat);
      thighRInst.setMatrixAt(idx, _zeroMat);
    } else {
      femaleAbayaLowerInst.setMatrixAt(idx, _zeroMat);
      femaleSeatedSkirtInst.setMatrixAt(idx, _zeroMat);
      ihramIzarInst.setMatrixAt(idx, _zeroMat);

      _mLocal.makeScale(pelvisSx, 1.0 + 0.04 * kneel, pelvisSz);
      _mScaled.multiplyMatrices(_mPelvis, _mLocal);
      pelvisInst.setMatrixAt(idx, _mScaled);

      // Legs (with authentic left-foot iftirash flattened & right-foot nasb vertical upright on bent toes)
      writeLeg(
        idx,
        1,
        j.legL_hx,
        j.legL_hy,
        j.legL_hz,
        j.legL_cx,
        j.legL_cy,
        j.legL_fx,
        j.legL_fz,
        thighThick,
        calfThick,
        footScale
      );
      writeLeg(
        idx,
        -1,
        j.legR_hx,
        j.legR_hy,
        j.legR_hz,
        j.legR_cx,
        j.legR_cy,
        j.legR_fx,
        j.legR_fz,
        thighThick,
        calfThick,
        footScale
      );
    }

    // Arms (2-segment shoulder -> elbow -> wrist + Tashahhud ring fist & moving right index finger)
    const isTashRight = j.tashahhudFingerAmt >= 0.42;
    writeArm(
      idx,
      1,
      j.armL_sx,
      j.armL_sy,
      j.armL_sz,
      j.armL_ex,
      j.armL_ey,
      j.armL_ez,
      j.wristL_rx,
      j.wristL_ry,
      j.wristL_rz,
      armThick,
      hasSS,
      false,
      0
    );
    writeArm(
      idx,
      -1,
      j.armR_sx,
      j.armR_sy,
      j.armR_sz,
      j.armR_ex,
      j.armR_ey,
      j.armR_ez,
      j.wristR_rx,
      j.wristR_ry,
      j.wristR_rz,
      armThick,
      hasSS,
      isTashRight,
      j.tashahhudFingerPitch
    );

    // Output world matrices for caller's existing torso, head, face, beard, hair, headgear, hijab & khimar
    setLocalTRS(_mLocal, 0, 0.255, 0, 0, 0, 0, isFemale ? 0.96 : 1.0, 1.0, isFemale ? 0.96 : 1.0);
    outUpper.torsoMatrix.multiplyMatrices(_mSpine, _mLocal);

    outUpper.headMatrix.copy(_mHead);

    setLocalTRS(_mLocal, 0, 0.420, 0.004, -0.06 * pose.rukuAmt, 0, 0);
    outUpper.khimarMatrix.multiplyMatrices(_mSpine, _mLocal);

    // Ground contact shadow centered under worshipper's weight distribution
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const localShZ = 0.16 * pose.rukuAmt + 0.18 * pose.sujoodAmt - 0.04 * pose.julusSitAmt;
    outUpper.shadowX = wx + localShZ * sinY * scW;
    outUpper.shadowZ = wz + localShZ * cosY * scW;
    outUpper.shadowScaleX = (0.78 + 0.08 * kneel) * scW;
    outUpper.shadowScaleZ = (0.82 + 0.36 * pose.rukuAmt + 0.46 * pose.sujoodAmt + 0.10 * pose.julusSitAmt) * scW;

    if (active[idx] === 0) {
      active[idx] = 1;
      activeCount++;
    }
    dirty = true;
  };

  const writeJointPose = (
    idx: number,
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    scW: number,
    scH: number,
    j: UnifiedHumanJoints,
    outUpper: ArticulatedPrayerUpperTransforms
  ) => {
    if (idx < 0 || idx >= safeCount) return;
    const isFemale = isFemaleArr[idx] === 1;
    const gKind = garmentKindArr[idx];
    const hasSS = hasShortSleeveArr[idx] === 1;

    evaluateArticulatedJointHierarchy(wx, wy, wz, yaw, scW, scH, j);

    // Modest garment drape fullness over articulated legs without puffy conical bell skirts
    const pelvisSx = gKind === 2 ? 1.14 : gKind === 1 ? 1.16 : 1.02;
    const pelvisSz = gKind === 2 ? 1.12 : gKind === 1 ? 1.14 : 1.02;
    const thighThick = gKind === 2 ? 1.22 : gKind === 1 ? 1.28 : 1.05;
    const calfThick = gKind === 2 ? 1.16 : gKind === 1 ? 0.94 : 1.02;
    const armThick = gKind === 2 ? 1.06 : gKind === 1 ? 0.96 : hasSS ? 0.94 : 1.02;
    const footScale = isFemale ? 0.78 : 1.0;

    if (isFemale) {
      pelvisInst.setMatrixAt(idx, _zeroMat);
      ihramIzarInst.setMatrixAt(idx, _zeroMat);
      thighLInst.setMatrixAt(idx, _zeroMat);
      thighRInst.setMatrixAt(idx, _zeroMat);
      calfLInst.setMatrixAt(idx, _zeroMat);
      calfRInst.setMatrixAt(idx, _zeroMat);

      if (j.bodyY < -0.24) {
        femaleAbayaLowerInst.setMatrixAt(idx, _zeroMat);
        setLocalTRS(_mScaled, wx, wy, wz, 0, yaw, 0, scW, scH, scW);
        femaleSeatedSkirtInst.setMatrixAt(idx, _mScaled);
      } else {
        femaleSeatedSkirtInst.setMatrixAt(idx, _zeroMat);
        _mLocal.makeScale(1.06, 1.0, 1.06);
        _mScaled.multiplyMatrices(_mPelvis, _mLocal);
        femaleAbayaLowerInst.setMatrixAt(idx, _mScaled);
      }

      setLocalTRS(_mLocal, 0.078, 0, 0, j.legL_hx, j.legL_hy, j.legL_hz);
      _mHip.multiplyMatrices(_mPelvis, _mLocal);
      setLocalTRS(_mLocal, 0, -0.38, 0, j.legL_cx, j.legL_cy, 0);
      _mCalf.multiplyMatrices(_mHip, _mLocal);
      setLocalTRS(_mLocal, 0, -0.468, 0.01, j.legL_fx, 0, j.legL_fz);
      _mFoot.multiplyMatrices(_mCalf, _mLocal);
      _mLocal.makeScale(footScale, footScale, footScale);
      _mScaled.multiplyMatrices(_mFoot, _mLocal);
      footLInst.setMatrixAt(idx, _mScaled);

      setLocalTRS(_mLocal, -0.078, 0, 0, j.legR_hx, j.legR_hy, j.legR_hz);
      _mHip.multiplyMatrices(_mPelvis, _mLocal);
      setLocalTRS(_mLocal, 0, -0.38, 0, j.legR_cx, j.legR_cy, 0);
      _mCalf.multiplyMatrices(_mHip, _mLocal);
      setLocalTRS(_mLocal, 0, -0.468, 0.01, j.legR_fx, 0, j.legR_fz);
      _mFoot.multiplyMatrices(_mCalf, _mLocal);
      _mLocal.makeScale(footScale, footScale, footScale);
      _mScaled.multiplyMatrices(_mFoot, _mLocal);
      footRInst.setMatrixAt(idx, _mScaled);
    } else if (gKind === 1 && j.bodyY >= -0.24) {
      femaleAbayaLowerInst.setMatrixAt(idx, _zeroMat);
      femaleSeatedSkirtInst.setMatrixAt(idx, _zeroMat);
      pelvisInst.setMatrixAt(idx, _zeroMat);
      _mLocal.makeScale(1.02, 1.0, 1.02);
      _mScaled.multiplyMatrices(_mPelvis, _mLocal);
      ihramIzarInst.setMatrixAt(idx, _mScaled);

      writeLeg(
        idx,
        1,
        j.legL_hx,
        j.legL_hy,
        j.legL_hz,
        j.legL_cx,
        j.legL_cy,
        j.legL_fx,
        j.legL_fz,
        0.0001,
        calfThick,
        footScale
      );
      writeLeg(
        idx,
        -1,
        j.legR_hx,
        j.legR_hy,
        j.legR_hz,
        j.legR_cx,
        j.legR_cy,
        j.legR_fx,
        j.legR_fz,
        0.0001,
        calfThick,
        footScale
      );
      thighLInst.setMatrixAt(idx, _zeroMat);
      thighRInst.setMatrixAt(idx, _zeroMat);
    } else {
      femaleAbayaLowerInst.setMatrixAt(idx, _zeroMat);
      femaleSeatedSkirtInst.setMatrixAt(idx, _zeroMat);
      ihramIzarInst.setMatrixAt(idx, _zeroMat);

      _mLocal.makeScale(pelvisSx, 1.03, pelvisSz);
      _mScaled.multiplyMatrices(_mPelvis, _mLocal);
      pelvisInst.setMatrixAt(idx, _mScaled);

      writeLeg(
        idx,
        1,
        j.legL_hx,
        j.legL_hy,
        j.legL_hz,
        j.legL_cx,
        j.legL_cy,
        j.legL_fx,
        j.legL_fz,
        thighThick,
        calfThick,
        footScale
      );
      writeLeg(
        idx,
        -1,
        j.legR_hx,
        j.legR_hy,
        j.legR_hz,
        j.legR_cx,
        j.legR_cy,
        j.legR_fx,
        j.legR_fz,
        thighThick,
        calfThick,
        footScale
      );
    }

    const isTashRight = j.tashahhudFingerAmt >= 0.42;
    writeArm(
      idx,
      1,
      j.armL_sx,
      j.armL_sy,
      j.armL_sz,
      j.armL_ex,
      j.armL_ey,
      j.armL_ez,
      j.wristL_rx,
      j.wristL_ry,
      j.wristL_rz,
      armThick,
      hasSS,
      false,
      0
    );
    writeArm(
      idx,
      -1,
      j.armR_sx,
      j.armR_sy,
      j.armR_sz,
      j.armR_ex,
      j.armR_ey,
      j.armR_ez,
      j.wristR_rx,
      j.wristR_ry,
      j.wristR_rz,
      armThick,
      hasSS,
      isTashRight,
      j.tashahhudFingerPitch
    );

    setLocalTRS(_mLocal, 0, 0.255, 0, 0, 0, 0, isFemale ? 0.96 : 1.0, 1.0, isFemale ? 0.96 : 1.0);
    outUpper.torsoMatrix.multiplyMatrices(_mSpine, _mLocal);

    outUpper.headMatrix.copy(_mHead);

    setLocalTRS(_mLocal, 0, 0.420, 0.004, 0, 0, 0);
    outUpper.khimarMatrix.multiplyMatrices(_mSpine, _mLocal);

    // Rotate local shadow center offset by agent yaw
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const lx = j.shadowLocalX * scW;
    const lz = j.shadowLocalZ * scW;
    outUpper.shadowX = wx + lx * cosY + lz * sinY;
    outUpper.shadowZ = wz - lx * sinY + lz * cosY;
    outUpper.shadowScaleX = j.shadowScaleX * scW;
    outUpper.shadowScaleZ = j.shadowScaleZ * scW;

    if (active[idx] === 0) {
      active[idx] = 1;
      activeCount++;
    }
    dirty = true;
  };

  let prevFlushEnd = 0;
  const flush = () => {
    if (!dirty) return;
    dirty = false;
    const hasAny = activeCount > 0;
    group.visible = hasAny;
    if (!hasAny) {
      prevFlushEnd = 0;
      for (let k = 0; k < allInsts.length; k++) {
        allInsts[k].count = 0;
      }
      return;
    }
    let end = safeCount;
    while (end > 0 && active[end - 1] === 0) end--;
    const uploadCount = Math.min(safeCount, Math.max(end, prevFlushEnd));
    prevFlushEnd = end;
    for (let k = 0; k < allInsts.length; k++) {
      const inst = allInsts[k];
      inst.count = end;
      if (uploadCount > 0) {
        const attr = inst.instanceMatrix;
        if (typeof attr.clearUpdateRanges === 'function') {
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, uploadCount * 16);
        }
        attr.needsUpdate = true;
      }
    }
  };

  return {
    group,
    count: safeCount,
    configureAgent,
    commitColors,
    writePrayerPose,
    writeJointPose,
    hideAt,
    flush,
  };
}
