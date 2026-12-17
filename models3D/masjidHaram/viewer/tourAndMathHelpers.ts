import * as THREE from 'three';
import {
  HARAM_DIMENSIONS,
  HaramLandmarkInfo,
  TOUR_EXTERIOR_ORIGINS,
} from '../masjidHaram3DData';
import {
  getMasaGroundHeightAt,
  LightingPreset,
  MASA_RAMP_END_Z,
  MASA_ROCK_SUMMIT_Y,
  MASA_SUMMIT_STAND_Z,
  sampleSaiPoint,
} from '../masjidHaram3DScene';
import type { GraphicsQualityPreset } from '../../shared/performance/threePerformanceOptimizer';

// Reusable module-level Three.js scratch vectors for 60fps loop zero-GC overhead
export const _projVec = new THREE.Vector3();
export const _walkForward = new THREE.Vector3();
export const _walkRight = new THREE.Vector3();
export const _heroPos = new THREE.Vector3();
export const _heroNext = new THREE.Vector3();
export const _tourCamPos = new THREE.Vector3();
export const _tourCamTarget = new THREE.Vector3();
export const _camOffsetVec = new THREE.Vector3();
export const _visTestVec = new THREE.Vector3();
export const _heroFocusVec = new THREE.Vector3();
export const _pinchRaycaster = new THREE.Raycaster();
export const _pinchNdc = new THREE.Vector2();
export const _pinchHitTmp = new THREE.Vector3();
export const _pinchTargetAnchor = new THREE.Vector3();
export const _pinchToTargetTmp = new THREE.Vector3();
export const _camForwardVec = new THREE.Vector3();
export const _pushDirVec = new THREE.Vector3();
export const _prevCamPos = new THREE.Vector3();
export const _camMoveVec = new THREE.Vector3();
export const _pushDeltaVec = new THREE.Vector3();
export const _frameFeetVec = new THREE.Vector3();
export const _frameHeadVec = new THREE.Vector3();
export const _frameDirVec = new THREE.Vector3();

export const KAABA_INTERIOR_CAM_POS = new THREE.Vector3(3.15, 1.75, 2.45);
export const KAABA_INTERIOR_MIN_FOV = 35;
export const KAABA_INTERIOR_MAX_FOV = 75;
export const KAABA_INTERIOR_DEFAULT_FOV = 64;

export const EXTERIOR_TOUR_LANDMARK_SET = new Set(
  TOUR_EXTERIOR_ORIGINS.map((o) => o.landmarkId)
);

export const EXPLORE_LANDMARK_SET = new Set([
  'kaaba',
  'black-stone',
  'hijr-ismail',
  'maqam-ibrahim',
  'zamzam',
  'safa-marwah',
  'safa-mount',
  'marwah-mount',
]);

export const TOUR_RITUAL_LANDMARK_SETS: Record<string, Set<string>> = {
  'gate-entry': new Set(['kaaba']),
  'black-stone': new Set(['black-stone']),
  'tawaf-7': new Set(['kaaba', 'hijr-ismail', 'black-stone', 'yemeni-corner']),
  'maqam-prayer': new Set(['maqam-ibrahim']),
  zamzam: new Set(['zamzam']),
  'safa-dua': new Set(['safa-mount']),
  'sai-7': new Set(['safa-mount', 'marwah-mount']),
  'marwah-tahallul': new Set(),
};

export const getLandmarkPinYOffset = (lm: HaramLandmarkInfo): number => {
  if (EXTERIOR_TOUR_LANDMARK_SET.has(lm.id)) return 18;
  if (lm.id === 'kaaba') return 3.65;
  if (lm.id === 'hijr-ismail') return 0.9;
  if (lm.id === 'black-stone' || lm.id === 'yemeni-corner') return 0.85;
  if (lm.id === 'safa-mount' || lm.id === 'marwah-mount') return 2.6;
  return 2.2;
};

export const sampleWaypoints = (
  waypoints: ReadonlyArray<[number, number, number]>,
  t: number,
  out: THREE.Vector3
): THREE.Vector3 => {
  if (waypoints.length === 0) {
    out.set(0, 0, 0);
    return out;
  }
  if (waypoints.length === 1) {
    out.set(waypoints[0][0], waypoints[0][1], waypoints[0][2]);
    return out;
  }
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  let totalLen = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    totalLen += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  }
  if (totalLen < 1e-4) {
    const last = waypoints[waypoints.length - 1];
    out.set(last[0], last[1], last[2]);
    return out;
  }
  let targetDist = clamped * totalLen;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (targetDist <= segLen || i === waypoints.length - 2) {
      const u = segLen > 1e-4 ? THREE.MathUtils.clamp(targetDist / segLen, 0, 1) : 1;
      out.set(
        THREE.MathUtils.lerp(a[0], b[0], u),
        THREE.MathUtils.lerp(a[1], b[1], u),
        THREE.MathUtils.lerp(a[2], b[2], u)
      );
      return out;
    }
    targetDist -= segLen;
  }
  const last = waypoints[waypoints.length - 1];
  out.set(last[0], last[1], last[2]);
  return out;
};

export const ZAMZAM_TO_SAFA_WAYPOINTS: ReadonlyArray<[number, number, number]> = [
  [33.70, 0.22, 19.86],
  [31.0, 0.22, 22.0],
  [28.5, 0.22, 25.5],
  [28.2, 0.22, 28.2],
  [30.55, 0.22, 30.55],
  [34.36, 0.22, 34.36],
  [36.03, 0.22, 38.19],
  [39.67, 0.22, 42.05],
  [44.5, 0.22, 48.0],
  [49.5, 0.22, 52.0],
  [54.2, 0.15, 53.25],
  [59.4, 0.79, 53.28],
  [64.2, 1.05, 55.2],
  [66.6, 1.62, 59.5],
  [70.2, 2.08, 63.4],
  [HARAM_DIMENSIONS.masaX, MASA_ROCK_SUMMIT_Y, MASA_SUMMIT_STAND_Z],
];

export const ZAMZAM_TO_SAFA_CURVE = new THREE.CatmullRomCurve3(
  ZAMZAM_TO_SAFA_WAYPOINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z))
);
export const _zamzamCurveTan = new THREE.Vector3();

export const MATAF_ENTRY_WAYPOINTS: ReadonlyArray<[number, number, number]> = [
  [-6.5, 0.22, 35.5],
  [-1.0, 0.22, 26.5],
  [5.2, 0.22, 16.5],
  [9.62, 0.22, 9.62],
];

export const MATAF_ENTRY_CURVE = new THREE.CatmullRomCurve3(
  MATAF_ENTRY_WAYPOINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  false,
  'catmullrom',
  0.28
);

export const TAWAF_TO_MAQAM_WAYPOINTS: ReadonlyArray<[number, number, number]> = [
  [15.77, 0.20, 15.77],
  [23.2, 0.22, 13.5],
  [27.2, 0.22, 6.2],
  [28.0, 0.22, -1.46],
];

export const lerpAngle = (a: number, b: number, t: number): number => {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * THREE.MathUtils.clamp(t, 0, 1);
};

// Maps uniform lap time [0..1] to Sa'i corridor position [0..1]
export const SAI_CORRIDOR_LEN = MASA_RAMP_END_Z * 2;
const SAI_FAST_SPEED_MULT = 1.35;
const SAI_FAST_WEIGHT = 25 / SAI_FAST_SPEED_MULT;
const SAI_EVEN_U_START = (MASA_RAMP_END_Z - 37.5) / SAI_CORRIDOR_LEN;
const SAI_EVEN_U_END = (MASA_RAMP_END_Z - 12.5) / SAI_CORRIDOR_LEN;
const SAI_ODD_U_START = (12.5 + MASA_RAMP_END_Z) / SAI_CORRIDOR_LEN;
const SAI_ODD_U_END = (37.5 + MASA_RAMP_END_Z) / SAI_CORRIDOR_LEN;
export const SAI_TOTAL_TIME_WEIGHT =
  MASA_RAMP_END_Z - 37.5 + SAI_FAST_WEIGHT + (12.5 + MASA_RAMP_END_Z);
const SAI_EVEN_T_START = (MASA_RAMP_END_Z - 37.5) / SAI_TOTAL_TIME_WEIGHT;
const SAI_EVEN_T_END =
  (MASA_RAMP_END_Z - 37.5 + SAI_FAST_WEIGHT) / SAI_TOTAL_TIME_WEIGHT;
const SAI_ODD_T_START = (12.5 + MASA_RAMP_END_Z) / SAI_TOTAL_TIME_WEIGHT;
const SAI_ODD_T_END =
  (12.5 + MASA_RAMP_END_Z + SAI_FAST_WEIGHT) / SAI_TOTAL_TIME_WEIGHT;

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

export const invertSaiSpeedProgress = (u: number, lapIdx: number): number => {
  const clamped = THREE.MathUtils.clamp(u, 0, 1);
  const isEven = lapIdx % 2 === 0;
  const tStart = isEven ? SAI_EVEN_T_START : SAI_ODD_T_START;
  const tEnd = isEven ? SAI_EVEN_T_END : SAI_ODD_T_END;
  const uStart = isEven ? SAI_EVEN_U_START : SAI_ODD_U_START;
  const uEnd = isEven ? SAI_EVEN_U_END : SAI_ODD_U_END;
  if (clamped < uStart) {
    return uStart > 0 ? (clamped / uStart) * tStart : 0;
  }
  if (clamped <= uEnd) {
    return tStart + ((clamped - uStart) / Math.max(1e-6, uEnd - uStart)) * (tEnd - tStart);
  }
  return tEnd + ((clamped - uEnd) / Math.max(1e-6, 1 - uEnd)) * (1 - tEnd);
};

export const SAI_DESCENT_FRAC = 0.125;
const SAI_DESCENT_END_Z = 58.0;
export const SAI_DESCENT_U_JOIN =
  (MASA_RAMP_END_Z - SAI_DESCENT_END_Z) / SAI_CORRIDOR_LEN;
export const SAI_DESCENT_T_JOIN =
  (MASA_RAMP_END_Z - SAI_DESCENT_END_Z) / SAI_TOTAL_TIME_WEIGHT;
const _saiJoinVec = new THREE.Vector3();
export const _saiCamJoinHero = new THREE.Vector3();
export const _saiCamJoinPos = new THREE.Vector3();

export const evalSaiWalkPoint = (
  lapIdx: number,
  walkFracVal: number,
  out: THREE.Vector3,
  allowHarwalah = true
): THREE.Vector3 => {
  const wf = THREE.MathUtils.clamp(walkFracVal, 0, 1);
  if (wf < SAI_DESCENT_FRAC) {
    const s = wf / SAI_DESCENT_FRAC;
    const u = 0.30 * s + 0.66 * s * s + 0.04 * s * s * s;
    const isGoingNorth = lapIdx % 2 === 0;
    const startZ = isGoingNorth ? MASA_SUMMIT_STAND_Z : -MASA_SUMMIT_STAND_Z;
    const endZ = isGoingNorth ? SAI_DESCENT_END_Z : -SAI_DESCENT_END_Z;
    sampleSaiPoint(lapIdx, SAI_DESCENT_U_JOIN, _saiJoinVec);
    const lateralBlend = THREE.MathUtils.smoothstep(u, 0.14, 0.96);
    const x = THREE.MathUtils.lerp(HARAM_DIMENSIONS.masaX, _saiJoinVec.x, lateralBlend);
    const z = THREE.MathUtils.lerp(startZ, endZ, u);
    return out.set(x, getMasaGroundHeightAt(x, z), z);
  }
  const laneWalkU = THREE.MathUtils.clamp(
    (wf - SAI_DESCENT_FRAC) / (1 - SAI_DESCENT_FRAC),
    0,
    1
  );
  if (!allowHarwalah) {
    const lapSpatialFrac = THREE.MathUtils.lerp(SAI_DESCENT_U_JOIN, 1, laneWalkU);
    return sampleSaiPoint(lapIdx, lapSpatialFrac, out);
  }
  const remappedT = THREE.MathUtils.lerp(SAI_DESCENT_T_JOIN, 1, laneWalkU);
  const lapSpatialFrac = mapSaiSpeedProgress(remappedT, lapIdx);
  return sampleSaiPoint(lapIdx, lapSpatialFrac, out);
};

export const detectSoftwareWebGL = (): boolean => {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
};

export const getDeviceLightingPreset = (now = new Date()): LightingPreset => {
  const hm = now.getHours() + now.getMinutes() / 60;
  if ((hm >= 5 && hm < 6.25) || (hm >= 16.75 && hm < 18.75)) {
    return 'sunset';
  }
  if (hm >= 6.25 && hm < 16.75) {
    return 'day';
  }
  return 'night';
};

export const QUALITY_PRESET_ORDER: GraphicsQualityPreset[] = [
  'auto',
  'high',
  'balanced',
  'eco',
];

export const getQualityPresetLabel = (
  preset: GraphicsQualityPreset,
  isEn: boolean
): string => {
  switch (preset) {
    case 'auto':
      return isEn ? 'Auto' : 'تلقائي';
    case 'high':
      return isEn ? 'High' : 'عالية';
    case 'balanced':
      return isEn ? 'Balanced' : 'متوسطة';
    case 'eco':
      return isEn ? 'Eco' : 'موفر';
  }
};
