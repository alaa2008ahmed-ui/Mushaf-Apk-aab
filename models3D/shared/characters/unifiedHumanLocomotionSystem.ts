// ============================================================================
// UnifiedHumanLocomotionSystem — Anatomical 3D Human Motion & Posture Engine
// ============================================================================
// Centralized, zero-allocation forward-kinematics locomotion & posture library
// shared identically across:
//   1. Masjid al-Haram (المسجد الحرام)
//   2. Al-Masjid an-Nabawi (المسجد النبوي)
//   3. Umrah Tour Model (مجسم العمرة)
//   4. Hajj Tour Model — Haram & Mashair (مجسم الحج)
//
// Applied seamlessly to BOTH `HeroCharacterRig` AND `ArticulatedPrayerPool` /
// crowd `InstancedMesh` pools so there is ZERO robotic stiffness, ZERO foot
// sliding, ZERO conical bell-skirt sitting domes, and ZERO rigid flat sleeping
// boards.
//
// Coordinate & Sign Convention (matches HeroCharacterRig & UnifiedPrayerSystem):
//   - Character faces +Z, limbs hang along -Y, Left = +X (side=+1), Right = -X (-1)
//   - Euler order: 'XYZ' (M = Rx * Ry * Rz)
//   - Downward limb (-Y): rx < 0 swings FORWARD (+Z); rx > 0 swings BACKWARD (-Z)
//   - Knee flexion (calf backward -Z): cx > 0
//   - Elbow flexion (forearm forward +Z): ex < 0
//   - Ankle rocker (+Z toes): fx < 0 dorsiflexion (toes UP / heel-strike);
//                             fx > 0 plantarflexion (toes DOWN / toe-off)
// ============================================================================

import type { UnifiedHeroPrayerJoints } from '../crowdAndPrayer/unifiedPrayerSystem';

export type LocomotionState =
  | 'idle'
  | 'walk'
  | 'harwalah'
  | 'sit'
  | 'sleep'
  | 'pray'
  | 'crouch'
  | 'ritual';

/**
 * Grounded anatomical sitting postures replacing legacy conical skirt domes:
 * - `cross_legged` (التربع): classic relaxed portico/Rawdah posture for Quran, dhikr, rest
 * - `knees_bent` (ثني الركبتين): knees raised up with flat soles and relaxed forearms/hands on knees
 * - `lean_rest` (الاستناد/الاسترخاء): slightly reclined seated rest with arms braced or resting on knees
 * - `iftirash` (الافتراش): authentic Sunnah post-prayer sitting matching UnifiedPrayerSystem identically
 */
export type SitPostureStyle = 'cross_legged' | 'knees_bent' | 'lean_rest' | 'iftirash';

export type SitActivity = 'rest' | 'dua' | 'tasbeeh' | 'quran_hold' | 'quran_rehal';

/**
 * Grounded anatomical lying/sleeping postures replacing stiff flat rotated boards:
 * - `right_side` (النوم على الشق الأيمن): Sunnah right-side sleeping, slightly bent knees,
 *   right palm tucked directly beneath right cheek, left arm relaxed along side/hip
 * - `supine` (التمدد على الظهر): relaxed rest on back, softly bent knees, head gently tilted,
 *   arms beside body or resting calmly over stomach
 */
export type SleepPostureStyle = 'right_side' | 'supine';

/**
 * Complete hierarchical bone channel superset of `UnifiedHeroPrayerJoints`.
 * Adds longitudinal roll (`bodyRy`, `bodyRz`), pelvis roll (`pelvisRz`),
 * spine counter-rotation/tilt (`spineRy`, `spineRz`), and head lateral tilt (`headRz`)
 * so every posture (idle, walk, harwalah, sit, sleep, transition, prayer) feeds the
 * exact same solver with zero heap allocations.
 */
export interface UnifiedHumanJoints extends UnifiedHeroPrayerJoints {
  bodyRy: number;
  bodyRz: number;
  pelvisRz: number;
  spineRy: number;
  spineRz: number;
  headRz: number;
  /** Suggested ground-contact shadow center offset (local X, Z before yaw/scale) */
  shadowLocalX: number;
  shadowLocalZ: number;
  shadowScaleX: number;
  shadowScaleZ: number;
}

export interface GaitOptions {
  /** True for running / Sa'i Harwalah between the green markers */
  harwalah?: boolean;
  /** Optional smooth 0..1 Harwalah blend (overrides boolean when supplied) */
  harwalahBlend?: number;
  /** Female narrower stance & stride scaling */
  isFemale?: boolean;
  /** Child shorter step length */
  isChild?: boolean;
  /** Optional world movement speed in meters/second for stride amplitude scaling */
  speedMps?: number;
  /** Optional custom height scale (default 1.0) so stride matches character leg length */
  heightScale?: number;
  /** Softly limit arm swing (e.g. holding tasbeeh/umbrella or calm walking) 0..1 */
  armSwingScale?: number;
  /** Per-agent deterministic phase seed (0..1 or radians) for organic crowd variety */
  phaseOffset?: number;
}

export interface PostureOptions {
  isFemale?: boolean;
  isChild?: boolean;
  /** Slight personal style variance (-1..+1) so neighboring NPCs never look cloned */
  variant?: number;
  /** Optional variant index for supine arm placement (0 = beside body, 1 = over stomach) */
  supineHandsOnBelly?: boolean;
}

/**
 * Reusable zero-allocation output for instanced walking crowd pools
 * (Haram Mataf/Mas'a/Plazas, Nabawi Courtyard/Porticos/Rawdah, Hajj Mashair).
 */
export interface CrowdWalkGaitOutput {
  /** Signed leg swing (rad). Left leg = +legSwing, Right leg = -legSwing */
  legSwing: number;
  /** Signed contralateral arm swing (rad). Left arm = -armSwing, Right arm = +armSwing */
  armSwing: number;
  /** Forward arm flexion bias (rad, negative = raised forward for bent-elbow Harwalah pump) */
  armForwardBias: number;
  /** Vertical pelvis/torso bob in meters (~0.024m walk, ~0.048m harwalah with flight feel) */
  bob: number;
  /** Forward torso pitch in radians (~0.035 walk, ~0.215 rad / ~12.3° harwalah) */
  forwardLean: number;
  /** Natural torso counter-rotation yaw offset in radians (opposes pelvis) */
  torsoTwistRy: number;
  /** Pelvis yaw oscillation in radians */
  pelvisTwistRy: number;
  /** Head counter-yaw stabilization so gaze stays forward */
  headYawStab: number;
  /** Subtle lateral torso sway roll (rad) */
  lateralSwayRz: number;
  /** Dynamic ground shadow Z elongation during longer stride */
  shadowScaleZ: number;
  /** Normalized Harwalah blend (0..1) */
  harwalahAmt: number;
}

// ── Math Helpers ─────────────────────────────────────────────────────────────
function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep01(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

// ── Zero-Allocation Factories & Adapters ─────────────────────────────────────
export function createEmptyHumanJoints(): UnifiedHumanJoints {
  return {
    bodyY: 0,
    bodyZ: 0,
    bodyRx: 0,
    bodyRy: 0,
    bodyRz: 0,
    pelvisRx: 0,
    pelvisRy: 0,
    pelvisRz: 0,
    spineRx: 0,
    spineRy: 0,
    spineRz: 0,
    headRx: 0,
    headRy: 0,
    headRz: 0,
    legL_hx: 0,
    legL_hy: 0,
    legL_hz: 0,
    legL_cx: 0,
    legL_cy: 0,
    legL_fx: 0,
    legL_fz: 0,
    legR_hx: 0,
    legR_hy: 0,
    legR_hz: 0,
    legR_cx: 0,
    legR_cy: 0,
    legR_fx: 0,
    legR_fz: 0,
    armL_sx: 0,
    armL_sy: 0,
    armL_sz: 0,
    armL_ex: 0,
    armL_ey: 0,
    armL_ez: 0,
    wristL_rx: 0,
    wristL_ry: 0,
    wristL_rz: 0,
    armR_sx: 0,
    armR_sy: 0,
    armR_sz: 0,
    armR_ex: 0,
    armR_ey: 0,
    armR_ez: 0,
    wristR_rx: 0,
    wristR_ry: 0,
    wristR_rz: 0,
    tashahhudFingerAmt: 0,
    tashahhudFingerPitch: 0,
    shadowLocalX: 0,
    shadowLocalZ: 0,
    shadowScaleX: 0.78,
    shadowScaleZ: 0.82,
  };
}

export function createEmptyCrowdWalkGait(): CrowdWalkGaitOutput {
  return {
    legSwing: 0,
    armSwing: 0,
    armForwardBias: 0,
    bob: 0,
    forwardLean: 0,
    torsoTwistRy: 0,
    pelvisTwistRy: 0,
    headYawStab: 0,
    lateralSwayRz: 0,
    shadowScaleZ: 0.84,
    harwalahAmt: 0,
  };
}

export function copyPrayerJointsToHumanJoints(
  pj: UnifiedHeroPrayerJoints,
  out: UnifiedHumanJoints
): UnifiedHumanJoints {
  out.bodyY = pj.bodyY;
  out.bodyZ = pj.bodyZ;
  out.bodyRx = pj.bodyRx;
  out.bodyRy = 0;
  out.bodyRz = 0;
  out.pelvisRx = pj.pelvisRx;
  out.pelvisRy = pj.pelvisRy;
  out.pelvisRz = 0;
  out.spineRx = pj.spineRx;
  out.spineRy = 0;
  out.spineRz = 0;
  out.headRx = pj.headRx;
  out.headRy = pj.headRy;
  out.headRz = 0;
  out.legL_hx = pj.legL_hx;
  out.legL_hy = pj.legL_hy;
  out.legL_hz = pj.legL_hz;
  out.legL_cx = pj.legL_cx;
  out.legL_cy = pj.legL_cy;
  out.legL_fx = pj.legL_fx;
  out.legL_fz = pj.legL_fz;
  out.legR_hx = pj.legR_hx;
  out.legR_hy = pj.legR_hy;
  out.legR_hz = pj.legR_hz;
  out.legR_cx = pj.legR_cx;
  out.legR_cy = pj.legR_cy;
  out.legR_fx = pj.legR_fx;
  out.legR_fz = pj.legR_fz;
  out.armL_sx = pj.armL_sx;
  out.armL_sy = pj.armL_sy;
  out.armL_sz = pj.armL_sz;
  out.armL_ex = pj.armL_ex;
  out.armL_ey = pj.armL_ey;
  out.armL_ez = pj.armL_ez;
  out.wristL_rx = pj.wristL_rx;
  out.wristL_ry = pj.wristL_ry;
  out.wristL_rz = pj.wristL_rz;
  out.armR_sx = pj.armR_sx;
  out.armR_sy = pj.armR_sy;
  out.armR_sz = pj.armR_sz;
  out.armR_ex = pj.armR_ex;
  out.armR_ey = pj.armR_ey;
  out.armR_ez = pj.armR_ez;
  out.wristR_rx = pj.wristR_rx;
  out.wristR_ry = pj.wristR_ry;
  out.wristR_rz = pj.wristR_rz;
  out.tashahhudFingerAmt = pj.tashahhudFingerAmt;
  out.tashahhudFingerPitch = pj.tashahhudFingerPitch;
  out.shadowLocalX = 0;
  out.shadowLocalZ = 0;
  out.shadowScaleX = 0.78;
  out.shadowScaleZ = 0.84;
  return out;
}

export function resetHumanJoints(out: UnifiedHumanJoints): UnifiedHumanJoints {
  out.bodyY = 0;
  out.bodyZ = 0;
  out.bodyRx = 0;
  out.bodyRy = 0;
  out.bodyRz = 0;
  out.pelvisRx = 0;
  out.pelvisRy = 0;
  out.pelvisRz = 0;
  out.spineRx = 0;
  out.spineRy = 0;
  out.spineRz = 0;
  out.headRx = 0;
  out.headRy = 0;
  out.headRz = 0;
  out.legL_hx = 0;
  out.legL_hy = 0;
  out.legL_hz = 0;
  out.legL_cx = 0;
  out.legL_cy = 0;
  out.legL_fx = 0;
  out.legL_fz = 0;
  out.legR_hx = 0;
  out.legR_hy = 0;
  out.legR_hz = 0;
  out.legR_cx = 0;
  out.legR_cy = 0;
  out.legR_fx = 0;
  out.legR_fz = 0;
  out.armL_sx = 0;
  out.armL_sy = 0;
  out.armL_sz = 0;
  out.armL_ex = 0;
  out.armL_ey = 0;
  out.armL_ez = 0;
  out.wristL_rx = 0;
  out.wristL_ry = 0;
  out.wristL_rz = 0;
  out.armR_sx = 0;
  out.armR_sy = 0;
  out.armR_sz = 0;
  out.armR_ex = 0;
  out.armR_ey = 0;
  out.armR_ez = 0;
  out.wristR_rx = 0;
  out.wristR_ry = 0;
  out.wristR_rz = 0;
  out.tashahhudFingerAmt = 0;
  out.tashahhudFingerPitch = 0;
  out.shadowLocalX = 0;
  out.shadowLocalZ = 0;
  out.shadowScaleX = 0.78;
  out.shadowScaleZ = 0.82;
  return out;
}

export function blendHumanJoints(
  a: UnifiedHumanJoints,
  b: UnifiedHumanJoints,
  t: number,
  out: UnifiedHumanJoints
): UnifiedHumanJoints {
  const k = clamp01(t);
  out.bodyY = lerp(a.bodyY, b.bodyY, k);
  out.bodyZ = lerp(a.bodyZ, b.bodyZ, k);
  out.bodyRx = lerp(a.bodyRx, b.bodyRx, k);
  out.bodyRy = lerp(a.bodyRy, b.bodyRy, k);
  out.bodyRz = lerp(a.bodyRz, b.bodyRz, k);
  out.pelvisRx = lerp(a.pelvisRx, b.pelvisRx, k);
  out.pelvisRy = lerp(a.pelvisRy, b.pelvisRy, k);
  out.pelvisRz = lerp(a.pelvisRz, b.pelvisRz, k);
  out.spineRx = lerp(a.spineRx, b.spineRx, k);
  out.spineRy = lerp(a.spineRy, b.spineRy, k);
  out.spineRz = lerp(a.spineRz, b.spineRz, k);
  out.headRx = lerp(a.headRx, b.headRx, k);
  out.headRy = lerp(a.headRy, b.headRy, k);
  out.headRz = lerp(a.headRz, b.headRz, k);

  out.legL_hx = lerp(a.legL_hx, b.legL_hx, k);
  out.legL_hy = lerp(a.legL_hy, b.legL_hy, k);
  out.legL_hz = lerp(a.legL_hz, b.legL_hz, k);
  out.legL_cx = lerp(a.legL_cx, b.legL_cx, k);
  out.legL_cy = lerp(a.legL_cy, b.legL_cy, k);
  out.legL_fx = lerp(a.legL_fx, b.legL_fx, k);
  out.legL_fz = lerp(a.legL_fz, b.legL_fz, k);

  out.legR_hx = lerp(a.legR_hx, b.legR_hx, k);
  out.legR_hy = lerp(a.legR_hy, b.legR_hy, k);
  out.legR_hz = lerp(a.legR_hz, b.legR_hz, k);
  out.legR_cx = lerp(a.legR_cx, b.legR_cx, k);
  out.legR_cy = lerp(a.legR_cy, b.legR_cy, k);
  out.legR_fx = lerp(a.legR_fx, b.legR_fx, k);
  out.legR_fz = lerp(a.legR_fz, b.legR_fz, k);

  out.armL_sx = lerp(a.armL_sx, b.armL_sx, k);
  out.armL_sy = lerp(a.armL_sy, b.armL_sy, k);
  out.armL_sz = lerp(a.armL_sz, b.armL_sz, k);
  out.armL_ex = lerp(a.armL_ex, b.armL_ex, k);
  out.armL_ey = lerp(a.armL_ey, b.armL_ey, k);
  out.armL_ez = lerp(a.armL_ez, b.armL_ez, k);
  out.wristL_rx = lerp(a.wristL_rx, b.wristL_rx, k);
  out.wristL_ry = lerp(a.wristL_ry, b.wristL_ry, k);
  out.wristL_rz = lerp(a.wristL_rz, b.wristL_rz, k);

  out.armR_sx = lerp(a.armR_sx, b.armR_sx, k);
  out.armR_sy = lerp(a.armR_sy, b.armR_sy, k);
  out.armR_sz = lerp(a.armR_sz, b.armR_sz, k);
  out.armR_ex = lerp(a.armR_ex, b.armR_ex, k);
  out.armR_ey = lerp(a.armR_ey, b.armR_ey, k);
  out.armR_ez = lerp(a.armR_ez, b.armR_ez, k);
  out.wristR_rx = lerp(a.wristR_rx, b.wristR_rx, k);
  out.wristR_ry = lerp(a.wristR_ry, b.wristR_ry, k);
  out.wristR_rz = lerp(a.wristR_rz, b.wristR_rz, k);

  out.tashahhudFingerAmt = lerp(a.tashahhudFingerAmt, b.tashahhudFingerAmt, k);
  out.tashahhudFingerPitch = lerp(a.tashahhudFingerPitch, b.tashahhudFingerPitch, k);

  out.shadowLocalX = lerp(a.shadowLocalX, b.shadowLocalX, k);
  out.shadowLocalZ = lerp(a.shadowLocalZ, b.shadowLocalZ, k);
  out.shadowScaleX = lerp(a.shadowScaleX, b.shadowScaleX, k);
  out.shadowScaleZ = lerp(a.shadowScaleZ, b.shadowScaleZ, k);
  return out;
}

// ── Stride Frequency & Cross-Fade Helpers (Anti-Foot-Sliding) ────────────────

/**
 * Computes anatomical single-step length (heel-to-heel, in meters) from leg scale
 * and gait mode so `stridePhase` advances in lockstep with ground displacement:
 *   1 full gait cycle (2*PI rad) = 2 steps (Left + Right)
 *   => omega (rad/s) = speedMps * PI / stepLength
 */
export function computeStepLength(opts: GaitOptions = {}): number {
  const hBlend = opts.harwalahBlend !== undefined
    ? clamp01(opts.harwalahBlend)
    : opts.harwalah
      ? 1
      : 0;
  const baseWalk = opts.isChild ? 0.44 : opts.isFemale ? 0.56 : 0.64;
  const baseRun = opts.isChild ? 0.68 : opts.isFemale ? 0.84 : 0.96;
  const hScale = opts.heightScale ?? 1.0;
  return lerp(baseWalk, baseRun, hBlend) * clamp(hScale, 0.55, 1.35);
}

/**
 * Converts actual world displacement speed (m/s) into angular gait frequency (rad/s)
 * preventing foot sliding across marble tiles at any movement speed.
 */
export function computeStrideFrequency(speedMps: number, stepLength = 0.64): number {
  const safeLen = Math.max(0.28, stepLength);
  const absSpd = Math.max(0, speedMps);
  // Natural physiological cap avoids cartoon blur when scene camera/tours run fast-forward
  return clamp((absSpd * Math.PI) / safeLen, 0, 14.5);
}

/**
 * Computes exponential damping rate `lambda` for `1 - Math.exp(-lambda * dt)`
 * giving silky 0.3–0.5s cross-fades on locomotion state transitions (`idle <-> walk
 * <-> harwalah <-> sit <-> sleep <-> pray`) and crisp, zero-lag responsiveness during
 * steady gait tracking.
 */
export function computeStateCrossFadeLambda(
  transitionAgeSec: number,
  isSteadyGait: boolean,
  isSlowPosture = false
): number {
  const blendWindow = isSlowPosture ? 0.52 : 0.38;
  if (transitionAgeSec < blendWindow) {
    const u = smoothstep01(transitionAgeSec / blendWindow);
    // ~7.5–9.0 s^-1 yields ~95% convergence over 0.34–0.42 seconds
    return lerp(isSlowPosture ? 6.8 : 8.2, isSteadyGait ? 15.5 : 10.5, u);
  }
  return isSteadyGait ? 16.0 : isSlowPosture ? 8.5 : 11.5;
}

// ── Lightweight Speed-Synchronized Gait for Crowd Instanced Pools ────────────

/**
 * Evaluates anatomical contralateral walking / Harwalah parameters for instanced
 * crowd pools without allocating objects.
 * - `phase`: continuous gait phase in radians (`speed * PI / stepLength * t + seedPhase`)
 * - `speedMps`: actual world movement speed in meters/second
 */
export function evaluateCrowdWalkGait(
  phase: number,
  speedMps: number,
  opts: GaitOptions = {},
  out: CrowdWalkGaitOutput = createEmptyCrowdWalkGait()
): CrowdWalkGaitOutput {
  const hAmt = opts.harwalahBlend !== undefined
    ? clamp01(opts.harwalahBlend)
    : opts.harwalah
      ? 1
      : 0;
  const speedNorm = clamp(speedMps / (lerp(1.22, 2.35, hAmt)), 0.25, 1.35);
  const femScale = opts.isFemale ? 0.88 : 1.0;

  // Slightly asymmetric stride wave (sharper toe-off push, smooth heel strike)
  const s = Math.sin(phase);
  const s2 = Math.sin(phase * 2);
  const absS = Math.abs(s);

  // Leg swing amplitude scales with actual speed so slow pilgrims take compact, grounded steps
  const walkLegAmp = (0.36 + 0.14 * clamp(speedNorm, 0, 1.15)) * femScale;
  const runLegAmp = (0.72 + 0.12 * clamp(speedNorm, 0, 1.15)) * femScale;
  const legAmp = lerp(walkLegAmp, runLegAmp, hAmt);
  const legSwing = (s + 0.08 * s2) * legAmp;

  // Contralateral arm swing: left arm swings backward when left leg swings forward
  // (opposite sign of legSwing). During Harwalah, elbows bend ~90° so arms pump strongly forward.
  const armScale = opts.armSwingScale ?? 1.0;
  const walkArmAmp = legAmp * 0.66 * armScale;
  const runArmAmp = legAmp * 0.94 * armScale;
  const armSwing = s * lerp(walkArmAmp, runArmAmp, hAmt);
  const armForwardBias = lerp(-0.04, -0.52, hAmt) * armScale;

  // Realistic vertical pelvis & head bob:
  //   - Walk: 2.0–2.8 cm (peaks at mid-stance when legs cross, dips slightly at double support)
  //   - Harwalah/Run: ~4.6–5.2 cm with crisp flight lift between footstrikes
  const midStance = 1 - absS; // 1 when legs pass underneath, 0 at widest stride
  const walkBob = midStance * 0.024 * clamp(speedNorm, 0.35, 1.15);
  const runFlight = Math.pow(absS, 1.25) * 0.048 * clamp(speedNorm, 0.55, 1.15);
  const bob = lerp(walkBob, runFlight, hAmt);

  // Forward torso lean:
  //   - Walk: calm upright 2°–3° (0.038 rad)
  //   - Harwalah/Run: authentic 12.3° (0.215 rad, right inside 10°–15° biomechanical band)
  const forwardLean = lerp(0.036 * clamp(speedNorm, 0.4, 1.1), 0.215, hAmt);

  // Hip & torso counter-rotation (yaw around Y):
  //   - When Left leg (+X) swings forward (legSwing < 0 in Hero convention, or + in crowd),
  //     pelvis rotates slightly right, shoulders/chest counter-rotate left, head stabilizes forward.
  const twistAmp = lerp(0.052, 0.098, hAmt) * femScale * clamp(speedNorm, 0.35, 1.15);
  const pelvisTwistRy = s * twistAmp * 0.68;
  const torsoTwistRy = -s * twistAmp;
  const headYawStab = -torsoTwistRy * 0.72;

  // Subtle lateral sway (weight shift over stance foot)
  const lateralSwayRz = Math.cos(phase) * lerp(0.016, 0.026, hAmt) * femScale;

  out.legSwing = legSwing;
  out.armSwing = armSwing;
  out.armForwardBias = armForwardBias;
  out.bob = bob;
  out.forwardLean = forwardLean;
  out.torsoTwistRy = torsoTwistRy;
  out.pelvisTwistRy = pelvisTwistRy;
  out.headYawStab = headYawStab;
  out.lateralSwayRz = lateralSwayRz;
  out.shadowScaleZ = lerp(0.84 + absS * 0.12, 0.94 + absS * 0.22, hAmt);
  out.harwalahAmt = hAmt;
  return out;
}

// ── Full Hierarchical FK Evaluators (HeroCharacterRig & ArticulatedPrayerPool)

/**
 * Calm, living upright standing idle with natural breathing, subtle weight shift
 * between feet, soft relaxed elbow bend, and gentle micro head gaze motion.
 */
export function computeIdleJoints(
  elapsed: number,
  phaseOffset = 0,
  opts: PostureOptions = {},
  out: UnifiedHumanJoints = createEmptyHumanJoints()
): UnifiedHumanJoints {
  resetHumanJoints(out);
  const isFemale = !!opts.isFemale;
  const v = opts.variant ?? 0;

  const t = elapsed + phaseOffset * 6.2831853;
  const breath = Math.sin(t * 1.55); // ~15 breaths/min calm standing
  const shift = Math.sin(t * 0.42 + v * 1.9); // subtle weight transfer
  const gaze = Math.sin(t * 0.31 + v * 3.1) * 0.075;

  const stanceHz = isFemale ? 0.016 : 0.032;

  out.bodyY = breath * 0.003;
  out.pelvisRx = 0.008 + breath * 0.004;
  out.pelvisRy = shift * 0.022;
  out.pelvisRz = shift * 0.012;

  out.spineRx = 0.014 + breath * 0.007;
  out.spineRy = -shift * 0.018;
  out.spineRz = -shift * 0.010;

  out.headRx = 0.045 - breath * 0.004 + Math.sin(t * 0.23) * 0.015;
  out.headRy = gaze;
  out.headRz = shift * 0.008;

  // Feet firmly planted flat on ground (y ≈ +0.002)
  out.legL_hx = -0.012 + shift * 0.008;
  out.legL_hz = stanceHz;
  out.legL_cx = 0.020 - shift * 0.010;
  out.legL_fx = -0.008;
  out.legL_fz = -stanceHz;

  out.legR_hx = -0.012 - shift * 0.008;
  out.legR_hz = -stanceHz;
  out.legR_cx = 0.020 + shift * 0.010;
  out.legR_fx = -0.008;
  out.legR_fz = stanceHz;

  // Relaxed natural arms with gentle physiological elbow flexion (~11°)
  const armSplay = isFemale ? 0.065 : 0.088;
  out.armL_sx = -0.02 + breath * 0.010 - shift * 0.012;
  out.armL_sz = armSplay + breath * 0.008;
  out.armL_ex = -0.19 - breath * 0.015;
  out.wristL_rz = -0.04;

  out.armR_sx = -0.02 + breath * 0.010 + shift * 0.012;
  out.armR_sz = -armSplay - breath * 0.008;
  out.armR_ex = -0.19 - breath * 0.015;
  out.wristR_rz = 0.04;

  out.shadowScaleX = 0.78;
  out.shadowScaleZ = 0.80;
  return out;
}

/**
 * Full anatomical human walking & Harwalah (running) forward-kinematics solver:
 * - Strict contralateral arm & leg coordination (Right arm + Left leg forward together)
 * - 3-phase ankle rocker: heel-strike dorsiflexion (toes UP) -> flat mid-stance -> toe-off push
 * - Subtle 2.4 cm pelvis/head vertical bob in walk; flight-phase lift (~4.8 cm) in Harwalah
 * - Hip & torso yaw counter-rotation with head gaze stabilization
 * - Harwalah/Running: ~12.5° forward torso lean (within 10°–15°), ~90° bent elbow flexion
 *   (`ex ≈ -1.52 rad`), dynamic knee drive (`cx ≈ 1.38 rad`), energetic arm pump
 */
export function computeGaitJoints(
  stridePhase: number,
  elapsed: number,
  opts: GaitOptions = {},
  out: UnifiedHumanJoints = createEmptyHumanJoints()
): UnifiedHumanJoints {
  resetHumanJoints(out);

  const isFemale = !!opts.isFemale;
  const hBlend = opts.harwalahBlend !== undefined
    ? clamp01(opts.harwalahBlend)
    : opts.harwalah
      ? 1
      : 0;
  const armScale = opts.armSwingScale ?? 1.0;

  // Scale stride amplitude softly with actual speed so slow starts never over-stride
  const refSpeed = lerp(1.30, 2.45, hBlend);
  const speedRatio = opts.speedMps !== undefined
    ? clamp(opts.speedMps / refSpeed, 0.25, 1.25)
    : 1.0;
  const ampScale = lerp(0.58, 1.08, clamp01((speedRatio - 0.2) / 0.95));
  const femScale = isFemale ? 0.90 : 1.0;

  // Left phase = stridePhase; Right phase = stridePhase + PI (exact anti-phase)
  // Sign convention: rx < 0 swings leg FORWARD (+Z).
  // At phase = 0: sin(0)=0, cos(0)=+1 -> Right mid-stance, Left swinging forward (passing knee high).
  // At phase = +PI/2: sin=+1 -> Left heel-strike FORWARD (legL_hx < 0), Right toe-off BACKWARD (legR_hx > 0)!
  const sL = Math.sin(stridePhase);
  const cL = Math.cos(stridePhase);
  const sR = -sL;
  const cR = -cL;

  const breath = Math.sin(elapsed * lerp(2.2, 4.4, hBlend));

  // ── 1. Pelvis, Spine & Head (Bob, Lean, Counter-Rotation & Stabilization) ──
  // Walk bob: lowest at double support (|sL|≈1), highest at mid-stance (|sL|≈0). Amplitude ≈ 2.6 cm.
  // Small baseline offset snaps planted stance foot right onto y ≈ +0.004m without sinking or floating.
  const doubleSupport = Math.abs(sL);
  const walkBob = (1 - doubleSupport) * 0.020 * ampScale - doubleSupport * 0.006 * ampScale - 0.015;
  // Harwalah flight phase: crisp push-off bounce peaking when stride opens (~4.8 cm)
  const runBob = Math.pow(doubleSupport, 1.15) * 0.044 - 0.005 * (1 - doubleSupport);
  out.bodyY = lerp(walkBob, runBob, hBlend);
  out.bodyZ = lerp(0.008, 0.032, hBlend);

  // Forward torso lean:
  //   Walk: ~3.2° total (pelvis 0.024 + spine 0.032 = 0.056 rad)
  //   Harwalah: ~12.6° total (pelvis 0.095 + spine 0.125 = 0.220 rad — squarely in 10°–15°!)
  out.pelvisRx = lerp(0.024, 0.095, hBlend) + Math.abs(cL) * lerp(0.008, 0.022, hBlend);
  out.spineRx = lerp(0.032, 0.125, hBlend) + breath * lerp(0.006, 0.014, hBlend);

  // Contralateral pelvic & thoracic yaw counter-rotation:
  //   When Left leg (+X) reaches FORWARD (sL > 0), left hip advances (+Z) => pelvisRy < 0.
  //   Thorax/shoulders counter-rotate opposite (right shoulder advances +Z with right arm!) => spineRy > 0.
  const yawAmp = lerp(0.068, 0.125, hBlend) * ampScale * femScale;
  out.pelvisRy = -sL * yawAmp;
  out.spineRy = sL * yawAmp * 1.48; // relative to pelvis -> net world shoulder yaw ≈ +0.48 * yawAmp

  // Subtle frontal-plane pelvic drop (Trendelenburg micro-shift) compensated by spine
  const rollAmp = lerp(0.024, 0.038, hBlend) * ampScale * (isFemale ? 1.15 : 1.0);
  out.pelvisRz = -cL * rollAmp;
  out.spineRz = cL * rollAmp * 1.12;

  // Head counter-stabilization keeps eyes level & gaze smoothly forward
  out.headRx = -out.pelvisRx * 0.35 - out.spineRx * 0.55 + lerp(0.035, 0.04, hBlend) - out.bodyY * 0.35;
  out.headRy = -(out.pelvisRy + out.spineRy) * 0.78;
  out.headRz = -(out.pelvisRz + out.spineRz) * 0.65;

  // ── 2. Legs & 3-Phase Ankle Rocker (Heel-Strike -> Flat -> Toe-Off) ────────
  const hipFwdWalk = 0.44 * ampScale * femScale;
  const hipBackWalk = 0.33 * ampScale * femScale;
  const hipFwdRun = 0.86 * ampScale * femScale;
  const hipBackRun = 0.56 * ampScale * femScale;
  const hipFwd = lerp(hipFwdWalk, hipFwdRun, hBlend);
  const hipBack = lerp(hipBackWalk, hipBackRun, hBlend);

  const stanceHz = isFemale ? 0.016 : 0.028;

  // Helper computes one leg's hip, knee, and ankle angles from its own (sin, cos)
  //   s > 0 => leg forward (+Z);  s < 0 => leg trailing (-Z)
  //   c > 0 => leg swinging FORWARD (mid-swing); c < 0 => leg moving BACKWARD (stance)
  const solveLeg = (s: number, c: number) => {
    const fwdAmt = s > 0 ? s : 0;
    const backAmt = s < 0 ? -s : 0;
    const swingUp = c > 0 ? c : 0;
    const stanceMid = c < 0 ? -c : 0;

    // Hip pitch (rx < 0 moves thigh forward +Z)
    // Add slight early-swing lift during Harwalah for crisp high knee drive
    const hx =
      -fwdAmt * hipFwd +
      backAmt * hipBack -
      swingUp * lerp(0.06, 0.24, hBlend) * ampScale -
      out.pelvisRx * 0.32;

    // Knee flexion (cx > 0 folds calf backward -Z):
    //   1) Primary peak at mid-swing (clears marble floor cleanly; high drive in Harwalah!)
    //   2) Gentle shock-absorption loading flexion during early stance
    //   3) Small preparatory bend at late toe-off
    const swingKnee = Math.pow(swingUp, 0.82) * lerp(0.76, 1.38, hBlend) * ampScale;
    const loadKnee = stanceMid * lerp(0.11, 0.26, hBlend) * ampScale;
    const pushKnee = Math.pow(backAmt, 1.3) * lerp(0.24, 0.42, hBlend) * ampScale;
    const heelExt = Math.pow(fwdAmt, 1.8) * lerp(0.08, 0.22, hBlend);
    const cx = clamp(swingKnee + loadKnee + pushKnee + heelExt, 0.02, 1.78);

    // Ankle rocker (fx < 0 lifts toes UP / dorsiflexion; fx > 0 points toes DOWN / plantarflexion):
    //   - Heel-strike (fwdAmt peaking): toes UP so heel kisses floor first!
    //   - Mid-stance (stanceMid): counter-rotates shin angle so sole presses FLAT on tile
    //   - Toe-off (backAmt peaking): toes push DOWN to propel body forward!
    //   - Mid-swing: gentle dorsiflexion preventing toe drag on carpet/marble
    const heelStrikeDorsi = Math.pow(fwdAmt, 1.25) * lerp(-0.24, -0.18, hBlend);
    const toeOffPlantar = Math.pow(backAmt, 1.15) * lerp(0.32, 0.44, hBlend) * ampScale;
    const swingClearDorsi = swingUp * lerp(-0.14, -0.22, hBlend);
    const flatComp = stanceMid * (-(hx + cx + out.pelvisRx) * 0.65);
    const fx = clamp(heelStrikeDorsi + toeOffPlantar + swingClearDorsi + flatComp, -0.52, 0.62);

    return { hx, cx, fx };
  };

  const legL = solveLeg(sL, cL);
  const legR = solveLeg(sR, cR);

  out.legL_hx = legL.hx;
  out.legL_hy = 0.02 * femScale;
  out.legL_hz = stanceHz;
  out.legL_cx = legL.cx;
  out.legL_cy = 0;
  out.legL_fx = legL.fx;
  out.legL_fz = -stanceHz;

  out.legR_hx = legR.hx;
  out.legR_hy = -0.02 * femScale;
  out.legR_hz = -stanceHz;
  out.legR_cx = legR.cx;
  out.legR_cy = 0;
  out.legR_fx = legR.fx;
  out.legR_fz = stanceHz;

  // ── 3. Contralateral Arms & Bent-Elbow Dynamics ────────────────────────────
  // When Left leg is FORWARD (sL > 0, legL_hx < 0):
  //   - RIGHT arm swings FORWARD (+Z) => armR_sx < 0 (proportional to -sL)
  //   - LEFT arm swings BACKWARD (-Z) => armL_sx > 0 (proportional to +sL)
  const armWalkAmp = 0.38 * ampScale * femScale * armScale;
  const armRunAmp = 0.68 * ampScale * femScale * armScale;
  const armAmp = lerp(armWalkAmp, armRunAmp, hBlend);
  const armBaseSplay = isFemale ? 0.075 : 0.098;

  // Forward swing bends elbow slightly more than back swing (authentic pendulum mechanics).
  // In Harwalah (hBlend=1): elbow flexion stays cleanly right around 90° (-1.48 to -1.62 rad)!
  const armLFwdAmt = sL < 0 ? -sL : 0; // Left arm forward when sL < 0 (Right leg forward)
  const armRFwdAmt = sL > 0 ? sL : 0;  // Right arm forward when sL > 0 (Left leg forward)

  out.armL_sx = sL * armAmp + lerp(-0.02, 0.08, hBlend);
  out.armL_sy = lerp(0.02, -0.10, hBlend) - armLFwdAmt * lerp(0.05, 0.14, hBlend);
  out.armL_sz = armBaseSplay + lerp(0.0, 0.08, hBlend) + armLFwdAmt * 0.04;
  out.armL_ex = lerp(-0.24 - armLFwdAmt * 0.34 * ampScale * armScale, -1.48 - armLFwdAmt * 0.18, hBlend);
  out.armL_ez = lerp(0.0, -0.06, hBlend);
  out.wristL_rx = lerp(-0.04, -0.10, hBlend);
  out.wristL_ry = lerp(0.0, -0.12, hBlend);

  out.armR_sx = -sL * armAmp + lerp(-0.02, 0.08, hBlend);
  out.armR_sy = lerp(-0.02, 0.10, hBlend) + armRFwdAmt * lerp(0.05, 0.14, hBlend);
  out.armR_sz = -armBaseSplay - lerp(0.0, 0.08, hBlend) - armRFwdAmt * 0.04;
  out.armR_ex = lerp(-0.24 - armRFwdAmt * 0.34 * ampScale * armScale, -1.48 - armRFwdAmt * 0.18, hBlend);
  out.armR_ez = lerp(0.0, 0.06, hBlend);
  out.wristR_rx = lerp(-0.04, -0.10, hBlend);
  out.wristR_ry = lerp(0.0, 0.12, hBlend);

  out.shadowLocalZ = lerp(0.02, 0.05, hBlend);
  out.shadowScaleX = 0.78;
  out.shadowScaleZ = lerp(0.84 + doubleSupport * 0.14, 0.94 + doubleSupport * 0.24, hBlend);
  return out;
}

/**
 * Ground-snapped, anatomically articulated sitting postures (`cross_legged`,
 * `knees_bent`, `lean_rest`, `iftirash`) with subtle chest breathing and organic
 * idle/worship activity animations (rest, dua, tasbeeh, mushaf hold + periodic
 * right-hand page turning, rehal reading).
 *
 * Replaces ALL legacy puffy conical bell-skirt domes (`cSeatedLowerGeo`).
 */
export function computeSittingJoints(
  style: SitPostureStyle,
  activity: SitActivity,
  elapsed: number,
  phaseOffset = 0,
  opts: PostureOptions = {},
  out: UnifiedHumanJoints = createEmptyHumanJoints()
): UnifiedHumanJoints {
  resetHumanJoints(out);
  const isFemale = !!opts.isFemale;
  const v = opts.variant ?? 0;

  const t = elapsed + phaseOffset * 6.2831853;
  const breath = Math.sin(t * 1.45);
  const slowSway = Math.sin(t * 0.38 + v * 2.1);
  const idleGaze = Math.sin(t * 0.27 + v * 3.7);

  // ── 1. Lower Body & Trunk by Sit Style ────────────────────────────────────
  if (style === 'cross_legged') {
    // التربع — analytically solved exact horizontal thigh abduction + external rotation so
    // knees rest on carpet (y≈0.075–0.090m) and shins cross naturally with zero floor clipping!
    out.bodyY = -0.718;
    out.bodyZ = -0.02;
    out.pelvisRx = 0.04 + v * 0.015;
    out.pelvisRy = slowSway * 0.018;
    out.spineRx = 0.08 + breath * 0.010 + v * 0.02;
    out.spineRy = slowSway * 0.015;
    out.spineRz = slowSway * 0.012;

    // Left leg (+X): knee at (+0.388, 0.075, +0.240), foot tucked under right leg at (-0.072, 0.038, +0.161)
    out.legL_hx = -2.639;
    out.legL_hy = 0.685;
    out.legL_hz = 1.393;
    out.legL_cx = 2.596;
    out.legL_cy = 0;
    out.legL_fx = 0.48;
    out.legL_fz = -0.18;

    // Right leg (-X): knee at (-0.389, 0.090, +0.241), foot cleanly stacked above left ankle (+0.078, 0.099, +0.217)
    out.legR_hx = -3.003;
    out.legR_hy = -0.698;
    out.legR_hz = -1.588;
    out.legR_cx = 2.518;
    out.legR_cy = 0;
    out.legR_fx = 0.52;
    out.legR_fz = 0.18;

    out.shadowLocalZ = 0.09;
    out.shadowScaleX = 1.06;
    out.shadowScaleZ = 0.94;
  } else if (style === 'knees_bent') {
    // ثني الركبتين — seated on carpet with knees raised comfortably & soles flat on floor (y≈+0.008m)
    out.bodyY = -0.670;
    out.bodyZ = -0.06;
    out.pelvisRx = -0.08 + v * 0.02;
    out.spineRx = 0.18 + breath * 0.010;
    out.spineRy = slowSway * 0.018;
    out.spineRz = slowSway * 0.010;

    const splayZ = isFemale ? -0.04 : -0.09;
    out.legL_hx = -2.24;
    out.legL_hy = -0.06;
    out.legL_hz = splayZ;
    out.legL_cx = 1.98;
    out.legL_cy = 0;
    out.legL_fx = 0.34;
    out.legL_fz = -splayZ * 0.5;

    out.legR_hx = -2.24;
    out.legR_hy = 0.06;
    out.legR_hz = -splayZ;
    out.legR_cx = 1.98;
    out.legR_cy = 0;
    out.legR_fx = 0.34;
    out.legR_fz = splayZ * 0.5;

    out.shadowLocalZ = 0.12;
    out.shadowScaleX = 0.86;
    out.shadowScaleZ = 1.06;
  } else if (style === 'lean_rest') {
    // الاسترخاء والاتكاء — softly reclined torso (near pillar/wall) with relaxed semi-bent legs
    out.bodyY = -0.692;
    out.bodyZ = -0.08;
    out.pelvisRx = -0.22;
    out.spineRx = -0.06 + breath * 0.011;
    out.spineRy = slowSway * 0.020;
    out.spineRz = v * 0.03 + slowSway * 0.012;

    const splayZ = isFemale ? -0.05 : -0.10;
    out.legL_hx = -1.92;
    out.legL_hy = -0.06;
    out.legL_hz = splayZ;
    out.legL_cx = 1.48;
    out.legL_cy = 0;
    out.legL_fx = 0.64;
    out.legL_fz = -splayZ * 0.4;

    // Subtle natural asymmetry between legs in rest sitting
    out.legR_hx = -1.78;
    out.legR_hy = 0.08;
    out.legR_hz = -splayZ * 1.15;
    out.legR_cx = 1.18;
    out.legR_cy = 0;
    out.legR_fx = 0.78;
    out.legR_fz = splayZ * 0.4;

    out.shadowLocalZ = 0.16;
    out.shadowScaleX = 0.88;
    out.shadowScaleZ = 1.22;
  } else {
    // الافتراش — exact parity with UnifiedPrayerSystem Jalsa/Tashahhud sitting!
    out.bodyY = -0.588;
    out.bodyZ = -0.130;
    out.pelvisRx = 0.14;
    out.spineRx = 0.10 + breath * 0.008;
    out.spineRy = slowSway * 0.012;

    out.legL_hx = -1.16;
    out.legL_hy = 0.04;
    out.legL_hz = 0.04;
    out.legL_cx = 2.62;
    out.legL_cy = -0.35;
    out.legL_fx = 1.62;
    out.legL_fz = -0.18;

    out.legR_hx = -1.16;
    out.legR_hy = -0.04;
    out.legR_hz = -0.04;
    out.legR_cx = 2.77;
    out.legR_cy = 0.03;
    out.legR_fx = -0.40;
    out.legR_fz = 0.0;

    out.shadowLocalZ = -0.04;
    out.shadowScaleX = 0.86;
    out.shadowScaleZ = 0.94;
  }

  // ── 2. Upper Body, Head & Arms by Seated Activity ─────────────────────────
  const femIn = isFemale ? -0.05 : 0;

  if (activity === 'dua') {
    // Palms raised open in serene supplication at chest level
    const bob = Math.sin(t * 1.9) * 0.035;
    out.spineRx += 0.04;
    out.headRx = 0.18 + Math.sin(t * 0.95) * 0.04;
    out.headRy = slowSway * 0.04;

    out.armL_sx = -0.62 - bob;
    out.armL_sy = -0.24 - femIn;
    out.armL_sz = 0.18;
    out.armL_ex = -1.26 - bob * 0.6;
    out.armL_ey = 0.16;
    out.armL_ez = -0.12;
    out.wristL_rx = -0.34;
    out.wristL_ry = -0.56;
    out.wristL_rz = 0.18;

    out.armR_sx = -0.62 - bob;
    out.armR_sy = 0.24 + femIn;
    out.armR_sz = -0.18;
    out.armR_ex = -1.26 - bob * 0.6;
    out.armR_ey = -0.16;
    out.armR_ez = 0.12;
    out.wristR_rx = -0.34;
    out.wristR_ry = 0.56;
    out.wristR_rz = -0.18;
  } else if (activity === 'tasbeeh') {
    // Gentle rhythmic right-hand dhikr / bead counting over lap/knee
    const pulse = Math.sin(t * 3.1);
    const sway = Math.sin(t * 0.85) * 0.03;
    out.spineRx += 0.05 + sway * 0.4;
    out.headRx = 0.26 + Math.sin(t * 1.55) * 0.035;
    out.headRy = idleGaze * 0.05;

    // Left hand calm on left knee/thigh
    out.armL_sx = -0.36;
    out.armL_sy = -0.12;
    out.armL_sz = 0.14;
    out.armL_ex = -0.74;
    out.wristL_rx = 0.22;

    // Right hand raised slightly near lap counting dhikr
    out.armR_sx = -0.46 - pulse * 0.025;
    out.armR_sy = 0.28;
    out.armR_sz = -0.12;
    out.armR_ex = -1.12 - pulse * 0.045;
    out.wristR_rx = -0.18 + pulse * 0.08;
    out.wristR_ry = 0.38;
  } else if (activity === 'quran_hold') {
    // Both hands cradling open Mushaf with gentle recitation sway & periodic page turn
    const recite = Math.sin(t * 1.35) * 0.035;
    const scanX = Math.sin(t * 0.72) * 0.06;
    const turnCycle = (t * 0.085) % 1;
    const pageTurn = turnCycle > 0.88 ? Math.sin(((turnCycle - 0.88) / 0.12) * Math.PI) : 0;

    out.spineRx += 0.08 + recite * 0.6;
    out.headRx = 0.42 + recite;
    out.headRy = scanX;

    out.armL_sx = -0.52;
    out.armL_sy = -0.22 - femIn;
    out.armL_sz = 0.15;
    out.armL_ex = -1.24;
    out.armL_ey = 0.10;
    out.armL_ez = -0.08;
    out.wristL_rx = -0.20;
    out.wristL_ry = -0.42;
    out.wristL_rz = 0.12;

    out.armR_sx = -0.52 - pageTurn * 0.16;
    out.armR_sy = 0.22 + femIn + pageTurn * 0.22;
    out.armR_sz = -0.15;
    out.armR_ex = -1.24 - pageTurn * 0.18;
    out.armR_ey = -0.10;
    out.armR_ez = 0.08;
    out.wristR_rx = -0.20 - pageTurn * 0.22;
    out.wristR_ry = 0.42 - pageTurn * 0.35;
    out.wristR_rz = -0.12;
  } else if (activity === 'quran_rehal') {
    // Leaning slightly forward toward wooden Rehal stand with gentle page-turn sweep
    const recite = Math.sin(t * 1.25) * 0.04;
    const scanX = Math.sin(t * 0.68) * 0.07;
    const turnCycle = (t * 0.075) % 1;
    const pageTurn = turnCycle > 0.86 ? Math.sin(((turnCycle - 0.86) / 0.14) * Math.PI) : 0;

    out.spineRx += 0.20 + recite;
    out.headRx = 0.44 + recite * 0.8;
    out.headRy = scanX;

    out.armL_sx = -0.44;
    out.armL_sy = -0.16;
    out.armL_sz = 0.14;
    out.armL_ex = -0.92;
    out.wristL_rx = 0.14;
    out.wristL_ry = -0.22;

    out.armR_sx = -0.44 - pageTurn * 0.24;
    out.armR_sy = 0.16 + pageTurn * 0.32;
    out.armR_sz = -0.14;
    out.armR_ex = -0.92 - pageTurn * 0.14;
    out.wristR_rx = 0.14 - pageTurn * 0.28;
    out.wristR_ry = 0.22 - pageTurn * 0.42;
  } else {
    // Relaxed sitting rest — arm placement adapts naturally to leg geometry!
    out.headRx = style === 'lean_rest' ? 0.18 + breath * 0.018 : 0.10 + breath * 0.015;
    out.headRy = idleGaze * 0.14;
    out.headRz = slowSway * 0.03;

    if (style === 'knees_bent') {
      // Forearms draped casually across raised knees
      out.armL_sx = -0.58 + breath * 0.015;
      out.armL_sy = -0.06;
      out.armL_sz = 0.14;
      out.armL_ex = -0.78;
      out.armL_ey = 0.18;
      out.wristL_rx = 0.28;

      out.armR_sx = -0.58 + breath * 0.015;
      out.armR_sy = 0.06;
      out.armR_sz = -0.14;
      out.armR_ex = -0.78;
      out.armR_ey = -0.18;
      out.wristR_rx = 0.28;
    } else if (style === 'lean_rest') {
      // Hands planted softly back on carpet or resting over hips
      out.armL_sx = 0.34;
      out.armL_sz = 0.26;
      out.armL_ex = -0.22;
      out.wristL_rx = -0.82;

      out.armR_sx = -0.32 + breath * 0.015;
      out.armR_sy = 0.16;
      out.armR_sz = -0.14;
      out.armR_ex = -0.82;
      out.wristR_rx = 0.22;
    } else if (style === 'cross_legged') {
      // Hands resting naturally palms-down on knees
      out.armL_sx = -0.24 + breath * 0.012;
      out.armL_sy = 0.10;
      out.armL_sz = 0.22;
      out.armL_ex = -0.68;
      out.armL_ey = 0.08;
      out.wristL_rx = 0.32;

      out.armR_sx = -0.24 + breath * 0.012;
      out.armR_sy = -0.10;
      out.armR_sz = -0.22;
      out.armR_ex = -0.68;
      out.armR_ey = -0.08;
      out.wristR_rx = 0.32;
    } else {
      // Iftirash calm palms flat on thighs
      out.armL_sx = -0.28 + breath * 0.01;
      out.armL_sy = -0.08;
      out.armL_sz = 0.12;
      out.armL_ex = -0.62;
      out.wristL_rx = 0.36;

      out.armR_sx = -0.28 + breath * 0.01;
      out.armR_sy = 0.08;
      out.armR_sz = -0.12;
      out.armR_ex = -0.62;
      out.wristR_rx = 0.36;
    }
  }

  return out;
}

/**
 * Ground-snapped, anatomically articulated sleeping & lying-down rest postures:
 * - `right_side` (النوم على الشق الأيمن): Sunnah posture rolled smoothly onto right
 *   side (`bodyRx = -PI/2, bodyRy = -1.42`), knees softly bent & staggered so legs
 *   stack naturally, **right palm tucked directly beneath right cheek**, left arm
 *   relaxed along upper flank/hip, slow deep rhythmic sleep breathing.
 * - `supine` (التمدد على الظهر): relaxed rest on back (`bodyRx = -PI/2`), knees softly
 *   bent, head gently turned to one side, arms relaxed beside body or over stomach,
 *   slow deep breathing.
 */
export function computeSleepingJoints(
  style: SleepPostureStyle,
  elapsed: number,
  phaseOffset = 0,
  opts: PostureOptions = {},
  out: UnifiedHumanJoints = createEmptyHumanJoints()
): UnifiedHumanJoints {
  resetHumanJoints(out);
  const v = opts.variant ?? 0;

  const t = elapsed + phaseOffset * 6.2831853;
  // Very slow, calm deep breathing (~9–11 breaths/min during sleep)
  const breath = Math.sin(t * 1.02);
  const microShift = Math.sin(t * 0.19 + v * 2.5);

  // Offset root along +Z so lying body center (pelvis at local y=0.85 -> world z=-0.85)
  // stays centered right around (wx, wz) instead of shifting nearly a full meter backward!
  if (style === 'right_side') {
    // Sunnah right-side sleep:
    //   Rx(-PI/2) lays head toward -Z, feet toward +Z.
    //   Ry(-1.42) rolls body ~81° onto right (-X) flank so right shoulder (y≈0.039),
    //   right hip, right knee, and right palm sit naturally ON the carpet with zero clipping!
    out.bodyY = 0.245 + breath * 0.005;
    out.bodyZ = 0.72;
    out.bodyRx = -Math.PI * 0.5;
    out.bodyRy = -1.42 + microShift * 0.03;
    out.bodyRz = 0;

    // Gentle cozy spinal curl forward
    out.pelvisRx = 0.08;
    out.spineRx = 0.14 + breath * 0.018;
    out.spineRy = -0.05;
    out.spineRz = 0.04;

    // Head tilts very slightly down onto the cupped right palm beneath right cheek
    out.headRx = 0.10;
    out.headRy = -0.14;
    out.headRz = -0.10;

    // Legs softly bent (lower right leg curled gently on carpet, upper left leg resting naturally above)
    out.legR_hx = -0.46;
    out.legR_hy = -0.04;
    out.legR_hz = -0.02;
    out.legR_cx = 0.62;
    out.legR_fx = 0.24;

    out.legL_hx = -0.68 + microShift * 0.025;
    out.legL_hy = -0.08;
    out.legL_hz = -0.12; // adducts gently down to rest naturally beside lower right leg
    out.legL_cx = 0.88 + microShift * 0.025;
    out.legL_fx = 0.28;

    // RIGHT ARM (lower arm, side=-1): FK-solved so RIGHT PALM rests directly UNDER RIGHT CHEEK
    // (2.0 cm palm-to-cheek distance, elbow resting softly at y≈0.114m, zero floor penetration!)
    out.armR_sx = -1.60;
    out.armR_sy = 0.20;
    out.armR_sz = 0.20;
    out.armR_ex = -2.32;
    out.armR_ey = 0;
    out.armR_ez = 0.15;
    out.wristR_rx = 0.12;
    out.wristR_ry = 0.18;
    out.wristR_rz = -0.08;

    // LEFT ARM (upper arm, side=+1): draped peacefully over side/waist/upper thigh
    out.armL_sx = -0.22 + breath * 0.025;
    out.armL_sy = -0.20;
    out.armL_sz = -0.10 + breath * 0.016;
    out.armL_ex = -0.78 - breath * 0.02;
    out.armL_ey = 0.24;
    out.wristL_rx = 0.18;

    out.shadowLocalX = -0.05;
    out.shadowLocalZ = -0.08;
    out.shadowScaleX = 0.78;
    out.shadowScaleZ = 2.05;
  } else {
    // Supine rest on back (التمدد على الظهر):
    //   Back rests solidly on carpet (`bodyY = 0.125`), knees softly bent, head turned calmly to side.
    out.bodyY = 0.125 + breath * 0.004;
    out.bodyZ = 0.74;
    out.bodyRx = -Math.PI * 0.5;
    out.bodyRy = 0;
    out.bodyRz = 0;

    out.pelvisRx = 0.02;
    out.spineRx = -0.02 + breath * 0.014;
    out.headRx = 0.08;
    // Head gently tilted left or right based on variant
    const sideSign = v >= 0 ? 1 : -1;
    out.headRy = sideSign * (0.28 + Math.abs(v) * 0.18 + microShift * 0.04);
    out.headRz = sideSign * 0.08;

    // Softly bent relaxed knees & outward-rotated resting feet
    const kneeRelax = 0.32 + Math.abs(v) * 0.16;
    out.legL_hx = -kneeRelax * 0.58;
    out.legL_hy = 0.10;
    out.legL_hz = 0.07;
    out.legL_cx = kneeRelax;
    out.legL_fx = 0.34;
    out.legL_fz = -0.06;

    out.legR_hx = -kneeRelax * 0.48;
    out.legR_hy = -0.12;
    out.legR_hz = -0.08;
    out.legR_cx = kneeRelax * 0.84;
    out.legR_fx = 0.38;
    out.legR_fz = 0.06;

    if (opts.supineHandsOnBelly) {
      // Relaxed arms folded loosely over abdomen/stomach rising softly with breathing
      out.armL_sx = -0.16 - breath * 0.02;
      out.armL_sy = -0.18;
      out.armL_sz = 0.24;
      out.armL_ex = -1.24 - breath * 0.025;
      out.armL_ey = -0.25;
      out.armL_ez = -0.48;
      out.wristL_rx = 0.16;

      out.armR_sx = -0.14 - breath * 0.02;
      out.armR_sy = 0.18;
      out.armR_sz = -0.24;
      out.armR_ex = -1.16 - breath * 0.025;
      out.armR_ey = 0.25;
      out.armR_ez = 0.48;
      out.wristR_rx = 0.16;
    } else {
      // Relaxed arms resting softly beside torso on carpet
      out.armL_sx = 0.02;
      out.armL_sz = 0.22 + breath * 0.012;
      out.armL_ex = -0.24;
      out.armL_ez = -0.06;
      out.wristL_ry = -0.18;

      out.armR_sx = 0.04;
      out.armR_sz = -0.24 - breath * 0.012;
      out.armR_ex = -0.28;
      out.armR_ez = 0.06;
      out.wristR_ry = 0.18;
    }

    out.shadowLocalX = 0;
    out.shadowLocalZ = -0.10;
    out.shadowScaleX = 0.90;
    out.shadowScaleZ = 2.18;
  }

  return out;
}

// Reusable scratch buffers for multi-stage lie-down transition (zero GC!)
const _tStageA = createEmptyHumanJoints();
const _tStageB = createEmptyHumanJoints();

/**
 * Smooth 4-stage biomechanical stand -> sit -> brace hand -> lower torso -> lie down
 * transition (`progress01 = 0` upright standing idle, `progress01 = 1` settled sleeping).
 * Also works cleanly in reverse (`1 -> 0`) for waking & rising naturally!
 */
export function computeLieDownTransitionJoints(
  progress01: number,
  style: SleepPostureStyle,
  elapsed: number,
  phaseOffset = 0,
  opts: PostureOptions = {},
  out: UnifiedHumanJoints = createEmptyHumanJoints()
): UnifiedHumanJoints {
  const p = clamp01(progress01);
  if (p <= 0.001) {
    return computeIdleJoints(elapsed, phaseOffset, opts, out);
  }
  if (p >= 0.999) {
    return computeSleepingJoints(style, elapsed, phaseOffset, opts, out);
  }

  // Stage 1 (0.00 -> 0.34): Stand -> Knees-bent crouch lowering smoothly toward carpet
  // Stage 2 (0.34 -> 0.62): Seated knees-bent -> Bracing right hand on carpet & leaning sideways/back
  // Stage 3 (0.62 -> 1.00): Lowering shoulder/torso onto carpet & curling/extending legs into target sleep
  if (p < 0.34) {
    const u = smoothstep01(p / 0.34);
    computeIdleJoints(elapsed, phaseOffset, opts, _tStageA);
    computeSittingJoints('knees_bent', 'rest', elapsed, phaseOffset, opts, _tStageB);
    blendHumanJoints(_tStageA, _tStageB, u, out);
    // Natural forward trunk counterbalance & knee-arc lift so feet stay grounded during squat descent
    const mid = 4 * u * (1 - u);
    out.bodyY += mid * 0.20;
    out.pelvisRx += mid * 0.26;
    out.spineRx += mid * 0.16;
    return out;
  }

  if (p < 0.62) {
    const u = smoothstep01((p - 0.34) / 0.28);
    computeSittingJoints('knees_bent', 'rest', elapsed, phaseOffset, opts, _tStageA);
    computeSittingJoints('lean_rest', 'rest', elapsed, phaseOffset, opts, _tStageB);
    // Brace right hand onto carpet on the right side for authentic sit-to-lie support
    _tStageB.bodyY = -0.66;
    _tStageB.bodyZ = 0.24;
    _tStageB.bodyRx = -0.58;
    _tStageB.bodyRy = style === 'right_side' ? -0.68 : 0;
    _tStageB.armR_sx = 0.26;
    _tStageB.armR_sz = -0.64;
    _tStageB.armR_ex = -0.42;
    _tStageB.wristR_rx = -0.68;
    _tStageB.armL_sx = -0.35;
    _tStageB.armL_sz = 0.22;
    _tStageB.armL_ex = -0.78;
    return blendHumanJoints(_tStageA, _tStageB, u, out);
  }

  const u = smoothstep01((p - 0.62) / 0.38);
  computeSittingJoints('lean_rest', 'rest', elapsed, phaseOffset, opts, _tStageA);
  _tStageA.bodyY = -0.66;
  _tStageA.bodyZ = 0.24;
  _tStageA.bodyRx = -0.58;
  _tStageA.bodyRy = style === 'right_side' ? -0.68 : 0;
  _tStageA.armR_sx = 0.26;
  _tStageA.armR_sz = -0.64;
  _tStageA.armR_ex = -0.42;
  _tStageA.wristR_rx = -0.68;
  _tStageA.armL_sx = -0.35;
  _tStageA.armL_sz = 0.22;
  _tStageA.armL_ex = -0.78;
  computeSleepingJoints(style, elapsed, phaseOffset, opts, _tStageB);
  return blendHumanJoints(_tStageA, _tStageB, u, out);
}
