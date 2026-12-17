import {
  isInsideNabawiFootprint,
  NABAWI_DIMENSIONS,
  NABAWI_GATES,
} from '../models3D/masjidNabawi/masjidNabawi3DData';
import { BAQI_BOUNDS } from '../models3D/masjidNabawi/scene/typesAndContext';
import { resolveCulturalVisitorAttire } from '../models3D/shared/characters/unifiedCharacterAttire';

// Outward plaza corridors extending from every Nabawi gate to the outer perimeter fence.
// These stay COMPLETELY EMPTY until Adhan (orderParam >= 0.70) and empty FIRST after Tasleem (departParam <= 0.14).
const NABAWI_OUTER_GATE_CORRIDORS = NABAWI_GATES.map((g) => {
  const gx = g.position[0];
  const gz = g.position[2];
  const dx = gx - g.interiorWalkPoint[0];
  const dz = gz - g.interiorWalkPoint[2];
  const len = Math.hypot(dx, dz) || 1;
  const isGrand =
    g.id === 'bab-al-malik-fahd' ||
    g.id === 'bab-al-salam' ||
    g.id === 'bab-al-nisa' ||
    g.id === 'bab-al-baqi';
  return {
    gx,
    gz,
    nx: dx / len,
    nz: dz / len,
    halfW: isGrand ? 7.2 : 6.0,
  };
});

function isInNabawiOuterGateCorridor(x, z) {
  for (let i = 0; i < NABAWI_OUTER_GATE_CORRIDORS.length; i++) {
    const c = NABAWI_OUTER_GATE_CORRIDORS[i];
    const rx = x - c.gx;
    const rz = z - c.gz;
    const proj = rx * c.nx + rz * c.nz;
    if (proj < -3.0) continue;
    const perp = Math.abs(rx * -c.nz + rz * c.nx);
    if (perp <= c.halfW) return true;
  }
  return false;
}

const SKIN_TONES = [0xf5d6ba, 0xe8bc96, 0xd49b72, 0xb87b52, 0x8c5636, 0x623a24, 0xf2c8a2, 0xc4875e];
const HAIR_TONES = [0x141416, 0x221b18, 0x332720, 0x453528, 0xd8dce0];
const TAQIYAH_TONES = [0xffffff, 0xf4efe4, 0xd8c8a8, 0x334155, 0x064e3b];
const SHEMAGH_TONES = [0xb91c1c, 0x991b1b, 0x7f1d1d, 0xdc2626];

// Modest loose Abaya/Jilbab palettes matching normal Madinah women attire (Black, Navy, Brown, Grey, Olive)
const FEMALE_MODEST_BLACK = [0x131419, 0x16171d, 0x1b1c23, 0x1f212a];
const FEMALE_MODEST_NAVY = [0x1e2b3d, 0x243447, 0x28384d];
const FEMALE_MODEST_BROWN = [0x4a3931, 0x574239, 0x3d302a];
const FEMALE_MODEST_GREY = [0x3e4652, 0x4b5563, 0x373c44];
const FEMALE_MODEST_OLIVE = [0x3b4839, 0x465242, 0x313c32];
const FEMALE_HIJAB_TONES = [0x14151a, 0x1c1d24, 0x1e293b, 0x3b3532, 0x4a5562, 0x3b4839, 0x6b6257];

const MALE_ARCHETYPES = ['man', 'man', 'man', 'youth_m', 'elderly_m'];
const FEMALE_ARCHETYPES = ['woman', 'woman', 'youth_f', 'elderly_f'];

const COURTYARD_CENTERS = [
  [-50, -10],
  [0, -20],
  [50, -10],
];

function isInCourtyard(x, z, margin = 0) {
  for (let i = 0; i < COURTYARD_CENTERS.length; i++) {
    const [cx, cz] = COURTYARD_CENTERS[i];
    if (Math.abs(x - cx) < 15 - margin && Math.abs(z - cz) < 15 - margin) return true;
  }
  return false;
}

function isOnInteriorMarbleAisle(x, z) {
  return (
    (Math.abs(x) < 2.6 && (z < -35 || z > -5)) ||
    (Math.abs(z - 46) < 2.3 && x >= -65 && x <= 9) ||
    Math.abs(z - 12.5) < 2.1
  );
}

function getNabawiGroundHeightAt(x, z) {
  const D = NABAWI_DIMENSIONS;
  if (isInsideNabawiFootprint(x, z, 0)) {
    const inRawdah =
      x >= D.rawdahMinX && x <= D.rawdahMaxX && z >= D.rawdahMinZ && z <= D.rawdahMaxZ;
    if (inRawdah) return D.floorY + 0.063;
    if (isInCourtyard(x, z, 0) || isOnInteriorMarbleAisle(x, z)) return D.floorY + 0.061;
    return D.floorY + 0.031;
  }
  const onPlaza =
    Math.abs(x) <= D.plazaHalfW &&
    z >= -D.plazaHalfD + D.plazaCenterZ &&
    z <= D.plazaHalfD + D.plazaCenterZ;
  if (onPlaza) return 0.09;
  return -0.015;
}

/**
 * Strict gender-zone classifier for Al-Masjid an-Nabawi Grand Congregation:
 *   - Zone 0 (Rawdah, Historic Southern Hall, Main Interior Prayer Hall) & Zone 1 (Internal Courtyards):
 *       * Southern, Rawdah, Central King Fahd Axis, & Courtyards: 100% Male.
 *       * Dedicated Northern Women's Prayer Sections (NW: x <= -20, z <= -18; NE: x >= 22, z <= -18): 100% Female.
 *   - Zone 2 (Outer 250-Umbrella Marble Plazas):
 *       * South, East, West-South, and Central/NE North Plazas: 100% Male.
 *       * Dedicated North-West Outer Plaza Women's Wing (x <= -24, z <= -68): 100% Female.
 *   - Clean 2.4m physical separation buffer ('buffer') between Male and Female sectors so zero mixing occurs,
 *     while maintaining ~82%+ Male overall ratio.
 *
 * @param {number} x
 * @param {number} z
 * @param {number} zone 0 = Interior Prayer Hall & Rawdah, 1 = Internal Courtyard, 2 = Outer Shaded Plaza
 * @returns {'male'|'female'|'buffer'}
 */
function classifyNabawiGenderZone(x, z, zone) {
  // Zone 1 (Internal Open Courtyards) & Historic Southern / Rawdah area are strictly Male
  if (zone === 1 || z > -15.4) {
    return 'male';
  }

  // Zone 0: Interior Northern Women's Prayer Bays (matching real Masjid an-Nabawi NE & NW Ladies Halls)
  if (zone === 0) {
    const inNwWomen = x <= -20.5 && z <= -18.0;
    const inNeWomen = x >= 22.5 && z <= -18.0;
    if (inNwWomen || inNeWomen) return 'female';

    const inNwBufferX = x > -20.5 && x <= -17.9 && z <= -15.4;
    const inNwBufferZ = x <= -17.9 && z > -18.0 && z <= -15.4;
    const inNeBufferX = x >= 19.9 && x < 22.5 && z <= -15.4;
    const inNeBufferZ = x >= 19.9 && z > -18.0 && z <= -15.4;
    if (inNwBufferX || inNwBufferZ || inNeBufferX || inNeBufferZ) return 'buffer';
    return 'male';
  }

  // Zone 2: Outer Marble Plazas — Dedicated North-West Women's Plaza Wing (serving West Women Gate)
  if (zone === 2) {
    const inNwPlazaWomen = x <= -24.0 && z <= -68.0;
    if (inNwPlazaWomen) return 'female';

    const inBufferX = x > -24.0 && x <= -21.4 && z <= -65.4;
    const inBufferZ = x <= -21.4 && z > -68.0 && z <= -65.4;
    if (inBufferX || inBufferZ) return 'buffer';
    return 'male';
  }

  return 'male';
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function hash2(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Checks whether (x, z) is clear of ALL Al-Masjid an-Nabawi architectural colliders:
 * pillars, outer/interior walls, gates, Sacred Chamber (Hujrah), Minbar, Mihrab,
 * Dikkat al-Aghawat, Rawdah historical columns, 250 umbrella masts, fountains, coolers, and kiosks.
 */
function createNabawiObstacleChecker(ctx) {
  const aabbs = ctx.wallAabbs || [];
  const circles = ctx.circleCols || [];
  const D = NABAWI_DIMENSIONS;

  // Worshippers strictly face South (+Z, yaw = 0). Account for full body & posture span:
  //   - Lateral +-X: elbows flared in Sujood (+-0.44m * widthScale) + taswiyah (+-0.04m) -> 0.58m
  //   - Forward +Z: head & hands reaching forward in Ruku/Sujood (~0.62m * heightScale) -> 0.74m
  //   - Rear -Z: feet/heels/calves in Sujood/Sitting (~0.45m) -> 0.54m
  return function isSpotBlocked(x, z, pad = 0.58, frontPad = 0.74, backPad = 0.54) {
    // 1. Strictly inside mosque perimeter fence & never inside Al-Baqi' cemetery
    if (Math.abs(x) > D.plazaHalfW - 2.2) return true;
    if (z < D.fenceNorthZ + 2.2 || z > D.fenceSouthZ - 2.2) return true;
    if (x >= BAQI_BOUNDS.minX - 2.0) return true;

    // 2. Sacred Chamber (Hujrah al-Nabawiyyah) + Muwajahah perimeter protection
    if (x >= 27.0 && x <= 45.0 && z >= 35.0 && z <= 53.0) return true;

    // 3. Al-Mihrab al-Nabawi & Imam leading space + Al-Minbar al-Sharif
    if (x >= 16.95 && x <= 22.45 && z >= 56.45) return true; // Mihrab & Imam exclusive mat
    if (x >= 14.25 && x <= 17.75 && z >= 56.25) return true; // Minbar

    // 4. Dikkat al-Aghawat (Al-Mukabbariyah) in Rawdah
    if (x >= 19.75 && x <= 24.65 && z >= 35.8 && z <= 41.7) return true;

    // 5. All registered static AABBs (mosque walls, gates, kiosks, minarets, mihrab, minbar, fence)
    // Worshipper footprint spans [x - pad, x + pad] x [z - backPad, z + frontPad] facing +Z
    for (let i = 0; i < aabbs.length; i++) {
      const a = aabbs[i];
      if (
        x >= a.minX - pad &&
        x <= a.maxX + pad &&
        z >= a.minZ - frontPad &&
        z <= a.maxZ + backPad
      ) {
        return true;
      }
    }

    // 6. All registered circles (interior/Rawdah columns, minarets, 250 umbrella poles, fountains, coolers)
    // Exact Minkowski distance from circle center to the worshipper's +Z posture rectangle
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      const closestX = clamp(c.x, x - pad, x + pad);
      const closestZ = clamp(c.z, z - backPad, z + frontPad);
      const dx = closestX - c.x;
      const dz = closestZ - c.z;
      if (dx * dx + dz * dz <= c.r * c.r) return true;
    }

    return false;
  };
}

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
 * Generates the complete Al-Masjid an-Nabawi Grand Congregation layout covering:
 *   - Zone 0: Interior Prayer Halls, Historic Southern Wing & Al-Rawdah al-Sharifah
 *   - Zone 1: 3 Internal Open Courtyards (beneath the 27 Sliding Domes)
 *   - Zone 2: Surrounding 250-Umbrella Marble Plazas (South, West, East, North)
 *
 * CRITICAL QIBLAH RULE:
 *   In Al-Masjid an-Nabawi, the Qiblah wall is at South (+Z = +62).
 *   ALL worshippers strictly face South toward the Qiblah (yaw = 0 -> local +Z points to +Z).
 *
 * @param {import('../models3D/masjidNabawi/scene/typesAndContext').NabawiSceneContext} ctx
 */
export function generateNabawiCongregationGrid(ctx) {
  const isSpotBlocked = createNabawiObstacleChecker(ctx);
  const occ = new OccupancyGrid(0.56);

  /** @type {Array<{x:number,y:number,z:number,yaw:number,zone:number,dist:number,salt:number,isImam?:boolean,isFemaleSlot?:boolean}>} */
  const rawSlots = [];
  const zoneCounts = [0, 0, 0, 0];

  // Anchor distance from Mihrab/Rawdah center (19.6, 58.0) for front-to-back wave ordering
  const MIHRAB_X = 19.6;
  const MIHRAB_Z = 58.0;

  const tryAddSlot = (x, z, zone, salt, forceY = null, minSep = 0.58) => {
    const genderZone = classifyNabawiGenderZone(x, z, zone);
    if (genderZone === 'buffer') return false;
    if (isSpotBlocked(x, z, 0.58, 0.74, 0.54)) return false;
    if (!occ.canPlace(x, z, minSep)) return false;

    const y = forceY !== null ? forceY : getNabawiGroundHeightAt(x, z);
    // Strict Qiblah facing in Madinah: +Z = South toward Al-Mihrab al-Nabawi (yaw = 0)
    const yaw = 0;

    // Combined Qiblah depth + outward distance so interior fills front-to-back first, then outer plazas
    const qiblahDepth = Math.max(0, 61.5 - z);
    const radialFromCore = Math.hypot(x - MIHRAB_X, z - MIHRAB_Z);
    const dist =
      zone === 2
        ? 145.0 + Math.hypot(x * 0.85, z) * 0.95
        : zone === 1
          ? 70.0 + qiblahDepth * 0.55 + radialFromCore * 0.25
          : qiblahDepth * 0.85 + Math.abs(x - MIHRAB_X) * 0.22;

    occ.insert(x, z);
    rawSlots.push({
      x,
      y,
      z,
      yaw,
      zone,
      dist,
      salt,
      isFemaleSlot: genderZone === 'female',
    });
    zoneCounts[zone]++;
    return true;
  };

  // ── 0. DEDICATED IMAM (Managed directly by NabawiImamController at Al-Mihrab al-Nabawi) ─

  // ── 1. ZONE 0 & ZONE 1: INTERIOR PRAYER HALLS, RAWDAH & 3 INTERNAL COURTYARDS ──
  // Straight East-West rows spaced 1.25m deep (Z) x 0.72m person spacing (X), all facing +Z Qiblah!
  {
    const ROW_STEP_Z = 1.25;
    const COL_STEP_X = 0.72;

    for (let z = 60.4; z >= -64.6; z -= ROW_STEP_Z) {
      const iz = Math.round((70 - z) * 10);
      for (let x = -84.2; x <= 84.2; x += COL_STEP_X) {
        const ix = Math.round(x * 10);
        if (!isInsideNabawiFootprint(x, z, -1.15)) continue;
        const zone = isInCourtyard(x, z, 0) ? 1 : 0;
        tryAddSlot(x, z, zone, 100000 + iz * 193 + ix * 23, null, 0.58);
      }
    }
  }

  // ── 2. ZONE 2: OUTER 250-UMBRELLA MARBLE PLAZAS (South, West, East, North) ─────
  // Straight East-West Qiblah rows filling all surrounding shaded marble courtyards cleanly
  {
    const PLAZA_ROW_Z = 1.68;
    const PLAZA_COL_X = 1.16;

    // 2A. South Qiblah Plaza (z = 64.2 .. 132.5, x = -165.5 .. 165.5)
    for (let z = 64.2; z <= 132.5; z += PLAZA_ROW_Z) {
      const iz = Math.round(z * 10);
      for (let x = -165.5; x <= 165.5; x += PLAZA_COL_X) {
        const ix = Math.round(x * 10);
        if (isInsideNabawiFootprint(x, z, 1.4)) continue;
        tryAddSlot(x, z, 2, 210000 + iz * 179 + ix * 29, 0.09, 0.86);
      }
    }

    // 2B. West & East Flanking Plazas (z = 63.0 .. -67.5)
    for (let z = 63.0; z >= -67.5; z -= PLAZA_ROW_Z) {
      const iz = Math.round((100 - z) * 10);
      for (let x = -165.5; x <= 165.5; x += PLAZA_COL_X) {
        const ix = Math.round(x * 10);
        if (isInsideNabawiFootprint(x, z, 1.4)) continue;
        tryAddSlot(x, z, 2, 220000 + iz * 167 + ix * 31, 0.09, 0.86);
      }
    }

    // 2C. North Outer Umbrella Plazas (z = -68.5 .. -144.5, x = -165.5 .. 165.5)
    for (let z = -68.5; z >= -144.5; z -= PLAZA_ROW_Z) {
      const iz = Math.round(-z * 10);
      for (let x = -165.5; x <= 165.5; x += PLAZA_COL_X) {
        const ix = Math.round(x * 10);
        if (isInsideNabawiFootprint(x, z, 1.4)) continue;
        tryAddSlot(x, z, 2, 230000 + iz * 151 + ix * 37, 0.09, 0.86);
      }
    }
  }

  // ── 3. PACK INTO CACHE-FRIENDLY TYPED ARRAYS & ASSIGN VISUAL DIVERSITY ────────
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
  const orderParamArr = new Float32Array(N);
  const departParamArr = new Float32Array(N);
  const cohortArr = new Uint8Array(N);
  const reactionDelayArr = new Float32Array(N);
  const heightScaleArr = new Float32Array(N);
  const widthScaleArr = new Float32Array(N);
  const isFemaleArr = new Uint8Array(N);
  const isImamArr = new Uint8Array(N);
  const isIhramArr = new Uint8Array(N);
  const outfitKindArr = new Uint8Array(N);
  const headgearKindArr = new Uint8Array(N);
  const facialHairArr = new Uint8Array(N);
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
    yawArr[i] = s.yaw; // Strictly 0 (South/+Z Qiblah)
    zoneArr[i] = s.zone;

    const rNoise = hash2(s.salt, 11);
    const rHeight = hash2(s.salt, 23);
    const rWidth = hash2(s.salt, 37);
    const clusterNoise = hash2(Math.floor(s.x / 8.0) + 701, Math.floor(s.z / 8.0) + 701);
    const finalMinuteRoll = hash2(s.salt, 277);

    // NON-SEQUENTIAL ORGANIC FILLING WITH STRICTLY EMPTY GATE-TO-PLAZA CORRIDORS UNTIL ADHAN:
    //   0.00         : Imam
    //   [0.01..0.64] : Organic pockets BEFORE Adhan across Interior/Rawdah, Courtyards (including edges),
    //                  AND visible seated clusters in the Outer Plazas away from gate corridors.
    //   [0.68..0.98] : AFTER Adhan — ALL outer-plaza gate corridors ([0.70..0.97]) + remaining gaps across all zones.
    const normDist = clamp(s.dist / maxDist, 0, 1);
    const inGateCorridor = s.zone === 2 && isInNabawiOuterGateCorridor(s.x, s.z);
    const pocketRoll = hash2(Math.floor(s.x / 12.0) + 881, Math.floor(s.z / 12.0) + 881);

    if (s.isImam) {
      orderParamArr[i] = 0.0;
    } else if (inGateCorridor) {
      // Strictly EMPTY from the gate threshold to the outer perimeter fence until Adhan!
      orderParamArr[i] = clamp(0.70 + rNoise * 0.27, 0.70, 0.97);
    } else if (s.zone === 2) {
      // Visible seated pockets in the outer plazas away from gates BEFORE Adhan, remaining gaps AFTER Adhan
      const isPreAdhanPlazaPocket = pocketRoll < 0.56 || finalMinuteRoll < 0.22;
      if (isPreAdhanPlazaPocket) {
        const scatterMix = clusterNoise * 0.55 + rNoise * 0.45;
        orderParamArr[i] = clamp(0.06 + scatterMix * 0.58, 0.06, 0.64);
      } else {
        orderParamArr[i] = clamp(0.68 + rNoise * 0.30, 0.68, 0.98);
      }
    } else {
      // Interior halls, Rawdah, and courtyard edges fill organically with ~26% gaps reserved for post-Adhan
      const isPostAdhanGap = finalMinuteRoll < 0.26;
      if (isPostAdhanGap) {
        orderParamArr[i] = clamp(0.68 + rNoise * 0.29, 0.68, 0.97);
      } else {
        const scatterMix = clusterNoise * 0.54 + rNoise * 0.46;
        orderParamArr[i] = clamp(0.01 + scatterMix * 0.63, 0.01, 0.64);
      }
    }

    const inCoreFront = !s.isImam && s.zone === 0 && s.z >= 52.0 && Math.abs(s.x - 19.6) <= 8.0;
    const cohort = s.isImam
      ? 0
      : inCoreFront
        ? Math.floor(rNoise * 3) % 3
        : Math.floor(hash2(s.salt, 313) * 6);
    cohortArr[i] = cohort;

    if (s.isImam) {
      isImamArr[i] = 1;
      departParamArr[i] = 0.62; // Stays to lead Janazah (+3m), departs afterward
    } else if (inGateCorridor) {
      // Gate-to-plaza corridors are ALWAYS emptied FIRST after Tasleem to open clear exit paths
      departParamArr[i] = clamp(0.01 + rNoise * 0.13, 0.01, 0.14);
    } else if (inCoreFront) {
      // Front Rawdah core stays for Janazah & Sunnah/Adhkar
      departParamArr[i] = clamp(0.46 + rNoise * 0.24, 0.46, 0.70);
    } else if (cohort <= 2) {
      if (s.zone === 2 && s.dist > 215.0) {
        departParamArr[i] = clamp(0.76 + rNoise * 0.23, 0.76, 0.99);
      } else if (cohort === 1) {
        // Early departers leave during the first 5 minutes after Tasleem (right after corridors open)
        departParamArr[i] = clamp(0.14 + normDist * 0.08 + rNoise * 0.06, 0.14, 0.28);
      } else {
        departParamArr[i] = clamp(0.46 + rNoise * 0.26, 0.46, 0.72);
      }
    } else if (cohort === 3) {
      departParamArr[i] = clamp(0.48 + rNoise * 0.14, 0.48, 0.62);
    } else if (cohort === 4) {
      departParamArr[i] = clamp(0.58 + rNoise * 0.18, 0.58, 0.76);
    } else {
      // Split cohort 5 between early departers (after corridors open) and final dispersal
      departParamArr[i] =
        rNoise < 0.42
          ? clamp(0.14 + (rNoise / 0.42) * 0.14, 0.14, 0.28)
          : clamp(0.76 + ((rNoise - 0.42) / 0.58) * 0.23, 0.76, 0.99);
    }

    // Front-to-back natural acoustic/reaction ripple (0.05s front Rawdah -> 0.25s outer plazas)
    reactionDelayArr[i] = s.isImam
      ? 0.0
      : clamp(0.05 + normDist * 0.18 + (rNoise - 0.5) * 0.04, 0.05, 0.25);

    if (s.isImam) {
      heightScaleArr[i] = 0.96;
      widthScaleArr[i] = 1.0;
      isFemaleArr[i] = 0;
      isIhramArr[i] = 0;
      outfitKindArr[i] = 2; // Saudi White Thobe
      headgearKindArr[i] = 2; // Red Shemagh + Agal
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

    // Attire resolution tailored for Al-Masjid an-Nabawi ('nabawi_dominant', barefoot indoors & carpets)
    const attire = resolveCulturalVisitorAttire({
      zone: 'nabawi_dominant',
      isFemale,
      isChild: false,
      seed: s.salt + i * 7,
      isIndoorOrRitualNoShoes: true,
    });

    const baseH = isFemale ? 0.86 : arch === 'youth_m' ? 0.89 : 0.92;
    heightScaleArr[i] = clamp(baseH + (rHeight - 0.5) * 0.08, 0.83, 0.96);
    widthScaleArr[i] = clamp((isFemale ? 0.9 : 0.97) + (rWidth - 0.5) * 0.14, 0.86, 1.06);

    isFemaleArr[i] = isFemale ? 1 : 0;
    isIhramArr[i] = isFemale ? 0 : attire.isIhram ? 1 : 0;
    shortSleevesArr[i] = isFemale ? 0 : attire.shortSleeves ? 1 : 0;
    skinHexArr[i] = skinHex;
    hairHexArr[i] = hairHex;

    if (isFemale) {
      // Strict modest loose Abaya / Jilbab (never trousers/pants or white Ihram inside Nabawi rows)
      outfitKindArr[i] = 2;
      headgearKindArr[i] = 0;
      facialHairArr[i] = 0;
      const rPal = hash2(s.salt, 131);
      const rSub = Math.floor(hash2(s.salt, 139) * 100);
      const rNiqab = hash2(s.salt, 149);
      let robeHex;
      let hijabHex;
      if (rPal < 0.48) {
        robeHex = FEMALE_MODEST_BLACK[rSub % FEMALE_MODEST_BLACK.length];
        hijabHex = rNiqab < 0.65 ? robeHex : FEMALE_HIJAB_TONES[rSub % FEMALE_HIJAB_TONES.length];
      } else if (rPal < 0.64) {
        robeHex = FEMALE_MODEST_NAVY[rSub % FEMALE_MODEST_NAVY.length];
        hijabHex = rSub % 2 === 0 ? robeHex : 0x16171d;
      } else if (rPal < 0.77) {
        robeHex = FEMALE_MODEST_BROWN[rSub % FEMALE_MODEST_BROWN.length];
        hijabHex = rSub % 2 === 0 ? robeHex : 0x26211e;
      } else if (rPal < 0.89) {
        robeHex = FEMALE_MODEST_GREY[rSub % FEMALE_MODEST_GREY.length];
        hijabHex = rSub % 2 === 0 ? robeHex : 0x1c1d24;
      } else {
        robeHex = FEMALE_MODEST_OLIVE[rSub % FEMALE_MODEST_OLIVE.length];
        hijabHex = rSub % 2 === 0 ? robeHex : 0x1c1d24;
      }
      hasNiqabArr[i] = rNiqab < 0.24 ? 1 : 0;
      upperHexArr[i] = robeHex;
      lowerHexArr[i] = robeHex;
      armHexArr[i] = robeHex;
      headgearHexArr[i] = hijabHex;
    } else {
      hasNiqabArr[i] = 0;
      facialHairArr[i] =
        attire.facialHair === 'full_beard' ? 1 : attire.facialHair === 'light_beard' ? 2 : 0;

      if (attire.isIhram) {
        outfitKindArr[i] = 1;
        upperHexArr[i] = attire.garmentHex;
        lowerHexArr[i] = attire.garmentHex;
        armHexArr[i] = skinHex;
        headgearKindArr[i] = 0;
        headgearHexArr[i] = hairHex;
      } else if (
        attire.maleOutfit === 'shirt_trousers' ||
        attire.maleOutfit === 'tshirt_jeans' ||
        attire.maleOutfit === 'tracksuit' ||
        attire.maleOutfit === 'formal_suit' ||
        attire.maleOutfit === 'batik' ||
        attire.maleOutfit === 'turkish_modern'
      ) {
        outfitKindArr[i] = 0;
        upperHexArr[i] = attire.shirtOrJacketHex;
        lowerHexArr[i] = attire.pantsHex;
        armHexArr[i] = attire.shortSleeves ? skinHex : attire.shirtOrJacketHex;
        headgearKindArr[i] =
          attire.maleHeadgear === 'shemagh'
            ? 2
            : attire.maleHeadgear === 'ghutra'
              ? 3
              : attire.hasTaqiyah
                ? 1
                : 0;
      } else {
        outfitKindArr[i] = 2;
        upperHexArr[i] = attire.garmentHex;
        lowerHexArr[i] = attire.hasSarongWrap ? attire.sarongHex : attire.garmentHex;
        armHexArr[i] = attire.shortSleeves ? skinHex : attire.garmentHex;
        headgearKindArr[i] =
          attire.maleHeadgear === 'shemagh'
            ? 2
            : attire.maleHeadgear === 'ghutra'
              ? 3
              : attire.hasTaqiyah
                ? 1
                : 0;
      }

      if (headgearKindArr[i] === 2) {
        headgearHexArr[i] = SHEMAGH_TONES[Math.floor(hash2(s.salt, 107) * SHEMAGH_TONES.length)];
      } else if (headgearKindArr[i] === 3) {
        headgearHexArr[i] = 0xfafaf8;
      } else if (headgearKindArr[i] === 1) {
        headgearHexArr[i] = TAQIYAH_TONES[Math.floor(hash2(s.salt, 113) * TAQIYAH_TONES.length)];
      } else {
        headgearHexArr[i] = hairHex;
      }
    }
  }

  return {
    count: N,
    zoneCounts,
    x: xArr,
    y: yArr,
    z: zArr,
    yaw: yawArr,
    zone: zoneArr,
    orderParam: orderParamArr,
    departParam: departParamArr,
    cohort: cohortArr,
    reactionDelay: reactionDelayArr,
    heightScale: heightScaleArr,
    widthScale: widthScaleArr,
    isFemale: isFemaleArr,
    isImam: isImamArr,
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
