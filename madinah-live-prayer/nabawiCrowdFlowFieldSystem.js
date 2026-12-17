import {
  isInsideNabawiFootprint,
  NABAWI_DIMENSIONS,
  NABAWI_GATES,
  NABAWI_PLAZA_PERIMETER_GATES,
} from '../models3D/masjidNabawi/masjidNabawi3DData';
import { BAQI_BOUNDS } from '../models3D/masjidNabawi/scene/typesAndContext';

/**
 * Navigation Grid Bounds & Resolution spanning Al-Masjid an-Nabawi interior + outer 250-umbrella plazas.
 * 2.0m cells give 182 x 156 = 28,392 cells: precomputing 8 multi-source Dijkstra flow fields
 * runs once in ~4ms with zero per-agent A* and zero per-frame heap allocations.
 *
 * Coordinate convention:
 *   +Z = South (Qiblah, mosque z = +62, outer fence z = +135.2)
 *   -Z = North (King Fahd Wing z = -66, outer fence z = -147.2)
 *   +X = East (Baqi' side, mosque x = +86, outer fence x = +169.2; Baqi' cemetery x >= 188 blocked)
 *   -X = West (Bab al-Salam side, mosque x = -86, outer fence x = -169.2)
 */
const GRID_MIN_X = -182.0;
const GRID_MIN_Z = -160.0;
const CELL_SIZE = 2.0;
const GRID_COLS = 182; // X: -182 .. +182
const GRID_ROWS = 156; // Z: -160 .. +152
const CELL_COUNT = GRID_COLS * GRID_ROWS;
const INF_DIST = 1e7;

// Build exact exterior perimeter gate descriptors directly from all 35 open NABAWI_PLAZA_PERIMETER_GATES
// so every arriving & departing worshipper enters/exits cleanly through actual open gates across all 4 fences.
const PERIMETER_GATE_ENTRIES = NABAWI_PLAZA_PERIMETER_GATES.map((g) => {
  const nx = Math.sin(g.rotY); // Inward unit normal (exterior -> shaded plaza)
  const nz = Math.cos(g.rotY);
  const tx = Math.cos(g.rotY); // Fence tangent axis
  const tz = -Math.sin(g.rotY);
  const w = g.width;

  // Compute safe tangent lane offsets clearing pylons (+-w*0.5), bollards, and accessibility ramp rails
  let laneALo = -0.28 * w;
  let laneAHi = 0.28 * w;
  let laneBLo = 0;
  let laneBHi = 0;
  let hasLaneSplit = false;

  if (w >= 10) {
    // Center bollard at lx=0, outer bollards at +-0.28*w; ramp at +0.25*w +- 1.44 when accessible
    laneALo = -0.20 * w;
    laneAHi = -0.08 * w;
    if (!g.isAccessible) {
      laneBLo = 0.08 * w;
      laneBHi = 0.20 * w;
      hasLaneSplit = true;
    }
  } else if (w >= 8.6 || g.isWomen || g.isAccessible) {
    // Side bollards at +-0.24*w, clear center channel; dodge accessible ramp rail at +0.25*w - 1.44
    laneALo = -0.14 * w;
    laneAHi = g.isAccessible ? 0.04 * w : 0.14 * w;
  }

  const inNwOuterPlaza = g.x <= -24 && g.z <= -68;
  const isWomenOnly = Boolean(g.isWomen);
  const isNeWomenEntry = g.number === '357' || g.number === '359' || g.number === '361';

  return {
    number: g.number,
    direction: g.direction,
    x: g.x,
    z: g.z,
    nx,
    nz,
    tx,
    tz,
    exitX: g.x + nx * 4.6,
    exitZ: g.z + nz * 4.6,
    outX: Math.min(178.0, g.x - nx * 5.2),
    outZ: g.z - nz * 5.2,
    laneALo,
    laneAHi,
    laneBLo,
    laneBHi,
    hasLaneSplit,
    isMale: !isWomenOnly && !inNwOuterPlaza,
    isFemaleNwZone2: inNwOuterPlaza,
    isFemaleNwZone0: inNwOuterPlaza || g.number === '329',
    isFemaleNeZone0: isNeWomenEntry,
  };
});

const MALE_PERIM_GATES = PERIMETER_GATE_ENTRIES.filter((g) => g.isMale);
const FEMALE_NW_ZONE2_GATES = PERIMETER_GATE_ENTRIES.filter((g) => g.isFemaleNwZone2);
const FEMALE_NW_ZONE0_GATES = PERIMETER_GATE_ENTRIES.filter((g) => g.isFemaleNwZone0);
const FEMALE_NE_ZONE0_GATES = PERIMETER_GATE_ENTRIES.filter((g) => g.isFemaleNeZone0);
const FEMALE_ALL_PERIM_GATES = PERIMETER_GATE_ENTRIES.filter(
  (g) => g.isFemaleNwZone0 || g.isFemaleNeZone0
);

const INFLOW_TARGETS = [
  // 0: Rawdah, Historic Southern Hall & Qiblah Core
  [
    [6, 48],
    [19, 48],
    [-24, 46],
    [52, 46],
  ],
  // 1: West Interior Hall & West Courtyard
  [
    [-50, -10],
    [-64, 14],
    [-58, 30],
  ],
  // 2: East Interior Hall & East Courtyard
  [
    [50, -10],
    [64, 14],
    [54, 28],
  ],
  // 3: Central King Fahd Axis & Central Courtyard
  [
    [0, -20],
    [0, 10],
    [0, -44],
  ],
  // 4: North-West Women's Prayer Hall (femaleBand: 'nw')
  [
    [-52, -34],
    [-38, -42],
    [-66, -34],
  ],
  // 5: North-East Women's Prayer Hall (femaleBand: 'ne')
  [
    [52, -34],
    [38, -42],
    [68, -24],
  ],
];

// Reusable binary min-heap backed by flat typed arrays (zero per-frame heap allocation)
class FlatMinHeap {
  constructor(capacity) {
    this.cells = new Int32Array(capacity);
    this.dists = new Float32Array(capacity);
    this.size = 0;
  }
  clear() {
    this.size = 0;
  }
  push(cell, dist) {
    let i = this.size++;
    this.cells[i] = cell;
    this.dists[i] = dist;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.dists[p] <= dist) break;
      this.cells[i] = this.cells[p];
      this.dists[i] = this.dists[p];
      i = p;
    }
    this.cells[i] = cell;
    this.dists[i] = dist;
  }
  popCell() {
    const top = this.cells[0];
    const lastIdx = --this.size;
    if (lastIdx > 0) {
      const c = this.cells[lastIdx];
      const d = this.dists[lastIdx];
      let i = 0;
      const half = this.size >> 1;
      while (i < half) {
        let child = (i << 1) + 1;
        const right = child + 1;
        if (right < this.size && this.dists[right] < this.dists[child]) {
          child = right;
        }
        if (d <= this.dists[child]) break;
        this.cells[i] = this.cells[child];
        this.dists[i] = this.dists[child];
        i = child;
      }
      this.cells[i] = c;
      this.dists[i] = d;
    }
    return top;
  }
}

const DX8 = [1, -1, 0, 0, 1, 1, -1, -1];
const DZ8 = [0, 0, 1, -1, 1, -1, 1, -1];
const COST8 = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];

function clampInt(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function hash01(seed, salt) {
  let h = (Math.imul(seed | 0, 374761393) + Math.imul(salt | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function getNabawiCrowdGroundHeight(x, z) {
  const D = NABAWI_DIMENSIONS;
  if (isInsideNabawiFootprint(x, z, 0)) {
    const inRawdah =
      x >= D.rawdahMinX && x <= D.rawdahMaxX && z >= D.rawdahMinZ && z <= D.rawdahMaxZ;
    if (inRawdah) return D.floorY + 0.063;
    const inCourt =
      (Math.abs(x + 50) < 15 && Math.abs(z + 10) < 15) ||
      (Math.abs(x) < 15 && Math.abs(z + 20) < 15) ||
      (Math.abs(x - 50) < 15 && Math.abs(z + 10) < 15);
    const onAisle =
      (Math.abs(x) < 2.6 && (z < -35 || z > -5)) ||
      (Math.abs(z - 46) < 2.3 && x >= -65 && x <= 9) ||
      Math.abs(z - 12.5) < 2.1;
    if (inCourt || onAisle) return D.floorY + 0.061;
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
 * Precomputed Vector Flow-Field + Spatial Hash Grid Engine for Madinah Live Prayer.
 * Provides:
 *   - 6 sector inflow vector fields (Rawdah/South, West, East, Central, NW Women, NE Women)
 *   - 2 outward dispersal vector fields (EXIT_MALE, EXIT_FEMALE) routing strictly through Nabawi gates
 *   - Doorway & perimeter fence bottleneck density mask for realistic queue throttling
 *   - O(1) spatial hash grid for active walker-to-walker personal-space separation
 */
export class NabawiCrowdFlowFieldSystem {
  /**
   * @param {import('../models3D/masjidNabawi/scene/typesAndContext').NabawiSceneContext} ctx
   */
  constructor(ctx) {
    this.ctx = ctx;
    this.blocked = new Uint8Array(CELL_COUNT);
    this.bottleneckMask = new Float32Array(CELL_COUNT);

    /** @type {Array<{ vx: Float32Array, vz: Float32Array, dist: Float32Array }>} */
    this.inflowFields = [];
    this.exitMaleField = null;
    this.exitFemaleField = null;

    // Spatial hash grid for active dynamic walkers (1.6m cell)
    this.dynCellSize = 1.6;
    this.dynCols = Math.ceil((GRID_COLS * CELL_SIZE) / this.dynCellSize);
    this.dynRows = Math.ceil((GRID_ROWS * CELL_SIZE) / this.dynCellSize);
    this.dynHead = new Int32Array(this.dynCols * this.dynRows).fill(-1);
    this.dynNext = null;

    this._buildNavGrid();
    this._buildAllFields();

    // Load-balancing counters across open exterior perimeter gates
    this._maleGateLoad = new Int32Array(MALE_PERIM_GATES.length);
    this._femaleNwGateLoad = new Int32Array(FEMALE_NW_ZONE0_GATES.length);
    this._femaleNwZone2GateLoad = new Int32Array(FEMALE_NW_ZONE2_GATES.length);
    this._femaleNeGateLoad = new Int32Array(FEMALE_NE_ZONE0_GATES.length);

    // Pre-partition architectural mosque gates matching strict Nabawi gender zones
    this._maleMosqueGates = NABAWI_GATES.filter((g) =>
      g.id === 'bab-al-salam' ||
      g.id === 'bab-abu-bakr' ||
      g.id === 'bab-al-rahmah' ||
      g.id === 'bab-al-hijrah' ||
      g.id === 'bab-al-malik-fahd' ||
      g.id === 'bab-jibril' ||
      g.id === 'bab-al-baqi'
    );
    this._femaleNwMosqueGates = NABAWI_GATES.filter((g) =>
      g.id === 'bab-quba' ||
      g.id === 'bab-al-malik-saud' ||
      g.id === 'bab-umar' ||
      g.id === 'bab-badr'
    );
    this._femaleNeMosqueGates = NABAWI_GATES.filter((g) =>
      g.id === 'bab-uhud' ||
      g.id === 'bab-uthman' ||
      g.id === 'bab-ali' ||
      g.id === 'bab-al-malik-abdulaziz' ||
      g.id === 'bab-bilal' ||
      g.id === 'bab-al-nisa'
    );
  }

  resetGateLoads() {
    this._maleGateLoad.fill(0);
    this._femaleNwGateLoad.fill(0);
    this._femaleNwZone2GateLoad.fill(0);
    this._femaleNeGateLoad.fill(0);
  }

  _worldToCol(x) {
    return clampInt(Math.floor((x - GRID_MIN_X) / CELL_SIZE), 0, GRID_COLS - 1);
  }

  _worldToRow(z) {
    return clampInt(Math.floor((z - GRID_MIN_Z) / CELL_SIZE), 0, GRID_ROWS - 1);
  }

  _colToWorld(c) {
    return GRID_MIN_X + (c + 0.5) * CELL_SIZE;
  }

  _rowToWorld(r) {
    return GRID_MIN_Z + (r + 0.5) * CELL_SIZE;
  }

  _markDisc(wx, wz, rad, val) {
    const cMin = this._worldToCol(wx - rad);
    const cMax = this._worldToCol(wx + rad);
    const rMin = this._worldToRow(wz - rad);
    const rMax = this._worldToRow(wz + rad);
    const rSq = rad * rad;
    for (let r = rMin; r <= rMax; r++) {
      const pz = this._rowToWorld(r);
      const dz = pz - wz;
      const rowOff = r * GRID_COLS;
      for (let c = cMin; c <= cMax; c++) {
        const px = this._colToWorld(c);
        const dx = px - wx;
        if (dx * dx + dz * dz <= rSq) {
          this.blocked[rowOff + c] = val;
        }
      }
    }
  }

  _buildNavGrid() {
    const aabbs = this.ctx.wallAabbs || [];
    const circles = this.ctx.circleCols || [];
    const doorways = this.ctx.nabawiDoorways || [];

    // 1. Rasterize all static AABBs (mosque walls, fence spans, gate pylons, kiosks)
    for (let i = 0; i < aabbs.length; i++) {
      const a = aabbs[i];
      const cMin = this._worldToCol(a.minX - 0.15);
      const cMax = this._worldToCol(a.maxX + 0.15);
      const rMin = this._worldToRow(a.minZ - 0.15);
      const rMax = this._worldToRow(a.maxZ + 0.15);
      for (let r = rMin; r <= rMax; r++) {
        const rowOff = r * GRID_COLS;
        for (let c = cMin; c <= cMax; c++) {
          this.blocked[rowOff + c] = 1;
        }
      }
    }

    // 2. Rasterize large structural circles (wide minaret piers/columns; minor poles handled locally)
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      if (c.r < 0.55) continue;
      this._markDisc(c.x, c.z, c.r + 0.15, 1);
    }

    // 3. Rasterize Hujrah, Mihrab, Minbar, Dikkat al-Aghawat, and keep Al-Baqi' boundary blocked
    for (let r = 0; r < GRID_ROWS; r++) {
      const pz = this._rowToWorld(r);
      const rowOff = r * GRID_COLS;
      for (let c = 0; c < GRID_COLS; c++) {
        const px = this._colToWorld(c);
        if (px >= BAQI_BOUNDS.minX - 6.0) {
          this.blocked[rowOff + c] = 1;
          continue;
        }
        if (px >= 27.0 && px <= 45.0 && pz >= 35.0 && pz <= 53.0) {
          this.blocked[rowOff + c] = 1;
          continue;
        }
        if (px >= 14.4 && px <= 22.2 && pz >= 56.4 && pz <= 62.5) {
          this.blocked[rowOff + c] = 1;
          continue;
        }
        if (px >= 19.8 && px <= 24.6 && pz >= 35.9 && pz <= 41.6) {
          this.blocked[rowOff + c] = 1;
        }
      }
    }

    // 4. Carve open all architectural doorways, mosque gates & outer fence gates + mark softer bottlenecks
    for (let i = 0; i < doorways.length; i++) {
      const p = doorways[i];
      const carveR = Math.max(2.6, p.clearHalfW + 0.35);
      for (let t = -5.5; t <= 5.5; t += 1.25) {
        this._markDisc(p.x + p.nx * t, p.z + p.nz * t, carveR, 0);
      }
      this._markBottleneck(p.x, p.z, Math.max(5.0, p.clearHalfW + 2.0));
    }

    for (let i = 0; i < NABAWI_GATES.length; i++) {
      const g = NABAWI_GATES[i];
      const gx = g.position[0];
      const gz = g.position[2];
      const ix = g.interiorWalkPoint[0];
      const iz = g.interiorWalkPoint[2];
      const dx = ix - gx;
      const dz = iz - gz;
      const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len;
      const uz = dz / len;
      for (let t = -7.0; t <= Math.max(7.0, len + 1.0); t += 1.25) {
        this._markDisc(gx + ux * t, gz + uz * t, 3.1, 0);
      }
      this._markBottleneck(gx, gz, 5.4);
    }

    for (let i = 0; i < NABAWI_PLAZA_PERIMETER_GATES.length; i++) {
      const g = NABAWI_PLAZA_PERIMETER_GATES[i];
      const ux = Math.sin(g.rotY);
      const uz = Math.cos(g.rotY);
      const carveR = Math.max(2.8, g.width * 0.48);
      for (let t = -5.0; t <= 5.0; t += 1.25) {
        this._markDisc(g.x + ux * t, g.z + uz * t, carveR, 0);
      }
      this._markBottleneck(g.x, g.z, 4.8);
    }
  }

  _markBottleneck(wx, wz, rad) {
    const cMin = this._worldToCol(wx - rad);
    const cMax = this._worldToCol(wx + rad);
    const rMin = this._worldToRow(wz - rad);
    const rMax = this._worldToRow(wz + rad);
    const rSq = rad * rad;
    for (let r = rMin; r <= rMax; r++) {
      const pz = this._rowToWorld(r);
      const dz = pz - wz;
      const rowOff = r * GRID_COLS;
      for (let c = cMin; c <= cMax; c++) {
        const px = this._colToWorld(c);
        const dx = px - wx;
        const dSq = dx * dx + dz * dz;
        if (dSq <= rSq) {
          const w = 1.0 - Math.sqrt(dSq) / rad;
          if (w > this.bottleneckMask[rowOff + c]) {
            this.bottleneckMask[rowOff + c] = w;
          }
        }
      }
    }
  }

  /**
   * @param {Array<[number, number]>} seedsXZ
   * @param {'none'|'nw'|'ne'|'all_female'} femaleConstraint
   */
  _computeDijkstraField(seedsXZ, femaleConstraint = 'none') {
    const dist = new Float32Array(CELL_COUNT);
    dist.fill(INF_DIST);
    const heap = new FlatMinHeap(CELL_COUNT * 2);

    for (let s = 0; s < seedsXZ.length; s++) {
      const c = this._worldToCol(seedsXZ[s][0]);
      const r = this._worldToRow(seedsXZ[s][1]);
      const idx = r * GRID_COLS + c;
      if (this.blocked[idx] === 1) {
        let picked = -1;
        for (let k = 0; k < 8; k++) {
          const nc = clampInt(c + DX8[k], 0, GRID_COLS - 1);
          const nr = clampInt(r + DZ8[k], 0, GRID_ROWS - 1);
          const nIdx = nr * GRID_COLS + nc;
          if (this.blocked[nIdx] === 0) {
            picked = nIdx;
            break;
          }
        }
        if (picked >= 0 && dist[picked] > 0) {
          dist[picked] = 0;
          heap.push(picked, 0);
        }
      } else if (dist[idx] > 0) {
        dist[idx] = 0;
        heap.push(idx, 0);
      }
    }

    while (heap.size > 0) {
      const cur = heap.popCell();
      const curD = dist[cur];
      const cr = Math.floor(cur / GRID_COLS);
      const cc = cur - cr * GRID_COLS;

      for (let k = 0; k < 8; k++) {
        const nc = cc + DX8[k];
        const nr = cr + DZ8[k];
        if (nc < 0 || nc >= GRID_COLS || nr < 0 || nr >= GRID_ROWS) continue;
        const nIdx = nr * GRID_COLS + nc;
        if (this.blocked[nIdx] === 1) continue;

        if (k >= 4) {
          if (
            this.blocked[cr * GRID_COLS + nc] === 1 ||
            this.blocked[nr * GRID_COLS + cc] === 1
          ) {
            continue;
          }
        }

        if (femaleConstraint !== 'none') {
          const wx = this._colToWorld(nc);
          const wz = this._rowToWorld(nr);
          if (femaleConstraint === 'nw') {
            if (wx > -18.0 || wz > -15.0) continue;
          } else if (femaleConstraint === 'ne') {
            if (wx < 20.0 || wz > 20.0) continue;
            if (wx < 66.0 && wz > -15.5) continue;
          } else if (femaleConstraint === 'all_female') {
            const inMaleCore =
              (wx > -18.5 && wx < 20.5 && wz > -64.0) ||
              (wz > -15.5 && wx < 66.0) ||
              wz > 20.0;
            if (inMaleCore) continue;
          }
        }

        const nextD = curD + COST8[k] * (1.0 + this.bottleneckMask[nIdx] * 0.14);
        if (nextD < dist[nIdx]) {
          dist[nIdx] = nextD;
          heap.push(nIdx, nextD);
        }
      }
    }

    const vx = new Float32Array(CELL_COUNT);
    const vz = new Float32Array(CELL_COUNT);

    for (let r = 0; r < GRID_ROWS; r++) {
      const rUp = Math.max(0, r - 1);
      const rDn = Math.min(GRID_ROWS - 1, r + 1);
      const rowOff = r * GRID_COLS;
      for (let c = 0; c < GRID_COLS; c++) {
        const idx = rowOff + c;
        if (this.blocked[idx] === 1) {
          let escX = 0;
          let escZ = 0;
          for (let k = 0; k < 8; k++) {
            const nc = clampInt(c + DX8[k], 0, GRID_COLS - 1);
            const nr = clampInt(r + DZ8[k], 0, GRID_ROWS - 1);
            if (this.blocked[nr * GRID_COLS + nc] === 0) {
              escX += DX8[k];
              escZ += DZ8[k];
            }
          }
          const el = Math.hypot(escX, escZ);
          if (el > 1e-4) {
            vx[idx] = escX / el;
            vz[idx] = escZ / el;
          }
          continue;
        }

        const cLt = Math.max(0, c - 1);
        const cRt = Math.min(GRID_COLS - 1, c + 1);

        const dHere = dist[idx];
        const dL = this.blocked[rowOff + cLt] === 1 ? dHere + 1.5 : dist[rowOff + cLt];
        const dR = this.blocked[rowOff + cRt] === 1 ? dHere + 1.5 : dist[rowOff + cRt];
        const dU = this.blocked[rUp * GRID_COLS + c] === 1 ? dHere + 1.5 : dist[rUp * GRID_COLS + c];
        const dD = this.blocked[rDn * GRID_COLS + c] === 1 ? dHere + 1.5 : dist[rDn * GRID_COLS + c];

        let gx = dL - dR;
        let gz = dU - dD;
        let gl = Math.hypot(gx, gz);
        if (gl < 1e-4) {
          let bestD = dHere;
          for (let k = 0; k < 8; k++) {
            const nc = clampInt(c + DX8[k], 0, GRID_COLS - 1);
            const nr = clampInt(r + DZ8[k], 0, GRID_ROWS - 1);
            const nd = dist[nr * GRID_COLS + nc];
            if (nd < bestD) {
              bestD = nd;
              gx = DX8[k];
              gz = DZ8[k];
            }
          }
          gl = Math.hypot(gx, gz);
        }
        if (gl > 1e-4) {
          vx[idx] = gx / gl;
          vz[idx] = gz / gl;
        }
      }
    }

    return { vx, vz, dist };
  }

  _buildAllFields() {
    for (let i = 0; i < INFLOW_TARGETS.length; i++) {
      const constraint = i === 4 ? 'nw' : i === 5 ? 'ne' : 'none';
      this.inflowFields.push(this._computeDijkstraField(INFLOW_TARGETS[i], constraint));
    }

    const maleExitSeeds = MALE_PERIM_GATES.map((g) => [g.outX, g.outZ]);
    this.exitMaleField = this._computeDijkstraField(maleExitSeeds, 'none');

    const femaleExitSeeds = FEMALE_ALL_PERIM_GATES.map((g) => [g.outX, g.outZ]);
    this.exitFemaleField = this._computeDijkstraField(femaleExitSeeds, 'all_female');
  }

  sampleFlow(field, x, z, out) {
    const fx = (x - GRID_MIN_X) / CELL_SIZE - 0.5;
    const fz = (z - GRID_MIN_Z) / CELL_SIZE - 0.5;
    const c0 = clampInt(Math.floor(fx), 0, GRID_COLS - 2);
    const r0 = clampInt(Math.floor(fz), 0, GRID_ROWS - 2);
    const tx = Math.max(0, Math.min(1, fx - c0));
    const tz = Math.max(0, Math.min(1, fz - r0));

    const i00 = r0 * GRID_COLS + c0;
    const i10 = i00 + 1;
    const i01 = i00 + GRID_COLS;
    const i11 = i01 + 1;

    const w00 = (1 - tx) * (1 - tz);
    const w10 = tx * (1 - tz);
    const w01 = (1 - tx) * tz;
    const w11 = tx * tz;

    const vx = field.vx[i00] * w00 + field.vx[i10] * w10 + field.vx[i01] * w01 + field.vx[i11] * w11;
    const vz = field.vz[i00] * w00 + field.vz[i10] * w10 + field.vz[i01] * w01 + field.vz[i11] * w11;
    const len = Math.hypot(vx, vz);
    if (len > 1e-4) {
      out.x = vx / len;
      out.z = vz / len;
    } else {
      out.x = 0;
      out.z = 0;
    }
    const cNear = this._worldToCol(x);
    const rNear = this._worldToRow(z);
    out.bottleneck = this.bottleneckMask[rNear * GRID_COLS + cNear];
  }

  /**
   * Returns Dijkstra cell distance to nearest sink for `(x, z)`. Zero allocations.
   */
  sampleDist(field, x, z) {
    const c = this._worldToCol(x);
    const r = this._worldToRow(z);
    return field.dist[r * GRID_COLS + c];
  }

  /**
   * Checks whether straight segment `(x0, z0) -> (x1, z1)` is free of Nabawi walls,
   * Hujrah/Mihrab/Minbar, Al-Baqi' boundary, and gender-corridor boundaries. Zero allocations.
   */
  hasLineOfSight(x0, z0, x1, z1, femaleConstraint = 'none') {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const dist = Math.hypot(dx, dz);
    if (dist <= 1.2) return true;
    const steps = Math.min(96, Math.ceil(dist / 1.1));
    const inv = 1 / steps;
    for (let i = 1; i < steps; i++) {
      const t = i * inv;
      const px = x0 + dx * t;
      const pz = z0 + dz * t;
      if (femaleConstraint === 'nw' && (px > -18.0 || pz > -15.0)) return false;
      if (femaleConstraint === 'ne' && (px < 20.0 || pz > 20.0 || (px < 66.0 && pz > -15.5))) return false;
      const c = this._worldToCol(px);
      const r = this._worldToRow(pz);
      if (this.blocked[r * GRID_COLS + c] === 1) return false;
    }
    return true;
  }

  /**
   * If desired heading `(dirX, dirZ)` leads into a blocked wall/pillar cell within ~1.6m,
   * picks the closest unobstructed angled slide direction (`out.x`, `out.z`).
   */
  steerAroundGridBlockers(wx, wz, dirX, dirZ, femaleConstraint, out) {
    const lookX = wx + dirX * 1.65;
    const lookZ = wz + dirZ * 1.65;
    const c0 = this._worldToCol(lookX);
    const r0 = this._worldToRow(lookZ);
    const femaleViolated =
      (femaleConstraint === 'nw' && (lookX > -18.0 || lookZ > -15.0)) ||
      (femaleConstraint === 'ne' && (lookX < 20.0 || lookZ > 20.0 || (lookX < 66.0 && lookZ > -15.5)));
    if (this.blocked[r0 * GRID_COLS + c0] === 0 && !femaleViolated) {
      out.x = dirX;
      out.z = dirZ;
      return;
    }
    const baseAng = Math.atan2(dirZ, dirX);
    const probeOffsets = [0.61, -0.61, 1.13, -1.13, 1.66, -1.66, 2.2, -2.2];
    for (let i = 0; i < probeOffsets.length; i++) {
      const ang = baseAng + probeOffsets[i];
      const ax = Math.cos(ang);
      const az = Math.sin(ang);
      const tx = wx + ax * 1.75;
      const tz = wz + az * 1.75;
      if (femaleConstraint === 'nw' && (tx > -18.0 || tz > -15.0)) continue;
      if (femaleConstraint === 'ne' && (tx < 20.0 || tz > 20.0 || (tx < 66.0 && tz > -15.5))) continue;
      const cc = this._worldToCol(tx);
      const rr = this._worldToRow(tz);
      if (this.blocked[rr * GRID_COLS + cc] === 0) {
        out.x = ax;
        out.z = az;
        return;
      }
    }
    out.x = dirX;
    out.z = dirZ;
  }

  /**
   * Returns inflow field index (`0..5` or `-1` for outer-plaza direct gate approach).
   */
  getInflowFieldForSlot(x, z, zone, isFemale) {
    if (zone === 2) return -1;
    if (isFemale) {
      return x < 0 ? 4 : 5;
    }
    if (z >= 24.0) return 0;
    if (x <= -22.0) return 1;
    if (x >= 22.0) return 2;
    return 3;
  }

  _pickOpenPerimeterGate(pool, loads, goalX, goalZ, femaleConstraint, slotIdx) {
    let minLosDist = Infinity;
    let minAnyDist = Infinity;
    for (let i = 0; i < pool.length; i++) {
      const g = pool[i];
      const d = Math.hypot(goalX - g.exitX, goalZ - g.exitZ);
      if (d < minAnyDist) minAnyDist = d;
      if (d < minLosDist && this.hasLineOfSight(g.exitX, g.exitZ, goalX, goalZ, femaleConstraint)) {
        minLosDist = d;
      }
    }

    const requireLos = Number.isFinite(minLosDist);
    const baseDist = requireLos ? minLosDist : minAnyDist;
    const distLimit = baseDist + 48.0;

    let bestIdx = 0;
    let bestScore = Infinity;
    for (let i = 0; i < pool.length; i++) {
      const g = pool[i];
      const d = Math.hypot(goalX - g.exitX, goalZ - g.exitZ);
      const losOk = !requireLos || this.hasLineOfSight(g.exitX, g.exitZ, goalX, goalZ, femaleConstraint);
      if (losOk && d <= distLimit) {
        const jitter = (hash01(slotIdx, 19 + i) - 0.5) * 12.0;
        const score = d + loads[i] * 0.25 + jitter;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
    }

    if (!Number.isFinite(bestScore)) {
      for (let i = 0; i < pool.length; i++) {
        const g = pool[i];
        const d = Math.hypot(goalX - g.exitX, goalZ - g.exitZ);
        if (d < bestScore) {
          bestScore = d;
          bestIdx = i;
        }
      }
    }

    loads[bestIdx]++;
    return pool[bestIdx];
  }

  /**
   * Load-balanced exterior spawn position strictly behind one of the 35 open Nabawi perimeter gates,
   * paired with open-gate entry waypoints (and mosque architectural gate waypoints for Zones 0 & 1).
   */
  pickSpawnPointForSlot(slotIdx, targetX, targetZ, zone, isFemale, out) {
    out.useGateWaypoint = false;
    out.gateX = targetX;
    out.gateZ = targetZ;
    out.entryX = targetX;
    out.entryZ = targetZ;

    const femaleConstraint = !isFemale ? 'none' : targetX < 0 ? 'nw' : 'ne';
    let bestMosqueGate = null;
    let goalX = targetX;
    let goalZ = targetZ;

    if (zone !== 2) {
      const mosqueGates = isFemale
        ? targetX < 0
          ? this._femaleNwMosqueGates
          : this._femaleNeMosqueGates
        : this._maleMosqueGates;

      if (mosqueGates && mosqueGates.length > 0) {
        let bestGScore = Infinity;
        for (let i = 0; i < mosqueGates.length; i++) {
          const mg = mosqueGates[i];
          const ix = mg.interiorWalkPoint[0];
          const iz = mg.interiorWalkPoint[2];
          const dTarg = Math.hypot(targetX - ix, targetZ - iz);
          const losInt = this.hasLineOfSight(ix, iz, targetX, targetZ, femaleConstraint);
          const jitter = (hash01(slotIdx, 13 + i) - 0.5) * 12.0;
          const s = dTarg + (losInt ? 0 : 24.0) + jitter;
          if (s < bestGScore) {
            bestGScore = s;
            bestMosqueGate = mg;
          }
        }
        if (bestMosqueGate) {
          const gx = bestMosqueGate.position[0];
          const gz = bestMosqueGate.position[2];
          const odx = gx - bestMosqueGate.interiorWalkPoint[0];
          const odz = gz - bestMosqueGate.interiorWalkPoint[2];
          const olen = Math.hypot(odx, odz) || 1;
          goalX = gx + (odx / olen) * 4.5;
          goalZ = gz + (odz / olen) * 4.5;
        }
      }
    }

    const perimPool = isFemale
      ? zone === 2
        ? FEMALE_NW_ZONE2_GATES
        : targetX < 0
          ? FEMALE_NW_ZONE0_GATES
          : FEMALE_NE_ZONE0_GATES
      : MALE_PERIM_GATES;
    const perimLoads = isFemale
      ? zone === 2
        ? this._femaleNwZone2GateLoad
        : targetX < 0
          ? this._femaleNwGateLoad
          : this._femaleNeGateLoad
      : this._maleGateLoad;

    const pg = this._pickOpenPerimeterGate(
      perimPool,
      perimLoads,
      goalX,
      goalZ,
      femaleConstraint,
      slotIdx
    );

    // Choose a bollard-free & ramp-free tangent lane offset inside the selected open perimeter gate
    let lx;
    if (pg.hasLaneSplit && hash01(slotIdx, 41) >= 0.5) {
      lx = pg.laneBLo + hash01(slotIdx, 53) * (pg.laneBHi - pg.laneBLo);
    } else {
      lx = pg.laneALo + hash01(slotIdx, 53) * (pg.laneAHi - pg.laneALo);
    }

    const perimGateX = pg.x + pg.tx * lx;
    const perimGateZ = pg.z + pg.tz * lx;
    const outwardDist = 4.6 + hash01(slotIdx, 67) * 3.8;

    out.x = Math.max(GRID_MIN_X + 1.5, Math.min(178.5, perimGateX - pg.nx * outwardDist));
    out.z = Math.max(
      GRID_MIN_Z + 1.5,
      Math.min(GRID_MIN_Z + GRID_ROWS * CELL_SIZE - 1.5, perimGateZ - pg.nz * outwardDist)
    );
    out.perimGateX = perimGateX;
    out.perimGateZ = perimGateZ;
    out.perimNx = pg.nx;
    out.perimNz = pg.nz;
    out.perimExitX = perimGateX + pg.nx * 4.6;
    out.perimExitZ = perimGateZ + pg.nz * 4.6;

    if (bestMosqueGate) {
      out.gateX = bestMosqueGate.position[0];
      out.gateZ = bestMosqueGate.position[2];
      out.entryX = bestMosqueGate.interiorWalkPoint[0];
      out.entryZ = bestMosqueGate.interiorWalkPoint[2];
      out.useGateWaypoint = true;
    }
  }

  rebuildWalkerSpatialGrid(maxPoolSize, poolActive, posX, posZ) {
    if (!this.dynNext || this.dynNext.length < maxPoolSize) {
      this.dynNext = new Int32Array(maxPoolSize);
    }
    this.dynHead.fill(-1);
    const cs = this.dynCellSize;
    const cols = this.dynCols;
    const rows = this.dynRows;
    for (let w = 0; w < maxPoolSize; w++) {
      if (poolActive[w] === 0) continue;
      const cx = clampInt(Math.floor((posX[w] - GRID_MIN_X) / cs), 0, cols - 1);
      const cz = clampInt(Math.floor((posZ[w] - GRID_MIN_Z) / cs), 0, rows - 1);
      const cell = cz * cols + cx;
      this.dynNext[w] = this.dynHead[cell];
      this.dynHead[cell] = w;
    }
  }

  computeNeighborSeparation(w, wx, wz, poolActive, posX, posZ, out) {
    const cs = this.dynCellSize;
    const cols = this.dynCols;
    const rows = this.dynRows;
    const cx = clampInt(Math.floor((wx - GRID_MIN_X) / cs), 0, cols - 1);
    const cz = clampInt(Math.floor((wz - GRID_MIN_Z) / cs), 0, rows - 1);

    let pushX = 0;
    let pushZ = 0;
    let nearCount = 0;
    const minSep = 0.72;
    const minSepSq = minSep * minSep;

    for (let dz = -1; dz <= 1; dz++) {
      const nr = cz + dz;
      if (nr < 0 || nr >= rows) continue;
      const rowOff = nr * cols;
      for (let dx = -1; dx <= 1; dx++) {
        const nc = cx + dx;
        if (nc < 0 || nc >= cols) continue;
        let other = this.dynHead[rowOff + nc];
        let guard = 0;
        while (other >= 0 && guard++ < 14) {
          if (other !== w && poolActive[other] === 1) {
            const ox = wx - posX[other];
            const oz = wz - posZ[other];
            const dSq = ox * ox + oz * oz;
            if (dSq < 1.96) nearCount++;
            if (dSq < minSepSq) {
              if (dSq > 1e-4) {
                const d = Math.sqrt(dSq);
                const strength = (minSep - d) / minSep;
                pushX += (ox / d) * strength;
                pushZ += (oz / d) * strength;
              } else {
                const a = (w * 2.39996) % (Math.PI * 2);
                pushX += Math.cos(a) * 0.5;
                pushZ += Math.sin(a) * 0.5;
              }
            }
          }
          other = this.dynNext[other];
        }
      }
    }

    out.x = pushX;
    out.z = pushZ;
    out.nearCount = nearCount;
  }

  /**
   * Checks if an exiting walker has crossed cleanly outside the Nabawi outer perimeter fence.
   */
  hasClearedOuterExit(x, z, _zone, isFemale) {
    if (isFemale) {
      return x <= -171.5 || x >= 171.5 || z <= -149.5;
    }
    return x <= -171.5 || x >= 171.5 || z >= 137.5 || z <= -149.5;
  }
}
