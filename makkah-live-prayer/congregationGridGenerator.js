import { HARAM_DIMENSIONS, HARAM_GATES } from '../models3D/masjidHaram/masjidHaram3DData';
import {
  getKaabaSanctuaryBoundaryR,
  getMasaGroundHeightAt,
} from '../models3D/masjidHaram/scene/typesAndPaths';
import { resolveCulturalVisitorAttire } from '../models3D/shared/characters/unifiedCharacterAttire';

const TWO_PI = Math.PI * 2;

function getHaramGateOutwardNormal(g) {
  const [gx, , gz] = g.position;
  let yaw = 0;
  if (g.direction === 'south' || g.id === 'gate-8' || g.id === 'gate-13' || g.id === 'gate-88') yaw = 0;
  else if (g.id === 'gate-25') yaw = Math.PI;
  else if (g.id === 'gate-119' || g.direction === 'east') yaw = Math.PI / 2;
  else if (g.id === 'gate-160' || g.id === 'gate-79') yaw = -Math.PI / 2;
  else if (g.direction === 'north' || g.direction === 'expansion') yaw = Math.PI;
  else yaw = Math.atan2(gx, gz);
  return { nx: Math.sin(yaw), nz: Math.cos(yaw) };
}

// Outward plaza corridors extending from every exterior Haram gate to the outer edge of the plaza.
// These stay COMPLETELY EMPTY until Adhan (orderParam >= 0.70) and empty FIRST after Tasleem (departParam <= 0.14).
const HARAM_OUTER_GATE_CORRIDORS = HARAM_GATES.filter(
  (g) => g.direction !== 'north'
).map((g) => {
  const gx = g.position[0];
  const gz = g.position[2];
  const { nx, nz } = getHaramGateOutwardNormal(g);
  return {
    gx,
    gz,
    nx,
    nz,
    halfW: g.isMajor ? 6.8 : 5.4,
  };
});

function isInHaramOuterGateCorridor(x, z) {
  for (let i = 0; i < HARAM_OUTER_GATE_CORRIDORS.length; i++) {
    const c = HARAM_OUTER_GATE_CORRIDORS[i];
    const rx = x - c.gx;
    const rz = z - c.gz;
    const proj = rx * c.nx + rz * c.nz;
    if (proj < -3.5) continue;
    const perp = Math.abs(rx * -c.nz + rz * c.nx);
    if (perp <= c.halfW) return true;
  }
  return false;
}

const SKIN_TONES = [0xf5d6ba, 0xe8bc96, 0xd49b72, 0xb87b52, 0x8c5636, 0x623a24, 0xf2c8a2, 0xc4875e];
const HAIR_TONES = [0x141416, 0x221b18, 0x332720, 0x453528, 0xd8dce0];
const TAQIYAH_TONES = [0xffffff, 0xf4efe4, 0xd8c8a8, 0x334155, 0x064e3b];
const SHEMAGH_TONES = [0xb91c1c, 0x991b1b, 0x7f1d1d, 0xdc2626];

const MALE_ARCHETYPES = ['man', 'man', 'man', 'youth_m', 'elderly_m'];
const FEMALE_ARCHETYPES = ['woman', 'woman', 'youth_f', 'elderly_f'];

const SECOND_FLOOR_EXCLUDE_PORTALS = [
  [-28, 44], [-48, 20], [28, 44], [48, 20],
  [-34, -44], [34, -44], [48, -20],
  [-44, -96], [-30, -96], [-24, -68], [-44, -68], [24, -68], [44, -68], [36, -92],
  [HARAM_DIMENSIONS.masaX - 10.5, 16], [HARAM_DIMENSIONS.masaX + 10.5, 16],
  [HARAM_DIMENSIONS.masaX - 10.5, -16], [HARAM_DIMENSIONS.masaX + 10.5, -16],
];

/**
 * Strict gender-zone classifier for Masjid al-Haram Grand Congregation:
 *   - Zone 0 (Mataf) & Zone 2 (Mas'a) & South/East/West/Central wings: 100% Male.
 *   - Dedicated Women's Prayer Sections (North-West Expansion Ground + 2nd Floor + NW Outer Plazas): 100% Female.
 *   - Clean 2.4m physical separation buffer between Male and Female rows so zero mixing occurs.
 *
 * @param {number} x
 * @param {number} z
 * @param {number} zone
 * @returns {'male'|'female'|'buffer'}
 */
function classifyHaramGenderZone(x, z, zone) {
  // Mataf (Zone 0) and Mas'a (Zone 2) are strictly male
  if (zone === 0 || zone === 2) return 'male';

  // Zone 1 (Ground & 2nd Floor Interior) — North-West 3rd Expansion dedicated Women's Hall (x <= -24, z <= -94)
  if (zone === 1) {
    if (x <= -24.0 && z <= -94.0) return 'female';
    if (
      (x > -24.0 && x <= -21.4 && z <= -91.4) ||
      (x <= -21.4 && z > -94.0 && z <= -91.4)
    ) {
      return 'buffer';
    }
    return 'male';
  }

  // Zone 3: Outer Plazas — North-West Courtyard & North-West Plaza dedicated Women's Sector
  if (zone === 3) {
    const inNorthWestPlaza = x <= -24.0 && z <= -104.0;
    const inWestNorthPlaza = x <= -18.5 && z <= -52.0;
    if (inNorthWestPlaza || inWestNorthPlaza) return 'female';

    const inNorthBuffer = x > -24.0 && x <= -21.2 && z <= -104.0;
    const inWestBuffer = x <= -18.5 && z > -52.0 && z <= -49.2;
    if (inNorthBuffer || inWestBuffer) return 'buffer';
    return 'male';
  }

  return 'male';
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic fast hash for repeatable visual variety per grid slot.
 * @param {number} a
 * @param {number} b
 */
function hash2(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function createObstacleChecker(ctx) {
  const colliders = ctx.layout.colliders;
  const aabbs = colliders ? colliders.aabbs : [];
  const obbs = colliders ? colliders.obbs : [];
  const circles = colliders ? colliders.circles : [];
  const doorways = ctx.layout.doorways || [];
  const masaX = HARAM_DIMENSIONS.masaX;
  const maqamX = HARAM_DIMENSIONS.maqamX;
  const maqamZ = HARAM_DIMENSIONS.maqamZ;

  // Precompute Gate Approach + Threshold Exclusion Cones (no sitting in front of any open gate!)
  const gateExclusions = HARAM_GATES.map((g) => {
    const gx = g.position[0];
    const gz = g.position[2];
    const { nx, nz } = getHaramGateOutwardNormal(g);
    const ux = -nx;
    const uz = -nz;
    const isRoyalTriArch = g.id === 'gate-1' || g.id === 'gate-79' || g.id === 'gate-100';
    const halfW = isRoyalTriArch ? 6.6 : g.isMajor ? 4.8 : 3.2;
    return {
      gx,
      gz,
      ux,
      uz,
      halfW,
      outReach: 12.5,
      inReach: 11.5,
    };
  });

  /**
   * @param {number} x
   * @param {number} z
   * @param {number} pad
   */
  return function isSpotBlocked(x, z, pad = 0.44) {
    // 1. Kaaba + Hijr Ismail Sanctuary exclusion
    const ang = Math.atan2(z, x);
    const sanR = getKaabaSanctuaryBoundaryR(ang) + 1.15;
    if (x * x + z * z < sanR * sanR) return true;

    // 2. Maqam Ibrahim clear radius
    const mdx = x - maqamX;
    const mdz = z - maqamZ;
    if (mdx * mdx + mdz * mdz < 2.05 * 2.05) return true;

    // 2B. Protected Imam Exclusion Zone behind Maqam Ibrahim (2–3m ahead of first East row)
    //     + narrow East Imam Processional Walkway connecting straight to Bab al-Salam Axis
    if (x >= 9.95 && x <= 14.18 && Math.abs(z - -0.95) <= 2.25) return true;
    const iddx = x - 12.10;
    const iddz = z - -0.95;
    if (iddx * iddx + iddz * iddz < 2.20 * 2.20) return true;
    if (x > 14.18 && x <= 42.6 && Math.abs(z - -0.95) <= 0.68) return true;

    // 3. Architectural Mihrab & Minbar clearance at South Mataf Edge (z = 38.1..43.2)
    if (Math.abs(x) < 2.35 && z >= 38.1 && z <= 42.5) return true;
    if (x >= 2.0 && x <= 4.5 && z >= 39.8 && z <= 43.2) return true;

    // 4. Gate & Doorway No-Sit Exclusion Zones (exterior plaza mouth + threshold + interior entry funnel)
    for (let i = 0; i < gateExclusions.length; i++) {
      const ge = gateExclusions[i];
      const rx = x - ge.gx;
      const rz = z - ge.gz;
      if (Math.abs(rx) > 14.0 || Math.abs(rz) > 14.0) continue;
      const longPos = rx * ge.ux + rz * ge.uz;
      if (longPos < -ge.outReach || longPos > ge.inReach) continue;
      const latDist = Math.abs(-rx * ge.uz + rz * ge.ux);
      if (latDist <= ge.halfW) return true;
    }

    for (let i = 0; i < doorways.length; i++) {
      const p = doorways[i];
      const rx = x - p.x;
      const rz = z - p.z;
      if (Math.abs(rx) > p.clearHalfW + 5.5 || Math.abs(rz) > p.clearHalfW + 5.5) continue;
      const longDist = Math.abs(rx * p.nx + rz * p.nz);
      if (longDist > 4.2) continue;
      const latDist = Math.abs(-rx * p.nz + rz * p.nx);
      if (latDist <= p.clearHalfW + 0.85) return true;
    }

    // 5. Primary Axial & Arterial Walkways (keep unobstructed pedestrian lanes through doors & plazas)
    // South King Abdulaziz Main Nave (Gate 1 -> Mataf) & Bab Ajyad (Gate 5) & Bab Ismail (Gate 8)
    if (Math.abs(x + 10.0) < 3.4 && z >= 42.5 && z <= 95.0) return true;
    if (Math.abs(x - 26.0) < 2.3 && z >= 52.0 && z <= 95.0) return true;
    if (Math.abs(x - 48.5) < 2.2 && z >= 52.0 && z <= 86.0) return true;
    // West King Fahd Axis (Gate 79 -> Mataf)
    if (Math.abs(z - 24.0) < 3.4 && x <= -42.5 && x >= -96.0) return true;
    // North Grand Axis (Gate 100 -> Exp Central Spine -> Bab al-Fath Gate 45 -> Mataf)
    if (Math.abs(x) < 3.8 && z <= -42.5 && z >= -168.0) return true;
    // East Axis (Gate 19 Bab al-Salam -> Mas'a Crossing -> East Riwaq)
    if (Math.abs(z) < 2.6 && x >= 42.5 && x <= 125.0) return true;
    // Safa & Marwah Main Vestibules & Thresholds
    if (Math.abs(x - masaX) < 3.1 && ((z >= 58.5 && z <= 108.0) || (z >= -92.0 && z <= -58.5))) {
      return true;
    }

    // 6. Mas'a central column corridor barriers & Safa/Marwah rock mounts
    if (x >= masaX - 15.0 && x <= masaX + 15.0) {
      if (Math.abs(x - masaX) > 1.85 && Math.abs(x - masaX) < 3.45 && Math.abs(z) < 58.2) {
        return true;
      }
      if (Math.hypot(x - masaX, z - 71.8) < 5.05) return true;
      if (Math.hypot(x - masaX, z + 71.8) < 5.05) return true;
    }

    // 7. All registered static AABBs (walls, barriers, expansion piers, Barber shop, etc.)
    for (let i = 0; i < aabbs.length; i++) {
      const a = aabbs[i];
      if (x >= a.minX - pad && x <= a.maxX + pad && z >= a.minZ - pad && z <= a.maxZ + pad) {
        return true;
      }
    }

    // 8. All registered static OBBs (curbs, gate jambs, Zamzam colmans, Mushaf stands, wall bays)
    for (let i = 0; i < obbs.length; i++) {
      const o = obbs[i];
      const dx = x - o.cx;
      const dz = z - o.cz;
      const lx = dx * o.cosR - dz * o.sinR;
      const lz = dx * o.sinR + dz * o.cosR;
      if (Math.abs(lx) <= o.halfW + pad && Math.abs(lz) <= o.halfD + pad) {
        return true;
      }
    }

    // 9. All registered circles (pillars, minarets, umbrellas, lamps, Hatim posts)
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      const dx = x - c.x;
      const dz = z - c.z;
      const rr = c.r + pad;
      if (dx * dx + dz * dz <= rr * rr) return true;
    }

    return false;
  };
}

/**
 * Obstacle checker tailored to interior 2nd-floor decks (columns, balustrades, minarets, stair portals),
 * strictly ignoring ground-floor perimeter walls, Mushaf stands, and roofs.
 */
function createSecondFloorObstacleChecker(ctx) {
  const { pillarPositions, expColCoords, centralColStations, minaretPlacements } = ctx.layout;
  const masaX = HARAM_DIMENSIONS.masaX;

  return function isSecondFloorBlocked(x, z, deckKind, pad = 0.44) {
    // Exclude stair/escalator arrival portals so incoming 2nd-floor walkers never spawn on top of seated rows
    for (let i = 0; i < SECOND_FLOOR_EXCLUDE_PORTALS.length; i++) {
      const dx = x - SECOND_FLOOR_EXCLUDE_PORTALS[i][0];
      const dz = z - SECOND_FLOOR_EXCLUDE_PORTALS[i][1];
      if (dx * dx + dz * dz < 1.95 * 1.95) return true;
    }

    // Minarets rise through upper decks
    for (let i = 0; i < minaretPlacements.length; i++) {
      const m = minaretPlacements[i];
      const half = (m.tier === 'colossal' ? 2.4 : m.tier === 'classic' ? 1.85 : 1.3) + pad;
      if (Math.abs(x - m.x) <= half && Math.abs(z - m.z) <= half) return true;
    }

    if (deckKind === 'riwaq') {
      // Keep clear of inner Riwaq balustrade and outer rim
      const r = Math.hypot(x, z);
      if (r < 44.5 || r > 55.1) return true;
      if (x >= 57.2) return true;
      for (let i = 0; i < pillarPositions.length; i++) {
        const px = pillarPositions[i][0];
        const pz = pillarPositions[i][1];
        if (Math.abs(px) > 60 || Math.abs(pz) > 60) continue;
        const dx = x - px;
        const dz = z - pz;
        const minD = 1.1 + pad;
        if (dx * dx + dz * dz <= minD * minD) return true;
      }
      return false;
    }

    if (deckKind === 'expansion') {
      // Keep central atrium void & railing clear (|x| <= 12.1) and perimeter walls clear
      if (Math.abs(x) <= 12.1 || Math.abs(x) >= 54.2) return true;
      if (z > -61.8 || z < -100.2) return true;
      for (let i = 0; i < expColCoords.length; i++) {
        const cx = expColCoords[i][0];
        const cz = expColCoords[i][1];
        if (Math.abs(x - cx) <= 1.1 + pad && Math.abs(z - cz) <= 1.1 + pad) return true;
      }
      return false;
    }

    if (deckKind === 'masa') {
      // Mas'a 2nd Floor: exclude central mobility corridor, columns & side balcony balustrades
      if (x < masaX - 12.0 || x > masaX + 12.0) return true;
      if (Math.abs(z) > 59.0) return true;
      if (Math.abs(x - masaX) < 3.45 && Math.abs(z) <= 58.2) return true;
      for (let i = 0; i < centralColStations.length; i++) {
        const cz = centralColStations[i];
        if (Math.abs(z - cz) <= 0.65 + pad && (Math.abs(x - (masaX - 2.65)) <= 0.65 + pad || Math.abs(x - (masaX + 2.65)) <= 0.65 + pad)) {
          return true;
        }
      }
      return false;
    }

    return true;
  };
}

/**
 * Spatial occupancy grid ensuring zero worshipper-to-worshipper overlap across zone seams.
 */
class OccupancyGrid {
  constructor(cellSize = 0.56) {
    this.cellSize = cellSize;
    this.map = new Map();
  }

  _key(cx, cz) {
    return (cx + 2048) * 4096 + (cz + 2048);
  }

  canPlace(x, z, minSep = 0.56) {
    const cs = this.cellSize;
    const cx = Math.floor(x / cs);
    const cz = Math.floor(z / cs);
    const minSepSq = minSep * minSep;

    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const bucket = this.map.get(this._key(cx + ox, cz + oz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i += 2) {
          const dx = x - bucket[i];
          const dz = z - bucket[i + 1];
          if (dx * dx + dz * dz < minSepSq) return false;
        }
      }
    }
    return true;
  }

  insert(x, z) {
    const cs = this.cellSize;
    const cx = Math.floor(x / cs);
    const cz = Math.floor(z / cs);
    const k = this._key(cx, cz);
    let bucket = this.map.get(k);
    if (!bucket) {
      bucket = [];
      this.map.set(k, bucket);
    }
    bucket.push(x, z);
  }
}

/**
 * Generates the complete Masjid al-Haram Grand Congregation layout covering:
 *   - Zone 0: Mataf (Concentric circular rows around Kaaba on all 4 sides, strictly inside-out)
 *   - Zone 1: Ground Floor + 2nd Floor Interior Halls (Riwaqs, King Fahd West Wing, King Abdulaziz South Wing, 3rd Expansion)
 *   - Zone 2: Al-Mas'a Ground & 2nd Floor parallel rows
 *   - Zone 3: Ground Outer Plazas (filling strictly AFTER 100% of interior floors, Mataf & Mas'a are full)
 *   - ZERO rooftop or dome slots (rooftopCount = 0).
 *
 * @typedef {{
 *   count: number,
 *   zoneCounts: [number, number, number, number],
 *   rooftopCount: number,
 *   x: Float32Array,
 *   y: Float32Array,
 *   z: Float32Array,
 *   yaw: Float32Array,
 *   zone: Uint8Array,
 *   isSecondFloor: Uint8Array,
 *   orderParam: Float32Array,
 *   departParam: Float32Array,
 *   cohort: Uint8Array,
 *   reactionDelay: Float32Array,
 *   heightScale: Float32Array,
 *   widthScale: Float32Array,
 *   isFemale: Uint8Array,
 *   isIhram: Uint8Array,
 *   outfitKind: Uint8Array,
 *   headgearKind: Uint8Array,
 *   facialHair: Uint8Array,
 *   hasNiqab: Uint8Array,
 *   shortSleeves: Uint8Array,
 *   skinHex: Uint32Array,
 *   upperHex: Uint32Array,
 *   lowerHex: Uint32Array,
 *   armHex: Uint32Array,
 *   headgearHex: Uint32Array,
 *   hairHex: Uint32Array,
 * }} CongregationLayout
 *
 * @param {import('../models3D/masjidHaram/scene/materialsAndContext').HaramSceneContext} ctx
 * @returns {CongregationLayout}
 */
export function generateCongregationGrid(ctx) {
  const isSpotBlocked = createObstacleChecker(ctx);
  const isSecondFloorBlocked = createSecondFloorObstacleChecker(ctx);
  const { getHaramGroundHeightAt, isInsideHaramInterior } = ctx.terrain;
  const masaX = HARAM_DIMENSIONS.masaX;
  const occ = new OccupancyGrid(0.54);
  const occ2F = new OccupancyGrid(0.56);

  /** @type {Array<{x:number,y:number,z:number,yaw:number,zone:number,isSecondFloor:boolean,ringFrac:number,dist:number,salt:number,isImam?:boolean,isFemaleSlot?:boolean}>} */
  const rawSlots = [];
  const zoneCounts = [0, 0, 0, 0];
  const rooftopCount = 0;

  const tryAddSlot = (x, z, zone, salt, forceY = null, minSep = 0.56, ringFrac = 0) => {
    const genderZone = classifyHaramGenderZone(x, z, zone);
    if (genderZone === 'buffer') return false;
    if (isSpotBlocked(x, z, 0.42)) return false;
    if (!occ.canPlace(x, z, minSep)) return false;

    const y = forceY !== null ? forceY : getHaramGroundHeightAt(x, z);
    const yaw = Math.atan2(-x, -z);
    const dist = Math.hypot(x, z);

    occ.insert(x, z);
    rawSlots.push({
      x,
      y,
      z,
      yaw,
      zone,
      isSecondFloor: false,
      ringFrac,
      dist,
      salt,
      isFemaleSlot: genderZone === 'female',
    });
    zoneCounts[zone]++;
    return true;
  };

  const tryAddSecondFloorSlot = (x, z, zone, deckKind, floorY, salt, minSep = 0.60) => {
    const genderZone = classifyHaramGenderZone(x, z, zone);
    if (genderZone === 'buffer') return false;
    if (isSecondFloorBlocked(x, z, deckKind, 0.44)) return false;
    if (!occ2F.canPlace(x, z, minSep)) return false;

    const yaw = Math.atan2(-x, -z);
    const dist = Math.hypot(x, z);

    occ2F.insert(x, z);
    rawSlots.push({
      x,
      y: floorY,
      z,
      yaw,
      zone,
      isSecondFloor: true,
      ringFrac: 0,
      dist,
      salt,
      isFemaleSlot: genderZone === 'female',
    });
    zoneCounts[zone]++;
    return true;
  };

  // (Dedicated Imam of Masjid al-Haram is managed directly by MakkahImamController behind Maqam Ibrahim)

  // ── 1. ZONE 0: MATAF CONCENTRIC CIRCULAR ROWS (1.2m row x 0.65m person) ─────
  // Inner rings hug Kaaba + Hijr Ismail cleanly, then transition smoothly to pure circles around (0,0)
  {
    const ROW_SPACING = 1.20;
    const PERSON_SPACING_INNER = 0.65;
    const MAX_MATAF_R = 41.65;
    const MAX_RINGS = 34;

    for (let ring = 0; ring < MAX_RINGS; ring++) {
      const d = 1.45 + ring * ROW_SPACING;
      const relax = smoothstep(0, 12.0, d);
      const approxR = lerp(7.2, 6.2, relax) + d;
      if (approxR > MAX_MATAF_R + 1.5) break;

      const personStep = approxR > 29.0 ? 0.72 : PERSON_SPACING_INNER;
      const countEstimate = Math.max(24, Math.floor((TWO_PI * approxR) / personStep));
      const angOffset = (ring % 2) * (Math.PI / countEstimate);
      const ringFrac = ring / (MAX_RINGS - 1);

      for (let k = 0; k < countEstimate; k++) {
        const theta = (k / countEstimate) * TWO_PI + angOffset;
        const sanR = getKaabaSanctuaryBoundaryR(theta);
        const r = lerp(sanR, 6.2, relax) + d;
        if (r > MAX_MATAF_R) continue;

        const x = Math.cos(theta) * r;
        const z = Math.sin(theta) * r;
        tryAddSlot(x, z, 0, ring * 997 + k * 31, null, 0.56, ringFrac);
      }
    }
  }

  // ── 2. ZONE 2: AL-MAS'A (GROUND FLOOR + 2ND FLOOR INTERIOR) PARALLEL ROWS ───
  {
    const ROW_X = 1.22;
    const COL_Z = 0.68;
    for (let x = 60.4; x <= 86.0; x += ROW_X) {
      const ix = Math.round(x * 10);
      for (let z = -79.5; z <= 83.5; z += COL_Z) {
        const iz = Math.round(z * 10);
        if (!isInsideHaramInterior(x, z)) continue;
        const gy = getMasaGroundHeightAt(x, z);
        tryAddSlot(x, z, 2, 200000 + ix * 131 + iz * 17, gy, 0.58, 0);
      }
    }

    // Al-Mas'a 2nd Floor Interior (y = 7.36, open balconies inside Mas'a roof)
    const MASA_2F_Y = 7.36;
    for (let x = 61.4; x <= 85.4; x += 1.28) {
      const ix = Math.round(x * 10);
      for (let z = -58.6; z <= 58.6; z += 0.74) {
        const iz = Math.round(z * 10);
        tryAddSecondFloorSlot(x, z, 2, 'masa', MASA_2F_Y, 220000 + ix * 137 + iz * 19, 0.60);
      }
    }
  }

  // ── 3. ZONE 1: GROUND FLOOR & 2ND FLOOR INTERIOR PRAYER HALLS ───────────────
  {
    const ROW_STEP = 1.25;
    const COL_STEP = 0.78;

    // 3A. North 3rd Expansion + North Riwaq Ground Floor
    for (let z = -43.4; z >= -153.8; z -= ROW_STEP) {
      const iz = Math.round(-z * 10);
      for (let x = -90.5; x <= 57.5; x += COL_STEP) {
        const ix = Math.round(x * 10);
        const r = Math.hypot(x, z);
        if (r < 43.1) continue;
        if (z > -60.0 && Math.abs(x) > -z) continue;
        if (!isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 1, 310000 + iz * 193 + ix * 23, null, 0.62);
      }
    }

    // 3B. South Riwaq & King Abdulaziz South Wing Ground Floor
    for (let z = 43.4; z <= 83.2; z += ROW_STEP) {
      const iz = Math.round(z * 10);
      for (let x = -71.5; x <= 59.0; x += COL_STEP) {
        const ix = Math.round(x * 10);
        const r = Math.hypot(x, z);
        if (r < 43.1) continue;
        if (z < 58.0 && Math.abs(x) > z) continue;
        if (x >= 59.5) continue;
        if (!isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 1, 320000 + iz * 179 + ix * 29, null, 0.62);
      }
    }

    // 3C. West Riwaq & King Fahd West Wing Ground Floor
    for (let x = -43.4; x >= -85.2; x -= ROW_STEP) {
      const ix = Math.round(-x * 10);
      for (let z = -58.5; z <= 67.0; z += COL_STEP) {
        const iz = Math.round(z * 10);
        const r = Math.hypot(x, z);
        if (r < 43.1) continue;
        if (x > -56.0 && Math.abs(z) > -x) continue;
        if (!isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 1, 330000 + ix * 167 + iz * 31, null, 0.62);
      }
    }

    // 3D. East Riwaq Ground Floor
    for (let x = 43.4; x <= 58.8; x += ROW_STEP) {
      const ix = Math.round(x * 10);
      for (let z = -58.5; z <= 58.5; z += COL_STEP) {
        const iz = Math.round(z * 10);
        const r = Math.hypot(x, z);
        if (r < 43.1) continue;
        if (Math.abs(z) > x) continue;
        if (!isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 1, 340000 + ix * 151 + iz * 37, null, 0.62);
      }
    }

    // 3E. Riwaq 2nd-Floor Interior Mezzanine Ring (y = 6.18, r = 44.6..55.0, inside ceilings)
    const RIWAQ_2F_Y = 6.18;
    for (let z = -44.6; z >= -54.8; z -= 1.32) {
      const iz = Math.round(-z * 10);
      for (let x = -54.5; x <= 54.5; x += 0.84) {
        const ix = Math.round(x * 10);
        if (Math.abs(x) > -z) continue;
        tryAddSecondFloorSlot(x, z, 1, 'riwaq', RIWAQ_2F_Y, 350000 + iz * 173 + ix * 41, 0.64);
      }
    }
    for (let z = 44.6; z <= 54.8; z += 1.32) {
      const iz = Math.round(z * 10);
      for (let x = -54.5; x <= 54.5; x += 0.84) {
        const ix = Math.round(x * 10);
        if (Math.abs(x) > z) continue;
        tryAddSecondFloorSlot(x, z, 1, 'riwaq', RIWAQ_2F_Y, 360000 + iz * 169 + ix * 43, 0.64);
      }
    }
    for (let x = -44.6; x >= -54.8; x -= 1.32) {
      const ix = Math.round(-x * 10);
      for (let z = -54.5; z <= 54.5; z += 0.84) {
        const iz = Math.round(z * 10);
        if (Math.abs(z) > -x) continue;
        tryAddSecondFloorSlot(x, z, 1, 'riwaq', RIWAQ_2F_Y, 370000 + ix * 163 + iz * 47, 0.64);
      }
    }
    for (let x = 44.6; x <= 54.8; x += 1.32) {
      const ix = Math.round(x * 10);
      for (let z = -54.5; z <= 54.5; z += 0.84) {
        const iz = Math.round(z * 10);
        if (Math.abs(z) > x) continue;
        tryAddSecondFloorSlot(x, z, 1, 'riwaq', RIWAQ_2F_Y, 380000 + ix * 157 + iz * 53, 0.64);
      }
    }

    // 3F. 3rd Expansion 2nd-Floor Mezzanine Decks (y = 7.645, West [-54..-12.2] & East [12.2..54])
    const EXP_2F_Y = 7.645;
    for (let z = -62.2; z >= -99.8; z -= 1.32) {
      const iz = Math.round(-z * 10);
      for (let x = -53.8; x <= 53.8; x += 0.84) {
        const ix = Math.round(x * 10);
        if (Math.abs(x) < 12.2) continue;
        tryAddSecondFloorSlot(x, z, 1, 'expansion', EXP_2F_Y, 390000 + iz * 191 + ix * 59, 0.64);
      }
    }
  }

  // ── 4. ZONE 3: GROUND OUTER PLAZAS & COURTYARDS (STRICTLY POST-INTERIOR OVERFLOW) ─
  {
    const PLAZA_ROW = 1.65;
    const PLAZA_COL = 1.15;
    const getZone3Y = (x, z) => {
      const gh = getHaramGroundHeightAt(x, z);
      if (x >= -87.1 && x <= -60.9 && z >= -59.2 && z <= -0.8) {
        return Math.max(0.082, gh);
      }
      return gh;
    };

    // 4A. South Outer Plaza
    for (let z = 85.2; z <= 127.8; z += PLAZA_ROW) {
      const iz = Math.round(z * 10);
      for (let x = -111.5; x <= 123.0; x += PLAZA_COL) {
        const ix = Math.round(x * 10);
        if (isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 3, 410000 + iz * 211 + ix * 41, getZone3Y(x, z), 0.85);
      }
    }

    // 4B. West Outer Plaza
    for (let x = -87.0; x >= -111.5; x -= PLAZA_ROW) {
      const ix = Math.round(-x * 10);
      for (let z = -181.5; z <= 84.5; z += PLAZA_COL) {
        const iz = Math.round(z * 10);
        if (isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 3, 420000 + ix * 197 + iz * 43, getZone3Y(x, z), 0.85);
      }
    }

    // 4C. East Outer Plaza
    for (let x = 88.2; x <= 123.2; x += PLAZA_ROW) {
      const ix = Math.round(x * 10);
      for (let z = -181.5; z <= 84.5; z += PLAZA_COL) {
        const iz = Math.round(z * 10);
        if (isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 3, 430000 + ix * 181 + iz * 47, getZone3Y(x, z), 0.85);
      }
    }

    // 4D. North Forecourt & Outer Plaza
    for (let z = -104.0; z >= -181.8; z -= PLAZA_ROW) {
      const iz = Math.round(-z * 10);
      for (let x = -93.5; x <= 88.0; x += PLAZA_COL) {
        const ix = Math.round(x * 10);
        if (isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 3, 440000 + iz * 173 + ix * 53, getZone3Y(x, z), 0.85);
      }
    }

    // 4E. SW Stepped Exterior Courtyard
    for (let z = 83.55; z >= 48.2; z -= PLAZA_ROW) {
      const iz = Math.round(z * 10);
      for (let x = -86.6; x <= -47.2; x += PLAZA_COL) {
        const ix = Math.round(x * 10);
        if (isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 3, 450000 + iz * 163 + ix * 59, getZone3Y(x, z), 0.85);
      }
    }

    // 4F. NW Open Courtyard
    for (let x = -85.35; x <= -18.5; x += PLAZA_ROW) {
      const ix = Math.round(-x * 10);
      for (let z = -102.5; z <= -1.2; z += PLAZA_COL) {
        const iz = Math.round(z * 10);
        if (isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 3, 460000 + ix * 157 + iz * 61, getZone3Y(x, z), 0.85);
      }
    }

    // 4G. SE Stepped Exterior Courtyard
    for (let z = 83.55; z >= 74.0; z -= PLAZA_ROW) {
      const iz = Math.round(z * 10);
      for (let x = 38.0; x <= 88.0; x += PLAZA_COL) {
        const ix = Math.round(x * 10);
        if (isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 3, 470000 + iz * 149 + ix * 67, getZone3Y(x, z), 0.85);
      }
    }

    // 4H. NE Corner Courtyard
    for (let z = -102.35; z <= -59.5; z += PLAZA_ROW) {
      const iz = Math.round(-z * 10);
      for (let x = 53.8; x <= 88.0; x += PLAZA_COL) {
        const ix = Math.round(x * 10);
        if (isInsideHaramInterior(x, z)) continue;
        tryAddSlot(x, z, 3, 480000 + iz * 139 + ix * 71, getZone3Y(x, z), 0.85);
      }
    }
  }

  // ── 5. PACK INTO CACHE-FRIENDLY TYPED ARRAYS & ASSIGN STRICT INSIDE-OUT ORDER ─
  const N = rawSlots.length;
  let maxDist = 1;
  for (let i = 0; i < N; i++) {
    if (rawSlots[i].dist > maxDist) maxDist = rawSlots[i].dist;
  }

  const xArr = new Float32Array(N);
  const yArr = new Float32Array(N);
  const zArr = new Float32Array(N);
  const yawArr = new Float32Array(N);
  const zoneArr = new Uint8Array(N);
  const isSecondFloorArr = new Uint8Array(N);
  const orderParamArr = new Float32Array(N);
  const departParamArr = new Float32Array(N);
  const cohortArr = new Uint8Array(N);
  const reactionDelayArr = new Float32Array(N);
  const heightScaleArr = new Float32Array(N);
  const widthScaleArr = new Float32Array(N);
  const isFemaleArr = new Uint8Array(N);
  const isIhramArr = new Uint8Array(N);
  const outfitKindArr = new Uint8Array(N); // 0 = trousers, 1 = ihram, 2 = thobe/abaya
  const headgearKindArr = new Uint8Array(N); // 0 = hair, 1 = taqiyah, 2 = shemagh, 3 = ghutra
  const facialHairArr = new Uint8Array(N); // 0 = none, 1 = full_beard, 2 = light_beard
  const hasNiqabArr = new Uint8Array(N);
  const shortSleevesArr = new Uint8Array(N);
  const skinHexArr = new Uint32Array(N);
  const upperHexArr = new Uint32Array(N);
  const lowerHexArr = new Uint32Array(N);
  const armHexArr = new Uint32Array(N);
  const headgearHexArr = new Uint32Array(N);
  const hairHexArr = new Uint32Array(N);

  for (let i = 0; i < N; i++) {
    const s = rawSlots[i];
    xArr[i] = s.x;
    yArr[i] = s.y;
    zArr[i] = s.z;
    yawArr[i] = s.yaw;
    zoneArr[i] = s.zone;
    isSecondFloorArr[i] = s.isSecondFloor ? 1 : 0;

    const rNoise = hash2(s.salt, 11);
    const rHeight = hash2(s.salt, 23);
    const rWidth = hash2(s.salt, 37);

    // NON-SEQUENTIAL ORGANIC FILLING WITH STRICTLY EMPTY GATE-TO-PLAZA CORRIDORS UNTIL ADHAN:
    //   0.00         : Imam
    //   [0.01..0.65] : Organic pockets BEFORE Adhan across Interior (1F/2F), Mataf (including outer edges!),
    //                  Mas'a, AND visible seated clusters in the Outer Plazas away from gate corridors.
    //   [0.68..0.99] : AFTER Adhan — ALL outer-plaza gate corridors ([0.70..0.97]) + remaining gaps across all zones.
    const normDist = clamp(s.dist / maxDist, 0, 1);
    const inGateCorridor = s.zone === 3 && isInHaramOuterGateCorridor(s.x, s.z);
    const clusterNoise = hash2(Math.floor(s.x / 10.0) + 503, Math.floor(s.z / 10.0) + 503);
    const pocketRoll = hash2(Math.floor(s.x / 12.0) + 881, Math.floor(s.z / 12.0) + 881);
    const slotRoll = hash2(s.salt, 277);

    if (s.isImam) {
      orderParamArr[i] = 0.0;
    } else if (inGateCorridor) {
      // Strictly EMPTY from the gate threshold to the far end of the outer plaza until Adhan!
      orderParamArr[i] = clamp(0.70 + rNoise * 0.27, 0.70, 0.97);
    } else if (s.zone === 3) {
      // Visible seated pockets in the outer plazas away from gates BEFORE Adhan, remaining gaps AFTER Adhan
      const isPreAdhanPlazaPocket = pocketRoll < 0.56 || slotRoll < 0.22;
      if (isPreAdhanPlazaPocket) {
        const mix = clusterNoise * 0.55 + rNoise * 0.45;
        orderParamArr[i] = clamp(0.06 + mix * 0.58, 0.06, 0.64);
      } else {
        orderParamArr[i] = clamp(0.68 + rNoise * 0.30, 0.68, 0.98);
      }
    } else if (s.zone === 0) {
      // Mataf fills organically across both inner rings AND outer edges before & after Adhan
      const isPreAdhanMataf = pocketRoll < 0.62 || slotRoll < 0.32;
      if (isPreAdhanMataf) {
        const mix = clusterNoise * 0.48 + rNoise * 0.52;
        orderParamArr[i] = clamp(0.03 + mix * 0.61, 0.03, 0.64);
      } else {
        orderParamArr[i] = clamp(0.68 + rNoise * 0.28, 0.68, 0.96);
      }
    } else if (s.zone === 2) {
      // Mas'a pockets fill organically alongside interior & plazas
      const isPreAdhanMasa = pocketRoll < 0.50 || slotRoll < 0.25;
      if (isPreAdhanMasa) {
        orderParamArr[i] = clamp(0.08 + (clusterNoise * 0.5 + rNoise * 0.5) * 0.56, 0.08, 0.64);
      } else {
        orderParamArr[i] = clamp(0.68 + rNoise * 0.28, 0.68, 0.96);
      }
    } else {
      // Interior 1F & 2F fill organically (not strictly front-to-back) with gaps reserved for post-Adhan
      const isPostAdhanGap = slotRoll < 0.26;
      if (isPostAdhanGap) {
        orderParamArr[i] = clamp(0.68 + rNoise * 0.29, 0.68, 0.97);
      } else {
        const mix = clusterNoise * 0.52 + rNoise * 0.48;
        orderParamArr[i] = clamp(0.01 + mix * 0.63, 0.01, 0.64);
      }
    }

    const isMasaCorridorZone = !s.isImam && s.zone === 2;
    // Cohort (0..5): drives pre-prayer posture/Sunnah stagger & post-prayer Sunnah/Janazah group (cohorts 2..4)
    // Include Mataf (zone 0) across all 6 cohorts so worshippers in Sahm al-Tawaf stay for Sunnah & Janazah
    // and disperse naturally rather than vacating the entire Mataf at once.
    const cohort = s.isImam
      ? 0
      : isMasaCorridorZone
        ? Math.floor(rNoise * 3) % 3
        : Math.floor(hash2(s.salt, 313) * 6);
    cohortArr[i] = cohort;

    // Disjoint post-Tasleem departure ordering across the full 20-minute dispersal window:
    //   [0.01..0.14]: FIRST emptied — ALL outer-plaza gate corridors clear immediately to become exit paths!
    //   [0.14..0.32]: Early departers (cohorts 0..1 + Mas'a corridor early wave)
    //   [0.42..0.76]: Worshippers performing Sunnah Ba'diyyah/Adhkar or joining Janazah (Imam at 0.62)
    //   [0.76..0.99]: Final gradual dispersal across all gates & far outer plaza perimeters
    if (s.isImam) {
      departParamArr[i] = 0.62;
    } else if (inGateCorridor) {
      // Gate-to-plaza corridors are ALWAYS emptied FIRST after Tasleem to open clear exit paths
      departParamArr[i] = clamp(0.01 + rNoise * 0.13, 0.01, 0.14);
    } else if (isMasaCorridorZone) {
      departParamArr[i] = clamp(0.16 + (1.0 - normDist) * 0.12 + rNoise * 0.10, 0.16, 0.38);
    } else if (s.zone === 0) {
      // Mataf disperses gradually: outer perimeter & early cohorts thin out gently first,
      // while Janazah & dhikr worshippers remain through Janazah and clear steadily thereafter.
      const matafRadial = clamp((s.dist - 9.0) / 34.0, 0, 1);
      if (cohort <= 1) {
        departParamArr[i] = clamp(0.18 + (1.0 - matafRadial) * 0.08 + rNoise * 0.08, 0.18, 0.34);
      } else if (cohort === 2) {
        departParamArr[i] = clamp(0.38 + rNoise * 0.12, 0.38, 0.50);
      } else if (cohort === 3) {
        departParamArr[i] = clamp(0.50 + rNoise * 0.12, 0.50, 0.62);
      } else if (cohort === 4) {
        departParamArr[i] = clamp(0.62 + rNoise * 0.12, 0.62, 0.74);
      } else {
        departParamArr[i] = clamp(0.74 + rNoise * 0.18, 0.74, 0.92);
      }
    } else if (cohort <= 1) {
      if (s.zone === 3 && s.dist > 145.0) {
        departParamArr[i] = clamp(0.80 + rNoise * 0.19, 0.80, 0.99);
      } else {
        departParamArr[i] = clamp(0.14 + normDist * 0.10 + rNoise * 0.06, 0.14, 0.30);
      }
    } else if (cohort === 2) {
      departParamArr[i] = clamp(0.46 + rNoise * 0.10, 0.46, 0.56);
    } else if (cohort === 3) {
      departParamArr[i] = clamp(0.56 + rNoise * 0.10, 0.56, 0.66);
    } else if (cohort === 4) {
      departParamArr[i] = clamp(0.66 + rNoise * 0.10, 0.66, 0.76);
    } else {
      departParamArr[i] = clamp(0.76 + rNoise * 0.23, 0.76, 0.99);
    }

    // Reaction delay: Imam = 0.00s, front Mataf rows = 0.05s -> outer plazas = 0.25s
    reactionDelayArr[i] = s.isImam
      ? 0.0
      : clamp(0.05 + normDist * 0.18 + (rNoise - 0.5) * 0.04, 0.05, 0.25);

    if (s.isImam) {
      // Dignified Imam wearing white/cream Saudi Thobe & Red Shemagh + Agal
      heightScaleArr[i] = 0.96;
      widthScaleArr[i] = 1.0;
      isFemaleArr[i] = 0;
      isIhramArr[i] = 0;
      outfitKindArr[i] = 2; // thobe
      headgearKindArr[i] = 2; // shemagh
      facialHairArr[i] = 1;
      hasNiqabArr[i] = 0;
      shortSleevesArr[i] = 0;
      skinHexArr[i] = 0xd49b72;
      upperHexArr[i] = 0xfaf7ef;
      lowerHexArr[i] = 0xfaf7ef;
      armHexArr[i] = 0xfaf7ef;
      headgearHexArr[i] = 0xb91c1c;
      hairHexArr[i] = 0x1a1512;
      continue;
    }

    const isFemale = Boolean(s.isFemaleSlot);
    const archPool = isFemale ? FEMALE_ARCHETYPES : MALE_ARCHETYPES;
    const arch = archPool[Math.floor(hash2(s.salt, 51) * archPool.length)];

    const isElderly = arch === 'elderly_m' || arch === 'elderly_f';
    const skinHex = SKIN_TONES[Math.floor(hash2(s.salt, 71) * SKIN_TONES.length)];
    const hairHex = isElderly
      ? 0xd8dce0
      : HAIR_TONES[Math.floor(hash2(s.salt, 83) * (HAIR_TONES.length - 1))];

    // Compute radial + zone Ihram ratio:
    //   - Mataf (zone 0) & Mas'a (zone 2): highest Ihram (74%..88%), lowest regular attire (12%..26%)
    //   - Mosque Interior & Riwaqs (zone 1): moderate regular attire increasing outward from Kaaba (28%..45% regular, 55%..72% Ihram)
    //   - Outer Plazas (zone 3): highest regular attire increasing outward (48%..64% regular, 36%..52% Ihram)
    //   - Global Mosque-wide aggregate remains clearly majority Ihram (~65% Ihram vs ~35% regular attire).
    let attireRate;
    if (s.zone === 0) {
      attireRate = lerp(0.88, 0.78, smoothstep(8.0, 42.0, s.dist));
    } else if (s.zone === 2) {
      attireRate = lerp(0.80, 0.74, smoothstep(60.0, 110.0, s.dist));
    } else if (s.zone === 1) {
      attireRate = lerp(0.72, 0.55, smoothstep(43.0, 155.0, s.dist));
    } else {
      attireRate = lerp(0.52, 0.36, smoothstep(86.0, 195.0, s.dist));
    }

    const seedVal = (Math.imul(s.salt | 0, 73856093) ^ Math.imul((i + 1) | 0, 19349663)) >>> 0;
    const attire = resolveCulturalVisitorAttire({
      seed: seedVal,
      zone: 'haram_plaza', // Always allow smooth radial ihramRate & full global regular-attire diversity
      isFemale,
      isChild: false,
      ihramRate: attireRate,
      isIndoorOrRitualNoShoes: true, // Strictly NO shoes inside Haram / congregation rows
    });

    // Varied natural heights (0.85..0.95) keeping Sujud zero-clipping inside 1.2m row pitch
    const baseH = isFemale ? 0.86 : arch === 'youth_m' ? 0.89 : 0.92;
    heightScaleArr[i] = clamp(baseH + (rHeight - 0.5) * 0.08, 0.83, 0.96);
    widthScaleArr[i] = clamp((isFemale ? 0.9 : 0.97) + (rWidth - 0.5) * 0.14, 0.86, 1.06);

    isFemaleArr[i] = isFemale ? 1 : 0;
    isIhramArr[i] = attire.isIhram ? 1 : 0;
    shortSleevesArr[i] = attire.shortSleeves ? 1 : 0;
    skinHexArr[i] = skinHex;
    hairHexArr[i] = hairHex;

    if (isFemale) {
      outfitKindArr[i] = 2; // robe / full flowing Abaya or Jilbab (never trousers)
      headgearKindArr[i] = 0;
      facialHairArr[i] = 0;

      // Authentic calm modest Abaya/Jilbab palette for all female worshippers in Masjid al-Haram:
      // Black majority (~48%), Dark Navy (~16%), Warm Brown (~13%), Slate Grey (~12%), Muted Olive (~11%).
      const fColRoll = hash2(s.salt, 91);
      const fSubIdx = Math.floor(hash2(s.salt, 97) * 3);
      let robeHex;
      let hijabHex;
      if (fColRoll < 0.48) {
        const blacks = [0x14151a, 0x181920, 0x1c1d24];
        robeHex = blacks[fSubIdx];
        hijabHex = [0x15161c, 0x1a1c24, 0x262933][Math.floor(hash2(s.salt, 103) * 3)];
      } else if (fColRoll < 0.64) {
        const navys = [0x1b283b, 0x223246, 0x1f2d3d];
        robeHex = navys[fSubIdx];
        hijabHex = [0x1a2433, 0x293748, 0x171a21][Math.floor(hash2(s.salt, 103) * 3)];
      } else if (fColRoll < 0.77) {
        const browns = [0x45332a, 0x523c31, 0x3b2c24];
        robeHex = browns[fSubIdx];
        hijabHex = [0x382a23, 0x5e4d42, 0x1c1b1a][Math.floor(hash2(s.salt, 103) * 3)];
      } else if (fColRoll < 0.89) {
        const greys = [0x3b424c, 0x4b5563, 0x333840];
        robeHex = greys[fSubIdx];
        hijabHex = [0x2c3138, 0x555e6b, 0x191b20][Math.floor(hash2(s.salt, 103) * 3)];
      } else {
        const olives = [0x2f4033, 0x3b4d3e, 0x364438];
        robeHex = olives[fSubIdx];
        hijabHex = [0x28362b, 0x49594b, 0x181b19][Math.floor(hash2(s.salt, 103) * 3)];
      }

      hasNiqabArr[i] = hash2(s.salt, 109) < 0.28 ? 1 : 0;
      upperHexArr[i] = robeHex;
      lowerHexArr[i] = robeHex;
      armHexArr[i] = robeHex;
      headgearHexArr[i] = hasNiqabArr[i] === 1 ? robeHex : hijabHex;
    } else {
      hasNiqabArr[i] = 0;
      facialHairArr[i] =
        attire.facialHair === 'full_beard' ? 1 : attire.facialHair === 'light_beard' ? 2 : 0;

      if (attire.isIhram) {
        outfitKindArr[i] = 1; // 2-piece white Ihram
        upperHexArr[i] = attire.garmentHex; // Bright Ihram Rida over left shoulder/chest
        lowerHexArr[i] = attire.garmentHex; // White Ihram Izar
        armHexArr[i] = skinHex; // Bare arms in Ihram!
        headgearKindArr[i] = 0; // Pilgrims in Ihram are bare-headed!
        headgearHexArr[i] = hairHex;
      } else if (
        attire.maleOutfit === 'shirt_trousers' ||
        attire.maleOutfit === 'tshirt_jeans' ||
        attire.maleOutfit === 'formal_suit' ||
        attire.maleOutfit === 'tracksuit' ||
        attire.maleOutfit === 'turkish_modern' ||
        attire.maleOutfit === 'batik'
      ) {
        outfitKindArr[i] = 0; // shirt / jacket & trousers
        upperHexArr[i] = attire.shirtOrJacketHex;
        lowerHexArr[i] = attire.pantsHex;
        armHexArr[i] = attire.shortSleeves ? skinHex : attire.shirtOrJacketHex;
        headgearKindArr[i] =
          attire.maleHeadgear === 'shemagh'
            ? 2
            : attire.maleHeadgear === 'ghutra'
              ? 3
              : attire.hasTaqiyah || attire.maleHeadgear === 'songkok'
                ? 1
                : 0;
      } else {
        outfitKindArr[i] = 2; // thobe / galabiya / kameez / traditional robe
        upperHexArr[i] = attire.garmentHex;
        lowerHexArr[i] = attire.hasSarongWrap
          ? attire.sarongHex
          : attire.maleOutfit === 'shalwar_kameez'
            ? attire.pantsHex
            : attire.garmentHex;
        armHexArr[i] = attire.shortSleeves ? skinHex : attire.garmentHex;
        headgearKindArr[i] =
          attire.maleHeadgear === 'shemagh'
            ? 2
            : attire.maleHeadgear === 'ghutra'
              ? 3
              : attire.hasTaqiyah || attire.maleHeadgear === 'songkok'
                ? 1
                : 0;
      }

      if (headgearKindArr[i] === 2) {
        headgearHexArr[i] = SHEMAGH_TONES[Math.floor(hash2(s.salt, 107) * SHEMAGH_TONES.length)];
      } else if (headgearKindArr[i] === 3) {
        headgearHexArr[i] = 0xfafaf8;
      } else if (headgearKindArr[i] === 1) {
        headgearHexArr[i] =
          attire.maleHeadgear === 'songkok'
            ? 0x1b1e26
            : attire.taqiyahHex ?? TAQIYAH_TONES[Math.floor(hash2(s.salt, 113) * TAQIYAH_TONES.length)];
      } else {
        headgearHexArr[i] = hairHex;
      }
    }
  }

  return {
    count: N,
    zoneCounts,
    rooftopCount,
    x: xArr,
    y: yArr,
    z: zArr,
    yaw: yawArr,
    zone: zoneArr,
    isSecondFloor: isSecondFloorArr,
    orderParam: orderParamArr,
    departParam: departParamArr,
    cohort: cohortArr,
    reactionDelay: reactionDelayArr,
    heightScale: heightScaleArr,
    widthScale: widthScaleArr,
    isFemale: isFemaleArr,
    isIhram: isIhramArr,
    outfitKind: outfitKindArr,
    headgearKind: headgearKindArr,
    facialHair: facialHairArr,
    hasNiqab: hasNiqabArr,
    shortSleeves: shortSleevesArr,
    skinHex: skinHexArr,
    upperHex: upperHexArr,
    lowerHex: lowerHexArr,
    armHex: armHexArr,
    headgearHex: headgearHexArr,
    hairHex: hairHexArr,
  };
}
