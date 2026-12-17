import * as THREE from 'three';
import type { LightingPreset } from './typesAndPaths';

export interface ClockTowerBuildParams {
  own: <T extends { dispose: () => void }>(res: T) => T;
  maxAniso: number;
  centerX: number;
  centerZ: number;
  foundBaseY: number;
  clockHandPivots: Array<{ hourPivot: THREE.Group; minutePivot: THREE.Group }>;
  sidewalkMat: THREE.Material;
  baseGraniteMat: THREE.Material;
  initialPreset: LightingPreset;
}

export interface ClockTowerBuildOutput {
  group: THREE.Group;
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

/** Deterministic PRNG so warm hotel windows stay consistent across sessions */
function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

/** Draw subtle sage-limestone ashlar masonry texture matching Abraj Al-Bait stonework */
function createLimestoneTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#cfdccf';
  ctx.fillRect(0, 0, 512, 512);

  const rand = seededRand(4011);
  const rows = 16;
  const cols = 8;
  const rh = 512 / rows;
  const cw = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const shade = Math.floor((rand() - 0.5) * 14);
      const red = Math.min(255, Math.max(0, 205 + shade));
      const grn = Math.min(255, Math.max(0, 222 + shade));
      const blu = Math.min(255, Math.max(0, 206 + shade));
      ctx.fillStyle = `rgb(${red},${grn},${blu})`;
      ctx.fillRect(col * cw + offset + 1, r * rh + 1, cw - 2, rh - 2);
    }
    ctx.fillStyle = 'rgba(92, 118, 100, 0.24)';
    ctx.fillRect(0, r * rh, 512, 1.4);
  }
  return makeTex(c, maxAniso, 2, 4, true);
}

/**
 * Rich emerald-jade reflective hotel curtain-wall glass with pale sage-limestone mullions
 * giving the entire Abraj Al-Bait / Clock Tower complex its unmistakable greenish tone.
 */
function createCurtainWallTexture(
  maxAniso: number,
  isNight: boolean,
  cols = 8,
  rows = 18,
  seed = 7711
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 1024);
  // Pale sage-limestone frame backing
  ctx.fillStyle = isNight ? '#34473e' : '#c6d5c5';
  ctx.fillRect(0, 0, 512, 1024);

  const rand = seededRand(seed);
  const padX = 12;
  const cellW = (512 - padX * 2) / cols;
  const cellH = 1024 / rows;

  for (let r = 0; r < rows; r++) {
    const y = r * cellH;
    // Spandrel sage-stone / jade-bronze horizontal slab band
    ctx.fillStyle = isNight ? '#283830' : '#b4c7b5';
    ctx.fillRect(0, y, 512, cellH * 0.24);
    ctx.fillStyle = isNight ? '#6e8c5b' : '#b79e54';
    ctx.fillRect(0, y + cellH * 0.22, 512, 2.2);

    const wy = y + cellH * 0.26;
    const wh = cellH * 0.70;

    for (let col = 0; col < cols; col++) {
      const wx = padX + col * cellW + 4;
      const ww = cellW - 8;
      const litRoll = rand();

      if (isNight && litRoll < 0.34) {
        const warmGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        if (litRoll < 0.14) {
          warmGrad.addColorStop(0, '#fff3c4');
          warmGrad.addColorStop(1, '#ecc167');
        } else {
          warmGrad.addColorStop(0, '#f5db9a');
          warmGrad.addColorStop(1, '#c49644');
        }
        ctx.fillStyle = warmGrad;
        ctx.fillRect(wx, wy, ww, wh);
      } else {
        const gGrad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        if (isNight) {
          gGrad.addColorStop(0, '#0f3d32');
          gGrad.addColorStop(0.55, '#165848');
          gGrad.addColorStop(1, '#092c24');
        } else {
          const shift = Math.floor((rand() - 0.5) * 16);
          gGrad.addColorStop(0, `rgb(${36 + shift}, ${122 + shift}, ${96 + shift})`);
          gGrad.addColorStop(0.5, `rgb(${54 + shift}, ${148 + shift}, ${116 + shift})`);
          gGrad.addColorStop(1, `rgb(${26 + shift}, ${98 + shift}, ${76 + shift})`);
        }
        ctx.fillStyle = gGrad;
        ctx.fillRect(wx, wy, ww, wh);

        // Diagonal sky specular sheen across daytime emerald-jade glass
        if (!isNight && (r + col) % 3 === 0) {
          ctx.fillStyle = 'rgba(208, 245, 228, 0.22)';
          ctx.beginPath();
          ctx.moveTo(wx, wy + wh * 0.15);
          ctx.lineTo(wx + ww * 0.65, wy);
          ctx.lineTo(wx + ww, wy);
          ctx.lineTo(wx, wy + wh * 0.58);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Fine dark green-bronze vertical center mullion inside each hotel bay
      ctx.fillStyle = isNight ? 'rgba(12, 28, 22, 0.78)' : 'rgba(34, 62, 50, 0.5)';
      ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      // Subtle pointed-arch Islamic transom silhouette on every 6th floor
      if (r % 6 === 0) {
        ctx.strokeStyle = isNight ? '#c9ad56' : '#b79846';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(wx, wy + wh * 0.4);
        ctx.quadraticCurveTo(wx + ww * 0.5, wy - wh * 0.08, wx + ww, wy + wh * 0.4);
        ctx.stroke();
      }
    }
  }
  return makeTex(c, maxAniso, 1, 1, true);
}

/** Grand tiered sage-stone & emerald-glazed podium arcade texture */
function createPodiumArcadeTexture(
  maxAniso: number,
  isNight: boolean,
  repeatX = 1
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  ctx.fillStyle = isNight ? '#3c4c42' : '#cfdccc';
  ctx.fillRect(0, 0, 1024, 512);

  // Horizontal stepped stone & gold bands
  const bands = [0, 148, 304, 466];
  bands.forEach((by) => {
    ctx.fillStyle = isNight ? '#2b3930' : '#b5c8b4';
    ctx.fillRect(0, by, 1024, 18);
    ctx.fillStyle = isNight ? '#b59444' : '#c9a44b';
    ctx.fillRect(0, by + 18, 1024, 4);
  });

  const rand = seededRand(9021);
  const tiers = [
    { y: 36, h: 100, cols: 12 },
    { y: 184, h: 108, cols: 10 },
    { y: 340, h: 114, cols: 8 },
  ];

  tiers.forEach((tier, tIdx) => {
    const cw = 1024 / tier.cols;
    for (let i = 0; i < tier.cols; i++) {
      const cx = i * cw + cw * 0.5;
      const aw = cw * 0.64;
      const ax = cx - aw * 0.5;
      const ay = tier.y;
      const ah = tier.h;

      // Stone arch surround
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ax - 5, ay + ah);
      ctx.lineTo(ax - 5, ay + ah * 0.36);
      ctx.quadraticCurveTo(cx, ay - ah * 0.12, ax + aw + 5, ay + ah * 0.36);
      ctx.lineTo(ax + aw + 5, ay + ah);
      ctx.closePath();
      ctx.fillStyle = isNight ? '#24312a' : '#9eb5a0';
      ctx.fill();
      ctx.restore();

      // Inner pointed arch emerald-tinted glazing
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ax, ay + ah);
      ctx.lineTo(ax, ay + ah * 0.38);
      ctx.quadraticCurveTo(cx, ay - ah * 0.06, ax + aw, ay + ah * 0.38);
      ctx.lineTo(ax + aw, ay + ah);
      ctx.closePath();
      const lit = isNight && (tIdx === 2 || rand() < 0.65);
      const grad = ctx.createLinearGradient(cx, ay, cx, ay + ah);
      if (lit) {
        grad.addColorStop(0, '#ffe8a3');
        grad.addColorStop(0.65, '#eab354');
        grad.addColorStop(1, '#b87c2c');
      } else if (isNight) {
        grad.addColorStop(0, '#103b31');
        grad.addColorStop(1, '#08231c');
      } else {
        grad.addColorStop(0, '#1e5e4b');
        grad.addColorStop(0.55, '#2b7d64');
        grad.addColorStop(1, '#154436');
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#c8a146';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Decorative vertical mullions inside arch
      ctx.strokeStyle = isNight ? 'rgba(65,45,20,0.45)' : 'rgba(205, 228, 212, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, ay + ah * 0.14);
      ctx.lineTo(cx, ay + ah);
      ctx.moveTo(ax, ay + ah * 0.56);
      ctx.lineTo(ax + aw, ay + ah * 0.56);
      ctx.stroke();
      ctx.restore();

      // Pier vertical relief flutes
      ctx.fillStyle = isNight ? '#334238' : '#dde8db';
      ctx.fillRect(i * cw + 2, ay, 5, ah);
    }
  });

  // Top emerald & gold crenellation frieze
  ctx.fillStyle = isNight ? '#13362a' : '#1b5040';
  ctx.fillRect(0, 0, 1024, 16);
  for (let x = 8; x < 1024; x += 24) {
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(x, 3, 12, 10);
  }
  return makeTex(c, maxAniso, repeatX, 1, true);
}

/** Deep Royal Emerald Entrance Portal Banner */
function createRoyalPortalBannerTexture(maxAniso: number, isNight: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 192);
  const bg = ctx.createLinearGradient(0, 0, 0, 192);
  if (isNight) {
    bg.addColorStop(0, '#045740');
    bg.addColorStop(0.5, '#07805e');
    bg.addColorStop(1, '#044b37');
  } else {
    bg.addColorStop(0, '#0d543f');
    bg.addColorStop(0.5, '#136b51');
    bg.addColorStop(1, '#0b4735');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 192);

  // Double gold ornate frame
  ctx.strokeStyle = '#e5c158';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 1004, 172);
  ctx.strokeStyle = '#9c7822';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 980, 148);

  [
    [42, 42],
    [982, 42],
    [42, 150],
    [982, 150],
  ].forEach(([rx, ry]) => {
    ctx.fillStyle = '#f2d16b';
    ctx.beginPath();
    ctx.arc(rx, ry, 8, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 58px "Amiri", "Scheherazade New", "Noto Naskh Arabic", serif';
  ctx.shadowColor = isNight ? 'rgba(255, 240, 170, 0.85)' : 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = isNight ? 18 : 6;
  ctx.fillStyle = isNight ? '#fff3c4' : '#f3d26b';
  ctx.fillText('وقف الملك عبدالعزيز للحرمين الشريفين', 512, 98);
  return makeTex(c, maxAniso);
}

/** Deep Royal Emerald-Jade Gilded Pointed-Arch Transition Crown Texture */
function createEmeraldArchCrownTexture(maxAniso: number, isNight: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  if (isNight) {
    bg.addColorStop(0, '#0b3b2d');
    bg.addColorStop(0.5, '#125440');
    bg.addColorStop(1, '#083024');
  } else {
    bg.addColorStop(0, '#144c3b');
    bg.addColorStop(0.5, '#1d644e');
    bg.addColorStop(1, '#114032');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Horizontal gilded lattice belts
  [0, 232, 482].forEach((by) => {
    ctx.fillStyle = '#cfa33e';
    ctx.fillRect(0, by, 1024, 28);
    ctx.fillStyle = '#184e3c';
    for (let x = 8; x < 1024; x += 28) {
      ctx.fillRect(x, by + 6, 14, 16);
    }
  });

  const rows = [
    { y: 40, h: 180, count: 9 },
    { y: 274, h: 196, count: 7 },
  ];
  rows.forEach((row) => {
    const cw = 1024 / row.count;
    for (let i = 0; i < row.count; i++) {
      const cx = i * cw + cw * 0.5;
      const aw = cw * 0.72;
      const ax = cx - aw * 0.5;
      const ay = row.y;
      const ah = row.h;

      ctx.fillStyle = '#d4af37';
      ctx.beginPath();
      ctx.arc(ax + 8, ay + 18, 6, 0, Math.PI * 2);
      ctx.arc(ax + aw - 8, ay + 18, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(ax, ay + ah);
      ctx.lineTo(ax, ay + ah * 0.42);
      ctx.bezierCurveTo(ax, ay + ah * 0.14, cx - aw * 0.18, ay + 4, cx, ay);
      ctx.bezierCurveTo(cx + aw * 0.18, ay + 4, ax + aw, ay + ah * 0.14, ax + aw, ay + ah * 0.42);
      ctx.lineTo(ax + aw, ay + ah);
      ctx.closePath();

      const nicheGrad = ctx.createLinearGradient(cx, ay, cx, ay + ah);
      if (isNight) {
        nicheGrad.addColorStop(0, '#10b981');
        nicheGrad.addColorStop(0.55, '#076b4f');
        nicheGrad.addColorStop(1, '#083a2c');
      } else {
        nicheGrad.addColorStop(0, '#0f3b2e');
        nicheGrad.addColorStop(0.55, '#174f3f');
        nicheGrad.addColorStop(1, '#0a2b22');
      }
      ctx.fillStyle = nicheGrad;
      ctx.fill();

      ctx.strokeStyle = isNight ? '#f0cf65' : '#dbb247';
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(219, 178, 71, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx, ay + ah * 0.25);
      ctx.lineTo(cx, ay + ah);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, ay + ah * 0.28, aw * 0.15, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
  return makeTex(c, maxAniso);
}

/** 4-sided Illuminated Emerald & Gold Arabic Calligraphy Frieze below Clock Housing */
function createCalligraphyFriezeTexture(
  text: string,
  maxAniso: number,
  isNight: boolean
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 160);
  const bg = ctx.createLinearGradient(0, 0, 0, 160);
  if (isNight) {
    bg.addColorStop(0, '#059669');
    bg.addColorStop(0.5, '#10b981');
    bg.addColorStop(1, '#047857');
  } else {
    bg.addColorStop(0, '#0f523e');
    bg.addColorStop(0.5, '#166b51');
    bg.addColorStop(1, '#0c4534');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 160);

  ctx.strokeStyle = isNight ? 'rgba(255,255,255,0.14)' : 'rgba(218, 179, 78, 0.16)';
  ctx.lineWidth = 1.5;
  for (let x = -160; x < 1184; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 160, 160);
    ctx.moveTo(x + 160, 0);
    ctx.lineTo(x, 160);
    ctx.stroke();
  }

  ctx.fillStyle = isNight ? '#a7f3d0' : '#deb84a';
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillRect(0, 146, 1024, 14);
  ctx.strokeStyle = isNight ? '#064e3b' : '#7a5c18';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 988, 124);

  [54, 970].forEach((dx) => {
    ctx.save();
    ctx.translate(dx, 80);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = isNight ? '#ecfdf5' : '#e6c155';
    ctx.fillRect(-16, -16, 32, 32);
    ctx.fillStyle = isNight ? '#047857' : '#0f4c3a';
    ctx.fillRect(-8, -8, 16, 16);
    ctx.restore();
  });

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 54px "Amiri", "Scheherazade New", "Noto Naskh Arabic", serif';
  ctx.shadowColor = isNight ? 'rgba(255,255,255,0.92)' : 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = isNight ? 16 : 5;
  ctx.fillStyle = isNight ? '#ffffff' : '#f3d26c';
  ctx.fillText(text, 512, 82);
  return makeTex(c, maxAniso);
}

/** 1024×1024 Makkah Royal Clock Dial with Emerald-Green Filigree Spandrels, Saw-tooth Ring & Saudi Emblem */
function createClockDialTexture(maxAniso: number, isNight: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 1024);
  const cx = 512;
  const cy = 512;
  const dialR = 428;

  // 1. Emerald-green corner spandrel backing (day & night!)
  const spGrad = ctx.createRadialGradient(cx, cy, 380, cx, cy, 720);
  if (isNight) {
    spGrad.addColorStop(0, '#07523d');
    spGrad.addColorStop(0.55, '#0b4232');
    spGrad.addColorStop(1, '#092e23');
  } else {
    spGrad.addColorStop(0, '#135742');
    spGrad.addColorStop(0.55, '#196b52');
    spGrad.addColorStop(1, '#0e4434');
  }
  ctx.fillStyle = spGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  ctx.strokeStyle = isNight ? 'rgba(110, 231, 183, 0.28)' : 'rgba(224, 187, 86, 0.34)';
  ctx.lineWidth = 3;
  for (let i = -1024; i < 2048; i += 36) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 1024, 1024);
    ctx.moveTo(i + 1024, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
  }

  [
    [104, 104],
    [920, 104],
    [104, 920],
    [920, 920],
  ].forEach(([rx, ry]) => {
    const rGrad = ctx.createRadialGradient(rx, ry, 8, rx, ry, 76);
    rGrad.addColorStop(0, isNight ? '#fef08a' : '#f7dd7c');
    rGrad.addColorStop(0.55, '#c99b32');
    rGrad.addColorStop(1, isNight ? '#065f46' : '#0d4736');
    ctx.fillStyle = rGrad;
    ctx.beginPath();
    ctx.arc(rx, ry, 72, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isNight ? '#064e3b' : '#0c4031';
    for (let s = 0; s < 2; s++) {
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate((s * Math.PI) / 4);
      ctx.fillRect(-34, -34, 68, 68);
      ctx.restore();
    }
    ctx.fillStyle = '#f4d46c';
    ctx.beginPath();
    ctx.arc(rx, ry, 22, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.strokeStyle = isNight ? '#d4af37' : '#e5be52';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 1006, 1006);
  ctx.strokeStyle = '#7c5d19';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 976, 976);

  // 2. Sculpted Outer Gold Bezel & Emerald-Backed Saw-Tooth Ring
  const bezGrad = ctx.createRadialGradient(cx, cy, dialR - 8, cx, cy, dialR + 46);
  bezGrad.addColorStop(0, '#f9e38a');
  bezGrad.addColorStop(0.45, '#cfa236');
  bezGrad.addColorStop(0.85, '#7e5d18');
  bezGrad.addColorStop(1, '#e8c456');
  ctx.beginPath();
  ctx.arc(cx, cy, dialR + 44, 0, Math.PI * 2);
  ctx.fillStyle = bezGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, dialR + 18, 0, Math.PI * 2);
  ctx.fillStyle = isNight ? '#043c2c' : '#0b4636';
  ctx.fill();

  const teeth = 48;
  for (let t = 0; t < teeth; t++) {
    const a0 = (t / teeth) * Math.PI * 2;
    const a1 = ((t + 0.5) / teeth) * Math.PI * 2;
    const a2 = ((t + 1) / teeth) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a0) * (dialR + 18), cy + Math.sin(a0) * (dialR + 18));
    ctx.lineTo(cx + Math.cos(a1) * (dialR - 1), cy + Math.sin(a1) * (dialR - 1));
    ctx.lineTo(cx + Math.cos(a2) * (dialR + 18), cy + Math.sin(a2) * (dialR + 18));
    ctx.closePath();
    ctx.fillStyle = t % 2 === 0 ? '#f0cf65' : '#c79b30';
    ctx.fill();
  }

  // 3. Circular Clock Dial (Day: soft mint-pearl mosaic / Night: vivid emerald-mint LED mosaic)
  const dialGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, dialR);
  if (isNight) {
    dialGrad.addColorStop(0, '#6ee7b7');
    dialGrad.addColorStop(0.55, '#34d399');
    dialGrad.addColorStop(1, '#10b981');
  } else {
    dialGrad.addColorStop(0, '#f3faf6');
    dialGrad.addColorStop(0.7, '#e2f1e9');
    dialGrad.addColorStop(1, '#cde4d8');
  }
  ctx.beginPath();
  ctx.arc(cx, cy, dialR, 0, Math.PI * 2);
  ctx.fillStyle = dialGrad;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = isNight ? '#065f46' : '#0f5c45';
  ctx.stroke();

  ctx.save();
  ctx.strokeStyle = isNight ? 'rgba(255,255,255,0.18)' : 'rgba(28, 108, 82, 0.2)';
  ctx.lineWidth = 2.5;
  [398, 250, 176].forEach((r) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.strokeStyle = isNight ? 'rgba(236, 253, 245, 0.14)' : 'rgba(26, 118, 88, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52);
    ctx.lineTo(cx + Math.cos(a) * 246, cy + Math.sin(a) * 246);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Fine outer minute ticks
  for (let m = 0; m < 60; m++) {
    if (m % 5 === 0) continue;
    const ang = (m / 60) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = isNight ? 'rgba(240,253,244,0.82)' : '#1c3b31';
    ctx.fillRect(398, -3, 24, 6);
    ctx.restore();
  }

  // 5. 12 Fluted Radiating Hour Marker Bars
  for (let h = 0; h < 12; h++) {
    const ang = (h / 12) * Math.PI * 2 - Math.PI / 2;
    const isCardinal = h % 3 === 0;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);

    const rInner = isCardinal ? 258 : 272;
    const rOuter = 412;
    const len = rOuter - rInner;

    if (isNight) {
      const wHalf = isCardinal ? 22 : 16;
      ctx.fillStyle = '#065f46';
      ctx.fillRect(rInner - 4, -wHalf - 3, len + 8, (wHalf + 3) * 2);
      ctx.fillStyle = '#f8fffc';
      ctx.fillRect(rInner, -wHalf, len, wHalf * 2);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(rInner + 6, -3.5, len - 12, 7);
    } else if (isCardinal) {
      ctx.fillStyle = '#142c24';
      ctx.fillRect(rInner, -22, len, 13);
      ctx.fillRect(rInner, 9, len, 13);
      ctx.fillStyle = '#2d6854';
      ctx.fillRect(rInner + 14, -4.5, len - 24, 9);
      ctx.fillStyle = '#b9933c';
      ctx.fillRect(rInner, -24.5, len, 2.5);
      ctx.fillRect(rInner, 22, len, 2.5);
    } else {
      ctx.fillStyle = '#142c24';
      ctx.fillRect(rInner, -16, len, 10);
      ctx.fillRect(rInner, 6, len, 10);
      ctx.fillStyle = '#38705c';
      ctx.fillRect(rInner + 14, -2.5, len - 24, 5);
    }
    ctx.restore();
  }

  // 6. Golden Saudi National Emblem (Palm Tree + Crossed Swords)
  ctx.save();
  ctx.translate(cx, cy - 110);
  const embColor = isNight ? '#f0fdf4' : '#0f5c43';
  const embHi = isNight ? '#fef9c3' : '#d4a63a';
  ctx.fillStyle = embColor;
  ctx.strokeStyle = embColor;

  ctx.beginPath();
  ctx.moveTo(-7, 26);
  ctx.lineTo(-4, -34);
  ctx.lineTo(4, -34);
  ctx.lineTo(7, 26);
  ctx.closePath();
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  [-1, 1].forEach((dir) => {
    [
      [58, -54, 28, -58],
      [68, -28, 36, -42],
      [62, -4, 34, -22],
      [44, 10, 22, -10],
    ].forEach(([ex, ey, qx, qy]) => {
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.quadraticCurveTo(dir * qx, qy, dir * ex, ey);
      ctx.stroke();
    });
  });
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(0, -68);
  ctx.stroke();

  ctx.lineWidth = 7.5;
  ctx.strokeStyle = embHi;
  ctx.beginPath();
  ctx.moveTo(-64, 58);
  ctx.quadraticCurveTo(0, 44, 56, 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(64, 58);
  ctx.quadraticCurveTo(0, 44, -56, 4);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-58, 42);
  ctx.lineTo(-42, 62);
  ctx.moveTo(58, 42);
  ctx.lineTo(42, 62);
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fillStyle = isNight ? '#047857' : '#0f5e46';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fillStyle = isNight ? '#ecfdf5' : '#f4d571';
  ctx.fill();

  return makeTex(c, maxAniso);
}

/** Emerald-Green Stepped Curved-Ogee Gable Calligraphy Texture ("الله أكبر" N/S, Shahada E/W) */
function createGableCalligraphyTexture(
  variant: 'takbir' | 'shahada',
  maxAniso: number,
  isNight: boolean
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  if (isNight) {
    bg.addColorStop(0, '#059669');
    bg.addColorStop(0.5, '#10b981');
    bg.addColorStop(1, '#047857');
  } else {
    bg.addColorStop(0, '#0f5c46');
    bg.addColorStop(0.55, '#167559');
    bg.addColorStop(1, '#0c4b39');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  ctx.strokeStyle = isNight ? 'rgba(255,255,255,0.12)' : 'rgba(218, 185, 86, 0.22)';
  ctx.lineWidth = 2;
  for (let x = -512; x < 1536; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 512, 512);
    ctx.moveTo(x + 512, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  ctx.strokeStyle = isNight ? '#a7f3d0' : '#deb84a';
  ctx.lineWidth = 14;
  ctx.strokeRect(20, 20, 984, 472);

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (variant === 'takbir') {
    ctx.shadowColor = isNight ? 'rgba(255,255,255,0.95)' : 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = isNight ? 24 : 6;
    ctx.fillStyle = isNight ? '#ffffff' : '#f7f3df';
    ctx.strokeStyle = isNight ? '#d1fae5' : '#cfa236';
    ctx.lineWidth = 5;

    ctx.font = 'bold 215px "Amiri", "Scheherazade New", "Noto Naskh Arabic", serif';
    ctx.strokeText('الله', 680, 272);
    ctx.fillText('الله', 680, 272);

    ctx.save();
    ctx.translate(310, 286);
    ctx.rotate(-0.07);
    ctx.font = 'bold 165px "Amiri", "Scheherazade New", "Noto Naskh Arabic", serif';
    ctx.strokeText('أكبر', 0, 0);
    ctx.fillText('أكبر', 0, 0);
    ctx.restore();

    ctx.shadowBlur = 0;
    ctx.fillStyle = isNight ? '#fef08a' : '#e8c456';
    ctx.beginPath();
    ctx.arc(512, 92, 16, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.shadowColor = isNight ? 'rgba(255,255,255,0.95)' : 'rgba(0,0,0,0.38)';
    ctx.shadowBlur = isNight ? 20 : 5;
    ctx.fillStyle = isNight ? '#ffffff' : '#f7f3df';
    ctx.strokeStyle = isNight ? '#d1fae5' : '#cfa236';
    ctx.lineWidth = 3.5;

    ctx.font = 'bold 98px "Amiri", "Scheherazade New", "Noto Naskh Arabic", serif';
    ctx.strokeText('لا إله إلا الله', 512, 206);
    ctx.fillText('لا إله إلا الله', 512, 206);

    ctx.font = 'bold 90px "Amiri", "Scheherazade New", "Noto Naskh Arabic", serif';
    ctx.strokeText('محمد رسول الله', 512, 344);
    ctx.fillText('محمد رسول الله', 512, 344);
  }

  return makeTex(c, maxAniso);
}

/** Corner turret oval emerald & gold calligraphy plaque ("سبحان الله") */
function createTurretOvalTexture(maxAniso: number, isNight: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 384);
  ctx.clearRect(0, 0, 256, 384);

  ctx.beginPath();
  ctx.ellipse(128, 192, 114, 174, 0, 0, Math.PI * 2);
  ctx.fillStyle = isNight ? '#059669' : '#105440';
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = isNight ? '#fef08a' : '#e0b84b';
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isNight ? '#ffffff' : '#f5d674';
  ctx.font = 'bold 54px "Amiri", "Noto Naskh Arabic", serif';
  ctx.fillText('سبحان', 128, 152);
  ctx.fillText('الله', 128, 232);
  return makeTex(c, maxAniso);
}

/** Faceted emerald-jade glass diamond-diagrid texture for the bulbous jewel dome */
function createJewelDomeTexture(maxAniso: number, isNight: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  const cols = 16;
  const rows = 8;
  const cw = 1024 / cols;
  const ch = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const cx = (col + 0.5) * cw;
      const cy = (r + 0.5) * ch;
      const shade = ((r + col) % 2 === 0 ? 1 : -1) * 14;
      const grad = ctx.createLinearGradient(cx - cw * 0.5, cy - ch * 0.5, cx + cw * 0.5, cy + ch * 0.5);
      if (isNight) {
        grad.addColorStop(0, `rgb(${18 + shade}, ${206 + shade}, ${146 + shade})`);
        grad.addColorStop(0.5, `rgb(${14 + shade}, ${166 + shade}, ${118 + shade})`);
        grad.addColorStop(1, `rgb(${8}, ${112 + shade}, ${82 + shade})`);
      } else {
        grad.addColorStop(0, `rgb(${26 + shade}, ${152 + shade}, ${114 + shade})`);
        grad.addColorStop(0.5, `rgb(${18 + shade}, ${120 + shade}, ${90 + shade})`);
        grad.addColorStop(1, `rgb(${12}, ${86 + shade}, ${66 + shade})`);
      }
      ctx.fillStyle = grad;
      ctx.fillRect(col * cw, r * ch, cw, ch);

      ctx.beginPath();
      ctx.moveTo(cx, r * ch);
      ctx.lineTo((col + 1) * cw, cy);
      ctx.lineTo(cx, (r + 1) * ch);
      ctx.lineTo(col * cw, cy);
      ctx.closePath();
      ctx.fillStyle = isNight ? 'rgba(167, 243, 208, 0.28)' : 'rgba(148, 236, 204, 0.26)';
      ctx.fill();
      ctx.strokeStyle = isNight ? '#fde68a' : '#e0b748';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
  }
  return makeTex(c, maxAniso, 1, 1, true);
}

/** Build the stepped curved-ogee gable shape (centered in X, bottom at Y = 0) */
function createOgeeGableShape(halfW: number, shoulderH: number, peakH: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-halfW, 0);
  s.lineTo(-halfW, shoulderH * 0.65);
  s.lineTo(-halfW * 0.86, shoulderH * 0.65);
  s.lineTo(-halfW * 0.86, shoulderH);
  s.bezierCurveTo(
    -halfW * 0.56,
    shoulderH * 1.04,
    -halfW * 0.24,
    peakH * 0.72,
    0,
    peakH
  );
  s.bezierCurveTo(
    halfW * 0.24,
    peakH * 0.72,
    halfW * 0.56,
    shoulderH * 1.04,
    halfW * 0.86,
    shoulderH
  );
  s.lineTo(halfW * 0.86, shoulderH * 0.65);
  s.lineTo(halfW, shoulderH * 0.65);
  s.lineTo(halfW, 0);
  s.closePath();
  return s;
}

/** Extrudes a 3D pointed Islamic arch spandrel frame for the Abraj Al-Bait podium colonnade */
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
 * Builds the authentic 7-tower Abraj Al-Bait / Makkah Royal Clock Tower complex:
 * - Continuous tiered sage-limestone & granite podium with 3-tier 3D pointed-arch colonnades, Royal Portal & stepped central terrace
 * - 7 integrated, free-standing towers rising in an authentic staggered 3D cluster:
 *   1. Central Makkah Royal Clock Tower (rear center, peak ≈ 260m, emerald-jade glass, royal emerald/gold crown, 4 dials & crescent)
 *   2 & 3. Twin Front Inner Towers (protruding forward flanking the central terrace, scalloped white tent roofs, peak ≈ 120.5m)
 *   4 & 5. Twin Rear Inner Towers (Hajar & Al-Maqam behind & outward, tallest flanking pair, scalloped white tent roofs, peak ≈ 149.5m)
 *   6 & 7. Twin Massive Outer Chamfered Wing Towers (wider faceted monumental slabs, flat emerald/stone arcade crowns, peak ≈ 131m)
 * - Cohesive green-leaning royal Islamic palette + full Day / Sunset / Night transitions.
 */
export function buildMakkahClockTower(params: ClockTowerBuildParams): ClockTowerBuildOutput {
  const {
    own,
    maxAniso,
    centerX: clkX,
    centerZ: clkZ,
    foundBaseY,
    clockHandPivots,
    sidewalkMat,
    baseGraniteMat,
    initialPreset,
  } = params;

  const group = new THREE.Group();
  group.name = 'clock-tower';

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    bottomY: number,
    z: number,
    mat: THREE.Material
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(own(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, bottomY + h * 0.5, z);
    parent.add(mesh);
    return mesh;
  };

  const cornerSigns: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];

  // =========================================================================
  // 1. PROCEDURAL TEXTURES (DAY & NIGHT VARIANTS) & GREEN-LEANING PBR MATERIALS
  // =========================================================================
  const limestoneTex = own(createLimestoneTexture(maxAniso));
  const shaftDayTex = own(createCurtainWallTexture(maxAniso, false, 11, 18, 7711));
  const shaftNightTex = own(createCurtainWallTexture(maxAniso, true, 11, 18, 7711));
  const wingDayTex = own(createCurtainWallTexture(maxAniso, false, 9, 17, 4423));
  const wingNightTex = own(createCurtainWallTexture(maxAniso, true, 9, 17, 4423));
  const podiumDayTex = own(createPodiumArcadeTexture(maxAniso, false, 2.5));
  const podiumNightTex = own(createPodiumArcadeTexture(maxAniso, true, 2.5));
  const portalBannerDayTex = own(createRoyalPortalBannerTexture(maxAniso, false));
  const portalBannerNightTex = own(createRoyalPortalBannerTexture(maxAniso, true));
  const emeraldArchDayTex = own(createEmeraldArchCrownTexture(maxAniso, false));
  const emeraldArchNightTex = own(createEmeraldArchCrownTexture(maxAniso, true));

  const friezeNSDayTex = own(
    createCalligraphyFriezeTexture('ربنا تقبل منا إنك أنت السميع العليم', maxAniso, false)
  );
  const friezeNSNightTex = own(
    createCalligraphyFriezeTexture('ربنا تقبل منا إنك أنت السميع العليم', maxAniso, true)
  );
  const friezeEWDayTex = own(
    createCalligraphyFriezeTexture('وقف الملك عبدالعزيز للحرمين الشريفين', maxAniso, false)
  );
  const friezeEWNightTex = own(
    createCalligraphyFriezeTexture('وقف الملك عبدالعزيز للحرمين الشريفين', maxAniso, true)
  );

  const dialDayTex = own(createClockDialTexture(maxAniso, false));
  const dialNightTex = own(createClockDialTexture(maxAniso, true));
  const gableTakbirDayTex = own(createGableCalligraphyTexture('takbir', maxAniso, false));
  const gableTakbirNightTex = own(createGableCalligraphyTexture('takbir', maxAniso, true));
  const gableShahadaDayTex = own(createGableCalligraphyTexture('shahada', maxAniso, false));
  const gableShahadaNightTex = own(createGableCalligraphyTexture('shahada', maxAniso, true));
  const turretOvalDayTex = own(createTurretOvalTexture(maxAniso, false));
  const turretOvalNightTex = own(createTurretOvalTexture(maxAniso, true));
  const jewelDomeDayTex = own(createJewelDomeTexture(maxAniso, false));
  const jewelDomeNightTex = own(createJewelDomeTexture(maxAniso, true));

  // Pale celadon / sage-tinted limestone matching the greenish Abraj Al-Bait stonework
  const sandStoneMat = own(
    new THREE.MeshStandardMaterial({
      map: limestoneTex,
      color: 0xd0ded0,
      roughness: 0.58,
      metalness: 0.05,
    })
  );
  const creamTrimMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xe3ece2,
      roughness: 0.44,
      metalness: 0.06,
    })
  );
  const whiteTentMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xf0f7f2,
      roughness: 0.42,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const royalEmeraldSlateMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x16382d,
      roughness: 0.44,
      metalness: 0.24,
    })
  );
  const ablaqCreamMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xdde8dc,
      roughness: 0.46,
      metalness: 0.06,
    })
  );
  const deepEmeraldMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x134a39,
      roughness: 0.38,
      metalness: 0.26,
    })
  );
  const royalGoldMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xe1ba4c,
      roughness: 0.26,
      metalness: 0.72,
      emissive: new THREE.Color(0x523c0a),
      emissiveIntensity: 0.2,
    })
  );
  const crescentGoldMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xf4cf58,
      roughness: 0.2,
      metalness: 0.78,
      emissive: new THREE.Color(0xd9a726),
      emissiveIntensity: 0.32,
    })
  );
  const warmVestibuleMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xffebb8,
      emissive: new THREE.Color(0xf5b841),
      emissiveIntensity: 0.85,
      roughness: 0.3,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const emeraldGlassMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x176e54,
      roughness: 0.14,
      metalness: 0.5,
      emissive: new THREE.Color(0x0b523d),
      emissiveIntensity: 0.2,
    })
  );
  const shaftCurtainMat = own(
    new THREE.MeshStandardMaterial({
      map: shaftDayTex,
      roughness: 0.26,
      metalness: 0.38,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const wingCurtainMat = own(
    new THREE.MeshStandardMaterial({
      map: wingDayTex,
      roughness: 0.28,
      metalness: 0.36,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const podiumArcadeMat = own(
    new THREE.MeshStandardMaterial({
      map: podiumDayTex,
      roughness: 0.5,
      metalness: 0.12,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const portalBannerMat = own(
    new THREE.MeshStandardMaterial({
      map: portalBannerDayTex,
      roughness: 0.32,
      metalness: 0.16,
      emissive: new THREE.Color(0x14532d),
      emissiveIntensity: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const emeraldArchCrownMat = own(
    new THREE.MeshStandardMaterial({
      map: emeraldArchDayTex,
      roughness: 0.36,
      metalness: 0.26,
      emissive: new THREE.Color(0x064e3b),
      emissiveIntensity: 0.1,
    })
  );
  const housingBackingMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x124737,
      roughness: 0.38,
      metalness: 0.24,
      emissive: new THREE.Color(0x064e3b),
      emissiveIntensity: 0.08,
    })
  );
  const friezeNSMat = own(
    new THREE.MeshStandardMaterial({
      map: friezeNSDayTex,
      roughness: 0.3,
      metalness: 0.18,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: friezeNSDayTex,
      emissiveIntensity: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const friezeEWMat = own(
    new THREE.MeshStandardMaterial({
      map: friezeEWDayTex,
      roughness: 0.3,
      metalness: 0.18,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: friezeEWDayTex,
      emissiveIntensity: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const clockDialMat = own(
    new THREE.MeshStandardMaterial({
      map: dialDayTex,
      roughness: 0.24,
      metalness: 0.08,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: dialDayTex,
      emissiveIntensity: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const clockHandMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x14241e,
      roughness: 0.28,
      metalness: 0.45,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    })
  );
  const gableTakbirMat = own(
    new THREE.MeshStandardMaterial({
      map: gableTakbirDayTex,
      roughness: 0.3,
      metalness: 0.1,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: gableTakbirDayTex,
      emissiveIntensity: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const gableShahadaMat = own(
    new THREE.MeshStandardMaterial({
      map: gableShahadaDayTex,
      roughness: 0.3,
      metalness: 0.1,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: gableShahadaDayTex,
      emissiveIntensity: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const turretOvalMat = own(
    new THREE.MeshStandardMaterial({
      map: turretOvalDayTex,
      transparent: true,
      alphaTest: 0.2,
      roughness: 0.32,
      metalness: 0.25,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: turretOvalDayTex,
      emissiveIntensity: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const jewelDomeMat = own(
    new THREE.MeshStandardMaterial({
      map: jewelDomeDayTex,
      roughness: 0.14,
      metalness: 0.56,
      emissive: new THREE.Color(0x0d9468),
      emissiveIntensity: 0.16,
    })
  );
  const spireBeaconMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      roughness: 0.18,
      metalness: 0.15,
      emissive: new THREE.Color(0x10b981),
      emissiveIntensity: 0.22,
    })
  );

  // =========================================================================
  // 2. GRAND TIERED PODIUM, 3-TIER COLONNADES, STEPPED TERRACE & ROYAL PORTAL
  // =========================================================================
  const podH = 36.0;
  // Sidewalk terrace & dark granite dado plinth spanning full Abraj frontage (168m wide!)
  addBox(group, 168.0, 1.8, 54.0, clkX, foundBaseY, clkZ, sidewalkMat);
  addBox(group, 165.0, 4.6, 50.6, clkX, foundBaseY + 0.4, clkZ, baseGraniteMat);
  // Main arched sage-limestone podium mass (164m wide × 47.0m deep)
  addBox(group, 164.0, podH - 3.0, 47.0, clkX, 3.0, clkZ, podiumArcadeMat);
  // East-side monumental arched podium wing (clear beside 7th colonnade bay & inside clkX + 83.6 AABB)
  const eastArchGroup = new THREE.Group();
  eastArchGroup.position.set(clkX + 79.2, 0, clkZ - 16.5);
  addBox(eastArchGroup, 8.6, 25.0, 14.8, 0, 0, 0, sandStoneMat);
  addBox(eastArchGroup, 9.4, 1.35, 15.6, 0, 25.0, 0, creamTrimMat);
  addBox(eastArchGroup, 9.8, 0.55, 16.0, 0, 26.35, 0, royalGoldMat);
  const sideArchGeo = own(
    createPointedArchSpandrelGeometry(8.4, 15.4, 5.6, 8.2, 13.2, 1.2)
  );
  const sideArchMesh = new THREE.Mesh(sideArchGeo, sandStoneMat);
  sideArchMesh.position.set(0, 1.0, -7.5);
  const sideArchGlow = new THREE.Mesh(own(new THREE.BoxGeometry(5.6, 11.6, 0.4)), royalEmeraldSlateMat);
  sideArchGlow.position.set(0, 6.8, -7.1);
  eastArchGroup.add(sideArchMesh, sideArchGlow);
  group.add(eastArchGroup);

  // Corner anchoring piers & horizontal projecting cornice belts (3 tiers!)
  cornerSigns.forEach(([sx, sz]) => {
    addBox(group, 4.8, podH + 1.0, 4.8, clkX + sx * 80.0, 0.2, clkZ + sz * 22.6, sandStoneMat);
    addBox(group, 5.4, 0.9, 5.4, clkX + sx * 80.0, podH + 1.0, clkZ + sz * 22.6, royalGoldMat);
  });
  addBox(group, 165.4, 1.0, 48.8, clkX, 13.8, clkZ, creamTrimMat);
  addBox(group, 165.6, 1.05, 49.0, clkX, 24.4, clkZ, creamTrimMat);
  addBox(group, 166.4, 1.6, 49.6, clkX, podH - 0.6, clkZ, creamTrimMat);
  addBox(group, 167.0, 0.65, 50.2, clkX, podH - 1.8, clkZ, royalGoldMat);
  addBox(group, 165.0, 1.8, 48.4, clkX, podH + 1.0, clkZ, deepEmeraldMat);
  addBox(group, 165.6, 0.55, 49.0, clkX, podH + 2.8, clkZ, royalGoldMat);

  // Real 3D 3-Tier Pointed-Arch Podium Colonnades flanking the Royal Portal along the Haram-facing -Z side
  const podSpandrelGeo = own(
    createPointedArchSpandrelGeometry(8.8, 10.6, 6.2, 5.6, 9.2, 0.6)
  );
  const podGlassGeo = own(new THREE.BoxGeometry(7.0, 9.2, 0.35));
  const podPierGeo = own(new THREE.BoxGeometry(1.35, 32.8, 1.4));
  [-1, 1].forEach((side) => {
    for (let bi = 0; bi < 7; bi++) {
      const bx = clkX + side * (17.5 + bi * 8.8);
      const sp1 = new THREE.Mesh(podSpandrelGeo, sandStoneMat);
      sp1.position.set(bx, 3.0, clkZ - 23.85);
      const gl1 = new THREE.Mesh(podGlassGeo, emeraldGlassMat);
      gl1.position.set(bx, 7.8, clkZ - 23.45);

      const sp2 = new THREE.Mesh(podSpandrelGeo, sandStoneMat);
      sp2.scale.set(1, 0.9, 1);
      sp2.position.set(bx, 14.8, clkZ - 23.85);
      const gl2 = new THREE.Mesh(podGlassGeo, warmVestibuleMat);
      gl2.scale.set(1, 0.86, 1);
      gl2.position.set(bx, 19.2, clkZ - 23.45);

      const sp3 = new THREE.Mesh(podSpandrelGeo, sandStoneMat);
      sp3.scale.set(1, 0.86, 1);
      sp3.position.set(bx, 25.4, clkZ - 23.85);
      const gl3 = new THREE.Mesh(podGlassGeo, emeraldGlassMat);
      gl3.scale.set(1, 0.82, 1);
      gl3.position.set(bx, 29.6, clkZ - 23.45);

      const pier = new THREE.Mesh(podPierGeo, creamTrimMat);
      pier.position.set(bx + side * 4.4, 19.4, clkZ - 23.85);
      group.add(sp1, gl1, sp2, gl2, sp3, gl3, pier);
    }
  });

  // Central Stepped Terrace / Sky-Lobby Canopy Decks tucked between the 2 Front Towers
  addBox(group, 29.6, 6.4, 12.2, clkX, podH + 2.8, clkZ - 14.2, royalEmeraldSlateMat);
  addBox(group, 31.2, 0.9, 13.6, clkX, podH + 9.2, clkZ - 14.5, creamTrimMat);
  addBox(group, 31.6, 0.35, 14.0, clkX, podH + 10.1, clkZ - 14.5, royalGoldMat);
  addBox(group, 25.0, 5.4, 9.4, clkX, podH + 10.45, clkZ - 12.4, deepEmeraldMat);
  addBox(group, 26.6, 0.85, 10.6, clkX, podH + 15.85, clkZ - 12.7, creamTrimMat);
  addBox(group, 27.0, 0.32, 11.0, clkX, podH + 16.7, clkZ - 12.7, royalGoldMat);
  // Sculpted cantilevered terrace louver canopies at front edge of central sky-terrace
  [-9.0, -4.5, 0, 4.5, 9.0].forEach((lx) => {
    addBox(group, 2.6, 0.45, 3.0, clkX + lx, podH + 9.5, clkZ - 20.6, whiteTentMat);
    addBox(group, 2.2, 0.42, 2.4, clkX + lx * 0.82, podH + 16.1, clkZ - 17.8, whiteTentMat);
  });

  // Instanced Podium Terrace Balustrade Posts along front (-Z, split around Royal Portal) and back (+Z) deck edges
  const balPostGeo = own(new THREE.BoxGeometry(0.32, 1.3, 0.32));
  const balCountPerSide = 68;
  const balPositions: THREE.Vector3[] = [];
  for (let i = 0; i < balCountPerSide; i++) {
    const px = clkX - 80 + (160 * i) / (balCountPerSide - 1);
    if (Math.abs(px - clkX) >= 14.2) {
      balPositions.push(new THREE.Vector3(px, podH + 3.9, clkZ - 24.2));
    }
    balPositions.push(new THREE.Vector3(px, podH + 3.9, clkZ + 24.2));
  }
  const balInst = new THREE.InstancedMesh(balPostGeo, creamTrimMat, balPositions.length);
  const bm = new THREE.Matrix4();
  const bq = new THREE.Quaternion();
  const bs = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < balPositions.length; i++) {
    bm.compose(balPositions[i], bq, bs);
    balInst.setMatrixAt(i, bm);
  }
  balInst.instanceMatrix.needsUpdate = true;
  balInst.computeBoundingSphere();
  group.add(balInst);
  // Front balustrade gold top rails split cleanly left & right of Royal Portal (|x - clkX| >= 14.0)
  addBox(group, 66.2, 0.35, 0.5, clkX - 47.1, podH + 4.5, clkZ - 24.2, royalGoldMat);
  addBox(group, 66.2, 0.35, 0.5, clkX + 47.1, podH + 4.5, clkZ - 24.2, royalGoldMat);
  addBox(group, 160.4, 0.35, 0.5, clkX, podH + 4.5, clkZ + 24.2, royalGoldMat);

  // Monumental North Royal Entrance Portal facing King Abdulaziz Gate (-Z face at z ≈ 161)
  const portalGroup = new THREE.Group();
  portalGroup.position.set(clkX, 0, clkZ - 24.6);
  addBox(portalGroup, 26.0, 38.2, 3.4, 0, 0, 0, royalEmeraldSlateMat);
  addBox(portalGroup, 27.4, 1.4, 4.2, 0, 38.2, 0, creamTrimMat);
  addBox(portalGroup, 28.0, 0.7, 4.5, 0, 39.6, 0, royalGoldMat);
  [-1, 1].forEach((sx) => {
    addBox(portalGroup, 2.3, 38.4, 3.85, sx * 12.6, 0, -0.15, sandStoneMat);
    addBox(portalGroup, 0.65, 38.4, 4.08, sx * 11.1, 0, -0.24, royalGoldMat);
    addBox(portalGroup, 0.55, 24.0, 3.94, sx * 5.9, 0, -0.22, royalGoldMat);
  });
  const bannerPlane = new THREE.Mesh(own(new THREE.PlaneGeometry(21.0, 3.32)), portalBannerMat);
  bannerPlane.position.set(0, 25.4, -1.92);
  bannerPlane.rotation.y = Math.PI;
  portalGroup.add(bannerPlane);
  addBox(portalGroup, 21.3, 0.4, 0.38, 0, 27.2, -1.94, royalGoldMat);
  addBox(portalGroup, 21.3, 0.4, 0.38, 0, 23.25, -1.94, royalGoldMat);

  const doorArchShape = new THREE.Shape();
  doorArchShape.moveTo(-4.1, 0.35);
  doorArchShape.lineTo(-4.1, 11.8);
  doorArchShape.quadraticCurveTo(-4.0, 16.0, 0, 17.8);
  doorArchShape.quadraticCurveTo(4.0, 16.0, 4.1, 11.8);
  doorArchShape.lineTo(4.1, 0.35);
  doorArchShape.closePath();
  const doorArchGeo = own(
    new THREE.ExtrudeGeometry(doorArchShape, { depth: 0.16, bevelEnabled: false, curveSegments: 14 })
  );
  doorArchGeo.translate(0, 0, -0.08);
  const doorArchMesh = new THREE.Mesh(doorArchGeo, warmVestibuleMat);
  doorArchMesh.position.set(0, 0, -1.82);
  portalGroup.add(doorArchMesh);
  addBox(portalGroup, 9.6, 0.4, 0.6, 0, 0.18, -1.98, baseGraniteMat);
  [-1.9, 0, 1.9].forEach((mx) => {
    addBox(portalGroup, 0.24, 11.2, 0.14, mx, 0.6, -1.98, royalEmeraldSlateMat);
  });
  addBox(portalGroup, 8.1, 0.28, 0.2, 0, 11.8, -2.01, royalGoldMat);

  const lanternChain = new THREE.Mesh(
    own(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 6)),
    royalGoldMat
  );
  lanternChain.position.set(0, 14.5, -2.22);
  const lanternBody = new THREE.Mesh(
    own(new THREE.SphereGeometry(0.76, 10, 8)),
    crescentGoldMat
  );
  lanternBody.scale.set(0.85, 1.3, 0.85);
  lanternBody.position.set(0, 12.2, -2.22);
  portalGroup.add(lanternChain, lanternBody);

  const voussoirCreamGeo = own(new THREE.BoxGeometry(1.02, 1.04, 0.46));
  const voussoirSlateGeo = own(new THREE.BoxGeometry(1.02, 1.04, 0.38));
  for (let vi = 0; vi <= 14; vi++) {
    const t = vi / 14;
    const ang = Math.PI * t;
    const vx = Math.cos(ang) * 4.8;
    const peakLift = Math.sin(ang) * 1.25;
    const vy = 11.9 + Math.sin(ang) * 5.6 + (1 - Math.abs(t - 0.5) * 2) * peakLift;
    const isCream = vi % 2 === 0;
    const vMesh = new THREE.Mesh(
      isCream ? voussoirCreamGeo : voussoirSlateGeo,
      isCream ? ablaqCreamMat : royalEmeraldSlateMat
    );
    vMesh.position.set(vx, vy, isCream ? -2.08 : -2.02);
    vMesh.rotation.z = ang - Math.PI * 0.5;
    portalGroup.add(vMesh);
  }
  for (let ji = 0; ji < 10; ji++) {
    const isCream = ji % 2 === 0;
    const jMat = isCream ? ablaqCreamMat : royalEmeraldSlateMat;
    const jDepth = isCream ? 0.46 : 0.38;
    const jZ = isCream ? -2.08 : -2.02;
    [-1, 1].forEach((sx) => {
      addBox(portalGroup, 1.05, 1.08, jDepth, sx * 4.8, 0.4 + ji * 1.1, jZ, jMat);
    });
  }
  [-8.5, 8.5].forEach((dx) => {
    addBox(portalGroup, 3.1, 10.0, 0.22, dx, 0.42, -1.84, warmVestibuleMat);
    addBox(portalGroup, 3.5, 0.55, 0.36, dx, 10.44, -1.98, royalGoldMat);
    addBox(portalGroup, 3.1, 7.2, 0.22, dx, 13.4, -1.84, emeraldGlassMat);
    addBox(portalGroup, 3.5, 0.46, 0.36, dx, 20.62, -1.98, royalGoldMat);
  });
  addBox(portalGroup, 21.3, 0.65, 1.15, 0, 29.0, -2.08, creamTrimMat);
  addBox(portalGroup, 21.4, 0.28, 1.22, 0, 29.66, -2.08, royalGoldMat);
  for (let bi = -2; bi <= 2; bi++) {
    addBox(portalGroup, 3.1, 6.2, 0.22, bi * 4.1, 30.0, -1.84, emeraldGlassMat);
    addBox(portalGroup, 0.62, 6.4, 0.44, bi * 4.1 + 2.05, 30.0, -1.96, ablaqCreamMat);
  }
  addBox(portalGroup, 0.62, 6.4, 0.44, -2 * 4.1 - 2.05, 30.0, -1.96, ablaqCreamMat);
  group.add(portalGroup);

  // Secondary arched entrance porticos on South, East, West sides
  [
    { x: clkX, z: clkZ + 24.4, rotY: 0, w: 21.0 },
    { x: clkX + 82.2, z: clkZ, rotY: Math.PI * 0.5, w: 16.0 },
    { x: clkX - 82.2, z: clkZ, rotY: -Math.PI * 0.5, w: 16.0 },
  ].forEach(({ x, z, rotY, w }) => {
    const sp = new THREE.Group();
    sp.position.set(x, 0, z);
    sp.rotation.y = rotY;
    addBox(sp, w, 30.0, 1.8, 0, 0, 0, royalEmeraldSlateMat);
    addBox(sp, w + 1.2, 1.2, 2.3, 0, 30.0, 0, creamTrimMat);
    addBox(sp, w + 1.6, 0.52, 2.5, 0, 31.2, 0, royalGoldMat);
    addBox(sp, w * 0.44, 12.4, 0.24, 0, 0.4, 1.08, warmVestibuleMat);
    addBox(sp, w * 0.52, 0.58, 0.48, 0, 12.8, 1.16, royalGoldMat);
    addBox(sp, w * 0.72, 2.6, 0.24, 0, 20.2, 1.08, emeraldGlassMat);
    group.add(sp);
  });

  // =========================================================================
  // 3. SIX FLANKING ABRAJ AL-BAIT TOWERS (COMPLETING ALL 7 INTEGRATED TOWERS)
  //    - Twin Front Inner Towers (protruding forward -Z, peak ≈ 120.5m)
  //    - Twin Rear Inner Towers (Hajar & Al-Maqam, tallest flanks, peak ≈ 149.5m)
  //    - Twin Massive Outer Chamfered Wing Towers (wider flat-crown slabs, peak ≈ 131m)
  // =========================================================================
  const ridgeGeo = own(new THREE.BoxGeometry(0.42, 0.42, 1.0));
  const finialConeGeo = own(new THREE.ConeGeometry(0.62, 4.4, 6));

  /** Builds a scalloped white concave tensile tent-peak crown atop an inner tower */
  const addScallopedTentCrown = (
    parent: THREE.Object3D,
    w: number,
    d: number,
    topY: number
  ) => {
    const hw = w * 0.52;
    const hd = d * 0.52;
    addBox(parent, w + 1.2, 1.7, d + 1.2, 0, topY, 0, deepEmeraldMat);
    addBox(parent, w + 1.8, 0.65, d + 1.8, 0, topY + 1.7, 0, royalGoldMat);

    const addEdgeScallops = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      count: number
    ) => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const edgeLen = Math.hypot(dx, dz);
      const segW = edgeLen / count;
      const rotY = Math.atan2(dx, dz) - Math.PI * 0.5;
      const archGeo = own(new THREE.ConeGeometry(segW * 0.48, 2.5, 4));
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const m = new THREE.Mesh(archGeo, whiteTentMat);
        m.position.set(x0 + dx * t, topY + 3.25, z0 + dz * t);
        m.rotation.y = rotY + Math.PI * 0.25;
        m.scale.set(1, 1, 0.34);
        parent.add(m);
      }
    };
    addEdgeScallops(-hw, -hd, hw, -hd, 4);
    addEdgeScallops(hw, -hd, hw, hd, 4);
    addEdgeScallops(hw, hd, -hw, hd, 4);
    addEdgeScallops(-hw, hd, -hw, -hd, 4);

    const minHalf = Math.min(hw, hd);
    const tentPeak = new THREE.Mesh(
      own(new THREE.ConeGeometry(minHalf * 1.15, 7.4, 4)),
      whiteTentMat
    );
    tentPeak.rotation.y = Math.PI * 0.25;
    tentPeak.scale.set(hw / minHalf, 1, hd / minHalf);
    tentPeak.position.set(0, topY + 5.1, 0);
    parent.add(tentPeak);

    const zAxis = new THREE.Vector3(0, 0, 1);
    const ridgeDir = new THREE.Vector3();
    const dyRidge = 6.4;
    cornerSigns.forEach(([sx, sz]) => {
      const rLen = Math.hypot(hw, hd, dyRidge);
      const ridge = new THREE.Mesh(ridgeGeo, royalGoldMat);
      ridge.scale.set(1, 1, rLen);
      ridge.position.set(sx * hw * 0.5, topY + 2.1 + dyRidge * 0.5, sz * hd * 0.5);
      ridgeDir.set(-sx * hw, dyRidge, -sz * hd).normalize();
      ridge.quaternion.setFromUnitVectors(zAxis, ridgeDir);
      parent.add(ridge);
    });

    const fin = new THREE.Mesh(finialConeGeo, royalGoldMat);
    fin.position.set(0, topY + 10.6, 0);
    parent.add(fin);
  };

  /** Builds a square-ribbed Abraj Al-Bait inner tower with scalloped white tent roof */
  const buildInnerTentTower = (opts: {
    xOffset: number;
    zOffset: number;
    w: number;
    d: number;
    hLow: number;
    hUp: number;
  }) => {
    const tower = new THREE.Group();
    const podTop = podH + 2.8;
    tower.position.set(clkX + opts.xOffset, podTop, clkZ + opts.zOffset);

    addBox(tower, opts.w, opts.hLow, opts.d, 0, 0, 0, wingCurtainMat);
    const pw = Math.max(2.0, opts.w * 0.125);
    const pd = Math.max(2.0, opts.d * 0.125);
    cornerSigns.forEach(([sx, sz]) => {
      addBox(
        tower,
        pw,
        opts.hLow + 0.5,
        pd,
        sx * (opts.w * 0.5 - pw * 0.36),
        0,
        sz * (opts.d * 0.5 - pd * 0.36),
        sandStoneMat
      );
    });
    [-0.24, 0, 0.24].forEach((frac) => {
      addBox(tower, 1.35, opts.hLow, opts.d + 0.7, opts.w * frac, 0, 0, sandStoneMat);
      addBox(tower, opts.w + 0.7, opts.hLow, 1.35, 0, 0, opts.d * frac, sandStoneMat);
    });

    [opts.hLow * 0.42, opts.hLow * 0.82].forEach((by) => {
      addBox(tower, opts.w + 1.1, 1.15, opts.d + 1.1, 0, by, 0, creamTrimMat);
      addBox(tower, opts.w + 1.4, 0.42, opts.d + 1.4, 0, by + 1.15, 0, royalGoldMat);
    });
    addBox(tower, opts.w + 0.5, 3.0, opts.d + 0.5, 0, opts.hLow - 3.0, 0, emeraldArchCrownMat);
    addBox(tower, opts.w + 1.3, 1.3, opts.d + 1.3, 0, opts.hLow, 0, creamTrimMat);

    const wu = opts.w * 0.86;
    const du = opts.d * 0.86;
    const yu = opts.hLow + 1.3;
    addBox(tower, wu, opts.hUp, du, 0, yu, 0, wingCurtainMat);
    cornerSigns.forEach(([sx, sz]) => {
      addBox(
        tower,
        pw * 0.82,
        opts.hUp + 0.3,
        pd * 0.82,
        sx * (wu * 0.5 - pw * 0.3),
        yu,
        sz * (du * 0.5 - pd * 0.3),
        sandStoneMat
      );
    });
    addBox(tower, 1.2, opts.hUp, du + 0.6, 0, yu, 0, sandStoneMat);
    addBox(tower, wu + 0.6, opts.hUp, 1.2, 0, yu, 0, sandStoneMat);
    addBox(tower, wu + 0.5, 3.2, du + 0.5, 0, yu + opts.hUp - 3.2, 0, emeraldArchCrownMat);

    addScallopedTentCrown(tower, wu, du, yu + opts.hUp);
    group.add(tower);
  };

  /** Helper: builds a 45°-chamfered octagonal-rectangle prism with clean horizontal UVs */
  const createChamferPrismGeo = (w: number, h: number, d: number, cham: number): THREE.BufferGeometry => {
    const hw = w * 0.5;
    const hd = d * 0.5;
    const shape = new THREE.Shape();
    shape.moveTo(-hw + cham, -hd);
    shape.lineTo(hw - cham, -hd);
    shape.lineTo(hw, -hd + cham);
    shape.lineTo(hw, hd - cham);
    shape.lineTo(hw - cham, hd);
    shape.lineTo(-hw + cham, hd);
    shape.lineTo(-hw, hd - cham);
    shape.lineTo(-hw, -hd + cham);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 1 });
    geo.rotateX(-Math.PI / 2);
    // Remap side UVs cleanly from perimeter angle & height so curtain-wall tiles crisply on all 8 faces
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const ny = Math.abs(norm.getY(i));
      if (ny > 0.7) {
        uv.setXY(i, (px + hw) / w, (pz + hd) / d);
      } else {
        const uCoord = (px + pz) / 14.0;
        const vCoord = py / 34.0;
        uv.setXY(i, uCoord, vCoord);
      }
    }
    uv.needsUpdate = true;
    return geo;
  };

  /** Builds one of the 2 massive wide chamfered outer edge towers with flat emerald/stone arcade crown */
  const buildMassiveOuterChamferTower = (side: -1 | 1) => {
    const tower = new THREE.Group();
    const podTop = podH + 2.8;
    const w = 30.8;
    const d = 27.6;
    const cham = 4.8;
    tower.position.set(clkX + side * 65.5, podTop, clkZ + 3.0);

    // Lower massive chamfered volume (y = 0 .. 63m)
    const hLow = 63.0;
    const lowCore = new THREE.Mesh(own(createChamferPrismGeo(w, hLow, d, cham)), wingCurtainMat);
    tower.add(lowCore);

    // Upper setback chamfered volume (y = 64.4 .. 86.2m)
    const wu = 29.2;
    const du = 26.2;
    const hUp = 21.8;
    const yu = hLow + 1.4;
    const upCore = new THREE.Mesh(own(createChamferPrismGeo(wu, hUp, du, cham * 0.92)), wingCurtainMat);
    upCore.position.y = yu;
    tower.add(upCore);

    // Vertical sage-limestone piers along the 8 chamfer corners + 5 bay mullions on front/back & sides
    const totalPierH = yu + hUp;
    const hw = w * 0.5;
    const hd = d * 0.5;
    const pierCorners: Array<[number, number, number]> = [
      [-hw + cham, -hd, 0],
      [hw - cham, -hd, 0],
      [hw, -hd + cham, 0],
      [hw, hd - cham, 0],
      [hw - cham, hd, 0],
      [-hw + cham, hd, 0],
      [-hw, hd - cham, 0],
      [-hw, -hd + cham, 0],
    ];
    const cornerPierGeo = own(new THREE.BoxGeometry(1.85, totalPierH, 1.85));
    pierCorners.forEach(([px, pz]) => {
      const m = new THREE.Mesh(cornerPierGeo, sandStoneMat);
      m.position.set(px * 0.985, totalPierH * 0.5, pz * 0.985);
      m.rotation.y = Math.PI * 0.25;
      tower.add(m);
    });
    // Dense vertical stone mullions across the wide front (-Z) and back (+Z) faces + East/West flanks
    [-7.6, -3.8, 0, 3.8, 7.6].forEach((mx) => {
      addBox(tower, 1.15, totalPierH, d + 0.65, mx, 0, 0, sandStoneMat);
    });
    [-5.8, 0, 5.8].forEach((mz) => {
      addBox(tower, w + 0.65, totalPierH, 1.15, 0, 0, mz, sandStoneMat);
    });

    // Horizontal sage-limestone spandrel belt cornices
    [22.0, 44.0, hLow, yu + hUp * 0.52].forEach((by) => {
      const belt = new THREE.Mesh(
        own(createChamferPrismGeo(w + 1.3, 1.35, d + 1.3, cham + 0.3)),
        creamTrimMat
      );
      belt.position.y = by;
      const goldLine = new THREE.Mesh(
        own(createChamferPrismGeo(w + 1.65, 0.42, d + 1.65, cham + 0.35)),
        royalGoldMat
      );
      goldLine.position.y = by + 1.35;
      tower.add(belt, goldLine);
    });

    // Flat Architectural Arcade Attic Crown (y = 86.2 .. 93.4m, peak ≈ 132m) — matching reference photo!
    const crownY = yu + hUp;
    const crownH = 5.2;
    const atticBand = new THREE.Mesh(
      own(createChamferPrismGeo(wu + 0.8, crownH, du + 0.8, cham * 0.92)),
      emeraldArchCrownMat
    );
    atticBand.position.y = crownY;
    tower.add(atticBand);

    // Projecting flat cornice cap + gold fascia + recessed rooftop parapet penthouse
    const topCornice = new THREE.Mesh(
      own(createChamferPrismGeo(wu + 2.4, 1.45, du + 2.4, cham)),
      creamTrimMat
    );
    topCornice.position.y = crownY + crownH;
    const topGold = new THREE.Mesh(
      own(createChamferPrismGeo(wu + 2.8, 0.55, du + 2.8, cham)),
      royalGoldMat
    );
    topGold.position.y = crownY + crownH + 1.45;
    const parapetWall = new THREE.Mesh(
      own(createChamferPrismGeo(wu + 1.2, 1.3, du + 1.2, cham * 0.95)),
      sandStoneMat
    );
    parapetWall.position.y = crownY + crownH + 2.0;
    const roofCap = new THREE.Mesh(
      own(createChamferPrismGeo(wu - 5.4, 2.4, du - 5.4, cham * 0.6)),
      deepEmeraldMat
    );
    roofCap.position.y = crownY + crownH + 2.0;
    tower.add(topCornice, topGold, parapetWall, roofCap);

    group.add(tower);
  };

  // (3A) Twin FRONT Inner Towers (protruding forward -Z flanking central terrace, peak ≈ 120.5m)
  [-1, 1].forEach((side) => {
    buildInnerTentTower({
      xOffset: side * 25.4,
      zOffset: -15.0,
      w: 15.2,
      d: 14.8,
      hLow: 48.0,
      hUp: 20.0,
    });
  });

  // (3B) Twin REAR Inner Towers (Hajar West & Al-Maqam East, tallest flanks, peak ≈ 149.5m)
  [-1, 1].forEach((side) => {
    buildInnerTentTower({
      xOffset: side * 36.8,
      zOffset: 6.5,
      w: 19.6,
      d: 21.6,
      hLow: 70.0,
      hUp: 26.5,
    });
  });

  // (3C) Twin MASSIVE Outer Chamfered Wing Towers (wider flat-crown blocks, peak ≈ 132m)
  buildMassiveOuterChamferTower(-1);
  buildMassiveOuterChamferTower(1);

  // (3D) Slender open-air upper skybridges linking Outer Wings <-> Rear Inner <-> Front Towers
  [-1, 1].forEach((side) => {
    // Bridges between Rear Inner (outer edge ±46.6) and Outer Massive (inner edge ±50.1)
    [88.0, 106.0].forEach((by) => {
      addBox(group, 4.0, 2.2, 4.4, clkX + side * 48.35, by, clkZ + 4.0, sandStoneMat);
      addBox(group, 4.2, 0.35, 4.8, clkX + side * 48.35, by + 2.2, clkZ + 4.0, royalGoldMat);
    });
    // Low skybridges tying Front Pair back toward Rear Inner Pair
    [74.0, 90.0].forEach((by) => {
      addBox(group, 3.6, 2.0, 4.2, clkX + side * 30.2, by, clkZ - 5.8, sandStoneMat);
    });
  });

  // =========================================================================
  // 4. CENTRAL INDEPENDENT CRUCIFORM ROYAL CLOCK TOWER SHAFT (y = 38.8 .. 152m)
  //    Set at towerZ = clkZ + 7.2 behind the stepped central terrace & Front Towers!
  // =========================================================================
  const towerZ = clkZ + 7.2;
  const shaftBaseY = podH + 2.8; // 38.8m cleanly seated on podium crown
  const lowShaftH = 83.2; // 38.8 .. 122.0m
  addBox(group, 32.8, lowShaftH, 30.2, clkX, shaftBaseY, towerZ, shaftCurtainMat);
  // 4 massive stepped sage-limestone corner piers (x span within clkX ± 17.5m)
  cornerSigns.forEach(([sx, sz]) => {
    addBox(group, 5.8, lowShaftH + 0.6, 5.8, clkX + sx * 13.8, shaftBaseY, towerZ + sz * 12.6, sandStoneMat);
    addBox(group, 2.4, lowShaftH + 0.6, 2.4, clkX + sx * 16.2, shaftBaseY, towerZ + sz * 15.0, creamTrimMat);
  });
  // Triple vertical stone ribs on all 4 cardinal faces
  [-5.8, 0, 5.8].forEach((off) => {
    const rw = off === 0 ? 2.2 : 1.3;
    addBox(group, rw, lowShaftH, 32.0, clkX + off, shaftBaseY, towerZ, sandStoneMat);
    addBox(group, 34.4, lowShaftH, rw, clkX, shaftBaseY, towerZ + off * 0.9, sandStoneMat);
  });
  // Sky-gallery sage-marble & emerald-arch belt courses
  [70, 98, 121.6].forEach((by, i) => {
    const bw = i === 2 ? 35.8 : 36.4;
    const bd = i === 2 ? 33.4 : 34.0;
    addBox(group, bw - 0.5, 2.84, bd - 0.5, clkX, by - 2.8, towerZ, emeraldArchCrownMat);
    addBox(group, bw, 1.8, bd, clkX, by, towerZ, creamTrimMat);
    addBox(group, bw + 0.7, 0.62, bd + 0.7, clkX, by + 1.8, towerZ, royalGoldMat);
  });

  // Mid setback shaft (y = 123.8 .. 152.0m)
  const midStart = 123.8;
  const midH = 28.2;
  addBox(group, 32.0, midH, 30.4, clkX, midStart, towerZ, shaftCurtainMat);
  cornerSigns.forEach(([sx, sz]) => {
    addBox(group, 5.2, midH + 0.4, 5.2, clkX + sx * 13.6, midStart, towerZ + sz * 12.8, sandStoneMat);
    addBox(group, 0.75, midH, 0.75, clkX + sx * 16.2, midStart, towerZ + sz * 15.4, royalGoldMat);
  });
  [-5.4, 0, 5.4].forEach((off) => {
    addBox(group, 1.4, midH, 31.8, clkX + off, midStart, towerZ, sandStoneMat);
    addBox(group, 33.4, midH, 1.4, clkX, midStart, towerZ + off * 0.92, sandStoneMat);
  });
  addBox(group, 34.8, 1.4, 33.2, clkX, 150.6, towerZ, creamTrimMat);
  addBox(group, 35.6, 0.6, 34.0, clkX, 152.0, towerZ, royalGoldMat);

  // =========================================================================
  // 5. DOUBLE-TIER ROYAL EMERALD GILDED ARCH TRANSITION CROWN (y = 152.6 .. 166.4m)
  // =========================================================================
  const crownStart = 152.6;
  const crownH = 11.4;
  addBox(group, 33.6, crownH, 32.4, clkX, crownStart, towerZ, emeraldArchCrownMat);
  cornerSigns.forEach(([sx, sz]) => {
    addBox(group, 4.0, crownH + 0.8, 4.0, clkX + sx * 15.2, crownStart, towerZ + sz * 14.6, deepEmeraldMat);
    addBox(group, 0.9, crownH + 0.8, 0.9, clkX + sx * 17.3, crownStart, towerZ + sz * 16.7, royalGoldMat);
  });
  [-10.0, -5.0, 0, 5.0, 10.0].forEach((off) => {
    addBox(group, 0.7, crownH, 33.6, clkX + off, crownStart, towerZ, royalGoldMat);
    addBox(group, 34.8, crownH, 0.7, clkX, crownStart, towerZ + off * 0.95, royalGoldMat);
  });
  addBox(group, 35.8, 0.7, 34.6, clkX, crownStart + 5.5, towerZ, royalGoldMat);

  // Flared muqarnas corbel teeth supporting cantilevered viewing deck
  const corbelFlare = new THREE.Mesh(
    own(new THREE.CylinderGeometry(28.0, 24.0, 2.8, 4)),
    deepEmeraldMat
  );
  corbelFlare.rotation.y = Math.PI * 0.25;
  corbelFlare.position.set(clkX, 165.4, towerZ);
  group.add(corbelFlare);

  const corbelToothGeo = own(new THREE.BoxGeometry(1.1, 2.4, 1.6));
  for (let ti = -10; ti <= 10; ti++) {
    const off = ti * 1.8;
    [-1, 1].forEach((sgn) => {
      const tz = new THREE.Mesh(corbelToothGeo, royalGoldMat);
      tz.position.set(clkX + off, 165.3, towerZ + sgn * 18.8);
      tz.rotation.x = -sgn * 0.28;
      group.add(tz);

      const tx = new THREE.Mesh(corbelToothGeo, royalGoldMat);
      tx.position.set(clkX + sgn * 18.8, 165.3, towerZ + off);
      tx.rotation.y = Math.PI * 0.5;
      tx.rotation.x = -sgn * 0.28;
      group.add(tx);
    });
  }

  // =========================================================================
  // 6. CANTILEVERED VIEWING DECK & 4-SIDED CALLIGRAPHY FRIEZE (y = 166.4 .. 172.0m)
  // =========================================================================
  addBox(group, 42.2, 0.85, 42.2, clkX, 166.4, towerZ, royalGoldMat);
  addBox(group, 41.6, 3.8, 41.6, clkX, 167.25, towerZ, deepEmeraldMat);

  const friezePlaneGeo = own(new THREE.PlaneGeometry(38.4, 3.55));
  [
    { rotY: Math.PI, dx: 0, dz: -21.02, mat: friezeNSMat },
    { rotY: 0, dx: 0, dz: 21.02, mat: friezeNSMat },
    { rotY: Math.PI * 0.5, dx: 21.02, dz: 0, mat: friezeEWMat },
    { rotY: -Math.PI * 0.5, dx: -21.02, dz: 0, mat: friezeEWMat },
  ].forEach(({ rotY, dx, dz, mat }) => {
    const fp = new THREE.Mesh(friezePlaneGeo, mat);
    fp.position.set(clkX + dx, 169.15, towerZ + dz);
    fp.rotation.y = rotY;
    group.add(fp);
  });

  const diamondGeo = own(new THREE.OctahedronGeometry(1.45, 0));
  const kioskColGeo = own(new THREE.CylinderGeometry(0.24, 0.28, 3.8, 6));
  const kioskDomeGeo = own(new THREE.SphereGeometry(1.75, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62));
  const kioskSpireGeo = own(new THREE.ConeGeometry(0.24, 2.2, 6));
  cornerSigns.forEach(([sx, sz]) => {
    const dm = new THREE.Mesh(diamondGeo, crescentGoldMat);
    dm.position.set(clkX + sx * 21.05, 169.15, towerZ + sz * 21.05);
    dm.scale.set(0.7, 1.25, 0.7);
    group.add(dm);

    const kx = clkX + sx * 19.6;
    const kz = towerZ + sz * 19.6;
    addBox(group, 3.5, 1.6, 3.5, kx, 171.6, kz, creamTrimMat);
    cornerSigns.forEach(([cxS, czS]) => {
      const kc = new THREE.Mesh(kioskColGeo, royalGoldMat);
      kc.position.set(kx + cxS * 1.25, 175.0, kz + czS * 1.25);
      group.add(kc);
    });
    const kd = new THREE.Mesh(kioskDomeGeo, crescentGoldMat);
    kd.scale.set(1, 1.28, 1);
    kd.position.set(kx, 177.0, kz);
    const ks = new THREE.Mesh(kioskSpireGeo, royalGoldMat);
    ks.position.set(kx, 179.8, kz);
    group.add(kd, ks);
  });

  addBox(group, 43.4, 1.0, 43.4, clkX, 171.0, towerZ, creamTrimMat);
  addBox(group, 44.0, 0.48, 44.0, clkX, 172.0, towerZ, royalGoldMat);
  const railPostGeo = own(new THREE.BoxGeometry(0.4, 2.0, 0.4));
  for (let ri = -10; ri <= 10; ri++) {
    const off = ri * 1.75;
    [-1, 1].forEach((sgn) => {
      const pz = new THREE.Mesh(railPostGeo, creamTrimMat);
      pz.position.set(clkX + off, 173.4, towerZ + sgn * 21.2);
      group.add(pz);
      const px = new THREE.Mesh(railPostGeo, creamTrimMat);
      px.position.set(clkX + sgn * 21.2, 173.4, towerZ + off);
      group.add(px);
    });
  }
  addBox(group, 42.8, 0.42, 0.62, clkX, 174.4, towerZ - 21.2, royalGoldMat);
  addBox(group, 42.8, 0.42, 0.62, clkX, 174.4, towerZ + 21.2, royalGoldMat);
  addBox(group, 0.62, 0.42, 42.8, clkX - 21.2, 174.4, towerZ, royalGoldMat);
  addBox(group, 0.62, 0.42, 42.8, clkX + 21.2, 174.4, towerZ, royalGoldMat);

  // =========================================================================
  // 7. MONUMENTAL WIDE 4-SIDED EMERALD CLOCK HOUSING & 4 FLUTED TURRETS (y = 172.0 .. 201.5m)
  // =========================================================================
  addBox(group, 34.0, 29.0, 34.0, clkX, 172.0, towerZ, housingBackingMat);
  addBox(group, 35.6, 1.4, 35.6, clkX, 199.6, towerZ, creamTrimMat);
  addBox(group, 36.4, 0.65, 36.4, clkX, 201.0, towerZ, royalGoldMat);

  const turretShaftGeo = own(new THREE.CylinderGeometry(2.35, 2.6, 29.2, 8));
  const turretFluteGeo = own(new THREE.BoxGeometry(0.36, 28.8, 0.36));
  const turretRingGeo = own(new THREE.CylinderGeometry(2.85, 2.85, 0.78, 8));
  const turretCapFlareGeo = own(new THREE.CylinderGeometry(3.25, 2.4, 2.2, 8));
  const turretCupolaGeo = own(new THREE.SphereGeometry(2.55, 16, 12));
  const turretCupolaRibGeo = own(new THREE.TorusGeometry(2.58, 0.12, 6, 16, Math.PI));
  const turretNeedleGeo = own(new THREE.CylinderGeometry(0.1, 0.34, 6.4, 8));
  const turretOvalGeo = own(new THREE.PlaneGeometry(2.2, 3.3));

  cornerSigns.forEach(([sx, sz]) => {
    const tx = clkX + sx * 17.2;
    const tz = towerZ + sz * 17.2;
    const turret = new THREE.Group();
    turret.position.set(tx, 172.2, tz);

    const shaft = new THREE.Mesh(turretShaftGeo, deepEmeraldMat);
    shaft.position.y = 14.6;
    shaft.rotation.y = Math.PI / 8;
    turret.add(shaft);

    for (let fi = 0; fi < 8; fi++) {
      const fa = (fi / 8) * Math.PI * 2;
      const fl = new THREE.Mesh(turretFluteGeo, royalGoldMat);
      fl.position.set(Math.cos(fa) * 2.42, 14.6, Math.sin(fa) * 2.42);
      fl.rotation.y = -fa;
      turret.add(fl);
    }

    [5.0, 12.5, 20.0, 27.8].forEach((ry) => {
      const ring = new THREE.Mesh(turretRingGeo, royalGoldMat);
      ring.position.y = ry;
      ring.rotation.y = Math.PI / 8;
      turret.add(ring);
    });

    const ovZ = new THREE.Mesh(turretOvalGeo, turretOvalMat);
    ovZ.position.set(0, 15.8, sz * 2.66);
    ovZ.rotation.y = sz > 0 ? 0 : Math.PI;
    const ovX = new THREE.Mesh(turretOvalGeo, turretOvalMat);
    ovX.position.set(sx * 2.66, 15.8, 0);
    ovX.rotation.y = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    turret.add(ovZ, ovX);

    const flare = new THREE.Mesh(turretCapFlareGeo, deepEmeraldMat);
    flare.position.y = 30.2;
    flare.rotation.y = Math.PI / 8;
    const capRing = new THREE.Mesh(turretRingGeo, crescentGoldMat);
    capRing.scale.set(1.18, 1, 1.18);
    capRing.position.y = 31.4;
    const cupola = new THREE.Mesh(turretCupolaGeo, crescentGoldMat);
    cupola.scale.set(1, 1.38, 1);
    cupola.position.y = 34.0;
    for (let ri = 0; ri < 4; ri++) {
      const rib = new THREE.Mesh(turretCupolaRibGeo, royalGoldMat);
      rib.position.y = 34.0;
      rib.scale.set(1, 1.38, 1);
      rib.rotation.y = (ri / 4) * Math.PI;
      turret.add(rib);
    }
    const needle = new THREE.Mesh(turretNeedleGeo, crescentGoldMat);
    needle.position.y = 39.8;
    turret.add(flare, capRing, cupola, needle);
    group.add(turret);
  });

  const dialPlaneGeo = own(new THREE.PlaneGeometry(25.0, 25.0));
  const dialRimGeo = own(new THREE.TorusGeometry(10.65, 0.45, 10, 44));
  const dialInnerRimGeo = own(new THREE.TorusGeometry(10.1, 0.2, 8, 40));

  const buildSculptedHand = (length: number, width: number, tail: number): THREE.Group => {
    const g = new THREE.Group();
    const railW = width * 0.34;
    const railOff = width * 0.33;
    const railGeo = own(new THREE.BoxGeometry(railW, length * 0.82, 0.18));
    const railL = new THREE.Mesh(railGeo, clockHandMat);
    railL.position.set(-railOff, length * 0.41, 0);
    const railR = new THREE.Mesh(railGeo, clockHandMat);
    railR.position.set(railOff, length * 0.41, 0);

    const tipShape = new THREE.Shape();
    tipShape.moveTo(-width * 0.62, 0);
    tipShape.lineTo(0, length * 0.24);
    tipShape.lineTo(width * 0.62, 0);
    tipShape.lineTo(0, -length * 0.08);
    tipShape.closePath();
    const tipGeo = own(new THREE.ExtrudeGeometry(tipShape, { depth: 0.2, bevelEnabled: false }));
    tipGeo.translate(0, 0, -0.1);
    const tip = new THREE.Mesh(tipGeo, clockHandMat);
    tip.position.y = length * 0.78;

    const spine = new THREE.Mesh(
      own(new THREE.BoxGeometry(width * 0.18, length * 0.72, 0.22)),
      royalGoldMat
    );
    spine.position.y = length * 0.38;

    const cw = new THREE.Mesh(
      own(new THREE.BoxGeometry(width * 0.85, tail, 0.18)),
      clockHandMat
    );
    cw.position.y = -tail * 0.5;
    const cwRing = new THREE.Mesh(
      own(new THREE.CylinderGeometry(width * 0.7, width * 0.7, 0.22, 12)),
      royalGoldMat
    );
    cwRing.rotation.x = Math.PI * 0.5;
    cwRing.position.y = -tail * 0.82;

    g.add(railL, railR, tip, spine, cw, cwRing);
    return g;
  };

  const hubOuterGeo = own(new THREE.CylinderGeometry(1.05, 1.18, 0.4, 16));
  hubOuterGeo.rotateX(Math.PI * 0.5);
  const hubCapGeo = own(new THREE.SphereGeometry(0.74, 14, 10));

  const gableOuterShape = createOgeeGableShape(14.0, 6.8, 14.2);
  const gableOuterGeo = own(
    new THREE.ExtrudeGeometry(gableOuterShape, {
      depth: 1.6,
      bevelEnabled: true,
      bevelThickness: 0.2,
      bevelSize: 0.2,
      bevelSegments: 2,
      curveSegments: 20,
    })
  );
  gableOuterGeo.translate(0, 0, -0.8);

  const gableFaceShape = createOgeeGableShape(12.9, 6.1, 12.8);
  const gableFaceGeo = own(new THREE.ShapeGeometry(gableFaceShape, 20));
  const gfPos = gableFaceGeo.attributes.position;
  const gfUv = gableFaceGeo.attributes.uv;
  for (let i = 0; i < gfPos.count; i++) {
    const px = gfPos.getX(i);
    const py = gfPos.getY(i);
    gfUv.setXY(i, (px + 12.9) / 25.8, py / 12.8);
  }
  gfUv.needsUpdate = true;

  const gableFinialGeo = own(new THREE.ConeGeometry(0.54, 2.8, 8));
  const dialArchGeo = own(new THREE.BoxGeometry(0.65, 2.2, 0.42));

  [
    { rotY: Math.PI, dx: 0, dz: -17.16, isNS: true },
    { rotY: 0, dx: 0, dz: 17.16, isNS: true },
    { rotY: Math.PI * 0.5, dx: 17.16, dz: 0, isNS: false },
    { rotY: -Math.PI * 0.5, dx: -17.16, dz: 0, isNS: false },
  ].forEach(({ rotY, dx, dz, isNS }) => {
    const face = new THREE.Group();
    face.position.set(clkX + dx, 186.2, towerZ + dz);
    face.rotation.y = rotY;

    const dial = new THREE.Mesh(dialPlaneGeo, clockDialMat);
    dial.position.z = 0.14;
    const rim = new THREE.Mesh(dialRimGeo, royalGoldMat);
    rim.position.z = 0.3;
    const innerRim = new THREE.Mesh(dialInnerRimGeo, crescentGoldMat);
    innerRim.position.z = 0.32;
    face.add(dial, rim, innerRim);

    addBox(face, 25.8, 0.72, 0.65, 0, -12.9, 0.24, royalGoldMat);
    addBox(face, 25.8, 0.72, 0.65, 0, 12.2, 0.24, royalGoldMat);
    addBox(face, 0.72, 25.8, 0.65, -12.6, -12.9, 0.24, royalGoldMat);
    addBox(face, 0.72, 25.8, 0.65, 12.6, -12.9, 0.24, royalGoldMat);

    for (let ai = -7; ai <= 7; ai++) {
      const ap = new THREE.Mesh(dialArchGeo, royalGoldMat);
      ap.position.set(ai * 1.68, 13.8, 0.3);
      face.add(ap);
    }

    const hourPivot = new THREE.Group();
    hourPivot.position.z = 0.48;
    hourPivot.add(buildSculptedHand(6.6, 1.3, 1.9));

    const minutePivot = new THREE.Group();
    minutePivot.position.z = 0.72;
    minutePivot.add(buildSculptedHand(9.6, 0.94, 2.4));

    const hub = new THREE.Mesh(hubOuterGeo, royalGoldMat);
    hub.position.z = 0.86;
    const hubCap = new THREE.Mesh(hubCapGeo, crescentGoldMat);
    hubCap.position.z = 1.0;

    const gableY = 14.4;
    const gableShell = new THREE.Mesh(gableOuterGeo, royalGoldMat);
    gableShell.position.set(0, gableY, -0.35);
    const gableFace = new THREE.Mesh(gableFaceGeo, isNS ? gableTakbirMat : gableShahadaMat);
    gableFace.position.set(0, gableY + 0.42, 0.78);
    const gableFin = new THREE.Mesh(gableFinialGeo, crescentGoldMat);
    gableFin.position.set(0, gableY + 15.6, 0.08);

    face.add(hourPivot, minutePivot, hub, hubCap, gableShell, gableFace, gableFin);
    group.add(face);
    clockHandPivots.push({ hourPivot, minutePivot });
  });

  // =========================================================================
  // 8. OCTAGONAL OBSERVATION PAVILION & EMERALD JEWEL DOME (y = 201.5 .. 233.0m)
  // =========================================================================
  const obsBase = new THREE.Mesh(
    own(new THREE.CylinderGeometry(14.8, 16.8, 2.8, 8)),
    creamTrimMat
  );
  obsBase.rotation.y = Math.PI / 8;
  obsBase.position.set(clkX, 202.9, towerZ);
  const obsCore = new THREE.Mesh(
    own(new THREE.CylinderGeometry(12.2, 13.0, 8.2, 8)),
    emeraldGlassMat
  );
  obsCore.rotation.y = Math.PI / 8;
  obsCore.position.set(clkX, 208.2, towerZ);
  const obsBeaconBand = new THREE.Mesh(
    own(new THREE.CylinderGeometry(12.6, 12.6, 1.1, 8)),
    spireBeaconMat
  );
  obsBeaconBand.rotation.y = Math.PI / 8;
  obsBeaconBand.position.set(clkX, 211.5, towerZ);
  group.add(obsBase, obsCore, obsBeaconBand);

  const obsPierGeo = own(new THREE.CylinderGeometry(0.7, 0.85, 8.4, 8));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const pier = new THREE.Mesh(obsPierGeo, creamTrimMat);
    pier.position.set(clkX + Math.cos(a) * 13.6, 208.2, towerZ + Math.sin(a) * 13.6);
    const goldStrip = new THREE.Mesh(
      own(new THREE.BoxGeometry(0.36, 8.4, 0.36)),
      royalGoldMat
    );
    goldStrip.position.set(clkX + Math.cos(a) * 14.3, 208.2, towerZ + Math.sin(a) * 14.3);
    group.add(pier, goldStrip);
  }

  const obsDeck = new THREE.Mesh(
    own(new THREE.CylinderGeometry(15.6, 13.6, 1.5, 8)),
    creamTrimMat
  );
  obsDeck.rotation.y = Math.PI / 8;
  obsDeck.position.set(clkX, 212.8, towerZ);
  const obsDeckGold = new THREE.Mesh(
    own(new THREE.CylinderGeometry(16.0, 16.0, 0.65, 8)),
    royalGoldMat
  );
  obsDeckGold.rotation.y = Math.PI / 8;
  obsDeckGold.position.set(clkX, 213.8, towerZ);
  const drumCore = new THREE.Mesh(
    own(new THREE.CylinderGeometry(8.8, 10.2, 5.4, 8)),
    emeraldArchCrownMat
  );
  drumCore.rotation.y = Math.PI / 8;
  drumCore.position.set(clkX, 216.8, towerZ);
  const drumRing = new THREE.Mesh(
    own(new THREE.CylinderGeometry(9.4, 9.4, 0.9, 16)),
    royalGoldMat
  );
  drumRing.position.set(clkX, 219.8, towerZ);
  group.add(obsDeck, obsDeckGold, drumCore, drumRing);

  const domeBaseY = 220.0;
  const domeH = 13.0;
  const domeRadiusAt = (t: number): number => {
    const bulge = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const pinch = 1 - 0.16 * Math.exp(-Math.pow((t - 0.03) * 12, 2));
    return Math.max(2.2, (2.35 + 6.9 * bulge) * pinch * (1 - 0.18 * t * t));
  };
  const lathePts: THREE.Vector2[] = [];
  const domeSteps = 22;
  for (let i = 0; i <= domeSteps; i++) {
    const t = i / domeSteps;
    lathePts.push(new THREE.Vector2(domeRadiusAt(t), t * domeH));
  }
  const jewelDomeGeo = own(new THREE.LatheGeometry(lathePts, 32));
  const jewelDome = new THREE.Mesh(jewelDomeGeo, jewelDomeMat);
  jewelDome.position.set(clkX, domeBaseY, towerZ);
  group.add(jewelDome);

  for (const dir of [-1, 1]) {
    for (let si = 0; si < 8; si++) {
      const startAng = (si / 8) * Math.PI * 2;
      const curvePts: THREE.Vector3[] = [];
      for (let k = 0; k <= 14; k++) {
        const t = k / 14;
        const r = domeRadiusAt(t) + 0.15;
        const ang = startAng + dir * t * Math.PI * 0.75;
        curvePts.push(new THREE.Vector3(Math.cos(ang) * r, domeBaseY + t * domeH, Math.sin(ang) * r));
      }
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const ribMesh = new THREE.Mesh(
        own(new THREE.TubeGeometry(curve, 18, 0.18, 6, false)),
        royalGoldMat
      );
      ribMesh.position.set(clkX, 0, towerZ);
      group.add(ribMesh);
    }
  }

  const domeCrownCollar = new THREE.Mesh(
    own(new THREE.CylinderGeometry(3.0, 3.7, 1.3, 16)),
    crescentGoldMat
  );
  domeCrownCollar.position.set(clkX, 233.4, towerZ);
  const lanternBeacon = new THREE.Mesh(
    own(new THREE.CylinderGeometry(2.35, 2.7, 2.8, 12)),
    spireBeaconMat
  );
  lanternBeacon.position.set(clkX, 235.4, towerZ);
  const lanternTopRing = new THREE.Mesh(
    own(new THREE.CylinderGeometry(2.9, 2.4, 0.85, 12)),
    royalGoldMat
  );
  lanternTopRing.position.set(clkX, 237.1, towerZ);
  group.add(domeCrownCollar, lanternBeacon, lanternTopRing);

  // =========================================================================
  // 9. FLUTED GOLDEN MINARET SPIRE & SYMMETRICAL UPWARD-OPENING CRESCENT (peak y ≈ 260m)
  // =========================================================================
  const spireCore = new THREE.Mesh(
    own(new THREE.CylinderGeometry(1.1, 2.0, 10.6, 8)),
    emeraldGlassMat
  );
  spireCore.position.set(clkX, 242.6, towerZ);
  group.add(spireCore);

  const finGeo = own(new THREE.BoxGeometry(0.32, 10.8, 0.64));
  for (let fi = 0; fi < 8; fi++) {
    const a = (fi / 8) * Math.PI * 2;
    const fin = new THREE.Mesh(finGeo, crescentGoldMat);
    fin.position.set(clkX + Math.cos(a) * 1.55, 242.6, towerZ + Math.sin(a) * 1.55);
    fin.rotation.y = -a + Math.PI * 0.5;
    fin.rotation.x = 0.05;
    group.add(fin);
  }

  const muqarnasCrown = new THREE.Mesh(
    own(new THREE.CylinderGeometry(2.35, 1.15, 1.8, 12)),
    crescentGoldMat
  );
  muqarnasCrown.position.set(clkX, 248.4, towerZ);
  const spireOrb = new THREE.Mesh(
    own(new THREE.SphereGeometry(1.6, 16, 12)),
    crescentGoldMat
  );
  spireOrb.position.set(clkX, 250.2, towerZ);
  const neckPedestal = new THREE.Mesh(
    own(new THREE.CylinderGeometry(0.78, 1.22, 1.4, 12)),
    royalGoldMat
  );
  neckPedestal.position.set(clkX, 251.5, towerZ);
  group.add(muqarnasCrown, spireOrb, neckPedestal);

  const outerR = 4.8;
  const innerCy = 1.24;
  const outerAngL = Math.PI * 0.64;
  const outerAngR = Math.PI * 0.36;
  const tipLx = Math.cos(outerAngL) * outerR;
  const tipLy = Math.sin(outerAngL) * outerR;
  const tipRx = Math.cos(outerAngR) * outerR;
  const tipRy = Math.sin(outerAngR) * outerR;
  const innerR = Math.hypot(tipRx, tipRy - innerCy);
  const innerAngL = Math.atan2(tipLy - innerCy, tipLx);
  const innerAngR = Math.atan2(tipRy - innerCy, tipRx);

  const crescentShape = new THREE.Shape();
  crescentShape.absarc(0, 0, outerR, outerAngL, outerAngR + Math.PI * 2, false);
  crescentShape.absarc(0, innerCy, innerR, innerAngR + Math.PI * 2, innerAngL, true);
  crescentShape.closePath();

  const crescentGeo = own(
    new THREE.ExtrudeGeometry(crescentShape, {
      depth: 1.04,
      bevelEnabled: true,
      bevelThickness: 0.28,
      bevelSize: 0.22,
      bevelSegments: 3,
      curveSegments: 28,
    })
  );
  crescentGeo.translate(0, 0, -0.52);
  const crescentMesh = new THREE.Mesh(crescentGeo, crescentGoldMat);
  crescentMesh.position.set(clkX, 255.8, towerZ);
  crescentMesh.rotation.z = 0;
  group.add(crescentMesh);

  // =========================================================================
  // 10. DYNAMIC DAY / SUNSET / NIGHT LIGHTING SWITCH
  // =========================================================================
  const applyLighting = (preset: LightingPreset) => {
    const isNight = preset === 'night';
    const isSunset = preset === 'sunset';

    shaftCurtainMat.map = isNight ? shaftNightTex : shaftDayTex;
    shaftCurtainMat.emissiveMap = isNight ? shaftNightTex : null;
    shaftCurtainMat.emissive.setHex(isNight ? 0xffe4b5 : 0x000000);
    shaftCurtainMat.emissiveIntensity = isNight ? 0.52 : 0;
    shaftCurtainMat.needsUpdate = true;

    wingCurtainMat.map = isNight ? wingNightTex : wingDayTex;
    wingCurtainMat.emissiveMap = isNight ? wingNightTex : null;
    wingCurtainMat.emissive.setHex(isNight ? 0xffe4b5 : 0x000000);
    wingCurtainMat.emissiveIntensity = isNight ? 0.48 : 0;
    wingCurtainMat.needsUpdate = true;

    podiumArcadeMat.map = isNight ? podiumNightTex : podiumDayTex;
    podiumArcadeMat.emissiveMap = isNight ? podiumNightTex : null;
    podiumArcadeMat.emissive.setHex(isNight ? 0xffd584 : 0x000000);
    podiumArcadeMat.emissiveIntensity = isNight ? 0.42 : 0;
    podiumArcadeMat.needsUpdate = true;

    portalBannerMat.map = isNight ? portalBannerNightTex : portalBannerDayTex;
    portalBannerMat.emissiveMap = isNight ? portalBannerNightTex : null;
    portalBannerMat.emissive.setHex(isNight ? 0x6ee7b7 : 0x14532d);
    portalBannerMat.emissiveIntensity = isNight ? 0.95 : isSunset ? 0.42 : 0.15;
    portalBannerMat.needsUpdate = true;

    emeraldArchCrownMat.map = isNight ? emeraldArchNightTex : emeraldArchDayTex;
    emeraldArchCrownMat.emissiveMap = isNight ? emeraldArchNightTex : null;
    emeraldArchCrownMat.emissive.setHex(isNight ? 0x34d399 : 0x064e3b);
    emeraldArchCrownMat.emissiveIntensity = isNight ? 0.5 : isSunset ? 0.22 : 0.08;
    emeraldArchCrownMat.needsUpdate = true;

    friezeNSMat.map = isNight ? friezeNSNightTex : friezeNSDayTex;
    friezeNSMat.emissiveMap = isNight ? friezeNSNightTex : friezeNSDayTex;
    friezeNSMat.emissiveIntensity = isNight ? 1.35 : isSunset ? 0.55 : 0.1;
    friezeNSMat.needsUpdate = true;

    friezeEWMat.map = isNight ? friezeEWNightTex : friezeEWDayTex;
    friezeEWMat.emissiveMap = isNight ? friezeEWNightTex : friezeEWDayTex;
    friezeEWMat.emissiveIntensity = isNight ? 1.35 : isSunset ? 0.55 : 0.1;
    friezeEWMat.needsUpdate = true;

    clockDialMat.map = isNight ? dialNightTex : dialDayTex;
    clockDialMat.emissiveMap = isNight ? dialNightTex : dialDayTex;
    clockDialMat.emissiveIntensity = isNight ? 1.42 : isSunset ? 0.62 : 0.12;
    clockDialMat.needsUpdate = true;

    clockHandMat.color.setHex(isNight ? 0xf8fffc : 0x14241e);
    clockHandMat.emissive.setHex(isNight ? 0xffffff : 0x000000);
    clockHandMat.emissiveIntensity = isNight ? 1.15 : 0;

    gableTakbirMat.map = isNight ? gableTakbirNightTex : gableTakbirDayTex;
    gableTakbirMat.emissiveMap = isNight ? gableTakbirNightTex : gableTakbirDayTex;
    gableTakbirMat.emissiveIntensity = isNight ? 1.38 : isSunset ? 0.56 : 0.1;
    gableTakbirMat.needsUpdate = true;

    gableShahadaMat.map = isNight ? gableShahadaNightTex : gableShahadaDayTex;
    gableShahadaMat.emissiveMap = isNight ? gableShahadaNightTex : gableShahadaDayTex;
    gableShahadaMat.emissiveIntensity = isNight ? 1.38 : isSunset ? 0.56 : 0.1;
    gableShahadaMat.needsUpdate = true;

    turretOvalMat.map = isNight ? turretOvalNightTex : turretOvalDayTex;
    turretOvalMat.emissiveMap = isNight ? turretOvalNightTex : turretOvalDayTex;
    turretOvalMat.emissiveIntensity = isNight ? 0.92 : isSunset ? 0.35 : 0.08;
    turretOvalMat.needsUpdate = true;

    jewelDomeMat.map = isNight ? jewelDomeNightTex : jewelDomeDayTex;
    jewelDomeMat.emissiveMap = isNight ? jewelDomeNightTex : null;
    jewelDomeMat.emissive.setHex(isNight ? 0x10b981 : 0x0d9468);
    jewelDomeMat.emissiveIntensity = isNight ? 0.92 : isSunset ? 0.38 : 0.14;
    jewelDomeMat.needsUpdate = true;

    spireBeaconMat.emissiveIntensity = isNight ? 2.1 : isSunset ? 0.85 : 0.22;
    emeraldGlassMat.emissive.setHex(isNight ? 0x10b981 : 0x0b523d);
    emeraldGlassMat.emissiveIntensity = isNight ? 0.72 : isSunset ? 0.32 : 0.18;
    warmVestibuleMat.emissiveIntensity = isNight ? 1.75 : isSunset ? 1.1 : 0.65;
    royalGoldMat.emissiveIntensity = isNight ? 0.58 : isSunset ? 0.38 : 0.2;
    crescentGoldMat.emissiveIntensity = isNight ? 1.35 : isSunset ? 0.72 : 0.32;
    housingBackingMat.color.setHex(isNight ? 0x0f3b2e : 0x124737);
    housingBackingMat.emissiveIntensity = isNight ? 0.42 : 0.08;
    whiteTentMat.color.setHex(isNight ? 0xd9e8e0 : isSunset ? 0xf2f0e4 : 0xf0f7f2);
    sandStoneMat.color.setHex(isSunset ? 0xd8dfd0 : isNight ? 0x9ab0a0 : 0xd0ded0);
  };

  applyLighting(initialPreset);

  return { group, applyLighting };
}
