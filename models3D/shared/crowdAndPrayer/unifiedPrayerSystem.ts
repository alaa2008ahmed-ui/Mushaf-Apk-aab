// ============================================================================
// UnifiedPrayerSystem — Authentic Prophetic Sunnah 3D Prayer Animation Engine
// ============================================================================
// Single centralized kinematics & phase evaluator shared across all 4 scenes:
//   1. Masjid al-Haram (المسجد الحرام)
//   2. Al-Masjid an-Nabawi (المسجد النبوي)
//   3. Umrah Tour Model (مجسم العمرة)
//   4. Hajj Tour Model — Haram & Mashair (مجسم الحج)
//
// Applied identically to both the hierarchical HeroCharacterRig (with articulated
// wrists, Iftirash feet, and raised right index finger / Sababah) and all
// surrounding InstancedMesh praying worshippers (zero per-frame allocations).
// ============================================================================

export type PrayerRakahCount = 2 | 3 | 4;

export type PrayerSyncMode = 'individual' | 'congregational';

export type PrayerRukn =
  | 'takbir'
  | 'qiyam'
  | 'raf_ruku'
  | 'ruku'
  | 'itidal'
  | 'descent_sujood'
  | 'sujood_1'
  | 'jalsa'
  | 'sujood_2'
  | 'rise_qiyam'
  | 'tashahhud_mid'
  | 'tashahhud_final'
  | 'tasleem_right'
  | 'tasleem_left'
  | 'stand_up';

/**
 * Superset of the legacy `SalahCyclePose` shape so all existing callers stay
 * binary/type compatible while unlocking exact Sunnah sub-states.
 */
export interface UnifiedSalahPose {
  /** Hands raised to shoulder/ear level with palms facing Qiblah (0..1) */
  takbirRaise: number;
  /** Right hand folded over left wrist/forearm on the chest (0..1) */
  qiyamFold: number;
  /** Upright standing recovery after Ruku before descending (0..1) */
  itidalAmt: number;
  /** Horizontal 90-degree bowing from hip & spine (0..1) */
  rukuAmt: number;
  /** Grounded kneeling envelope (covers Sujood, Jalsa, Tashahhud, Tasleem) (0..1) */
  kneelAmt: number;
  /** Prostration on 7 limbs — forehead/nose, palms, knees, bent toes (0..1) */
  sujoodAmt: number;
  /** Upright Iftirash sitting (Jalsa between sujoods & Tashahhud) (0..1) */
  julusSitAmt: number;
  /** Active Tashahhud sitting (middle or final) (0..1) */
  tashahhudAmt: number;
  /** Raised right index finger (Sababah) weight during Tashahhud (0..1) */
  indexFingerPoint: number;
  /** Subtle gentle Sunnah oscillation of the right index finger (-1..1) */
  indexFingerOsc: number;
  /** Wide head & neck Tasleem yaw in radians (-1.40 = right ~80°, +1.40 = left ~80°) */
  tasleemYaw: number;
  /** 1-based current rak'ah index (1..rakahs) */
  rakahIndex: number;
  /** Semantic active rukn name for UI banners / diagnostics */
  rukn: PrayerRukn;
}

export interface UnifiedHeroPrayerOptions {
  isFemale?: boolean;
  isChild?: boolean;
  /** Gentle chest breathing scalar (e.g. Math.sin(elapsed * 2.1)) */
  breathe?: number;
}

/**
 * Complete hierarchical bone target channels for `HeroCharacterRig`.
 * Reused across frames to avoid GC spikes.
 */
export interface UnifiedHeroPrayerJoints {
  bodyY: number;
  bodyZ: number;
  bodyRx: number;
  pelvisRx: number;
  pelvisRy: number;
  spineRx: number;
  headRx: number;
  headRy: number;
  // Legs (L = +X side=+1, R = -X side=-1)
  legL_hx: number;
  legL_hy: number;
  legL_hz: number;
  legL_cx: number;
  legL_cy: number;
  legL_fx: number;
  legL_fz: number;
  legR_hx: number;
  legR_hy: number;
  legR_hz: number;
  legR_cx: number;
  legR_cy: number;
  legR_fx: number;
  legR_fz: number;
  // Arms & wrists
  armL_sx: number;
  armL_sy: number;
  armL_sz: number;
  armL_ex: number;
  armL_ey: number;
  armL_ez: number;
  wristL_rx: number;
  wristL_ry: number;
  wristL_rz: number;
  armR_sx: number;
  armR_sy: number;
  armR_sz: number;
  armR_ex: number;
  armR_ey: number;
  armR_ez: number;
  wristR_rx: number;
  wristR_ry: number;
  wristR_rz: number;
  // Articulated right index finger (Sababah) during Tashahhud
  tashahhudFingerAmt: number;
  tashahhudFingerPitch: number;
}

export interface UnifiedCrowdPrayerOptions {
  /** Base horizontal shoulder half-width when standing (default 0.19) */
  shoulderX?: number;
  /** Base horizontal shoulder half-width when kneeling/sitting (default 0.19) */
  seatedArmX?: number;
  /** Whether worshipper is female (adds tiny head/hijab forward offset & narrower poise) */
  isFemale?: boolean;
  /** Gentle chest breathing offset (e.g. Math.sin(t * 2.2 + phase * 10) * 0.015) */
  breathe?: number;
  /** Kneel threshold separating standing lower-body meshes from seated lower mesh (default 0.45) */
  kneelThreshold?: number;
  /** Optional smooth crouch/lift transition across the kneelThreshold (default true) */
  smoothTransition?: boolean;
}

/**
 * Pre-computed local rig transforms for `InstancedMesh` crowd worshippers
 * (Haram, Umrah, Nabawi, Al-Rawdah rotators, and Hajj Mashair scenes).
 * Matches exact shared geometry pivots (`cTorsoGeo`, `cHeadGeo`, `cKhimarGeo`,
 * `cArmGeo` hanging along -Y ~0.46m, and `cSeatedLowerGeo` resting on y = 0).
 */
export interface UnifiedCrowdPrayerFrame {
  /** True when kneeling/sitting/sujood (`cSeatedLowerGeo` active); false when standing/ruku */
  isKneeling: boolean;
  /** Standing transition crouch blend (0 = full stand, 1 = touching threshold) */
  standBlend: number;
  /** Kneeling transition lift blend (0 = grounded sit/sujood, 1 = lifting toward threshold) */
  liftT: number;
  /** Ground contact shadow local Z offset and Z scale */
  shadowZ: number;
  shadowScaleX: number;
  shadowScaleZ: number;
  /** Standing hip/leg/garment placement */
  hipBackZ: number;
  hipTargetY: number;
  hipGarmentY: number;
  hipGarmentZ: number;
  legRx: number;
  legScaleY: number;
  garmentScaleY: number;
  /** Seated lower body (`cSeatedLowerGeo`) local Z and Y scale (always flush at y = 0) */
  hipY: number;
  hipZ: number;
  lowerScaleY: number;
  /** Torso center local Y, Z, and forward pitch (+Rx bends forward toward +Z) */
  torsoDist: number;
  torsoY: number;
  torsoZ: number;
  torsoRx: number;
  /** Head/neck pivot local Y, Z, pitch (+Rx down), and yaw (-Ry right, +Ry left) */
  neckDist: number;
  headY: number;
  headZ: number;
  headRx: number;
  headRy: number;
  /** Female khimar drape local Y, Z, pitch, and yaw */
  khimarY: number;
  khimarZ: number;
  khimarRx: number;
  khimarRy: number;
  /** Shoulder anchor along torso */
  shDist: number;
  /** Left arm local pos, XYZ Euler rotation, and Y scale (side = +1, +X) */
  armLX: number;
  armLY: number;
  armLZ: number;
  armLRx: number;
  armLRy: number;
  armLRz: number;
  armLScaleY: number;
  /** Right arm local pos, XYZ Euler rotation, and Y scale (side = -1, -X) */
  armRX: number;
  armRY: number;
  armRZ: number;
  armRRx: number;
  armRRy: number;
  armRRz: number;
  armRScaleY: number;
}

// ============================================================================
// Math helpers (zero allocation, C2-smooth quintic/hermite transitions)
// ============================================================================

/** Smoothstep clamped to [0, 1] with zero velocity at endpoints. */
function ss(a: number, b: number, x: number): number {
  if (x <= a) return 0;
  if (x >= b) return 1;
  const t = (x - a) / (b - a);
  return t * t * (3 - 2 * t);
}

/** Quintic smootherstep for ultra-fluid anatomical transitions. */
function ssq(a: number, b: number, x: number): number {
  if (x <= a) return 0;
  if (x >= b) return 1;
  const t = (x - a) / (b - a);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** Smooth trapezoidal pulse: rises [a..b], holds 1 [b..c], falls [c..d]. */
function pulse(a: number, b: number, c: number, d: number, x: number): number {
  if (x <= a || x >= d) return 0;
  if (x < b) return ssq(a, b, x);
  if (x <= c) return 1;
  return 1 - ssq(c, d, x);
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Maximum Tasleem head & neck rotation (~80° each side so cheeks are visible). */
export const TASLEEM_MAX_YAW_RAD = 1.40; // ~80.2 degrees

export function createEmptySalahPose(): UnifiedSalahPose {
  return {
    takbirRaise: 0,
    qiyamFold: 0,
    itidalAmt: 0,
    rukuAmt: 0,
    kneelAmt: 0,
    sujoodAmt: 0,
    julusSitAmt: 0,
    tashahhudAmt: 0,
    indexFingerPoint: 0,
    indexFingerOsc: 0,
    tasleemYaw: 0,
    rakahIndex: 1,
    rukn: 'qiyam',
  };
}

export function createEmptyHeroPrayerJoints(): UnifiedHeroPrayerJoints {
  return {
    bodyY: 0,
    bodyZ: 0,
    bodyRx: 0,
    pelvisRx: 0,
    pelvisRy: 0,
    spineRx: 0,
    headRx: 0,
    headRy: 0,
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
  };
}

export function createEmptyCrowdPrayerFrame(): UnifiedCrowdPrayerFrame {
  return {
    isKneeling: false,
    standBlend: 0,
    liftT: 0,
    shadowZ: 0,
    shadowScaleX: 0.76,
    shadowScaleZ: 0.80,
    hipBackZ: 0,
    hipTargetY: 0.85,
    hipGarmentY: 0,
    hipGarmentZ: 0,
    legRx: 0,
    legScaleY: 1,
    garmentScaleY: 1,
    hipY: 0.28,
    hipZ: 0,
    lowerScaleY: 1,
    torsoDist: 0.23,
    torsoY: 1.14,
    torsoZ: 0,
    torsoRx: 0,
    neckDist: 0.48,
    headY: 1.555,
    headZ: 0,
    headRx: 0.16,
    headRy: 0,
    khimarY: 1.325,
    khimarZ: 0,
    khimarRx: 0,
    khimarRy: 0,
    shDist: 0.425,
    armLX: 0.19,
    armLY: 1.335,
    armLZ: 0,
    armLRx: 0,
    armLRy: 0,
    armLRz: 0.06,
    armLScaleY: 1,
    armRX: -0.19,
    armRY: 1.335,
    armRZ: 0,
    armRRx: 0,
    armRRy: 0,
    armRRz: -0.06,
    armRScaleY: 1,
  };
}

/**
 * Computes normalized [0, 1) prayer phase for a crowd worshipper.
 * In `'congregational'` mode all worshippers follow the same Imam clock with
 * tiny natural human reaction micro-lag (~±0.14s) so the row feels alive yet united.
 */
export function computeCrowdPrayerPhase(
  simTime: number,
  seedPhase: number,
  durationSec: number,
  syncMode: PrayerSyncMode = 'individual',
): number {
  const safeDur = durationSec > 1 ? durationSec : 40;
  if (syncMode === 'congregational') {
    // Tiny ±0.16s natural human follow-the-imam variation derived deterministically from seedPhase
    const microOffset = (Math.sin(seedPhase * 47.31) * 0.16) / safeDur;
    const raw = (simTime / safeDur + microOffset) % 1;
    return raw < 0 ? raw + 1 : raw;
  }
  const raw = (simTime / safeDur + seedPhase) % 1;
  return raw < 0 ? raw + 1 : raw;
}

// ============================================================================
// Core Unified Salah Phase Evaluator (2, 3, and 4 Rak'ahs)
// ============================================================================
// IMPORTANT TIMING INVARIANTS:
//   - For 2-Rak'ah mode, phase windows stay synchronized with `MasjidHaram3DViewer`
//     live Maqam Ibrahim banners:
//       0.000..0.088 : Takbiratul Ihram & opening
//       0.088..0.185 : Qiyam 1 (Al-Fatihah + Al-Kafirun)
//       0.185..0.275 : Ruku 1 & I'tidal 1
//       0.275..0.510 : Sujood 1a / Jalsa / Sujood 1b / Rise
//       0.510..0.635 : Qiyam 2 (Al-Fatihah + Al-Ikhlas)
//       0.635..0.715 : Ruku 2 & I'tidal 2
//       0.715..0.915 : Sujood 2a / Jalsa / Sujood 2b
//       0.915..1.000 : Final Tashahhud + Wide Tasleem (R then L) + Stand Up
//   - For ALL rak'ah counts (2, 3, 4), Final Tasleem completes by p = 0.967 so
//     viewers that clamp at p = 0.9695 to transition into seated dhikr land
//     cleanly in upright Iftirash right after the left Tasleem (zero snap!).
//   - Middle Tashahhud (in 3 & 4 rak'ah prayers) raises the right index finger
//     with ZERO Tasleem, then rises with Sunnah Raf' al-Yadayn into Rak'ah 3.
// ============================================================================

function evalStandardRakah(
  u: number,
  isFirstRakah: boolean,
  endsWithStaySeated: boolean,
  hasOpeningRafOnRise: boolean,
  out: UnifiedSalahPose,
): void {
  // u in [0, 1] inside a single rak'ah sub-window
  const takbirOpen = isFirstRakah
    ? pulse(0.008, 0.036, 0.095, 0.132, u)
    : hasOpeningRafOnRise
      ? pulse(0.000, 0.025, 0.068, 0.105, u)
      : 0;

  const qiyamStart = isFirstRakah ? 0.105 : hasOpeningRafOnRise ? 0.082 : 0.008;
  const qiyamPeak = isFirstRakah ? 0.145 : hasOpeningRafOnRise ? 0.118 : 0.048;
  const qiyamFold = pulse(qiyamStart, qiyamPeak, 0.305, 0.336, u);

  // Sunnah Raf' al-Yadayn before Ruku
  const rafBeforeRuku = pulse(0.312, 0.334, 0.354, 0.374, u);
  // Horizontal 90° Ruku
  const rukuAmt = pulse(0.358, 0.398, 0.466, 0.506, u);
  // I'tidal rising from Ruku (with Sunnah Raf' al-Yadayn)
  const rafAfterRuku = pulse(0.492, 0.514, 0.538, 0.562, u);
  const itidalAmt = pulse(0.488, 0.516, 0.560, 0.588, u);

  // Kneeling envelope
  const kneelRise = ssq(0.568, 0.625, u);
  const kneelAmt = endsWithStaySeated ? kneelRise : kneelRise * (1 - ssq(0.935, 0.996, u));

  // Two prostrations + Iftirash Jalsa between them
  const sujood1 = pulse(0.618, 0.660, 0.735, 0.775, u);
  const sujood2 = pulse(0.808, 0.848, 0.916, 0.952, u);
  const sujoodAmt = Math.max(sujood1, sujood2);

  out.takbirRaise = Math.max(out.takbirRaise, takbirOpen, rafBeforeRuku * 0.92, rafAfterRuku * 0.88);
  out.qiyamFold = Math.max(out.qiyamFold, qiyamFold);
  out.rukuAmt = Math.max(out.rukuAmt, rukuAmt);
  out.itidalAmt = Math.max(out.itidalAmt, itidalAmt);
  out.kneelAmt = Math.max(out.kneelAmt, kneelAmt);
  out.sujoodAmt = Math.max(out.sujoodAmt, sujoodAmt);
}

/**
 * Evaluates Final Tashahhud + Wide Tasleem (Right -80°, then Left +80°) + Stand Up.
 * Designed for p in [tStart, 1.0], finishing both Tasleems by p = 0.967.
 */
function evalFinalTashahhudAndTasleem(
  p: number,
  tStart: number,
  tTasleemStart: number,
  out: UnifiedSalahPose,
): void {
  if (p < tStart) return;
  // Keep seated cleanly until 0.970, then smooth stand up 0.970..0.998
  const standDown = 1 - ssq(0.970, 0.998, p);
  out.kneelAmt = Math.max(out.kneelAmt, standDown);

  // Tashahhud posture active right after final Sujood until Tasleem finishes
  const tash = pulse(tStart - 0.008, tStart + 0.014, 0.966, 0.976, p);
  out.tashahhudAmt = Math.max(out.tashahhudAmt, tash);

  // Right index finger (Sababah) raised throughout Tashahhud, relaxing during Tasleem
  const finger = pulse(tStart + 0.004, tStart + 0.018, tTasleemStart - 0.002, tTasleemStart + 0.008, p);
  out.indexFingerPoint = Math.max(out.indexFingerPoint, finger);

  // Wide Tasleem Right (-1.40 rad ≈ -80°), crisp hold, center, Wide Tasleem Left (+1.40 rad ≈ +80°), crisp hold, center
  // Always finishes cleanly at p = 0.967 (before the 0.9695 dhikr clamp!)
  const span = 0.967 - tTasleemStart;
  const rA = tTasleemStart;
  const rB = tTasleemStart + span * 0.16;
  const rC = tTasleemStart + span * 0.33;
  const rD = tTasleemStart + span * 0.47;

  const lA = tTasleemStart + span * 0.53;
  const lB = tTasleemStart + span * 0.69;
  const lC = tTasleemStart + span * 0.86;
  const lD = 0.967;

  const rightTurn = pulse(rA, rB, rC, rD, p);
  const leftTurn = pulse(lA, lB, lC, lD, p);
  out.tasleemYaw = (leftTurn - rightTurn) * TASLEEM_MAX_YAW_RAD;
}

/**
 * Evaluates the full authentic Sunnah prayer cycle at normalized phase `rawPhase`.
 * Supports 2-Rak'ah, 3-Rak'ah (Maghrib), and 4-Rak'ah (Dhuhr/Asr/Isha) prayers.
 */
export function evaluateUnifiedSalahCycle(
  rawPhase: number,
  rakahs: PrayerRakahCount = 2,
  out: UnifiedSalahPose = createEmptySalahPose(),
  oscTime?: number,
): UnifiedSalahPose {
  const p = ((rawPhase % 1) + 1) % 1;

  out.takbirRaise = 0;
  out.qiyamFold = 0;
  out.itidalAmt = 0;
  out.rukuAmt = 0;
  out.kneelAmt = 0;
  out.sujoodAmt = 0;
  out.julusSitAmt = 0;
  out.tashahhudAmt = 0;
  out.indexFingerPoint = 0;
  out.indexFingerOsc = 0;
  out.tasleemYaw = 0;
  out.rakahIndex = 1;
  out.rukn = 'qiyam';

  if (rakahs === 2) {
    // ── 2-RAK'AH SUNNAH CYCLE (Exact alignment with Maqam Ibrahim banners) ──
    const takbirOpen = pulse(0.005, 0.022, 0.056, 0.076, p);
    const qiyam1 = pulse(0.062, 0.086, 0.166, 0.184, p);
    const rafRuku1 = pulse(0.168, 0.180, 0.192, 0.204, p);
    const ruku1 = pulse(0.188, 0.210, 0.242, 0.262, p);
    const rafItidal1 = pulse(0.252, 0.264, 0.276, 0.288, p);
    const itidal1 = pulse(0.250, 0.266, 0.284, 0.300, p);

    const kneel1 = pulse(0.282, 0.312, 0.478, 0.512, p);
    const sujood1a = pulse(0.312, 0.336, 0.376, 0.398, p);
    const sujood1b = pulse(0.412, 0.436, 0.470, 0.488, p);

    const qiyam2 = pulse(0.504, 0.526, 0.616, 0.634, p);
    const rafRuku2 = pulse(0.618, 0.630, 0.642, 0.654, p);
    const ruku2 = pulse(0.638, 0.658, 0.688, 0.706, p);
    const rafItidal2 = pulse(0.696, 0.708, 0.718, 0.730, p);
    const itidal2 = pulse(0.694, 0.708, 0.724, 0.738, p);

    const kneel2 = pulse(0.724, 0.752, 0.970, 0.998, p);
    const sujood2a = pulse(0.752, 0.774, 0.808, 0.826, p);
    const sujood2b = pulse(0.840, 0.860, 0.888, 0.904, p);

    out.takbirRaise = Math.max(
      takbirOpen,
      rafRuku1 * 0.92,
      rafItidal1 * 0.88,
      rafRuku2 * 0.92,
      rafItidal2 * 0.88,
    );
    out.qiyamFold = Math.max(qiyam1, qiyam2);
    out.rukuAmt = Math.max(ruku1, ruku2);
    out.itidalAmt = Math.max(itidal1, itidal2);
    out.kneelAmt = Math.max(kneel1, kneel2);
    out.sujoodAmt = Math.max(sujood1a, sujood1b, sujood2a, sujood2b);

    // Final Tashahhud (0.900..0.967) + Wide Tasleem Right & Left (0.926..0.967)
    evalFinalTashahhudAndTasleem(p, 0.900, 0.926, out);
    out.rakahIndex = p < 0.505 ? 1 : 2;
  } else if (rakahs === 3) {
    // ── 3-RAK'AH CYCLE (Maghrib: R1 -> R2 -> Middle Tashahhud -> Rise -> R3 -> Final Tashahhud + Tasleem) ──
    if (p < 0.295) {
      evalStandardRakah(p / 0.295, true, false, false, out);
      out.rakahIndex = 1;
    } else if (p < 0.575) {
      evalStandardRakah((p - 0.295) / 0.280, false, true, false, out);
      out.rakahIndex = 2;
    } else if (p < 0.650) {
      // Middle Tashahhud (NO Tasleem!) then smooth rise
      const riseOut = 1 - ssq(0.625, 0.650, p);
      out.kneelAmt = riseOut;
      out.tashahhudAmt = pulse(0.568, 0.584, 0.622, 0.634, p);
      out.indexFingerPoint = pulse(0.578, 0.592, 0.618, 0.628, p);
      out.rakahIndex = 2;
    } else if (p < 0.892) {
      // Rak'ah 3 starts with Sunnah Raf' al-Yadayn upon rising from Middle Tashahhud
      evalStandardRakah((p - 0.650) / 0.242, false, true, true, out);
      out.rakahIndex = 3;
    } else {
      evalFinalTashahhudAndTasleem(p, 0.892, 0.924, out);
      out.rakahIndex = 3;
    }
    // Smooth handoff right at boundary of R2 -> Mid Tashahhud
    if (p >= 0.560 && p <= 0.585) {
      out.kneelAmt = Math.max(out.kneelAmt, 1);
      out.tashahhudAmt = Math.max(out.tashahhudAmt, ss(0.566, 0.582, p));
    }
    // Smooth handoff R3 -> Final Tashahhud
    if (p >= 0.880 && p <= 0.900) {
      out.kneelAmt = Math.max(out.kneelAmt, 1);
      out.tashahhudAmt = Math.max(out.tashahhudAmt, ss(0.886, 0.898, p));
    }
  } else {
    // ── 4-RAK'AH CYCLE (Dhuhr/Asr/Isha: R1 -> R2 -> Middle Tashahhud -> Rise + Raf' -> R3 -> R4 -> Final Tashahhud + Tasleem) ──
    if (p < 0.224) {
      evalStandardRakah(p / 0.224, true, false, false, out);
      out.rakahIndex = 1;
    } else if (p < 0.436) {
      evalStandardRakah((p - 0.224) / 0.212, false, true, false, out);
      out.rakahIndex = 2;
    } else if (p < 0.506) {
      // Middle Tashahhud (with raised right index finger, ZERO Tasleem!) then rise
      const riseOut = 1 - ssq(0.484, 0.506, p);
      out.kneelAmt = riseOut;
      out.tashahhudAmt = pulse(0.430, 0.444, 0.480, 0.492, p);
      out.indexFingerPoint = pulse(0.440, 0.452, 0.476, 0.486, p);
      out.rakahIndex = 2;
    } else if (p < 0.706) {
      // Rak'ah 3 starts with Sunnah Raf' al-Yadayn upon rising from Middle Tashahhud
      evalStandardRakah((p - 0.506) / 0.200, false, false, true, out);
      out.rakahIndex = 3;
    } else if (p < 0.894) {
      evalStandardRakah((p - 0.706) / 0.188, false, true, false, out);
      out.rakahIndex = 4;
    } else {
      evalFinalTashahhudAndTasleem(p, 0.894, 0.926, out);
      out.rakahIndex = 4;
    }
    // Seamless seated bridge R2 -> Middle Tashahhud
    if (p >= 0.426 && p <= 0.445) {
      out.kneelAmt = Math.max(out.kneelAmt, 1);
      out.tashahhudAmt = Math.max(out.tashahhudAmt, ss(0.430, 0.444, p));
    }
    // Seamless seated bridge R4 -> Final Tashahhud
    if (p >= 0.884 && p <= 0.902) {
      out.kneelAmt = Math.max(out.kneelAmt, 1);
      out.tashahhudAmt = Math.max(out.tashahhudAmt, ss(0.888, 0.900, p));
    }
  }

  // Upright Iftirash sitting is whenever kneeling and NOT down in sujood
  out.julusSitAmt = clamp01(out.kneelAmt * (1 - out.sujoodAmt));

  // Subtle dignified Sunnah right index finger oscillation during Tashahhud
  if (out.indexFingerPoint > 0.01) {
    const tOsc = oscTime !== undefined ? oscTime * 3.4 : p * (rakahs === 4 ? 140 : 85);
    out.indexFingerOsc = Math.sin(tOsc) * out.indexFingerPoint;
  } else {
    out.indexFingerOsc = 0;
  }

  // Classify semantic rukn for UI feedback & diagnostics
  if (p >= 0.970) {
    out.rukn = 'stand_up';
  } else if (out.tasleemYaw < -0.12) {
    out.rukn = 'tasleem_right';
  } else if (out.tasleemYaw > 0.12) {
    out.rukn = 'tasleem_left';
  } else if (out.tashahhudAmt > 0.35) {
    out.rukn = out.rakahIndex >= rakahs ? 'tashahhud_final' : 'tashahhud_mid';
  } else if (out.sujoodAmt > 0.45) {
    out.rukn = (p > 0.40 && p < 0.50) || p > 0.83 ? 'sujood_2' : 'sujood_1';
  } else if (out.julusSitAmt > 0.55) {
    out.rukn = 'jalsa';
  } else if (out.kneelAmt > 0.15) {
    out.rukn = out.sujoodAmt > 0.05 ? 'descent_sujood' : 'rise_qiyam';
  } else if (out.rukuAmt > 0.35) {
    out.rukn = 'ruku';
  } else if (out.itidalAmt > 0.35) {
    out.rukn = 'itidal';
  } else if (out.takbirRaise > 0.35) {
    out.rukn = p < 0.10 ? 'takbir' : 'raf_ruku';
  } else {
    out.rukn = 'qiyam';
  }

  return out;
}

// ============================================================================
// Hierarchical Hero Rig Prayer Kinematics Solver
// ============================================================================
// Coordinate convention (`HeroCharacterRig` in `haramCharacters3D.ts`):
//   Forward (Qiblah): +Z | Up: +Y | Left (side=+1): +X | Right (side=-1): -X
//   Euler order: 'XYZ' (R = Rx * Ry * Rz)
//   - +Rx pitches +Y (torso/head) forward toward +Z; +Rx pitches head gaze DOWN
//   - -Rx lifts -Y (arm/thigh) forward/up toward +Z
//   - +Rx flexes -Y calf backward (anatomical knee bend)
//   - -Ry turns head RIGHT (-X), +Ry turns head LEFT (+X)
//   - Left hand inner palm local normal = (-1, 0, 0); Right = (+1, 0, 0)
//   - Hand local fingers point along -Y; thumb is on +Z radial edge
//
// Joint contact invariants (verified by Three.js forward-kinematics test):
//   - Takbir   : Palms at shoulder/ear height (y≈1.42..1.50), facing +Z Qiblah
//   - Qiyam    : Right palm rests cleanly OVER back of Left wrist/hand on chest
//   - Ruku     : Horizontal flat back (~90°), straight neck, hands gripping knees
//   - Sujood   : Forehead & nose touch y≈0, palms flat on floor beside shoulders
//                (fingers +Z), elbows raised & flared off ground, knees & toes on y≈0
//   - Iftirash : Knees grounded, left foot flattened horizontally under seat,
//                right foot upright (nasb) on bent toes, upright torso, left palm
//                on left thigh, right hand on right thigh (+ raised index finger)
//   - Tasleem  : Wide -80° RIGHT then +80° LEFT head/neck turn (only after final)
// ============================================================================

export function computeUnifiedHeroPrayerJoints(
  pose: UnifiedSalahPose,
  opts: UnifiedHeroPrayerOptions = {},
  out: UnifiedHeroPrayerJoints = createEmptyHeroPrayerJoints(),
): UnifiedHeroPrayerJoints {
  const isFemale = !!opts.isFemale;
  const breathe = opts.breathe ?? 0;

  // Normalized exclusive-sum posture weights for smooth linear blending without overshoot
  const kneel = clamp01(pose.kneelAmt);
  const sujood = clamp01(pose.sujoodAmt * kneel);
  const sit = clamp01(kneel * (1 - pose.sujoodAmt));
  const standEnv = clamp01(1 - kneel);

  const ruku = clamp01(pose.rukuAmt * standEnv);
  const uprightEnv = clamp01(standEnv * (1 - pose.rukuAmt));

  const takbir = clamp01(pose.takbirRaise * uprightEnv);
  const qiyam = clamp01(pose.qiyamFold * uprightEnv * (1 - pose.takbirRaise * 0.85));
  const neutralStand = clamp01(uprightEnv - takbir - qiyam);

  // Female narrower shoulders slightly adjust arm inward adduction in Qiyam & Sujood
  const femAdduct = isFemale ? -0.08 : 0;

  // ── 1. Root / Pelvis / Spine / Head ───────────────────────────────────────
  // Verified via Three.js forward kinematics against `HeroCharacterRig` pivots:
  //   - Standing/Qiyam/Takbir: feet at y=+0.002, gaze softly down (~13°)
  //   - Ruku: pelvisRx(0.90) + spineRx(0.64) = 1.54 rad (~88.2° flat horizontal back)
  //   - Iftirash Sit (Jalsa/Tashahhud): knees on y=0.013, L foot flat under seat, R foot vertical on toes
  //   - Sujood: forehead y=0.005, nose y=0.009, knees & bent toes grounded, palms flat on floor, elbows raised y=0.13+
  const bodyY_stand = 0;
  const bodyY_ruku = -0.006;
  const bodyY_sit = -0.588;
  const bodyY_sujood = -0.415;

  const bodyZ_stand = 0;
  const bodyZ_ruku = -0.175;
  const bodyZ_sit = -0.130;
  const bodyZ_sujood = -0.155;

  const pelvisRx_stand = 0.01 + breathe * 0.005;
  const pelvisRx_ruku = 0.90;
  const pelvisRx_sit = 0.14;
  const pelvisRx_sujood = 1.24;

  const spineRx_stand = 0.015 + breathe * 0.006;
  const spineRx_ruku = 0.64; // total = 1.54 rad (~88.2° horizontal flat back)
  const spineRx_sit = 0.10 + breathe * 0.005; // upright with gentle natural seated poise
  const spineRx_sujood = 0.86; // total = 2.10 rad (~120.3° downward — forehead & nose meet floor)

  // Head local Rx relative to spineGroup (world pitch = pelvisRx + spineRx + headRx)
  const headRx_stand = 0.22; // gentle Sunnah gaze toward place of sujood
  const headRx_ruku = -0.05; // straight neck aligned horizontally with flat back
  const headRx_sit = 0.22 + pose.tashahhudAmt * 0.08; // gaze toward lap / right index finger
  const headRx_sujood = -0.34; // forehead (y=0.005) + nose (y=0.009) simultaneously touch floor

  out.bodyY =
    bodyY_stand * uprightEnv +
    bodyY_ruku * ruku +
    bodyY_sit * sit +
    bodyY_sujood * sujood;
  out.bodyZ =
    bodyZ_stand * uprightEnv +
    bodyZ_ruku * ruku +
    bodyZ_sit * sit +
    bodyZ_sujood * sujood;
  out.bodyRx = 0;

  out.pelvisRx =
    pelvisRx_stand * uprightEnv +
    pelvisRx_ruku * ruku +
    pelvisRx_sit * sit +
    pelvisRx_sujood * sujood;
  out.pelvisRy = 0;

  out.spineRx =
    spineRx_stand * uprightEnv +
    spineRx_ruku * ruku +
    spineRx_sit * sit +
    spineRx_sujood * sujood;

  out.headRx =
    headRx_stand * uprightEnv +
    headRx_ruku * ruku +
    headRx_sit * sit +
    headRx_sujood * sujood;

  // Wide Tasleem yaw (~±80°) only during upright Final Tashahhud
  out.headRy = pose.tasleemYaw * (1 - sujood);

  // Smooth natural descent/rise trunk lean when transitioning between standing and kneeling
  const midTrans = 4 * kneel * (1 - kneel);
  if (midTrans > 0.001) {
    out.pelvisRx += midTrans * 0.22;
    out.spineRx += midTrans * 0.14;
  }

  // ── 2. Legs & Feet (Exact Grounding + Authentic Sunnah Iftirash) ──────────
  const st_hz = isFemale ? 0.015 : 0.032;

  // Standing upright (feet flat y = 0.002)
  const lL_hx_st = -0.01, lL_hy_st = 0, lL_hz_st = st_hz, lL_cx_st = 0.01, lL_cy_st = 0, lL_fx_st = 0, lL_fz_st = -st_hz;
  const lR_hx_st = -0.01, lR_hy_st = 0, lR_hz_st = -st_hz, lR_cx_st = 0.01, lR_cy_st = 0, lR_fx_st = 0, lR_fz_st = st_hz;

  // Ruku: counter pelvisRx (+0.90) with slight natural athletic knee poise so hands grip knees cleanly
  const l_hx_rk = -1.06, l_cx_rk = 0.24, l_fx_rk = -0.08;

  // Iftirash Sitting (Jalsa & Tashahhud):
  //   - Knees firmly grounded (kneecap bottom y = 0.013)
  //   - LEFT FOOT (side=+1): FLATTENED HORIZONTALLY (Iftirash, sole=[0.19, +0.98, 0.07]) tucked under seat
  //   - RIGHT FOOT (side=-1): UPRIGHT VERTICAL (Nasb, sole=[0.07, -0.22, -0.97]) balancing on bent toes (y=0.016)
  const lL_hx_sit = -1.16, lL_hy_sit = 0.04, lL_hz_sit = 0.04;
  const lL_cx_sit = 2.62, lL_cy_sit = -0.35;
  const lL_fx_sit = 1.62, lL_fz_sit = -0.18;

  const lR_hx_sit = -1.16, lR_hy_sit = -0.04, lR_hz_sit = -0.04;
  const lR_cx_sit = 2.77, lR_cy_sit = 0.03;
  const lR_fx_sit = -0.40, lR_fz_sit = 0.0;

  // Sujood (7 limbs):
  //   - Knees grounded (kneecap y=0.023), hips elevated (pelvis y=0.435) lifting belly off thighs
  //   - BOTH feet upright (Nasb, sole=[0, -0.27, -0.96]) balancing on bent toes (y=0.016) pointing Qiblah
  const l_hx_sj = -1.56, l_cx_sj = 2.04, l_fx_sj = -0.42;

  out.legL_hx = lL_hx_st * uprightEnv + l_hx_rk * ruku + lL_hx_sit * sit + l_hx_sj * sujood;
  out.legL_hy = lL_hy_st * uprightEnv + lL_hy_sit * sit;
  out.legL_hz = lL_hz_st * uprightEnv + st_hz * ruku + lL_hz_sit * sit + 0.04 * sujood;
  out.legL_cx = lL_cx_st * uprightEnv + l_cx_rk * ruku + lL_cx_sit * sit + l_cx_sj * sujood;
  out.legL_cy = lL_cy_st * uprightEnv + lL_cy_sit * sit;
  out.legL_fx = lL_fx_st * uprightEnv + l_fx_rk * ruku + lL_fx_sit * sit + l_fx_sj * sujood;
  out.legL_fz = lL_fz_st * uprightEnv - st_hz * ruku + lL_fz_sit * sit;

  out.legR_hx = lR_hx_st * uprightEnv + l_hx_rk * ruku + lR_hx_sit * sit + l_hx_sj * sujood;
  out.legR_hy = lR_hy_st * uprightEnv + lR_hy_sit * sit;
  out.legR_hz = lR_hz_st * uprightEnv - st_hz * ruku + lR_hz_sit * sit - 0.04 * sujood;
  out.legR_cx = lR_cx_st * uprightEnv + l_cx_rk * ruku + lR_cx_sit * sit + l_cx_sj * sujood;
  out.legR_cy = lR_cy_st * uprightEnv + lR_cy_sit * sit;
  out.legR_fx = lR_fx_st * uprightEnv + l_fx_rk * ruku + lR_fx_sit * sit + l_fx_sj * sujood;
  out.legR_fz = lR_fz_st * uprightEnv + st_hz * ruku + lR_fz_sit * sit;

  // ── 3. Arms & Wrists (FK-Solved Exact Contacts & Palm Normals) ────────────
  // Mirror symmetry in 'XYZ' Euler order: Right (side=-1) = (+Rx, -Ry, -Rz) of Left.

  // (A) Neutral Standing / I'tidal calm arms resting softly at sides
  const aL_nt_sx = -0.06, aL_nt_sy = 0.0, aL_nt_sz = 0.09;
  const aL_nt_ex = -0.18, aL_nt_ey = 0.0, aL_nt_ez = 0.0;
  const wL_nt_rx = 0.0, wL_nt_ry = 0.0, wL_nt_rz = 0.0;

  const aR_nt_sx = -0.06, aR_nt_sy = 0.0, aR_nt_sz = -0.09;
  const aR_nt_ex = -0.18, aR_nt_ey = 0.0, aR_nt_ez = 0.0;
  const wR_nt_rx = 0.0, wR_nt_ry = 0.0, wR_nt_rz = 0.0;

  // (B) Takbiratul Ihram / Raf' al-Yadayn:
  //     Palms at (±0.240, 1.477, 0.200) shoulder/ear level, pNorm=[0,0,+1] facing Qiblah,
  //     fingers straight up [0,+1,0], thumbs inward toward ears [∓1,0,0].
  const aL_tk_sx = -1.02, aL_tk_sy = 0.38, aL_tk_sz = 0.49;
  const aL_tk_ex = -2.44, aL_tk_ey = -0.26, aL_tk_ez = -0.34;
  const wL_tk_rx = 0.38, wL_tk_ry = -0.61, wL_tk_rz = 0.32;

  const aR_tk_sx = -1.02, aR_tk_sy = -0.38, aR_tk_sz = -0.49;
  const aR_tk_ex = -2.44, aR_tk_ey = 0.26, aR_tk_ez = 0.34;
  const wR_tk_rx = 0.38, wR_tk_ry = 0.61, wR_tk_rz = -0.32;

  // (C) Qiyam (القبض على الصدر — Right palm OVER Left wrist/forearm on chest):
  //     Left wrist (+0.026, 1.187, 0.194), Left palm (-0.017, 1.191, 0.194), pNorm=[0,0,-1].
  //     Right palm (+0.020, 1.194, 0.229) — 3.5 cm directly OVER Left wrist, zero chest clipping!
  const aL_qy_sx = -0.18, aL_qy_sy = -1.03, aL_qy_sz = 0.34 + femAdduct;
  const aL_qy_ex = -1.79, aL_qy_ey = -0.14, aL_qy_ez = -0.14;
  const wL_qy_rx = 0.24, wL_qy_ry = 0.65, wL_qy_rz = -0.46;

  const aR_qy_sx = -0.25, aR_qy_sy = 1.13, aR_qy_sz = -0.35 - femAdduct;
  const aR_qy_ex = -1.66, aR_qy_ey = 0.13, aR_qy_ez = 0.01;
  const wR_qy_rx = 0.21, wR_qy_ry = -0.68, wR_qy_rz = 0.51;

  // (D) Ruku (الركوع):
  //     Palms at (±0.125, 0.505, -0.015) gripping front of both kneecaps, elbows gently flared (|x|=0.196).
  const aL_rk_sx = -0.78, aL_rk_sy = -0.65, aL_rk_sz = -0.04;
  const aL_rk_ex = -0.14, aL_rk_ey = 0.10, aL_rk_ez = -0.20;
  const wL_rk_rx = 0.09, wL_rk_ry = -0.70, wL_rk_rz = 0.82;

  const aR_rk_sx = -0.78, aR_rk_sy = 0.65, aR_rk_sz = 0.04;
  const aR_rk_ex = -0.14, aR_rk_ey = -0.10, aR_rk_ez = 0.20;
  const wR_rk_rx = 0.09, wR_rk_ry = 0.70, wR_rk_rz = -0.82;

  // (E) Iftirash Sitting (Jalsa & Tashahhud):
  //     Left palm flat down on left thigh (+0.124, 0.275, 0.107), pNorm=[0,-0.99,-0.14], fingers forward +Z.
  //     Right hand flat on right thigh in Jalsa, rotating to upright fist + raised index finger (Sababah)
  //     pointing straight toward Qiblah (+Z, thumb side up +Y) during Tashahhud!
  const tash = clamp01(pose.tashahhudAmt);
  const aL_st_sx = -0.34, aL_st_sy = 0.07, aL_st_sz = -0.15;
  const aL_st_ex = -0.08, aL_st_ey = -0.02, aL_st_ez = -0.02;
  const wL_st_rx = -1.17, wL_st_ry = -1.75, wL_st_rz = 0.07;

  const aR_st_sx = lerp(-0.34, -0.41, tash);
  const aR_st_sy = lerp(-0.07, 0.26, tash);
  const aR_st_sz = lerp(0.15, 0.14, tash);
  const aR_st_ex = -0.08;
  const aR_st_ey = lerp(0.02, -0.02, tash);
  const aR_st_ez = lerp(0.02, 0.04, tash);
  const wR_st_rx = lerp(-1.17, -1.36, tash);
  const wR_st_ry = lerp(1.75, 0.14, tash);
  const wR_st_rz = lerp(-0.07, -0.26, tash);

  // (F) Sujood (السجود على الأعضاء السبعة):
  //     Palms FLAT on floor flanking shoulders/ears (±0.248, 0.031, 0.417),
  //     pNorm=[0,-1,0], fingers pointing straight toward Qiblah [0,0,+1],
  //     elbows RAISED off the floor (y=0.131) and FLARED away from ribs (|x|=0.444)!
  const aL_sj_sx = -1.32, aL_sj_sy = -0.21, aL_sj_sz = 1.22 + femAdduct;
  const aL_sj_ex = -2.30, aL_sj_ey = -0.24, aL_sj_ez = -0.23;
  const wL_sj_rx = 0.91, wL_sj_ry = -0.02, wL_sj_rz = 0.80;

  const aR_sj_sx = -1.32, aR_sj_sy = 0.21, aR_sj_sz = -1.22 - femAdduct;
  const aR_sj_ex = -2.30, aR_sj_ey = 0.24, aR_sj_ez = 0.23;
  const wR_sj_rx = 0.91, wR_sj_ry = 0.02, wR_sj_rz = -0.80;

  // Blend Left arm
  out.armL_sx = aL_nt_sx * neutralStand + aL_tk_sx * takbir + aL_qy_sx * qiyam + aL_rk_sx * ruku + aL_st_sx * sit + aL_sj_sx * sujood;
  out.armL_sy = aL_nt_sy * neutralStand + aL_tk_sy * takbir + aL_qy_sy * qiyam + aL_rk_sy * ruku + aL_st_sy * sit + aL_sj_sy * sujood;
  out.armL_sz = aL_nt_sz * neutralStand + aL_tk_sz * takbir + aL_qy_sz * qiyam + aL_rk_sz * ruku + aL_st_sz * sit + aL_sj_sz * sujood;
  out.armL_ex = aL_nt_ex * neutralStand + aL_tk_ex * takbir + aL_qy_ex * qiyam + aL_rk_ex * ruku + aL_st_ex * sit + aL_sj_ex * sujood;
  out.armL_ey = aL_nt_ey * neutralStand + aL_tk_ey * takbir + aL_qy_ey * qiyam + aL_rk_ey * ruku + aL_st_ey * sit + aL_sj_ey * sujood;
  out.armL_ez = aL_nt_ez * neutralStand + aL_tk_ez * takbir + aL_qy_ez * qiyam + aL_rk_ez * ruku + aL_st_ez * sit + aL_sj_ez * sujood;
  out.wristL_rx = wL_nt_rx * neutralStand + wL_tk_rx * takbir + wL_qy_rx * qiyam + wL_rk_rx * ruku + wL_st_rx * sit + wL_sj_rx * sujood;
  out.wristL_ry = wL_nt_ry * neutralStand + wL_tk_ry * takbir + wL_qy_ry * qiyam + wL_rk_ry * ruku + wL_st_ry * sit + wL_sj_ry * sujood;
  out.wristL_rz = wL_nt_rz * neutralStand + wL_tk_rz * takbir + wL_qy_rz * qiyam + wL_rk_rz * ruku + wL_st_rz * sit + wL_sj_rz * sujood;

  // Blend Right arm
  out.armR_sx = aR_nt_sx * neutralStand + aR_tk_sx * takbir + aR_qy_sx * qiyam + aR_rk_sx * ruku + aR_st_sx * sit + aR_sj_sx * sujood;
  out.armR_sy = aR_nt_sy * neutralStand + aR_tk_sy * takbir + aR_qy_sy * qiyam + aR_rk_sy * ruku + aR_st_sy * sit + aR_sj_sy * sujood;
  out.armR_sz = aR_nt_sz * neutralStand + aR_tk_sz * takbir + aR_qy_sz * qiyam + aR_rk_sz * ruku + aR_st_sz * sit + aR_sj_sz * sujood;
  out.armR_ex = aR_nt_ex * neutralStand + aR_tk_ex * takbir + aR_qy_ex * qiyam + aR_rk_ex * ruku + aR_st_ex * sit + aR_sj_ex * sujood;
  out.armR_ey = aR_nt_ey * neutralStand + aR_tk_ey * takbir + aR_qy_ey * qiyam + aR_rk_ey * ruku + aR_st_ey * sit + aR_sj_ey * sujood;
  out.armR_ez = aR_nt_ez * neutralStand + aR_tk_ez * takbir + aR_qy_ez * qiyam + aR_rk_ez * ruku + aR_st_ez * sit + aR_sj_ez * sujood;
  out.wristR_rx = wR_nt_rx * neutralStand + wR_tk_rx * takbir + wR_qy_rx * qiyam + wR_rk_rx * ruku + wR_st_rx * sit + wR_sj_rx * sujood;
  out.wristR_ry = wR_nt_ry * neutralStand + wR_tk_ry * takbir + wR_qy_ry * qiyam + wR_rk_ry * ruku + wR_st_ry * sit + wR_sj_ry * sujood;
  out.wristR_rz = wR_nt_rz * neutralStand + wR_tk_rz * takbir + wR_qy_rz * qiyam + wR_rk_rz * ruku + wR_st_rz * sit + wR_sj_rz * sujood;

  // Articulated right index finger (Sababah) during Tashahhud
  out.tashahhudFingerAmt = pose.tashahhudAmt * sit;
  out.tashahhudFingerPitch = pose.indexFingerPoint * (-0.28 + pose.indexFingerOsc * 0.14);

  return out;
}

// ============================================================================
// InstancedMesh Crowd Prayer Kinematics Solver
// ============================================================================
// Shared across:
//   - utils/worship/haramScene/crowdPoses.ts (Haram & Umrah)
//   - utils/worship/nabawiCrowdSystem.ts (Nabawi prayer halls & Al-Rawdah rotators)
//   - utils/worship/hajjMashair3DScenes.ts (Mina al-Khayf, Arafat Namirah, Muzdalifah)
//
// Preserves exact floor contact (y = 0 at local origin of worshipper, `cSeatedLowerGeo`
// spans y = 0..0.375), authentic 90° flat Ruku, Takbir at shoulder/ear level,
// Qiyam right-hand-over-left chest layering, Sujood with grounded forehead & flat
// hands flanking shoulders, upright Iftirash sitting, and wide ±80° Tasleem yaw.
// ============================================================================

export function computeUnifiedCrowdPrayerFrame(
  pose: UnifiedSalahPose,
  opts: UnifiedCrowdPrayerOptions = {},
  out: UnifiedCrowdPrayerFrame = createEmptyCrowdPrayerFrame(),
): UnifiedCrowdPrayerFrame {
  const shX = opts.shoulderX ?? 0.19;
  const seatArmX = opts.seatedArmX ?? shX;
  const isFemale = !!opts.isFemale;
  const breathe = opts.breathe ?? 0;
  const threshold = opts.kneelThreshold ?? 0.48;
  const smoothTrans = opts.smoothTransition !== false;

  const kneel = clamp01(pose.kneelAmt);
  const headZBias = isFemale ? 0.008 : 0;

  if (kneel < threshold) {
    // ── STANDING / TAKBIR / QIYAM / 90° HORIZONTAL RUKU / I'TIDAL ──────────
    out.isKneeling = false;
    const standBlend = smoothTrans && kneel > 0.004 ? kneel / threshold : 0;
    out.standBlend = standBlend;
    out.liftT = 0;

    const ruku = clamp01(pose.rukuAmt);
    const tak = clamp01(pose.takbirRaise * (1 - ruku));
    const qiy = clamp01(pose.qiyamFold * (1 - ruku) * (1 - tak * 0.85));
    const neut = clamp01(1 - tak - qiy - ruku);

    out.shadowZ = 0.18 * ruku;
    out.shadowScaleX = 0.76;
    out.shadowScaleZ = 0.80 + 0.38 * ruku;

    const hipBackZ = -0.12 * ruku - 0.14 * standBlend;
    const legRx = -0.12 * ruku - 0.56 * standBlend;
    const hipPivotY = 0.85;
    const hipTargetY = 0.85 - 0.02 * ruku - 0.28 * standBlend;
    out.hipBackZ = hipBackZ;
    out.hipTargetY = hipTargetY;
    out.hipGarmentY = hipTargetY - hipPivotY * Math.cos(legRx);
    out.hipGarmentZ = hipBackZ - hipPivotY * Math.sin(legRx);
    out.legRx = legRx;
    out.legScaleY = 1 - 0.22 * standBlend;
    out.garmentScaleY = 1 - 0.16 * standBlend;
    out.hipY = hipTargetY;
    out.hipZ = hipBackZ;
    out.lowerScaleY = 1;

    // 1.52 rad (~87°–90°) crisp flat horizontal Ruku back!
    const bend = ruku * 1.52 + 0.025 * qiy + 0.36 * standBlend + breathe * 0.5;
    const sinB = Math.sin(bend);
    const cosB = Math.cos(bend);
    const waistY = 0.91 - 0.06 * ruku - 0.30 * standBlend;
    const waistZ = hipBackZ - 0.015 * ruku;
    const torsoDist = 0.23 - 0.01 * ruku;

    out.torsoDist = torsoDist;
    out.torsoY = waistY + torsoDist * cosB;
    out.torsoZ = waistZ + torsoDist * sinB;
    out.torsoRx = bend;

    // Head strictly aligned horizontally with flat back during Ruku; soft downward gaze in Qiyam/Takbir
    const headRx = ruku * 1.44 + (1 - ruku) * (0.16 * (qiy + tak + neut) + 0.30 * standBlend);
    out.neckDist = 0.48;
    out.headY = waistY + 0.48 * cosB + 0.165 * Math.cos(headRx);
    out.headZ = waistZ + 0.48 * sinB + 0.165 * Math.sin(headRx) + headZBias;
    out.headRx = headRx;
    out.headRy = 0;

    out.khimarY = waistY + 0.415 * cosB;
    out.khimarZ = waistZ + 0.415 * sinB;
    out.khimarRx = bend * 0.88;
    out.khimarRy = 0;

    // Shoulders
    out.shDist = 0.425;
    const shY = waistY + 0.425 * cosB;
    const shZ = waistZ + 0.425 * sinB;

    // World-space arm rotations (`cArmGeo` hangs along -Y ~0.46m):
    //   - Takbir: raised UP to shoulder/ear level (-2.42 rad), slight outward flare, open palms forward!
    //   - Qiyam : folded across chest; RIGHT arm pitched/offset slightly FORWARD so right hand layers OVER left wrist!
    //   - Ruku  : angled BACKWARD (+0.68 rad) from forward shoulder (z≈+0.30) straight onto kneecaps (z≈-0.08)!
    const baseArmSy = lerp(1.0, 0.72, qiy) * lerp(1.0, 0.86, tak);
    const baseArmRx = -2.42 * tak - 0.66 * qiy + 0.68 * ruku - 0.36 * standBlend;

    out.armLX = shX + 0.025 * tak + 0.012 * ruku;
    out.armLY = shY;
    out.armLZ = shZ + 0.012 * qiy;
    out.armLRx = baseArmRx;
    out.armLRy = -0.22 * tak - 0.14 * qiy;
    out.armLRz = 0.06 * neut + 0.24 * tak - 0.66 * qiy - 0.19 * ruku + 0.08 * standBlend;
    out.armLScaleY = baseArmSy;

    out.armRX = -(shX + 0.025 * tak + 0.012 * ruku);
    out.armRY = shY + 0.006 * qiy;
    // Right arm sits +2.6cm in front of left arm in Qiyam (right palm resting OVER left wrist/forearm)
    out.armRZ = shZ + 0.038 * qiy;
    out.armRRx = baseArmRx - 0.07 * qiy;
    out.armRRy = 0.22 * tak + 0.14 * qiy;
    out.armRRz = -0.06 * neut - 0.24 * tak + 0.68 * qiy + 0.19 * ruku - 0.08 * standBlend;
    out.armRScaleY = baseArmSy * lerp(1.0, 1.03, qiy);
  } else {
    // ── KNEELING / 7-LIMB SUJOOD / IFTIRASH JALSA / TASHAHHUD / WIDE TASLEEM ──
    out.isKneeling = true;
    const suj = clamp01(pose.sujoodAmt);
    const sit = 1 - suj;
    const tash = clamp01(pose.tashahhudAmt * sit);
    const liftT =
      smoothTrans && suj <= 0.02
        ? clamp01((1 - kneel) / Math.max(0.05, 1 - threshold))
        : 0;
    out.standBlend = 0;
    out.liftT = liftT;

    out.shadowZ = lerp(0.02, 0.16, suj);
    out.shadowScaleX = 0.84;
    out.shadowScaleZ = lerp(0.88, 1.30, suj);

    out.hipBackZ = 0;
    out.hipTargetY = 0.28;
    out.hipGarmentY = 0;
    out.hipGarmentZ = 0;
    out.legRx = 0;
    out.legScaleY = 1;
    out.garmentScaleY = 1;

    // Grounded `cSeatedLowerGeo` always sits strictly at y = 0 (zero sinking/floating!)
    // Slight hip elevation in Sujood lifts belly off thighs while planting forehead & nose at floor
    const hipY = lerp(0.28 + liftT * 0.28, 0.23, suj);
    const hipZ = lerp(-0.08 * liftT, -0.21, suj);
    out.hipY = hipY;
    out.hipZ = hipZ;
    out.lowerScaleY = 1 + liftT * 0.35 + suj * 0.06;

    const bend = lerp(0.06 + liftT * 0.32 + breathe, 1.84 + breathe * 0.15, suj);
    const sinB = Math.sin(bend);
    const cosB = Math.cos(bend);
    const torsoDist = lerp(0.24, 0.20, suj);
    out.torsoDist = torsoDist;
    out.torsoY = hipY + torsoDist * cosB;
    out.torsoZ = hipZ + torsoDist * sinB;
    out.torsoRx = bend;

    // Head: grounded forehead/nose in Sujood (headY ≈ 0.12 -> cranium radius touches floor y≈0.01)
    // Gaze softly down toward lap / right index finger during Iftirash & Tashahhud
    const headRx = lerp(0.18 + tash * 0.08 + liftT * 0.14, 1.50, suj);
    const headRy = pose.tasleemYaw * sit * (1 - liftT); // Wide ±80° Tasleem (final only!)
    const neckDist = lerp(0.475, 0.455, suj);
    out.neckDist = neckDist;
    out.headY = hipY + neckDist * cosB + 0.165 * Math.cos(headRx);
    out.headZ = hipZ + neckDist * sinB + 0.165 * Math.sin(headRx) + headZBias;
    out.headRx = headRx;
    out.headRy = headRy;

    out.khimarY = hipY + 0.40 * cosB;
    out.khimarZ = hipZ + 0.40 * sinB;
    out.khimarRx = bend * 0.85;
    out.khimarRy = headRy * 0.42;

    // Shoulders & arms:
    //   - Iftirash Jalsa/Tashahhud: hands resting forward on both thighs; right hand lifted subtly during Tashahhud
    //   - Sujood: palms flat beside shoulders/ears with elbows flared outward away from ribs!
    const shDist = lerp(0.42, 0.40, suj);
    out.shDist = shDist;
    const shY = hipY + shDist * cosB;
    const shZ = hipZ + shDist * sinB;
    const armSy = lerp(0.96, 0.58, suj);
    const armRxL = lerp(-0.62 + liftT * 0.24, -0.14, suj);
    const armRxR = lerp(-0.62 - tash * 0.12 + liftT * 0.24, -0.14, suj);
    const armRyL = lerp(-0.08, -1.12, suj);
    const armRyR = lerp(0.08, 1.12, suj);
    const armRzL = lerp(0.08 * liftT - 0.06, 1.18, suj);
    const armRzR = lerp(-0.08 * liftT + 0.06, -1.18, suj);

    out.armLX = seatArmX + 0.03 * suj;
    out.armLY = shY;
    out.armLZ = shZ;
    out.armLRx = armRxL;
    out.armLRy = armRyL;
    out.armLRz = armRzL;
    out.armLScaleY = armSy;

    out.armRX = -(seatArmX + 0.03 * suj);
    out.armRY = shY;
    out.armRZ = shZ;
    out.armRRx = armRxR;
    out.armRRy = armRyR;
    out.armRRz = armRzR;
    out.armRScaleY = armSy;
  }

  return out;
}

// ============================================================================
// Stateful Animator Wrapper (`UnifiedPrayerAnimator`)
// ============================================================================
// Optional convenience controller for interactive 2/3/4-Rak'ah prayer playback
// (e.g. Hero "أداء الصلاة" button in Masjid al-Haram / Umrah / Hajj).
// ============================================================================

export class UnifiedPrayerAnimator {
  public rakahs: PrayerRakahCount = 2;
  public durationSec: number = 42;
  public phase: number = 0;
  public active: boolean = false;
  public loop: boolean = false;

  private readonly _pose: UnifiedSalahPose = createEmptySalahPose();
  private readonly _joints: UnifiedHeroPrayerJoints = createEmptyHeroPrayerJoints();
  private _elapsed: number = 0;

  public start(rakahs: PrayerRakahCount = 2, durationSec?: number, loop = false): void {
    this.rakahs = rakahs;
    this.durationSec = durationSec ?? (rakahs === 4 ? 76 : rakahs === 3 ? 58 : 42);
    this.phase = 0;
    this._elapsed = 0;
    this.active = true;
    this.loop = loop;
    evaluateUnifiedSalahCycle(0, this.rakahs, this._pose, 0);
  }

  public stop(): void {
    this.active = false;
  }

  public setPhase(phase: number, elapsed?: number): UnifiedSalahPose {
    this.phase = clamp01(phase);
    if (elapsed !== undefined) this._elapsed = elapsed;
    return evaluateUnifiedSalahCycle(this.phase, this.rakahs, this._pose, this._elapsed);
  }

  public update(dt: number, elapsed?: number): UnifiedSalahPose {
    if (elapsed !== undefined) {
      this._elapsed = elapsed;
    } else {
      this._elapsed += dt;
    }
    if (this.active) {
      const next = this.phase + dt / Math.max(4, this.durationSec);
      if (next >= 1) {
        if (this.loop) {
          this.phase = next % 1;
        } else {
          this.phase = 1;
          this.active = false;
        }
      } else {
        this.phase = next;
      }
    }
    return evaluateUnifiedSalahCycle(this.phase, this.rakahs, this._pose, this._elapsed);
  }

  public getPose(): UnifiedSalahPose {
    return this._pose;
  }

  public getHeroJoints(opts?: UnifiedHeroPrayerOptions): UnifiedHeroPrayerJoints {
    return computeUnifiedHeroPrayerJoints(this._pose, opts, this._joints);
  }

  public getCurrentRukn(): PrayerRukn {
    return this._pose.rukn;
  }
}

/** Human-readable Arabic label for each prayer rukn (for compact live HUDs). */
export function getPrayerRuknArabicLabel(rukn: PrayerRukn, rakahIndex: number, totalRakahs: PrayerRakahCount): string {
  const rkLabel =
    rakahIndex === 1
      ? 'الركعة الأولى'
      : rakahIndex === 2
        ? 'الركعة الثانية'
        : rakahIndex === 3
          ? 'الركعة الثالثة'
          : 'الركعة الرابعة';
  switch (rukn) {
    case 'takbir':
      return 'تكبيرة الإحرام';
    case 'qiyam':
      return `${rkLabel} — القيام والقراءة`;
    case 'raf_ruku':
      return `${rkLabel} — التكبير للركوع`;
    case 'ruku':
      return `${rkLabel} — الركوع`;
    case 'itidal':
      return `${rkLabel} — الاعتدال من الركوع`;
    case 'descent_sujood':
      return `${rkLabel} — الهوي إلى السجود`;
    case 'sujood_1':
      return `${rkLabel} — السجدة الأولى`;
    case 'jalsa':
      return `${rkLabel} — الجلوس بين السجدتين`;
    case 'sujood_2':
      return `${rkLabel} — السجدة الثانية`;
    case 'rise_qiyam':
      return 'القيام للركعة التالية';
    case 'tashahhud_mid':
      return 'التشهد الأوسط (الافتراش والسبابة)';
    case 'tashahhud_final':
      return totalRakahs === 2 ? 'التشهد الأخير (الافتراش والسبابة)' : 'التشهد الأخير والصلاة الإبراهيمية';
    case 'tasleem_right':
      return 'التسليم يميناً — السلام عليكم ورحمة الله';
    case 'tasleem_left':
      return 'التسليم يساراً — السلام عليكم ورحمة الله';
    case 'stand_up':
      return 'انقضاء الصلاة والقيام';
  }
}
