import * as THREE from 'three';
import type { LightingPreset } from './typesAndPaths';

export interface SurroundingTowersBuildParams {
  own: <T extends { dispose: () => void }>(res: T) => T;
  maxAniso: number;
  foundBaseY: number;
  sidewalkMat: THREE.Material;
  baseGraniteMat: THREE.Material;
  whiteMarbleMat: THREE.Material;
  stoneMat: THREE.Material;
  goldMat: THREE.Material;
  emissiveGoldMat: THREE.Material;
  initialPreset: LightingPreset;
}

export interface SurroundingTowersBuildOutput {
  groups: THREE.Group[];
  applyLighting: (preset: LightingPreset) => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function makeTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
  wrapRepeat = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAniso, 8);
  if (wrapRepeat || repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

/**
 * High-resolution procedural hotel curtain-wall facade with realistic floor spandrels,
 * recessed tinted glass bays, subtle sky sheen in daytime, and varied warm interior room lighting at night.
 */
function createHotelCurtainTexture(
  opts: {
    stoneDay: string;
    stoneNight: string;
    spandrelDay: string;
    spandrelNight: string;
    glassDayTop: string;
    glassDayBot: string;
    glassNightTop: string;
    glassNightBot: string;
    trimDay: string;
    trimNight: string;
    cols: number;
    rows: number;
    seed: number;
    archedTop?: boolean;
    litRatio?: number;
  },
  isNight: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 1024);
  ctx.fillStyle = isNight ? opts.stoneNight : opts.stoneDay;
  ctx.fillRect(0, 0, 512, 1024);

  const rand = seededRand(opts.seed);
  const padX = 14;
  const cellW = (512 - padX * 2) / opts.cols;
  const cellH = 1024 / opts.rows;
  const litChance = opts.litRatio ?? 0.36;

  for (let r = 0; r < opts.rows; r++) {
    const y = r * cellH;
    // Horizontal spandrel slab & belt molding
    ctx.fillStyle = isNight ? opts.spandrelNight : opts.spandrelDay;
    ctx.fillRect(0, y, 512, cellH * 0.25);
    ctx.fillStyle = isNight ? opts.trimNight : opts.trimDay;
    ctx.fillRect(0, y + cellH * 0.22, 512, 2.4);

    const wy = y + cellH * 0.27;
    const wh = cellH * 0.68;

    for (let col = 0; col < opts.cols; col++) {
      const wx = padX + col * cellW + 4.5;
      const ww = cellW - 9;
      const roll = rand();
      const lit = isNight && roll < litChance;

      ctx.save();
      ctx.beginPath();
      if (opts.archedTop) {
        const archR = ww * 0.5;
        ctx.moveTo(wx, wy + wh);
        ctx.lineTo(wx, wy + archR * 0.65);
        ctx.quadraticCurveTo(wx + ww * 0.5, wy - archR * 0.22, wx + ww, wy + archR * 0.65);
        ctx.lineTo(wx + ww, wy + wh);
        ctx.closePath();
      } else {
        ctx.rect(wx, wy, ww, wh);
      }
      ctx.clip();

      if (lit) {
        const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        if (roll < litChance * 0.42) {
          wg.addColorStop(0, '#fff4cf');
          wg.addColorStop(0.6, '#f6cc7a');
          wg.addColorStop(1, '#d99e46');
        } else {
          wg.addColorStop(0, '#fae0a2');
          wg.addColorStop(1, '#b87f35');
        }
        ctx.fillStyle = wg;
        ctx.fillRect(wx, wy, ww, wh);

        // Subtle interior curtain silhouette inside lit suite
        if (roll < litChance * 0.25) {
          ctx.fillStyle = 'rgba(130, 82, 28, 0.28)';
          ctx.fillRect(wx, wy, ww * 0.22, wh);
        }
      } else {
        const gg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        gg.addColorStop(0, isNight ? opts.glassNightTop : opts.glassDayTop);
        gg.addColorStop(1, isNight ? opts.glassNightBot : opts.glassDayBot);
        ctx.fillStyle = gg;
        ctx.fillRect(wx, wy, ww, wh);

        if (!isNight && (r + col) % 3 === 0) {
          ctx.fillStyle = 'rgba(232, 246, 250, 0.19)';
          ctx.beginPath();
          ctx.moveTo(wx, wy + wh * 0.14);
          ctx.lineTo(wx + ww * 0.7, wy);
          ctx.lineTo(wx + ww, wy);
          ctx.lineTo(wx, wy + wh * 0.56);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Fine vertical bronze/anodized mullion bar
      ctx.fillStyle = isNight ? 'rgba(26, 26, 28, 0.72)' : 'rgba(56, 52, 46, 0.42)';
      ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      ctx.restore();

      // Subtle stone window frame highlight
      ctx.strokeStyle = isNight ? 'rgba(155, 132, 92, 0.35)' : 'rgba(165, 145, 114, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(wx, wy, ww, wh);
    }
  }
  return makeTex(c, maxAniso, 1, 1, true);
}

/**
 * High-resolution Islamic arched Mashrabiya / gallery facade texture (for podiums & sky loggias)
 */
function createIslamicArcadePanelTexture(
  stoneDay: string,
  stoneNight: string,
  goldHex: string,
  bays: number,
  rows: number,
  seed: number,
  isNight: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  ctx.fillStyle = isNight ? stoneNight : stoneDay;
  ctx.fillRect(0, 0, 1024, 512);

  const rand = seededRand(seed);
  const cw = 1024 / bays;
  const rh = 512 / rows;

  for (let row = 0; row < rows; row++) {
    const ry = row * rh;
    // Horizontal belt frieze
    ctx.fillStyle = isNight ? '#3c3228' : '#d5c1a0';
    ctx.fillRect(0, ry, 1024, rh * 0.12);
    ctx.fillStyle = goldHex;
    ctx.fillRect(0, ry + rh * 0.1, 1024, 3);

    const ay = ry + rh * 0.17;
    const ah = rh * 0.78;
    for (let i = 0; i < bays; i++) {
      const cx = i * cw + cw * 0.5;
      const aw = cw * 0.68;
      const ax = cx - aw * 0.5;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ax, ay + ah);
      ctx.lineTo(ax, ay + ah * 0.42);
      ctx.bezierCurveTo(ax, ay + ah * 0.15, cx - aw * 0.18, ay + 4, cx, ay);
      ctx.bezierCurveTo(cx + aw * 0.18, ay + 4, ax + aw, ay + ah * 0.15, ax + aw, ay + ah * 0.42);
      ctx.lineTo(ax + aw, ay + ah);
      ctx.closePath();

      const grad = ctx.createLinearGradient(cx, ay, cx, ay + ah);
      if (isNight) {
        const bright = rand() < 0.72;
        grad.addColorStop(0, bright ? '#ffe6a3' : '#3d3730');
        grad.addColorStop(0.6, bright ? '#e0a952' : '#2b2621');
        grad.addColorStop(1, bright ? '#966628' : '#1b1815');
      } else {
        grad.addColorStop(0, '#2a3d42');
        grad.addColorStop(0.55, '#3b575d');
        grad.addColorStop(1, '#1d2b2e');
      }
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = goldHex;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Inner lattice tracery bars
      ctx.strokeStyle = isNight ? 'rgba(85, 55, 22, 0.55)' : 'rgba(220, 200, 165, 0.4)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, ay + ah * 0.16);
      ctx.lineTo(cx, ay + ah);
      ctx.moveTo(ax, ay + ah * 0.56);
      ctx.lineTo(ax + aw, ay + ah * 0.56);
      ctx.stroke();
      ctx.restore();
    }
  }
  return makeTex(c, maxAniso, 1, 1, true);
}

/**
 * Authentic Dar Al Tawhid Intercontinental facade texture:
 * Warm sandy rose-beige precast limestone framing deep sky-blue reflective windows by day
 * and iconic cyan-teal glowing glass + amber suite highlights by night.
 */
function createDarAlTawhidFacadeTexture(
  opts: {
    cols: number;
    rows: number;
    seed: number;
    archedRows?: number[];
    curtainCols?: number[];
    repeatX?: number;
    repeatY?: number;
  },
  isNight: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 1024);
  ctx.fillStyle = isNight ? '#5f4934' : '#e2ccb4';
  ctx.fillRect(0, 0, 512, 1024);

  const rand = seededRand(opts.seed);
  const padX = 12;
  const cellW = (512 - padX * 2) / opts.cols;
  const cellH = 1024 / opts.rows;
  const archedSet = new Set(opts.archedRows ?? []);
  const curtainSet = new Set(opts.curtainCols ?? []);

  for (let r = 0; r < opts.rows; r++) {
    const y = r * cellH;
    const isArched = archedSet.has(r);

    // Horizontal sandy stone spandrel beam + shadow reveal
    ctx.fillStyle = isNight ? '#533f2c' : '#d5bda2';
    ctx.fillRect(0, y, 512, cellH * 0.24);
    ctx.fillStyle = isNight ? '#7a5d40' : '#edd9c3';
    ctx.fillRect(0, y, 512, 2.2);
    ctx.fillStyle = isNight ? 'rgba(28, 19, 12, 0.55)' : 'rgba(130, 105, 82, 0.36)';
    ctx.fillRect(0, y + cellH * 0.22, 512, 2.5);

    const wy = y + cellH * 0.26;
    const wh = cellH * 0.7;

    for (let col = 0; col < opts.cols; col++) {
      const isCurtain = curtainSet.has(col);
      const wx = padX + col * cellW + (isCurtain ? 2 : 5.5);
      const ww = cellW - (isCurtain ? 4 : 11);
      const roll = rand();

      ctx.save();
      ctx.beginPath();
      if (isArched) {
        const archR = ww * 0.5;
        ctx.moveTo(wx, wy + wh);
        ctx.lineTo(wx, wy + archR * 0.72);
        ctx.bezierCurveTo(wx, wy + archR * 0.16, wx + ww * 0.32, wy, wx + ww * 0.5, wy);
        ctx.bezierCurveTo(wx + ww * 0.68, wy, wx + ww, wy + archR * 0.16, wx + ww, wy + archR * 0.72);
        ctx.lineTo(wx + ww, wy + wh);
        ctx.closePath();
      } else {
        ctx.rect(wx, wy, ww, wh);
      }
      ctx.clip();

      if (isNight) {
        if (roll < 0.16 && !isCurtain) {
          // Warm golden interior suite glow
          const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          wg.addColorStop(0, '#ffe8a8');
          wg.addColorStop(0.65, '#f0b65c');
          wg.addColorStop(1, '#ba7e32');
          ctx.fillStyle = wg;
        } else {
          // Signature Dar Al Tawhid cyan-teal night glass sheen
          const cg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
          const bright = roll > 0.55 || isCurtain;
          cg.addColorStop(0, bright ? '#148692' : '#0c606c');
          cg.addColorStop(0.55, bright ? '#0d6a76' : '#094b56');
          cg.addColorStop(1, '#063640');
          ctx.fillStyle = cg;
        }
        ctx.fillRect(wx, wy, ww, wh);
      } else {
        // Crisp reflective sky-blue curtain glass in daytime
        const gg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        gg.addColorStop(0, isCurtain ? '#3f86b2' : '#4a8eb8');
        gg.addColorStop(0.5, '#316e96');
        gg.addColorStop(1, '#204f70');
        ctx.fillStyle = gg;
        ctx.fillRect(wx, wy, ww, wh);

        if ((r + col) % 2 === 0 || isCurtain) {
          ctx.fillStyle = 'rgba(218, 240, 255, 0.24)';
          ctx.beginPath();
          ctx.moveTo(wx, wy + wh * 0.15);
          ctx.lineTo(wx + ww * 0.75, wy);
          ctx.lineTo(wx + ww, wy);
          ctx.lineTo(wx, wy + wh * 0.62);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Fine vertical aluminum mullion & horizontal transom
      ctx.fillStyle = isNight ? 'rgba(18, 28, 32, 0.68)' : 'rgba(42, 62, 76, 0.45)';
      ctx.fillRect(wx + ww * 0.5 - 0.8, wy, 1.6, wh);
      if (isCurtain) {
        ctx.fillRect(wx, wy + wh * 0.5, ww, 1.8);
      }
      ctx.restore();

      // Recessed stone reveal around window frame
      ctx.strokeStyle = isNight ? 'rgba(164, 128, 84, 0.48)' : 'rgba(145, 118, 92, 0.52)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(wx, wy, ww, wh);
    }
  }
  return makeTex(c, maxAniso, opts.repeatX ?? 1, opts.repeatY ?? 1, true);
}

/**
 * Carved sandy-limestone facade frieze bearing raised bronze-gold hotel signage
 */
function createDarAlTawhidSignTexture(
  label: string,
  isNight: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 160);
  const bg = ctx.createLinearGradient(0, 0, 0, 160);
  if (isNight) {
    bg.addColorStop(0, '#6a5138');
    bg.addColorStop(1, '#4c3926');
  } else {
    bg.addColorStop(0, '#ead8c3');
    bg.addColorStop(1, '#d3bc9f');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 160);

  ctx.strokeStyle = isNight ? '#cfa34a' : '#b78b38';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 1008, 144);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 46px "Noto Kufi Arabic", "Cairo", "Amiri", Arial, sans-serif';
  if (isNight) {
    ctx.shadowColor = '#ffd573';
    ctx.shadowBlur = 12;
  }
  ctx.fillStyle = isNight ? '#ffe39a' : '#8b6622';
  ctx.fillText(label, 512, 82);
  ctx.restore();

  return makeTex(c, maxAniso, 1, 1, false);
}

/**
 * Jabal Omar Towers facade texture:
 * Cream-ivory travertine piers & floor spandrels framing vivid sapphire-blue glass
 * with arched upper-crown bays and twilight/night interior warmth.
 */
function createJabalOmarTowerTexture(
  opts: { cols: number; rows: number; seed: number; archedTopRow?: boolean },
  isNight: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 1024);
  ctx.fillStyle = isNight ? '#75624e' : '#e8dcc9';
  ctx.fillRect(0, 0, 512, 1024);

  const rand = seededRand(opts.seed);
  const padX = 14;
  const cellW = (512 - padX * 2) / opts.cols;
  const cellH = 1024 / opts.rows;

  for (let r = 0; r < opts.rows; r++) {
    const y = r * cellH;
    const isArched = Boolean(opts.archedTopRow && r === 0);

    // Horizontal cream-travertine spandrel band with recessed dark reveal
    ctx.fillStyle = isNight ? '#635241' : '#dcd0bc';
    ctx.fillRect(0, y, 512, cellH * 0.23);
    ctx.fillStyle = isNight ? '#8a745c' : '#f2e8d8';
    ctx.fillRect(0, y, 512, 2.2);
    ctx.fillStyle = isNight ? 'rgba(20, 16, 12, 0.48)' : 'rgba(115, 102, 86, 0.34)';
    ctx.fillRect(0, y + cellH * 0.21, 512, 2.5);

    const wy = y + cellH * 0.25;
    const wh = cellH * 0.72;

    for (let col = 0; col < opts.cols; col++) {
      const wx = padX + col * cellW + 5;
      const ww = cellW - 10;
      const roll = rand();

      ctx.save();
      ctx.beginPath();
      if (isArched) {
        const archR = ww * 0.5;
        ctx.moveTo(wx, wy + wh);
        ctx.lineTo(wx, wy + archR * 0.72);
        ctx.bezierCurveTo(wx, wy + archR * 0.14, wx + ww * 0.3, wy, wx + ww * 0.5, wy);
        ctx.bezierCurveTo(wx + ww * 0.7, wy, wx + ww, wy + archR * 0.14, wx + ww, wy + archR * 0.72);
        ctx.lineTo(wx + ww, wy + wh);
        ctx.closePath();
      } else {
        ctx.rect(wx, wy, ww, wh);
      }
      ctx.clip();

      if (isNight) {
        if (roll < 0.22) {
          const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          wg.addColorStop(0, '#ffe4a2');
          wg.addColorStop(0.65, '#e8ac54');
          wg.addColorStop(1, '#a6702b');
          ctx.fillStyle = wg;
        } else {
          // Deep twilight sapphire reflective glass
          const cg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
          cg.addColorStop(0, roll > 0.55 ? '#1e4b82' : '#153763');
          cg.addColorStop(1, '#0b1e38');
          ctx.fillStyle = cg;
        }
        ctx.fillRect(wx, wy, ww, wh);
      } else {
        // Vivid daytime sapphire-cobalt glass
        const gg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        gg.addColorStop(0, '#3a74ad');
        gg.addColorStop(0.5, '#255688');
        gg.addColorStop(1, '#193b61');
        ctx.fillStyle = gg;
        ctx.fillRect(wx, wy, ww, wh);

        if ((r + col) % 2 === 0) {
          ctx.fillStyle = 'rgba(220, 238, 255, 0.26)';
          ctx.beginPath();
          ctx.moveTo(wx, wy + wh * 0.14);
          ctx.lineTo(wx + ww * 0.78, wy);
          ctx.lineTo(wx + ww, wy);
          ctx.lineTo(wx, wy + wh * 0.58);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Fine vertical curtain mullion
      ctx.fillStyle = isNight ? 'rgba(18, 22, 32, 0.65)' : 'rgba(38, 52, 68, 0.44)';
      ctx.fillRect(wx + ww * 0.5 - 0.8, wy, 1.6, wh);
      ctx.restore();

      ctx.strokeStyle = isNight ? 'rgba(160, 134, 102, 0.42)' : 'rgba(155, 142, 124, 0.46)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(wx, wy, ww, wh);
    }
  }
  return makeTex(c, maxAniso, 1, 1, true);
}

/**
 * Souk Al-Khalil podium vertical ribbon glass + carved stone Mashrabiya rosette panels
 */
function createJabalOmarPodiumTexture(
  bays: number,
  isNight: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  ctx.fillStyle = isNight ? '#705d49' : '#e6dac6';
  ctx.fillRect(0, 0, 1024, 512);

  const cw = 1024 / bays;
  for (let i = 0; i < bays; i++) {
    const x = i * cw;
    // Tall sapphire curtain-glass slot
    const gx = x + cw * 0.14;
    const gw = cw * 0.44;
    const gg = ctx.createLinearGradient(gx, 24, gx + gw, 488);
    if (isNight) {
      gg.addColorStop(0, '#1c4d8a');
      gg.addColorStop(0.55, '#14396b');
      gg.addColorStop(1, '#265c96');
    } else {
      gg.addColorStop(0, '#3e7bb5');
      gg.addColorStop(0.6, '#26588a');
      gg.addColorStop(1, '#1a3e63');
    }
    ctx.fillStyle = gg;
    ctx.fillRect(gx, 24, gw, 464);

    // Transoms inside podium glass bay
    ctx.fillStyle = isNight ? 'rgba(20, 26, 38, 0.65)' : 'rgba(42, 58, 76, 0.48)';
    for (let t = 1; t < 4; t++) {
      ctx.fillRect(gx, 24 + (464 * t) / 4, gw, 4);
    }

    // Carved geometric Mashrabiya stone rosette strip beside glass slot
    const rx = x + cw * 0.65;
    const rw = cw * 0.26;
    ctx.fillStyle = isNight ? '#584838' : '#d5c7b2';
    ctx.fillRect(rx, 40, rw, 432);
    ctx.strokeStyle = isNight ? '#967c5e' : '#b5a48e';
    ctx.lineWidth = 2;
    for (let row = 0; row < 6; row++) {
      const ry = 54 + row * 68;
      ctx.strokeRect(rx + 4, ry, rw - 8, 52);
      ctx.beginPath();
      ctx.moveTo(rx + 4, ry);
      ctx.lineTo(rx + rw - 4, ry + 52);
      ctx.moveTo(rx + rw - 4, ry);
      ctx.lineTo(rx + 4, ry + 52);
      ctx.stroke();
    }
  }
  return makeTex(c, maxAniso, 1, 1, true);
}

/**
 * Glowing Hijazi diagonal diamond-trellis gallery frieze along Jabal Omar lower podium
 */
function createJabalOmarLatticeTexture(
  isNight: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 192);
  ctx.fillStyle = isNight ? '#243c5e' : '#2c5378';
  ctx.fillRect(0, 0, 1024, 192);

  if (isNight) {
    const bg = ctx.createLinearGradient(0, 0, 0, 192);
    bg.addColorStop(0, '#fff0c2');
    bg.addColorStop(0.55, '#e8bc6a');
    bg.addColorStop(1, '#314f75');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 192);
  }

  ctx.strokeStyle = isNight ? '#fff8e2' : '#efe6d5';
  ctx.lineWidth = 7;
  const step = 64;
  for (let x = -192; x < 1216; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 192, 192);
    ctx.moveTo(x + 192, 0);
    ctx.lineTo(x, 192);
    ctx.stroke();
  }
  ctx.strokeStyle = isNight ? '#d6b265' : '#cfc2ae';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 1014, 182);
  return makeTex(c, maxAniso, 2, 1, true);
}

/**
 * Traditional carved Hijazi wooden Rawashin / Mashrabiya lattice box texture
 */
function createRoshanWoodTexture(
  isNight: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = isNight ? '#5c361c' : '#6c4224';
  ctx.fillRect(0, 0, 256, 512);

  // Horizontal wooden framing rails
  ctx.fillStyle = isNight ? '#7c4c29' : '#85532f';
  [0, 124, 248, 376, 496].forEach((y) => {
    ctx.fillRect(0, y, 256, 16);
  });

  // Recessed carved Mashrabiya lattice window bays (glowing warmly inside at dusk/night)
  for (let r = 0; r < 3; r++) {
    const wy = 24 + r * 158;
    const wh = 120;
    for (let col = 0; col < 3; col++) {
      const wx = 16 + col * 78;
      const ww = 68;
      ctx.fillStyle = isNight ? '#f0ac4a' : '#2a180c';
      ctx.fillRect(wx, wy, ww, wh);

      // Dense wooden lattice cross-bars
      ctx.fillStyle = isNight ? '#4d2b15' : '#57331a';
      for (let gx = wx + 10; gx < wx + ww; gx += 12) {
        ctx.fillRect(gx, wy, 4, wh);
      }
      for (let gy = wy + 12; gy < wy + wh; gy += 14) {
        ctx.fillRect(wx, gy, ww, 4);
      }
    }
  }
  return makeTex(c, maxAniso, 1, 1, false);
}

/**
 * Extrudes an authentic 3D pointed Islamic arch spandrel panel (square outer frame with hollow pointed arch opening).
 */
function createPointedArchSpandrelGeometry(
  bayW: number,
  bayH: number,
  archW: number,
  springY: number,
  apexY: number,
  depth: number
): THREE.ExtrudeGeometry {
  const hw = bayW * 0.5;
  const ahw = archW * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw, bayH);
  shape.lineTo(hw, bayH);
  shape.lineTo(hw, 0);
  shape.lineTo(ahw, 0);
  shape.lineTo(ahw, springY);
  shape.bezierCurveTo(
    ahw,
    springY + (apexY - springY) * 0.52,
    ahw * 0.34,
    apexY - 0.12,
    0,
    apexY
  );
  shape.bezierCurveTo(
    -ahw * 0.34,
    apexY - 0.12,
    -ahw,
    springY + (apexY - springY) * 0.52,
    -ahw,
    springY
  );
  shape.lineTo(-ahw, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 1,
    curveSegments: 12,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/**
 * Builds a chamfered rectangular box geometry (octagonal corner cut in XZ) for monumental tower shafts.
 */
function createChamferedBoxGeometry(
  w: number,
  h: number,
  d: number,
  chamfer: number,
  floorTileH = 46
): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const c = Math.min(chamfer, hw * 0.38, hd * 0.38);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + c, -hd);
  shape.lineTo(hw - c, -hd);
  shape.lineTo(hw, -hd + c);
  shape.lineTo(hw, hd - c);
  shape.lineTo(hw - c, hd);
  shape.lineTo(-hw + c, hd);
  shape.lineTo(-hw, hd - c);
  shape.lineTo(-hw, -hd + c);
  shape.closePath();

  const rawGeo = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: false,
  });
  // Extrude runs along +Z; rotate so height runs along +Y (y in [0..h])
  rawGeo.rotateX(-Math.PI / 2);

  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
  if (rawGeo.index) rawGeo.dispose();

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const cVec = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const norm = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    cVec.fromBufferAttribute(pos, i + 2);
    ab.subVectors(b, a);
    ac.subVectors(cVec, a);
    norm.crossVectors(ab, ac).normalize();

    const absY = Math.abs(norm.y);
    const absX = Math.abs(norm.x);
    const absZ = Math.abs(norm.z);

    if (absY > 0.7) {
      // Top & bottom caps sample solid stone frame border
      for (let k = 0; k < 3; k++) {
        uv.setXY(i + k, 0.012, 0.012);
      }
      continue;
    }

    const isZFace = absZ > 0.9;
    const isXFace = absX > 0.9;
    if (!isZFace && !isXFace) {
      // 45-degree chamfer facets render as solid stone corner piers
      for (let k = 0; k < 3; k++) {
        uv.setXY(i + k, 0.012, 0.012);
      }
      continue;
    }

    const span = isZFace ? w : d;
    const tx = -norm.z;
    const tz = norm.x;
    for (let k = 0; k < 3; k++) {
      const vx = pos.getX(i + k);
      const vy = pos.getY(i + k);
      const vz = pos.getZ(i + k);
      const proj = vx * tx + vz * tz;
      const u = proj / span + 0.5;
      const v = vy / floorTileH;
      uv.setXY(i + k, u, v);
    }
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function buildSurroundingMakkahTowers(
  params: SurroundingTowersBuildParams
): SurroundingTowersBuildOutput {
  const {
    own,
    maxAniso,
    foundBaseY,
    sidewalkMat,
    baseGraniteMat,
    whiteMarbleMat,
    goldMat,
    emissiveGoldMat,
    initialPreset,
  } = params;

  const groups: THREE.Group[] = [];
  const lightingUpdaters: Array<(preset: LightingPreset) => void> = [];

  const addBox = (
    parent: THREE.Group,
    w: number,
    h: number,
    d: number,
    x: number,
    bottomY: number,
    z: number,
    mat: THREE.Material
  ): THREE.Mesh => {
    const m = new THREE.Mesh(own(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, bottomY + h * 0.5, z);
    parent.add(m);
    return m;
  };

  /** Creates a pair of day/night textures + a MeshStandardMaterial whose map & emissive glow update per lighting preset */
  const createAnimatedFacadeMaterial = (
    dayTex: THREE.CanvasTexture,
    nightTex: THREE.CanvasTexture,
    opts: {
      roughness: number;
      metalness: number;
      emissiveHex: number;
      nightEmissive: number;
      sunsetEmissive: number;
    }
  ): THREE.MeshStandardMaterial => {
    own(dayTex);
    own(nightTex);
    const mat = own(
      new THREE.MeshStandardMaterial({
        map: dayTex,
        roughness: opts.roughness,
        metalness: opts.metalness,
      })
    );
    lightingUpdaters.push((preset) => {
      const isNight = preset === 'night';
      const isSunset = preset === 'sunset';
      mat.map = isNight ? nightTex : dayTex;
      mat.emissiveMap = isNight ? nightTex : null;
      mat.emissive.setHex(isNight || isSunset ? opts.emissiveHex : 0x000000);
      mat.emissiveIntensity = isNight
        ? opts.nightEmissive
        : isSunset
          ? opts.sunsetEmissive
          : 0;
      mat.needsUpdate = true;
    });
    return mat;
  };

  // Shared Architectural Glass & Glow Materials (responsive to Day/Sunset/Night)
  const warmLobbyGlassMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x3b484c,
      roughness: 0.14,
      metalness: 0.45,
      emissive: new THREE.Color(0xffcf77),
      emissiveIntensity: 0.25,
    })
  );
  const darkSmokedGlassMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x1a2730,
      roughness: 0.1,
      metalness: 0.68,
      emissive: new THREE.Color(0x28404d),
      emissiveIntensity: 0.18,
    })
  );
  const amberLanternGlowMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      roughness: 0.22,
      metalness: 0.15,
      emissive: new THREE.Color(0xffcb66),
      emissiveIntensity: 0.45,
    })
  );


  lightingUpdaters.push((preset) => {
    const isNight = preset === 'night';
    const isSunset = preset === 'sunset';
    warmLobbyGlassMat.color.setHex(isNight ? 0x9b7c46 : isSunset ? 0x5c5244 : 0x344348);
    warmLobbyGlassMat.emissive.setHex(isNight ? 0xffd27d : isSunset ? 0xe5a454 : 0x18252a);
    warmLobbyGlassMat.emissiveIntensity = isNight ? 1.15 : isSunset ? 0.55 : 0.14;

    darkSmokedGlassMat.color.setHex(isNight ? 0x182834 : 0x1d2b34);
    darkSmokedGlassMat.emissive.setHex(isNight ? 0x3f6478 : isSunset ? 0x2c4252 : 0x101c22);
    darkSmokedGlassMat.emissiveIntensity = isNight ? 0.52 : isSunset ? 0.28 : 0.12;

    amberLanternGlowMat.emissiveIntensity = isNight ? 1.65 : isSunset ? 0.85 : 0.3;
  });

  /** Helper to stamp instanced perimeter stone/marble balusters around a rectangular terrace roof */
  const addRooftopBalustrade = (
    parent: THREE.Group,
    cx: number,
    baseY: number,
    cz: number,
    w: number,
    d: number,
    postH: number,
    postMat: THREE.Material,
    railMat: THREE.Material
  ) => {
    const hw = w * 0.5 - 0.35;
    const hd = d * 0.5 - 0.35;
    // Top handrail 4 sides
    addBox(parent, w, 0.28, 0.42, cx, baseY + postH, cz - hd, railMat);
    addBox(parent, w, 0.28, 0.42, cx, baseY + postH, cz + hd, railMat);
    addBox(parent, 0.42, 0.28, d, cx - hw, baseY + postH, cz, railMat);
    addBox(parent, 0.42, 0.28, d, cx + hw, baseY + postH, cz, railMat);

    // Instanced posts
    const pitch = 1.6;
    const nx = Math.max(2, Math.floor(w / pitch));
    const nz = Math.max(2, Math.floor(d / pitch));
    const total = nx * 2 + nz * 2;
    const postGeo = own(new THREE.BoxGeometry(0.28, postH, 0.28));
    const inst = new THREE.InstancedMesh(postGeo, postMat, total);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(1, 1, 1);
    let idx = 0;
    const py = baseY + postH * 0.5;
    for (let i = 0; i < nx; i++) {
      const px = cx - hw + (2 * hw * i) / Math.max(1, nx - 1);
      m.compose(new THREE.Vector3(px, py, cz - hd), q, s);
      inst.setMatrixAt(idx++, m);
      m.compose(new THREE.Vector3(px, py, cz + hd), q, s);
      inst.setMatrixAt(idx++, m);
    }
    for (let j = 0; j < nz; j++) {
      const pz = cz - hd + (2 * hd * j) / Math.max(1, nz - 1);
      m.compose(new THREE.Vector3(cx - hw, py, pz), q, s);
      inst.setMatrixAt(idx++, m);
      m.compose(new THREE.Vector3(cx + hw, py, pz), q, s);
      inst.setMatrixAt(idx++, m);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    parent.add(inst);
  };

  /** Helper to place a real 3D Islamic pointed-arch colonnade along X or Z face */
  const addPointedArchColonnade = (
    parent: THREE.Group,
    opts: {
      axis: 'x' | 'z';
      fixedCoord: number;
      startCoord: number;
      endCoord: number;
      baseY: number;
      colHeight: number;
      bays: number;
      facingSign: 1 | -1;
      pierMat: THREE.Material;
      spandrelMat: THREE.Material;
      glassMat: THREE.Material;
      trimMat: THREE.Material;
      pierThickness?: number;
      colDepth?: number;
    }
  ) => {
    const span = opts.endCoord - opts.startCoord;
    const bayW = span / opts.bays;
    const archW = bayW * 0.72;
    const pierW = opts.pierThickness ?? Math.max(0.85, bayW * 0.22);
    const colD = opts.colDepth ?? 1.2;
    const spandrelGeo = own(
      createPointedArchSpandrelGeometry(
        bayW,
        opts.colHeight,
        archW,
        opts.colHeight * 0.52,
        opts.colHeight * 0.84,
        0.55
      )
    );
    const glassGeo = own(new THREE.BoxGeometry(bayW * 0.84, opts.colHeight * 0.86, 0.35));
    const pierGeo = own(new THREE.BoxGeometry(pierW, opts.colHeight + 0.3, colD));
    const capGeo = own(new THREE.BoxGeometry(pierW + 0.35, 0.55, colD + 0.35));

    for (let i = 0; i <= opts.bays; i++) {
      const c = opts.startCoord + i * bayW;
      const pier = new THREE.Mesh(pierGeo, opts.pierMat);
      const cap = new THREE.Mesh(capGeo, opts.trimMat);
      if (opts.axis === 'x') {
        pier.position.set(c, opts.baseY + (opts.colHeight + 0.3) * 0.5, opts.fixedCoord);
        cap.position.set(c, opts.baseY + opts.colHeight * 0.52, opts.fixedCoord);
      } else {
        pier.rotation.y = Math.PI / 2;
        cap.rotation.y = Math.PI / 2;
        pier.position.set(opts.fixedCoord, opts.baseY + (opts.colHeight + 0.3) * 0.5, c);
        cap.position.set(opts.fixedCoord, opts.baseY + opts.colHeight * 0.52, c);
      }
      parent.add(pier, cap);

      if (i < opts.bays) {
        const mid = c + bayW * 0.5;
        const spandrel = new THREE.Mesh(spandrelGeo, opts.spandrelMat);
        const glass = new THREE.Mesh(glassGeo, opts.glassMat);
        if (opts.axis === 'x') {
          spandrel.position.set(mid, opts.baseY, opts.fixedCoord + opts.facingSign * 0.14);
          glass.position.set(
            mid,
            opts.baseY + opts.colHeight * 0.43,
            opts.fixedCoord - opts.facingSign * 0.38
          );
        } else {
          spandrel.rotation.y = Math.PI / 2;
          glass.rotation.y = Math.PI / 2;
          spandrel.position.set(opts.fixedCoord + opts.facingSign * 0.14, opts.baseY, mid);
          glass.position.set(
            opts.fixedCoord - opts.facingSign * 0.38,
            opts.baseY + opts.colHeight * 0.43,
            mid
          );
        }
        parent.add(spandrel, glass);
      }
    }
  };

  // =========================================================================
  // 2. فندق دار التوحيد إنتركونتيننتال (Dar Al Tawhid — West Row 1: x=-160, z=4, peak=66)
  //    Authentic flat-crowned sandy limestone + sky-blue/cyan-teal curtain-wall
  //    monumental hotel preserved identically facing King Fahd (79) & Umrah (62)
  // =========================================================================
  const tawhidGroup = new THREE.Group();
  tawhidGroup.name = 'dar-al-tawhid';
  const twX = -160;
  const twZ = 4;

  const tawhidSandStoneMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xe3ccb4,
      roughness: 0.56,
      metalness: 0.05,
    })
  );
  const tawhidTrimStoneMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xeddcc8,
      roughness: 0.48,
      metalness: 0.06,
    })
  );
  const tawhidCurtainGlassMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x35749d,
      roughness: 0.14,
      metalness: 0.58,
      emissive: new THREE.Color(0x0b5f6c),
      emissiveIntensity: 0.14,
    })
  );
  const tawhidShopDarkMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x162229,
      roughness: 0.35,
      metalness: 0.25,
      emissive: new THREE.Color(0xf6c46d),
      emissiveIntensity: 0.12,
    })
  );
  const tawhidCorbelGlowMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x2f5e4e,
      roughness: 0.3,
      metalness: 0.15,
      emissive: new THREE.Color(0x34d399),
      emissiveIntensity: 0.12,
    })
  );

  // Main upper wing facade texture (11 stories, top 2 rows arched!)
  const tawhidWingFacadeMat = createAnimatedFacadeMaterial(
    createDarAlTawhidFacadeTexture(
      { cols: 6, rows: 11, seed: 3102, archedRows: [0, 1], curtainCols: [] },
      false,
      maxAniso
    ),
    createDarAlTawhidFacadeTexture(
      { cols: 6, rows: 11, seed: 3102, archedRows: [0, 1], curtainCols: [] },
      true,
      maxAniso
    ),
    { roughness: 0.4, metalness: 0.18, emissiveHex: 0x80e8ef, nightEmissive: 0.64, sunsetEmissive: 0.18 }
  );

  // Stepped recessed inner bays with tall cyan-blue glass slots + arched window headers
  const tawhidRecessedBayMat = createAnimatedFacadeMaterial(
    createDarAlTawhidFacadeTexture(
      { cols: 4, rows: 11, seed: 3209, archedRows: [0, 1, 4], curtainCols: [1, 2] },
      false,
      maxAniso
    ),
    createDarAlTawhidFacadeTexture(
      { cols: 4, rows: 11, seed: 3209, archedRows: [0, 1, 4], curtainCols: [1, 2] },
      true,
      maxAniso
    ),
    { roughness: 0.32, metalness: 0.28, emissiveHex: 0x72e6ee, nightEmissive: 0.72, sunsetEmissive: 0.22 }
  );

  // Mezzanine small twin-arch gallery strip above ground arcade
  const tawhidMezzMat = createAnimatedFacadeMaterial(
    createIslamicArcadePanelTexture('#e2ccb4', '#5c4632', '#cfa34e', 14, 1, 3141, false, maxAniso),
    createIslamicArcadePanelTexture('#e2ccb4', '#5c4632', '#cfa34e', 14, 1, 3141, true, maxAniso),
    { roughness: 0.44, metalness: 0.15, emissiveHex: 0x45d6d6, nightEmissive: 0.56, sunsetEmissive: 0.18 }
  );

  // Bilingual carved stone signage entablature panels
  const tawhidSignArMat = createAnimatedFacadeMaterial(
    createDarAlTawhidSignTexture('دار التوحيد إنتركونتيننتال', false, maxAniso),
    createDarAlTawhidSignTexture('دار التوحيد إنتركونتيننتال', true, maxAniso),
    { roughness: 0.38, metalness: 0.22, emissiveHex: 0xffd578, nightEmissive: 0.68, sunsetEmissive: 0.25 }
  );
  const tawhidSignEnMat = createAnimatedFacadeMaterial(
    createDarAlTawhidSignTexture('DAR AL TAWHID INTERCONTINENTAL', false, maxAniso),
    createDarAlTawhidSignTexture('DAR AL TAWHID INTERCONTINENTAL', true, maxAniso),
    { roughness: 0.38, metalness: 0.22, emissiveHex: 0xffd578, nightEmissive: 0.68, sunsetEmissive: 0.25 }
  );

  lightingUpdaters.push((preset) => {
    const isNight = preset === 'night';
    const isSunset = preset === 'sunset';
    tawhidSandStoneMat.color.setHex(isNight ? 0x80654a : isSunset ? 0xddb99a : 0xe3ccb4);
    tawhidTrimStoneMat.color.setHex(isNight ? 0x99795a : isSunset ? 0xe6c7a8 : 0xeddcc8);
    tawhidCurtainGlassMat.color.setHex(isNight ? 0x0d7c8a : isSunset ? 0x2c6688 : 0x35749d);
    tawhidCurtainGlassMat.emissive.setHex(isNight ? 0x1096a6 : isSunset ? 0x1c4a64 : 0x0b4b5c);
    tawhidCurtainGlassMat.emissiveIntensity = isNight ? 0.85 : isSunset ? 0.32 : 0.14;
    tawhidShopDarkMat.emissiveIntensity = isNight ? 0.72 : isSunset ? 0.32 : 0.08;
    tawhidCorbelGlowMat.emissiveIntensity = isNight ? 1.05 : isSunset ? 0.36 : 0.08;
  });

  // --- (3.1) Plaza Sidewalk & Dark Granite Plinth ---
  addBox(tawhidGroup, 38.0, 1.8, 70.0, twX, foundBaseY, twZ, sidewalkMat);
  addBox(tawhidGroup, 35.6, 3.8, 67.6, twX, foundBaseY + 0.4, twZ, baseGraniteMat);

  // --- (3.2) Main Monumental Building Mass (y = 2.4 .. 60.4m, depth=31.6m, length=66.4m) ---
  // Core sandy-limestone structural block with recessed inner facade plane
  addBox(tawhidGroup, 31.4, 58.0, 66.2, twX, 2.4, twZ, tawhidWingFacadeMat);
  // Ground & mezzanine masonry backing
  addBox(tawhidGroup, 32.2, 13.8, 66.8, twX, 2.4, twZ, tawhidSandStoneMat);

  // Side (+Z South & -Z North) subtle projecting corner bays creating the stepped silhouette seen at night
  [-1, 1].forEach((sz) => {
    addBox(tawhidGroup, 10.5, 44.6, 1.0, twX - 9.5, 15.8, twZ + sz * 33.1, tawhidWingFacadeMat);
    addBox(tawhidGroup, 10.5, 44.6, 1.0, twX + 9.5, 15.8, twZ + sz * 33.1, tawhidWingFacadeMat);
    // Corner vertical limestone edge piers
    addBox(tawhidGroup, 2.2, 58.2, 2.2, twX + 15.4, 2.4, twZ + sz * 32.5, tawhidTrimStoneMat);
    addBox(tawhidGroup, 2.2, 58.2, 2.2, twX - 15.4, 2.4, twZ + sz * 32.5, tawhidTrimStoneMat);
  });

  // --- (3.3) Haram-Facing (+X) Stepped Multi-Plane Upper Facade Bays (y = 16.0 .. 60.4m) ---
  // Notice the iconic Dar Al Tawhid staggered planes:
  //   - Outer corner wings (South: twZ+21..33, North: twZ-33..-21) project forward
  //   - Inner wings (South: twZ+5.8..21, North: twZ-21..-4.6) step in two tiers with recessed cyan-blue glass bays
  //   - Central vertical reflective blue glass seam (z = twZ + 4.4, width 2.2m) rising unbroken up to roof cornice!
  //   - Monumental Entrance Portal Bay (z = twZ - 0.6, width 9.2m)
  const bayFrontX = twX + 15.7;

  // South (+Z) & North (-Z) Outer Wings projecting proud
  addBox(tawhidGroup, 1.4, 44.4, 12.2, bayFrontX + 0.55, 16.0, twZ + 27.0, tawhidWingFacadeMat);
  addBox(tawhidGroup, 1.4, 44.4, 12.2, bayFrontX + 0.55, 16.0, twZ - 27.0, tawhidWingFacadeMat);

  // Inner Lower Wings (y = 16.0 .. 31.2m) stepping slightly proud above the mezzanine signage
  addBox(tawhidGroup, 1.2, 15.0, 15.2, bayFrontX + 0.45, 16.0, twZ + 13.4, tawhidWingFacadeMat);
  addBox(tawhidGroup, 1.2, 15.0, 15.2, bayFrontX + 0.45, 16.0, twZ - 12.4, tawhidWingFacadeMat);

  // Inner Mid & Upper Stepped Recessed Bays (y = 31.2 .. 60.4m) featuring tall cyan-blue glass alcoves & arched crowns
  addBox(tawhidGroup, 0.85, 29.2, 15.0, bayFrontX + 0.25, 31.2, twZ + 13.4, tawhidRecessedBayMat);
  addBox(tawhidGroup, 0.85, 29.2, 15.0, bayFrontX + 0.25, 31.2, twZ - 12.4, tawhidRecessedBayMat);

  // Continuous Central Vertical Reflective Sky-Blue / Night Cyan-Teal Curtain-Glass Seam (y = 16.0 .. 60.4m)
  addBox(tawhidGroup, 0.9, 44.4, 2.2, bayFrontX + 0.35, 16.0, twZ + 4.8, tawhidCurtainGlassMat);
  addBox(tawhidGroup, 0.6, 44.4, 0.42, bayFrontX + 0.72, 16.0, twZ + 3.65, tawhidTrimStoneMat);
  addBox(tawhidGroup, 0.6, 44.4, 0.42, bayFrontX + 0.72, 16.0, twZ + 5.95, tawhidTrimStoneMat);

  // Horizontal Mid-Wing Stepped Cornice Belts & Arched Transition Friezes (y ≈ 31.0m & y ≈ 46.2m)
  addBox(tawhidGroup, 1.8, 0.95, 15.6, bayFrontX + 0.65, 30.8, twZ + 13.4, tawhidTrimStoneMat);
  addBox(tawhidGroup, 1.8, 0.95, 15.6, bayFrontX + 0.65, 30.8, twZ - 12.4, tawhidTrimStoneMat);
  addBox(tawhidGroup, 33.4, 0.9, 67.6, twX, 46.0, twZ, tawhidTrimStoneMat);

  // Rhythmic Full-Height Vertical Sandy-Limestone Pilasters across Haram-Facing (+X) Facade
  [-32.5, -26.8, -21.0, -15.6, -10.2, -5.0, 6.2, 11.4, 16.6, 21.8, 27.2, 32.5].forEach((oz) => {
    const pilW = Math.abs(oz) > 20.5 ? 1.4 : 0.95;
    const pilX = Math.abs(oz) > 20.5 ? bayFrontX + 1.1 : bayFrontX + 0.72;
    addBox(tawhidGroup, pilW, 44.6, 1.05, pilX, 16.0, twZ + oz, tawhidTrimStoneMat);
  });

  // --- (3.4) Ground-Floor Grand Pointed-Arch Colonnade & Mezzanine Small Twin-Arch Gallery ---
  // Shopfront / lobby backing behind ground arcade (with subtle warm storefront band)
  addBox(tawhidGroup, 0.4, 10.6, 65.2, twX + 15.9, 2.4, twZ, tawhidShopDarkMat);
  addBox(tawhidGroup, 0.45, 3.2, 65.2, twX + 16.0, 2.4, twZ, warmLobbyGlassMat);

  // Haram-Facing (+X) Ground Pointed-Arch Colonnade (6 South arches + 5 North arches flanking the Giant Portal!)
  addPointedArchColonnade(tawhidGroup, {
    axis: 'z',
    fixedCoord: twX + 16.85,
    startCoord: twZ + 5.6,
    endCoord: twZ + 33.0,
    baseY: 2.4,
    colHeight: 9.6,
    bays: 6,
    facingSign: 1,
    pierMat: tawhidSandStoneMat,
    spandrelMat: tawhidSandStoneMat,
    glassMat: tawhidShopDarkMat,
    trimMat: tawhidTrimStoneMat,
    pierThickness: 1.05,
    colDepth: 1.25,
  });
  addPointedArchColonnade(tawhidGroup, {
    axis: 'z',
    fixedCoord: twX + 16.85,
    startCoord: twZ - 33.0,
    endCoord: twZ - 5.2,
    baseY: 2.4,
    colHeight: 9.6,
    bays: 6,
    facingSign: 1,
    pierMat: tawhidSandStoneMat,
    spandrelMat: tawhidSandStoneMat,
    glassMat: tawhidShopDarkMat,
    trimMat: tawhidTrimStoneMat,
    pierThickness: 1.05,
    colDepth: 1.25,
  });

  // Wrapping Ground-Floor Pointed-Arch Colonnades along South (+Z) and North (-Z) Side Facades!
  [-1, 1].forEach((sz) => {
    addBox(tawhidGroup, 31.6, 10.2, 0.4, twX + 0.2, 2.4, twZ + sz * 32.9, tawhidShopDarkMat);
    addPointedArchColonnade(tawhidGroup, {
      axis: 'x',
      fixedCoord: twZ + sz * 33.4,
      startCoord: twX - 15.8,
      endCoord: twX + 16.2,
      baseY: 2.4,
      colHeight: 9.6,
      bays: 6,
      facingSign: sz > 0 ? 1 : -1,
      pierMat: tawhidSandStoneMat,
      spandrelMat: tawhidSandStoneMat,
      glassMat: tawhidShopDarkMat,
      trimMat: tawhidTrimStoneMat,
      pierThickness: 0.95,
      colDepth: 1.15,
    });
  });

  // Mezzanine Small Twin-Arch Gallery (y = 12.1 .. 15.7m) wrapping +X, +Z, -Z
  addBox(tawhidGroup, 34.4, 0.75, 68.0, twX + 0.4, 11.9, twZ, tawhidTrimStoneMat);
  addBox(tawhidGroup, 1.0, 3.3, 27.6, twX + 16.65, 12.6, twZ + 19.2, tawhidMezzMat);
  addBox(tawhidGroup, 1.0, 3.3, 27.6, twX + 16.65, 12.6, twZ - 19.2, tawhidMezzMat);
  addBox(tawhidGroup, 32.0, 3.3, 0.65, twX, 12.6, twZ + 33.2, tawhidMezzMat);
  addBox(tawhidGroup, 32.0, 3.3, 0.65, twX, 12.6, twZ - 33.2, tawhidMezzMat);

  // Projecting Hotel Signage Cornice Frieze (y = 15.6 .. 17.5m)
  addBox(tawhidGroup, 34.8, 0.7, 68.4, twX + 0.5, 15.7, twZ, tawhidTrimStoneMat);
  const signGeo = own(new THREE.PlaneGeometry(16.0, 1.65));
  const signAr = new THREE.Mesh(signGeo, tawhidSignArMat);
  signAr.position.set(twX + 17.94, 16.25, twZ + 15.6);
  signAr.rotation.y = Math.PI * 0.5;
  const signEn = new THREE.Mesh(signGeo, tawhidSignEnMat);
  signEn.position.set(twX + 17.94, 16.25, twZ - 15.2);
  signEn.rotation.y = Math.PI * 0.5;
  tawhidGroup.add(signAr, signEn);

  // --- (3.5) Monumental Double-Height Entrance Portal & Upper Giant Arched Window ---
  const portalZ = twZ - 0.5;
  const portalW = 8.8;
  // Recessed masonry backing & upper facade bays above portal crown (y = 30.8 .. 60.4m)
  addBox(tawhidGroup, 1.4, 28.4, portalW, twX + 16.3, 2.4, portalZ, tawhidSandStoneMat);
  addBox(tawhidGroup, 2.4, 29.6, portalW, twX + 16.1, 30.8, portalZ, tawhidWingFacadeMat);
  [-4.1, 4.1].forEach((pz) => {
    addBox(tawhidGroup, 2.1, 28.4, 0.85, twX + 17.5, 2.4, portalZ + pz, tawhidTrimStoneMat);
  });
  // Giant ground entrance pointed archway opening (y = 2.4 .. 13.8m)
  const portSpandrelGeo = own(
    createPointedArchSpandrelGeometry(portalW, 11.8, 6.2, 6.4, 10.6, 1.3)
  );
  const portSpandrel = new THREE.Mesh(portSpandrelGeo, tawhidTrimStoneMat);
  portSpandrel.rotation.y = Math.PI / 2;
  portSpandrel.position.set(twX + 18.0, 2.4, portalZ);
  const portLobby = new THREE.Mesh(
    own(new THREE.BoxGeometry(0.45, 11.2, 6.4)),
    warmLobbyGlassMat
  );
  portLobby.position.set(twX + 17.25, 8.0, portalZ);
  // Giant 2nd-story recessed pointed-arch sky-blue glass window above entrance (y = 15.6 .. 28.4m)
  const portUpperSpandrelGeo = own(
    createPointedArchSpandrelGeometry(portalW, 13.2, 5.4, 7.6, 11.8, 1.2)
  );
  const portUpperSpandrel = new THREE.Mesh(portUpperSpandrelGeo, tawhidTrimStoneMat);
  portUpperSpandrel.rotation.y = Math.PI / 2;
  portUpperSpandrel.position.set(twX + 18.0, 15.6, portalZ);
  const portUpperGlass = new THREE.Mesh(
    own(new THREE.BoxGeometry(0.45, 12.2, 5.6)),
    tawhidCurtainGlassMat
  );
  portUpperGlass.position.set(twX + 17.28, 21.7, portalZ);
  tawhidGroup.add(portSpandrel, portLobby, portUpperSpandrel, portUpperGlass);

  // Projecting Cantilevered Portal Crown Cornice + 7 Muqarnas Corbel Brackets (y = 28.8 .. 30.8m)
  addBox(tawhidGroup, 2.8, 1.15, portalW + 1.2, twX + 17.4, 29.4, portalZ, tawhidTrimStoneMat);
  addBox(tawhidGroup, 3.0, 0.35, portalW + 1.4, twX + 17.45, 30.55, portalZ, goldMat);
  for (let ci = -3; ci <= 3; ci++) {
    addBox(tawhidGroup, 0.9, 1.15, 0.65, twX + 18.3, 28.4, portalZ + ci * 1.15, tawhidTrimStoneMat);
  }

  // --- (3.6) Monumental Flat Corbeled Crown Cornice & Recessed Clerestory Penthouse (y = 60.4 .. 66.0m) ---
  // Main projecting cornice entablature wrapping all 4 sides
  addBox(tawhidGroup, 34.4, 1.1, 68.4, twX + 0.4, 60.4, twZ, tawhidSandStoneMat);
  addBox(tawhidGroup, 35.6, 1.35, 69.6, twX + 0.4, 61.5, twZ, tawhidTrimStoneMat);
  addBox(tawhidGroup, 36.0, 0.4, 70.0, twX + 0.4, 62.85, twZ, goldMat);

  // Subtle perimeter uplight soffit strip tucked under the corbel overhang (creates iconic night crown glow!)
  addBox(tawhidGroup, 34.8, 0.28, 68.8, twX + 0.4, 60.15, twZ, tawhidCorbelGlowMat);

  // Instanced 3D Corbel Dentil Brackets along all 4 upper eaves (+X, -X, +Z, -Z)
  const dentilGeo = own(new THREE.BoxGeometry(0.75, 1.15, 0.75));
  const dentilPositions: THREE.Vector3[] = [];
  for (let i = 0; i <= 34; i++) {
    const dz = twZ - 33.4 + (66.8 * i) / 34;
    dentilPositions.push(new THREE.Vector3(twX + 17.85, 60.85, dz));
    dentilPositions.push(new THREE.Vector3(twX - 17.05, 60.85, dz));
  }
  for (let j = 0; j <= 16; j++) {
    const dx = twX - 16.0 + (32.8 * j) / 16;
    dentilPositions.push(new THREE.Vector3(dx, 60.85, twZ + 34.25));
    dentilPositions.push(new THREE.Vector3(dx, 60.85, twZ - 34.25));
  }
  const dentilInst = new THREE.InstancedMesh(dentilGeo, tawhidTrimStoneMat, dentilPositions.length);
  const dmTw = new THREE.Matrix4();
  const dqTw = new THREE.Quaternion();
  const dsTw = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < dentilPositions.length; i++) {
    dmTw.compose(dentilPositions[i], dqTw, dsTw);
    dentilInst.setMatrixAt(i, dmTw);
  }
  dentilInst.instanceMatrix.needsUpdate = true;
  dentilInst.computeBoundingSphere();
  tawhidGroup.add(dentilInst);

  // Flat-Topped Recessed Penthouse Clerestory Band (y = 62.8 .. 65.8m, peak ≈ 66m — NO sloped roof or dome!)
  addBox(tawhidGroup, 31.6, 2.7, 65.2, twX, 62.9, twZ, tawhidSandStoneMat);
  addBox(tawhidGroup, 32.4, 0.55, 66.0, twX, 65.6, twZ, tawhidTrimStoneMat);
  addBox(tawhidGroup, 26.0, 1.2, 54.0, twX, 65.6, twZ, tawhidShopDarkMat);
  // Rhythmic horizontal clerestory louver openings along the top attic strip (visible in night & day photos)
  const atticGlowGeo = own(new THREE.BoxGeometry(0.45, 0.95, 1.8));
  for (let ai = -10; ai <= 10; ai++) {
    const az = twZ + ai * 2.85;
    const mE = new THREE.Mesh(atticGlowGeo, amberLanternGlowMat);
    mE.position.set(twX + 15.9, 64.25, az);
    const mW = new THREE.Mesh(atticGlowGeo, amberLanternGlowMat);
    mW.position.set(twX - 15.9, 64.25, az);
    tawhidGroup.add(mE, mW);
  }
  groups.push(tawhidGroup);

  // =========================================================================
  // 3. أبراج جبل عمر — الصف الثاني خلف دار التوحيد
  //    (Conrad, Hyatt Regency, Jumeirah, Address Skybridge, Marriott)
  //    x = -230, z = 24, front = 106.5m, rear twin Address = 152.5m
  // =========================================================================
  const jabalGroup = new THREE.Group();
  jabalGroup.name = 'jabal-omar';
  const joCenterX = -230;
  const joZ = 24;

  const jabalShaftMat = createAnimatedFacadeMaterial(
    createJabalOmarTowerTexture({ cols: 5, rows: 14, seed: 4103, archedTopRow: true }, false, maxAniso),
    createJabalOmarTowerTexture({ cols: 5, rows: 14, seed: 4103, archedTopRow: true }, true, maxAniso),
    { roughness: 0.34, metalness: 0.26, emissiveHex: 0xffe4b3, nightEmissive: 0.56, sunsetEmissive: 0.16 }
  );
  const jabalSideWallMat = createAnimatedFacadeMaterial(
    createJabalOmarTowerTexture({ cols: 5, rows: 14, seed: 4177, archedTopRow: false }, false, maxAniso),
    createJabalOmarTowerTexture({ cols: 5, rows: 14, seed: 4177, archedTopRow: false }, true, maxAniso),
    { roughness: 0.36, metalness: 0.24, emissiveHex: 0xffe4b3, nightEmissive: 0.52, sunsetEmissive: 0.14 }
  );
  const jabalRearShaftMat = createAnimatedFacadeMaterial(
    createJabalOmarTowerTexture({ cols: 5, rows: 22, seed: 4231, archedTopRow: true }, false, maxAniso),
    createJabalOmarTowerTexture({ cols: 5, rows: 22, seed: 4231, archedTopRow: true }, true, maxAniso),
    { roughness: 0.34, metalness: 0.26, emissiveHex: 0xffe4b3, nightEmissive: 0.58, sunsetEmissive: 0.17 }
  );
  const jabalRearSideWallMat = createAnimatedFacadeMaterial(
    createJabalOmarTowerTexture({ cols: 5, rows: 22, seed: 4289, archedTopRow: false }, false, maxAniso),
    createJabalOmarTowerTexture({ cols: 5, rows: 22, seed: 4289, archedTopRow: false }, true, maxAniso),
    { roughness: 0.36, metalness: 0.24, emissiveHex: 0xffe4b3, nightEmissive: 0.54, sunsetEmissive: 0.15 }
  );
  const jabalPodiumMat = createAnimatedFacadeMaterial(
    createJabalOmarPodiumTexture(12, false, maxAniso),
    createJabalOmarPodiumTexture(12, true, maxAniso),
    { roughness: 0.42, metalness: 0.22, emissiveHex: 0x8cc8ff, nightEmissive: 0.54, sunsetEmissive: 0.18 }
  );
  const jabalLatticeMat = createAnimatedFacadeMaterial(
    createJabalOmarLatticeTexture(false, maxAniso),
    createJabalOmarLatticeTexture(true, maxAniso),
    { roughness: 0.35, metalness: 0.15, emissiveHex: 0xffe49e, nightEmissive: 0.92, sunsetEmissive: 0.36 }
  );
  const jabalRoshanMat = createAnimatedFacadeMaterial(
    createRoshanWoodTexture(false, maxAniso),
    createRoshanWoodTexture(true, maxAniso),
    { roughness: 0.58, metalness: 0.08, emissiveHex: 0xffb84d, nightEmissive: 0.72, sunsetEmissive: 0.26 }
  );

  const jabalCreamStoneMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xe8dcc9,
      roughness: 0.54,
      metalness: 0.06,
    })
  );
  const jabalTrimStoneMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xf1e7d6,
      roughness: 0.48,
      metalness: 0.08,
    })
  );
  const jabalCrownGlowMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xf5e5c4,
      roughness: 0.3,
      metalness: 0.12,
      emissive: new THREE.Color(0xffd782),
      emissiveIntensity: 0.16,
    })
  );

  lightingUpdaters.push((preset) => {
    const isNight = preset === 'night';
    const isSunset = preset === 'sunset';
    jabalCreamStoneMat.color.setHex(isNight ? 0x8f7c66 : isSunset ? 0xdfc4a6 : 0xe8dcc9);
    jabalTrimStoneMat.color.setHex(isNight ? 0xa38e75 : isSunset ? 0xe8d0b5 : 0xf1e7d6);
    jabalCrownGlowMat.emissiveIntensity = isNight ? 1.18 : isSunset ? 0.48 : 0.12;
  });

  // --- (3.1) Expanded Souk Al-Khalil Multi-Story Podium (x ∈ [-266 .. -194], z ∈ [-56 .. +104]) ---
  addBox(jabalGroup, 72.0, 1.8, 160.0, joCenterX, foundBaseY, joZ, sidewalkMat);
  addBox(jabalGroup, 69.6, 4.0, 157.6, joCenterX, foundBaseY + 0.4, joZ, baseGraniteMat);
  // Lower ground arcade & glowing diamond-trellis mezzanine band (y = 2.4 .. 12.2m)
  addBox(jabalGroup, 68.0, 9.8, 156.0, joCenterX, 2.4, joZ, jabalCreamStoneMat);
  addBox(jabalGroup, 0.6, 6.4, 152.0, joCenterX + 33.8, 2.4, joZ, warmLobbyGlassMat);
  addPointedArchColonnade(jabalGroup, {
    axis: 'z',
    fixedCoord: joCenterX + 34.35,
    startCoord: joZ - 75.5,
    endCoord: joZ + 75.5,
    baseY: 2.4,
    colHeight: 6.4,
    bays: 24,
    facingSign: 1,
    pierMat: jabalCreamStoneMat,
    spandrelMat: jabalCreamStoneMat,
    glassMat: warmLobbyGlassMat,
    trimMat: jabalTrimStoneMat,
    pierThickness: 0.95,
    colDepth: 1.15,
  });
  // Glowing Hijazi diagonal diamond-trellis gallery truss band across street front (y = 8.9 .. 12.0m)
  addBox(jabalGroup, 1.0, 3.1, 148.0, joCenterX + 34.1, 8.9, joZ, jabalLatticeMat);
  addBox(jabalGroup, 69.4, 0.75, 157.2, joCenterX + 0.3, 12.0, joZ, jabalTrimStoneMat);

  // Upper podium commercial gallery (y = 12.75 .. 24.45m) with vertical sapphire slits & Mashrabiya rosettes
  addBox(jabalGroup, 68.0, 11.7, 156.0, joCenterX, 12.75, joZ, jabalPodiumMat);
  [-1, 1].forEach((sz) => {
    addBox(jabalGroup, 56.0, 11.7, 0.6, joCenterX + 4.0, 12.75, joZ + sz * 78.1, jabalPodiumMat);
  });
  // Stepped podium sky-terrace attic & parapet (y = 24.4 .. 29.0m)
  addBox(jabalGroup, 69.4, 1.2, 157.4, joCenterX + 0.3, 24.4, joZ, jabalTrimStoneMat);
  addBox(jabalGroup, 65.6, 2.7, 153.4, joCenterX - 1.2, 25.6, joZ, jabalCreamStoneMat);
  addBox(jabalGroup, 66.6, 0.75, 154.4, joCenterX - 1.2, 28.25, joZ, jabalTrimStoneMat);
  addRooftopBalustrade(jabalGroup, joCenterX - 1.2, 29.0, joZ, 65.6, 153.4, 1.0, jabalCreamStoneMat, jabalTrimStoneMat);

  // Monumental Multi-Story Corner & Central Hijazi Wooden Rawashin Bay Windows on Podium East Front
  [joZ + 76.5, joZ + 25.5, joZ - 25.5, joZ - 76.5].forEach((rz, idx) => {
    const isCorner = idx === 0 || idx === 3;
    const rw = isCorner ? 3.2 : 2.5;
    const rh = isCorner ? 16.0 : 10.2;
    const ry = isCorner ? 6.2 : 12.6;
    addBox(jabalGroup, rw, rh, rw, joCenterX + 34.4, ry, rz, jabalRoshanMat);
    addBox(jabalGroup, rw + 0.4, 0.5, rw + 0.4, joCenterX + 34.4, ry + rh, rz, jabalTrimStoneMat);
    addBox(jabalGroup, rw * 0.72, 0.8, rw * 0.72, joCenterX + 34.3, ry - 0.8, rz, jabalRoshanMat);
  });

  // --- (3.2) Helper: Builds an authentic Jabal Omar Tower with Clean Curtain Grid, Symmetric Rawashin & Lit Crown ---
  const buildJabalOmarTower = (
    tx: number,
    tz: number,
    w: number, // depth along X
    d: number, // width along Z
    baseY: number,
    shaftH: number,
    isRearSoaring = false
  ) => {
    const tower = new THREE.Group();
    tower.position.set(tx, baseY, tz);

    const frontMat = isRearSoaring ? jabalRearShaftMat : jabalShaftMat;
    const sideMat = isRearSoaring ? jabalRearSideWallMat : jabalSideWallMat;

    addBox(tower, w, shaftH, d, 0, 0, 0, frontMat);
    addBox(tower, w - 3.2, shaftH, d + 0.45, 0, 0, 0, sideMat);

    const cornerSignsJO: Array<[number, number]> = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    cornerSignsJO.forEach(([sx, sz]) => {
      addBox(tower, 2.5, shaftH + 0.5, 2.5, sx * (w * 0.5 - 1.0), 0, sz * (d * 0.5 - 1.0), jabalCreamStoneMat);
    });

    [-0.295, 0.295].forEach((zf) => {
      addBox(tower, w + 0.85, shaftH, 1.05, 0, 0, d * zf, jabalTrimStoneMat);
    });
    [-0.295, 0.295].forEach((xf) => {
      addBox(tower, 1.05, shaftH, d + 0.8, w * xf, 0, 0, jabalTrimStoneMat);
    });

    [shaftH * 0.34, shaftH * 0.68].forEach((by) => {
      addBox(tower, w + 1.05, 0.78, d + 1.05, 0, by, 0, jabalTrimStoneMat);
    });

    const roshanH = isRearSoaring ? 8.2 : 6.6;
    const roshanSpecs: Array<{ x: number; y: number; z: number; bw: number; bh: number; bd: number }> = [
      { x: w * 0.5 + 0.52, y: shaftH * 0.46, z: -d * 0.19, bw: 1.25, bh: roshanH, bd: 2.05 },
      { x: w * 0.5 + 0.52, y: shaftH * 0.46, z: d * 0.19, bw: 1.25, bh: roshanH, bd: 2.05 },
      { x: w * 0.5 + 0.52, y: shaftH * 0.74, z: -d * 0.19, bw: 1.25, bh: roshanH, bd: 2.05 },
      { x: w * 0.5 + 0.52, y: shaftH * 0.74, z: d * 0.19, bw: 1.25, bh: roshanH, bd: 2.05 },
      { x: w * 0.18, y: shaftH * 0.5, z: d * 0.5 + 0.52, bw: 2.05, bh: roshanH, bd: 1.25 },
      { x: -w * 0.18, y: shaftH * 0.5, z: d * 0.5 + 0.52, bw: 2.05, bh: roshanH, bd: 1.25 },
      { x: w * 0.18, y: shaftH * 0.5, z: -d * 0.5 - 0.52, bw: 2.05, bh: roshanH, bd: 1.25 },
      { x: -w * 0.18, y: shaftH * 0.5, z: -d * 0.5 - 0.52, bw: 2.05, bh: roshanH, bd: 1.25 },
    ];
    roshanSpecs.forEach((r) => {
      addBox(tower, r.bw, r.bh, r.bd, r.x, r.y, r.z, jabalRoshanMat);
      addBox(tower, r.bw + 0.22, 0.34, r.bd + 0.22, r.x, r.y + r.bh, r.z, jabalTrimStoneMat);
      addBox(tower, r.bw * 0.72, 0.6, r.bd * 0.72, r.x, r.y - 0.6, r.z, jabalRoshanMat);
    });

    const crownY = shaftH;
    const crownScale = isRearSoaring ? 1.2 : 1.0;
    addBox(tower, w + 1.35, 1.15 * crownScale, d + 1.35, 0, crownY, 0, jabalTrimStoneMat);
    addBox(tower, w + 1.5, 0.48 * crownScale, d + 1.5, 0, crownY + 1.15 * crownScale, 0, jabalCrownGlowMat);
    addBox(tower, w + 0.75, 3.8 * crownScale, d + 0.75, 0, crownY + 1.63 * crownScale, 0, jabalCreamStoneMat);
    addBox(tower, w + 1.65, 1.35 * crownScale, d + 1.65, 0, crownY + 5.43 * crownScale, 0, jabalTrimStoneMat);
    addBox(tower, w + 1.85, 0.48 * crownScale, d + 1.85, 0, crownY + 6.78 * crownScale, 0, jabalCrownGlowMat);
    addBox(tower, w + 2.2, 1.3 * crownScale, d + 2.2, 0, crownY + 7.26 * crownScale, 0, jabalTrimStoneMat);
    addBox(tower, w - 1.8, 1.0 * crownScale, d - 1.8, 0, crownY + 8.56 * crownScale, 0, jabalCreamStoneMat);

    jabalGroup.add(tower);
  };

  // --- (3.3) 6 Equal-Height Front-Row Towers (Conrad, Hyatt Regency, Jumeirah, Marriott) ---
  const towerBaseY = 29.0;
  const frontPitchZ = 25.4;
  for (let i = 0; i < 6; i++) {
    const tz = joZ + (2.5 - i) * frontPitchZ;
    buildJabalOmarTower(joCenterX + 21.5, tz, 21.0, 16.4, towerBaseY, 68.0, false);
  }

  // --- (3.4) 2 Soaring Rear Twin High-Rises + Iconic Address Skybridge (جسر فندق العنوان) ---
  const rearX = joCenterX - 16.5;
  buildJabalOmarTower(rearX, joZ + 24.5, 24.0, 22.0, towerBaseY, 112.0, true);
  buildJabalOmarTower(rearX, joZ - 24.5, 24.0, 22.0, towerBaseY, 112.0, true);

  // Elevated Address Jabal Omar Skybridge linking the twin rear towers (y = 112 .. 123.5m)
  addBox(jabalGroup, 19.6, 1.6, 27.6, rearX, 112.0, joZ, jabalCreamStoneMat);
  addBox(jabalGroup, 20.2, 0.5, 27.8, rearX, 111.5, joZ, jabalCrownGlowMat);
  addBox(jabalGroup, 18.4, 8.2, 27.4, rearX, 113.6, joZ, jabalPodiumMat);
  addBox(jabalGroup, 19.8, 1.4, 27.8, rearX, 121.8, joZ, jabalTrimStoneMat);
  addBox(jabalGroup, 20.4, 0.45, 28.0, rearX, 123.2, joZ, jabalCrownGlowMat);
  groups.push(jabalGroup);

  // =========================================================================
  // 4. أبراج الصفوة (Al-Safwah Towers — SE Ajyad: x=120, z=194, peak=120)
  //    Authentic 2-row 5-tower complex facing -Z (King Abdulaziz Gate & Bab Ajyad):
  //    Front Row: Tower 1 (W), Royale Orchid (Center), Al-Ghufran (E)
  //    Rear Row:  Royal Dar Al Eiman (W), Tower 3 (E), internally linked via podium & transfer gallery
  //    Unified sandy stone-beige facade with deep dark smoked glazing & stepped flat parapets
  // =========================================================================
  const safwahGroup = new THREE.Group();
  safwahGroup.name = 'al-safwah';
  const sfX = 0;
  const sfZ = 0;
  const sfPodH = 20;

  const safwahShaftMat = createAnimatedFacadeMaterial(
    createHotelCurtainTexture(
      {
        stoneDay: '#dfd0b4',
        stoneNight: '#625442',
        spandrelDay: '#cbb896',
        spandrelNight: '#4f4334',
        glassDayTop: '#242220',
        glassDayBot: '#141311',
        glassNightTop: '#161513',
        glassNightBot: '#0d0c0b',
        trimDay: '#b8a07a',
        trimNight: '#7a684d',
        cols: 6,
        rows: 16,
        seed: 5104,
        archedTop: false,
        litRatio: 0.34,
      },
      false,
      maxAniso
    ),
    createHotelCurtainTexture(
      {
        stoneDay: '#dfd0b4',
        stoneNight: '#625442',
        spandrelDay: '#cbb896',
        spandrelNight: '#4f4334',
        glassDayTop: '#242220',
        glassDayBot: '#141311',
        glassNightTop: '#161513',
        glassNightBot: '#0d0c0b',
        trimDay: '#b8a07a',
        trimNight: '#7a684d',
        cols: 6,
        rows: 16,
        seed: 5104,
        archedTop: false,
        litRatio: 0.34,
      },
      true,
      maxAniso
    ),
    { roughness: 0.5, metalness: 0.14, emissiveHex: 0xffd78c, nightEmissive: 0.52, sunsetEmissive: 0.14 }
  );

  const safwahCrownLoggiaMat = createAnimatedFacadeMaterial(
    createHotelCurtainTexture(
      {
        stoneDay: '#dfd0b4',
        stoneNight: '#665744',
        spandrelDay: '#cbb896',
        spandrelNight: '#504435',
        glassDayTop: '#22201e',
        glassDayBot: '#131210',
        glassNightTop: '#151412',
        glassNightBot: '#0c0b0a',
        trimDay: '#bfa882',
        trimNight: '#8c7758',
        cols: 6,
        rows: 2,
        seed: 5128,
        archedTop: true,
        litRatio: 0.45,
      },
      false,
      maxAniso
    ),
    createHotelCurtainTexture(
      {
        stoneDay: '#dfd0b4',
        stoneNight: '#665744',
        spandrelDay: '#cbb896',
        spandrelNight: '#504435',
        glassDayTop: '#22201e',
        glassDayBot: '#131210',
        glassNightTop: '#151412',
        glassNightBot: '#0c0b0a',
        trimDay: '#bfa882',
        trimNight: '#8c7758',
        cols: 6,
        rows: 2,
        seed: 5128,
        archedTop: true,
        litRatio: 0.45,
      },
      true,
      maxAniso
    ),
    { roughness: 0.48, metalness: 0.12, emissiveHex: 0xffd584, nightEmissive: 0.5, sunsetEmissive: 0.15 }
  );

  const safwahPodiumMat = createAnimatedFacadeMaterial(
    createIslamicArcadePanelTexture('#dfd0b4', '#5b4e3d', '#b89f74', 12, 2, 5111, false, maxAniso),
    createIslamicArcadePanelTexture('#dfd0b4', '#5b4e3d', '#b89f74', 12, 2, 5111, true, maxAniso),
    { roughness: 0.52, metalness: 0.1, emissiveHex: 0xffd482, nightEmissive: 0.44, sunsetEmissive: 0.12 }
  );

  const safwahStoneMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xdfd0b4,
      roughness: 0.58,
      metalness: 0.04,
    })
  );
  const safwahTrimStoneMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xe8dcc4,
      roughness: 0.52,
      metalness: 0.05,
    })
  );
  const safwahCaramelMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xcab58f,
      roughness: 0.55,
      metalness: 0.06,
    })
  );
  const safwahDarkBronzeMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x3b352e,
      roughness: 0.36,
      metalness: 0.42,
    })
  );
  const safwahDarkGlassMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x191816,
      roughness: 0.14,
      metalness: 0.62,
      emissive: new THREE.Color(0x2d2822),
      emissiveIntensity: 0.14,
    })
  );
  const safwahCrownGlowMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xd9c7a4,
      roughness: 0.34,
      metalness: 0.18,
      emissive: new THREE.Color(0xffd27e),
      emissiveIntensity: 0.12,
    })
  );

  lightingUpdaters.push((preset) => {
    const isNight = preset === 'night';
    const isSunset = preset === 'sunset';
    safwahDarkGlassMat.color.setHex(isNight ? 0x151412 : 0x1c1b18);
    safwahDarkGlassMat.emissive.setHex(isNight ? 0x453b2c : isSunset ? 0x362d22 : 0x141311);
    safwahDarkGlassMat.emissiveIntensity = isNight ? 0.34 : isSunset ? 0.2 : 0.08;
    safwahCrownGlowMat.emissiveIntensity = isNight ? 1.1 : isSunset ? 0.48 : 0.08;
  });

  // Shared Multi-Level Stone-Beige Commercial Podium spanning Front & Rear Rows
  addBox(safwahGroup, 82, 1.8, 64, sfX, foundBaseY, sfZ, sidewalkMat);
  addBox(safwahGroup, 78.8, 4.0, 60.8, sfX, foundBaseY + 0.4, sfZ, baseGraniteMat);
  addBox(safwahGroup, 76.8, sfPodH - 2.6, 58.8, sfX, 2.6, sfZ, safwahPodiumMat);
  // Horizontal dark-glass & stone-beige belt courses around unified podium
  addBox(safwahGroup, 77.4, 1.0, 59.4, sfX, 11.2, sfZ, safwahTrimStoneMat);
  addBox(safwahGroup, 77.6, 1.35, 59.6, sfX, sfPodH, sfZ, safwahTrimStoneMat);
  addBox(safwahGroup, 77.8, 0.42, 59.8, sfX, sfPodH - 1.1, sfZ, safwahDarkBronzeMat);
  addRooftopBalustrade(safwahGroup, sfX, sfPodH + 1.35, sfZ, 76.4, 58.4, 1.05, safwahCaramelMat, safwahTrimStoneMat);

  // Real 3D Double-Tier Islamic Pointed-Arch Colonnade facing Haram (-Z: King Abdulaziz Gate & Bab Ajyad)
  addPointedArchColonnade(safwahGroup, {
    axis: 'x',
    fixedCoord: sfZ - 30.0,
    startCoord: sfX - 36.6,
    endCoord: sfX + 36.6,
    baseY: 2.6,
    colHeight: 8.4,
    bays: 12,
    facingSign: -1,
    pierMat: safwahCaramelMat,
    spandrelMat: safwahStoneMat,
    glassMat: warmLobbyGlassMat,
    trimMat: safwahDarkBronzeMat,
    pierThickness: 1.05,
    colDepth: 1.3,
  });
  addPointedArchColonnade(safwahGroup, {
    axis: 'x',
    fixedCoord: sfZ - 30.0,
    startCoord: sfX - 36.6,
    endCoord: sfX + 36.6,
    baseY: 12.2,
    colHeight: 7.6,
    bays: 12,
    facingSign: -1,
    pierMat: safwahCaramelMat,
    spandrelMat: safwahStoneMat,
    glassMat: warmLobbyGlassMat,
    trimMat: safwahDarkBronzeMat,
    pierThickness: 1.0,
    colDepth: 1.25,
  });

  // Side colonnade galleries along West (Clock Tower side) & East (Ajyad side) podium flanks
  addPointedArchColonnade(safwahGroup, {
    axis: 'z',
    fixedCoord: sfX - 38.9,
    startCoord: sfZ - 26.0,
    endCoord: sfZ + 26.0,
    baseY: 2.6,
    colHeight: 8.4,
    bays: 8,
    facingSign: -1,
    pierMat: safwahCaramelMat,
    spandrelMat: safwahStoneMat,
    glassMat: warmLobbyGlassMat,
    trimMat: safwahDarkBronzeMat,
    pierThickness: 1.0,
    colDepth: 1.15,
  });
  addPointedArchColonnade(safwahGroup, {
    axis: 'z',
    fixedCoord: sfX + 38.9,
    startCoord: sfZ - 26.0,
    endCoord: sfZ + 26.0,
    baseY: 2.6,
    colHeight: 8.4,
    bays: 8,
    facingSign: 1,
    pierMat: safwahCaramelMat,
    spandrelMat: safwahStoneMat,
    glassMat: warmLobbyGlassMat,
    trimMat: safwahDarkBronzeMat,
    pierThickness: 1.0,
    colDepth: 1.15,
  });

  // Central Plaza Entrance Portico & Canopy facing King Abdulaziz Gate & Plaza
  addBox(safwahGroup, 16.5, 19.6, 2.2, sfX, 2.6, sfZ - 30.8, safwahStoneMat);
  addBox(safwahGroup, 13.4, 15.8, 0.9, sfX, 3.2, sfZ - 31.6, safwahDarkGlassMat);
  addBox(safwahGroup, 17.6, 1.2, 3.2, sfX, 21.8, sfZ - 30.8, safwahTrimStoneMat);
  addBox(safwahGroup, 17.8, 0.4, 3.4, sfX, 21.3, sfZ - 30.8, safwahCrownGlowMat);

  // Internal Elevated Transfer Sky-Gallery uniting Front Row & Rear Row (متصل بها داخلياً)
  const linkBaseY = sfPodH + 1.35;
  addBox(safwahGroup, 60.0, 6.4, 32.0, sfX, linkBaseY, sfZ + 1.5, safwahStoneMat);
  addBox(safwahGroup, 60.6, 4.2, 24.0, sfX, linkBaseY + 1.1, sfZ + 1.5, safwahDarkGlassMat);
  addBox(safwahGroup, 61.2, 1.0, 32.8, sfX, linkBaseY + 6.4, sfZ + 1.5, safwahTrimStoneMat);
  // Wide internal glass-and-stone connecting corridors between front & rear towers
  [-15.0, 15.0].forEach((cx) => {
    addBox(safwahGroup, 9.5, 12.0, 14.0, cx, linkBaseY + 6.4, sfZ + 1.5, safwahStoneMat);
    addBox(safwahGroup, 9.9, 8.6, 11.2, cx, linkBaseY + 8.0, sfZ + 1.5, safwahDarkGlassMat);
    addBox(safwahGroup, 10.2, 0.9, 14.4, cx, linkBaseY + 18.4, sfZ + 1.5, safwahTrimStoneMat);
  });

  const buildSafwahTower = (
    tx: number,
    tz: number,
    w: number,
    d: number,
    baseY: number,
    h: number
  ) => {
    const h1 = h * 0.57;
    const h2 = h * 0.43;

    // Lower stone-beige & dark-glass shaft
    const shaft1 = new THREE.Mesh(
      own(createChamferedBoxGeometry(w, h1, d, w * 0.085)),
      safwahShaftMat
    );
    shaft1.position.set(tx, baseY, tz);
    safwahGroup.add(shaft1);

    // Projecting vertical stone-beige corner & center pilasters (signature unified vertical rhythm)
    (
      [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as Array<[number, number]>
    ).forEach(([sx, sz]) => {
      addBox(
        safwahGroup,
        2.35,
        h1 + 0.4,
        2.35,
        tx + sx * (w * 0.5 - 0.95),
        baseY,
        tz + sz * (d * 0.5 - 0.95),
        safwahStoneMat
      );
    });
    // Vertical stone ribs along North/South & East/West faces
    [-w * 0.21, w * 0.21].forEach((rx) => {
      addBox(safwahGroup, 1.1, h1, d + 0.36, tx + rx, baseY, tz, safwahCaramelMat);
    });
    [-d * 0.21, d * 0.21].forEach((rz) => {
      addBox(safwahGroup, w + 0.36, h1, 1.1, tx, baseY, tz + rz, safwahCaramelMat);
    });

    // Mid setback cornice & dark bronze reveal
    addBox(safwahGroup, w + 0.85, 0.45, d + 0.85, tx, baseY + h1 - 0.3, tz, safwahDarkBronzeMat);
    addBox(safwahGroup, w + 1.1, 1.25, d + 1.1, tx, baseY + h1 + 0.15, tz, safwahTrimStoneMat);

    // Upper stepped stone-beige & dark-glass shaft
    const w2 = w * 0.87;
    const d2 = d * 0.87;
    const y2 = baseY + h1 + 1.4;
    const shaft2 = new THREE.Mesh(
      own(createChamferedBoxGeometry(w2, h2, d2, w2 * 0.08)),
      safwahShaftMat
    );
    shaft2.position.set(tx, y2, tz);
    safwahGroup.add(shaft2);

    // Upper vertical stone corner pilasters & face ribs
    (
      [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as Array<[number, number]>
    ).forEach(([sx, sz]) => {
      addBox(
        safwahGroup,
        1.95,
        h2 + 0.3,
        1.95,
        tx + sx * (w2 * 0.5 - 0.82),
        y2,
        tz + sz * (d2 * 0.5 - 0.82),
        safwahStoneMat
      );
    });
    [-w2 * 0.21, w2 * 0.21].forEach((rx) => {
      addBox(safwahGroup, 0.9, h2, d2 + 0.3, tx + rx, y2, tz, safwahCaramelMat);
    });

    // Top arched stone-beige loggia frieze + crisp flat stepped limestone parapet crown (no round domes)
    addBox(safwahGroup, w2 + 0.48, 3.6, d2 + 0.48, tx, y2 + h2 - 3.6, tz, safwahCrownLoggiaMat);
    addBox(safwahGroup, w2 + 0.9, 0.42, d2 + 0.9, tx, y2 + h2, tz, safwahDarkBronzeMat);
    addBox(safwahGroup, w2 + 1.25, 1.35, d2 + 1.25, tx, y2 + h2 + 0.42, tz, safwahTrimStoneMat);
    addBox(safwahGroup, w2 + 1.35, 0.35, d2 + 1.35, tx, y2 + h2 + 1.77, tz, safwahCrownGlowMat);

    // Recessed dark-glass penthouse clerestory & flat stepped stone parapet cap
    const crownBaseY = y2 + h2 + 2.12;
    const pw = w2 * 0.66;
    const pd = d2 * 0.66;
    addBox(safwahGroup, pw, 2.7, pd, tx, crownBaseY, tz, safwahDarkGlassMat);
    addBox(safwahGroup, pw + 1.1, 1.05, pd + 1.1, tx, crownBaseY + 2.7, tz, safwahStoneMat);
    addBox(safwahGroup, pw * 0.64, 0.85, pd * 0.64, tx, crownBaseY + 3.75, tz, safwahCaramelMat);
  };

  // Front Row (الصف الأمامي المباشر لساحة الحرم أمام باب الملك عبدالعزيز وجهة أجياد — West to East)
  buildSafwahTower(sfX - 25.0, sfZ - 12.5, 21.0, 20.0, sfPodH + 1.35, 81); // 1. فندق الصفوة البرج الأول (~110m)
  buildSafwahTower(sfX, sfZ - 12.5, 22.0, 21.0, sfPodH + 1.35, 88);        // 2. فندق الصفوة رويال أوركيد (~117m)
  buildSafwahTower(sfX + 25.0, sfZ - 12.5, 21.0, 20.0, sfPodH + 1.35, 83); // 3. فندق صفوة الغفران (~112m)

  // Rear Row (الصف الخلفي جهة أجياد خلف الأبراج الأمامية ومتصل بها داخلياً — West to East)
  buildSafwahTower(sfX - 14.5, sfZ + 15.5, 23.0, 21.0, sfPodH + 1.35, 91); // 4. فندق رويال دار الإيمان (~120m)
  buildSafwahTower(sfX + 14.5, sfZ + 15.5, 23.0, 21.0, sfPodH + 1.35, 93); // 5. فندق الصفوة البرج الثالث (~122m)

  safwahGroup.position.set(120, 0, 194);
  groups.push(safwahGroup);

  // =========================================================================
  // 5. فندق وأبراج شركة مكة (Makkah Hotel & Towers — SW: x=-167, z=82, peak=106)
  //    6 connected Hijazi-Islamic towers (26-31 floors) arranged in a grand U-courtyard
  //    over a shared commercial mall, arched Musalla gallery & central stepped escalator court:
  //    • Light sandy-beige / cream marble facades + quiet muted gold trim
  //    • Reflective dark brown & bronze glazing + projecting golden-bronze Rawashin bays
  //    • Decorative Hijazi arched upper friezes & central curved penthouse rotunda crown
  // =========================================================================
  const makkahHotelGroup = new THREE.Group();
  makkahHotelGroup.name = 'makkah-hotel';
  const mhPodH = 18.5;

  const createMakkahRoshanTexture = (isNight: boolean): THREE.CanvasTexture => {
    const [c, ctx] = makeCanvas(256, 512);
    ctx.fillStyle = isNight ? '#5c411f' : '#9c6f34';
    ctx.fillRect(0, 0, 256, 512);

    // Outer subtle quiet-gold carved Hijazi frame rails
    ctx.fillStyle = isNight ? '#826133' : '#b88b48';
    [0, 124, 248, 376, 496].forEach((y) => {
      ctx.fillRect(0, y, 256, 16);
    });
    ctx.fillRect(0, 0, 12, 512);
    ctx.fillRect(244, 0, 12, 512);

    for (let r = 0; r < 3; r++) {
      const wy = 24 + r * 158;
      const wh = 120;
      for (let col = 0; col < 3; col++) {
        const wx = 18 + col * 76;
        const ww = 66;
        ctx.fillStyle = isNight ? '#e8a84b' : '#322011';
        ctx.fillRect(wx, wy, ww, wh);

        // Dense Hijazi Mashrabiya lattice crossbars
        ctx.fillStyle = isNight ? '#523415' : '#734f22';
        for (let gx = wx + 9; gx < wx + ww; gx += 11) {
          ctx.fillRect(gx, wy, 3.5, wh);
        }
        for (let gy = wy + 12; gy < wy + wh; gy += 14) {
          ctx.fillRect(wx, gy, ww, 3.5);
        }
      }
    }
    return makeTex(c, maxAniso, 1, 1, false);
  };

  const makkahHotelFacadeMat = createAnimatedFacadeMaterial(
    createHotelCurtainTexture(
      {
        stoneDay: '#eee4d2',
        stoneNight: '#635644',
        spandrelDay: '#e1d3bc',
        spandrelNight: '#524637',
        glassDayTop: '#473222',
        glassDayBot: '#291c12',
        glassNightTop: '#241911',
        glassNightBot: '#140e09',
        trimDay: '#c7a461',
        trimNight: '#8f723e',
        cols: 6,
        rows: 16,
        seed: 6105,
        archedTop: true,
        litRatio: 0.38,
      },
      false,
      maxAniso
    ),
    createHotelCurtainTexture(
      {
        stoneDay: '#eee4d2',
        stoneNight: '#635644',
        spandrelDay: '#e1d3bc',
        spandrelNight: '#524637',
        glassDayTop: '#473222',
        glassDayBot: '#291c12',
        glassNightTop: '#241911',
        glassNightBot: '#140e09',
        trimDay: '#c7a461',
        trimNight: '#8f723e',
        cols: 6,
        rows: 16,
        seed: 6105,
        archedTop: true,
        litRatio: 0.38,
      },
      true,
      maxAniso
    ),
    { roughness: 0.44, metalness: 0.16, emissiveHex: 0xffdea0, nightEmissive: 0.5, sunsetEmissive: 0.15 }
  );

  const makkahCrownGalleryMat = createAnimatedFacadeMaterial(
    createHotelCurtainTexture(
      {
        stoneDay: '#f0e6d5',
        stoneNight: '#6a5c49',
        spandrelDay: '#e3d5be',
        spandrelNight: '#544838',
        glassDayTop: '#3e2c1e',
        glassDayBot: '#241810',
        glassNightTop: '#1f160f',
        glassNightBot: '#120d08',
        trimDay: '#c9a664',
        trimNight: '#947741',
        cols: 7,
        rows: 2,
        seed: 6148,
        archedTop: true,
        litRatio: 0.46,
      },
      false,
      maxAniso
    ),
    createHotelCurtainTexture(
      {
        stoneDay: '#f0e6d5',
        stoneNight: '#6a5c49',
        spandrelDay: '#e3d5be',
        spandrelNight: '#544838',
        glassDayTop: '#3e2c1e',
        glassDayBot: '#241810',
        glassNightTop: '#1f160f',
        glassNightBot: '#120d08',
        trimDay: '#c9a664',
        trimNight: '#947741',
        cols: 7,
        rows: 2,
        seed: 6148,
        archedTop: true,
        litRatio: 0.46,
      },
      true,
      maxAniso
    ),
    { roughness: 0.42, metalness: 0.16, emissiveHex: 0xffe2a8, nightEmissive: 0.56, sunsetEmissive: 0.16 }
  );

  const makkahPodiumArcadeMat = createAnimatedFacadeMaterial(
    createIslamicArcadePanelTexture('#efe5d3', '#5c4e3d', '#c7a461', 8, 2, 6122, false, maxAniso),
    createIslamicArcadePanelTexture('#efe5d3', '#5c4e3d', '#c7a461', 8, 2, 6122, true, maxAniso),
    { roughness: 0.48, metalness: 0.12, emissiveHex: 0xffd584, nightEmissive: 0.62, sunsetEmissive: 0.18 }
  );

  const makkahRoshanMat = createAnimatedFacadeMaterial(
    createMakkahRoshanTexture(false),
    createMakkahRoshanTexture(true),
    { roughness: 0.58, metalness: 0.1, emissiveHex: 0xffc668, nightEmissive: 0.44, sunsetEmissive: 0.14 }
  );

  const makkahCreamMarbleMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xf0e6d4,
      roughness: 0.46,
      metalness: 0.08,
    })
  );
  const makkahSandstoneMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xe2d4bc,
      roughness: 0.52,
      metalness: 0.06,
    })
  );
  const makkahMutedGoldMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xc9a562,
      roughness: 0.34,
      metalness: 0.48,
    })
  );
  const makkahBronzeGlassMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x3a281b,
      roughness: 0.14,
      metalness: 0.64,
      emissive: new THREE.Color(0x4a3420),
      emissiveIntensity: 0.18,
    })
  );

  lightingUpdaters.push((preset) => {
    const isNight = preset === 'night';
    const isSunset = preset === 'sunset';
    makkahCreamMarbleMat.color.setHex(isNight ? 0x7d6e5b : isSunset ? 0xe5cca8 : 0xf0e6d4);
    makkahSandstoneMat.color.setHex(isNight ? 0x6b5d4c : isSunset ? 0xd8be99 : 0xe2d4bc);
    makkahBronzeGlassMat.color.setHex(isNight ? 0x261a11 : 0x3a281b);
    makkahBronzeGlassMat.emissive.setHex(isNight ? 0x825e34 : isSunset ? 0x5c4024 : 0x2b1d12);
    makkahBronzeGlassMat.emissiveIntensity = isNight ? 0.58 : isSunset ? 0.28 : 0.12;
  });

  // 5.1 Shared Base Plinth, Two-Wing Commercial Mall & Central Stepped Escalator Court
  addBox(makkahHotelGroup, 48, 1.8, 78, 0, foundBaseY, 0, sidewalkMat);
  addBox(makkahHotelGroup, 45.2, 4.0, 74.6, 0, foundBaseY + 0.4, 0, baseGraniteMat);

  // Rear Connecting Podium Spine & Grand Musalla Hall (x = -21.5 .. -6.5)
  addBox(makkahHotelGroup, 16.5, mhPodH - 2.4, 73.0, -13.5, 2.4, 0, makkahPodiumArcadeMat);
  addBox(makkahHotelGroup, 17.5, 1.25, 73.8, -13.5, mhPodH, 0, makkahCreamMarbleMat);

  // Twin Projecting Commercial & Musalla Podium Wings framing the Central Open Court
  ([-1, 1] as Array<-1 | 1>).forEach((side) => {
    const wz = side * 24.0;
    addBox(makkahHotelGroup, 27.5, mhPodH - 2.4, 25.0, 7.2, 2.4, wz, makkahPodiumArcadeMat);
    addBox(makkahHotelGroup, 28.4, 1.0, 25.8, 7.2, 10.0, wz, makkahCreamMarbleMat);
    addBox(makkahHotelGroup, 28.6, 0.36, 26.0, 7.2, 9.65, wz, makkahMutedGoldMat);
    addBox(makkahHotelGroup, 28.6, 1.25, 26.0, 7.2, mhPodH, wz, makkahCreamMarbleMat);
    addRooftopBalustrade(makkahHotelGroup, 7.2, mhPodH + 1.25, wz, 27.4, 24.8, 0.95, makkahSandstoneMat, makkahCreamMarbleMat);

    // Lower Retail Colonnade & Tall Monumental Pointed Entrance Arch facing Haram (+X)
    addPointedArchColonnade(makkahHotelGroup, {
      axis: 'z',
      fixedCoord: 21.2,
      startCoord: wz - 11.5,
      endCoord: wz + 11.5,
      baseY: 2.4,
      colHeight: 7.4,
      bays: 3,
      facingSign: 1,
      pierMat: makkahCreamMarbleMat,
      spandrelMat: makkahSandstoneMat,
      glassMat: makkahBronzeGlassMat,
      trimMat: makkahMutedGoldMat,
      pierThickness: 1.05,
      colDepth: 1.25,
    });
    // Upper Podium Arched Musalla Gallery (الأقواس الطولية العلوية للمصلى الكبير على البوديوم)
    addPointedArchColonnade(makkahHotelGroup, {
      axis: 'z',
      fixedCoord: 21.2,
      startCoord: wz - 11.8,
      endCoord: wz + 11.8,
      baseY: 11.0,
      colHeight: 7.4,
      bays: 5,
      facingSign: 1,
      pierMat: makkahCreamMarbleMat,
      spandrelMat: makkahSandstoneMat,
      glassMat: makkahBronzeGlassMat,
      trimMat: makkahMutedGoldMat,
      pierThickness: 0.95,
      colDepth: 1.2,
    });
    // Inner Courtyard-Facing Musalla Arched Galleries (z = side * 11.3)
    addPointedArchColonnade(makkahHotelGroup, {
      axis: 'x',
      fixedCoord: side * 11.3,
      startCoord: -5.5,
      endCoord: 19.5,
      baseY: 11.0,
      colHeight: 7.4,
      bays: 5,
      facingSign: -side as 1 | -1,
      pierMat: makkahCreamMarbleMat,
      spandrelMat: makkahSandstoneMat,
      glassMat: makkahBronzeGlassMat,
      trimMat: makkahMutedGoldMat,
      pierThickness: 0.9,
      colDepth: 1.15,
    });

    // Projecting Hijazi Rawashin Balcony Accents above Lower Portal & on Podium Rooftop
    addBox(makkahHotelGroup, 1.4, 3.2, 6.2, 21.6, 7.0, wz + side * 6.5, makkahRoshanMat);
    // Low Podium Rooftop Mashrabiya Terrace Pavilions (visible right below the towers in photo)
    [-3.5, 6.5].forEach((px) => {
      addBox(makkahHotelGroup, 7.4, 4.2, 13.5, px, mhPodH + 1.25, wz - side * 2.5, makkahCreamMarbleMat);
      addBox(makkahHotelGroup, 7.8, 3.0, 2.8, px, mhPodH + 1.8, wz - side * 8.6, makkahRoshanMat);
      addBox(makkahHotelGroup, 7.8, 0.8, 14.0, px, mhPodH + 5.45, wz - side * 2.5, makkahSandstoneMat);
    });
  });

  // Central Stepped Escalator & Atrium Cascade climbing from Haram Plaza into Central Musalla
  for (let s = 0; s < 6; s++) {
    const sx = 18.5 - s * 4.4;
    const sh = 2.6 + s * 2.65;
    addBox(makkahHotelGroup, 4.6, sh, 21.8, sx, 0.2, 0, makkahSandstoneMat);
  }
  addBox(makkahHotelGroup, 26.0, 1.2, 6.4, 6.5, 9.8, 0, makkahBronzeGlassMat);
  addBox(makkahHotelGroup, 26.2, 0.35, 6.8, 6.5, 11.0, 0, makkahMutedGoldMat);

  // 5.2 Helper to build each of the 6 interconnected Hijazi Towers (26-31 floors) with projecting Rawashin bays
  const tBaseY = mhPodH + 1.25;
  const buildMakkahCompanyTower = (
    tx: number,
    tz: number,
    w: number,
    d: number,
    h: number,
    roshanSides: { posX?: boolean; negX?: boolean; posZ?: boolean; negZ?: boolean },
    yaw = 0
  ) => {
    const tg = new THREE.Group();
    tg.position.set(tx, tBaseY, tz);
    tg.rotation.y = yaw;

    const mainH = h - 7.5;
    // Main cream-marble & dark-bronze glass shaft
    const shaft = new THREE.Mesh(
      own(createChamferedBoxGeometry(w, mainH, d, Math.min(w, d) * 0.06)),
      makkahHotelFacadeMat
    );
    shaft.position.set(0, 0, 0);
    tg.add(shaft);

    // Cream limestone corner & intermediate pilasters dividing bays vertically
    (
      [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as Array<[number, number]>
    ).forEach(([sx, sz]) => {
      addBox(tg, 1.7, mainH + 0.4, 1.7, sx * (w * 0.5 - 0.72), 0, sz * (d * 0.5 - 0.72), makkahCreamMarbleMat);
    });

    // Signature Staggered Projecting Golden-Bronze Hijazi Rawashin Bays (الرواشين البارزة باللون الذهبي الهادئ)
    const addFaceRoshanClusters = (faceAxis: 'x' | 'z', sign: 1 | -1, span: number, faceCoord: number) => {
      const cols = [-span * 0.24, 0, span * 0.24];
      cols.forEach((off, idx) => {
        const yRanges =
          idx % 2 === 0
            ? [
                [mainH * 0.14, mainH * 0.28],
                [mainH * 0.54, mainH * 0.26],
              ]
            : [[mainH * 0.34, mainH * 0.3]];
        yRanges.forEach(([ry, rh]) => {
          if (faceAxis === 'x') {
            addBox(tg, 0.95, rh, span * 0.16, faceCoord + sign * 0.42, ry, off, makkahRoshanMat);
            addBox(tg, 1.05, 0.45, span * 0.175, faceCoord + sign * 0.42, ry + rh, off, makkahCreamMarbleMat);
          } else {
            addBox(tg, span * 0.16, rh, 0.95, off, ry, faceCoord + sign * 0.42, makkahRoshanMat);
            addBox(tg, span * 0.175, 0.45, 1.05, off, ry + rh, faceCoord + sign * 0.42, makkahCreamMarbleMat);
          }
        });
      });
    };

    if (roshanSides.posX) addFaceRoshanClusters('x', 1, d, w * 0.5);
    if (roshanSides.negX) addFaceRoshanClusters('x', -1, d, -w * 0.5);
    if (roshanSides.posZ) addFaceRoshanClusters('z', 1, w, d * 0.5);
    if (roshanSides.negZ) addFaceRoshanClusters('z', -1, w, -d * 0.5);

    // Upper Arched Gallery Crown & Decorative Hijazi Cornice (تيجان زخرفية في القمم)
    addBox(tg, w + 0.65, 0.9, d + 0.65, 0, mainH, 0, makkahCreamMarbleMat);
    addBox(tg, w + 0.8, 0.35, d + 0.8, 0, mainH - 0.3, 0, makkahMutedGoldMat);
    addBox(tg, w * 0.94, 4.4, d * 0.94, 0, mainH + 0.9, 0, makkahCrownGalleryMat);
    addBox(tg, w * 0.98 + 0.6, 1.15, d * 0.98 + 0.6, 0, mainH + 5.3, 0, makkahCreamMarbleMat);
    addBox(tg, w * 0.98 + 0.8, 0.35, d * 0.98 + 0.8, 0, mainH + 6.45, 0, makkahMutedGoldMat);
    addBox(tg, w * 0.68, 1.4, d * 0.68, 0, mainH + 6.8, 0, makkahSandstoneMat);

    makkahHotelGroup.add(tg);
  };

  // 5.3 Build the 6 Connected Towers around the U-Shaped Courtyard (~26 to 31 floors)
  // Left Arm (North Wing): Tower 1 (Front) & Tower 2 (Mid)
  buildMakkahCompanyTower(10.5, -26.2, 13.8, 17.5, 76.5, { posX: true, posZ: true, negZ: true }, -0.09);
  buildMakkahCompanyTower(-3.2, -23.8, 14.8, 17.2, 78.5, { posZ: true, negZ: true }, -0.09);

  // Right Arm (South Wing): Tower 3 (Front) & Tower 4 (Mid)
  buildMakkahCompanyTower(10.5, 26.2, 13.8, 17.5, 76.5, { posX: true, posZ: true, negZ: true }, 0.09);
  buildMakkahCompanyTower(-3.2, 23.8, 14.8, 17.2, 78.5, { posZ: true, negZ: true }, 0.09);

  // Rear Connecting Central Pair: Tower 5 & Tower 6 closing the U-courtyard (31 floors, peak ≈ 106m)
  buildMakkahCompanyTower(-14.2, -8.2, 14.2, 15.5, 81.5, { posX: true, negX: true });
  buildMakkahCompanyTower(-14.2, 8.2, 14.2, 15.5, 81.5, { posX: true, negX: true });

  // Central Connecting Spine & Iconic Curved Penthouse Rotunda Crown between Towers 5 & 6
  addBox(makkahHotelGroup, 13.6, 80.5, 8.8, -14.2, tBaseY, 0, makkahHotelFacadeMat);
  addBox(makkahHotelGroup, 1.0, 74.0, 5.4, -7.2, tBaseY + 2.0, 0, makkahRoshanMat);
  addBox(makkahHotelGroup, 14.4, 1.2, 14.0, -14.2, tBaseY + 80.5, 0, makkahCreamMarbleMat);
  const centralRotunda = new THREE.Mesh(
    own(new THREE.CylinderGeometry(5.6, 5.9, 4.2, 20)),
    makkahCrownGalleryMat
  );
  centralRotunda.position.set(-14.2, tBaseY + 83.8, 0);
  const centralRotundaCap = new THREE.Mesh(
    own(new THREE.CylinderGeometry(6.1, 6.2, 1.1, 20)),
    makkahCreamMarbleMat
  );
  centralRotundaCap.position.set(-14.2, tBaseY + 86.4, 0);
  const centralRotundaTrim = new THREE.Mesh(
    own(new THREE.CylinderGeometry(6.25, 6.25, 0.38, 20)),
    makkahMutedGoldMat
  );
  centralRotundaTrim.position.set(-14.2, tBaseY + 85.7, 0);
  makkahHotelGroup.add(centralRotunda, centralRotundaCap, centralRotundaTrim);

  // Internal Structural Core Connectors uniting Rear Pair (5 & 6) with Side Wings (2 & 4)
  ([-1, 1] as Array<-1 | 1>).forEach((side) => {
    addBox(makkahHotelGroup, 12.2, 74.5, 11.2, -9.8, tBaseY, side * 16.5, makkahCreamMarbleMat);
    addBox(makkahHotelGroup, 12.5, 68.0, 5.8, -9.8, tBaseY + 3.0, side * 16.5, makkahBronzeGlassMat);
  });

  makkahHotelGroup.position.set(-167, 0, 82);
  groups.push(makkahHotelGroup);

  // =========================================================================
  // 6. فندق أنجم مكة — جبل الكعبة (Anjum Hotel Makkah — NW: x=-180, z=-166, peak=88)
  //    32-level stepped 3-volume complex on shared Andalusian arched podium:
  //    • Creamy stone-beige limestone cladding + dark-bronze vertical slits & MEP band
  //    • Dark reflective blue-teal glazing in rhythmic punched clusters
  //    • Iconic open-sky Andalusian arch bridge crowning the recessed central court
  //    • Arrival piazza with shaded canopy rows & air-conditioned tunnel toward King Abdullah Gate
  // =========================================================================
  const anjumGroup = new THREE.Group();
  anjumGroup.name = 'anjum-makkah';

  const createAnjumFacadeTexture = (
    opts: { cols: number; rows: number; seed: number; centerBayMode?: boolean },
    isNight: boolean
  ): THREE.CanvasTexture => {
    const [c, ctx] = makeCanvas(512, 1024);
    ctx.fillStyle = isNight ? '#6e5f4e' : '#e6d5bd';
    ctx.fillRect(0, 0, 512, 1024);

    const rand = seededRand(opts.seed);
    const padX = opts.centerBayMode ? 18 : 16;
    const cellW = (512 - padX * 2) / opts.cols;
    const cellH = 1024 / opts.rows;

    // Subtle limestone ashlar vertical & horizontal reveals
    ctx.strokeStyle = isNight ? 'rgba(42, 34, 26, 0.32)' : 'rgba(162, 142, 118, 0.28)';
    ctx.lineWidth = 1.4;
    for (let r = 0; r < opts.rows; r++) {
      const y = r * cellH;
      // Creamy stone horizontal spandrel & subtle bronze reveal line
      ctx.fillStyle = isNight ? '#5f5141' : '#dac7ab';
      ctx.fillRect(0, y, 512, cellH * 0.25);
      ctx.fillStyle = isNight ? '#3d2f24' : '#634c38';
      ctx.fillRect(0, y + cellH * 0.23, 512, 2.2);

      const wy = y + cellH * 0.28;
      const wh = cellH * 0.65;

      for (let col = 0; col < opts.cols; col++) {
        const isMiddleLoggia =
          opts.centerBayMode &&
          (col === Math.floor(opts.cols / 2) || col === Math.floor(opts.cols / 2) - 1) &&
          ((r >= 6 && r <= 7) || (r >= 11 && r <= 12));

        const wx = padX + col * cellW + (isMiddleLoggia ? 2.5 : 6.0);
        const ww = cellW - (isMiddleLoggia ? 5.0 : 12.0);
        const roll = rand();

        // Dark-bronze recessed outer window frame
        ctx.fillStyle = isNight ? '#2e241b' : '#4a3829';
        ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

        const lit = isNight && !isMiddleLoggia && roll < 0.28;
        if (lit) {
          const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          wg.addColorStop(0, '#ffeec2');
          wg.addColorStop(0.65, '#f0be6a');
          wg.addColorStop(1, '#b57b30');
          ctx.fillStyle = wg;
        } else {
          // Signature Anjum dark blue / teal-blue reflective glass
          const gg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
          if (isNight) {
            gg.addColorStop(0, isMiddleLoggia ? '#14384e' : '#102d3e');
            gg.addColorStop(1, '#081824');
          } else {
            gg.addColorStop(0, isMiddleLoggia ? '#235978' : '#2b617e');
            gg.addColorStop(0.55, '#1b445c');
            gg.addColorStop(1, '#123042');
          }
          ctx.fillStyle = gg;
        }
        ctx.fillRect(wx, wy, ww, wh);

        if (!isNight && ((r + col) % 2 === 0 || isMiddleLoggia)) {
          ctx.fillStyle = 'rgba(204, 236, 250, 0.22)';
          ctx.beginPath();
          ctx.moveTo(wx, wy + wh * 0.16);
          ctx.lineTo(wx + ww * 0.72, wy);
          ctx.lineTo(wx + ww, wy);
          ctx.lineTo(wx, wy + wh * 0.6);
          ctx.closePath();
          ctx.fill();
        }

        // Fine vertical & horizontal dark-bronze mullion
        ctx.fillStyle = isNight ? 'rgba(28, 22, 18, 0.75)' : 'rgba(62, 46, 34, 0.52)';
        ctx.fillRect(wx + ww * 0.5 - 0.9, wy, 1.8, wh);
      }
    }
    return makeTex(c, maxAniso, 1, 1, true);
  };

  const createAnjumWingCladdingTexture = (isNight: boolean): THREE.CanvasTexture => {
    const [c, ctx] = makeCanvas(512, 1024);
    ctx.fillStyle = isNight ? '#726352' : '#e8d9c2';
    ctx.fillRect(0, 0, 512, 1024);

    // Subtle limestone panel seams across the towering outer stone wing walls
    ctx.strokeStyle = isNight ? 'rgba(46, 38, 30, 0.35)' : 'rgba(168, 148, 124, 0.32)';
    ctx.lineWidth = 1.5;
    const rows = 26;
    const rowH = 1024 / rows;
    for (let r = 1; r < rows; r++) {
      const y = r * rowH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    for (let col = 1; col < 6; col++) {
      const x = (512 * col) / 6;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 1024);
      ctx.stroke();
    }
    // Signature dark-bronze vertical recessed curtain slit down the wing face
    ctx.fillStyle = isNight ? '#1b1612' : '#3a2c22';
    ctx.fillRect(240, 48, 32, 920);
    ctx.fillStyle = isNight ? '#113044' : '#1b4761';
    ctx.fillRect(247, 56, 18, 904);

    // Subtle warm upward architectural crown floodlight gradient at night
    if (isNight) {
      const uplight = ctx.createLinearGradient(0, 0, 0, 260);
      uplight.addColorStop(0, 'rgba(235, 224, 210, 0.32)');
      uplight.addColorStop(1, 'rgba(235, 224, 210, 0)');
      ctx.fillStyle = uplight;
      ctx.fillRect(0, 0, 512, 260);
    }
    return makeTex(c, maxAniso, 1, 1, true);
  };

  const anjumCenterMat = createAnimatedFacadeMaterial(
    createAnjumFacadeTexture({ cols: 6, rows: 20, seed: 7301, centerBayMode: true }, false),
    createAnjumFacadeTexture({ cols: 6, rows: 20, seed: 7301, centerBayMode: true }, true),
    { roughness: 0.48, metalness: 0.16, emissiveHex: 0xffdea0, nightEmissive: 0.48, sunsetEmissive: 0.14 }
  );

  const anjumWingSideMat = createAnimatedFacadeMaterial(
    createAnjumFacadeTexture({ cols: 5, rows: 20, seed: 7315, centerBayMode: false }, false),
    createAnjumFacadeTexture({ cols: 5, rows: 20, seed: 7315, centerBayMode: false }, true),
    { roughness: 0.5, metalness: 0.14, emissiveHex: 0xffd996, nightEmissive: 0.45, sunsetEmissive: 0.14 }
  );

  const anjumWingCladMat = createAnimatedFacadeMaterial(
    createAnjumWingCladdingTexture(false),
    createAnjumWingCladdingTexture(true),
    { roughness: 0.56, metalness: 0.08, emissiveHex: 0xffe4be, nightEmissive: 0.22, sunsetEmissive: 0.08 }
  );

  const anjumCrownArchMat = createAnimatedFacadeMaterial(
    createHotelCurtainTexture(
      {
        stoneDay: '#e8d8bf',
        stoneNight: '#70604e',
        spandrelDay: '#d9c5a7',
        spandrelNight: '#594b3c',
        glassDayTop: '#245875',
        glassDayBot: '#15384d',
        glassNightTop: '#102b3d',
        glassNightBot: '#091a26',
        trimDay: '#5c4635',
        trimNight: '#3c2e22',
        cols: 7,
        rows: 3,
        seed: 7342,
        archedTop: true,
        litRatio: 0.44,
      },
      false,
      maxAniso
    ),
    createHotelCurtainTexture(
      {
        stoneDay: '#e8d8bf',
        stoneNight: '#70604e',
        spandrelDay: '#d9c5a7',
        spandrelNight: '#594b3c',
        glassDayTop: '#245875',
        glassDayBot: '#15384d',
        glassNightTop: '#102b3d',
        glassNightBot: '#091a26',
        trimDay: '#5c4635',
        trimNight: '#3c2e22',
        cols: 7,
        rows: 3,
        seed: 7342,
        archedTop: true,
        litRatio: 0.44,
      },
      true,
      maxAniso
    ),
    { roughness: 0.46, metalness: 0.14, emissiveHex: 0xffe4ad, nightEmissive: 0.55, sunsetEmissive: 0.16 }
  );

  const anjumArcadeMat = createAnimatedFacadeMaterial(
    createIslamicArcadePanelTexture('#e6d4b9', '#5a4935', '#6e523a', 12, 2, 7319, false, maxAniso),
    createIslamicArcadePanelTexture('#e6d4b9', '#5a4935', '#6e523a', 12, 2, 7319, true, maxAniso),
    { roughness: 0.48, metalness: 0.12, emissiveHex: 0xffcf70, nightEmissive: 0.88, sunsetEmissive: 0.24 }
  );

  const anjumStoneMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xe8d9c2,
      roughness: 0.54,
      metalness: 0.05,
    })
  );
  const anjumOchreTrimMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xd6c1a2,
      roughness: 0.5,
      metalness: 0.06,
    })
  );
  const anjumBronzeMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x453528,
      roughness: 0.36,
      metalness: 0.38,
    })
  );
  const anjumBlueGlassMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x1c4b66,
      roughness: 0.12,
      metalness: 0.66,
      emissive: new THREE.Color(0x1e4e69),
      emissiveIntensity: 0.18,
    })
  );
  const anjumCanopyMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xe5d6be,
      roughness: 0.65,
      metalness: 0.04,
      emissive: new THREE.Color(0xffc966),
      emissiveIntensity: 0.05,
    })
  );

  lightingUpdaters.push((preset) => {
    const isNight = preset === 'night';
    const isSunset = preset === 'sunset';
    anjumStoneMat.color.setHex(isNight ? 0x7c6c5a : isSunset ? 0xdfc4a3 : 0xe8d9c2);
    anjumOchreTrimMat.color.setHex(isNight ? 0x6b5c4c : isSunset ? 0xceb08d : 0xd6c1a2);
    anjumBlueGlassMat.color.setHex(isNight ? 0x112d3f : 0x1c4b66);
    anjumBlueGlassMat.emissive.setHex(isNight ? 0x265978 : isSunset ? 0x1c435c : 0x133447);
    anjumBlueGlassMat.emissiveIntensity = isNight ? 0.42 : isSunset ? 0.24 : 0.12;
    anjumCanopyMat.color.setHex(isNight ? 0xd9a85c : isSunset ? 0xdfc49f : 0xe5d6be);
    anjumCanopyMat.emissiveIntensity = isNight ? 0.52 : isSunset ? 0.18 : 0.04;
  });

  // 6.1 Shared Jabal Al-Kaaba Terraced Plinth & Multi-Level Andalusian Podium (3 basement + G + M + 1st)
  const anjPodH = 16.5;
  addBox(anjumGroup, 58, 1.8, 48, 0, foundBaseY, 1, sidewalkMat);
  addBox(anjumGroup, 55.6, 4.4, 44.6, 0, foundBaseY + 0.4, 1, baseGraniteMat);
  addBox(anjumGroup, 54.0, anjPodH - 3.2, 34.0, 0, 3.2, -2.0, anjumArcadeMat);
  addBox(anjumGroup, 55.4, 1.25, 35.4, 0, anjPodH, -2.0, anjumStoneMat);
  addBox(anjumGroup, 55.8, 0.48, 35.8, 0, anjPodH - 0.55, -2.0, anjumBronzeMat);
  addRooftopBalustrade(anjumGroup, 0, anjPodH + 1.25, -2.0, 54.0, 34.0, 0.95, anjumOchreTrimMat, anjumStoneMat);

  // Curved / faceted golden-lit ground Andalusian arcade across the front arrival piazza (+Z)
  addPointedArchColonnade(anjumGroup, {
    axis: 'x',
    fixedCoord: 15.6,
    startCoord: -25.0,
    endCoord: 25.0,
    baseY: 3.2,
    colHeight: 11.8,
    bays: 10,
    facingSign: 1,
    pierMat: anjumStoneMat,
    spandrelMat: anjumOchreTrimMat,
    glassMat: warmLobbyGlassMat,
    trimMat: anjumBronzeMat,
    pierThickness: 1.05,
    colDepth: 1.25,
  });

  // Central entrance canopy & drop-off porticos in front of the main lobby
  addBox(anjumGroup, 14.5, 0.65, 4.2, 0, 7.8, 17.8, anjumOchreTrimMat);
  addBox(anjumGroup, 14.8, 0.3, 4.4, 0, 8.45, 17.8, anjumBronzeMat);

  // Shaded Arrival Piazza Canopy Rows (مظلات ساحة الوصول الأمامية كما في الصور)
  ([-10.5, 10.5] as const).forEach((cx) => {
    for (let row = 0; row < 2; row++) {
      const cz = 19.8 + row * 3.1;
      addBox(anjumGroup, 9.2, 0.28, 2.35, cx, 3.1, cz, anjumCanopyMat);
      addBox(anjumGroup, 0.35, 3.1, 0.35, cx - 3.6, 0, cz, anjumBronzeMat);
      addBox(anjumGroup, 0.35, 3.1, 0.35, cx + 3.6, 0, cz, anjumBronzeMat);
    }
  });

  // Air-Conditioned Pedestrian Tunnel / Covered Walkway toward King Abdullah Expansion (نفق المشاة المكيف)
  addBox(anjumGroup, 6.2, 5.2, 10.5, 18.0, foundBaseY + 1.8, 18.5, anjumStoneMat);
  addBox(anjumGroup, 4.6, 3.2, 10.7, 18.0, foundBaseY + 2.8, 18.5, anjumBlueGlassMat);
  addBox(anjumGroup, 6.5, 0.55, 10.8, 18.0, foundBaseY + 7.0, 18.5, anjumBronzeMat);

  // 6.2 Central Recessed Concave Volume + Iconic Open-Sky Andalusian Arch Bridge (peak ≈ 88m)
  const anjBaseY = anjPodH + 1.25;
  const cenH = 57.8; // up to y = 75.55m (26 hotel floors + MEP)
  addBox(anjumGroup, 20.6, cenH, 16.8, 0, anjBaseY, -6.5, anjumCenterMat);
  // Central vertical architectural pilasters dividing the dark-blue punched window bays
  [-9.2, -3.4, 3.4, 9.2].forEach((px) => {
    addBox(anjumGroup, 1.15, cenH + 0.5, 17.3, px, anjBaseY, -6.5, anjumStoneMat);
  });
  // Horizontal dark-bronze MEP mechanical band near level ~28 (aligned across all 3 connected buildings)
  const mepY = anjBaseY + 48.0;
  addBox(anjumGroup, 21.2, 1.35, 17.5, 0, mepY, -6.5, anjumBronzeMat);
  // Mid-height decorative Andalusian cornice frieze on central facade
  addBox(anjumGroup, 14.2, 1.15, 17.45, 0, anjBaseY + 24.5, -6.5, anjumOchreTrimMat);
  addBox(anjumGroup, 14.4, 0.38, 17.6, 0, anjBaseY + 24.1, -6.5, anjumBronzeMat);

  // Top Stepped Turret Piers flanking the Open-Sky Andalusian Arch Bridge (القوس السماوي المفتوح)
  const crownStartY = anjBaseY + cenH;
  addBox(anjumGroup, 21.2, 1.0, 17.4, 0, crownStartY, -6.5, anjumStoneMat);
  ([-6.8, 6.8] as const).forEach((tx) => {
    addBox(anjumGroup, 6.2, 10.6, 15.6, tx, crownStartY + 1.0, -6.5, anjumCrownArchMat);
    addBox(anjumGroup, 6.8, 1.1, 16.2, tx, crownStartY + 11.6, -6.5, anjumStoneMat);
    addBox(anjumGroup, 7.0, 0.4, 16.4, tx, crownStartY + 11.2, -6.5, anjumBronzeMat);
  });
  // Iconic 3D Open-Sky Andalusian Arch spanning across the top gap between the two turrets (sky visible underneath!)
  const skyArchGeo = own(createPointedArchSpandrelGeometry(8.2, 5.2, 6.6, 1.4, 4.2, 3.2));
  const skyArch = new THREE.Mesh(skyArchGeo, anjumStoneMat);
  skyArch.position.set(0, crownStartY + 5.8, -1.6);
  anjumGroup.add(skyArch);
  addBox(anjumGroup, 8.6, 1.1, 3.8, 0, crownStartY + 10.8, -1.6, anjumOchreTrimMat);

  // 6.3 Two Symmetrical Splayed Flanking Wing Buildings (المبنيان الجانبيان المتدرجان)
  ([-1, 1] as Array<-1 | 1>).forEach((side) => {
    const wing = new THREE.Group();
    wing.position.set(side * 16.2, anjBaseY, 1.8);
    wing.rotation.y = side * -0.22;

    const wH = 62.0; // up to y = 79.75m
    // Main forward-projecting wing tower clad in cream limestone with vertical dark-bronze curtain slit
    addBox(wing, 14.8, wH, 16.8, side * 1.2, 0, 0, anjumWingCladMat);
    // Inner atrium-facing facade (punched dark-blue glass bays facing central court)
    addBox(wing, 0.9, wH - 2.0, 14.8, -side * 6.0, 0, 0, anjumWingSideMat);

    // Prominent vertical architectural pilasters (أكتاف معمارية رأسية) & dark-bronze corner reveals
    [-5.6, -0.4, 4.8].forEach((px) => {
      addBox(wing, 1.15, wH + 0.6, 17.35, side * (1.2 + px), 0, 0, anjumStoneMat);
    });
    // Vertical dark-bronze slit rib accent on outer flank
    addBox(wing, 0.75, wH - 4.0, 0.95, side * 1.2, 3.0, 8.55, anjumBronzeMat);

    // Continuous dark-bronze MEP horizontal band aligned with central tower
    addBox(wing, 15.4, 1.35, 17.4, side * 1.2, 48.0, 0, anjumBronzeMat);

    // Upper Andalusian arched clerestory crown + stepped flat parapet (no domes)
    addBox(wing, 15.2, 5.2, 17.1, side * 1.2, wH - 5.2, 0, anjumCrownArchMat);
    addBox(wing, 15.8, 1.25, 17.8, side * 1.2, wH, 0, anjumStoneMat);
    addBox(wing, 16.0, 0.45, 18.0, side * 1.2, wH - 0.5, 0, anjumBronzeMat);
    addBox(wing, 13.0, 3.2, 14.8, side * 1.2, wH + 1.25, 0, anjumCrownArchMat);
    addBox(wing, 13.6, 1.1, 15.4, side * 1.2, wH + 4.45, 0, anjumStoneMat);

    // Stepped outer terrace shoulder (creates the terraced mountain silhouette of Anjum)
    const stepH = 49.5;
    addBox(wing, 8.6, stepH, 14.2, side * 9.2, 0, -1.2, anjumWingSideMat);
    addBox(wing, 1.1, stepH + 0.4, 14.7, side * 12.8, 0, -1.2, anjumStoneMat);
    addBox(wing, 9.2, 1.1, 14.8, side * 9.2, stepH, -1.2, anjumStoneMat);
    addBox(wing, 9.4, 0.42, 15.0, side * 9.2, stepH - 0.5, -1.2, anjumBronzeMat);

    anjumGroup.add(wing);
  });

  anjumGroup.rotation.y = Math.PI * 0.29;
  anjumGroup.position.set(-198, 0, -154);
  groups.push(anjumGroup);

  // =========================================================================
  // 7. فنادق وأبراج الغزة — منارات غزة وجراند مكة
  //    (Al-Ghazza Hotels & Towers — North Side: x=-10, z=-218, peak=102)
  //    Behind Northern Expansion & Plaza, directly opposite the Clock Tower, facing +Z (Haram)
  // =========================================================================
  const ghazzaGroup = new THREE.Group();
  ghazzaGroup.name = 'ghazza-towers';
  const gzPodH = 16.5;

  const ghazzaTowerMat = createAnimatedFacadeMaterial(
    createHotelCurtainTexture(
      {
        stoneDay: '#ebe0cc',
        stoneNight: '#544a3c',
        spandrelDay: '#d9ccb4',
        spandrelNight: '#433b30',
        glassDayTop: '#3e535d',
        glassDayBot: '#25343b',
        glassNightTop: '#162126',
        glassNightBot: '#0e161a',
        trimDay: '#c7a456',
        trimNight: '#8f743b',
        cols: 6,
        rows: 15,
        seed: 8203,
        archedTop: true,
        litRatio: 0.42,
      },
      false,
      maxAniso
    ),
    createHotelCurtainTexture(
      {
        stoneDay: '#ebe0cc',
        stoneNight: '#544a3c',
        spandrelDay: '#d9ccb4',
        spandrelNight: '#433b30',
        glassDayTop: '#3e535d',
        glassDayBot: '#25343b',
        glassNightTop: '#162126',
        glassNightBot: '#0e161a',
        trimDay: '#c7a456',
        trimNight: '#8f743b',
        cols: 6,
        rows: 15,
        seed: 8203,
        archedTop: true,
        litRatio: 0.42,
      },
      true,
      maxAniso
    ),
    { roughness: 0.4, metalness: 0.2, emissiveHex: 0xffe4b0, nightEmissive: 0.56, sunsetEmissive: 0.16 }
  );

  const grandMakkahFacadeMat = createAnimatedFacadeMaterial(
    createHotelCurtainTexture(
      {
        stoneDay: '#e5d3b5',
        stoneNight: '#584836',
        spandrelDay: '#d2bc98',
        spandrelNight: '#45382a',
        glassDayTop: '#453d35',
        glassDayBot: '#2c2620',
        glassNightTop: '#1d1914',
        glassNightBot: '#12100d',
        trimDay: '#c9a148',
        trimNight: '#8f7030',
        cols: 8,
        rows: 11,
        seed: 8247,
        archedTop: true,
        litRatio: 0.4,
      },
      false,
      maxAniso
    ),
    createHotelCurtainTexture(
      {
        stoneDay: '#e5d3b5',
        stoneNight: '#584836',
        spandrelDay: '#d2bc98',
        spandrelNight: '#45382a',
        glassDayTop: '#453d35',
        glassDayBot: '#2c2620',
        glassNightTop: '#1d1914',
        glassNightBot: '#12100d',
        trimDay: '#c9a148',
        trimNight: '#8f7030',
        cols: 8,
        rows: 11,
        seed: 8247,
        archedTop: true,
        litRatio: 0.4,
      },
      true,
      maxAniso
    ),
    { roughness: 0.44, metalness: 0.16, emissiveHex: 0xffe2a8, nightEmissive: 0.54, sunsetEmissive: 0.15 }
  );

  const ghazzaArcadeMat = createAnimatedFacadeMaterial(
    createIslamicArcadePanelTexture('#e8dac0', '#4f4232', '#cca046', 12, 2, 8291, false, maxAniso),
    createIslamicArcadePanelTexture('#e8dac0', '#4f4232', '#cca046', 12, 2, 8291, true, maxAniso),
    { roughness: 0.46, metalness: 0.14, emissiveHex: 0xffd584, nightEmissive: 0.48, sunsetEmissive: 0.14 }
  );

  const ghazzaStoneMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xe9dcc4,
      roughness: 0.52,
      metalness: 0.06,
    })
  );
  const ghazzaSandstoneMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xd9c29e,
      roughness: 0.5,
      metalness: 0.08,
    })
  );

  lightingUpdaters.push((preset) => {
    const isNight = preset === 'night';
    const isSunset = preset === 'sunset';
    ghazzaStoneMat.color.setHex(isNight ? 0x877760 : isSunset ? 0xdec8a8 : 0xe9dcc4);
    ghazzaSandstoneMat.color.setHex(isNight ? 0x76644c : isSunset ? 0xcfb28c : 0xd9c29e);
  });

  // Continuous Al-Ghazza Granite & Sandstone Commercial Podium facing Al-Mas'a / Marwah (-X)
  addBox(ghazzaGroup, 42, 1.8, 80, 0, foundBaseY, 0, sidewalkMat);
  addBox(ghazzaGroup, 39.2, 3.8, 77.2, 0, foundBaseY + 0.4, 0, baseGraniteMat);
  addBox(ghazzaGroup, 38.4, gzPodH - 2.4, 76.0, 0, 2.4, 0, ghazzaArcadeMat);
  addBox(ghazzaGroup, 40.0, 1.2, 77.6, 0, gzPodH, 0, whiteMarbleMat);
  addBox(ghazzaGroup, 40.4, 0.45, 78.0, 0, gzPodH + 1.2, 0, goldMat);
  addRooftopBalustrade(ghazzaGroup, 0, gzPodH + 1.65, 0, 38.8, 76.4, 0.95, ghazzaSandstoneMat, whiteMarbleMat);

  addPointedArchColonnade(ghazzaGroup, {
    axis: 'z',
    fixedCoord: -19.8,
    startCoord: -36.0,
    endCoord: 36.0,
    baseY: 2.4,
    colHeight: 13.8,
    bays: 12,
    facingSign: -1,
    pierMat: ghazzaStoneMat,
    spandrelMat: ghazzaSandstoneMat,
    glassMat: warmLobbyGlassMat,
    trimMat: goldMat,
    pierThickness: 1.05,
    colDepth: 1.25,
  });

  // --- (7.1) Manarat Ghazza Twin Stepped Chamfered Towers (منارات غزة — z = -22 & z = -1) ---
  const buildManaratGhazzaTower = (tx: number, tz: number, w: number, d: number, h: number) => {
    const baseY = gzPodH + 1.65;
    const h1 = h * 0.62;
    const h2 = h * 0.38;

    const s1 = new THREE.Mesh(own(createChamferedBoxGeometry(w, h1, d, w * 0.09)), ghazzaTowerMat);
    s1.position.set(tx, baseY, tz);
    ghazzaGroup.add(s1);
    (
      [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as Array<[number, number]>
    ).forEach(([sx, sz]) => {
      addBox(
        ghazzaGroup,
        2.0,
        h1 + 0.4,
        2.0,
        tx + sx * (w * 0.5 - 0.85),
        baseY,
        tz + sz * (d * 0.5 - 0.85),
        ghazzaStoneMat
      );
    });
    addBox(ghazzaGroup, w + 1.0, 1.0, d + 1.0, tx, baseY + h1, tz, whiteMarbleMat);
    addBox(ghazzaGroup, w + 1.2, 0.42, d + 1.2, tx, baseY + h1 + 1.0, tz, goldMat);

    const w2 = w * 0.84;
    const d2 = d * 0.84;
    const y2 = baseY + h1 + 1.42;
    const s2 = new THREE.Mesh(own(createChamferedBoxGeometry(w2, h2, d2, w2 * 0.08)), ghazzaTowerMat);
    s2.position.set(tx, y2, tz);
    ghazzaGroup.add(s2);

    addBox(ghazzaGroup, w2 + 0.5, 2.8, d2 + 0.5, tx, y2 + h2 - 2.9, tz, ghazzaArcadeMat);
    addBox(ghazzaGroup, w2 + 1.1, 1.2, d2 + 1.1, tx, y2 + h2, tz, whiteMarbleMat);
    addBox(ghazzaGroup, w2 + 1.35, 0.45, d2 + 1.35, tx, y2 + h2 + 1.2, tz, goldMat);

    const lantern = new THREE.Mesh(
      own(new THREE.CylinderGeometry(w2 * 0.24, w2 * 0.27, 2.8, 8)),
      amberLanternGlowMat
    );
    lantern.position.set(tx, y2 + h2 + 3.05, tz);
    const finial = new THREE.Mesh(own(new THREE.CylinderGeometry(0.14, 0.34, 2.6, 8)), goldMat);
    finial.position.set(tx, y2 + h2 + 5.75, tz);
    ghazzaGroup.add(lantern, finial);
  };

  buildManaratGhazzaTower(-1.0, -23.0, 21.0, 20.0, 72.0); // ~94m
  buildManaratGhazzaTower(1.5, -1.0, 22.5, 21.0, 79.0);  // ~102m peak

  // --- (7.2) Grand Makkah Hotel Monumental Block (فندق جراند مكة — z = +24) ---
  const gmBaseY = gzPodH + 1.65;
  const gmW = 24.0;
  const gmD = 26.0;
  const gmH = 44.0; // peak ~67m
  addBox(ghazzaGroup, gmW, gmH, gmD, -0.5, gmBaseY, 24.0, grandMakkahFacadeMat);
  // Classical corner sandstone pilasters & center arched entrance bay facing Al-Marwah (-X)
  [-11.8, 11.8].forEach((pz) => {
    addBox(ghazzaGroup, gmW + 1.1, gmH + 0.6, 2.2, -0.5, gmBaseY, 24.0 + pz, ghazzaStoneMat);
  });
  addBox(ghazzaGroup, 2.2, gmH, 6.4, -12.1, gmBaseY, 24.0, ghazzaSandstoneMat);
  const gmArchGeo = own(createPointedArchSpandrelGeometry(7.6, 12.0, 5.2, 6.2, 10.6, 1.0));
  const gmArch = new THREE.Mesh(gmArchGeo, ghazzaStoneMat);
  gmArch.rotation.y = -Math.PI / 2;
  gmArch.position.set(-13.4, gmBaseY, 24.0);
  const gmArchGlass = new THREE.Mesh(own(new THREE.BoxGeometry(0.45, 11.0, 5.2)), warmLobbyGlassMat);
  gmArchGlass.position.set(-12.85, gmBaseY + 5.5, 24.0);
  ghazzaGroup.add(gmArch, gmArchGlass);

  // Grand Makkah upper cornice, clerestory gallery & illuminated frieze
  addBox(ghazzaGroup, gmW + 1.4, 1.2, gmD + 1.4, -0.5, gmBaseY + gmH, 24.0, ghazzaStoneMat);
  addBox(ghazzaGroup, gmW + 1.7, 0.45, gmD + 1.7, -0.5, gmBaseY + gmH + 1.2, 24.0, goldMat);
  addBox(ghazzaGroup, gmW - 2.4, 3.6, gmD - 2.4, -0.5, gmBaseY + gmH + 1.65, 24.0, ghazzaArcadeMat);
  addBox(ghazzaGroup, gmW - 1.6, 0.9, gmD - 1.6, -0.5, gmBaseY + gmH + 5.25, 24.0, whiteMarbleMat);

  ghazzaGroup.rotation.y = Math.PI / 2;
  ghazzaGroup.position.set(-10, 0, -218);
  groups.push(ghazzaGroup);

  const applyLighting = (preset: LightingPreset) => {
    for (let i = 0; i < lightingUpdaters.length; i++) {
      lightingUpdaters[i](preset);
    }
  };
  applyLighting(initialPreset);

  return { groups, applyLighting };
}
