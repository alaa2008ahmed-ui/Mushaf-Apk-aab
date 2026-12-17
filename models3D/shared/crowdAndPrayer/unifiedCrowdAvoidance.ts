import * as THREE from 'three';

/**
 * Unified Crowd & Player Avoidance System
 * ---------------------------------------
 * Enforces realistic bidirectional crowd dynamics across all four 3D viewers
 * (Masjid al-Haram, Masjid an-Nabawi, Umrah 3D Tour, Hajj 3D Tour & Mashair):
 *
 * 1. Stationary Player (standing, praying, dua, sitting, lying, paused, idle):
 *    - Treated as an immovable Static Obstacle.
 *    - Approaching NPCs detect the player early (~2.35m ahead) and glide smoothly
 *      around them along natural lane arcs with hard non-penetration clearance.
 *
 * 2. Moving Player (manual walk or automatic Tawaf / Sa'i / Mashair tour):
 *    - NPCs in front of or beside the player DO NOT part, scatter, or flee;
 *      they continue walking along their natural paths undisturbed.
 *    - Responsibility shifts to the Player via forward cone detection (1.5–2.5m, ±45°),
 *      left/right free-space evaluation with hysteresis (zero jitter/oscillation),
 *      smooth lateral overtaking, gradual speed reduction when completely boxed in,
 *      hard non-penetration sliding against all agents, and smooth return to path.
 */

export type NpcDetourMode = 'mataf_radial' | 'masa_corridor' | 'heading_lateral';

export interface PlayerObstacleState {
  active: boolean;
  /** True when actively walking/moving; false when stationary (standing, praying, dua, sitting, lying, paused). */
  moving: boolean;
  x: number;
  y: number;
  z: number;
  /** Forward heading in Three.js convention: fwd = (Math.sin(yaw), Math.cos(yaw)). */
  yaw: number;
  radius: number;
}

export interface PlayerSteeringState {
  offsetX: number;
  offsetZ: number;
  /** Committed overtaking side: -1 = left, 1 = right, 0 = neutral. */
  preferredSide: -1 | 0 | 1;
  /** Remaining seconds before side preference can easily flip (anti-jitter hysteresis). */
  sideLockTimer: number;
  /** Continuous seconds with a clear forward cone. */
  clearTimer: number;
  /** Smoothly damped forward speed multiplier [minSpeedFactor .. 1.0]. */
  speedFactor: number;
  /** Smoothed lateral steering component for manual walkthrough camera movement. */
  manualLatVel: number;
}

export interface Vec2Out {
  x: number;
  z: number;
}

export interface AgentArrayView {
  x: Float32Array | number[];
  y?: Float32Array | number[];
  z: Float32Array | number[];
  r: Float32Array | number[];
  count: number;
  yTolerance?: number;
}

export interface ConeSteeringOptions {
  /** Nominal (un-offset) target X along the path. */
  nomX: number;
  /** Current player floor Y. */
  nomY: number;
  /** Nominal (un-offset) target Z along the path. */
  nomZ: number;
  /** Desired travel heading yaw: fwd = (sin(yaw), cos(yaw)). */
  yaw: number;
  /** Player physical body radius (meters). */
  bodyRadius: number;
  /** Clamped frame delta time (seconds). */
  dt: number;
  /** Forward vision cone range in meters (1.5 .. 2.5m; default 2.35m). */
  detectionRange?: number;
  /** Cosine of half cone angle (default Math.SQRT1_2 = cos(45°)). */
  coneCosHalf?: number;
  /** Maximum lateral overtaking offset from nominal path (default 1.55m). */
  maxOffset?: number;
  /** Scale factor [0..1] tapering avoidance near ritual endpoints (e.g. Black Stone / Safa summit). */
  taper?: number;
  /** Extra relax boost [0..1] pulling faster back to center near scripted stops. */
  relaxBoost?: number;
  /** Optional environmental preference: positive favors right (+right), negative favors left (-right). */
  sideBias?: number;
  /** Minimum speed factor when forward path + both sides are densely blocked (default 0.28). */
  minSpeedFactor?: number;
  /** Exponential damping rate while steering to overtake (default 4.8). */
  steerLambda?: number;
  /** Exponential damping rate while returning to nominal path (default 2.4). */
  returnLambda?: number;
  /** Optional max lateral adjustment speed in m/s (default 2.35). */
  maxLateralSpeed?: number;
}

export interface ManualWalkSteerOut {
  dx: number;
  dz: number;
  speedFactor: number;
}

export const COS_45_DEG = Math.SQRT1_2; // ±45° forward detection cone
const _DETOUR_FALLBACK_ANGLES = 1.61803398875;

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function createPlayerObstacleState(): PlayerObstacleState {
  return {
    active: false,
    moving: false,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    radius: 0.52,
  };
}

export function createPlayerSteeringState(): PlayerSteeringState {
  return {
    offsetX: 0,
    offsetZ: 0,
    preferredSide: 0,
    sideLockTimer: 0,
    clearTimer: 0,
    speedFactor: 1,
    manualLatVel: 0,
  };
}

export function resetPlayerSteeringState(state: PlayerSteeringState): void {
  state.offsetX = 0;
  state.offsetZ = 0;
  state.preferredSide = 0;
  state.sideLockTimer = 0;
  state.clearTimer = 0;
  state.speedFactor = 1;
  state.manualLatVel = 0;
}

/**
 * Applies smooth NPC detour & non-penetration around the Player according to
 * the unified crowd rule:
 *
 * - If player is STATIONARY (!player.moving):
 *   Early proactive arc detection (`lookAhead = minSep + 2.35m`) + hard non-penetration.
 * - If player is MOVING (player.moving):
 *   NPCs in front of or beside the player DO NOT deflect or flee at all — they keep
 *   their natural trajectory untouched. Only a faster NPC strictly catching up from
 *   directly behind the player's back (`dot < -0.68`) performs a gentle rear-overtake
 *   arc to avoid ghosting through the player's back.
 */
export function applyNpcAvoidStaticPlayer(
  npcIndex: number,
  x: number,
  z: number,
  nomX: number,
  nomZ: number,
  npcY: number,
  npcYaw: number,
  npcRadius: number,
  mode: NpcDetourMode,
  player: PlayerObstacleState,
  applyProactiveArc: boolean,
  out: Vec2Out,
  yTolerance = 2.2,
  extraLookAhead = 2.35,
  extraMargin = 0.22
): void {
  out.x = x;
  out.z = z;

  if (!player.active) return;
  if (Math.abs(npcY - player.y) > yTolerance) return;

  const minSep = npcRadius + player.radius + extraMargin;

  // Rule 2: When player is MOVING, NEVER part or scatter NPCs ahead of or beside the player!
  if (player.moving) {
    const relNomX = nomX - player.x;
    const relNomZ = nomZ - player.z;
    const relDistSq = relNomX * relNomX + relNomZ * relNomZ;
    const rearLook = minSep + 1.55;
    if (relDistSq > rearLook * rearLook) return;

    const relDist = Math.sqrt(relDistSq);
    if (relDist < 1e-4) return;

    const pFwdX = Math.sin(player.yaw);
    const pFwdZ = Math.cos(player.yaw);
    const dotPlayerFwd = (relNomX * pFwdX + relNomZ * pFwdZ) / relDist;

    // Anyone in front of, diagonal to, or beside the moving player keeps walking undisturbed!
    if (dotPlayerFwd > -0.68) return;

    // Only allow a gentle lateral arc if this rear NPC is actually walking *toward* the player's back
    const nFwdX = Math.sin(npcYaw);
    const nFwdZ = Math.cos(npcYaw);
    const npcTowardPlayer = (-relNomX * nFwdX - relNomZ * nFwdZ) / relDist;
    if (npcTowardPlayer < 0.45) return;

    if (applyProactiveArc) {
      const arcT = 1 - smoothstep01(minSep * 0.85, rearLook, relDist);
      const nRightX = -nFwdZ;
      const nRightZ = nFwdX;
      const sideSign = relNomX * nRightX + relNomZ * nRightZ >= 0 ? 1 : -1;
      const desiredLat = (minSep + 0.14) * arcT;
      const curLat = (x - nomX) * nRightX * sideSign + (z - nomZ) * nRightZ * sideSign;
      if (curLat < desiredLat) {
        const delta = (desiredLat - curLat) * 0.48;
        out.x += nRightX * sideSign * delta;
        out.z += nRightZ * sideSign * delta;
      }
    }
    return;
  }

  // Rule 1: Player is STATIONARY -> treat as Static Obstacle with smooth early detour
  const heroKaabaDist = mode === 'mataf_radial' ? Math.hypot(player.x, player.z) : 0;

  if (applyProactiveArc) {
    const nomDx = nomX - player.x;
    const nomDz = nomZ - player.z;
    const lookAhead = minSep + extraLookAhead;
    if (Math.abs(nomDx) < lookAhead && Math.abs(nomDz) < lookAhead) {
      const nomDist = Math.hypot(nomDx, nomDz);
      if (nomDist < lookAhead) {
        const arcT = 1 - smoothstep01(minSep * 0.72, lookAhead, nomDist);
        const smoothArc = arcT * arcT * (3 - 2 * arcT);

        if (mode === 'mataf_radial') {
          const nomR = Math.hypot(nomX, nomZ) || 1;
          const radSign = heroKaabaDist >= 11.4 && nomR < heroKaabaDist - 0.35 ? -1 : 1;
          const krx = (nomX / nomR) * radSign;
          const krz = (nomZ / nomR) * radSign;
          const desiredRadOffset = (minSep + 0.24) * smoothArc;
          const curRadProj = (x - nomX) * krx + (z - nomZ) * krz;
          if (curRadProj < desiredRadOffset) {
            const delta = (desiredRadOffset - curRadProj) * 0.68;
            x += krx * delta;
            z += krz * delta;
          }
        } else if (mode === 'masa_corridor') {
          const sideSign = nomDx >= 0 ? 1 : -1;
          const desiredLat = (minSep + 0.18) * smoothArc;
          const curLat = (x - nomX) * sideSign;
          if (curLat < desiredLat) {
            x += sideSign * (desiredLat - curLat) * 0.68;
          }
        } else {
          const rx = -Math.cos(npcYaw);
          const rz = Math.sin(npcYaw);
          const latProj = nomDx * rx + nomDz * rz;
          const sideSign = latProj >= 0 ? 1 : -1;
          const desiredLat = (minSep + 0.18) * smoothArc;
          const curLat = (x - nomX) * rx * sideSign + (z - nomZ) * rz * sideSign;
          if (curLat < desiredLat) {
            const delta = (desiredLat - curLat) * 0.68;
            x += rx * sideSign * delta;
            z += rz * sideSign * delta;
          }
        }
      }
    }
  }

  // Hard non-penetration exclusion circle around stationary player
  const hdx = x - player.x;
  const hdz = z - player.z;
  if (Math.abs(hdx) < minSep && Math.abs(hdz) < minSep) {
    const hdSq = hdx * hdx + hdz * hdz;
    if (hdSq < minSep * minSep) {
      const hd = Math.sqrt(hdSq);
      let ux: number;
      let uz: number;
      if (mode === 'mataf_radial') {
        const nomR = Math.hypot(nomX, nomZ) || 1;
        const radSign = heroKaabaDist >= 11.4 && nomR < heroKaabaDist - 0.35 ? -1 : 1;
        const krx = (nomX / nomR) * radSign;
        const krz = (nomZ / nomR) * radSign;
        if (hd > 0.05) {
          const bx = hdx / hd + krx * 0.65;
          const bz = hdz / hd + krz * 0.65;
          const bl = Math.hypot(bx, bz) || 1;
          ux = bx / bl;
          uz = bz / bl;
        } else {
          ux = krx;
          uz = krz;
        }
      } else if (mode === 'heading_lateral') {
        const rx = -Math.cos(npcYaw);
        const rz = Math.sin(npcYaw);
        const latProj = (nomX - player.x) * rx + (nomZ - player.z) * rz;
        const sideSign = latProj >= 0 ? 1 : -1;
        if (hd > 0.05) {
          const bx = hdx / hd + rx * sideSign * 0.45;
          const bz = hdz / hd + rz * sideSign * 0.45;
          const bl = Math.hypot(bx, bz) || 1;
          ux = bx / bl;
          uz = bz / bl;
        } else {
          ux = rx * sideSign;
          uz = rz * sideSign;
        }
      } else if (hd > 1e-4) {
        ux = hdx / hd;
        uz = hdz / hd;
      } else {
        const ang = (npcIndex * _DETOUR_FALLBACK_ANGLES) % (Math.PI * 2);
        ux = Math.cos(ang);
        uz = Math.sin(ang);
      }
      x = player.x + ux * (minSep + 0.02);
      z = player.z + uz * (minSep + 0.02);
    }
  }

  out.x = x;
  out.z = z;
}

/**
 * Computes smooth lateral overtaking steering and congestion speed throttling
 * for a MOVING player using a ±45° forward vision cone (1.5–2.5m range).
 *
 * Updates `state.offsetX`, `state.offsetZ`, `state.preferredSide`, `state.speedFactor`
 * in place using frame-rate-independent exponential damping and hysteresis.
 */
export function computeForwardConeSteering(
  state: PlayerSteeringState,
  agents: AgentArrayView,
  opts: ConeSteeringOptions
): void {
  const {
    nomX,
    nomY,
    nomZ,
    yaw,
    bodyRadius,
    dt,
    detectionRange = 2.35,
    coneCosHalf = COS_45_DEG,
    maxOffset = 1.65,
    taper = 1,
    relaxBoost = 0,
    sideBias = 0,
    minSpeedFactor = 0.28,
    steerLambda = 4.6,
    returnLambda = 2.2,
    maxLateralSpeed = 2.4,
  } = opts;

  const yTol = agents.yTolerance ?? 2.3;
  const fwdX = Math.sin(yaw);
  const fwdZ = Math.cos(yaw);
  const rightX = -fwdZ;
  const rightZ = fwdX;

  const curX = nomX + state.offsetX;
  const curZ = nomZ + state.offsetZ;
  const rangeSq = detectionRange * detectionRange;
  const scanBox = detectionRange + 0.35;

  let leftDensity = 0;
  let rightDensity = 0;
  let leftCloseBlocked = false;
  let rightCloseBlocked = false;
  let centerUrgencySum = 0;
  let centerBlockerCount = 0;
  let maxCenterUrgency = 0;
  let primaryBlockerLat = 0;
  let requiredClearanceLat = 0;
  let closestFrontDist = detectionRange + 1;
  let shoulderPassing = false;

  let slideOffX = 0;
  let slideOffZ = 0;
  let slideWeightSum = 0;

  const axArr = agents.x;
  const ayArr = agents.y;
  const azArr = agents.z;
  const arArr = agents.r;
  const count = agents.count;

  for (let k = 0; k < count; k++) {
    const ax = axArr[k];
    if (ax < -9000) continue;
    if (ayArr && Math.abs(ayArr[k] - nomY) > yTol) continue;
    const az = azArr[k];

    const relX = ax - curX;
    const relZ = az - curZ;
    if (Math.abs(relX) > scanBox || Math.abs(relZ) > scanBox) continue;

    const distSq = relX * relX + relZ * relZ;
    if (distSq >= rangeSq) continue;

    const dist = Math.sqrt(distSq);
    const fwdProj = relX * fwdX + relZ * fwdZ;
    const latProj = relX * rightX + relZ * rightZ;
    const dot = dist > 1e-4 ? fwdProj / dist : 1;
    const ar = arArr[k];
    const minSep = bodyRadius + ar + 0.16;

    // 1. Evaluate left vs right overtaking lane density across forward-peripheral band
    if (fwdProj > -0.25 && fwdProj < detectionRange) {
      const proxW = (detectionRange - dist) / detectionRange;
      const laneW = proxW * (0.5 + 0.5 * THREE.MathUtils.clamp(fwdProj / detectionRange, 0, 1));
      if (latProj > 0.12 && latProj < 2.25) {
        rightDensity += laneW * (latProj < 1.35 ? 1.35 : 0.75);
        if (fwdProj > 0.05 && fwdProj < 1.75 && latProj < minSep + 0.92) {
          rightCloseBlocked = true;
        }
      } else if (latProj < -0.12 && latProj > -2.25) {
        leftDensity += laneW * (latProj > -1.35 ? 1.35 : 0.75);
        if (fwdProj > 0.05 && fwdProj < 1.75 && -latProj < minSep + 0.92) {
          leftCloseBlocked = true;
        }
      } else {
        // Dead-center agent slightly nudges density on its side
        if (latProj >= 0) rightDensity += laneW * 0.45;
        else leftDensity += laneW * 0.45;
      }
    }

    // 2. Primary Forward Vision Cone (±45°, 1.5–2.5m range) OR direct corridor overlap
    const insideForwardCone = dot >= coneCosHalf && fwdProj > 0;
    const insideNarrowCorridor =
      fwdProj > 0 && fwdProj < detectionRange * 0.88 && Math.abs(latProj) < minSep + 0.12;

    if (insideForwardCone || insideNarrowCorridor) {
      const distFactor = 1 - smoothstep01(minSep * 0.65, detectionRange, dist);
      const alignFactor = THREE.MathUtils.clamp((dot - 0.55) / 0.45, 0.25, 1);
      const urgency = distFactor * (0.42 + 0.58 * alignFactor);
      centerUrgencySum += urgency;
      centerBlockerCount++;
      if (fwdProj < closestFrontDist) {
        closestFrontDist = fwdProj;
      }
      if (urgency > maxCenterUrgency) {
        maxCenterUrgency = urgency;
        primaryBlockerLat = latProj;
        requiredClearanceLat = Math.max(requiredClearanceLat, minSep + 0.24 - Math.abs(latProj));
      }
    } else if (fwdProj > -0.52 && fwdProj <= 0.48 && Math.abs(latProj) < minSep + 0.42) {
      // Currently passing shoulder-to-shoulder with an overtaken pilgrim — hold offset gently
      shoulderPassing = true;
    }

    // 3. Soft tangent slide when entering close personal clearance envelope
    const closeSep = minSep + 0.12;
    if (dist < closeSep) {
      const inv = dist > 1e-4 ? 1 / dist : 0;
      const radX = dist > 1e-4 ? -relX * inv : rightX;
      const radZ = dist > 1e-4 ? -relZ * inv : rightZ;

      const sidePref =
        state.preferredSide !== 0
          ? state.preferredSide
          : leftDensity + sideBias <= rightDensity
            ? -1
            : 1;
      const prefDirX = fwdX + rightX * sidePref * 0.62;
      const prefDirZ = fwdZ + rightZ * sidePref * 0.62;

      const t1x = -radZ;
      const t1z = radX;
      const tanSign = t1x * prefDirX + t1z * prefDirZ >= 0 ? 1 : -1;
      const tanX = t1x * tanSign;
      const tanZ = t1z * tanSign;

      const pen = closeSep - dist;
      const strength = THREE.MathUtils.clamp(pen / closeSep, 0, 1);
      const arc = 0.26 + strength * 0.36;
      const targetX = ax + radX * closeSep + tanX * arc;
      const targetZ = az + radZ * closeSep + tanZ * arc;
      const w = 0.55 + strength * 1.6;
      slideOffX += (targetX - nomX) * w;
      slideOffZ += (targetZ - nomZ) * w;
      slideWeightSum += w;
    }
  }

  // Apply gentle environmental boundary bias (e.g., away from Kaaba wall or corridor railing)
  const scoreLeft = leftDensity + Math.max(0, sideBias);
  const scoreRight = rightDensity + Math.max(0, -sideBias);

  state.sideLockTimer = Math.max(0, state.sideLockTimer - dt);

  let desiredOffX = 0;
  let desiredOffZ = 0;
  let targetSpeedFactor = 1.0;

  if (centerBlockerCount > 0) {
    state.clearTimer = 0;

    // Choose left (-1) or right (+1) with strong hysteresis to prevent left-right jitter!
    let candidateSide: -1 | 1;
    if (Math.abs(scoreLeft - scoreRight) > 0.14) {
      candidateSide = scoreLeft < scoreRight ? -1 : 1;
    } else {
      candidateSide = primaryBlockerLat >= 0 ? -1 : 1;
    }

    if (state.preferredSide === 0) {
      state.preferredSide = candidateSide;
      state.sideLockTimer = 0.52;
    } else if (candidateSide !== state.preferredSide) {
      const currentSideScore = state.preferredSide === -1 ? scoreLeft : scoreRight;
      const oppSideScore = state.preferredSide === -1 ? scoreRight : scoreLeft;
      const decisivelyClearer = currentSideScore - oppSideScore > 0.45;
      if (state.sideLockTimer <= 0 && decisivelyClearer) {
        state.preferredSide = candidateSide;
        state.sideLockTimer = 0.55;
      }
    }

    const sideSign = state.preferredSide;
    const curLatOff = state.offsetX * rightX + state.offsetZ * rightZ;
    const avgUrgency = centerUrgencySum / centerBlockerCount;
    const addedStep = Math.max(0.45, requiredClearanceLat) * (0.55 + 0.45 * maxCenterUrgency);
    const rawLatMag = Math.max(
      Math.abs(curLatOff * (Math.sign(curLatOff) === sideSign ? 0.92 : 0)) + addedStep * 0.45,
      0.58 + avgUrgency * 0.62 + maxCenterUrgency * 0.42
    );
    const clampedLatMag = Math.min(maxOffset, rawLatMag);

    desiredOffX = rightX * sideSign * clampedLatMag;
    desiredOffZ = rightZ * sideSign * clampedLatMag;

    // Gradual speed reduction when dense crowd ahead blocks overtaking lanes
    const bothSidesBlocked =
      (leftCloseBlocked && rightCloseBlocked) || (leftDensity > 1.05 && rightDensity > 1.05);
    if (bothSidesBlocked) {
      const blockT = 1 - smoothstep01(bodyRadius + 0.55, detectionRange * 0.92, closestFrontDist);
      targetSpeedFactor = THREE.MathUtils.lerp(0.68, minSpeedFactor, blockT);
    } else if (closestFrontDist < 1.35) {
      const easeT = 1 - smoothstep01(bodyRadius + 0.42, 1.35, closestFrontDist);
      targetSpeedFactor = THREE.MathUtils.lerp(0.95, Math.max(minSpeedFactor + 0.28, 0.58), easeT);
    }
  } else if (shoulderPassing && Math.hypot(state.offsetX, state.offsetZ) > 0.08) {
    // Hold lateral clearance smoothly until past the overtaken pilgrim's shoulder
    state.clearTimer = 0;
    desiredOffX = state.offsetX * 0.96;
    desiredOffZ = state.offsetZ * 0.96;
    targetSpeedFactor = 0.96;
  } else {
    // Forward path clear: smoothly settle back onto original route
    state.clearTimer += dt;
    if (state.clearTimer > 0.42) {
      state.preferredSide = 0;
    }
    desiredOffX = 0;
    desiredOffZ = 0;
    targetSpeedFactor = 1.0;
  }

  if (slideWeightSum > 0.001) {
    const sx = slideOffX / slideWeightSum;
    const sz = slideOffZ / slideWeightSum;
    const blend = centerBlockerCount > 0 ? 0.58 : 0.72;
    desiredOffX = THREE.MathUtils.lerp(desiredOffX, sx, blend);
    desiredOffZ = THREE.MathUtils.lerp(desiredOffZ, sz, blend);
    if (leftCloseBlocked && rightCloseBlocked) {
      targetSpeedFactor = Math.min(targetSpeedFactor, minSpeedFactor);
    }
  }

  desiredOffX *= taper;
  desiredOffZ *= taper;

  const desiredMag = Math.hypot(desiredOffX, desiredOffZ);
  if (desiredMag > maxOffset) {
    const s = maxOffset / desiredMag;
    desiredOffX *= s;
    desiredOffZ *= s;
  }

  // Smooth exponential damping with different attack vs gentle return rates
  const isReturning = centerBlockerCount === 0 && !shoulderPassing && slideWeightSum <= 0.001;
  let lambda = isReturning ? returnLambda : steerLambda;
  if (slideWeightSum > 0.001) lambda = Math.max(lambda, 7.2);
  if (relaxBoost > 0) lambda = THREE.MathUtils.lerp(lambda, 10.5, relaxBoost);

  const alpha = 1 - Math.exp(-lambda * dt);
  let stepOffX = (desiredOffX - state.offsetX) * alpha;
  let stepOffZ = (desiredOffZ - state.offsetZ) * alpha;

  // Cap lateral rate-of-change so overtaking never snaps or shakes the tracking camera
  const maxStep = (slideWeightSum > 0.001 ? maxLateralSpeed * 1.45 : maxLateralSpeed) * dt;
  const stepLen = Math.hypot(stepOffX, stepOffZ);
  if (stepLen > maxStep && stepLen > 1e-5) {
    const s = maxStep / stepLen;
    stepOffX *= s;
    stepOffZ *= s;
  }

  state.offsetX += stepOffX;
  state.offsetZ += stepOffZ;

  // Smoothly damp forward speed factor (brakes smoothly, recovers gently)
  const speedLambda = targetSpeedFactor < state.speedFactor ? 5.2 : 2.6;
  state.speedFactor += (targetSpeedFactor - state.speedFactor) * (1 - Math.exp(-speedLambda * dt));
  state.speedFactor = THREE.MathUtils.clamp(state.speedFactor, minSpeedFactor, 1.0);
}

/**
 * Hard non-penetration solver for the Player against ALL nearby agents (static + moving).
 * Uses 2 lightweight iterations with subtle tangent slide bias so bodies never intersect.
 */
export function resolvePlayerAgentNonPenetration(
  hx: number,
  hy: number,
  hz: number,
  bodyRadius: number,
  yaw: number,
  preferredSide: -1 | 0 | 1,
  agents: AgentArrayView,
  out: Vec2Out,
  extraMargin = 0.14,
  iterations = 2
): void {
  const yTol = agents.yTolerance ?? 2.2;
  const fwdX = Math.sin(yaw);
  const fwdZ = Math.cos(yaw);
  const rightX = -fwdZ;
  const rightZ = fwdX;
  const axArr = agents.x;
  const ayArr = agents.y;
  const azArr = agents.z;
  const arArr = agents.r;
  const count = agents.count;

  let px = hx;
  let pz = hz;

  for (let it = 0; it < iterations; it++) {
    for (let k = 0; k < count; k++) {
      const ax = axArr[k];
      if (ax < -9000) continue;
      if (ayArr && Math.abs(ayArr[k] - hy) > yTol) continue;
      const az = azArr[k];
      const minSep = bodyRadius + arArr[k] + extraMargin;
      const dx = px - ax;
      const dz = pz - az;
      if (Math.abs(dx) >= minSep || Math.abs(dz) >= minSep) continue;

      const dSq = dx * dx + dz * dz;
      if (dSq >= minSep * minSep) continue;

      const d = Math.sqrt(dSq);
      let ux: number;
      let uz: number;
      if (d > 1e-4) {
        ux = dx / d;
        uz = dz / d;
        // Gently bias push along preferred overtaking side on near-head-on contact
        if (preferredSide !== 0) {
          const headOn = -(dx * fwdX + dz * fwdZ) / d;
          if (headOn > 0.72) {
            const bx = ux + rightX * preferredSide * 0.35;
            const bz = uz + rightZ * preferredSide * 0.35;
            const bl = Math.hypot(bx, bz) || 1;
            ux = bx / bl;
            uz = bz / bl;
          }
        }
      } else {
        const side = preferredSide !== 0 ? preferredSide : 1;
        ux = rightX * side;
        uz = rightZ * side;
      }

      const push = minSep - d + 0.006;
      px += ux * push;
      pz += uz * push;
    }
  }

  out.x = px;
  out.z = pz;
}

/**
 * Smooth dynamic lateral steering + congestion throttling for First-Person Manual Walk
 * (WASD / Arrow keys / Virtual Joystick) in Masjid al-Haram and Masjid an-Nabawi.
 */
export function steerManualWalkStep(
  state: PlayerSteeringState,
  curX: number,
  curY: number,
  curZ: number,
  rawStepDx: number,
  rawStepDz: number,
  bodyRadius: number,
  dt: number,
  agents: AgentArrayView,
  out: ManualWalkSteerOut,
  detectionRange = 2.35
): void {
  const stepLen = Math.hypot(rawStepDx, rawStepDz);
  if (stepLen < 1e-5 || agents.count === 0) {
    state.manualLatVel *= Math.exp(-6.0 * dt);
    state.speedFactor += (1 - state.speedFactor) * (1 - Math.exp(-3.5 * dt));
    out.dx = rawStepDx;
    out.dz = rawStepDz;
    out.speedFactor = state.speedFactor;
    return;
  }

  const fwdX = rawStepDx / stepLen;
  const fwdZ = rawStepDz / stepLen;
  const rightX = -fwdZ;
  const rightZ = fwdX;
  const yTol = agents.yTolerance ?? 2.3;
  const rangeSq = detectionRange * detectionRange;

  let leftDensity = 0;
  let rightDensity = 0;
  let leftBlocked = false;
  let rightBlocked = false;
  let maxUrgency = 0;
  let primaryLat = 0;
  let closestFront = detectionRange + 1;
  let blocked = false;

  const axArr = agents.x;
  const ayArr = agents.y;
  const azArr = agents.z;
  const arArr = agents.r;

  for (let k = 0; k < agents.count; k++) {
    const ax = axArr[k];
    if (ax < -9000) continue;
    if (ayArr && Math.abs(ayArr[k] - curY) > yTol) continue;
    const az = azArr[k];

    const relX = ax - curX;
    const relZ = az - curZ;
    if (Math.abs(relX) > detectionRange || Math.abs(relZ) > detectionRange) continue;
    const dSq = relX * relX + relZ * relZ;
    if (dSq >= rangeSq) continue;

    const dist = Math.sqrt(dSq);
    const fwdProj = relX * fwdX + relZ * fwdZ;
    if (fwdProj <= -0.1) continue;
    const latProj = relX * rightX + relZ * rightZ;
    const dot = dist > 1e-4 ? fwdProj / dist : 1;
    const minSep = bodyRadius + arArr[k] + 0.14;

    const prox = (detectionRange - dist) / detectionRange;
    if (latProj > 0.12 && latProj < 2.15) {
      rightDensity += prox;
      if (fwdProj < 1.65 && latProj < minSep + 0.85) rightBlocked = true;
    } else if (latProj < -0.12 && latProj > -2.15) {
      leftDensity += prox;
      if (fwdProj < 1.65 && -latProj < minSep + 0.85) leftBlocked = true;
    }

    if (dot >= COS_45_DEG || (fwdProj < detectionRange * 0.85 && Math.abs(latProj) < minSep + 0.08)) {
      blocked = true;
      if (fwdProj < closestFront) closestFront = fwdProj;
      const urgency = 1 - smoothstep01(minSep * 0.65, detectionRange, dist);
      if (urgency > maxUrgency) {
        maxUrgency = urgency;
        primaryLat = latProj;
      }
    }
  }

  state.sideLockTimer = Math.max(0, state.sideLockTimer - dt);
  let targetLatRatio = 0;
  let targetSpeed = 1.0;

  if (blocked) {
    state.clearTimer = 0;
    const cand: -1 | 1 =
      Math.abs(leftDensity - rightDensity) > 0.15
        ? leftDensity < rightDensity
          ? -1
          : 1
        : primaryLat >= 0
          ? -1
          : 1;
    if (state.preferredSide === 0) {
      state.preferredSide = cand;
      state.sideLockTimer = 0.45;
    } else if (cand !== state.preferredSide && state.sideLockTimer <= 0) {
      const curScore = state.preferredSide === -1 ? leftDensity : rightDensity;
      const oppScore = state.preferredSide === -1 ? rightDensity : leftDensity;
      if (curScore - oppScore > 0.4) {
        state.preferredSide = cand;
        state.sideLockTimer = 0.5;
      }
    }

    const bothBlocked = leftBlocked && rightBlocked;
    if (bothBlocked) {
      const stopT = 1 - smoothstep01(bodyRadius + 0.58, 1.85, closestFront);
      targetSpeed = THREE.MathUtils.lerp(0.55, 0.08, stopT);
      targetLatRatio = state.preferredSide * maxUrgency * 0.25;
    } else {
      targetLatRatio = state.preferredSide * THREE.MathUtils.clamp(maxUrgency * 0.68, 0.16, 0.68);
      if (closestFront < 1.35) {
        targetSpeed = THREE.MathUtils.lerp(0.92, 0.62, 1 - smoothstep01(bodyRadius + 0.45, 1.35, closestFront));
      }
    }
  } else {
    state.clearTimer += dt;
    if (state.clearTimer > 0.35) state.preferredSide = 0;
  }

  state.manualLatVel += (targetLatRatio - state.manualLatVel) * (1 - Math.exp(-6.2 * dt));
  const spdLambda = targetSpeed < state.speedFactor ? 6.5 : 3.2;
  state.speedFactor += (targetSpeed - state.speedFactor) * (1 - Math.exp(-spdLambda * dt));

  const dirX = fwdX + rightX * state.manualLatVel;
  const dirZ = fwdZ + rightZ * state.manualLatVel;
  const dirLen = Math.hypot(dirX, dirZ) || 1;
  const adjLen = stepLen * state.speedFactor;

  out.dx = (dirX / dirLen) * adjLen;
  out.dz = (dirZ / dirLen) * adjLen;
  out.speedFactor = state.speedFactor;
}

// =========================================================================
// ARCHITECTURAL DOORWAY NAVIGATION & SWEPT NON-TUNNELING COLLISION SOLVER
// =========================================================================

export interface WallAabb {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WallObb {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  cosR: number;
  sinR: number;
}

export interface PillarCircle {
  x: number;
  z: number;
  r: number;
}

export interface ObstacleColliderSet {
  aabbs?: ReadonlyArray<WallAabb>;
  obbs?: ReadonlyArray<WallObb>;
  circles?: ReadonlyArray<PillarCircle>;
  dynamicAabbs?: ReadonlyArray<WallAabb>;
  isDynamicActive?: () => boolean;
  extraResolve?: (x: number, z: number, bodyRadius: number, out: Vec2Out) => void;
}

export interface DoorwayPortal {
  /** Center X of the open walkable doorway threshold */
  x: number;
  /** Center Z of the open walkable doorway threshold */
  z: number;
  /** Unit normal X passing through the doorway opening */
  nx: number;
  /** Unit normal Z passing through the doorway opening */
  nz: number;
  /** Clear walkable half-width from portal center to inner jamb face (meters) */
  clearHalfW: number;
  /** Longitudinal distance (meters) across which walkers pinch lanes & steer into this doorway */
  approachDist?: number;
}

const _sweepPrevOut: Vec2Out = { x: 0, z: 0 };
const _sweepStepOut: Vec2Out = { x: 0, z: 0 };
const _extraOut: Vec2Out = { x: 0, z: 0 };

function resolveAabbList(
  list: ReadonlyArray<WallAabb>,
  x: number,
  z: number,
  bodyRadius: number,
  out: Vec2Out
): void {
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    if (
      x + bodyRadius <= b.minX ||
      x - bodyRadius >= b.maxX ||
      z + bodyRadius <= b.minZ ||
      z - bodyRadius >= b.maxZ
    ) {
      continue;
    }
    const cx = x < b.minX ? b.minX : x > b.maxX ? b.maxX : x;
    const cz = z < b.minZ ? b.minZ : z > b.maxZ ? b.maxZ : z;
    const dx = x - cx;
    const dz = z - cz;
    const dSq = dx * dx + dz * dz;
    if (dSq > 1e-6) {
      const d = Math.sqrt(dSq);
      if (d < bodyRadius) {
        const push = (bodyRadius - d) / d;
        x += dx * push;
        z += dz * push;
      }
    } else {
      const penL = x - b.minX;
      const penR = b.maxX - x;
      const penT = z - b.minZ;
      const penB = b.maxZ - z;
      const minPen = Math.min(penL, penR, penT, penB);
      if (minPen === penL) x = b.minX - bodyRadius;
      else if (minPen === penR) x = b.maxX + bodyRadius;
      else if (minPen === penT) z = b.minZ - bodyRadius;
      else z = b.maxZ + bodyRadius;
    }
  }
  out.x = x;
  out.z = z;
}

function isPointClearOfAabbList(
  list: ReadonlyArray<WallAabb>,
  x: number,
  z: number,
  radius: number
): boolean {
  const rSq = radius * radius;
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    if (
      x + radius <= b.minX ||
      x - radius >= b.maxX ||
      z + radius <= b.minZ ||
      z - radius >= b.maxZ
    ) {
      continue;
    }
    const cx = x < b.minX ? b.minX : x > b.maxX ? b.maxX : x;
    const cz = z < b.minZ ? b.minZ : z > b.maxZ ? b.maxZ : z;
    const dx = x - cx;
    const dz = z - cz;
    if (dx * dx + dz * dz < rSq) return false;
  }
  return true;
}

/**
 * Checks whether circle `(x, z, radius)` is free of walls, jamb OBBs, and pillar circles.
 */
export function isPointClearOfObstacles(
  x: number,
  z: number,
  radius: number,
  colliders: ObstacleColliderSet
): boolean {
  if (colliders.aabbs && !isPointClearOfAabbList(colliders.aabbs, x, z, radius)) {
    return false;
  }
  if (
    colliders.dynamicAabbs &&
    (!colliders.isDynamicActive || colliders.isDynamicActive()) &&
    !isPointClearOfAabbList(colliders.dynamicAabbs, x, z, radius)
  ) {
    return false;
  }
  const rSq = radius * radius;
  const obbs = colliders.obbs;
  if (obbs) {
    for (let i = 0; i < obbs.length; i++) {
      const o = obbs[i];
      const rx = x - o.cx;
      const rz = z - o.cz;
      const maxReach = o.halfW + o.halfD + radius;
      if (Math.abs(rx) > maxReach || Math.abs(rz) > maxReach) continue;
      const lx = rx * o.cosR - rz * o.sinR;
      const lz = rx * o.sinR + rz * o.cosR;
      if (Math.abs(lx) >= o.halfW + radius || Math.abs(lz) >= o.halfD + radius) continue;
      const clx = lx < -o.halfW ? -o.halfW : lx > o.halfW ? o.halfW : lx;
      const clz = lz < -o.halfD ? -o.halfD : lz > o.halfD ? o.halfD : lz;
      const dlx = lx - clx;
      const dlz = lz - clz;
      if (dlx * dlx + dlz * dlz < rSq) return false;
    }
  }
  const circles = colliders.circles;
  if (circles) {
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      const dx = x - c.x;
      const dz = z - c.z;
      const minD = c.r + radius;
      if (Math.abs(dx) >= minD || Math.abs(dz) >= minD) continue;
      if (dx * dx + dz * dz < minD * minD) return false;
    }
  }
  return true;
}

/**
 * Resolves 2D circle penetration against all AABBs, OBBs, circles, and custom constraints.
 * Uses zero heap allocations for safe per-frame crowd updates.
 */
export function resolveObstacles2D(
  x: number,
  z: number,
  bodyRadius: number,
  colliders: ObstacleColliderSet,
  out: Vec2Out,
  iterations = 3
): void {
  const dynamicOn =
    Boolean(colliders.dynamicAabbs?.length) &&
    (!colliders.isDynamicActive || colliders.isDynamicActive());
  const aabbs = colliders.aabbs;
  const obbs = colliders.obbs;
  const circles = colliders.circles;
  const extraResolve = colliders.extraResolve;

  for (let iter = 0; iter < iterations; iter++) {
    if (extraResolve) {
      extraResolve(x, z, bodyRadius, _extraOut);
      x = _extraOut.x;
      z = _extraOut.z;
    }
    if (aabbs) {
      resolveAabbList(aabbs, x, z, bodyRadius, _extraOut);
      x = _extraOut.x;
      z = _extraOut.z;
    }
    if (dynamicOn && colliders.dynamicAabbs) {
      resolveAabbList(colliders.dynamicAabbs, x, z, bodyRadius, _extraOut);
      x = _extraOut.x;
      z = _extraOut.z;
    }
    if (obbs) {
      for (let i = 0; i < obbs.length; i++) {
        const o = obbs[i];
        const rx = x - o.cx;
        const rz = z - o.cz;
        const maxReach = o.halfW + o.halfD + bodyRadius;
        if (Math.abs(rx) > maxReach || Math.abs(rz) > maxReach) continue;

        const lx = rx * o.cosR - rz * o.sinR;
        const lz = rx * o.sinR + rz * o.cosR;
        if (Math.abs(lx) >= o.halfW + bodyRadius || Math.abs(lz) >= o.halfD + bodyRadius) {
          continue;
        }
        const clx = lx < -o.halfW ? -o.halfW : lx > o.halfW ? o.halfW : lx;
        const clz = lz < -o.halfD ? -o.halfD : lz > o.halfD ? o.halfD : lz;
        const dlx = lx - clx;
        const dlz = lz - clz;
        const dSq = dlx * dlx + dlz * dlz;
        let nlx = lx;
        let nlz = lz;
        if (dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          if (d < bodyRadius) {
            const push = (bodyRadius - d) / d;
            nlx += dlx * push;
            nlz += dlz * push;
          }
        } else {
          const penW = o.halfW - Math.abs(lx);
          const penD = o.halfD - Math.abs(lz);
          if (penW < penD) {
            nlx = (lx >= 0 ? 1 : -1) * (o.halfW + bodyRadius);
          } else {
            nlz = (lz >= 0 ? 1 : -1) * (o.halfD + bodyRadius);
          }
        }
        x = o.cx + (nlx * o.cosR + nlz * o.sinR);
        z = o.cz + (-nlx * o.sinR + nlz * o.cosR);
      }
    }
    if (circles) {
      for (let i = 0; i < circles.length; i++) {
        const c = circles[i];
        const dx = x - c.x;
        const dz = z - c.z;
        const minD = c.r + bodyRadius;
        if (Math.abs(dx) >= minD || Math.abs(dz) >= minD) continue;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD) {
          const d = Math.sqrt(dSq);
          if (d > 1e-4) {
            const s = minD / d;
            x = c.x + dx * s;
            z = c.z + dz * s;
          } else {
            z = c.z + minD;
          }
        }
      }
    }
  }

  out.x = x;
  out.z = z;
}

/**
 * Swept non-tunneling collision guard:
 * Prevents an agent (or player) moving from `(prevX, prevZ)` to `(candX, candZ)`
 * from skipping past a wall centerline and being pushed out onto the opposite side.
 * Sub-steps increments <= 0.24m whenever `dist <= maxSweepDist`.
 */
export function enforceSweptNonTunnelingStep(
  prevX: number,
  prevZ: number,
  candX: number,
  candZ: number,
  bodyRadius: number,
  colliders: ObstacleColliderSet,
  out: Vec2Out,
  maxSweepDist = 5.0
): void {
  const dx = candX - prevX;
  const dz = candZ - prevZ;
  const dist = Math.hypot(dx, dz);
  if (!Number.isFinite(prevX) || !Number.isFinite(prevZ) || dist > maxSweepDist) {
    resolveObstacles2D(candX, candZ, bodyRadius, colliders, out, 3);
    return;
  }
  if (dist < 0.20) {
    resolveObstacles2D(candX, candZ, bodyRadius, colliders, out, 3);
    return;
  }

  resolveObstacles2D(prevX, prevZ, bodyRadius, colliders, _sweepPrevOut, 2);
  let curX = _sweepPrevOut.x;
  let curZ = _sweepPrevOut.z;

  const steps = Math.max(2, Math.min(20, Math.ceil(dist / 0.24)));
  const stepDx = (candX - curX) / steps;
  const stepDz = (candZ - curZ) / steps;

  for (let s = 1; s <= steps; s++) {
    const tryX = curX + stepDx;
    const tryZ = curZ + stepDz;
    resolveObstacles2D(tryX, tryZ, bodyRadius, colliders, _sweepStepOut, 2);
    curX = _sweepStepOut.x;
    curZ = _sweepStepOut.z;
  }

  resolveObstacles2D(curX, curZ, bodyRadius, colliders, out, 2);
}

/**
 * Smoothly pinches wide plaza lane spreads down when approaching or passing through
 * any architectural doorway so outer lanes funnel cleanly between the stone jambs.
 */
export function computeDoorwaySpread(
  x: number,
  z: number,
  rawSpread: number,
  portals: ReadonlyArray<DoorwayPortal>,
  bodyRadius = 0.48
): number {
  if (rawSpread === 0 || portals.length === 0) return rawSpread;
  let spread = rawSpread;
  const absRaw = Math.abs(rawSpread);
  const sign = rawSpread >= 0 ? 1 : -1;

  for (let i = 0; i < portals.length; i++) {
    const p = portals[i];
    const app = p.approachDist ?? 8.5;
    const dx = x - p.x;
    const dz = z - p.z;
    if (Math.abs(dx) > app + p.clearHalfW + 4.5 || Math.abs(dz) > app + p.clearHalfW + 4.5) {
      continue;
    }
    const longDist = Math.abs(dx * p.nx + dz * p.nz);
    if (longDist >= app) continue;

    const tx = -p.nz;
    const tz = p.nx;
    const latDist = Math.abs(dx * tx + dz * tz);
    if (latDist > p.clearHalfW + 5.5) continue;

    const maxSafe = Math.max(0.2, p.clearHalfW - bodyRadius - 0.36);
    if (absRaw <= maxSafe) continue;

    const pinchT = 1 - smoothstep01(1.8, app, longDist);
    const allowed = THREE.MathUtils.lerp(absRaw, maxSafe, pinchT);
    const signedAllowed = sign * allowed;
    if (Math.abs(signedAllowed) < Math.abs(spread)) {
      spread = signedAllowed;
    }
  }
  return spread;
}

/**
 * Probes forward along `cur -> next`. If a wall, dado bay, or gate jamb lies directly ahead,
 * deflects `outNext` smoothly through the nearest open `DoorwayPortal` threshold (or tangentially
 * around an isolated pillar) so walkers recognize doorways instead of walking head-on into walls.
 */
export function steerTowardsDoorwayIfBlocked(
  curX: number,
  curZ: number,
  nextX: number,
  nextZ: number,
  bodyRadius: number,
  colliders: ObstacleColliderSet,
  portals: ReadonlyArray<DoorwayPortal>,
  outNext: Vec2Out
): boolean {
  outNext.x = nextX;
  outNext.z = nextZ;

  const dx = nextX - curX;
  const dz = nextZ - curZ;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-4) return false;

  const fx = dx / dist;
  const fz = dz / dist;
  const rx = -fz;
  const rz = fx;
  const probeStep = Math.min(dist, 2.75);

  let blocked = false;
  for (let d = 0.65; d <= probeStep + 0.05; d += 0.7) {
    const px = curX + fx * d;
    const pz = curZ + fz * d;
    if (!isPointClearOfObstacles(px, pz, bodyRadius + 0.06, colliders)) {
      blocked = true;
      break;
    }
  }
  if (!blocked) return false;

  // 1. Look for a real open DoorwayPortal nearby that leads generally along our travel side
  let bestPortal: DoorwayPortal | null = null;
  let bestScore = Infinity;
  let bestAimX = nextX;
  let bestAimZ = nextZ;

  for (let i = 0; i < portals.length; i++) {
    const p = portals[i];
    const pdx = p.x - curX;
    const pdz = p.z - curZ;
    const distToPortalSq = pdx * pdx + pdz * pdz;
    if (distToPortalSq > 26.0 * 26.0) continue;

    const distToPortal = Math.sqrt(distToPortalSq);
    const sideDot = -pdx * p.nx - pdz * p.nz;
    const sideSign = sideDot >= 0 ? 1 : -1;
    const approachDist = Math.min(3.4, p.clearHalfW * 0.9);
    const absLong = Math.abs(sideDot);

    // If not yet lined up inside the opening, aim for the clean approach funnel in front of the door
    const tx = -p.nz;
    const tz = p.nx;
    const latOff = -pdx * tx - pdz * tz;
    let aimX: number;
    let aimZ: number;
    if (absLong > 1.8 && Math.abs(latOff) > p.clearHalfW * 0.75) {
      aimX = p.x + p.nx * sideSign * approachDist;
      aimZ = p.z + p.nz * sideSign * approachDist;
    } else {
      // Aligned with doorway mouth -> aim through center and onto the opposite threshold
      aimX = p.x - p.nx * sideSign * 2.2;
      aimZ = p.z - p.nz * sideSign * 2.2;
    }

    const fwdAlign = (aimX - curX) * fx + (aimZ - curZ) * fz;
    if (fwdAlign < -3.0 && distToPortal > 4.5) continue;

    // Must not itself be blocked right at the portal mouth
    if (!isPointClearOfObstacles(p.x, p.z, bodyRadius * 0.85, colliders)) continue;

    const toNextDist = Math.hypot(nextX - p.x, nextZ - p.z);
    const score = distToPortal + toNextDist * 0.45 - Math.max(-2.0, fwdAlign) * 0.25;
    if (score < bestScore) {
      bestScore = score;
      bestPortal = p;
      bestAimX = aimX;
      bestAimZ = aimZ;
    }
  }

  if (bestPortal) {
    const ax = bestAimX - curX;
    const az = bestAimZ - curZ;
    const al = Math.hypot(ax, az) || 1;
    const lookLen = Math.max(2.0, Math.min(dist, al));
    outNext.x = curX + (ax / al) * lookLen;
    outNext.z = curZ + (az / al) * lookLen;
    return true;
  }

  // 2. No nearby doorway portal: deflect tangentially left or right around isolated pillar/obstacle
  const testAngles = [0.62, -0.62, 1.05, -1.05, 1.48, -1.48];
  for (let i = 0; i < testAngles.length; i++) {
    const ang = testAngles[i];
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const wx = fx * cosA + rx * sinA;
    const wz = fz * cosA + rz * sinA;
    const tx = curX + wx * 1.65;
    const tz = curZ + wz * 1.65;
    if (isPointClearOfObstacles(tx, tz, bodyRadius + 0.08, colliders)) {
      outNext.x = curX + wx * dist;
      outNext.z = curZ + wz * dist;
      return true;
    }
  }

  return false;
}

