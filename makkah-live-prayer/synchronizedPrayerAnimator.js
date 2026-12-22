import * as THREE from 'three';
import {
  computeUnifiedCrowdPrayerFrame,
  computeUnifiedHeroPrayerJoints,
  createEmptyCrowdPrayerFrame,
  createEmptyHeroPrayerJoints,
  createEmptySalahPose,
} from '../models3D/shared/crowdAndPrayer/unifiedPrayerSystem';
import {
  createArticulatedPrayerPool,
  createArticulatedPrayerUpperTransforms,
} from '../models3D/shared/crowdAndPrayer/articulatedPrayerInstancedPool';
import {
  enforceSweptNonTunnelingStep,
  isPointClearOfObstacles,
  resolveObstacles2D,
  steerTowardsDoorwayIfBlocked,
} from '../models3D/shared/crowdAndPrayer/unifiedCrowdAvoidance';
import { HaramCrowdFlowFieldSystem } from './crowdFlowFieldSystem.js';
import { MakkahImamController } from './makkahImamController.js';
import { PRE_ADHAN_ORDER_SPLIT } from './makkahPrayerSchedule.js';
import {
  computeTaswiyahAlignmentOffset,
  evaluateAudioDrivenPose,
} from '../models3D/shared/crowdAndPrayer/livePrayerAudioSequencer';

const _taswiyahOffset = { dx: 0, dz: 0 };

const WAVE_BUCKET_COUNT = 6;
const BONES_PER_WAVE = 8; // 0: lowerStand, 1: lowerSit, 2: torso, 3: head, 4: upperArmL, 5: upperArmR, 6: forearmL, 7: forearmR
const TOTAL_BONE_UNIFORMS = WAVE_BUCKET_COUNT * BONES_PER_WAVE; // 48 vec4 pairs = 96 vec4 (< 128 WebGL min)
const MAX_NEAR_POOL_CAPACITY = 48;
const NEAR_CAP_BY_TIER = [48, 28, 14, 8];
const NEAR_RAD_BY_TIER = [18, 14, 11, 8];
const NEAR_REFRESH_INTERVAL = 0.22;
const NEAR_GRID_CELL = 10.0;
const LOD1_DIST_SQ_BY_TIER = [65 * 65, 50 * 50, 34 * 34, 22 * 22];
const SHADOW_HIDE_DIST_SQ_BY_TIER = [44 * 44, 30 * 30, 18 * 18, 0];

// GPU-instanced Object Pool capacity for active inflow/dispersal walking crowds
const MAX_WALKER_POOL = 1800;
const SLOT_WAIT = 0;
const SLOT_WALK_IN = 1;
const SLOT_SETTLED = 2;
const SLOT_WALK_OUT = 3;
const SLOT_EXITED = 4;

// >= 90 degrees (98.5 deg) wide authentic neck/head rotation right & left for Tasleem
const MAKKAH_TASLEEM_YAW_RAD = 1.72;

// Staggered congregation follower delays (seconds): Imam runs at 0.00s Master Reference,
// all congregation rows trail with natural human reaction lag [0.05s .. 0.25s].
const WAVE_DELAYS = new Float32Array([0.05, 0.085, 0.125, 0.165, 0.21, 0.25]);

function getIqamahWaveBucket(s, layout) {
  if ((layout.isImam && layout.isImam[s] === 1) || layout.reactionDelay[s] <= 0.01) {
    return 0;
  }
  return (Math.imul(s + 1, 2654435761) >>> 0) % WAVE_BUCKET_COUNT;
}

function getIqamahStaggeredDelaySec(bucketIdx, stepDurationSec, subJitterSec = 0) {
  const dur = Math.max(6.0, stepDurationSec || 48.29);
  const standDur = Math.min(2.8, Math.max(0.8, dur * 0.14));
  const finishMargin = Math.min(3.4, dur * 0.09);
  const maxStart = Math.max(1.2, dur - finishMargin - standDur - 1.2);
  const baseStart = 1.2 + (bucketIdx / Math.max(1, WAVE_BUCKET_COUNT - 1)) * (maxStart - 1.2);
  return Math.max(0.6, Math.min(maxStart + 1.1, baseStart + subJitterSec));
}

// ── Hermite & Cubic Easing Helpers (Zero Allocation) ─────────────────────────
function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function cubicEaseInOut(a, b, x) {
  if (x <= a) return 0;
  if (x >= b) return 1;
  const t = (x - a) / (b - a);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function hermiteSmooth(a, b, x) {
  if (x <= a) return 0;
  if (x >= b) return 1;
  const t = (x - a) / (b - a);
  return t * t * (3 - 2 * t);
}

// ── Authentic Real-Time Prayer Timeline Builder ──────────────────────────────
const _timelineCache = new Map();

/**
 * @param {2|3|4} rakahs
 */
export function getAuthenticPrayerTimeline(rakahs) {
  const rCount = rakahs === 2 ? 2 : rakahs === 3 ? 3 : 4;
  const cached = _timelineCache.get(rCount);
  if (cached) return cached;

  /** @type {Array<{kind: string, start: number, end: number, rakah: number}>} */
  const segments = [];
  let t = 0;
  const push = (kind, dur, rakah) => {
    const seg = { kind, start: t, end: t + dur, rakah };
    segments.push(seg);
    t += dur;
    return seg;
  };

  for (let r = 1; r <= rCount; r++) {
    if (r === 1) {
      push('takbir_raise', 1.25, 1);
      push('takbir_fold', 1.35, 1);
    } else if (r === 3) {
      push('rise_from_sit_raf', 2.2, r);
      push('takbir_fold', 1.0, r);
    } else {
      push('rise_from_sujud', 2.2, r);
    }

    const qiyamDur = r === 1 ? 18.0 : r === 2 ? 16.0 : 12.0;
    push('qiyam', qiyamDur, r);

    push('ruku_descend', 1.5, r);
    push('ruku_hold', 7.0, r);

    push('itidal_rise', 1.2, r);
    push('itidal_hold', 4.5, r);

    push('sujud1_descend', 1.6, r);
    push('sujud1_hold', 8.0, r);

    push('jalsa_rise', 1.1, r);
    push('jalsa_hold', 4.5, r);

    push('sujud2_descend', 1.2, r);
    push('sujud2_hold', 8.0, r);

    if (r === 2 && rCount > 2) {
      push('tashahhud_mid_rise', 1.1, 2);
      push('tashahhud_mid_hold', 16.0, 2);
    } else if (r === rCount) {
      push('tashahhud_final_rise', 1.1, r);
      push('tashahhud_final_hold', 20.0, r);
      push('tasleem_right', 2.5, r);
      push('tasleem_center', 0.7, r);
      push('tasleem_left', 2.5, r);
      push('tasleem_settle', 0.8, r);
    }
  }

  const timeline = { rakahs: rCount, totalDurationSec: t, segments };
  _timelineCache.set(rCount, timeline);
  return timeline;
}

/**
 * @param {2|3|4} rakahs
 * @returns {number}
 */
export function getAuthenticPrayerDurationSec(rakahs) {
  return getAuthenticPrayerTimeline(rakahs).totalDurationSec;
}

/**
 * Evaluates a continuous, C2/cubic-smooth UnifiedSalahPose for real-time authentic congregation.
 *
 * @param {number} prayerElapsedSec Seconds since Iqamah
 * @param {2|3|4} rakahs
 * @param {import('../models3D/shared/crowdAndPrayer/unifiedPrayerSystem').UnifiedSalahPose} out
 * @param {number} oscTime
 * @param {'PREP_SIT'|'PREP_STAND'|'PRAYING'|'POST_PEACE'} [mode]
 * @param {number} [standBlend]
 * @param {import('../models3D/shared/crowdAndPrayer/livePrayerAudioSequencer').AudioPoseSnapshot|null} [audioPoseState]
 * @param {number} [delaySec]
 */
export function evaluateAuthenticCongregationPose(
  prayerElapsedSec,
  rakahs,
  out = createEmptySalahPose(),
  oscTime = 0,
  mode = 'PRAYING',
  standBlend = 1,
  audioPoseState = null,
  delaySec = 0
) {
  if (mode === 'PRAYING' && audioPoseState && audioPoseState.active) {
    return evaluateAudioDrivenPose(
      audioPoseState,
      delaySec,
      out,
      oscTime,
      MAKKAH_TASLEEM_YAW_RAD
    );
  }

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

  if (mode === 'PREP_SIT') {
    out.kneelAmt = 1;
    out.julusSitAmt = 1;
    out.rukn = 'prep_sit';
    return out;
  }

  if (mode === 'PREP_STAND') {
    const sb = clamp01(standBlend);
    if (sb < 0.999) {
      const e = cubicEaseInOut(0, 1, sb);
      out.kneelAmt = 1 - e;
      out.julusSitAmt = 1 - e;
      out.qiyamFold = 0.08 * e;
      out.rukn = sb < 0.72 ? 'stand_up' : 'prep_stand';
    } else {
      out.rukn = 'qiyam';
      out.qiyamFold = 0.08;
    }
    return out;
  }

  if (mode === 'POST_PEACE') {
    out.kneelAmt = 1;
    out.julusSitAmt = 1;
    out.rakahIndex = rakahs;
    out.rukn = 'stand_up';
    return out;
  }

  const timeline = getAuthenticPrayerTimeline(rakahs);
  const clampedT = Math.max(0, Math.min(timeline.totalDurationSec, prayerElapsedSec));
  const segs = timeline.segments;

  let activeSeg = segs[segs.length - 1];
  for (let i = 0; i < segs.length; i++) {
    if (clampedT <= segs[i].end) {
      activeSeg = segs[i];
      break;
    }
  }

  const u = clamp01(
    (clampedT - activeSeg.start) / Math.max(0.001, activeSeg.end - activeSeg.start)
  );
  const k = activeSeg.kind;
  out.rakahIndex = activeSeg.rakah;

  switch (k) {
    case 'takbir_raise': {
      out.takbirRaise = cubicEaseInOut(0, 1, u);
      out.rukn = 'takbir';
      break;
    }
    case 'takbir_fold': {
      const e = cubicEaseInOut(0, 1, u);
      out.takbirRaise = 1 - e;
      out.qiyamFold = e;
      out.rukn = activeSeg.rakah === 1 ? 'takbir' : 'qiyam';
      break;
    }
    case 'qiyam': {
      out.qiyamFold = 1;
      out.rukn = 'qiyam';
      break;
    }
    case 'ruku_descend': {
      const releaseFold = 1 - hermiteSmooth(0, 0.36, u);
      const bend = cubicEaseInOut(0.18, 1.0, u);
      out.qiyamFold = releaseFold;
      out.rukuAmt = bend;
      out.rukn = u < 0.35 ? 'raf_ruku' : 'ruku';
      break;
    }
    case 'ruku_hold': {
      out.rukuAmt = 1;
      out.rukn = 'ruku';
      break;
    }
    case 'itidal_rise': {
      const rise = cubicEaseInOut(0, 1, u);
      out.rukuAmt = 1 - rise;
      out.itidalAmt = rise;
      out.rukn = 'itidal';
      break;
    }
    case 'itidal_hold': {
      out.itidalAmt = 1;
      out.rukn = 'itidal';
      break;
    }
    case 'sujud1_descend': {
      const kneel = cubicEaseInOut(0, 0.62, u);
      const suj = cubicEaseInOut(0.32, 1.0, u);
      out.kneelAmt = kneel;
      out.sujoodAmt = suj;
      out.itidalAmt = 1 - kneel;
      out.rukn = u < 0.72 ? 'descent_sujood' : 'sujood_1';
      break;
    }
    case 'sujud1_hold': {
      out.kneelAmt = 1;
      out.sujoodAmt = 1;
      out.rukn = 'sujood_1';
      break;
    }
    case 'jalsa_rise': {
      out.kneelAmt = 1;
      out.sujoodAmt = 1 - cubicEaseInOut(0, 1, u);
      out.rukn = 'jalsa';
      break;
    }
    case 'jalsa_hold': {
      out.kneelAmt = 1;
      out.sujoodAmt = 0;
      out.rukn = 'jalsa';
      break;
    }
    case 'sujud2_descend': {
      out.kneelAmt = 1;
      out.sujoodAmt = cubicEaseInOut(0, 1, u);
      out.rukn = u < 0.55 ? 'descent_sujood' : 'sujood_2';
      break;
    }
    case 'sujud2_hold': {
      out.kneelAmt = 1;
      out.sujoodAmt = 1;
      out.rukn = 'sujood_2';
      break;
    }
    case 'rise_from_sujud': {
      const sujClear = 1 - hermiteSmooth(0, 0.38, u);
      const standUp = cubicEaseInOut(0.24, 0.88, u);
      out.sujoodAmt = sujClear;
      out.kneelAmt = 1 - standUp;
      out.qiyamFold = hermiteSmooth(0.68, 1.0, u);
      out.rukn = u < 0.72 ? 'rise_qiyam' : 'qiyam';
      break;
    }
    case 'rise_from_sit_raf': {
      const standUp = cubicEaseInOut(0, 0.72, u);
      out.kneelAmt = 1 - standUp;
      out.tashahhudAmt = 1 - hermiteSmooth(0, 0.35, u);
      out.takbirRaise = hermiteSmooth(0.60, 1.0, u);
      out.rukn = 'rise_qiyam';
      break;
    }
    case 'tashahhud_mid_rise':
    case 'tashahhud_final_rise': {
      out.kneelAmt = 1;
      out.sujoodAmt = 1 - cubicEaseInOut(0, 1, u);
      out.tashahhudAmt = hermiteSmooth(0.45, 1.0, u);
      out.indexFingerPoint = hermiteSmooth(0.65, 1.0, u);
      out.rukn = k === 'tashahhud_mid_rise' ? 'tashahhud_mid' : 'tashahhud_final';
      break;
    }
    case 'tashahhud_mid_hold':
    case 'tashahhud_final_hold': {
      out.kneelAmt = 1;
      out.tashahhudAmt = 1;
      out.indexFingerPoint = 1;
      out.rukn = k === 'tashahhud_mid_hold' ? 'tashahhud_mid' : 'tashahhud_final';
      break;
    }
    case 'tasleem_right': {
      out.kneelAmt = 1;
      out.tashahhudAmt = 1;
      out.indexFingerPoint = 1 - hermiteSmooth(0, 0.28, u);
      const turn = cubicEaseInOut(0.08, 0.72, u);
      out.tasleemYaw = -MAKKAH_TASLEEM_YAW_RAD * turn;
      out.rukn = 'tasleem_right';
      break;
    }
    case 'tasleem_center': {
      out.kneelAmt = 1;
      out.tashahhudAmt = 1;
      out.tasleemYaw = -MAKKAH_TASLEEM_YAW_RAD * (1 - cubicEaseInOut(0, 1, u));
      out.rukn = 'tasleem_right';
      break;
    }
    case 'tasleem_left': {
      out.kneelAmt = 1;
      out.tashahhudAmt = 1;
      const turn = cubicEaseInOut(0.08, 0.72, u);
      out.tasleemYaw = MAKKAH_TASLEEM_YAW_RAD * turn;
      out.rukn = 'tasleem_left';
      break;
    }
    case 'tasleem_settle': {
      out.kneelAmt = 1;
      const e = cubicEaseInOut(0, 1, u);
      out.tasleemYaw = MAKKAH_TASLEEM_YAW_RAD * (1 - e);
      out.tashahhudAmt = 1 - e;
      out.rukn = 'tasleem_left';
      break;
    }
    default:
      break;
  }

  out.julusSitAmt = clamp01(out.kneelAmt * (1 - out.sujoodAmt));

  if (out.indexFingerPoint > 0.01) {
    out.indexFingerOsc = Math.sin(oscTime * 2.8) * out.indexFingerPoint;
  }
  return out;
}

/**
 * Fast check whether the congregation is currently in a static posture hold
 * (no animated joint/finger movement so viewer idle throttling & pose caching can engage).
 */
export function isAuthenticPrayerStaticHold(
  phase,
  prayerElapsedSec,
  rakahs,
  audioPoseState = null
) {
  if (phase === 'POST_PRAYER_PEACE') return true;
  if (phase !== 'PRAYING') return false;
  if (audioPoseState && audioPoseState.active) {
    const iqamahDoneSec = Math.max(3.2, (audioPoseState.stepDurationSec || 48.29) - 2.0);
    return (
      audioPoseState.stepKind === 'qiyam_recite' ||
      (audioPoseState.stepKind === 'iqamah' && (audioPoseState.stepElapsedSec ?? 0) > iqamahDoneSec)
    );
  }
  const timeline = getAuthenticPrayerTimeline(rakahs);
  const tFront = Math.max(0, Math.min(timeline.totalDurationSec, prayerElapsedSec));
  const tBack = Math.max(0, Math.min(timeline.totalDurationSec, prayerElapsedSec - 0.26));
  const segs = timeline.segments;
  let kFront = segs[segs.length - 1].kind;
  let kBack = kFront;
  for (let i = 0; i < segs.length; i++) {
    if (tFront <= segs[i].end) {
      kFront = segs[i].kind;
      break;
    }
  }
  for (let i = 0; i < segs.length; i++) {
    if (tBack <= segs[i].end) {
      kBack = segs[i].kind;
      break;
    }
  }
  if (kFront !== kBack) return false;
  return (
    kFront === 'qiyam' ||
    kFront === 'ruku_hold' ||
    kFront === 'itidal_hold' ||
    kFront === 'sujud1_hold' ||
    kFront === 'jalsa_hold' ||
    kFront === 'sujud2_hold'
  );
}

function computeDepartTarget(dp, hasPostSunnah, isPreview) {
  const endDp = isPreview ? 0.94 : 0.96;
  const janazahStartDp = isPreview ? 15 / 60 : 170 / 1200; // 0.25 preview, ~0.1417 live
  const janazahEndDp = isPreview ? 31 / 60 : 234 / 1200; // ~0.5167 preview, 0.195 live
  const postJanazahSurgeEndDp = isPreview ? 0.72 : 0.45;

  if (dp <= janazahStartDp) {
    if (!hasPostSunnah) {
      return 0.26 * clamp01(dp / janazahStartDp);
    }
    const sunnahEndDp = isPreview ? 0.12 : 0.055;
    if (dp <= sunnahEndDp) {
      return 0.14 * clamp01(dp / sunnahEndDp);
    }
    return 0.14 + 0.12 * clamp01((dp - sunnahEndDp) / (janazahStartDp - sunnahEndDp));
  }
  if (dp <= janazahEndDp) {
    // Hold Janazah cohorts steady throughout Janazah prayer (zero mid-prayer departures)
    return 0.26 + 0.03 * clamp01((dp - janazahStartDp) / (janazahEndDp - janazahStartDp));
  }
  if (dp <= postJanazahSurgeEndDp) {
    // Post-Janazah worshippers stand & disperse gradually instead of emptying the Mataf suddenly
    return 0.29 + 0.40 * clamp01((dp - janazahEndDp) / (postJanazahSurgeEndDp - janazahEndDp));
  }
  return 0.69 + 0.31 * clamp01((dp - postJanazahSurgeEndDp) / (endDp - postJanazahSurgeEndDp));
}

function getJanazahLifecycleTiming(state) {
  const isPreview = Boolean(state.isPreview);
  const janazahStartInDespawn = state.janazahStartInDespawnSec ?? (isPreview ? 15 : 170);
  const janazahDur = state.janazahDurationSec || (isPreview ? 16 : 64);
  const janazahDoneInDespawn = janazahStartInDespawn + janazahDur;
  const preRiseDur = isPreview ? 1.2 : 2.2;
  const unfoldPause = isPreview ? 0.35 : 0.75;
  const sitDur = isPreview ? 1.75 : 2.8;
  const sitLagStep = isPreview ? 0.22 : 0.35;
  const postJanazahEnd = janazahDoneInDespawn + unfoldPause + sitLagStep * 2 + sitDur;
  const despawnDur = Math.max(10, state.despawnDurationSec || (isPreview ? 60 : 1200));
  const de =
    state.despawnElapsedSec !== undefined
      ? state.despawnElapsedSec
      : clamp01(state.despawnProgress || 0) * despawnDur;
  return {
    isPreview,
    de,
    janazahStartInDespawn,
    janazahDur,
    janazahDoneInDespawn,
    preRiseDur,
    unfoldPause,
    sitDur,
    sitLagStep,
    postJanazahEnd,
    inWindow:
      state.phase === 'DESPAWNING' &&
      (Boolean(state.janazahActive) ||
        (de >= janazahStartInDespawn - preRiseDur - 0.1 && de <= postJanazahEnd + 0.2)),
  };
}

/**
 * Evaluates authentic Janazah (Funeral) prayer pose:
 * Standing ONLY (zero ruku, zero sujood, zero kneeling),
 * 4 consecutive Takbeers (raising hands at each Takbeer, folding hands in between),
 * followed by brief standing Tasleem right & left.
 */
export function evaluateJanazahPose(
  janazahElapsedSec,
  janazahDurSec = 64,
  out = createEmptySalahPose(),
  oscTime = 0
) {
  const dur = Math.max(8, janazahDurSec || 64);
  const u = clamp01((janazahElapsedSec || 0) / dur);

  out.takbirRaise = 0;
  out.qiyamFold = 1;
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
  out.rukn = 'janazah_qiyam';

  // Subtle natural standing sway/breathing
  void oscTime;

  // 4 consecutive Takbeers evenly spaced in [0.00..0.88], Tasleem in [0.88..1.00]
  const takbirStarts = [0.0, 0.22, 0.44, 0.66];
  const raiseWindow = 0.065;
  for (let i = 0; i < 4; i++) {
    const dt = u - takbirStarts[i];
    if (dt >= 0 && dt < raiseWindow) {
      const p = dt / raiseWindow;
      const amt = p < 0.42 ? cubicEaseInOut(0, 1, p / 0.42) : 1 - cubicEaseInOut(0, 1, (p - 0.42) / 0.58);
      out.takbirRaise = amt;
      if (i === 0) {
        out.qiyamFold = p < 0.42 ? 0 : cubicEaseInOut(0, 1, (p - 0.42) / 0.58);
      } else {
        out.qiyamFold = 1 - amt * 0.85;
      }
      out.rakahIndex = i + 1;
      out.rukn = 'janazah_takbir';
      return out;
    }
    if (dt >= raiseWindow && i < 3 && u < takbirStarts[i + 1]) {
      out.rakahIndex = i + 1;
      out.rukn = 'janazah_qiyam';
      return out;
    }
  }

  if (u < 0.88) {
    out.rakahIndex = 4;
    out.rukn = 'janazah_qiyam';
    return out;
  }

  // Brief standing Tasleem right, then left
  out.rakahIndex = 4;
  out.rukn = 'janazah_tasleem';
  const t = (u - 0.88) / 0.12;
  if (t < 0.46) {
    out.tasleemYaw = -MAKKAH_TASLEEM_YAW_RAD * cubicEaseInOut(0, 1, t / 0.46);
  } else if (t < 0.56) {
    out.tasleemYaw = -MAKKAH_TASLEEM_YAW_RAD * (1 - cubicEaseInOut(0, 1, (t - 0.46) / 0.10));
  } else {
    out.tasleemYaw = MAKKAH_TASLEEM_YAW_RAD * Math.sin(clamp01((t - 0.56) / 0.44) * Math.PI);
  }
  return out;
}

function evaluateIndividualSunnahPose(localFrac, rakahs, out, oscTime) {
  const r = rakahs === 4 ? 4 : 2;
  const tl = getAuthenticPrayerTimeline(r);
  const elapsed = clamp01(localFrac) * tl.totalDurationSec;
  evaluateAuthenticCongregationPose(elapsed, r, out, oscTime, 'PRAYING', 1);
  return out;
}

const LIVE_PRE_SUNNAH_STARTS = [0.2, 10.0, 25.0, 50.0, 90.0, 135.0];

function evaluateCohortLifecyclePose(cohortIdx, state, out, oscTime) {
  if (state.phase === 'ADHAN_PREPARATION') {
    const isPreview = Boolean(state.isPreview);
    if (state.isPreAdhan) {
      evaluateAuthenticCongregationPose(0, 2, out, oscTime, 'PREP_SIT', 1);
      out.rukn = 'prep_sit';
      return out;
    }

    if (state.isAdhanActive) {
      evaluateAuthenticCongregationPose(0, 2, out, oscTime, 'PREP_SIT', 1);
      out.rukn = 'adhan_sit';
      return out;
    }

    const postAdhanSec = state.postAdhanSec ?? 0;
    const postAdhanTotalSec = Math.max(4, state.postAdhanTotalSec || 600);
    const preSunnahRakahs = state.preSunnahRakahs === 4 ? 4 : 2;

    const maxSunnahEnd = Math.max(
      2.5,
      postAdhanTotalSec - (isPreview ? 2.0 : 20.0)
    );
    const rawStart = isPreview
      ? 0.2 + cohortIdx * 0.55
      : LIVE_PRE_SUNNAH_STARTS[cohortIdx];
    const riseDur = isPreview ? 0.55 : 1.4;
    const rawDur = isPreview
      ? (preSunnahRakahs === 4 ? 12.5 : 10.2)
      : (preSunnahRakahs === 4 ? 115.0 : 62.0);
    const sStart = Math.min(rawStart, maxSunnahEnd * 0.35);
    const sDur = Math.min(rawDur, Math.max(2.0, maxSunnahEnd - sStart - riseDur));

    if (postAdhanSec < sStart) {
      evaluateAuthenticCongregationPose(0, 2, out, oscTime, 'PREP_SIT', 1);
      out.rukn = 'prep_sit';
      return out;
    }
    if (postAdhanSec < sStart + riseDur) {
      const sb = clamp01((postAdhanSec - sStart) / riseDur);
      evaluateAuthenticCongregationPose(0, 2, out, oscTime, 'PREP_STAND', sb);
      out.rukn = 'pre_sunnah';
      return out;
    }
    if (postAdhanSec < sStart + riseDur + sDur) {
      evaluateIndividualSunnahPose(
        (postAdhanSec - sStart - riseDur) / sDur,
        preSunnahRakahs,
        out,
        oscTime
      );
      out.rukn = 'pre_sunnah';
      return out;
    }
    evaluateAuthenticCongregationPose(0, 2, out, oscTime, 'PREP_SIT', 1);
    out.rukn = 'post_sunnah_sit';
    return out;
  }

  if (state.phase === 'POST_PRAYER_PEACE') {
    evaluateAuthenticCongregationPose(
      state.prayerElapsedSec,
      state.rakahs,
      out,
      oscTime,
      'POST_PEACE',
      1
    );
    out.rukn = 'post_peace';
    return out;
  }

  if (state.phase === 'DESPAWNING') {
    const jt = getJanazahLifecycleTiming(state);
    const isPreview = jt.isPreview;
    const isJanazahCohort = cohortIdx === 2 || cohortIdx === 3 || cohortIdx === 4;

    // During Janazah prayer (+3 min after Tasleem), cohorts 2, 3, 4 stand in sync with the Imam (4 Takbeers, no ruku/sujood)
    if (state.janazahActive && isJanazahCohort) {
      const lag = (cohortIdx - 2) * (isPreview ? 0.08 : 0.18);
      const jElapsed = Math.max(0, (state.janazahElapsedSec || 0) - lag);
      const jDur = state.janazahDurationSec || (isPreview ? 16 : 64);
      evaluateJanazahPose(jElapsed, jDur, out, oscTime);
      return out;
    }

    const de = jt.de;
    if (isJanazahCohort) {
      // Smooth calm stand-up right before Janazah begins
      if (de >= jt.janazahStartInDespawn - jt.preRiseDur && de < jt.janazahStartInDespawn) {
        const riseLag = (cohortIdx - 2) * (isPreview ? 0.10 : 0.22);
        const riseStart = jt.janazahStartInDespawn - jt.preRiseDur + riseLag * 0.5;
        const riseSpan = Math.max(0.4, jt.janazahStartInDespawn - riseStart);
        const sb = clamp01((de - riseStart) / riseSpan);
        evaluateAuthenticCongregationPose(0, 2, out, oscTime, 'PREP_STAND', sb);
        out.qiyamFold = 0;
        out.rukn = 'janazah_stand';
        return out;
      }

      // Smooth & calm sit-down after Janazah Tasleem for remaining worshippers
      if (de >= jt.janazahDoneInDespawn && de < jt.postJanazahEnd) {
        const postJanazahSec = de - jt.janazahDoneInDespawn;
        const sitLag = (cohortIdx - 2) * jt.sitLagStep;
        const localPost = Math.max(0, postJanazahSec - sitLag);
        if (localPost < jt.unfoldPause) {
          evaluateAuthenticCongregationPose(0, 2, out, oscTime, 'PREP_STAND', 1.0);
          out.qiyamFold = 1.0 - cubicEaseInOut(0, 1, clamp01(localPost / jt.unfoldPause));
          out.rukn = 'post_janazah_stand';
          return out;
        }
        const sitFrac = clamp01((localPost - jt.unfoldPause) / jt.sitDur);
        const sb = 1.0 - sitFrac;
        evaluateAuthenticCongregationPose(0, 2, out, oscTime, 'PREP_STAND', sb);
        out.qiyamFold = 0;
        out.rukn = sitFrac < 0.88 ? 'post_janazah_sit' : 'dispersing';
        return out;
      }
    }

    const postSunnahRakahs = state.postSunnahRakahs || 0;
    if (postSunnahRakahs <= 0 || cohortIdx === 5) {
      evaluateAuthenticCongregationPose(0, 2, out, oscTime, 'PREP_SIT', 1);
      out.rukn = 'dispersing';
      return out;
    }
    const s0 = isPreview ? cohortIdx * 0.22 : cohortIdx * 0.35;
    const riseDur = isPreview ? 0.7 : 1.4;
    const sunnahDur = isPreview ? 11.8 : 62.0;
    const s1 = s0 + riseDur;
    const s2 = s1 + sunnahDur;

    if (de < s0) {
      evaluateAuthenticCongregationPose(0, 2, out, oscTime, 'POST_PEACE', 1);
      out.rukn = 'post_peace';
    } else if (de < s1) {
      evaluateAuthenticCongregationPose(0, 2, out, oscTime, 'PREP_STAND', clamp01((de - s0) / riseDur));
      out.rukn = 'post_sunnah';
    } else if (de < s2) {
      evaluateIndividualSunnahPose((de - s1) / sunnahDur, postSunnahRakahs, out, oscTime);
      out.rukn = 'post_sunnah';
    } else {
      evaluateAuthenticCongregationPose(0, 2, out, oscTime, 'PREP_SIT', 1);
      out.rukn = 'dispersing';
    }
    return out;
  }

  evaluateAuthenticCongregationPose(
    state.prayerElapsedSec,
    state.rakahs,
    out,
    oscTime,
    'PRAYING',
    1
  );
  return out;
}

// ── GPU Geometry Baking Helpers ──────────────────────────────────────────────

function writePackedPaletteCols(arrA, arrB, idx, skinHex, upperHex, lowerHex, armHex, headHex) {
  const o = idx * 4;
  const sR = (skinHex >> 16) & 255;
  const sG = (skinHex >> 8) & 255;
  const sB = skinHex & 255;
  const uR = (upperHex >> 16) & 255;
  const uG = (upperHex >> 8) & 255;
  const uB = upperHex & 255;
  const lR = (lowerHex >> 16) & 255;
  const lG = (lowerHex >> 8) & 255;
  const lB = lowerHex & 255;
  const aR = (armHex >> 16) & 255;
  const aG = (armHex >> 8) & 255;
  const aB = armHex & 255;
  const hR = (headHex >> 16) & 255;
  const hG = (headHex >> 8) & 255;
  const hB = headHex & 255;

  arrA[o] = sR * 256 + sG;
  arrA[o + 1] = sB * 256 + uR;
  arrA[o + 2] = uG * 256 + uB;
  arrA[o + 3] = lR * 256 + lG;

  arrB[o] = lB * 256 + aR;
  arrB[o + 1] = aG * 256 + aB;
  arrB[o + 2] = hR * 256 + hG;
  arrB[o + 3] = hB;
}

function mergeBoneParts(parts) {
  let totalVerts = 0;
  const prepared = [];

  for (let p = 0; p < parts.length; p++) {
    const part = parts[p];
    const src = part.geo.index ? part.geo.toNonIndexed() : part.geo;
    const pos = src.getAttribute('position');
    if (!pos) continue;
    if (!src.getAttribute('normal')) {
      src.computeVertexNormals();
    }
    const norm = src.getAttribute('normal');
    const uv = src.getAttribute('uv');
    const ox = part.offset ? part.offset[0] : 0;
    const oy = part.offset ? part.offset[1] : 0;
    const oz = part.offset ? part.offset[2] : 0;

    prepared.push({
      pos,
      norm,
      uv,
      count: pos.count,
      boneId: part.boneId,
      roleId: part.roleId !== undefined ? part.roleId : 0,
      colChan: part.colChan !== undefined ? part.colChan : 0,
      ox,
      oy,
      oz,
      ownsTemp: src !== part.geo,
      tempGeo: src,
    });
    totalVerts += pos.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const boneParts = new Float32Array(totalVerts * 3);

  let cursor = 0;
  for (let p = 0; p < prepared.length; p++) {
    const item = prepared[p];
    const { pos, norm, uv, count, boneId, roleId, colChan, ox, oy, oz } = item;
    for (let i = 0; i < count; i++) {
      const idx = cursor + i;
      positions[idx * 3] = pos.getX(i) + ox;
      positions[idx * 3 + 1] = pos.getY(i) + oy;
      positions[idx * 3 + 2] = pos.getZ(i) + oz;

      normals[idx * 3] = norm.getX(i);
      normals[idx * 3 + 1] = norm.getY(i);
      normals[idx * 3 + 2] = norm.getZ(i);

      if (uv) {
        uvs[idx * 2] = uv.getX(i);
        uvs[idx * 2 + 1] = uv.getY(i);
      }
      boneParts[idx * 3] = boneId;
      boneParts[idx * 3 + 1] = roleId;
      boneParts[idx * 3 + 2] = colChan;
    }
    cursor += count;
    if (item.ownsTemp) {
      item.tempGeo.dispose();
    }
  }

  const outGeo = new THREE.BufferGeometry();
  outGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  outGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  outGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  outGeo.setAttribute('aBonePart', new THREE.BufferAttribute(boneParts, 3));
  return outGeo;
}

/**
 * Shares base vertex buffers across spatial sectors with zero extra geometry memory.
 */
function createSectorSharedGeometry(baseGeo) {
  const g = new THREE.BufferGeometry();
  const attrs = baseGeo.attributes;
  for (const key in attrs) {
    g.setAttribute(key, attrs[key]);
  }
  if (baseGeo.index) {
    g.setIndex(baseGeo.index);
  }
  return g;
}

function upperBoundOrder(orderArr, maxOrder) {
  let lo = 0;
  let hi = orderArr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (orderArr[mid] <= maxOrder) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function getSecondFloorHeightAt(x, z) {
  if (x >= 59.5) return 7.36;
  if (z <= -60.5) return 7.645;
  return 6.18;
}

function resolveSecondFloorObstacles2D(x, z, radius, out) {
  let rx = x;
  let rz = z;
  if (rx >= 59.5 && Math.abs(rz) <= 60.5) {
    rx = Math.max(60.8 + radius, Math.min(86.0 - radius, rx));
    rz = Math.max(-59.2 + radius, Math.min(59.2 - radius, rz));
    if (Math.abs(rz) < 57.5 && Math.abs(rx - 73.4) > 1.8 && Math.abs(rx - 73.4) < 3.4) {
      rx = rx < 73.4 ? 73.4 - 3.4 - radius : 73.4 + 3.4 + radius;
    }
  } else if (rz <= -60.5) {
    rz = Math.max(-100.4 + radius, Math.min(-61.6 - radius, rz));
    if (rx < 0) {
      rx = Math.max(-54.4 + radius, Math.min(-11.6 - radius, rx));
    } else {
      rx = Math.max(11.6 + radius, Math.min(54.4 - radius, rx));
    }
  } else {
    if (rx > 57.5 - radius) rx = 57.5 - radius;
    const r = Math.hypot(rx, rz);
    if (r > 1e-4) {
      const rMin = 44.2 + radius;
      const rMax = 55.4 - radius;
      if (r < rMin) {
        const s = rMin / r;
        rx *= s;
        rz *= s;
      } else if (r > rMax) {
        const s = rMax / r;
        rx *= s;
        rz *= s;
      }
    }
  }
  out.x = rx;
  out.z = rz;
}

function getMakkahSectorId(x, z, zone, isSecondFloor = false) {
  if (isSecondFloor) {
    if (x >= 59.0 && Math.abs(z) <= 60.5) return 12;
    if (z <= -60.5) return 13;
    return z >= 0 || x < 0 ? 14 : 15;
  }
  if (zone === 0) return x * x + z * z <= 28 * 28 ? 0 : 1;
  if (zone === 2) return 2;
  if (zone === 1) {
    if (z < -43) return x < -10 ? 3 : 4;
    if (z >= 40) return 5;
    return x < 0 ? 6 : 7;
  }
  if (z >= 80) return 8;
  if (z <= -95) return 9;
  return x < 0 ? 10 : 11;
}

function createGpuCrowdMaterial(baseMat, sharedUniforms) {
  const mat = baseMat.clone();
  const isShadow = Boolean(sharedUniforms.isShadow);
  mat.customProgramCacheKey = () => (isShadow ? 'makkah_cong_shadow_v8' : 'makkah_cong_lambert_v8');

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWaveShadow = sharedUniforms.uWaveShadow;
    shader.uniforms.uOrderMin = sharedUniforms.uOrderMin;
    shader.uniforms.uOrderMax = sharedUniforms.uOrderMax;
    shader.uniforms.uUseCohort = sharedUniforms.uUseCohort;

    if (isShadow) {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
attribute vec4 aCrowdSpec;
attribute float aNearHide;
uniform vec4 uWaveShadow[${WAVE_BUCKET_COUNT}];
uniform float uOrderMin;
uniform float uOrderMax;
uniform float uUseCohort;
`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
#ifdef USE_INSTANCING
  float mkOrderS = aCrowdSpec.z;
  float mkVisS = step(0.5, 1.0 - aNearHide) * step(uOrderMin, mkOrderS) * step(mkOrderS, uOrderMax);
  if (mkVisS <= 0.001) {
    transformed = vec3(0.0);
  } else {
    float mkCohAttrS = aCrowdSpec.y;
    float mkIqS = floor((mkCohAttrS + 0.25) / 8.0);
    float mkCohS = mkCohAttrS - mkIqS * 8.0;
    float mkRawBucketS = (uUseCohort > 1.5) ? mkIqS : (uUseCohort > 0.5) ? mkCohS : aCrowdSpec.x;
    int mkWaveS = clamp(int(mkRawBucketS + 0.5), 0, ${WAVE_BUCKET_COUNT - 1});
    vec4 mkSh = uWaveShadow[mkWaveS];
    transformed.x *= mkSh.y;
    transformed.z *= mkSh.z;
    transformed.x += mkSh.w;
    transformed.z += mkSh.x;
    transformed.y += 0.016;
  }
#endif
`
        );
      return;
    }

    shader.uniforms.uBonePosScale = sharedUniforms.uBonePosScale;
    shader.uniforms.uBoneQuat = sharedUniforms.uBoneQuat;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec3 aBonePart;
attribute vec4 aCrowdSpec;
attribute float aNearHide;
attribute vec4 aColsA;
attribute vec4 aColsB;
varying vec3 vPartTint;
uniform vec4 uBonePosScale[${TOTAL_BONE_UNIFORMS}];
uniform vec4 uBoneQuat[${TOTAL_BONE_UNIFORMS}];
uniform float uOrderMin;
uniform float uOrderMax;
uniform float uUseCohort;

vec3 mkQuatRotate(vec4 q, vec3 v) {
  return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}

vec3 mkSrgbToLin(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}

vec2 mkUnpack2(float p) {
  float hi = floor((p + 0.25) / 256.0);
  float lo = clamp(p - hi * 256.0, 0.0, 255.0);
  return vec2(hi, lo) / 255.0;
}
`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
#ifdef USE_INSTANCING
  float mkCohAttrN = aCrowdSpec.y;
  float mkIqN = floor((mkCohAttrN + 0.25) / 8.0);
  float mkCohN = mkCohAttrN - mkIqN * 8.0;
  float mkRawBucketN = (uUseCohort > 1.5) ? mkIqN : (uUseCohort > 0.5) ? mkCohN : aCrowdSpec.x;
  int mkWaveN = clamp(int(mkRawBucketN + 0.5), 0, ${WAVE_BUCKET_COUNT - 1});
  int mkBoneN = clamp(int(aBonePart.x + 0.5), 0, ${BONES_PER_WAVE - 1});
  vec4 mkQN = uBoneQuat[mkWaveN * ${BONES_PER_WAVE} + mkBoneN];
  objectNormal = mkQuatRotate(mkQN, objectNormal);
#endif
`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vPartTint = vec3(1.0);
#ifdef USE_INSTANCING
  float mkMetaY = floor((aCrowdSpec.w + 0.25) / 8.0);
  float mkMetaX = aCrowdSpec.w - mkMetaY * 8.0;
  float mkRole = aBonePart.y;
  float mkRoleVis = 1.0;
  if (mkRole > 9.5) {
    mkRoleVis = step(0.5, mkMetaX) * step(mkMetaX, 2.5);
  } else if (mkRole > 7.5) {
    mkRoleVis = step(1.5, mkMetaY);
  } else if (mkRole > 6.5) {
    mkRoleVis = step(abs(mkMetaY - 1.0), 0.25);
  } else if (mkRole > 5.5) {
    mkRoleVis = step(mkMetaY, 0.5);
  } else if (mkRole > 4.5) {
    mkRoleVis = step(abs(mkMetaX - 3.0), 0.25);
  } else if (mkRole > 3.5) {
    mkRoleVis = step(abs(mkMetaX - 2.0), 0.25);
  } else if (mkRole > 2.5) {
    mkRoleVis = step(abs(mkMetaX - 1.0), 0.25);
  } else if (mkRole > 1.5) {
    mkRoleVis = step(mkMetaX, 0.5);
  } else if (mkRole > 0.5) {
    mkRoleVis = step(0.5, mkMetaX);
  }

  float mkOrder = aCrowdSpec.z;
  float mkVis = mkRoleVis * step(0.5, 1.0 - aNearHide) * step(uOrderMin, mkOrder) * step(mkOrder, uOrderMax);
  float mkCohAttr = aCrowdSpec.y;
  float mkIq = floor((mkCohAttr + 0.25) / 8.0);
  float mkCoh = mkCohAttr - mkIq * 8.0;
  float mkRawBucket = (uUseCohort > 1.5) ? mkIq : (uUseCohort > 0.5) ? mkCoh : aCrowdSpec.x;
  int mkWave = clamp(int(mkRawBucket + 0.5), 0, ${WAVE_BUCKET_COUNT - 1});
  int mkBone = clamp(int(aBonePart.x + 0.5), 0, ${BONES_PER_WAVE - 1});
  int mkIdx = mkWave * ${BONES_PER_WAVE} + mkBone;
  vec4 mkPS = uBonePosScale[mkIdx];
  vec4 mkQ = uBoneQuat[mkIdx];
  if (mkVis <= 0.5 || mkPS.w <= 0.0005) {
    transformed = vec3(0.0);
  } else {
    transformed.y *= mkPS.w;
    transformed = mkQuatRotate(mkQ, transformed) + mkPS.xyz;
    float mkChan = aBonePart.z;
    vec3 mkPartCol;
    if (mkChan > 3.5) {
      mkPartCol = vec3(mkUnpack2(aColsB.z), clamp(aColsB.w, 0.0, 255.0) / 255.0);
    } else if (mkChan > 2.5) {
      mkPartCol = vec3(mkUnpack2(aColsB.x).y, mkUnpack2(aColsB.y));
    } else if (mkChan > 1.5) {
      mkPartCol = vec3(mkUnpack2(aColsA.w), mkUnpack2(aColsB.x).x);
    } else if (mkChan > 0.5) {
      mkPartCol = vec3(mkUnpack2(aColsA.y).y, mkUnpack2(aColsA.z));
    } else {
      mkPartCol = vec3(mkUnpack2(aColsA.x), mkUnpack2(aColsA.y).x);
    }
    vPartTint = mkSrgbToLin(mkPartCol);
  }
#endif
`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vPartTint;
`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
diffuseColor.rgb *= vPartTint;
`
      );
  };

  return mat;
}

function createGpuWalkMaterial(baseMat, isShadow = false) {
  const mat = baseMat.clone();
  mat.customProgramCacheKey = () => (isShadow ? 'makkah_walk_shadow_v4' : 'makkah_walk_lambert_v4');

  mat.onBeforeCompile = (shader) => {
    if (isShadow) {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
attribute vec4 aWalkAnim;
`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
#ifdef USE_INSTANCING
  transformed.y += 0.016;
  transformed.x *= mix(1.0, 0.85, aWalkAnim.z);
  transformed.z *= mix(1.05, 0.88, aWalkAnim.z);
#endif
`
        );
      return;
    }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec3 aBonePart;
attribute vec4 aWalkAnim;
attribute vec4 aColsA;
attribute vec4 aColsB;
attribute vec2 aMeta;
varying vec3 vWalkTint;

vec3 mkRotX(vec3 v, float ang) {
  float c = cos(ang);
  float s = sin(ang);
  return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
}

vec3 mkWalkSrgbToLin(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}

vec2 mkWalkUnpack2(float p) {
  float hi = floor((p + 0.25) / 256.0);
  float lo = clamp(p - hi * 256.0, 0.0, 255.0);
  return vec2(hi, lo) / 255.0;
}
`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
#ifdef USE_INSTANCING
  int wBoneN = clamp(int(aBonePart.x + 0.5), 0, 5);
  float wAngN = 0.0;
  float wSwingN = sin(aWalkAnim.x) * aWalkAnim.y;
  if (wBoneN == 1) wAngN = wSwingN * 0.44;
  else if (wBoneN == 2) wAngN = -wSwingN * 0.44;
  else if (wBoneN == 3) wAngN = -wSwingN * 0.48;
  else if (wBoneN == 4) wAngN = wSwingN * 0.48;
  if (abs(wAngN) > 0.0001) {
    objectNormal = mkRotX(objectNormal, wAngN);
  }
#endif
`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vWalkTint = vec3(1.0);
#ifdef USE_INSTANCING
  float wRole = aBonePart.y;
  float wRoleVis = 1.0;
  if (wRole > 9.5) {
    wRoleVis = step(0.5, aMeta.x) * step(aMeta.x, 2.5);
  } else if (wRole > 8.5) {
    wRoleVis = step(2.5, aMeta.y);
  } else if (wRole > 7.5) {
    wRoleVis = step(1.5, aMeta.y);
  } else if (wRole > 6.5) {
    wRoleVis = step(abs(aMeta.y - 1.0), 0.25);
  } else if (wRole > 5.5) {
    wRoleVis = step(aMeta.y, 0.5);
  } else if (wRole > 4.5) {
    wRoleVis = step(abs(aMeta.x - 3.0), 0.25);
  } else if (wRole > 3.5) {
    wRoleVis = step(abs(aMeta.x - 2.0), 0.25);
  } else if (wRole > 2.5) {
    wRoleVis = step(abs(aMeta.x - 1.0), 0.25);
  } else if (wRole > 1.5) {
    wRoleVis = step(aMeta.x, 0.5);
  } else if (wRole > 0.5) {
    wRoleVis = step(0.5, aMeta.x);
  }

  if (wRoleVis <= 0.5) {
    transformed = vec3(0.0);
  } else {
    int wBone = clamp(int(aBonePart.x + 0.5), 0, 5);
    float wSwing = sin(aWalkAnim.x) * aWalkAnim.y;
    float standT = clamp(aWalkAnim.z, 0.0, 1.0);
    if (wBone == 1) {
      vec3 pv = vec3(0.195, 1.37, 0.0);
      transformed = mkRotX(transformed - pv, wSwing * 0.44) + pv;
    } else if (wBone == 2) {
      vec3 pv = vec3(-0.195, 1.37, 0.0);
      transformed = mkRotX(transformed - pv, -wSwing * 0.44) + pv;
    } else if (wBone == 3) {
      vec3 pv = vec3(0.086, 0.85, 0.0);
      transformed = mkRotX(transformed - pv, -wSwing * 0.48) + pv;
    } else if (wBone == 4) {
      vec3 pv = vec3(-0.086, 0.85, 0.0);
      transformed = mkRotX(transformed - pv, wSwing * 0.48) + pv;
    } else if (wBone == 5) {
      float hemT = clamp((0.78 - position.y) / 0.72, 0.0, 1.0);
      transformed.z += wSwing * 0.055 * hemT;
    }
    transformed.y += abs(sin(aWalkAnim.x)) * 0.028 * aWalkAnim.y;
    if (standT < 0.999) {
      float crouch = 1.0 - standT;
      transformed.y *= mix(1.0, 0.62, crouch);
      transformed.z -= crouch * 0.09 * clamp(1.0 - position.y * 0.65, 0.0, 1.0);
    }
    float wChan = aBonePart.z;
    vec3 wCol;
    if (wChan > 3.5) {
      wCol = vec3(mkWalkUnpack2(aColsB.z), clamp(aColsB.w, 0.0, 255.0) / 255.0);
    } else if (wChan > 2.5) {
      wCol = vec3(mkWalkUnpack2(aColsB.x).y, mkWalkUnpack2(aColsB.y));
    } else if (wChan > 1.5) {
      wCol = vec3(mkWalkUnpack2(aColsA.w), mkWalkUnpack2(aColsB.x).x);
    } else if (wChan > 0.5) {
      wCol = vec3(mkWalkUnpack2(aColsA.y).y, mkWalkUnpack2(aColsA.z));
    } else {
      wCol = vec3(mkWalkUnpack2(aColsA.x), mkWalkUnpack2(aColsA.y).x);
    }
    vWalkTint = mkWalkSrgbToLin(wCol);
  }
#endif
`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWalkTint;
`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
diffuseColor.rgb *= vWalkTint;
`
      );
  };

  return mat;
}

function lerpAngle(a, b, t) {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

// ── Reusable Math Scratch (Zero Per-Frame GC) ────────────────────────────────
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
const _tmpMat = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _tmpColor = new THREE.Color();
const _tmpSphere = new THREE.Sphere(new THREE.Vector3(), 2.6);

const _flowOut = { x: 0, z: 0, bottleneck: 0 };
const _sepOut = { x: 0, z: 0, nearCount: 0 };
const _spawnOut = {
  x: 0,
  z: 0,
  approachX: 0,
  approachZ: 0,
  gateX: 0,
  gateZ: 0,
  entryX: 0,
  entryZ: 0,
  inX: 0,
  inZ: -1,
  clearHalfW: 3.0,
  useGateWaypoint: false,
};
const _obsOut = { x: 0, z: 0 };
const _slideOut = { x: 0, z: 0 };
const _doorOut = { x: 0, z: 0 };
const _steerOut = { x: 0, z: 0 };

const _qTorsoT1 = new THREE.Quaternion();
const _qShLocalT1 = new THREE.Quaternion();
const _qUpperWorldT1 = new THREE.Quaternion();
const _qElbLocalT1 = new THREE.Quaternion();
const _qForearmWorldT1 = new THREE.Quaternion();
const _vElbowOffsetT1 = new THREE.Vector3();
const _vShPosT1 = new THREE.Vector3();
const _vElbPosT1 = new THREE.Vector3();

const _tier1Pose = createEmptySalahPose();
const _tier1Frame = createEmptyCrowdPrayerFrame();
const _tier0Pose = createEmptySalahPose();
const _tier0PoseTail = createEmptySalahPose();
const _tier0Joints = createEmptyHeroPrayerJoints();
const _tier0MaleOpts = { isFemale: false };
const _tier0FemaleOpts = { isFemale: true };
const _tier0Upper = createArticulatedPrayerUpperTransforms();

function writeTier1ArticulatedArmBones(pose, frame, bonePS, boneQ, base) {
  const kneel = pose.kneelAmt < 0 ? 0 : pose.kneelAmt > 1 ? 1 : pose.kneelAmt;
  const standEnv = 1 - kneel;
  const suj = (pose.sujoodAmt < 0 ? 0 : pose.sujoodAmt > 1 ? 1 : pose.sujoodAmt) * kneel;
  const sit = kneel * (1 - suj);

  const ruku = (pose.rukuAmt < 0 ? 0 : pose.rukuAmt > 1 ? 1 : pose.rukuAmt) * standEnv;
  const uprightEnv = standEnv * (1 - ruku);
  const tak = (pose.takbirRaise < 0 ? 0 : pose.takbirRaise > 1 ? 1 : pose.takbirRaise) * uprightEnv;
  const qiy =
    (pose.qiyamFold < 0 ? 0 : pose.qiyamFold > 1 ? 1 : pose.qiyamFold) *
    uprightEnv *
    (1 - tak * 0.85);
  const neut = Math.max(0, uprightEnv - tak - qiy);
  const tash = pose.tashahhudAmt * sit;

  const sxL =
    -0.06 * neut - 0.64 * tak - 0.18 * qiy - 0.78 * ruku - 0.34 * sit - 1.36 * suj;
  const syL =
    0.0 * neut + 0.16 * tak - 1.03 * qiy - 0.65 * ruku + 0.07 * sit - 0.15 * suj;
  const szL =
    0.09 * neut + 0.44 * tak + 0.34 * qiy - 0.04 * ruku - 0.15 * sit + 1.48 * suj;

  const exL =
    -0.18 * neut - 2.14 * tak - 1.79 * qiy - 0.14 * ruku - 0.08 * sit - 2.05 * suj;
  const eyL =
    0.0 * neut - 0.14 * tak - 0.14 * qiy + 0.1 * ruku - 0.02 * sit + 0.05 * suj;
  const ezL =
    0.0 * neut - 0.26 * tak - 0.14 * qiy - 0.2 * ruku - 0.02 * sit + 0.08 * suj;

  const sxR =
    -0.06 * neut -
    0.64 * tak -
    0.25 * qiy -
    0.78 * ruku +
    lerp(-0.34, -0.41, tash) * sit -
    1.36 * suj;
  const syR =
    0.0 * neut -
    0.16 * tak +
    1.13 * qiy +
    0.65 * ruku +
    lerp(-0.07, 0.26, tash) * sit +
    0.15 * suj;
  const szR =
    -0.09 * neut -
    0.44 * tak -
    0.35 * qiy +
    0.04 * ruku +
    lerp(0.15, 0.14, tash) * sit -
    1.48 * suj;

  const exR =
    -0.18 * neut - 2.14 * tak - 1.66 * qiy - 0.14 * ruku - 0.08 * sit - 2.05 * suj;
  const eyR =
    0.0 * neut + 0.14 * tak + 0.13 * qiy - 0.1 * ruku + lerp(0.02, -0.02, tash) * sit - 0.05 * suj;
  const ezR =
    0.0 * neut + 0.26 * tak + 0.01 * qiy + 0.2 * ruku + lerp(0.02, 0.04, tash) * sit - 0.08 * suj;

  _tmpEuler.set(frame.torsoRx, 0, 0, 'XYZ');
  _qTorsoT1.setFromEuler(_tmpEuler);

  _vShPosT1.set(0.195, frame.armLY, frame.armLZ + 0.008 * qiy);
  _tmpEuler.set(sxL, syL, szL, 'XYZ');
  _qShLocalT1.setFromEuler(_tmpEuler);
  _qUpperWorldT1.multiplyQuaternions(_qTorsoT1, _qShLocalT1);

  _vElbowOffsetT1.set(0, -0.26, 0).applyQuaternion(_qUpperWorldT1);
  _vElbPosT1.addVectors(_vShPosT1, _vElbowOffsetT1);
  _tmpEuler.set(exL, eyL, ezL, 'XYZ');
  _qElbLocalT1.setFromEuler(_tmpEuler);
  _qForearmWorldT1.multiplyQuaternions(_qUpperWorldT1, _qElbLocalT1);

  bonePS[base + 4].set(_vShPosT1.x, _vShPosT1.y, _vShPosT1.z, 1);
  boneQ[base + 4].set(_qUpperWorldT1.x, _qUpperWorldT1.y, _qUpperWorldT1.z, _qUpperWorldT1.w);
  bonePS[base + 6].set(_vElbPosT1.x, _vElbPosT1.y, _vElbPosT1.z, 1);
  boneQ[base + 6].set(
    _qForearmWorldT1.x,
    _qForearmWorldT1.y,
    _qForearmWorldT1.z,
    _qForearmWorldT1.w
  );

  _vShPosT1.set(-0.195, frame.armRY, frame.armRZ);
  _tmpEuler.set(sxR, syR, szR, 'XYZ');
  _qShLocalT1.setFromEuler(_tmpEuler);
  _qUpperWorldT1.multiplyQuaternions(_qTorsoT1, _qShLocalT1);

  _vElbowOffsetT1.set(0, -0.26, 0).applyQuaternion(_qUpperWorldT1);
  _vElbPosT1.addVectors(_vShPosT1, _vElbowOffsetT1);
  _tmpEuler.set(exR, eyR, ezR, 'XYZ');
  _qElbLocalT1.setFromEuler(_tmpEuler);
  _qForearmWorldT1.multiplyQuaternions(_qUpperWorldT1, _qElbLocalT1);

  bonePS[base + 5].set(_vShPosT1.x, _vShPosT1.y, _vShPosT1.z, 1);
  boneQ[base + 5].set(_qUpperWorldT1.x, _qUpperWorldT1.y, _qUpperWorldT1.z, _qUpperWorldT1.w);
  bonePS[base + 7].set(_vElbPosT1.x, _vElbPosT1.y, _vElbPosT1.z, 1);
  boneQ[base + 7].set(
    _qForearmWorldT1.x,
    _qForearmWorldT1.y,
    _qForearmWorldT1.z,
    _qForearmWorldT1.w
  );
}

function applyMakkahTakbirJoints(pose, j) {
  const kneel = pose.kneelAmt < 0 ? 0 : pose.kneelAmt > 1 ? 1 : pose.kneelAmt;
  const ruku = pose.rukuAmt < 0 ? 0 : pose.rukuAmt > 1 ? 1 : pose.rukuAmt;
  const takbir =
    (pose.takbirRaise < 0 ? 0 : pose.takbirRaise > 1 ? 1 : pose.takbirRaise) *
    (1 - kneel) *
    (1 - ruku);
  if (takbir <= 0.001) return;

  j.armL_sx += (-0.58 - -1.02) * takbir;
  j.armL_sy += (0.16 - 0.38) * takbir;
  j.armL_sz += (0.44 - 0.49) * takbir;
  j.armL_ex += (-2.04 - -2.44) * takbir;
  j.armL_ey += (-0.12 - -0.26) * takbir;
  j.armL_ez += (-0.26 - -0.34) * takbir;
  j.wristL_rx += (0.431 - 0.38) * takbir;
  j.wristL_ry += (-0.939 - -0.61) * takbir;
  j.wristL_rz += (1.221 - 0.32) * takbir;

  j.armR_sx += (-0.58 - -1.02) * takbir;
  j.armR_sy += (-0.16 - -0.38) * takbir;
  j.armR_sz += (-0.44 - -0.49) * takbir;
  j.armR_ex += (-2.04 - -2.44) * takbir;
  j.armR_ey += (0.12 - 0.26) * takbir;
  j.armR_ez += (0.26 - 0.34) * takbir;
  j.wristR_rx += (0.431 - 0.38) * takbir;
  j.wristR_ry += (0.939 - 0.61) * takbir;
  j.wristR_rz += (-1.221 - -0.32) * takbir;
}

/**
 * SynchronizedPrayerAnimator:
 * Optimized dual-tier GPU+CPU congregational animator:
 *   - Tier 1: Spatial sectors with frustum culling, shared vertex buffers, progressive
 *             mesh.count reveal/despawn, and distant contact-shadow culling (zero visible loss).
 *   - Tier 0: Spatial-grid lookup prioritizing closest in-frustum worshippers, scaled
 *             gracefully to AdaptiveQualityState, with static-hold pose caching.
 */
export class SynchronizedPrayerAnimator {
  constructor(ctx) {
    this.ctx = ctx;
    this.group = new THREE.Group();
    this.group.name = 'makkahLiveCongregationGroup';
    this.group.visible = false;
    ctx.root.add(this.group);

    this.layout = null;
    this.built = false;
    this._imamController = null;

    this._localDisposables = [];
    this._sectors = [];
    this._slotSectorIdx = null;
    this._slotFullLocal = null;

    // Spatial hash grid for O(1) near lookup
    this._cellHead = null;
    this._cellNext = null;
    this._gridMinX = 0;
    this._gridMinZ = 0;
    this._gridCols = 0;
    this._gridRows = 0;

    // Near pool state
    this._nearFlags = null;
    this._activeNearSlots = new Int32Array(MAX_NEAR_POOL_CAPACITY);
    this._candSlots = new Int32Array(MAX_NEAR_POOL_CAPACITY);
    this._candDistSq = new Float32Array(MAX_NEAR_POOL_CAPACITY);
    this._activeNearCount = 0;
    this._lastNearRefreshTime = -99;
    this._lastCamX = 99999;
    this._lastCamZ = 99999;
    this._lastFwdX = 0;
    this._lastFwdZ = 0;
    this._lastNearOrderMax = -1;
    this._lastNearCap = -1;
    this._lastTierIdx = 1;

    // Dynamic gate inflow / dispersal crowd simulation state
    this._flowSys = null;
    this._orderSortedSlots = null;
    this._departSortedSlots = null;
    this._slotState = null; // SLOT_WAIT..SLOT_EXITED
    this._slotDynamicHidden = null;
    this._initializedPhase = 'NONE';
    this._prevFillProgress = -1;
    this._prevDespawnProgress = -1;
    this._prevPrayerElapsedSec = -1;
    this._needNearRefresh = false;
    this._lastHideSecondFloor = false;
    this._wColorsDirty = false;
    this._wDirtyMin = MAX_WALKER_POOL;
    this._wDirtyMax = -1;
    this._inflowCursor = 0;
    this._departCursor = 0;
    this._simFrameCount = 0;
    this._maxSpawnedOrder = 0.0;
    this._settledCount = 0;
    this._isPreAdhan = false;
    this._activePrayerId = 'dhuhr';
    this._cohortSitOnArrive = new Uint8Array(WAVE_BUCKET_COUNT);
    this._cohortStandFrac = new Float32Array(WAVE_BUCKET_COUNT);

    // Object-pooled GPU walking crowd buffers
    this._walkerGroup = null;
    this._walkAnimData = null;
    this._walkAnimAttr = null;
    this._walkColsAData = null;
    this._walkColsBData = null;
    this._walkMetaData = null;
    this._walkColsAAttr = null;
    this._walkColsBAttr = null;
    this._walkMetaAttr = null;
    this._walkMesh = null;
    this._walkShadowMesh = null;
    this._wInsts = null;
    this._wActive = null;
    this._wMode = null;
    this._wSlot = null;
    this._wX = null;
    this._wY = null;
    this._wZ = null;
    this._wVx = null;
    this._wVz = null;
    this._wYaw = null;
    this._wPhase = null;
    this._wSpeed = null;
    this._wStandT = null;
    this._wTurnT = null;
    this._wTimer = null;
    this._wFieldId = null;
    this._wPrevDist = null;
    this._wStuckT = null;
    this._wStuckCheckX = null;
    this._wStuckCheckZ = null;
    this._wStuckWinT = null;
    this._wDetourX = null;
    this._wDetourZ = null;
    this._wDetourT = null;
    this._wGateX = null;
    this._wGateZ = null;
    this._wGateEntryX = null;
    this._wGateEntryZ = null;
    this._wGateStage = null;
    this._wFreeStack = null;
    this._wFreeTop = 0;
    this._activeWalkerCount = 0;
    this._highWaterWalkerIdx = -1;

    // Pose & static-hold caching state
    this._tier0NeedRewrite = true;
    this._lastTier0Signature = '';
    this._lastTier0WriteSec = -99;
    this._lastTier1UpdateSignature = '';
    this._lastTier1BreathSec = -99;
    this._tier0VisibleUpperMask = new Uint8Array(18);

    const bonePosScale = [];
    const boneQuat = [];
    for (let i = 0; i < TOTAL_BONE_UNIFORMS; i++) {
      bonePosScale.push(new THREE.Vector4(0, 0, 0, 1));
      boneQuat.push(new THREE.Vector4(0, 0, 0, 1));
    }
    const waveShadow = [];
    for (let i = 0; i < WAVE_BUCKET_COUNT; i++) {
      waveShadow.push(new THREE.Vector4(0, 0.78, 0.82, 0));
    }

    this._uniforms = {
      uBonePosScale: { value: bonePosScale },
      uBoneQuat: { value: boneQuat },
      uWaveShadow: { value: waveShadow },
      uOrderMin: { value: 0.0 },
      uOrderMax: { value: 1.0 },
      uUseCohort: { value: 0.0 },
    };

    this._tier0ArtPool = null;
    this._tier0UpperInsts = null;
  }

  ensurePoolBuilt(layout) {
    if (this.built && this.layout === layout) return;
    this.disposeActivePools();

    this.layout = layout;
    const N = layout.count;
    if (N <= 0) return;
    if (!this.ctx.crowd) return;

    this._nearFlags = new Uint8Array(N);
    this._slotState = new Uint8Array(N);
    this._slotDynamicHidden = new Uint8Array(N);
    this._initializedPhase = 'NONE';
    this._prevFillProgress = -1;
    this._prevDespawnProgress = -1;
    this._prevPrayerElapsedSec = -1;
    this._needNearRefresh = false;
    this._lastHideSecondFloor = false;
    this._wColorsDirty = false;
    this._wDirtyMin = MAX_WALKER_POOL;
    this._wDirtyMax = -1;
    this._inflowCursor = 0;
    this._departCursor = 0;
    this._maxSpawnedOrder = 0.0;
    this._settledCount = 0;
    this._activeNearCount = 0;
    this._lastNearRefreshTime = -99;
    this._tier0NeedRewrite = true;
    this._lastTier0Signature = '';
    this._lastTier0WriteSec = -99;
    this._lastTier1UpdateSignature = '';

    // Precompute sorted permutations ascending by orderParam (inflow) and departParam (dispersal)
    const orderSorted = new Int32Array(N);
    const departSorted = new Int32Array(N);
    for (let i = 0; i < N; i++) {
      orderSorted[i] = i;
      departSorted[i] = i;
    }
    orderSorted.sort((a, b) => layout.orderParam[a] - layout.orderParam[b]);
    departSorted.sort(
      (a, b) =>
        (layout.departParam ? layout.departParam[a] : 1.0 - layout.orderParam[a]) -
        (layout.departParam ? layout.departParam[b] : 1.0 - layout.orderParam[b])
    );
    this._orderSortedSlots = orderSorted;
    this._departSortedSlots = departSorted;

    // Precompute 2D Haram Vector Flow-Fields + Doorway Bottleneck Mask once lazily
    if (!this._flowSys) {
      this._flowSys = new HaramCrowdFlowFieldSystem(this.ctx);
    }

    // Build dedicated Masjid al-Haram Imam & Mic/Mushaf Stand controller
    if (!this._imamController) {
      this._imamController = new MakkahImamController(this.ctx, this.group, {
        evaluatePose: evaluateAuthenticCongregationPose,
        evaluateJanazahPose,
        applyTakbirJoints: applyMakkahTakbirJoints,
      });
    }

    const {
      geos,
      lowGeos,
      skinBaseMat,
      clothBaseMat,
      hairBaseMat,
      faceFeatureMat,
      faceScleraMat,
      faceGlintMat,
      faceLipMat,
      crowdAgalMat,
      shemaghCheckMat,
    } = this.ctx.crowd;

    const contactShadowMat = this.ctx.mats.contactShadowMat;

    const trackLocal = (item) => {
      this._localDisposables.push(item);
      return item;
    };

    // ── 1. Build Spatial Hash Grid over all slots (10m x 10m cells) ──────────
    let gMinX = Infinity;
    let gMaxX = -Infinity;
    let gMinZ = Infinity;
    let gMaxZ = -Infinity;
    for (let i = 0; i < N; i++) {
      const lx = layout.x[i];
      const lz = layout.z[i];
      if (lx < gMinX) gMinX = lx;
      if (lx > gMaxX) gMaxX = lx;
      if (lz < gMinZ) gMinZ = lz;
      if (lz > gMaxZ) gMaxZ = lz;
    }
    this._gridMinX = gMinX - 1.0;
    this._gridMinZ = gMinZ - 1.0;
    this._gridCols = Math.max(1, Math.ceil((gMaxX - gMinX + 2.0) / NEAR_GRID_CELL));
    this._gridRows = Math.max(1, Math.ceil((gMaxZ - gMinZ + 2.0) / NEAR_GRID_CELL));
    this._cellHead = new Int32Array(this._gridCols * this._gridRows).fill(-1);
    this._cellNext = new Int32Array(N).fill(-1);
    for (let i = 0; i < N; i++) {
      const cx = Math.min(this._gridCols - 1, Math.max(0, Math.floor((layout.x[i] - this._gridMinX) / NEAR_GRID_CELL)));
      const cz = Math.min(this._gridRows - 1, Math.max(0, Math.floor((layout.z[i] - this._gridMinZ) / NEAR_GRID_CELL)));
      const cellIdx = cz * this._gridCols + cx;
      this._cellNext[i] = this._cellHead[cellIdx];
      this._cellHead[cellIdx] = i;
    }

    // ── 2. Build Base Non-Indexed Unified LOD0 + LOD1 Geometries ONCE ────────
    const shiftLower = (srcGeo) => {
      const g = srcGeo.clone();
      g.translate(0, -0.85, 0);
      return g;
    };

    const gThobeLowerTmp = shiftLower(lowGeos.cThobeLowerGeoLow);
    const gIzarLowerTmp = shiftLower(lowGeos.cIzarGeoLow);
    const gAbayaLowerTmp = shiftLower(lowGeos.cAbayaLowerGeoLow);
    gAbayaLowerTmp.scale(1.06, 1.02, 0.94);
    const gTrouserLowerTmp = shiftLower(lowGeos.cTrouserPelvisGeoLow);
    const trouserLegLowTmp = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.755),
        new THREE.Vector2(0.047, -0.748),
        new THREE.Vector2(0.056, -0.66),
        new THREE.Vector2(0.062, -0.37),
        new THREE.Vector2(0.072, -0.15),
        new THREE.Vector2(0.078, 0.0),
        new THREE.Vector2(0.0, 0.015),
      ],
      7
    );
    const maleFootNubTmp = new THREE.BoxGeometry(0.072, 0.048, 0.16);
    const femaleFootNubTmp = new THREE.BoxGeometry(0.056, 0.036, 0.12);

    const makeKneelingDrapeTmp = (innerW, frontZ, backZ, hipY, kneeY) => {
      const shape = new THREE.Shape();
      shape.moveTo(backZ, 0.008);
      shape.lineTo(frontZ, 0.008);
      shape.quadraticCurveTo(frontZ + 0.024, kneeY * 0.55, frontZ + 0.005, kneeY);
      shape.lineTo(0.01, hipY);
      shape.quadraticCurveTo(-0.07, hipY + 0.012, -0.135, hipY - 0.006);
      shape.quadraticCurveTo(backZ - 0.004, hipY * 0.62, backZ - 0.01, 0.062);
      shape.closePath();
      const g = new THREE.ExtrudeGeometry(shape, {
        depth: innerW,
        bevelEnabled: true,
        bevelThickness: 0.026,
        bevelSize: 0.020,
        bevelSegments: 2,
        curveSegments: 3,
      });
      g.translate(0, 0, -innerW * 0.5);
      g.rotateY(-Math.PI * 0.5);
      g.computeVertexNormals();
      return g;
    };
    const kneelThobeTmp = makeKneelingDrapeTmp(0.24, 0.225, -0.195, 0.224, 0.094);
    const kneelIzarTmp = makeKneelingDrapeTmp(0.23, 0.22, -0.12, 0.224, 0.096);
    const kneelIzarCalfTmp = new THREE.CylinderGeometry(0.042, 0.036, 0.16, 6);
    kneelIzarCalfTmp.rotateX(Math.PI * 0.5);
    const kneelTrouPelvisTmp = new THREE.CylinderGeometry(0.145, 0.150, 0.14, 7);
    kneelTrouPelvisTmp.scale(1.02, 1.0, 0.72);
    kneelTrouPelvisTmp.translate(0, 0.162, -0.045);
    const kneelTrouThighTmp = new THREE.CylinderGeometry(0.056, 0.066, 0.27, 7);
    kneelTrouThighTmp.rotateX(1.98);
    kneelTrouThighTmp.translate(0, 0.120, 0.095);
    const kneelTrouKneeTmp = new THREE.SphereGeometry(0.056, 6, 5);
    kneelTrouKneeTmp.translate(0, 0.060, 0.222);
    const kneelTrouShinTmp = new THREE.CylinderGeometry(0.054, 0.042, 0.42, 7);
    kneelTrouShinTmp.rotateX(Math.PI * 0.5);
    kneelTrouShinTmp.translate(0, 0.048, 0.01);
    const kneelFootTmp = new THREE.BoxGeometry(0.068, 0.044, 0.13);

    const upperArmLowGeo = trackLocal(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.262),
          new THREE.Vector2(0.042, -0.256),
          new THREE.Vector2(0.047, -0.14),
          new THREE.Vector2(0.052, -0.02),
          new THREE.Vector2(0.0, 0.032),
        ],
        6
      )
    );
    const forearmLowGeo = trackLocal(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.242),
          new THREE.Vector2(0.034, -0.236),
          new THREE.Vector2(0.041, -0.11),
          new THREE.Vector2(0.045, -0.01),
          new THREE.Vector2(0.036, 0.025),
          new THREE.Vector2(0.0, 0.035),
        ],
        6
      )
    );

    const baseUnifiedLod0 = trackLocal(
      mergeBoneParts([
        { geo: lowGeos.cHeadGeoLow, boneId: 3, roleId: 0, colChan: 0 },
        { geo: lowGeos.cHandGeoLow, boneId: 6, roleId: 0, colChan: 0, offset: [0, 0.215, -0.041] },
        { geo: lowGeos.cHandGeoLow, boneId: 7, roleId: 0, colChan: 0, offset: [0, 0.215, -0.041] },
        { geo: lowGeos.cTorsoGeoLow, boneId: 2, roleId: 0, colChan: 1 },
        { geo: upperArmLowGeo, boneId: 4, roleId: 0, colChan: 3 },
        { geo: upperArmLowGeo, boneId: 5, roleId: 0, colChan: 3 },
        { geo: forearmLowGeo, boneId: 6, roleId: 0, colChan: 3 },
        { geo: forearmLowGeo, boneId: 7, roleId: 0, colChan: 3 },
        // Kneeling/Sujud/Sitting lower body (boneId: 1) — anatomical folded silhouettes, zero domes
        { geo: geos.cFemaleKneelingAbayaGeo, boneId: 1, roleId: 2, colChan: 2 },
        { geo: femaleFootNubTmp, boneId: 1, roleId: 2, colChan: 0, offset: [0.068, 0.022, -0.235] },
        { geo: femaleFootNubTmp, boneId: 1, roleId: 2, colChan: 0, offset: [-0.068, 0.022, -0.235] },
        { geo: kneelIzarTmp, boneId: 1, roleId: 3, colChan: 2 },
        { geo: kneelIzarCalfTmp, boneId: 1, roleId: 3, colChan: 0, offset: [0.082, 0.042, -0.15] },
        { geo: kneelIzarCalfTmp, boneId: 1, roleId: 3, colChan: 0, offset: [-0.082, 0.042, -0.15] },
        { geo: kneelFootTmp, boneId: 1, roleId: 3, colChan: 0, offset: [0.082, 0.028, -0.245] },
        { geo: kneelFootTmp, boneId: 1, roleId: 3, colChan: 0, offset: [-0.082, 0.028, -0.245] },
        { geo: kneelThobeTmp, boneId: 1, roleId: 4, colChan: 2 },
        { geo: kneelFootTmp, boneId: 1, roleId: 4, colChan: 0, offset: [0.080, 0.028, -0.245] },
        { geo: kneelFootTmp, boneId: 1, roleId: 4, colChan: 0, offset: [-0.080, 0.028, -0.245] },
        { geo: kneelTrouPelvisTmp, boneId: 1, roleId: 5, colChan: 2 },
        { geo: kneelTrouThighTmp, boneId: 1, roleId: 5, colChan: 2, offset: [0.088, 0, 0] },
        { geo: kneelTrouThighTmp, boneId: 1, roleId: 5, colChan: 2, offset: [-0.088, 0, 0] },
        { geo: kneelTrouKneeTmp, boneId: 1, roleId: 5, colChan: 2, offset: [0.088, 0, 0] },
        { geo: kneelTrouKneeTmp, boneId: 1, roleId: 5, colChan: 2, offset: [-0.088, 0, 0] },
        { geo: kneelTrouShinTmp, boneId: 1, roleId: 5, colChan: 2, offset: [0.086, 0, 0] },
        { geo: kneelTrouShinTmp, boneId: 1, roleId: 5, colChan: 2, offset: [-0.086, 0, 0] },
        { geo: kneelFootTmp, boneId: 1, roleId: 5, colChan: 0, offset: [0.084, 0.028, -0.245] },
        { geo: kneelFootTmp, boneId: 1, roleId: 5, colChan: 0, offset: [-0.084, 0.028, -0.245] },
        // Standing/Ruku lower body (boneId: 0)
        { geo: lowGeos.cLegBareGeoLow, boneId: 0, roleId: 10, colChan: 0, offset: [0.086, 0, 0] },
        { geo: lowGeos.cLegBareGeoLow, boneId: 0, roleId: 10, colChan: 0, offset: [-0.086, 0, 0] },
        { geo: femaleFootNubTmp, boneId: 0, roleId: 2, colChan: 0, offset: [0.068, -0.822, 0.022] },
        { geo: femaleFootNubTmp, boneId: 0, roleId: 2, colChan: 0, offset: [-0.068, -0.822, 0.022] },
        { geo: gAbayaLowerTmp, boneId: 0, roleId: 2, colChan: 2 },
        { geo: gIzarLowerTmp, boneId: 0, roleId: 3, colChan: 2 },
        { geo: gThobeLowerTmp, boneId: 0, roleId: 4, colChan: 2 },
        { geo: gTrouserLowerTmp, boneId: 0, roleId: 5, colChan: 2 },
        { geo: trouserLegLowTmp, boneId: 0, roleId: 5, colChan: 2, offset: [0.086, 0, 0] },
        { geo: trouserLegLowTmp, boneId: 0, roleId: 5, colChan: 2, offset: [-0.086, 0, 0] },
        { geo: maleFootNubTmp, boneId: 0, roleId: 5, colChan: 0, offset: [0.086, -0.772, 0.045] },
        { geo: maleFootNubTmp, boneId: 0, roleId: 5, colChan: 0, offset: [-0.086, -0.772, 0.045] },
        { geo: geos.cTaqiyahGeo, boneId: 3, roleId: 6, colChan: 4 },
        { geo: geos.cShemaghGeo, boneId: 3, roleId: 7, colChan: 4 },
        { geo: lowGeos.cHijabGeoLow, boneId: 3, roleId: 8, colChan: 4 },
        { geo: lowGeos.cKhimarGeoLow, boneId: 2, roleId: 8, colChan: 4, offset: [0, 0.16, 0] },
      ])
    );

    // Compact LOD1 (~5x fewer triangles) for mid/far sectors while keeping all bone articulation
    const lod1HeadTmp = new THREE.CylinderGeometry(0.095, 0.082, 0.24, 5, 1);
    const lod1TorsoTmp = new THREE.CylinderGeometry(0.188, 0.148, 0.56, 5, 1);
    lod1TorsoTmp.scale(1.04, 1, 0.78);
    const lod1UpperArmTmp = new THREE.CylinderGeometry(0.046, 0.04, 0.27, 4, 1);
    lod1UpperArmTmp.translate(0, -0.115, 0);
    const lod1ForearmTmp = new THREE.CylinderGeometry(0.04, 0.032, 0.26, 4, 1);
    lod1ForearmTmp.translate(0, -0.11, 0);
    const lod1KneelRobeHipTmp = new THREE.BoxGeometry(0.30, 0.14, 0.18);
    lod1KneelRobeHipTmp.translate(0, 0.13, -0.07);
    const lod1KneelRobeBaseTmp = new THREE.BoxGeometry(0.29, 0.088, 0.42);
    lod1KneelRobeBaseTmp.translate(0, 0.046, 0.02);
    const lod1KneelTrouPelvisTmp = new THREE.BoxGeometry(0.28, 0.13, 0.17);
    lod1KneelTrouPelvisTmp.translate(0, 0.145, -0.05);
    const lod1KneelTrouLegTmp = new THREE.BoxGeometry(0.10, 0.092, 0.42);
    const lod1KneelFootPairTmp = new THREE.BoxGeometry(0.22, 0.042, 0.11);
    lod1KneelFootPairTmp.translate(0, 0.024, -0.24);
    const lod1LegPairTmp = new THREE.BoxGeometry(0.24, 0.76, 0.12);
    lod1LegPairTmp.translate(0, -0.39, 0.01);
    const lod1FootPairTmp = new THREE.BoxGeometry(0.18, 0.038, 0.12);
    lod1FootPairTmp.translate(0, -0.822, 0.022);
    const lod1AbayaTmp = new THREE.CylinderGeometry(0.19, 0.28, 0.86, 5, 1);
    lod1AbayaTmp.scale(1.06, 1, 0.76);
    lod1AbayaTmp.translate(0, -0.34, 0);
    const lod1IzarTmp = new THREE.CylinderGeometry(0.19, 0.21, 0.62, 5, 1);
    lod1IzarTmp.scale(1.08, 1, 0.88);
    lod1IzarTmp.translate(0, -0.2, 0);
    const lod1ThobeTmp = new THREE.CylinderGeometry(0.195, 0.245, 0.86, 5, 1);
    lod1ThobeTmp.scale(1.06, 1, 0.85);
    lod1ThobeTmp.translate(0, -0.34, 0);
    const lod1TrouserTmp = new THREE.BoxGeometry(0.35, 0.24, 0.28);
    lod1TrouserTmp.translate(0, -0.01, 0);
    const lod1TrouserLegTmp = new THREE.BoxGeometry(0.105, 0.68, 0.125);
    const lod1TrouserFootPairTmp = new THREE.BoxGeometry(0.24, 0.048, 0.15);
    lod1TrouserFootPairTmp.translate(0, -0.772, 0.045);
    const lod1TaqTmp = new THREE.CylinderGeometry(0.098, 0.114, 0.11, 5, 1);
    lod1TaqTmp.translate(0, 0.075, 0);
    const lod1ShemTmp = new THREE.CylinderGeometry(0.11, 0.155, 0.24, 5, 1);
    lod1ShemTmp.translate(0, 0.025, -0.01);
    const lod1HijabTmp = new THREE.CylinderGeometry(0.115, 0.145, 0.26, 5, 1);
    const lod1KhimarTmp = new THREE.CylinderGeometry(0.14, 0.21, 0.34, 5, 1);
    lod1KhimarTmp.scale(1.02, 1, 0.86);

    const baseUnifiedLod1 = trackLocal(
      mergeBoneParts([
        { geo: lod1HeadTmp, boneId: 3, roleId: 0, colChan: 0 },
        { geo: lod1TorsoTmp, boneId: 2, roleId: 0, colChan: 1 },
        { geo: lod1UpperArmTmp, boneId: 4, roleId: 0, colChan: 3 },
        { geo: lod1UpperArmTmp, boneId: 5, roleId: 0, colChan: 3 },
        { geo: lod1ForearmTmp, boneId: 6, roleId: 0, colChan: 3 },
        { geo: lod1ForearmTmp, boneId: 7, roleId: 0, colChan: 3 },
        { geo: lod1KneelRobeHipTmp, boneId: 1, roleId: 2, colChan: 2 },
        { geo: lod1KneelRobeBaseTmp, boneId: 1, roleId: 2, colChan: 2 },
        { geo: lod1KneelRobeHipTmp, boneId: 1, roleId: 3, colChan: 2 },
        { geo: lod1KneelRobeBaseTmp, boneId: 1, roleId: 3, colChan: 2 },
        { geo: lod1KneelRobeHipTmp, boneId: 1, roleId: 4, colChan: 2 },
        { geo: lod1KneelRobeBaseTmp, boneId: 1, roleId: 4, colChan: 2 },
        { geo: lod1KneelTrouPelvisTmp, boneId: 1, roleId: 5, colChan: 2 },
        { geo: lod1KneelTrouLegTmp, boneId: 1, roleId: 5, colChan: 2, offset: [0.086, 0.052, 0.02] },
        { geo: lod1KneelTrouLegTmp, boneId: 1, roleId: 5, colChan: 2, offset: [-0.086, 0.052, 0.02] },
        { geo: lod1KneelFootPairTmp, boneId: 1, roleId: 5, colChan: 0 },
        { geo: lod1LegPairTmp, boneId: 0, roleId: 10, colChan: 0 },
        { geo: lod1FootPairTmp, boneId: 0, roleId: 2, colChan: 0 },
        { geo: lod1AbayaTmp, boneId: 0, roleId: 2, colChan: 2 },
        { geo: lod1IzarTmp, boneId: 0, roleId: 3, colChan: 2 },
        { geo: lod1ThobeTmp, boneId: 0, roleId: 4, colChan: 2 },
        { geo: lod1TrouserTmp, boneId: 0, roleId: 5, colChan: 2 },
        { geo: lod1TrouserLegTmp, boneId: 0, roleId: 5, colChan: 2, offset: [0.086, -0.42, 0.005] },
        { geo: lod1TrouserLegTmp, boneId: 0, roleId: 5, colChan: 2, offset: [-0.086, -0.42, 0.005] },
        { geo: lod1TrouserFootPairTmp, boneId: 0, roleId: 5, colChan: 0 },
        { geo: lod1TaqTmp, boneId: 3, roleId: 6, colChan: 4 },
        { geo: lod1ShemTmp, boneId: 3, roleId: 7, colChan: 4 },
        { geo: lod1HijabTmp, boneId: 3, roleId: 8, colChan: 4 },
        { geo: lod1KhimarTmp, boneId: 2, roleId: 8, colChan: 4, offset: [0, 0.16, 0] },
      ])
    );

    const baseShadowGeo = trackLocal(geos.cShadowGeo.clone());

    gThobeLowerTmp.dispose();
    gIzarLowerTmp.dispose();
    gAbayaLowerTmp.dispose();
    gTrouserLowerTmp.dispose();
    kneelThobeTmp.dispose();
    kneelIzarTmp.dispose();
    kneelIzarCalfTmp.dispose();
    kneelTrouPelvisTmp.dispose();
    kneelTrouThighTmp.dispose();
    kneelTrouKneeTmp.dispose();
    kneelTrouShinTmp.dispose();
    kneelFootTmp.dispose();
    lod1HeadTmp.dispose();
    lod1TorsoTmp.dispose();
    lod1UpperArmTmp.dispose();
    lod1ForearmTmp.dispose();
    lod1KneelRobeHipTmp.dispose();
    lod1KneelRobeBaseTmp.dispose();
    lod1KneelTrouPelvisTmp.dispose();
    lod1KneelTrouLegTmp.dispose();
    lod1KneelFootPairTmp.dispose();
    lod1LegPairTmp.dispose();
    lod1FootPairTmp.dispose();
    lod1AbayaTmp.dispose();
    lod1IzarTmp.dispose();
    lod1ThobeTmp.dispose();
    lod1TrouserTmp.dispose();
    lod1TrouserLegTmp.dispose();
    lod1TrouserFootPairTmp.dispose();
    lod1TaqTmp.dispose();
    lod1ShemTmp.dispose();
    lod1HijabTmp.dispose();
    lod1KhimarTmp.dispose();

    const matUnified = trackLocal(createGpuCrowdMaterial(clothBaseMat, this._uniforms));
    const matShadow = trackLocal(
      createGpuCrowdMaterial(contactShadowMat, { ...this._uniforms, isShadow: true })
    );

    // ── 3. Partition into Spatial Sectors & Sort Each by orderParam ──────────
    const SECTOR_COUNT = 16;
    /** @type {number[][]} */
    const sectorBuckets = Array.from({ length: SECTOR_COUNT }, () => []);
    for (let i = 0; i < N; i++) {
      const sid = getMakkahSectorId(
        layout.x[i],
        layout.z[i],
        layout.zone[i],
        layout.isSecondFloor ? layout.isSecondFloor[i] === 1 : false
      );
      sectorBuckets[sid].push(i);
    }

    this._slotSectorIdx = new Int16Array(N).fill(-1);
    this._slotFullLocal = new Int32Array(N).fill(-1);

    for (let sid = 0; sid < SECTOR_COUNT; sid++) {
      const bucket = sectorBuckets[sid];
      if (bucket.length === 0) continue;

      bucket.sort((a, b) => layout.orderParam[a] - layout.orderParam[b]);

      const secIdx = this._sectors.length;
      const sectorGroup = new THREE.Group();
      sectorGroup.name = `makkahPrayerSector_${sid}`;
      this.group.add(sectorGroup);

      const box = new THREE.Box3();
      const sCount = bucket.length;

      const crowdSpecArr = new Float32Array(sCount * 4);
      const orderArr = new Float32Array(sCount);
      const nearHideArr = new Float32Array(sCount);
      const shadowHideArr = new Float32Array(sCount);

      const colsAArr = new Float32Array(sCount * 4);
      const colsBArr = new Float32Array(sCount * 4);

      const geoLod0 = trackLocal(createSectorSharedGeometry(baseUnifiedLod0));
      const geoLod1 = trackLocal(createSectorSharedGeometry(baseUnifiedLod1));
      const meshLod0 = trackLocal(new THREE.InstancedMesh(geoLod0, matUnified, sCount));
      const meshLod1 = trackLocal(new THREE.InstancedMesh(geoLod1, matUnified, sCount));
      meshLod0.frustumCulled = false;
      meshLod0.castShadow = false;
      meshLod0.receiveShadow = false;
      meshLod1.frustumCulled = false;
      meshLod1.castShadow = false;
      meshLod1.receiveShadow = false;
      meshLod1.visible = false;

      const geoShadow = trackLocal(createSectorSharedGeometry(baseShadowGeo));
      const meshShadow = trackLocal(new THREE.InstancedMesh(geoShadow, matShadow, sCount));
      meshShadow.frustumCulled = false;
      meshShadow.castShadow = false;
      meshShadow.receiveShadow = false;

      for (let k = 0; k < sCount; k++) {
        const s = bucket[k];
        this._slotSectorIdx[s] = secIdx;
        this._slotFullLocal[s] = k;

        _tmpPos.set(layout.x[s], layout.y[s], layout.z[s]);
        box.expandByPoint(_tmpPos);
        _tmpEuler.set(0, layout.yaw[s], 0, 'XYZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        const scW = layout.widthScale[s];
        const scH = layout.heightScale[s];
        _tmpScale.set(scW, scH, scW);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        meshLod0.setMatrixAt(k, _tmpMat);
        meshShadow.setMatrixAt(k, _tmpMat);

        const d = layout.reactionDelay[s];
        const wBucket = Math.min(5, Math.max(0, Math.round(((d - 0.05) / 0.2) * 5)));
        const baseCohort = layout.cohort ? layout.cohort[s] : 0;
        const iqWave = getIqamahWaveBucket(s, layout);
        const orderVal = layout.orderParam[s];
        orderArr[k] = orderVal;
        nearHideArr[k] = 0;
        shadowHideArr[k] = 0;

        writePackedPaletteCols(
          colsAArr,
          colsBArr,
          k,
          layout.skinHex[s],
          layout.upperHex[s],
          layout.lowerHex[s],
          layout.armHex[s],
          layout.headgearHex[s]
        );

        const isFemale = layout.isFemale[s] === 1;
        const ok = layout.outfitKind[s];
        const hg = layout.headgearKind[s];
        const metaX = isFemale ? 0.0 : ok === 1 ? 1.0 : ok === 0 ? 3.0 : 2.0;
        const metaY = isFemale ? 2.0 : hg === 2 || hg === 3 ? 1.0 : 0.0;

        crowdSpecArr[k * 4] = wBucket;
        crowdSpecArr[k * 4 + 1] = baseCohort + iqWave * 8;
        crowdSpecArr[k * 4 + 2] = orderVal;
        crowdSpecArr[k * 4 + 3] = metaX + metaY * 8.0;
      }

      meshLod0.instanceMatrix.needsUpdate = true;
      meshLod1.instanceMatrix = meshLod0.instanceMatrix;
      meshShadow.instanceMatrix.needsUpdate = true;

      const attrCrowdSpec = new THREE.InstancedBufferAttribute(crowdSpecArr, 4);
      const nearAttr = new THREE.InstancedBufferAttribute(nearHideArr, 1);
      nearAttr.setUsage(THREE.DynamicDrawUsage);
      const shadowNearAttr = new THREE.InstancedBufferAttribute(shadowHideArr, 1);
      shadowNearAttr.setUsage(THREE.DynamicDrawUsage);

      const attrColsA = new THREE.InstancedBufferAttribute(colsAArr, 4);
      const attrColsB = new THREE.InstancedBufferAttribute(colsBArr, 4);

      for (const g of [geoLod0, geoLod1]) {
        g.setAttribute('aCrowdSpec', attrCrowdSpec);
        g.setAttribute('aNearHide', nearAttr);
        g.setAttribute('aColsA', attrColsA);
        g.setAttribute('aColsB', attrColsB);
      }
      geoShadow.setAttribute('aCrowdSpec', attrCrowdSpec);
      geoShadow.setAttribute('aNearHide', shadowNearAttr);

      box.min.x -= 2.4;
      box.min.y -= 0.5;
      box.min.z -= 2.4;
      box.max.x += 2.4;
      box.max.y += 2.6;
      box.max.z += 2.4;

      sectorGroup.add(meshLod0);
      sectorGroup.add(meshLod1);
      sectorGroup.add(meshShadow);

      const mainBundle = {
        nearAttr,
        maxCount: sCount,
        dirtyMin: sCount,
        dirtyMax: -1,
      };
      const shadowBundle = {
        mesh: meshShadow,
        nearAttr: shadowNearAttr,
        maxCount: sCount,
        dirtyMin: sCount,
        dirtyMax: -1,
      };

      this._sectors.push({
        group: sectorGroup,
        isSecondFloor: sid >= 12,
        box,
        minOrder: layout.orderParam[bucket[0]],
        maxOrder: layout.orderParam[bucket[sCount - 1]],
        maxCount: sCount,
        orderArr,
        meshLod0,
        meshLod1,
        main: mainBundle,
        mShadow: shadowBundle,
        bundles: [mainBundle, shadowBundle],
        lastOrderLimit: -1,
      });
    }

    // ── 4. Build Tier 0 Articulated Near Pool ────────────────────────────────
    this._tier0ArtPool = createArticulatedPrayerPool(
      geos,
      clothBaseMat,
      skinBaseMat,
      MAX_NEAR_POOL_CAPACITY,
      trackLocal,
      false
    );
    this.group.add(this._tier0ArtPool.group);

    const makeNearUpper = (geo, mat) => {
      const inst = trackLocal(new THREE.InstancedMesh(geo, mat, MAX_NEAR_POOL_CAPACITY));
      inst.frustumCulled = false;
      inst.castShadow = false;
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < MAX_NEAR_POOL_CAPACITY; i++) {
        inst.setMatrixAt(i, _zeroMat);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.count = 0;
      inst.visible = false;
      this.group.add(inst);
      return inst;
    };

    this._tier0UpperInsts = {
      torso: makeNearUpper(geos.cTorsoGeo, clothBaseMat),
      shirtTorso: makeNearUpper(geos.cShirtTorsoGeo, clothBaseMat),
      head: makeNearUpper(geos.cHeadGeo, skinBaseMat),
      faceSclera: makeNearUpper(geos.cFaceScleraGeo, faceScleraMat),
      faceDetail: makeNearUpper(geos.cFaceDetailGeo, faceFeatureMat),
      faceGlint: makeNearUpper(geos.cFaceGlintGeo, faceGlintMat),
      faceLips: makeNearUpper(geos.cFaceLipsGeo, faceLipMat),
      beard: makeNearUpper(geos.cMaleBeardGeo, hairBaseMat),
      lightBeard: makeNearUpper(geos.cLightBeardGeo, hairBaseMat),
      hair: makeNearUpper(geos.cHairCapGeo, hairBaseMat),
      taqiyah: makeNearUpper(geos.cTaqiyahGeo, clothBaseMat),
      shemagh: makeNearUpper(geos.cShemaghGeo, shemaghCheckMat || clothBaseMat),
      ghutra: makeNearUpper(geos.cShemaghGeo, clothBaseMat),
      agal: makeNearUpper(geos.cAgalGeo, crowdAgalMat),
      hijab: makeNearUpper(geos.cHijabGeo, clothBaseMat),
      khimar: makeNearUpper(geos.cKhimarGeo, clothBaseMat),
      niqab: makeNearUpper(geos.cNiqabGeo, clothBaseMat),
      shadow: makeNearUpper(geos.cShadowGeo, contactShadowMat),
    };

    // ── 5. Build Unified GPU-Instanced Pooled Walking Crowd (1 body + 1 shadow) ─
    this._walkerGroup = new THREE.Group();
    this._walkerGroup.name = 'makkahLiveWalkerPool';
    this._walkerGroup.visible = false;
    this.group.add(this._walkerGroup);

    this._walkAnimData = new Float32Array(MAX_WALKER_POOL * 4);
    this._walkAnimAttr = new THREE.InstancedBufferAttribute(this._walkAnimData, 4);
    this._walkAnimAttr.setUsage(THREE.DynamicDrawUsage);

    this._walkColsAData = new Float32Array(MAX_WALKER_POOL * 4);
    this._walkColsBData = new Float32Array(MAX_WALKER_POOL * 4);
    this._walkMetaData = new Float32Array(MAX_WALKER_POOL * 2);

    this._walkColsAAttr = new THREE.InstancedBufferAttribute(this._walkColsAData, 4);
    this._walkColsAAttr.setUsage(THREE.DynamicDrawUsage);
    this._walkColsBAttr = new THREE.InstancedBufferAttribute(this._walkColsBData, 4);
    this._walkColsBAttr.setUsage(THREE.DynamicDrawUsage);
    this._walkMetaAttr = new THREE.InstancedBufferAttribute(this._walkMetaData, 2);
    this._walkMetaAttr.setUsage(THREE.DynamicDrawUsage);

    const walkUnifiedGeo = trackLocal(
      mergeBoneParts([
        { geo: lowGeos.cHeadGeoLow, boneId: 0, roleId: 0, colChan: 0, offset: [0, 1.59, 0.014] },
        { geo: lowGeos.cHandGeoLow, boneId: 1, roleId: 0, colChan: 0, offset: [0.195, 1.37, 0] },
        { geo: lowGeos.cHandGeoLow, boneId: 2, roleId: 0, colChan: 0, offset: [-0.195, 1.37, 0] },
        { geo: upperArmLowGeo, boneId: 1, roleId: 0, colChan: 3, offset: [0.195, 1.37, 0] },
        { geo: upperArmLowGeo, boneId: 2, roleId: 0, colChan: 3, offset: [-0.195, 1.37, 0] },
        { geo: forearmLowGeo, boneId: 1, roleId: 0, colChan: 3, offset: [0.195, 1.11, 0] },
        { geo: forearmLowGeo, boneId: 2, roleId: 0, colChan: 3, offset: [-0.195, 1.11, 0] },
        { geo: lowGeos.cTorsoGeoLow, boneId: 0, roleId: 1, colChan: 1, offset: [0, 1.175, 0] },
        { geo: lowGeos.cLegBareGeoLow, boneId: 3, roleId: 10, colChan: 0, offset: [0.086, 0.85, 0] },
        { geo: lowGeos.cLegBareGeoLow, boneId: 4, roleId: 10, colChan: 0, offset: [-0.086, 0.85, 0] },
        { geo: femaleFootNubTmp, boneId: 3, roleId: 2, colChan: 0, offset: [0.068, 0.024, 0.025] },
        { geo: femaleFootNubTmp, boneId: 4, roleId: 2, colChan: 0, offset: [-0.068, 0.024, 0.025] },
        { geo: geos.cAbayaGeo, boneId: 5, roleId: 2, colChan: 2 },
        { geo: lowGeos.cIzarGeoLow, boneId: 5, roleId: 3, colChan: 2 },
        { geo: lowGeos.cThobeGeoLow, boneId: 5, roleId: 4, colChan: 2 },
        { geo: lowGeos.cTrouserPelvisGeoLow, boneId: 0, roleId: 5, colChan: 2 },
        { geo: trouserLegLowTmp, boneId: 3, roleId: 5, colChan: 2, offset: [0.086, 0.85, 0] },
        { geo: trouserLegLowTmp, boneId: 4, roleId: 5, colChan: 2, offset: [-0.086, 0.85, 0] },
        { geo: maleFootNubTmp, boneId: 3, roleId: 5, colChan: 0, offset: [0.086, 0.078, 0.045] },
        { geo: maleFootNubTmp, boneId: 4, roleId: 5, colChan: 0, offset: [-0.086, 0.078, 0.045] },
        { geo: geos.cTaqiyahGeo, boneId: 0, roleId: 6, colChan: 4, offset: [0, 1.59, 0.014] },
        { geo: geos.cShemaghGeo, boneId: 0, roleId: 7, colChan: 4, offset: [0, 1.59, 0.014] },
        { geo: lowGeos.cHijabGeoLow, boneId: 0, roleId: 8, colChan: 4, offset: [0, 1.56, 0.014] },
        { geo: lowGeos.cKhimarGeoLow, boneId: 0, roleId: 8, colChan: 4, offset: [0, 1.345, 0] },
        { geo: geos.cNiqabGeo, boneId: 0, roleId: 9, colChan: 2, offset: [0, 1.56, 0.014] },
      ])
    );
    trouserLegLowTmp.dispose();
    maleFootNubTmp.dispose();
    femaleFootNubTmp.dispose();

    const walkShadowGeo = trackLocal(geos.cShadowGeo.clone());

    const walkMatUnified = trackLocal(createGpuWalkMaterial(clothBaseMat, false));
    const walkMatShadow = trackLocal(createGpuWalkMaterial(contactShadowMat, true));

    walkUnifiedGeo.setAttribute('aWalkAnim', this._walkAnimAttr);
    walkUnifiedGeo.setAttribute('aColsA', this._walkColsAAttr);
    walkUnifiedGeo.setAttribute('aColsB', this._walkColsBAttr);
    walkUnifiedGeo.setAttribute('aMeta', this._walkMetaAttr);
    walkShadowGeo.setAttribute('aWalkAnim', this._walkAnimAttr);

    const makeWalkMesh = (baseGeo, mat) => {
      const inst = trackLocal(new THREE.InstancedMesh(baseGeo, mat, MAX_WALKER_POOL));
      inst.frustumCulled = false;
      inst.castShadow = false;
      inst.receiveShadow = false;
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < MAX_WALKER_POOL; i++) {
        inst.setMatrixAt(i, _zeroMat);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.count = 0;
      this._walkerGroup.add(inst);
      return inst;
    };

    this._walkMesh = makeWalkMesh(walkUnifiedGeo, walkMatUnified);
    this._walkShadowMesh = makeWalkMesh(walkShadowGeo, walkMatShadow);
    this._wInsts = { main: this._walkMesh, shadow: this._walkShadowMesh };

    this._wActive = new Uint8Array(MAX_WALKER_POOL);
    this._wMode = new Uint8Array(MAX_WALKER_POOL);
    this._wSlot = new Int32Array(MAX_WALKER_POOL).fill(-1);
    this._wX = new Float32Array(MAX_WALKER_POOL);
    this._wY = new Float32Array(MAX_WALKER_POOL);
    this._wZ = new Float32Array(MAX_WALKER_POOL);
    this._wVx = new Float32Array(MAX_WALKER_POOL);
    this._wVz = new Float32Array(MAX_WALKER_POOL);
    this._wYaw = new Float32Array(MAX_WALKER_POOL);
    this._wPhase = new Float32Array(MAX_WALKER_POOL);
    this._wSpeed = new Float32Array(MAX_WALKER_POOL);
    this._wStandT = new Float32Array(MAX_WALKER_POOL);
    this._wTurnT = new Float32Array(MAX_WALKER_POOL);
    this._wTimer = new Float32Array(MAX_WALKER_POOL);
    this._wFieldId = new Int8Array(MAX_WALKER_POOL);
    this._wPrevDist = new Float32Array(MAX_WALKER_POOL);
    this._wStuckT = new Float32Array(MAX_WALKER_POOL);
    this._wStuckCheckX = new Float32Array(MAX_WALKER_POOL);
    this._wStuckCheckZ = new Float32Array(MAX_WALKER_POOL);
    this._wStuckWinT = new Float32Array(MAX_WALKER_POOL);
    this._wDetourX = new Float32Array(MAX_WALKER_POOL);
    this._wDetourZ = new Float32Array(MAX_WALKER_POOL);
    this._wDetourT = new Float32Array(MAX_WALKER_POOL);
    this._wGateAppX = new Float32Array(MAX_WALKER_POOL);
    this._wGateAppZ = new Float32Array(MAX_WALKER_POOL);
    this._wGateX = new Float32Array(MAX_WALKER_POOL);
    this._wGateZ = new Float32Array(MAX_WALKER_POOL);
    this._wGateEntryX = new Float32Array(MAX_WALKER_POOL);
    this._wGateEntryZ = new Float32Array(MAX_WALKER_POOL);
    this._wGateInX = new Float32Array(MAX_WALKER_POOL);
    this._wGateInZ = new Float32Array(MAX_WALKER_POOL);
    this._wGateHalfW = new Float32Array(MAX_WALKER_POOL);
    this._wGateStage = new Uint8Array(MAX_WALKER_POOL);
    this._wFreeStack = new Int32Array(MAX_WALKER_POOL);
    for (let i = 0; i < MAX_WALKER_POOL; i++) {
      this._wFreeStack[i] = MAX_WALKER_POOL - 1 - i;
    }
    this._wFreeTop = MAX_WALKER_POOL;
    this._activeWalkerCount = 0;
    this._highWaterWalkerIdx = -1;

    this.built = true;
  }

  _markBundleNearDirty(bundle, k, hideVal) {
    if (!bundle) return;
    if (bundle.nearAttr.getX(k) === hideVal) return;
    bundle.nearAttr.setX(k, hideVal);
    if (k < bundle.dirtyMin) bundle.dirtyMin = k;
    if (k > bundle.dirtyMax) bundle.dirtyMax = k;
  }

  _syncSlotTier1Visibility(s) {
    const hideVal =
      this._nearFlags[s] === 1 || this._slotDynamicHidden[s] === 1 ? 1 : 0;
    const secIdx = this._slotSectorIdx[s];
    if (secIdx < 0) return;
    const sec = this._sectors[secIdx];
    const kFull = this._slotFullLocal[s];

    this._markBundleNearDirty(sec.main, kFull, hideVal);
    this._markBundleNearDirty(sec.mShadow, kFull, hideVal);
  }

  _flushNearAttrDirtyRanges() {
    for (let i = 0; i < this._sectors.length; i++) {
      const bundles = this._sectors[i].bundles;
      for (let b = 0; b < bundles.length; b++) {
        const bundle = bundles[b];
        if (bundle.dirtyMax >= bundle.dirtyMin) {
          const attr = bundle.nearAttr;
          if (typeof attr.clearUpdateRanges === 'function') {
            attr.clearUpdateRanges();
            attr.addUpdateRange(bundle.dirtyMin, bundle.dirtyMax - bundle.dirtyMin + 1);
          }
          attr.needsUpdate = true;
          bundle.dirtyMin = bundle.maxCount;
          bundle.dirtyMax = -1;
        }
      }
    }
  }

  _refreshNearSlots(cameraPos, orderMin, orderMax, elapsed, frustum, qualityState, hideSecondFloor = false) {
    const layout = this.layout;
    if (!layout || !this._nearFlags || !this._cellHead) return;

    const tierIdx = qualityState && typeof qualityState.tier === 'number'
      ? Math.max(0, Math.min(3, qualityState.tier))
      : 1;
    const maxCap = NEAR_CAP_BY_TIER[tierIdx];
    const nearRadius = NEAR_RAD_BY_TIER[tierIdx];
    const nearRadiusSq = nearRadius * nearRadius;

    const camX = cameraPos ? cameraPos.x : 0;
    const camY = cameraPos ? cameraPos.y : 40;
    const camZ = cameraPos ? cameraPos.z : 60;

    // Track camera yaw turning via frustum near plane normal so turning fast updates Tier 0 immediately
    let turnedFast = false;
    if (frustum && frustum.planes && frustum.planes[5]) {
      const n = frustum.planes[5].normal;
      const dot = n.x * this._lastFwdX + n.z * this._lastFwdZ;
      if (dot < 0.94) {
        turnedFast = true;
        this._lastFwdX = n.x;
        this._lastFwdZ = n.z;
      }
    }

    const wantNear = camY < 42 && maxCap > 0;
    const movedDistSq = (camX - this._lastCamX) ** 2 + (camZ - this._lastCamZ) ** 2;
    const orderShifted = Math.abs(orderMax - this._lastNearOrderMax) > 0.015;
    const capChanged = maxCap !== this._lastNearCap;

    if (
      !this._needNearRefresh &&
      !turnedFast &&
      !orderShifted &&
      !capChanged &&
      elapsed - this._lastNearRefreshTime < NEAR_REFRESH_INTERVAL &&
      movedDistSq < 2.25
    ) {
      return;
    }
    this._needNearRefresh = false;
    this._lastNearRefreshTime = elapsed;
    this._lastCamX = camX;
    this._lastCamZ = camZ;
    this._lastNearOrderMax = orderMax;
    this._lastNearCap = maxCap;

    let candCount = 0;
    const candSlots = this._candSlots;
    const candDistSq = this._candDistSq;

    if (wantNear) {
      const sx = layout.x;
      const sy = layout.y;
      const sz = layout.z;
      const sSecondFloor = layout.isSecondFloor;
      const ord = layout.orderParam;

      const minCx = Math.max(0, Math.floor((camX - nearRadius - this._gridMinX) / NEAR_GRID_CELL));
      const maxCx = Math.min(this._gridCols - 1, Math.floor((camX + nearRadius - this._gridMinX) / NEAR_GRID_CELL));
      const minCz = Math.max(0, Math.floor((camZ - nearRadius - this._gridMinZ) / NEAR_GRID_CELL));
      const maxCz = Math.min(this._gridRows - 1, Math.floor((camZ + nearRadius - this._gridMinZ) / NEAR_GRID_CELL));

      for (let cz = minCz; cz <= maxCz; cz++) {
        const rowOff = cz * this._gridCols;
        for (let cx = minCx; cx <= maxCx; cx++) {
          let s = this._cellHead[rowOff + cx];
          while (s >= 0) {
            const o = ord[s];
            if (
              (!hideSecondFloor || !sSecondFloor || sSecondFloor[s] !== 1) &&
              o >= orderMin &&
              o <= orderMax &&
              this._slotState[s] === SLOT_SETTLED
            ) {
              const px = sx[s];
              const py = sy[s];
              const pz = sz[s];
              const dx = px - camX;
              const dy = py - camY;
              const dz = pz - camZ;
              const dSq = dx * dx + dy * dy + dz * dz;
              if (dSq <= nearRadiusSq) {
                let inView = true;
                if (frustum && dSq > 25) {
                  _tmpSphere.center.set(px, py + 0.9, pz);
                  _tmpSphere.radius = 2.6;
                  inView = frustum.intersectsSphere(_tmpSphere);
                }
                if (inView) {
                  // Insert into closest-first bounded list
                  if (candCount < maxCap) {
                    let pos = candCount;
                    while (pos > 0 && candDistSq[pos - 1] > dSq) {
                      candDistSq[pos] = candDistSq[pos - 1];
                      candSlots[pos] = candSlots[pos - 1];
                      pos--;
                    }
                    candDistSq[pos] = dSq;
                    candSlots[pos] = s;
                    candCount++;
                  } else if (dSq < candDistSq[maxCap - 1]) {
                    let pos = maxCap - 1;
                    while (pos > 0 && candDistSq[pos - 1] > dSq) {
                      candDistSq[pos] = candDistSq[pos - 1];
                      candSlots[pos] = candSlots[pos - 1];
                      pos--;
                    }
                    candDistSq[pos] = dSq;
                    candSlots[pos] = s;
                  }
                }
              }
            }
            s = this._cellNext[s];
          }
        }
      }
    }

    // Check if the exact ordered slot list is unchanged -> skip GPU uploads completely!
    let listChanged = candCount !== this._activeNearCount;
    if (!listChanged) {
      for (let i = 0; i < candCount; i++) {
        if (this._activeNearSlots[i] !== candSlots[i]) {
          listChanged = true;
          break;
        }
      }
    }
    if (!listChanged) return;

    for (let i = 0; i < this._activeNearCount; i++) {
      const prevSlot = this._activeNearSlots[i];
      this._nearFlags[prevSlot] = 0;
      this._syncSlotTier1Visibility(prevSlot);
      if (i >= candCount) {
        this._tier0ArtPool.hideAt(i);
      }
    }

    for (let i = 0; i < candCount; i++) {
      const s = candSlots[i];
      this._activeNearSlots[i] = s;
      this._nearFlags[s] = 1;
      this._syncSlotTier1Visibility(s);
      this._configureTier0Slot(i, s);
    }
    this._activeNearCount = candCount;
    this._tier0NeedRewrite = true;

    if (candCount > 0) {
      this._tier0ArtPool.commitColors();
      this._commitTier0UpperColors();
    }
    this._flushNearAttrDirtyRanges();
  }

  _configureTier0Slot(pIdx, s) {
    const layout = this.layout;
    const isFemale = layout.isFemale[s] === 1;
    const ok = layout.outfitKind[s];
    const garmentKind = ok === 0 ? 'trousers' : ok === 1 ? 'ihram' : 'robe';
    const isShortSleeve = layout.shortSleeves[s] === 1;

    this._tier0ArtPool.configureAgent(pIdx, {
      skinColor: layout.skinHex[s],
      upperArmColor: layout.armHex[s],
      forearmColor: layout.armHex[s],
      shortSleeveColor: layout.upperHex[s],
      lowerGarmentColor: layout.lowerHex[s],
      footColor: layout.skinHex[s],
      hasShortSleeve: isShortSleeve,
      isFemale,
      garmentKind,
    });

    const u = this._tier0UpperInsts;
    const setC = (inst, hex) => {
      _tmpColor.setHex(hex);
      inst.setColorAt(pIdx, _tmpColor);
    };

    setC(u.torso, layout.upperHex[s]);
    setC(u.shirtTorso, layout.upperHex[s]);
    setC(u.head, layout.skinHex[s]);
    setC(u.hair, layout.hairHex[s]);
    setC(u.beard, layout.hairHex[s]);
    setC(u.lightBeard, layout.hairHex[s]);
    setC(u.taqiyah, layout.headgearHex[s]);
    setC(u.shemagh, layout.headgearHex[s]);
    setC(u.ghutra, 0xfafaf8);
    setC(u.hijab, layout.headgearHex[s]);
    setC(u.khimar, layout.lowerHex[s]);
    setC(u.niqab, layout.lowerHex[s]);
  }

  _commitTier0UpperColors() {
    const u = this._tier0UpperInsts;
    const list = [
      u.torso,
      u.shirtTorso,
      u.head,
      u.hair,
      u.beard,
      u.lightBeard,
      u.taqiyah,
      u.shemagh,
      u.ghutra,
      u.hijab,
      u.khimar,
      u.niqab,
    ];
    for (let i = 0; i < list.length; i++) {
      if (list[i].instanceColor) list[i].instanceColor.needsUpdate = true;
    }
  }

  _releaseAllWalkers() {
    if (!this._wActive) return;
    for (let w = 0; w < MAX_WALKER_POOL; w++) {
      if (this._wActive[w] === 1) {
        this._wActive[w] = 0;
        this._wFreeStack[this._wFreeTop++] = w;
        this._clearWalkerSlotMatrix(w);
      }
    }
    this._activeWalkerCount = 0;
    this._highWaterWalkerIdx = -1;
    if (this._walkerGroup) {
      this._walkerGroup.visible = false;
    }
  }

  _clearWalkerSlotMatrix(w) {
    if (this._walkMesh) this._walkMesh.setMatrixAt(w, _zeroMat);
    if (this._walkShadowMesh) this._walkShadowMesh.setMatrixAt(w, _zeroMat);
  }

  _releaseWalkerSlot(w) {
    if (this._wActive[w] === 0) return;
    this._wActive[w] = 0;
    this._wSlot[w] = -1;
    this._wFreeStack[this._wFreeTop++] = w;
    this._activeWalkerCount--;
    this._clearWalkerSlotMatrix(w);
  }

  _configureWalkerSlotColors(w, s) {
    const layout = this.layout;
    if (!this._walkColsAData) return;

    writePackedPaletteCols(
      this._walkColsAData,
      this._walkColsBData,
      w,
      layout.skinHex[s],
      layout.upperHex[s],
      layout.lowerHex[s],
      layout.armHex[s],
      layout.headgearHex[s]
    );

    const isFemale = layout.isFemale[s] === 1;
    const ok = layout.outfitKind[s];
    const hg = layout.headgearKind[s];
    this._walkMetaData[w * 2] = isFemale ? 0.0 : ok === 1 ? 1.0 : ok === 0 ? 3.0 : 2.0;
    this._walkMetaData[w * 2 + 1] = isFemale
      ? layout.hasNiqab[s] === 1
        ? 3.0
        : 2.0
      : hg === 2 || hg === 3
        ? 1.0
        : 0.0;

    if (w < this._wDirtyMin) this._wDirtyMin = w;
    if (w > this._wDirtyMax) this._wDirtyMax = w;
    this._wColorsDirty = true;
  }

  _setSlotState(s, nextState) {
    const prev = this._slotState[s];
    if (prev === nextState) return;
    if (prev === SLOT_SETTLED) this._settledCount--;
    if (nextState === SLOT_SETTLED) this._settledCount++;
    this._slotState[s] = nextState;
  }

  _getPrayerAttendanceCap(prayerId) {
    if (prayerId === 'fajr') return 0.92;
    if (prayerId === 'asr') return 0.955;
    if (prayerId === 'dhuhr') return 0.975;
    if (prayerId === 'maghrib') return 0.99;
    if (prayerId === 'jumuah') return 1.0;
    return 1.0;
  }

  /**
   * Returns exact live number of settled worshippers + actively entering/exiting walkers in the mosque.
   */
  getLiveWorshipperCount() {
    if (!this.built || !this.layout) return 0;
    return Math.max(0, this._settledCount + this._activeWalkerCount);
  }

  _acquireWalkerForSlot(s, mode, startX, startZ, startYaw, standT) {
    if (this._wFreeTop <= 0) return -1;
    const w = this._wFreeStack[--this._wFreeTop];
    const layout = this.layout;
    const isFemale = layout.isFemale[s] === 1;
    const isSecondFloor = layout.isSecondFloor ? layout.isSecondFloor[s] === 1 : false;

    this._wActive[w] = 1;
    this._wMode[w] = mode;
    this._wSlot[w] = s;
    this._wX[w] = startX;
    this._wY[w] = isSecondFloor
      ? getSecondFloorHeightAt(startX, startZ)
      : this.ctx.terrain.getHaramGroundHeightAt(startX, startZ);
    this._wZ[w] = startZ;
    this._wVx[w] = Math.sin(startYaw);
    this._wVz[w] = Math.cos(startYaw);
    this._wYaw[w] = startYaw;
    this._wPhase[w] = ((s * 1.61803) % 1) * Math.PI * 2;
    this._wSpeed[w] = 1.48 + ((s * 97) % 100) * 0.0046;
    this._wStandT[w] = standT;
    this._wTurnT[w] = 0;
    this._wTimer[w] = 0;
    this._wPrevDist[w] = mode === 1 ? Math.hypot(layout.x[s] - startX, layout.z[s] - startZ) : 9999;
    this._wStuckT[w] = 0;
    this._wStuckCheckX[w] = startX;
    this._wStuckCheckZ[w] = startZ;
    this._wStuckWinT[w] = 0;
    this._wDetourX[w] = 0;
    this._wDetourZ[w] = 0;
    this._wDetourT[w] = 0;
    this._wGateAppX[w] = 0;
    this._wGateAppZ[w] = 0;
    this._wGateX[w] = 0;
    this._wGateZ[w] = 0;
    this._wGateEntryX[w] = 0;
    this._wGateEntryZ[w] = 0;
    this._wGateInX[w] = 0;
    this._wGateInZ[w] = -1;
    this._wGateHalfW[w] = 3.0;
    this._wGateStage[w] = 3;
    this._wFieldId[w] =
      mode === 1
        ? this._flowSys.getInflowFieldForSlot(
            layout.x[s],
            layout.z[s],
            layout.zone[s],
            isFemale,
            isSecondFloor
          )
        : isSecondFloor
          ? -3
          : isFemale
            ? -2
            : -1;

    this._configureWalkerSlotColors(w, s);
    this._activeWalkerCount++;
    if (w > this._highWaterWalkerIdx) this._highWaterWalkerIdx = w;
    return w;
  }

  _computePreparationTargetOrder(scatterFillTarget, prayerId) {
    const lateCap = this._getPrayerAttendanceCap(prayerId);
    const iqamahTarget = Math.min(lateCap, Math.max(0.91, lateCap * 0.96));
    const fill = clamp01(scatterFillTarget);
    if (fill <= PRE_ADHAN_ORDER_SPLIT) {
      return {
        lateCap,
        iqamahTarget,
        targetOrder: Math.min(lateCap, Math.max(0.01, fill)),
      };
    }
    const finalFrac = clamp01((fill - PRE_ADHAN_ORDER_SPLIT) / (1.0 - PRE_ADHAN_ORDER_SPLIT));
    return {
      lateCap,
      iqamahTarget,
      targetOrder:
        PRE_ADHAN_ORDER_SPLIT + finalFrac * Math.max(0.01, iqamahTarget - PRE_ADHAN_ORDER_SPLIT),
    };
  }

  _syncPhaseTransitions(state, prayerDurationSec, prayerId) {
    const {
      phase,
      fillProgress,
      despawnProgress,
      prayerElapsedSec,
      postSunnahRakahs = 0,
      isPreview = false,
    } = state;
    const scatterFillTarget = state.scatterFillTarget ?? fillProgress;
    const layout = this.layout;
    const N = layout.count;
    const sorted = this._orderSortedSlots;
    const dSorted = this._departSortedSlots || sorted;
    const prevPhase = this._initializedPhase;
    const { lateCap, iqamahTarget, targetOrder } = this._computePreparationTargetOrder(
      scatterFillTarget,
      prayerId
    );
    const hasPostSunnah = (postSunnahRakahs || 0) > 0;

    const seekedBackward =
      (phase === 'ADHAN_PREPARATION' &&
        this._prevFillProgress >= 0 &&
        scatterFillTarget < this._prevFillProgress - 0.05) ||
      (phase === 'DESPAWNING' &&
        this._prevDespawnProgress >= 0 &&
        despawnProgress < this._prevDespawnProgress - 0.05) ||
      (phase === 'PRAYING' &&
        (prevPhase === 'POST_PRAYER_PEACE' ||
          (this._prevPrayerElapsedSec >= 0 && prayerElapsedSec < this._prevPrayerElapsedSec - 5)));

    this._prevFillProgress = scatterFillTarget;
    this._prevDespawnProgress = despawnProgress;
    this._prevPrayerElapsedSec = phase === 'PRAYING' ? prayerElapsedSec : -1;

    if (prevPhase === phase && !seekedBackward) return;
    this._initializedPhase = phase;
    this._needNearRefresh = true;

    if (phase === 'ADHAN_PREPARATION') {
      this._releaseAllWalkers();
      if (this._flowSys && typeof this._flowSys.resetGateLoads === 'function') {
        this._flowSys.resetGateLoads();
      }
      const isMidWindow = scatterFillTarget > 0.06;
      const settledOrder = isMidWindow ? Math.max(0.0, targetOrder - 0.08) : 0.0;

      this._inflowCursor = 0;
      this._maxSpawnedOrder = Math.max(0.01, targetOrder);

      for (let i = 0; i < N; i++) {
        const s = sorted[i];
        const ord = layout.orderParam[s];
        const tx = layout.x[s];
        const tz = layout.z[s];
        const isFemale = layout.isFemale[s] === 1;

        if (ord <= settledOrder) {
          this._setSlotState(s, SLOT_SETTLED);
          this._slotDynamicHidden[s] = 0;
          this._inflowCursor = i + 1;
        } else if (isMidWindow && ord <= targetOrder && this._wFreeTop > 0) {
          const isSecondFloor = layout.isSecondFloor ? layout.isSecondFloor[s] === 1 : false;
          this._flowSys.pickSpawnPointForSlot(
            s,
            tx,
            tz,
            layout.zone[s],
            isFemale,
            isSecondFloor,
            _spawnOut
          );
          let mx = _spawnOut.x;
          let mz = _spawnOut.z;
          let gateStage = _spawnOut.useGateWaypoint ? 0 : 3;
          const frac = Math.max(0.04, Math.min(0.86, (targetOrder - ord) / 0.08));
          const fId = this._flowSys.getInflowFieldForSlot(
            tx,
            tz,
            layout.zone[s],
            isFemale,
            isSecondFloor
          );
          if (_spawnOut.useGateWaypoint && !isSecondFloor) {
            // Advance mid-window live walker strictly along spawn -> approach -> gate lane -> interior entry -> target polyline
            const halfW = _spawnOut.clearHalfW || 2.5;
            const laneMax = Math.max(0.45, Math.min(2.25, halfW - 0.65));
            const laneFrac = (((s * 2654435761) >>> 0) / 4294967296) * 2.0 - 1.0;
            const laneOff = laneFrac * laneMax;
            const perpX = -_spawnOut.inZ;
            const perpZ = _spawnOut.inX;

            const ax = _spawnOut.approachX + perpX * laneOff;
            const az = _spawnOut.approachZ + perpZ * laneOff;
            const gx = _spawnOut.gateX + perpX * laneOff;
            const gz = _spawnOut.gateZ + perpZ * laneOff;
            const ex = _spawnOut.entryX + perpX * laneOff * 0.7;
            const ez = _spawnOut.entryZ + perpZ * laneOff * 0.7;
            const d0 = Math.hypot(ax - mx, az - mz);
            const d1 = Math.hypot(gx - ax, gz - az);
            const d2 = Math.hypot(ex - gx, ez - gz);
            const d3 = this._flowSys.hasLineOfSight(ex, ez, tx, tz, isFemale && fId === 5)
              ? Math.hypot(tx - ex, tz - ez)
              : 0;
            const totalD = Math.max(1, d0 + d1 + d2 + d3);
            const travel = frac * totalD;
            if (travel < d0 && d0 > 0.1) {
              const t0 = travel / d0;
              mx = lerp(_spawnOut.x, ax, t0);
              mz = lerp(_spawnOut.z, az, t0);
              gateStage = 0;
            } else if (travel < d0 + d1 && d1 > 0.1) {
              const t1 = (travel - d0) / d1;
              mx = lerp(ax, gx, t1);
              mz = lerp(az, gz, t1);
              gateStage = 1;
            } else if (travel < d0 + d1 + d2 && d2 > 0.1) {
              const t2 = (travel - d0 - d1) / d2;
              mx = lerp(gx, ex, t2);
              mz = lerp(gz, ez, t2);
              gateStage = 2;
            } else if (d3 > 0.1) {
              const t3 = Math.min(1, (travel - d0 - d1 - d2) / d3);
              mx = lerp(ex, tx, t3);
              mz = lerp(ez, tz, t3);
              gateStage = 3;
            } else {
              mx = ex;
              mz = ez;
              gateStage = 3;
            }
          } else if (
            isSecondFloor ||
            this._flowSys.hasLineOfSight(_spawnOut.x, _spawnOut.z, tx, tz, isFemale && fId === 5)
          ) {
            mx = lerp(_spawnOut.x, tx, frac);
            mz = lerp(_spawnOut.z, tz, frac);
          }
          if (isSecondFloor) {
            resolveSecondFloorObstacles2D(mx, mz, 0.40, _obsOut);
            mx = _obsOut.x;
            mz = _obsOut.z;
          } else if (this.ctx.layout.colliders) {
            resolveObstacles2D(mx, mz, 0.36, this.ctx.layout.colliders, _obsOut, 2);
            mx = _obsOut.x;
            mz = _obsOut.z;
          }
          const yawTargetX =
            gateStage === 0
              ? _spawnOut.approachX
              : gateStage === 1
                ? _spawnOut.gateX
                : gateStage === 2
                  ? _spawnOut.entryX
                  : tx;
          const yawTargetZ =
            gateStage === 0
              ? _spawnOut.approachZ
              : gateStage === 1
                ? _spawnOut.gateZ
                : gateStage === 2
                  ? _spawnOut.entryZ
                  : tz;
          const yaw = Math.atan2(yawTargetX - mx, yawTargetZ - mz);
          this._setSlotState(s, SLOT_WALK_IN);
          this._slotDynamicHidden[s] = 1;
          const wIdx = this._acquireWalkerForSlot(s, 1, mx, mz, yaw, 1.0);
          if (wIdx >= 0 && _spawnOut.useGateWaypoint && !isSecondFloor) {
            this._wGateAppX[wIdx] = _spawnOut.approachX;
            this._wGateAppZ[wIdx] = _spawnOut.approachZ;
            this._wGateX[wIdx] = _spawnOut.gateX;
            this._wGateZ[wIdx] = _spawnOut.gateZ;
            this._wGateEntryX[wIdx] = _spawnOut.entryX;
            this._wGateEntryZ[wIdx] = _spawnOut.entryZ;
            this._wGateInX[wIdx] = _spawnOut.inX;
            this._wGateInZ[wIdx] = _spawnOut.inZ;
            this._wGateHalfW[wIdx] = _spawnOut.clearHalfW;
            this._wGateStage[wIdx] = gateStage;
          }
          this._inflowCursor = i + 1;
        } else {
          this._setSlotState(s, SLOT_WAIT);
          this._slotDynamicHidden[s] = 1;
        }
        this._syncSlotTier1Visibility(s);
      }
      this._flushNearAttrDirtyRanges();
    } else if (phase === 'PRAYING') {
      if (prevPhase === 'ADHAN_PREPARATION' && !seekedBackward) {
        for (let i = 0; i < N; i++) {
          const s = sorted[i];
          if (layout.orderParam[s] > iqamahTarget) break;
          if (this._slotState[s] !== SLOT_SETTLED) {
            this._setSlotState(s, SLOT_SETTLED);
            this._slotDynamicHidden[s] = 0;
            this._syncSlotTier1Visibility(s);
          }
          if (i >= this._inflowCursor) this._inflowCursor = i + 1;
        }
        for (let w = 0; w <= this._highWaterWalkerIdx; w++) {
          if (this._wActive[w] === 1 && this._wMode[w] === 1) {
            const s = this._wSlot[w];
            if (s >= 0 && layout.orderParam[s] <= iqamahTarget) {
              this._setSlotState(s, SLOT_SETTLED);
              this._slotDynamicHidden[s] = 0;
              this._syncSlotTier1Visibility(s);
              this._releaseWalkerSlot(w);
            }
          }
        }
        if (this._maxSpawnedOrder < iqamahTarget) this._maxSpawnedOrder = iqamahTarget;
        this._flushNearAttrDirtyRanges();
        this._tier0NeedRewrite = true;
      } else {
        this._releaseAllWalkers();
        const pFrac =
          prayerDurationSec > 0 ? clamp01(prayerElapsedSec / (prayerDurationSec * 0.78)) : 1.0;
        const initialTarget = lerp(iqamahTarget, lateCap, pFrac);
        this._maxSpawnedOrder = initialTarget;
        this._inflowCursor = 0;
        for (let i = 0; i < N; i++) {
          const s = sorted[i];
          if (layout.orderParam[s] <= initialTarget) {
            this._setSlotState(s, SLOT_SETTLED);
            this._slotDynamicHidden[s] = 0;
            this._inflowCursor = i + 1;
          } else {
            this._setSlotState(s, SLOT_WAIT);
            this._slotDynamicHidden[s] = 1;
          }
          this._syncSlotTier1Visibility(s);
        }
        this._flushNearAttrDirtyRanges();
        this._tier0NeedRewrite = true;
      }
    } else if (phase === 'POST_PRAYER_PEACE') {
      this._releaseAllWalkers();
      this._maxSpawnedOrder = lateCap;
      for (let s = 0; s < N; s++) {
        if (layout.orderParam[s] <= lateCap) {
          this._setSlotState(s, SLOT_SETTLED);
          this._slotDynamicHidden[s] = 0;
        } else {
          this._setSlotState(s, SLOT_EXITED);
          this._slotDynamicHidden[s] = 1;
        }
        this._syncSlotTier1Visibility(s);
      }
      this._flushNearAttrDirtyRanges();
      this._tier0NeedRewrite = true;
    } else if (phase === 'DESPAWNING') {
      this._releaseAllWalkers();
      this._maxSpawnedOrder = lateCap;
      const departTarget = computeDepartTarget(despawnProgress, hasPostSunnah, isPreview);
      const isMidDispersal = despawnProgress > 0.02;
      const exitedCutoff = isMidDispersal ? Math.max(0, departTarget - 0.14) : -1;
      const walkingCutoff = isMidDispersal ? departTarget : 0;

      this._departCursor = 0;
      let keepAdvancing = true;
      for (let i = 0; i < N; i++) {
        const s = dSorted[i];
        const ord = layout.orderParam[s];
        const dRank = layout.departParam ? layout.departParam[s] : 1.0 - ord;
        if (ord > lateCap || dRank <= exitedCutoff) {
          this._setSlotState(s, SLOT_EXITED);
          this._slotDynamicHidden[s] = 1;
          if (keepAdvancing) this._departCursor = i + 1;
        } else if (isMidDispersal && dRank <= walkingCutoff && this._wFreeTop > 0) {
          const isFemale = layout.isFemale[s] === 1;
          const isSecondFloor = layout.isSecondFloor ? layout.isSecondFloor[s] === 1 : false;
          let yaw;
          if (isSecondFloor) {
            this._flowSys.pickSecondFloorPortalForSlot(
              s,
              layout.x[s],
              layout.z[s],
              isFemale,
              _spawnOut
            );
            yaw = Math.atan2(_spawnOut.x - layout.x[s], _spawnOut.z - layout.z[s]);
          } else {
            const field = isFemale ? this._flowSys.exitFemaleField : this._flowSys.exitMaleField;
            this._flowSys.sampleFlow(field, layout.x[s], layout.z[s], _flowOut);
            yaw = _flowOut.x !== 0 || _flowOut.z !== 0
              ? Math.atan2(_flowOut.x, _flowOut.z)
              : layout.yaw[s] + Math.PI;
          }
          this._setSlotState(s, SLOT_WALK_OUT);
          this._slotDynamicHidden[s] = 1;
          this._acquireWalkerForSlot(s, 2, layout.x[s], layout.z[s], yaw, 1.0);
          if (keepAdvancing) this._departCursor = i + 1;
        } else {
          keepAdvancing = false;
          this._setSlotState(s, SLOT_SETTLED);
          this._slotDynamicHidden[s] = 0;
        }
        this._syncSlotTier1Visibility(s);
      }
      this._flushNearAttrDirtyRanges();
      this._tier0NeedRewrite = true;
    }
  }

  _updateInflowSpawning(scatterFillTarget, prayerId) {
    const layout = this.layout;
    const N = layout.count;
    const sorted = this._orderSortedSlots;
    const { iqamahTarget, targetOrder } = this._computePreparationTargetOrder(
      scatterFillTarget,
      prayerId
    );
    if (targetOrder > this._maxSpawnedOrder) {
      this._maxSpawnedOrder = targetOrder;
    }

    // Spawn incoming waves proportionally outside Masjid al-Haram gates within pool budget
    let spawnedThisFrame = 0;
    const maxSpawnBurst = scatterFillTarget >= PRE_ADHAN_ORDER_SPLIT ? 120 : 48;
    while (
      this._inflowCursor < N &&
      this._wFreeTop > 0 &&
      spawnedThisFrame < maxSpawnBurst
    ) {
      const s = sorted[this._inflowCursor];
      if (layout.orderParam[s] > targetOrder) break;

      if (this._slotState[s] === SLOT_WAIT) {
        const isFemale = layout.isFemale[s] === 1;
        const isSecondFloor = layout.isSecondFloor ? layout.isSecondFloor[s] === 1 : false;
        this._flowSys.pickSpawnPointForSlot(
          s,
          layout.x[s],
          layout.z[s],
          layout.zone[s],
          isFemale,
          isSecondFloor,
          _spawnOut
        );
        const yawTargetX = _spawnOut.useGateWaypoint && !isSecondFloor ? _spawnOut.approachX : layout.x[s];
        const yawTargetZ = _spawnOut.useGateWaypoint && !isSecondFloor ? _spawnOut.approachZ : layout.z[s];
        const yaw = Math.atan2(yawTargetX - _spawnOut.x, yawTargetZ - _spawnOut.z);
        this._setSlotState(s, SLOT_WALK_IN);
        this._slotDynamicHidden[s] = 1;
        this._syncSlotTier1Visibility(s);
        const wIdx = this._acquireWalkerForSlot(s, 1, _spawnOut.x, _spawnOut.z, yaw, 1.0);
        if (wIdx >= 0 && _spawnOut.useGateWaypoint && !isSecondFloor) {
          this._wGateAppX[wIdx] = _spawnOut.approachX;
          this._wGateAppZ[wIdx] = _spawnOut.approachZ;
          this._wGateX[wIdx] = _spawnOut.gateX;
          this._wGateZ[wIdx] = _spawnOut.gateZ;
          this._wGateEntryX[wIdx] = _spawnOut.entryX;
          this._wGateEntryZ[wIdx] = _spawnOut.entryZ;
          this._wGateInX[wIdx] = _spawnOut.inX;
          this._wGateInZ[wIdx] = _spawnOut.inZ;
          this._wGateHalfW[wIdx] = _spawnOut.clearHalfW;
          this._wGateStage[wIdx] = 0;
        }
        spawnedThisFrame++;
      }
      this._inflowCursor++;
    }

    // Converge interior/Mataf/Mas'a rows right before Iqamah so rows stand aligned in Qiblah
    if (scatterFillTarget >= 0.985) {
      while (this._inflowCursor < N) {
        const s = sorted[this._inflowCursor];
        if (layout.orderParam[s] > iqamahTarget) break;
        this._inflowCursor++;
        if (this._slotState[s] !== SLOT_SETTLED) {
          this._setSlotState(s, SLOT_SETTLED);
          this._slotDynamicHidden[s] = 0;
          this._syncSlotTier1Visibility(s);
        }
      }
      for (let w = 0; w <= this._highWaterWalkerIdx; w++) {
        if (this._wActive[w] === 1 && this._wMode[w] === 1) {
          const s = this._wSlot[w];
          if (s >= 0 && layout.orderParam[s] <= iqamahTarget) {
            if (this._slotState[s] !== SLOT_SETTLED) {
              this._setSlotState(s, SLOT_SETTLED);
              this._slotDynamicHidden[s] = 0;
              this._syncSlotTier1Visibility(s);
            }
            this._releaseWalkerSlot(w);
          }
        }
      }
      this._needNearRefresh = true;
    }
  }

  _updatePrayerLatecomerInflow(prayerElapsedSec, prayerDurationSec, prayerId) {
    const layout = this.layout;
    const N = layout.count;
    const sorted = this._orderSortedSlots;
    const lateCap = this._getPrayerAttendanceCap(prayerId);
    const iqamahTarget = Math.min(lateCap, Math.max(0.91, lateCap * 0.96));
    const pFrac =
      prayerDurationSec > 0 ? clamp01(prayerElapsedSec / (prayerDurationSec * 0.78)) : 1.0;
    const targetOrder = lerp(iqamahTarget, lateCap, pFrac);
    if (targetOrder > this._maxSpawnedOrder) {
      this._maxSpawnedOrder = targetOrder;
    }

    let spawnedThisFrame = 0;
    while (
      this._inflowCursor < N &&
      this._wFreeTop > 0 &&
      spawnedThisFrame < 22
    ) {
      const s = sorted[this._inflowCursor];
      if (layout.orderParam[s] > targetOrder) break;

      if (this._slotState[s] === SLOT_WAIT) {
        const isFemale = layout.isFemale[s] === 1;
        const isSecondFloor = layout.isSecondFloor ? layout.isSecondFloor[s] === 1 : false;
        this._flowSys.pickSpawnPointForSlot(
          s,
          layout.x[s],
          layout.z[s],
          layout.zone[s],
          isFemale,
          isSecondFloor,
          _spawnOut
        );
        const yawTargetX = _spawnOut.useGateWaypoint && !isSecondFloor ? _spawnOut.approachX : layout.x[s];
        const yawTargetZ = _spawnOut.useGateWaypoint && !isSecondFloor ? _spawnOut.approachZ : layout.z[s];
        const yaw = Math.atan2(yawTargetX - _spawnOut.x, yawTargetZ - _spawnOut.z);
        this._setSlotState(s, SLOT_WALK_IN);
        this._slotDynamicHidden[s] = 1;
        this._syncSlotTier1Visibility(s);
        const wIdx = this._acquireWalkerForSlot(s, 1, _spawnOut.x, _spawnOut.z, yaw, 1.0);
        if (wIdx >= 0 && _spawnOut.useGateWaypoint && !isSecondFloor) {
          this._wGateAppX[wIdx] = _spawnOut.approachX;
          this._wGateAppZ[wIdx] = _spawnOut.approachZ;
          this._wGateX[wIdx] = _spawnOut.gateX;
          this._wGateZ[wIdx] = _spawnOut.gateZ;
          this._wGateEntryX[wIdx] = _spawnOut.entryX;
          this._wGateEntryZ[wIdx] = _spawnOut.entryZ;
          this._wGateInX[wIdx] = _spawnOut.inX;
          this._wGateInZ[wIdx] = _spawnOut.inZ;
          this._wGateHalfW[wIdx] = _spawnOut.clearHalfW;
          this._wGateStage[wIdx] = 0;
        }
        spawnedThisFrame++;
      }
      this._inflowCursor++;
    }
  }

  _updateDispersalSpawning(despawnProgress, hasPostSunnah, isPreview) {
    const layout = this.layout;
    const N = layout.count;
    const dSorted = this._departSortedSlots || this._orderSortedSlots;
    const departTarget = computeDepartTarget(despawnProgress, hasPostSunnah, isPreview);

    let spawnedThisFrame = 0;
    const maxDepartBurst =
      despawnProgress > 0.78 || (departTarget >= 0.45 && departTarget <= 0.74) ? 110 : 42;

    while (
      this._departCursor < N &&
      this._wFreeTop > 0 &&
      spawnedThisFrame < maxDepartBurst
    ) {
      const s = dSorted[this._departCursor];
      const dRank = layout.departParam ? layout.departParam[s] : 1.0 - layout.orderParam[s];
      if (dRank > departTarget) break;

      if (this._slotState[s] === SLOT_SETTLED) {
        this._setSlotState(s, SLOT_WALK_OUT);
        this._slotDynamicHidden[s] = 1;
        this._syncSlotTier1Visibility(s);
        if (this._nearFlags && this._nearFlags[s] === 1) {
          this._needNearRefresh = true;
        }
        const cIdx = layout.cohort ? layout.cohort[s] : 0;
        const standFrac = this._cohortStandFrac ? this._cohortStandFrac[cIdx] : 0.0;
        this._acquireWalkerForSlot(
          s,
          2,
          layout.x[s],
          layout.z[s],
          layout.yaw[s],
          standFrac
        );
        spawnedThisFrame++;
      }
      this._departCursor++;
    }

    if (despawnProgress >= 0.99) {
      while (this._departCursor < N) {
        const s = dSorted[this._departCursor++];
        if (this._slotState[s] !== SLOT_EXITED) {
          this._setSlotState(s, SLOT_EXITED);
          this._slotDynamicHidden[s] = 1;
          this._syncSlotTier1Visibility(s);
          if (this._nearFlags && this._nearFlags[s] === 1) {
            this._needNearRefresh = true;
          }
        }
      }
    }
  }

  _stepGroundWithWallSlide(w, wx, wz, dirX, dirZ, moveDist, goalDx, goalDz, colliders, outPos) {
    const candX = wx + dirX * moveDist;
    const candZ = wz + dirZ * moveDist;
    if (!colliders) {
      outPos.x = candX;
      outPos.z = candZ;
      return;
    }
    enforceSweptNonTunnelingStep(wx, wz, candX, candZ, 0.34, colliders, _obsOut, 3.0);
    let rx = _obsOut.x;
    let rz = _obsOut.z;

    const pushX = rx - candX;
    const pushZ = rz - candZ;
    const pushLen = Math.hypot(pushX, pushZ);
    if (pushLen > 0.015) {
      const nx = pushX / pushLen;
      const nz = pushZ / pushLen;
      const dot = dirX * nx + dirZ * nz;
      if (dot < -0.04) {
        let tanX = dirX - dot * nx;
        let tanZ = dirZ - dot * nz;
        let tanLen = Math.hypot(tanX, tanZ);
        if (tanLen < 0.22) {
          tanX = -nz;
          tanZ = nx;
          const align = tanX * goalDx + tanZ * goalDz;
          if (align < -0.05 || (Math.abs(align) <= 0.05 && (w & 1) === 1)) {
            tanX = -tanX;
            tanZ = -tanZ;
          }
          tanLen = 1.0;
        }
        const tx = tanX / tanLen;
        const tz = tanZ / tanLen;
        const slideCandX = rx + tx * moveDist * 0.98;
        const slideCandZ = rz + tz * moveDist * 0.98;
        enforceSweptNonTunnelingStep(rx, rz, slideCandX, slideCandZ, 0.34, colliders, _slideOut, 2.5);
        const origMoveSq = (rx - wx) ** 2 + (rz - wz) ** 2;
        const slideMoveSq = (_slideOut.x - wx) ** 2 + (_slideOut.z - wz) ** 2;
        if (slideMoveSq > origMoveSq) {
          rx = _slideOut.x;
          rz = _slideOut.z;
        }
        this._wVx[w] = lerp(this._wVx[w], tx, 0.55);
        this._wVz[w] = lerp(this._wVz[w], tz, 0.55);
      }
    }
    outPos.x = rx;
    outPos.z = rz;
  }

  _triggerTwoSecondDetour(w, wx, wz, goalDx, goalDz, isSecondFloor, femaleLock, colliders, doorways) {
    const flowSys = this._flowSys;
    const baseLen = Math.hypot(goalDx, goalDz) || 1;
    const gx = goalDx / baseLen;
    const gz = goalDz / baseLen;

    if (!isSecondFloor && colliders) {
      if (
        steerTowardsDoorwayIfBlocked(
          wx,
          wz,
          wx + gx * 5.0,
          wz + gz * 5.0,
          0.34,
          colliders,
          doorways,
          _doorOut
        )
      ) {
        const dx = _doorOut.x - wx;
        const dz = _doorOut.z - wz;
        const dl = Math.hypot(dx, dz);
        if (dl > 0.2) {
          const ux = dx / dl;
          const uz = dz / dl;
          const px = wx + ux * 1.45;
          const pz = wz + uz * 1.45;
          if (!flowSys.isWorldCellBlocked(px, pz, femaleLock)) {
            this._wDetourX[w] = ux;
            this._wDetourZ[w] = uz;
            this._wDetourT[w] = 1.6;
            this._wVx[w] = ux;
            this._wVz[w] = uz;
            return;
          }
        }
      }
    }

    const baseAng = Math.atan2(gz, gx);
    const sgn = (w & 1) === 0 ? 1 : -1;
    const offsets = [0.65, -0.65, 1.22, -1.22, 1.78, -1.78, 2.35, -2.35];
    for (let i = 0; i < offsets.length; i++) {
      const ang = baseAng + offsets[i] * sgn;
      const ax = Math.cos(ang);
      const az = Math.sin(ang);
      const px = wx + ax * 1.85;
      const pz = wz + az * 1.85;
      const qx = wx + ax * 3.1;
      const qz = wz + az * 3.1;
      if (isSecondFloor) {
        resolveSecondFloorObstacles2D(px, pz, 0.38, _obsOut);
        if ((_obsOut.x - px) ** 2 + (_obsOut.z - pz) ** 2 < 0.04) {
          this._wDetourX[w] = ax;
          this._wDetourZ[w] = az;
          this._wDetourT[w] = 1.5;
          this._wVx[w] = ax;
          this._wVz[w] = az;
          return;
        }
      } else {
        if (
          (!colliders ||
            (isPointClearOfObstacles(px, pz, 0.40, colliders) &&
              isPointClearOfObstacles(qx, qz, 0.36, colliders))) &&
          !flowSys.isWorldCellBlocked(px, pz, femaleLock)
        ) {
          this._wDetourX[w] = ax;
          this._wDetourZ[w] = az;
          this._wDetourT[w] = 1.65;
          this._wVx[w] = ax;
          this._wVz[w] = az;
          return;
        }
      }
    }
  }

  _stepActiveWalkers(dtSec, cameraPos, hideSecondFloor = false) {
    if (!this._walkerGroup || this._activeWalkerCount <= 0) {
      if (this._walkerGroup) this._walkerGroup.visible = false;
      return;
    }

    const layout = this.layout;
    const flowSys = this._flowSys;
    const colliders = this.ctx.layout.colliders;
    const doorways = this.ctx.layout.doorways || [];
    const hw = this._highWaterWalkerIdx;

    // 1. Rebuild flat Spatial Hash Grid over active walkers (zero GC)
    flowSys.rebuildWalkerSpatialGrid(hw + 1, this._wActive, this._wX, this._wZ);

    const frameParity = this._simFrameCount & 1;
    const farWalkStrideDistSq = this._lastTierIdx >= 2 ? 42 * 42 : 56 * 56;
    const camX = cameraPos ? cameraPos.x : 0;
    const camZ = cameraPos ? cameraPos.z : 60;
    let newHighWater = -1;
    let dirtyTier1 = false;

    const animData = this._walkAnimData;
    const cohortArr = layout.cohort;
    const cohortSit = this._cohortSitOnArrive;

    for (let w = 0; w <= hw; w++) {
      if (this._wActive[w] === 0) continue;
      const s = this._wSlot[w];
      if (s < 0) {
        this._releaseWalkerSlot(w);
        continue;
      }
      const sitOnArrive = cohortSit[cohortArr ? cohortArr[s] : 0] === 1;

      const mode = this._wMode[w];
      const isFemale = layout.isFemale[s] === 1;
      const isSecondFloor = layout.isSecondFloor ? layout.isSecondFloor[s] === 1 : false;
      let wx = this._wX[w];
      let wz = this._wZ[w];
      const baseSpeed = this._wSpeed[w];
      const isFirstStep = this._wTimer[w] <= 0.0001;

      if (mode === 1) {
        // ── INFLOW: Gates/Plazas -> Doorway Steering / Flow-Field / Wall-Slide -> Slot ──
        const tx = layout.x[s];
        const tz = layout.z[s];
        const dx = tx - wx;
        const dz = tz - wz;
        const dist = Math.hypot(dx, dz);
        const dCamSq = (wx - camX) ** 2 + (wz - camZ) ** 2;

        if (!isFirstStep && dCamSq > farWalkStrideDistSq && dist > 2.5 && this._wTurnT[w] <= 0) {
          if ((w & 1) !== frameParity) {
            if (!(isSecondFloor && hideSecondFloor) && w > newHighWater) newHighWater = w;
            continue;
          }
        }
        const farStrided = !isFirstStep && dCamSq > farWalkStrideDistSq && dist > 2.5 && this._wTurnT[w] <= 0;
        const stepDt = farStrided ? Math.min(0.25, dtSec * 2.0) : dtSec;
        this._wTimer[w] += stepDt;

        if (dist < this._wPrevDist[w] - 0.03) {
          this._wStuckT[w] = 0;
        } else {
          this._wStuckT[w] += stepDt;
        }
        this._wPrevDist[w] = dist;

        if (this._wTurnT[w] > 0) {
          this._wTurnT[w] += stepDt * 2.4;
          const posAlpha = Math.min(1, stepDt * 9.0);
          this._wX[w] = lerp(wx, tx, posAlpha);
          this._wZ[w] = lerp(wz, tz, posAlpha);
          this._wY[w] = lerp(this._wY[w], layout.y[s], posAlpha);
          this._wYaw[w] = lerpAngle(this._wYaw[w], layout.yaw[s], Math.min(1, stepDt * 11.0));
          const strideStop = Math.max(0, 1 - this._wTurnT[w]);
          const standVal = sitOnArrive ? Math.max(0.0, 1.0 - this._wTurnT[w]) : 1.0;
          this._wStandT[w] = standVal;

          const aOff = w * 4;
          animData[aOff] = this._wPhase[w];
          animData[aOff + 1] = strideStop * 0.35;
          animData[aOff + 2] = standVal;

          if (this._wTurnT[w] >= 1.0) {
            this._setSlotState(s, SLOT_SETTLED);
            this._slotDynamicHidden[s] = 0;
            this._syncSlotTier1Visibility(s);
            this._releaseWalkerSlot(w);
            dirtyTier1 = true;
            continue;
          }
        } else if (dist <= 0.50 || (dist <= 2.4 && this._wStuckT[w] > 9.0) || this._wTimer[w] > 125.0) {
          this._wTurnT[w] = 0.01;
          const aOff = w * 4;
          animData[aOff] = this._wPhase[w];
          animData[aOff + 1] = 0.25;
          animData[aOff + 2] = 1.0;
        } else {
          const directX = dx / dist;
          const directZ = dz / dist;
          const fId = this._wFieldId[w];
          const femaleLock = isFemale && fId === 5;

          const inX = this._wGateInX[w];
          const inZ = this._wGateInZ[w];
          const perpX = -inZ;
          const perpZ = inX;
          const halfW = this._wGateHalfW[w] || 2.5;
          const laneMax = Math.max(0.45, Math.min(2.35, halfW - 0.65));
          const laneFrac = (((s * 2654435761) >>> 0) / 4294967296) * 2.0 - 1.0;
          const laneOff = laneFrac * laneMax;

          const relGateX = wx - this._wGateX[w];
          const relGateZ = wz - this._wGateZ[w];
          const alongFromGate = relGateX * inX + relGateZ * inZ;
          const latFromGate = relGateX * perpX + relGateZ * perpZ;
          const absLat = Math.abs(latFromGate);

          // Advance 4-stage gate funnel:
          // 0 (plaza -> perpendicular approach) -> 1 (approach -> doorway) -> 2 (doorway -> interior entry) -> 3 (interior -> slot)
          let gStage = this._wGateStage[w];
          if (!isSecondFloor && gStage === 0) {
            const dApp = Math.hypot(this._wGateAppX[w] - wx, this._wGateAppZ[w] - wz);
            if (dApp <= 2.8 || (alongFromGate >= -8.8 && alongFromGate <= 0.8 && absLat <= halfW + 0.65)) {
              gStage = 1;
              this._wGateStage[w] = 1;
            }
          } else if (!isSecondFloor && gStage === 1) {
            if ((alongFromGate >= 0.8 && absLat <= halfW + 0.65) || alongFromGate >= 1.8) {
              gStage = 2;
              this._wGateStage[w] = 2;
            }
          } else if (!isSecondFloor && gStage === 2) {
            const dEntry = Math.hypot(this._wGateEntryX[w] - wx, this._wGateEntryZ[w] - wz);
            if (dEntry <= 2.4 || (alongFromGate >= 7.5 && dist < 8.5) || alongFromGate >= 10.5) {
              gStage = 3;
              this._wGateStage[w] = 3;
            }
          }

          // Compute active goal vector for current stage (used by both steering & anti-stuck watchdog)
          let goalDx = dx;
          let goalDz = dz;
          if (!isSecondFloor && gStage === 0) {
            goalDx = this._wGateAppX[w] + perpX * laneOff - wx;
            goalDz = this._wGateAppZ[w] + perpZ * laneOff - wz;
          } else if (!isSecondFloor && gStage === 1) {
            if (absLat > halfW - 0.55) {
              // Off-axis near wall/jamb: center cleanly in front of the open portal before crossing
              goalDx = this._wGateX[w] - inX * 2.2 - wx;
              goalDz = this._wGateZ[w] - inZ * 2.2 - wz;
            } else {
              // Lined up inside portal width: stream smoothly in parallel lanes through the threshold
              goalDx = this._wGateX[w] + inX * 1.4 + perpX * laneOff - wx;
              goalDz = this._wGateZ[w] + inZ * 1.4 + perpZ * laneOff - wz;
            }
          } else if (!isSecondFloor && gStage === 2) {
            goalDx = this._wGateEntryX[w] + perpX * laneOff * 0.7 - wx;
            goalDz = this._wGateEntryZ[w] + perpZ * laneOff * 0.7 - wz;
          }

          // Fast 0.95-second Anti-Stuck Watchdog using the ACTIVE stage goal (never aiming through walls)
          if (this._wDetourT[w] > 0) {
            this._wDetourT[w] = Math.max(0, this._wDetourT[w] - stepDt);
          }
          this._wStuckWinT[w] += stepDt;
          if (this._wStuckWinT[w] >= 0.95) {
            const movedSq = (wx - this._wStuckCheckX[w]) ** 2 + (wz - this._wStuckCheckZ[w]) ** 2;
            this._wStuckCheckX[w] = wx;
            this._wStuckCheckZ[w] = wz;
            this._wStuckWinT[w] = 0;
            if (movedSq < 0.16) {
              if (!isSecondFloor && gStage === 1 && alongFromGate < 0.6 && absLat > halfW - 0.45) {
                // Trapped against exterior jamb/wing wall: pull cleanly back to the gate centerline
                const recDx = this._wGateX[w] - inX * 4.5 - wx;
                const recDz = this._wGateZ[w] - inZ * 4.5 - wz;
                const rl = Math.hypot(recDx, recDz) || 1;
                this._wGateStage[w] = 0;
                gStage = 0;
                this._wDetourX[w] = recDx / rl;
                this._wDetourZ[w] = recDz / rl;
                this._wDetourT[w] = 1.1;
                this._wVx[w] = recDx / rl;
                this._wVz[w] = recDz / rl;
              } else {
                this._triggerTwoSecondDetour(
                  w,
                  wx,
                  wz,
                  goalDx,
                  goalDz,
                  isSecondFloor,
                  femaleLock,
                  colliders,
                  doorways
                );
              }
            }
          }

          const doSteer = dCamSq < 72 * 72 || (w & 1) === frameParity || this._wDetourT[w] > 0 || gStage < 3;
          let dirX = this._wVx[w];
          let dirZ = this._wVz[w];
          let speedScale = 1.0;

          if (doSteer) {
            _flowOut.bottleneck = 0;
            const gLen = Math.hypot(goalDx, goalDz) || 1;
            const goalUnitX = goalDx / gLen;
            const goalUnitZ = goalDz / gLen;

            if (this._wDetourT[w] > 0) {
              dirX = lerp(goalUnitX, this._wDetourX[w], 0.88);
              dirZ = lerp(goalUnitZ, this._wDetourZ[w], 0.88);
            } else if (!isSecondFloor && gStage === 0) {
              if (
                colliders &&
                steerTowardsDoorwayIfBlocked(
                  wx,
                  wz,
                  wx + goalUnitX * Math.min(gLen, 5.2),
                  wz + goalUnitZ * Math.min(gLen, 5.2),
                  0.34,
                  colliders,
                  doorways,
                  _doorOut
                )
              ) {
                dirX = _doorOut.x - wx;
                dirZ = _doorOut.z - wz;
              } else {
                dirX = goalUnitX;
                dirZ = goalUnitZ;
              }
              const preLen = Math.hypot(dirX, dirZ) || 1;
              flowSys.steerAroundGridBlockers(
                wx,
                wz,
                dirX / preLen,
                dirZ / preLen,
                femaleLock,
                _steerOut
              );
              dirX = _steerOut.x;
              dirZ = _steerOut.z;
            } else if (!isSecondFloor && (gStage === 1 || gStage === 2)) {
              flowSys.steerAroundGridBlockers(
                wx,
                wz,
                goalUnitX,
                goalUnitZ,
                femaleLock,
                _steerOut
              );
              dirX = _steerOut.x;
              dirZ = _steerOut.z;
            } else if (isSecondFloor) {
              dirX = directX;
              dirZ = directZ;
            } else if (
              flowSys.hasLineOfSight(wx, wz, tx, tz, femaleLock) &&
              (!colliders ||
                isPointClearOfObstacles(
                  wx + directX * Math.min(dist, 2.1),
                  wz + directZ * Math.min(dist, 2.1),
                  0.34,
                  colliders
                ))
            ) {
              // Unobstructed path to slot: walk directly with zero sink clumping
              dirX = directX;
              dirZ = directZ;
            } else if (fId < 0) {
              // Outer Plaza slot steering: navigate doorways/open plaza lanes instead of wall-sticking
              if (
                colliders &&
                steerTowardsDoorwayIfBlocked(
                  wx,
                  wz,
                  wx + directX * Math.min(dist, 5.2),
                  wz + directZ * Math.min(dist, 5.2),
                  0.34,
                  colliders,
                  doorways,
                  _doorOut
                )
              ) {
                dirX = _doorOut.x - wx;
                dirZ = _doorOut.z - wz;
              } else {
                dirX = directX;
                dirZ = directZ;
              }
              const preLen = Math.hypot(dirX, dirZ) || 1;
              flowSys.steerAroundGridBlockers(
                wx,
                wz,
                dirX / preLen,
                dirZ / preLen,
                femaleLock,
                _steerOut
              );
              dirX = _steerOut.x;
              dirZ = _steerOut.z;
            } else {
              const curR = Math.hypot(wx, wz);
              const tarR = Math.hypot(tx, tz);
              if (curR > 0.5 && curR < 47.0 && tarR < 45.5) {
                // Inside Mataf orbiting Kaaba/Hijr/Maqam: steer cleanly along circular Mataf arc
                const curAng = Math.atan2(wz, wx);
                const tarAng = Math.atan2(tz, tx);
                let dAng = tarAng - curAng;
                while (dAng > Math.PI) dAng -= Math.PI * 2;
                while (dAng < -Math.PI) dAng += Math.PI * 2;
                const sgn = dAng >= 0 ? 1 : -1;
                const tangX = -Math.sin(curAng) * sgn;
                const tangZ = Math.cos(curAng) * sgn;
                const safeR = Math.max(14.5, tarR);
                const radX = Math.cos(curAng);
                const radZ = Math.sin(curAng);
                const radDrive = Math.max(-0.55, Math.min(0.55, (safeR - curR) * 0.16));
                dirX = tangX + radX * radDrive;
                dirZ = tangZ + radZ * radDrive;
              } else {
                const field = flowSys.inflowFields[fId];
                flowSys.sampleFlow(field, wx, wz, _flowOut);
                const fieldDist = flowSys.sampleDist(field, wx, wz);
                if (fieldDist <= 9.0 || dist < 24.0) {
                  const directBlend = fieldDist <= 7.0
                    ? 0.85
                    : Math.max(0.50, clamp01((24.0 - dist) / 14.0));
                  dirX = lerp(_flowOut.x, directX, directBlend);
                  dirZ = lerp(_flowOut.z, directZ, directBlend);
                } else {
                  dirX = _flowOut.x;
                  dirZ = _flowOut.z;
                }
                if (colliders) {
                  const cl = Math.hypot(dirX, dirZ) || 1;
                  if (
                    steerTowardsDoorwayIfBlocked(
                      wx,
                      wz,
                      wx + (dirX / cl) * 4.5,
                      wz + (dirZ / cl) * 4.5,
                      0.34,
                      colliders,
                      doorways,
                      _doorOut
                    )
                  ) {
                    dirX = _doorOut.x - wx;
                    dirZ = _doorOut.z - wz;
                  }
                }
              }

              const preLen = Math.hypot(dirX, dirZ) || 1;
              flowSys.steerAroundGridBlockers(
                wx,
                wz,
                dirX / preLen,
                dirZ / preLen,
                femaleLock,
                _steerOut
              );
              dirX = _steerOut.x;
              dirZ = _steerOut.z;
            }

            flowSys.computeNeighborSeparation(w, wx, wz, this._wActive, this._wX, this._wZ, _sepOut);
            let sepX = _sepOut.x;
            let sepZ = _sepOut.z;
            const sepMag = Math.hypot(sepX, sepZ);
            if (sepMag > 1.15) {
              const sScale = 1.15 / sepMag;
              sepX *= sScale;
              sepZ *= sScale;
            }

            const inDoorFunnel = !isSecondFloor && (gStage === 1 || gStage === 2);
            if (inDoorFunnel) {
              let sepAlong = sepX * inX + sepZ * inZ;
              let sepLat = sepX * perpX + sepZ * perpZ;
              // Never shove walkers sideways into door jambs or side arches
              if (absLat > halfW - 0.85 && latFromGate * sepLat > 0) {
                sepLat = 0;
              }
              // Keep active doorway stream moving forward without stalling
              if (gStage === 1 && sepAlong < -0.25) {
                sepAlong = -0.25;
              }
              sepX = inX * sepAlong + perpX * sepLat;
              sepZ = inZ * sepAlong + perpZ * sepLat;
            }

            const sepWeight = inDoorFunnel ? (gStage === 1 ? 0.24 : 0.30) : dist < 3.5 ? 0.24 : 0.62;
            dirX += sepX * sepWeight;
            dirZ += sepZ * sepWeight;

            const dl = Math.hypot(dirX, dirZ);
            if (dl > 1e-4) {
              dirX /= dl;
              dirZ /= dl;
            } else {
              dirX = goalUnitX;
              dirZ = goalUnitZ;
            }
            this._wVx[w] = dirX;
            this._wVz[w] = dirZ;

            if (inDoorFunnel) {
              speedScale = Math.max(
                0.68,
                1.0 - Math.min(0.32, _flowOut.bottleneck * 0.16 + Math.max(0, _sepOut.nearCount - 3) * 0.04)
              );
            } else {
              speedScale =
                1.0 -
                Math.min(
                  0.45,
                  _flowOut.bottleneck * 0.24 + Math.max(0, _sepOut.nearCount - 2) * 0.055
                );
            }
          }

          const stepSpeed = baseSpeed * speedScale;
          if (isSecondFloor) {
            let nx = wx + dirX * stepSpeed * stepDt;
            let nz = wz + dirZ * stepSpeed * stepDt;
            resolveSecondFloorObstacles2D(nx, nz, 0.36, _obsOut);
            nx = _obsOut.x;
            nz = _obsOut.z;
            this._wX[w] = nx;
            this._wZ[w] = nz;
            this._wY[w] = getSecondFloorHeightAt(nx, nz);
          } else {
            this._stepGroundWithWallSlide(
              w,
              wx,
              wz,
              dirX,
              dirZ,
              stepSpeed * stepDt,
              goalDx,
              goalDz,
              colliders,
              _obsOut
            );
            this._wX[w] = _obsOut.x;
            this._wZ[w] = _obsOut.z;
            this._wY[w] = this.ctx.terrain.getHaramGroundHeightAt(_obsOut.x, _obsOut.z);
          }
          const targetYaw = Math.atan2(dirX, dirZ);
          this._wYaw[w] = lerpAngle(this._wYaw[w], targetYaw, Math.min(1, stepDt * 8.0));
          this._wPhase[w] += stepSpeed * stepDt * 4.2;

          const aOff = w * 4;
          animData[aOff] = this._wPhase[w];
          animData[aOff + 1] = clamp01(stepSpeed / 1.45);
          animData[aOff + 2] = 1.0;
        }
      } else {
        // ── OUTFLOW: Rise smoothly -> Dispersal Flow-Field / 2F Stairwell -> Exit ──
        if (this._wStandT[w] < 1.0) {
          this._wTimer[w] += dtSec;
          this._wStandT[w] = Math.min(1.0, this._wStandT[w] + dtSec / 0.85);
          this._wStuckCheckX[w] = wx;
          this._wStuckCheckZ[w] = wz;
          this._wStuckWinT[w] = 0;
          const aOff = w * 4;
          animData[aOff] = this._wPhase[w];
          animData[aOff + 1] = 0.0;
          animData[aOff + 2] = this._wStandT[w];
        } else if (isSecondFloor) {
          this._wTimer[w] += dtSec;
          flowSys.pickSecondFloorPortalForSlot(s, layout.x[s], layout.z[s], isFemale, _spawnOut);
          const pdx = _spawnOut.x - wx;
          const pdz = _spawnOut.z - wz;
          const pDist = Math.hypot(pdx, pdz);

          const dCamSq = (wx - camX) ** 2 + (wz - camZ) ** 2;
          const doSteer = dCamSq < 72 * 72 || (w & 1) === frameParity;
          let dirX = this._wVx[w];
          let dirZ = this._wVz[w];
          let speedScale = 1.0;

          if (doSteer || (dirX === 0 && dirZ === 0)) {
            if (pDist > 1e-4) {
              dirX = pdx / pDist;
              dirZ = pdz / pDist;
            }
            flowSys.computeNeighborSeparation(w, wx, wz, this._wActive, this._wX, this._wZ, _sepOut);
            dirX += _sepOut.x * 0.72;
            dirZ += _sepOut.z * 0.72;
            const dl = Math.hypot(dirX, dirZ);
            if (dl > 1e-4) {
              dirX /= dl;
              dirZ /= dl;
            }
            this._wVx[w] = dirX;
            this._wVz[w] = dirZ;
            speedScale = 1.0 - Math.min(0.45, Math.max(0, _sepOut.nearCount - 2) * 0.07);
          }

          const stepSpeed = baseSpeed * speedScale;
          let nx = wx + dirX * stepSpeed * dtSec;
          let nz = wz + dirZ * stepSpeed * dtSec;
          resolveSecondFloorObstacles2D(nx, nz, 0.36, _obsOut);
          nx = _obsOut.x;
          nz = _obsOut.z;

          this._wX[w] = nx;
          this._wZ[w] = nz;
          this._wY[w] = getSecondFloorHeightAt(nx, nz);
          const targetYaw = Math.atan2(dirX, dirZ);
          this._wYaw[w] = lerpAngle(this._wYaw[w], targetYaw, Math.min(1, dtSec * 8.0));
          this._wPhase[w] += stepSpeed * dtSec * 4.2;

          const aOff = w * 4;
          animData[aOff] = this._wPhase[w];
          animData[aOff + 1] = clamp01(stepSpeed / 1.45);
          animData[aOff + 2] = 1.0;

          if (Math.hypot(_spawnOut.x - nx, _spawnOut.z - nz) <= 2.2 || this._wTimer[w] > 28.0) {
            this._setSlotState(s, SLOT_EXITED);
            this._slotDynamicHidden[s] = 1;
            this._syncSlotTier1Visibility(s);
            this._releaseWalkerSlot(w);
            dirtyTier1 = true;
            continue;
          }
        } else {
          const dCamSq = (wx - camX) ** 2 + (wz - camZ) ** 2;
          if (!isFirstStep && dCamSq > farWalkStrideDistSq && (w & 1) !== frameParity) {
            if (w > newHighWater) newHighWater = w;
            continue;
          }
          const farStrided = !isFirstStep && dCamSq > farWalkStrideDistSq;
          const stepDt = farStrided ? Math.min(0.25, dtSec * 2.0) : dtSec;
          this._wTimer[w] += stepDt;

          // 2-second Anti-Stuck Watchdog for ground dispersal crowds too
          if (this._wDetourT[w] > 0) {
            this._wDetourT[w] = Math.max(0, this._wDetourT[w] - stepDt);
          }
          const exitField = isFemale ? flowSys.exitFemaleField : flowSys.exitMaleField;
          this._wStuckWinT[w] += stepDt;
          if (this._wStuckWinT[w] >= 1.2) {
            const movedSq = (wx - this._wStuckCheckX[w]) ** 2 + (wz - this._wStuckCheckZ[w]) ** 2;
            this._wStuckCheckX[w] = wx;
            this._wStuckCheckZ[w] = wz;
            this._wStuckWinT[w] = 0;
            if (movedSq < 0.20) {
              flowSys.sampleFlow(exitField, wx, wz, _flowOut);
              const egx = _flowOut.x !== 0 || _flowOut.z !== 0 ? _flowOut.x : wx;
              const egz = _flowOut.x !== 0 || _flowOut.z !== 0 ? _flowOut.z : wz;
              this._triggerTwoSecondDetour(
                w,
                wx,
                wz,
                egx,
                egz,
                false,
                isFemale,
                colliders,
                doorways
              );
            }
          }

          const doSteer = dCamSq < 72 * 72 || (w & 1) === frameParity || this._wDetourT[w] > 0;
          let dirX = this._wVx[w];
          let dirZ = this._wVz[w];
          let speedScale = 1.0;

          if (doSteer) {
            flowSys.sampleFlow(exitField, wx, wz, _flowOut);
            let fdx = _flowOut.x;
            let fdz = _flowOut.z;

            if (fdx === 0 && fdz === 0) {
              const r = Math.hypot(wx, wz) || 1;
              fdx = wx / r;
              fdz = wz / r;
            }

            if (this._wDetourT[w] > 0) {
              dirX = lerp(fdx, this._wDetourX[w], 0.88);
              dirZ = lerp(fdz, this._wDetourZ[w], 0.88);
            } else {
              dirX = fdx;
              dirZ = fdz;
              if (
                colliders &&
                steerTowardsDoorwayIfBlocked(
                  wx,
                  wz,
                  wx + dirX * 4.5,
                  wz + dirZ * 4.5,
                  0.34,
                  colliders,
                  doorways,
                  _doorOut
                )
              ) {
                dirX = _doorOut.x - wx;
                dirZ = _doorOut.z - wz;
              }
            }

            const preLen = Math.hypot(dirX, dirZ) || 1;
            flowSys.steerAroundGridBlockers(
              wx,
              wz,
              dirX / preLen,
              dirZ / preLen,
              isFemale,
              _steerOut
            );
            dirX = _steerOut.x;
            dirZ = _steerOut.z;

            flowSys.computeNeighborSeparation(w, wx, wz, this._wActive, this._wX, this._wZ, _sepOut);
            dirX += _sepOut.x * 0.96;
            dirZ += _sepOut.z * 0.96;

            const dl = Math.hypot(dirX, dirZ);
            if (dl > 1e-4) {
              dirX /= dl;
              dirZ /= dl;
            }
            this._wVx[w] = dirX;
            this._wVz[w] = dirZ;

            speedScale =
              1.0 -
              Math.min(
                0.58,
                _flowOut.bottleneck * 0.36 + Math.max(0, _sepOut.nearCount - 2) * 0.08
              );
          }

          const stepSpeed = baseSpeed * speedScale;
          this._stepGroundWithWallSlide(
            w,
            wx,
            wz,
            dirX,
            dirZ,
            stepSpeed * stepDt,
            dirX,
            dirZ,
            colliders,
            _obsOut
          );
          const nx = _obsOut.x;
          const nz = _obsOut.z;

          this._wX[w] = nx;
          this._wZ[w] = nz;
          this._wY[w] = this.ctx.terrain.getHaramGroundHeightAt(nx, nz);
          const targetYaw = Math.atan2(dirX, dirZ);
          this._wYaw[w] = lerpAngle(this._wYaw[w], targetYaw, Math.min(1, stepDt * 8.0));
          this._wPhase[w] += stepSpeed * stepDt * 4.2;

          const aOff = w * 4;
          animData[aOff] = this._wPhase[w];
          animData[aOff + 1] = clamp01(stepSpeed / 1.45);
          animData[aOff + 2] = 1.0;

          if (
            flowSys.hasClearedOuterExit(nx, nz, layout.zone[s], isFemale) ||
            this._wTimer[w] > 140.0
          ) {
            this._setSlotState(s, SLOT_EXITED);
            this._slotDynamicHidden[s] = 1;
            this._syncSlotTier1Visibility(s);
            this._releaseWalkerSlot(w);
            dirtyTier1 = true;
            continue;
          }
        }
      }

      if (w > newHighWater) newHighWater = w;

      if (isSecondFloor && hideSecondFloor) {
        this._clearWalkerSlotMatrix(w);
        continue;
      }

      // Write single unified walker matrix (attribute shaders handle all attire variants)
      _tmpPos.set(this._wX[w], this._wY[w], this._wZ[w]);
      _tmpEuler.set(0, this._wYaw[w], 0, 'XYZ');
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(layout.widthScale[s], layout.heightScale[s], layout.widthScale[s]);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);

      this._walkMesh.setMatrixAt(w, _tmpMat);
      this._walkShadowMesh.setMatrixAt(w, _tmpMat);
    }

    if (dirtyTier1) {
      this._flushNearAttrDirtyRanges();
      this._needNearRefresh = true;
    }

    this._highWaterWalkerIdx = newHighWater;
    const activeDrawCount = newHighWater + 1;
    if (activeDrawCount <= 0) {
      this._walkerGroup.visible = false;
      return;
    }

    this._walkerGroup.visible = true;
    const showWalkShadow = SHADOW_HIDE_DIST_SQ_BY_TIER[this._lastTierIdx] > 0;
    this._walkMesh.count = activeDrawCount;
    this._walkShadowMesh.visible = showWalkShadow;
    this._walkShadowMesh.count = showWalkShadow ? activeDrawCount : 0;

    if (typeof this._walkMesh.instanceMatrix.clearUpdateRanges === 'function') {
      this._walkMesh.instanceMatrix.clearUpdateRanges();
      this._walkMesh.instanceMatrix.addUpdateRange(0, activeDrawCount * 16);
    }
    this._walkMesh.instanceMatrix.needsUpdate = true;

    if (showWalkShadow) {
      if (typeof this._walkShadowMesh.instanceMatrix.clearUpdateRanges === 'function') {
        this._walkShadowMesh.instanceMatrix.clearUpdateRanges();
        this._walkShadowMesh.instanceMatrix.addUpdateRange(0, activeDrawCount * 16);
      }
      this._walkShadowMesh.instanceMatrix.needsUpdate = true;
    }

    if (typeof this._walkAnimAttr.clearUpdateRanges === 'function') {
      this._walkAnimAttr.clearUpdateRanges();
      this._walkAnimAttr.addUpdateRange(0, activeDrawCount * 4);
    }
    this._walkAnimAttr.needsUpdate = true;

    if (this._wColorsDirty && this._wDirtyMax >= this._wDirtyMin) {
      const lo = this._wDirtyMin;
      const span = this._wDirtyMax - lo + 1;
      const colAttrs4 = [this._walkColsAAttr, this._walkColsBAttr];
      for (let c = 0; c < colAttrs4.length; c++) {
        const attr = colAttrs4[c];
        if (typeof attr.clearUpdateRanges === 'function') {
          attr.clearUpdateRanges();
          attr.addUpdateRange(lo * 4, span * 4);
        }
        attr.needsUpdate = true;
      }
      if (typeof this._walkMetaAttr.clearUpdateRanges === 'function') {
        this._walkMetaAttr.clearUpdateRanges();
        this._walkMetaAttr.addUpdateRange(lo * 2, span * 2);
      }
      this._walkMetaAttr.needsUpdate = true;
      this._wDirtyMin = MAX_WALKER_POOL;
      this._wDirtyMax = -1;
      this._wColorsDirty = false;
    }
  }

  /**
   * Main per-frame update called by MakkahLivePrayerManager.
   *
   * @param {{
   *   active: boolean,
   *   phase: 'NORMAL'|'ADHAN_PREPARATION'|'PRAYING'|'POST_PRAYER_PEACE'|'DESPAWNING',
   *   prayerId?: 'fajr'|'dhuhr'|'jumuah'|'asr'|'maghrib'|'isha',
   *   rakahs: 2|3|4,
   *   prayerElapsedSec: number,
   *   prayerDurationSec?: number,
   *   fillProgress: number,
   *   despawnProgress: number,
   *   isPreAdhan?: boolean,
   *   postAdhanSec?: number,
   *   elapsedSec: number,
   *   dtSec?: number,
   *   isPreview?: boolean,
   * }} state
   * @param {THREE.Vector3|undefined} cameraPos
   * @param {{ qualityState?: any, frustum?: THREE.Frustum }} [renderOpts]
   */
  update(state, cameraPos, renderOpts = {}) {
    if (!state.active || state.phase === 'NORMAL') {
      if (this.group.visible) {
        this.group.visible = false;
      }
      return;
    }

    if (!this.built || !this.layout) {
      return;
    }

    this.group.visible = true;
    this._simFrameCount++;
    const dtSec = state.dtSec !== undefined ? Math.max(0, Math.min(0.25, state.dtSec)) : 0.016;
    const frustum = renderOpts.frustum;
    const qualityState = renderOpts.qualityState;
    const tierIdx =
      qualityState && typeof qualityState.tier === 'number'
        ? Math.max(0, Math.min(3, qualityState.tier))
        : 1;
    this._lastTierIdx = tierIdx;
    const prayerId = state.prayerId || this._activePrayerId || 'dhuhr';
    const prayerDurationSec = state.prayerDurationSec || getAuthenticPrayerDurationSec(state.rakahs);
    const scatterFillTarget = state.scatterFillTarget ?? state.fillProgress;
    const hasPostSunnah = (state.postSunnahRakahs || 0) > 0;
    const isPreview = Boolean(state.isPreview);
    this._activePrayerId = prayerId;
    this._isPreAdhan = Boolean(state.isPreAdhan);

    const hideSecondFloor = Boolean(this.ctx.roof && this.ctx.roof.currentCutawayMode >= 2);
    if (hideSecondFloor !== this._lastHideSecondFloor) {
      this._lastHideSecondFloor = hideSecondFloor;
      this._needNearRefresh = true;
    }

    // Cache cohort arrival sit/stand intent and current standing fraction for incoming/exiting walkers
    const janazahLifecycle = getJanazahLifecycleTiming(state);
    for (let c = 0; c < WAVE_BUCKET_COUNT; c++) {
      if (state.phase === 'ADHAN_PREPARATION') {
        evaluateCohortLifecyclePose(c, state, _tier1Pose, state.elapsedSec);
        this._cohortSitOnArrive[c] = _tier1Pose.kneelAmt > 0.5 ? 1 : 0;
        this._cohortStandFrac[c] = clamp01(1.0 - _tier1Pose.kneelAmt);
      } else if (state.phase === 'DESPAWNING') {
        evaluateCohortLifecyclePose(c, state, _tier1Pose, state.elapsedSec);
        this._cohortSitOnArrive[c] = 0;
        this._cohortStandFrac[c] = clamp01(1.0 - _tier1Pose.kneelAmt);
      } else {
        this._cohortSitOnArrive[c] = 0;
        this._cohortStandFrac[c] = 0;
      }
    }

    // 0. Sync Phase State Machine + Dynamic Gate Crowd Inflow / Dispersal + Master Imam
    this._syncPhaseTransitions(state, prayerDurationSec, prayerId);
    if (this._imamController) {
      this._imamController.update(state);
    }

    if (state.phase === 'ADHAN_PREPARATION') {
      this._updateInflowSpawning(scatterFillTarget, prayerId);
      this._stepActiveWalkers(dtSec, cameraPos, hideSecondFloor);
    } else if (state.phase === 'PRAYING') {
      this._updatePrayerLatecomerInflow(state.prayerElapsedSec, prayerDurationSec, prayerId);
      this._stepActiveWalkers(dtSec, cameraPos, hideSecondFloor);
    } else if (state.phase === 'POST_PRAYER_PEACE') {
      if (this._walkerGroup) this._walkerGroup.visible = false;
    } else if (state.phase === 'DESPAWNING') {
      this._updateDispersalSpawning(state.despawnProgress, hasPostSunnah, isPreview);
      this._stepActiveWalkers(dtSec, cameraPos, hideSecondFloor);
    } else if (this._walkerGroup) {
      this._walkerGroup.visible = false;
    }

    this._uniforms.uOrderMin.value = 0.0;
    this._uniforms.uOrderMax.value = 1.0;

    const isIqamahAudio =
      state.phase === 'PRAYING' &&
      Boolean(state.audioPoseState?.active) &&
      state.audioPoseState.stepKind === 'iqamah';
    const inJanazahWindow = janazahLifecycle.inWindow;
    const useCohortBuckets =
      state.phase === 'ADHAN_PREPARATION' ||
      (state.phase === 'DESPAWNING' && (hasPostSunnah || inJanazahWindow));
    this._uniforms.uUseCohort.value = isIqamahAudio ? 2.0 : useCohortBuckets ? 1.0 : 0.0;

    // 1. Update Tier 1 Wave-Bucket / Cohort Skeletal Uniforms (skip redundant work on static holds)
    const audioStepKey =
      state.audioPoseState && state.audioPoseState.active ? state.audioPoseState.stepKind : '';
    const isStaticHold =
      (state.phase === 'ADHAN_PREPARATION' && (state.isPreAdhan || state.isAdhanActive)) ||
      state.phase === 'POST_PRAYER_PEACE' ||
      (state.phase === 'DESPAWNING' && !hasPostSunnah && !inJanazahWindow) ||
      (state.phase === 'PRAYING' &&
        isAuthenticPrayerStaticHold(
          state.phase,
          state.prayerElapsedSec,
          state.rakahs,
          state.audioPoseState
        ));
    const t1HoldSig = isStaticHold
      ? `${state.phase}|${state.isPreAdhan ? 1 : 0}|${state.isAdhanActive ? 1 : 0}|${state.rakahs}|${state.audioPoseState?.currentRakah ?? 0}|${audioStepKey}|hold`
      : '';
    const needTier1Uniforms =
      !isStaticHold ||
      t1HoldSig !== this._lastTier1UpdateSignature ||
      Math.abs(state.elapsedSec - this._lastTier1BreathSec) >= 0.08;

    if (needTier1Uniforms) {
      this._lastTier1UpdateSignature = t1HoldSig;
      this._lastTier1BreathSec = state.elapsedSec;
      const bonePS = this._uniforms.uBonePosScale.value;
      const boneQ = this._uniforms.uBoneQuat.value;
      const shArr = this._uniforms.uWaveShadow.value;
      const isTaswiyahAudio =
        !useCohortBuckets &&
        state.phase === 'PRAYING' &&
        Boolean(state.audioPoseState?.active) &&
        state.audioPoseState.stepKind === 'taswiyah';

      for (let w = 0; w < WAVE_BUCKET_COUNT; w++) {
        const breathe = Math.sin(state.elapsedSec * 2.0 + w * 0.7) * 0.012;
        if (useCohortBuckets) {
          evaluateCohortLifecyclePose(w, state, _tier1Pose, state.elapsedSec);
        } else {
          const stepDelay = isIqamahAudio
            ? getIqamahStaggeredDelaySec(w, state.audioPoseState.stepDurationSec)
            : WAVE_DELAYS[w];
          const delayedT = Math.max(0, state.prayerElapsedSec - stepDelay);
          const mode = state.phase === 'PRAYING' ? 'PRAYING' : 'PREP_SIT';
          evaluateAuthenticCongregationPose(
            delayedT,
            state.rakahs,
            _tier1Pose,
            state.elapsedSec,
            mode,
            1.0,
            state.audioPoseState,
            stepDelay
          );
        }
        computeUnifiedCrowdPrayerFrame(
          _tier1Pose,
          { shoulderX: 0.19, seatedArmX: 0.19, isFemale: false, breathe, smoothTransition: true },
          _tier1Frame
        );

        const base = w * BONES_PER_WAVE;

        if (_tier1Frame.isKneeling) {
          bonePS[base + 0].set(0, 0, 0, 0);
          boneQ[base + 0].set(0, 0, 0, 1);

          bonePS[base + 1].set(0, 0, _tier1Frame.hipZ, _tier1Frame.lowerScaleY);
          boneQ[base + 1].set(0, 0, 0, 1);
        } else {
          bonePS[base + 0].set(0, _tier1Frame.hipTargetY, _tier1Frame.hipBackZ, _tier1Frame.legScaleY);
          _tmpEuler.set(_tier1Frame.legRx, 0, 0, 'XYZ');
          _tmpQuat.setFromEuler(_tmpEuler);
          boneQ[base + 0].set(_tmpQuat.x, _tmpQuat.y, _tmpQuat.z, _tmpQuat.w);

          bonePS[base + 1].set(0, 0, 0, 0);
          boneQ[base + 1].set(0, 0, 0, 1);
        }

        bonePS[base + 2].set(0, _tier1Frame.torsoY, _tier1Frame.torsoZ, 1);
        _tmpEuler.set(_tier1Frame.torsoRx, 0, 0, 'XYZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        boneQ[base + 2].set(_tmpQuat.x, _tmpQuat.y, _tmpQuat.z, _tmpQuat.w);

        bonePS[base + 3].set(0, _tier1Frame.headY, _tier1Frame.headZ, 1);
        _tmpEuler.set(_tier1Frame.headRx, _tier1Frame.headRy, 0, 'XYZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        boneQ[base + 3].set(_tmpQuat.x, _tmpQuat.y, _tmpQuat.z, _tmpQuat.w);

        writeTier1ArticulatedArmBones(_tier1Pose, _tier1Frame, bonePS, boneQ, base);

        let taswiyahDx = 0;
        let taswiyahDz = 0;
        if (isTaswiyahAudio) {
          computeTaswiyahAlignmentOffset(state.audioPoseState, w * 3.17 + 0.5, _taswiyahOffset);
          taswiyahDx = _taswiyahOffset.dx;
          taswiyahDz = _taswiyahOffset.dz;
          for (let b = 0; b < BONES_PER_WAVE; b++) {
            if (bonePS[base + b].w > 0.0005) {
              bonePS[base + b].x += taswiyahDx;
              bonePS[base + b].z += taswiyahDz;
            }
          }
        }
        shArr[w].set(
          _tier1Frame.shadowZ + taswiyahDz,
          _tier1Frame.shadowScaleX,
          _tier1Frame.shadowScaleZ,
          taswiyahDx
        );
      }
    }

    // 2. Per-sector Frustum Culling, LOD1 Distance Switch, Progressive mesh.count Cutoff, and Distant Shadow Culling
    const lod1DistSq = LOD1_DIST_SQ_BY_TIER[tierIdx];
    const shadowHideDistSq = SHADOW_HIDE_DIST_SQ_BY_TIER[tierIdx];
    const orderRevealCutoff =
      state.phase === 'ADHAN_PREPARATION' || state.phase === 'PRAYING'
        ? Math.min(1.0, this._maxSpawnedOrder + 0.005)
        : 1.0;

    for (let i = 0; i < this._sectors.length; i++) {
      const sec = this._sectors[i];
      if (sec.isSecondFloor && hideSecondFloor) {
        sec.group.visible = false;
        continue;
      }
      if (orderRevealCutoff < sec.minOrder) {
        sec.group.visible = false;
        continue;
      }
      if (frustum && !frustum.intersectsBox(sec.box)) {
        sec.group.visible = false;
        continue;
      }
      sec.group.visible = true;

      const dSqBox = cameraPos ? sec.box.distanceToPoint(cameraPos) ** 2 : 0;
      const useLod1 = dSqBox > lod1DistSq;
      sec.meshLod0.visible = !useLod1;
      sec.meshLod1.visible = useLod1;

      if (sec.mShadow) {
        sec.mShadow.mesh.visible =
          shadowHideDistSq > 0 && cameraPos ? dSqBox <= shadowHideDistSq : false;
      }

      if (Math.abs(orderRevealCutoff - sec.lastOrderLimit) > 0.002) {
        sec.lastOrderLimit = orderRevealCutoff;
        const fullReveal = orderRevealCutoff >= sec.maxOrder;
        const revCount = fullReveal
          ? sec.maxCount
          : upperBoundOrder(sec.orderArr, orderRevealCutoff);
        sec.meshLod0.count = revCount;
        sec.meshLod1.count = revCount;
        if (sec.mShadow) sec.mShadow.mesh.count = revCount;
      }
    }

    // 3. Refresh & Update Near Tier 0 Articulated Pool (only settled rows)
    this._refreshNearSlots(cameraPos, 0.0, orderRevealCutoff, state.elapsedSec, frustum, qualityState, hideSecondFloor);
    this._updateTier0Pool(state, cameraPos);
  }

  _updateTier0Pool(state, cameraPos) {
    const count = this._activeNearCount;
    const u = this._tier0UpperInsts;
    const layout = this.layout;
    if (!u || !layout) return;

    const all = [
      u.torso,
      u.shirtTorso,
      u.head,
      u.faceSclera,
      u.faceDetail,
      u.faceGlint,
      u.faceLips,
      u.beard,
      u.lightBeard,
      u.hair,
      u.taqiyah,
      u.shemagh,
      u.ghutra,
      u.agal,
      u.hijab,
      u.khimar,
      u.niqab,
      u.shadow,
    ];

    if (count === 0) {
      this._tier0ArtPool.flush();
      for (let i = 0; i < all.length; i++) {
        all[i].visible = false;
        all[i].count = 0;
      }
      this._tier0NeedRewrite = false;
      return;
    }

    const { phase, rakahs, prayerElapsedSec, elapsedSec } = state;
    const hasPostSunnah = (state.postSunnahRakahs || 0) > 0;
    const audioPoseState = state.audioPoseState || null;
    const isAudioActive = Boolean(phase === 'PRAYING' && audioPoseState && audioPoseState.active);
    let isStaticHoldPose = false;
    let isTashahhudOsc = false;
    let staticSig = '';

    if (isAudioActive) {
      const sk = audioPoseState.stepKind;
      const iqamahDoneSec = Math.max(3.2, (audioPoseState.stepDurationSec || 48.29) - 2.0);
      isTashahhudOsc = sk === 'tashahhud_mid_hold' || sk === 'tashahhud_final_hold';
      isStaticHoldPose =
        sk === 'qiyam_recite' ||
        (sk === 'iqamah' && (audioPoseState.stepElapsedSec ?? 0) > iqamahDoneSec);
      if (isStaticHoldPose) {
        staticSig = `AUDIO|${rakahs}|${audioPoseState.currentRakah || 1}|${sk}`;
      }
    } else if (phase === 'PRAYING') {
      evaluateAuthenticCongregationPose(prayerElapsedSec, rakahs, _tier0Pose, elapsedSec, 'PRAYING', 1);
      evaluateAuthenticCongregationPose(
        Math.max(0, prayerElapsedSec - 0.25),
        rakahs,
        _tier0PoseTail,
        elapsedSec,
        'PRAYING',
        1
      );
      const samePoseAcrossWaves =
        _tier0Pose.rukn === _tier0PoseTail.rukn &&
        Math.abs(_tier0Pose.takbirRaise - _tier0PoseTail.takbirRaise) < 0.0005 &&
        Math.abs(_tier0Pose.qiyamFold - _tier0PoseTail.qiyamFold) < 0.0005 &&
        Math.abs(_tier0Pose.rukuAmt - _tier0PoseTail.rukuAmt) < 0.0005 &&
        Math.abs(_tier0Pose.kneelAmt - _tier0PoseTail.kneelAmt) < 0.0005 &&
        Math.abs(_tier0Pose.sujoodAmt - _tier0PoseTail.sujoodAmt) < 0.0005 &&
        Math.abs(_tier0Pose.tasleemYaw - _tier0PoseTail.tasleemYaw) < 0.0005;

      isTashahhudOsc =
        samePoseAcrossWaves &&
        _tier0Pose.indexFingerPoint > 0.99 &&
        (_tier0Pose.rukn === 'tashahhud_mid' || _tier0Pose.rukn === 'tashahhud_final');

      isStaticHoldPose =
        samePoseAcrossWaves &&
        _tier0Pose.indexFingerPoint <= 0.01 &&
        (_tier0Pose.rukn === 'qiyam' ||
          _tier0Pose.rukn === 'ruku' ||
          _tier0Pose.rukn === 'itidal' ||
          _tier0Pose.rukn === 'sujood_1' ||
          _tier0Pose.rukn === 'jalsa' ||
          _tier0Pose.rukn === 'sujood_2');
      if (isStaticHoldPose) {
        staticSig = `PRAYING|${rakahs}|${_tier0Pose.rukn}`;
      }
    } else if (phase === 'ADHAN_PREPARATION' && (state.isPreAdhan || state.isAdhanActive)) {
      isStaticHoldPose = true;
      staticSig = state.isPreAdhan ? 'PREP_PRE_ADHAN_STATIC' : 'PREP_ADHAN_SIT_STATIC';
    } else if (phase === 'POST_PRAYER_PEACE') {
      isStaticHoldPose = true;
      staticSig = `POST_PEACE|${rakahs}`;
    } else if (phase === 'DESPAWNING' && !hasPostSunnah && !getJanazahLifecycleTiming(state).inWindow) {
      isStaticHoldPose = true;
      staticSig = 'DESPAWNING_SIT_STATIC';
    }

    if (!this._tier0NeedRewrite && isStaticHoldPose && staticSig === this._lastTier0Signature) {
      return;
    }
    const tashStrideSec =
      this._lastTierIdx >= 3 ? 0.095 : this._lastTierIdx === 2 ? 0.065 : this._lastTierIdx === 1 ? 0.045 : 0.025;
    if (
      !this._tier0NeedRewrite &&
      isTashahhudOsc &&
      Math.abs(elapsedSec - this._lastTier0WriteSec) < tashStrideSec
    ) {
      return;
    }
    this._tier0NeedRewrite = false;
    this._lastTier0Signature = staticSig;
    this._lastTier0WriteSec = elapsedSec;

    const camX = cameraPos ? cameraPos.x : 0;
    const camZ = cameraPos ? cameraPos.z : 60;
    const visMask = this._tier0VisibleUpperMask;
    visMask.fill(0);
    visMask[2] = 1; // head always present when count > 0
    visMask[17] = 1; // shadow always present when count > 0

    const useCohortPoses = phase !== 'PRAYING';
    const isTaswiyahTier0 = isAudioActive && audioPoseState.stepKind === 'taswiyah';
    const isIqamahTier0 = isAudioActive && audioPoseState.stepKind === 'iqamah';

    for (let p = 0; p < count; p++) {
      const s = this._activeNearSlots[p];
      const wx = layout.x[s];
      const wy = layout.y[s];
      const wz = layout.z[s];
      const yaw = layout.yaw[s];
      const scW = layout.widthScale[s];
      const scH = layout.heightScale[s];
      const isFemale = layout.isFemale[s] === 1;
      const delay = layout.reactionDelay[s];

      let effWx = wx;
      let effWz = wz;
      if (isTaswiyahTier0 && !(layout.isImam && layout.isImam[s] === 1)) {
        computeTaswiyahAlignmentOffset(audioPoseState, s * 1.37 + 0.5, _taswiyahOffset);
        const cy = Math.cos(yaw);
        const sy = Math.sin(yaw);
        effWx += _taswiyahOffset.dx * cy + _taswiyahOffset.dz * sy;
        effWz += -_taswiyahOffset.dx * sy + _taswiyahOffset.dz * cy;
      }

      if (useCohortPoses) {
        const cohortIdx = layout.cohort ? layout.cohort[s] : 0;
        evaluateCohortLifecyclePose(cohortIdx, state, _tier0Pose, elapsedSec + (s % 13) * 0.23);
      } else {
        const stepDelay = isIqamahTier0
          ? (delay <= 0.005
              ? 0
              : getIqamahStaggeredDelaySec(
                  getIqamahWaveBucket(s, layout),
                  audioPoseState.stepDurationSec,
                  ((((Math.imul(s + 7, 1597334677) >>> 0) % 1000) / 1000) - 0.5) * 2.2
                ))
          : delay;
        const delayedT = Math.max(0, prayerElapsedSec - stepDelay);
        evaluateAuthenticCongregationPose(
          delayedT,
          rakahs,
          _tier0Pose,
          elapsedSec + (s % 13) * 0.23,
          'PRAYING',
          1.0,
          audioPoseState,
          stepDelay
        );
      }

      if (_tier0Pose.takbirRaise > 0.001) {
        computeUnifiedHeroPrayerJoints(
          _tier0Pose,
          isFemale ? _tier0FemaleOpts : _tier0MaleOpts,
          _tier0Joints
        );
        applyMakkahTakbirJoints(_tier0Pose, _tier0Joints);
        this._tier0ArtPool.writeJointPose(
          p,
          effWx,
          wy,
          effWz,
          yaw,
          scW,
          scH,
          _tier0Joints,
          _tier0Upper
        );
        const kneel = _tier0Pose.kneelAmt;
        const localShZ =
          0.16 * _tier0Pose.rukuAmt +
          0.18 * _tier0Pose.sujoodAmt -
          0.04 * _tier0Pose.julusSitAmt;
        _tier0Upper.shadowX = effWx + localShZ * Math.sin(yaw) * scW;
        _tier0Upper.shadowZ = effWz + localShZ * Math.cos(yaw) * scW;
        _tier0Upper.shadowScaleX = (0.78 + 0.08 * kneel) * scW;
        _tier0Upper.shadowScaleZ =
          (0.82 +
            0.36 * _tier0Pose.rukuAmt +
            0.46 * _tier0Pose.sujoodAmt +
            0.1 * _tier0Pose.julusSitAmt) *
          scW;
      } else {
        this._tier0ArtPool.writePrayerPose(
          p,
          effWx,
          wy,
          effWz,
          yaw,
          scW,
          scH,
          _tier0Pose,
          _tier0Upper,
          'salah'
        );
      }

      const tMat = _tier0Upper.torsoMatrix;
      const hMat = _tier0Upper.headMatrix;

      const usesShirt = !isFemale && layout.outfitKind[s] === 0;
      u.torso.setMatrixAt(p, usesShirt ? _zeroMat : tMat);
      u.shirtTorso.setMatrixAt(p, usesShirt ? tMat : _zeroMat);
      if (usesShirt) visMask[1] = 1;
      else visMask[0] = 1;

      u.head.setMatrixAt(p, hMat);

      const dSqCam = (effWx - camX) ** 2 + (effWz - camZ) ** 2;
      const showFace = dSqCam < 16 * 16;
      u.faceSclera.setMatrixAt(p, showFace ? hMat : _zeroMat);
      u.faceDetail.setMatrixAt(p, showFace ? hMat : _zeroMat);
      u.faceGlint.setMatrixAt(p, showFace ? hMat : _zeroMat);
      u.faceLips.setMatrixAt(p, showFace ? hMat : _zeroMat);
      if (showFace) {
        visMask[3] = 1;
        visMask[4] = 1;
        visMask[5] = 1;
        visMask[6] = 1;
      }

      const hg = layout.headgearKind[s];
      const fh = layout.facialHair[s];
      const showBeard = !isFemale && fh === 1;
      const showLBeard = !isFemale && fh === 2;
      const showHair = !isFemale && (hg === 0 || hg === 1);
      const showTaq = !isFemale && hg === 1;
      const showShem = !isFemale && hg === 2;
      const showGhut = !isFemale && hg === 3;
      const showAgal = !isFemale && (hg === 2 || hg === 3);

      u.beard.setMatrixAt(p, showBeard ? hMat : _zeroMat);
      u.lightBeard.setMatrixAt(p, showLBeard ? hMat : _zeroMat);
      u.hair.setMatrixAt(p, showHair ? hMat : _zeroMat);
      u.taqiyah.setMatrixAt(p, showTaq ? hMat : _zeroMat);
      u.shemagh.setMatrixAt(p, showShem ? hMat : _zeroMat);
      u.ghutra.setMatrixAt(p, showGhut ? hMat : _zeroMat);
      u.agal.setMatrixAt(p, showAgal ? hMat : _zeroMat);
      if (showBeard) visMask[7] = 1;
      if (showLBeard) visMask[8] = 1;
      if (showHair) visMask[9] = 1;
      if (showTaq) visMask[10] = 1;
      if (showShem) visMask[11] = 1;
      if (showGhut) visMask[12] = 1;
      if (showAgal) visMask[13] = 1;

      const showNiqab = isFemale && layout.hasNiqab[s] === 1;
      u.hijab.setMatrixAt(p, isFemale ? hMat : _zeroMat);
      u.khimar.setMatrixAt(p, isFemale ? _tier0Upper.khimarMatrix : _zeroMat);
      u.niqab.setMatrixAt(p, showNiqab ? hMat : _zeroMat);
      if (isFemale) {
        visMask[14] = 1;
        visMask[15] = 1;
      }
      if (showNiqab) visMask[16] = 1;

      _tmpPos.set(_tier0Upper.shadowX, wy + 0.015, _tier0Upper.shadowZ);
      _tmpEuler.set(0, yaw, 0, 'XYZ');
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(_tier0Upper.shadowScaleX, 1, _tier0Upper.shadowScaleZ);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      u.shadow.setMatrixAt(p, _tmpMat);
    }

    this._tier0ArtPool.flush();

    for (let i = 0; i < all.length; i++) {
      const hasAny = visMask[i] === 1;
      all[i].visible = hasAny;
      all[i].count = hasAny ? count : 0;
      if (hasAny) {
        const im = all[i].instanceMatrix;
        if (typeof im.clearUpdateRanges === 'function') {
          im.clearUpdateRanges();
          im.addUpdateRange(0, count * 16);
        }
        im.needsUpdate = true;
      }
    }
  }

  disposeActivePools() {
    this.group.visible = false;
    if (this._imamController) {
      this._imamController.update({ active: false, phase: 'NORMAL' });
    }
    for (let i = 0; i < this._sectors.length; i++) {
      this.group.remove(this._sectors[i].group);
    }
    if (this._tier0ArtPool) {
      this.group.remove(this._tier0ArtPool.group);
      this._tier0ArtPool = null;
    }
    if (this._tier0UpperInsts) {
      Object.values(this._tier0UpperInsts).forEach((inst) => this.group.remove(inst));
      this._tier0UpperInsts = null;
    }
    if (this._walkerGroup) {
      this.group.remove(this._walkerGroup);
      this._walkerGroup = null;
    }
    for (let i = 0; i < this._localDisposables.length; i++) {
      try {
        this._localDisposables[i].dispose();
      } catch {}
    }
    this._localDisposables = [];
    this._sectors = [];
    this._slotSectorIdx = null;
    this._slotFullLocal = null;
    this._orderSortedSlots = null;
    this._departSortedSlots = null;
    this._slotState = null;
    this._slotDynamicHidden = null;
    this._initializedPhase = 'NONE';
    this._prevFillProgress = -1;
    this._prevDespawnProgress = -1;
    this._prevPrayerElapsedSec = -1;
    this._needNearRefresh = false;
    this._lastHideSecondFloor = false;
    this._wColorsDirty = false;
    this._wDirtyMin = MAX_WALKER_POOL;
    this._wDirtyMax = -1;
    this._walkAnimData = null;
    this._walkAnimAttr = null;
    this._walkColsAData = null;
    this._walkColsBData = null;
    this._walkMetaData = null;
    this._walkColsAAttr = null;
    this._walkColsBAttr = null;
    this._walkMetaAttr = null;
    this._walkMesh = null;
    this._walkShadowMesh = null;
    this._wInsts = null;
    this._wActive = null;
    this._wMode = null;
    this._wSlot = null;
    this._wX = null;
    this._wY = null;
    this._wZ = null;
    this._wVx = null;
    this._wVz = null;
    this._wYaw = null;
    this._wPhase = null;
    this._wSpeed = null;
    this._wStandT = null;
    this._wTurnT = null;
    this._wTimer = null;
    this._wFieldId = null;
    this._wPrevDist = null;
    this._wStuckT = null;
    this._wStuckCheckX = null;
    this._wStuckCheckZ = null;
    this._wStuckWinT = null;
    this._wDetourX = null;
    this._wDetourZ = null;
    this._wDetourT = null;
    this._wGateAppX = null;
    this._wGateAppZ = null;
    this._wGateX = null;
    this._wGateZ = null;
    this._wGateEntryX = null;
    this._wGateEntryZ = null;
    this._wGateInX = null;
    this._wGateInZ = null;
    this._wGateHalfW = null;
    this._wGateStage = null;
    this._wFreeStack = null;
    this._wFreeTop = 0;
    this._activeWalkerCount = 0;
    this._highWaterWalkerIdx = -1;
    this._settledCount = 0;
    this._isPreAdhan = false;
    this._cellHead = null;
    this._cellNext = null;
    this._nearFlags = null;
    this._activeNearCount = 0;
    this._tier0NeedRewrite = true;
    this._lastTier0Signature = '';
    this._lastTier0WriteSec = -99;
    this._lastTier1UpdateSignature = '';
    this.built = false;
  }

  dispose() {
    this.disposeActivePools();
    if (this._imamController) {
      this._imamController.dispose();
      this._imamController = null;
    }
    this._flowSys = null;
    this.layout = null;
    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
  }
}
