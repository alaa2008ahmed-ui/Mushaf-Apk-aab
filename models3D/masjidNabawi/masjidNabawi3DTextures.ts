import * as THREE from 'three';

const cachedCanvases = new Map<string, HTMLCanvasElement>();

let textureResolutionScale = 1.0;

export function setNabawiTextureResolutionScale(scale: number): void {
  const clamped = Math.max(0.45, Math.min(1.0, Number.isFinite(scale) ? scale : 1.0));
  if (Math.abs(clamped - textureResolutionScale) > 0.05) {
    textureResolutionScale = clamped;
    cachedCanvases.clear();
  }
}

export function clearNabawiTextureCache(): void {
  cachedCanvases.clear();
}

function getOrBuildCanvas(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): HTMLCanvasElement {
  const w = Math.max(64, Math.round(width * textureResolutionScale));
  const h = Math.max(64, Math.round(height * textureResolutionScale));
  const fullKey = `${key}_${w}x${h}`;
  const existing = cachedCanvases.get(fullKey);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.save();
    ctx.scale(w / width, h / height);
    draw(ctx, width, height);
    ctx.restore();
  }
  cachedCanvases.set(fullKey, canvas);
  return canvas;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  options: { repeatX?: number; repeatY?: number; anisotropy?: number; srgb?: boolean; alphaTest?: boolean }
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (options.repeatX || options.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.anisotropy = options.anisotropy ?? 8;
  tex.needsUpdate = true;
  return tex;
}

/** Heat-reflecting white Madinah courtyard marble with crisp geometric granite joints */
export function createNabawiCourtyardMarbleTexture(
  repeatX = 28,
  repeatY = 24,
  anisotropy = 8
): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_courtyard_marble', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#f2eee6';
    ctx.fillRect(0, 0, w, h);

    // Subtle stone grain variations
    for (let i = 0; i < 650; i++) {
      const rx = ((Math.sin(i * 19.3) * 43758.5) % 1 + 1) % 1 * w;
      const ry = ((Math.cos(i * 47.7) * 24189.2) % 1 + 1) % 1 * h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(218, 210, 198, 0.25)' : 'rgba(255, 255, 255, 0.36)';
      ctx.fillRect(rx, ry, 6 + (i % 8), 2 + (i % 4));
    }

    // Crisp geometric slab grid & prayer-line divider bands
    const cols = 4;
    const rows = 4;
    const cw = w / cols;
    const ch = h / rows;

    ctx.strokeStyle = 'rgba(130, 118, 102, 0.42)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i <= cols; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cw, 0);
      ctx.lineTo(i * cw, h);
      ctx.stroke();
    }
    for (let j = 0; j <= rows; j++) {
      ctx.beginPath();
      ctx.moveTo(0, j * ch);
      ctx.lineTo(w, j * ch);
      ctx.stroke();
    }

    // Subtle granite star medallion at slab intersections
    ctx.fillStyle = '#9a8268';
    for (let i = 1; i < cols; i += 2) {
      for (let j = 1; j < rows; j += 2) {
        const cx = i * cw;
        const cy = j * ch;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-7, -7, 14, 14);
        ctx.restore();
      }
    }
  });
  return finalizeTexture(canvas, { repeatX, repeatY, anisotropy });
}

/** Red patterned Al-Masjid an-Nabawi main prayer hall carpet */
export function createNabawiRedCarpetTexture(repeatX = 30, repeatY = 22, anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_red_carpet', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#8b1e24';
    ctx.fillRect(0, 0, w, h);

    // Subtle velvet weave richness
    const rowCols = 4;
    const rowRows = 2;
    const cellW = w / rowCols;
    const cellH = h / rowRows;

    for (let r = 0; r < rowRows; r++) {
      const y0 = r * cellH;
      // Gold saf alignment band at top of each prayer row
      ctx.fillStyle = '#d4af37';
      ctx.fillRect(0, y0 + 2, w, 5);
      ctx.fillStyle = '#5c1014';
      ctx.fillRect(0, y0 + 9, w, 3);

      for (let c = 0; c < rowCols; c++) {
        const x0 = c * cellW;
        const cx = x0 + cellW * 0.5;
        // Bordered prayer mat rectangle
        ctx.strokeStyle = 'rgba(218, 178, 72, 0.72)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x0 + 6, y0 + 18, cellW - 12, cellH - 26);

        // Pointed Mihrab arch motif
        ctx.beginPath();
        ctx.moveTo(x0 + 18, y0 + cellH - 18);
        ctx.lineTo(x0 + 18, y0 + 78);
        ctx.quadraticCurveTo(x0 + 20, y0 + 36, cx, y0 + 26);
        ctx.quadraticCurveTo(x0 + cellW - 20, y0 + 36, x0 + cellW - 18, y0 + 78);
        ctx.lineTo(x0 + cellW - 18, y0 + cellH - 18);
        ctx.closePath();
        ctx.fillStyle = '#73161b';
        ctx.fill();
        ctx.strokeStyle = '#e0be5a';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Central star rosette inside arch
        ctx.save();
        ctx.translate(cx, y0 + cellH * 0.56);
        ctx.fillStyle = 'rgba(224, 190, 90, 0.75)';
        for (let k = 0; k < 2; k++) {
          ctx.rotate(Math.PI / 4);
          ctx.strokeStyle = 'rgba(224, 190, 90, 0.8)';
          ctx.lineWidth = 2;
          ctx.strokeRect(-14, -14, 28, 28);
        }
        ctx.restore();
      }
    }
  });
  return finalizeTexture(canvas, { repeatX, repeatY, anisotropy });
}

/** Iconic emerald green Al-Rawdah al-Sharifah carpet */
export function createRawdahGreenCarpetTexture(repeatX = 6, repeatY = 5, anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_rawdah_green_carpet', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#0d5b34';
    ctx.fillRect(0, 0, w, h);

    const cols = 4;
    const rows = 2;
    const cellW = w / cols;
    const cellH = h / rows;

    for (let r = 0; r < rows; r++) {
      const y0 = r * cellH;
      ctx.fillStyle = '#e7c65f';
      ctx.fillRect(0, y0 + 2, w, 6);
      ctx.fillStyle = '#073c21';
      ctx.fillRect(0, y0 + 10, w, 3);

      for (let c = 0; c < cols; c++) {
        const x0 = c * cellW;
        const cx = x0 + cellW * 0.5;
        ctx.fillStyle = '#0a4829';
        ctx.fillRect(x0 + 8, y0 + 18, cellW - 16, cellH - 26);

        ctx.strokeStyle = '#e8c864';
        ctx.lineWidth = 3;
        ctx.strokeRect(x0 + 8, y0 + 18, cellW - 16, cellH - 26);

        // Cream & gold scalloped Mihrab arch characteristic of Al-Rawdah
        ctx.beginPath();
        ctx.moveTo(x0 + 16, y0 + cellH - 16);
        ctx.lineTo(x0 + 16, y0 + 82);
        ctx.quadraticCurveTo(x0 + 20, y0 + 36, cx, y0 + 26);
        ctx.quadraticCurveTo(x0 + cellW - 20, y0 + 36, x0 + cellW - 16, y0 + 82);
        ctx.lineTo(x0 + cellW - 16, y0 + cellH - 16);
        ctx.closePath();
        ctx.fillStyle = '#116d3f';
        ctx.fill();
        ctx.strokeStyle = '#f3dc8a';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Hanging lamp ornament motif in center of Mihrab
        ctx.fillStyle = '#f5dc82';
        ctx.beginPath();
        ctx.arc(cx, y0 + cellH * 0.45, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(245, 220, 130, 0.78)';
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - 12, y0 + cellH * 0.62, 24, 24);
      }
    }
  });
  return finalizeTexture(canvas, { repeatX, repeatY, anisotropy });
}

/** Al-Masjid an-Nabawi cream marble & pink-tan granite exterior facade with arched relief */
export function createNabawiFacadeTexture(repeatX = 12, repeatY = 1, anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_facade', 512, 256, (ctx, w, h) => {
    // Warm cream sandstone/marble base
    ctx.fillStyle = '#e9dcc6';
    ctx.fillRect(0, 0, w, h);

    // Granite lower dado band
    ctx.fillStyle = '#73574a';
    ctx.fillRect(0, h * 0.78, w, h * 0.22);
    ctx.fillStyle = '#c8a252';
    ctx.fillRect(0, h * 0.76, w, 6);

    // Upper crenellation parapet trim
    ctx.fillStyle = '#dfd0b6';
    ctx.fillRect(0, 0, w, 34);
    ctx.fillStyle = '#b48a3c';
    ctx.fillRect(0, 34, w, 6);

    const bays = 4;
    const bw = w / bays;
    for (let i = 0; i < bays; i++) {
      const bx = i * bw;
      const cx = bx + bw * 0.5;
      // Arched recessed window bay with striped voussoirs
      ctx.fillStyle = '#cbb79c';
      ctx.fillRect(bx + 12, 54, bw - 24, h * 0.76 - 58);

      // Brass geometric mashrabiya window inside arch
      ctx.fillStyle = '#2d241c';
      ctx.beginPath();
      ctx.moveTo(bx + 26, h * 0.72);
      ctx.lineTo(bx + 26, 98);
      ctx.quadraticCurveTo(bx + 28, 66, cx, 60);
      ctx.quadraticCurveTo(bx + bw - 28, 66, bx + bw - 26, 98);
      ctx.lineTo(bx + bw - 26, h * 0.72);
      ctx.closePath();
      ctx.fill();

      // Gold mashrabiya lattice overlay
      ctx.strokeStyle = '#d1a84e';
      ctx.lineWidth = 2;
      for (let gy = 80; gy < h * 0.7; gy += 14) {
        ctx.beginPath();
        ctx.moveTo(bx + 28, gy);
        ctx.lineTo(bx + bw - 28, gy);
        ctx.stroke();
      }
      for (let gx = bx + 34; gx < bx + bw - 28; gx += 12) {
        ctx.beginPath();
        ctx.moveTo(gx, 68);
        ctx.lineTo(gx, h * 0.72);
        ctx.stroke();
      }

      // Alternating white & red sandstone arch band
      ctx.strokeStyle = '#9e5d49';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, 96, (bw - 44) * 0.5, Math.PI, 0);
      ctx.stroke();
    }
  });
  return finalizeTexture(canvas, { repeatX, repeatY, anisotropy });
}

/** Authentic 10m x 10m Saudi Expansion marble & stone rooftop terrace paving bay with prayer saf bands */
export function createNabawiRoofSurfaceTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_roof_surface_v1', 512, 512, (ctx, w, h) => {
    // Heat-reflecting pale ivory terrazzo stone paving
    ctx.fillStyle = '#ece5d6';
    ctx.fillRect(0, 0, w, h);

    // Subtle stone tone micro-variation across 5x5 slab tiles
    const cells = 5;
    const cw = w / cells;
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const tint = (r + c) % 2 === 0 ? '#efe8da' : '#e7dfd0';
        ctx.fillStyle = tint;
        ctx.fillRect(c * cw + 2, r * cw + 2, cw - 4, cw - 4);
      }
    }

    // Fine marble slab joint lines (2m x 2m pavers)
    ctx.strokeStyle = 'rgba(166, 152, 128, 0.42)';
    ctx.lineWidth = 2;
    for (let i = 1; i < cells; i++) {
      const p = i * cw;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
      ctx.stroke();
    }

    // Subtle rooftop prayer alignment saf lines (East-West warm sandstone strips)
    ctx.fillStyle = 'rgba(176, 154, 114, 0.28)';
    for (const sy of [h * 0.2, h * 0.4, h * 0.6, h * 0.8]) {
      ctx.fillRect(10, sy - 2, w - 20, 4);
    }

    // Outer 10m x 10m structural expansion joint channel & bevel
    ctx.strokeStyle = '#bfb199';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Monumental "محمد رسول الله" & Gate Name gold calligraphy plaque */
export function createNabawiGatePlaqueTexture(
  titleAr: string,
  subtitleAr = 'محمد رسول الله ﷺ',
  gateNumber?: string,
  options?: { isWomen?: boolean; isAccessible?: boolean }
): THREE.CanvasTexture {
  const wFlag = options?.isWomen ? 1 : 0;
  const aFlag = options?.isAccessible ? 1 : 0;
  const key = `nabawi_gate_plaque_v5_${titleAr}_${subtitleAr}_${gateNumber ?? ''}_${wFlag}${aFlag}`;
  const canvas = getOrBuildCanvas(key, 768, 224, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0c4829');
    grad.addColorStop(0.5, '#14643b');
    grad.addColorStop(1, '#093c22');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#ecc55a';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.strokeStyle = '#f8e396';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(22, 22, w - 44, h - 44);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Top Shahadah / Prophetic inscription centered clearly between medallions
    ctx.fillStyle = '#fae598';
    ctx.font = 'bold 48px "Amiri", "Noto Naskh Arabic", serif';
    ctx.fillText(subtitleAr, w / 2, h * 0.34);

    // Subtle divider line between twin medallions
    ctx.strokeStyle = 'rgba(236, 197, 90, 0.48)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(154, h * 0.54);
    ctx.lineTo(w - 154, h * 0.54);
    ctx.stroke();

    // Distinct Gate Name (auto-fitted cleanly between twin golden medallions)
    let fontSize = 46;
    const maxTextW = gateNumber ? w - 310 : w - 100;
    ctx.font = `bold ${fontSize}px "Amiri", "Noto Naskh Arabic", sans-serif`;
    while (ctx.measureText(titleAr).width > maxTextW && fontSize > 26) {
      fontSize -= 2;
      ctx.font = `bold ${fontSize}px "Amiri", "Noto Naskh Arabic", sans-serif`;
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillText(titleAr, w / 2, h * 0.74);

    // Prominent twin gilded circular gate number medallions on BOTH left & right sides
    if (gateNumber) {
      const cy = h * 0.50;
      const medR = 52;
      const numFontSz = gateNumber.length >= 3 ? 38 : gateNumber.length === 2 ? 48 : 54;
      for (const cx of [86, w - 86]) {
        const medGrad = ctx.createRadialGradient(cx, cy - 10, 6, cx, cy, medR);
        medGrad.addColorStop(0, '#0d4d2c');
        medGrad.addColorStop(1, '#052715');
        ctx.fillStyle = medGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, medR, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#f5d26b';
        ctx.lineWidth = 6.5;
        ctx.stroke();

        ctx.strokeStyle = '#fff0a8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, medR - 9, 0, Math.PI * 2);
        ctx.stroke();

        ctx.save();
        ctx.font = `bold ${numFontSz}px "Cairo", "Amiri", sans-serif`;
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#041f10';
        ctx.strokeText(gateNumber, cx, cy + 2);
        ctx.fillStyle = '#fff8dc';
        ctx.fillText(gateNumber, cx, cy + 2);
        ctx.restore();
      }
    }

    // Optional compact Women / Accessibility badge positioned neatly clear of twin number medallions
    if (options?.isWomen || options?.isAccessible) {
      const bx = 178;
      const by = h * 0.30;
      ctx.fillStyle = options?.isWomen ? '#174d33' : '#124659';
      ctx.beginPath();
      ctx.arc(bx, by, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ecc55a';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.font = options?.isWomen ? 'bold 12px "Cairo", sans-serif' : 'bold 18px sans-serif';
      ctx.fillText(options?.isWomen ? 'نساء' : '♿', bx, by + 1);
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy: 8 });
}

/** Authentic carved teakwood & gilded cast-brass Al-Masjid an-Nabawi door leaf with central starburst medallion */
export function createNabawiDoorLeafTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_door_leaf_v1', 512, 1024, (ctx, w, h) => {
    // Rich dark teak/walnut hardwood base
    const woodGrad = ctx.createLinearGradient(0, 0, w, 0);
    woodGrad.addColorStop(0, '#362013');
    woodGrad.addColorStop(0.5, '#4b2d1b');
    woodGrad.addColorStop(1, '#311c10');
    ctx.fillStyle = woodGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle vertical timber grain
    ctx.fillStyle = 'rgba(20, 10, 4, 0.22)';
    for (let x = 14; x < w; x += 22) {
      ctx.fillRect(x, 0, 3, h);
    }

    // Outer gleaming brass molding border
    ctx.strokeStyle = '#d7ad47';
    ctx.lineWidth = 22;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.strokeStyle = '#f8e18e';
    ctx.lineWidth = 5;
    ctx.strokeRect(36, 36, w - 72, h - 72);

    // Helper for recessed geometric carved frame panels
    const drawCarvedPanel = (px: number, py: number, pw: number, ph: number) => {
      ctx.fillStyle = '#29170d';
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = '#c89b3c';
      ctx.lineWidth = 8;
      ctx.strokeRect(px + 6, py + 6, pw - 12, ph - 12);
      ctx.strokeStyle = '#f0d47e';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 18, py + 18, pw - 36, ph - 36);

      // Subtle Islamic geometric cross-star lattice inside panel
      ctx.strokeStyle = 'rgba(216, 173, 76, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 22, py + 22);
      ctx.lineTo(px + pw - 22, py + ph - 22);
      ctx.moveTo(px + pw - 22, py + 22);
      ctx.lineTo(px + 22, py + ph - 22);
      ctx.stroke();
    };

    // Upper square calligraphy frieze panel
    drawCarvedPanel(54, 58, w - 108, 142);
    ctx.fillStyle = '#f5da81';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 34px "Amiri", "Noto Naskh Arabic", serif';
    ctx.fillText('لا إله إلا الله', w * 0.5, 129);

    // Main tall upper-center geometric coffered panel housing iconic golden sunburst medallion
    drawCarvedPanel(54, 224, w - 108, 496);

    // Lower bronze kickplate & dado panel
    drawCarvedPanel(54, 744, w - 108, 196);
    ctx.fillStyle = '#8b6829';
    ctx.fillRect(36, h - 68, w - 72, 32);

    // Iconic Giant Gilded Cast-Brass Circular Starburst Medallion (صُرة نجمية ذهبية)
    const cx = w * 0.5;
    const cy = 472;
    const outerR = 148;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.arc(cx, cy + 8, outerR + 8, 0, Math.PI * 2);
    ctx.fill();

    const bossGrad = ctx.createRadialGradient(cx - 24, cy - 28, 14, cx, cy, outerR);
    bossGrad.addColorStop(0, '#fff2b2');
    bossGrad.addColorStop(0.45, '#e2b64e');
    bossGrad.addColorStop(0.85, '#aa7d22');
    bossGrad.addColorStop(1, '#6f4e11');
    ctx.fillStyle = bossGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Multi-point Islamic geometric star petals inside medallion
    ctx.strokeStyle = '#60420b';
    ctx.lineWidth = 4;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34);
      ctx.lineTo(cx + Math.cos(a + 0.14) * 98, cy + Math.sin(a + 0.14) * 98);
      ctx.lineTo(cx + Math.cos(a) * (outerR - 14), cy + Math.sin(a) * (outerR - 14));
      ctx.stroke();
    }
    ctx.strokeStyle = '#fbe89f';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - 12, 0, Math.PI * 2);
    ctx.stroke();

    // Central raised domed knob
    ctx.fillStyle = '#fff0a6';
    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.fill();
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Pierced arched mashrabiya & backlit golden star-lattice opening above portal arches */
export function createNabawiGateLunetteTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_gate_lunette_v1', 512, 512, (ctx, w, h) => {
    // Deep recessed warm interior glow cavity visible through pierced lattice
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.55, 24, w * 0.5, h * 0.5, w * 0.65);
    bg.addColorStop(0, '#966122');
    bg.addColorStop(0.5, '#4b2c12');
    bg.addColorStop(1, '#1d1007');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Fine interlocking brass/mahogany mashrabiya star & diamond geometric latticework
    const step = 48;
    ctx.strokeStyle = '#dbb14f';
    ctx.lineWidth = 4;
    for (let x = -h; x < w + h; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + h, 0);
      ctx.stroke();
    }

    // Orthogonal vertical & horizontal brass cross-ribs
    ctx.strokeStyle = 'rgba(243, 210, 122, 0.65)';
    ctx.lineWidth = 2.5;
    for (let p = step * 0.5; p < w; p += step) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.stroke();
    }

    // Central pierced circular Islamic rose oculus medallion
    const cx = w * 0.5;
    const cy = h * 0.54;
    for (const r of [146, 118, 86, 48]) {
      ctx.strokeStyle = '#f5d982';
      ctx.lineWidth = r === 146 ? 10 : 5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#e7be58';
    ctx.lineWidth = 4;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 26, cy + Math.sin(a) * 26);
      ctx.lineTo(cx + Math.cos(a) * 144, cy + Math.sin(a) * 144);
      ctx.stroke();
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Carved creamy limestone & sandstone ashlar pishtaq stonework for monumental portal towers & spandrels */
export function createNabawiPortalPishtaqTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_portal_pishtaq_v1', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#ece2cf';
    ctx.fillRect(0, 0, w, h);

    // Subtle ashlar stone masonry courses with warm variation
    const rows = 16;
    const rowH = h / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      ctx.fillStyle = r % 2 === 0 ? '#eee5d4' : '#e5d9c3';
      ctx.fillRect(0, y + 1, w, rowH - 2);

      // Mortar joints
      ctx.fillStyle = 'rgba(170, 152, 124, 0.36)';
      ctx.fillRect(0, y, w, 2);

      const offset = (r % 2) * 64;
      for (let x = offset; x < w; x += 128) {
        ctx.fillRect(x, y, 2, rowH);
      }
    }

    // Subtle carved geometric stone border band along edges
    ctx.strokeStyle = 'rgba(202, 162, 78, 0.42)';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 2, anisotropy });
}

/** Single 6x6 Texture Atlas (1536x768) for all 35 Numbered Plaza Perimeter Gate Signs (301–369) */
export function createNabawiPlazaGateAtlasTexture(
  gates: ReadonlyArray<{ number: string; labelAr: string; isWomen?: boolean; isAccessible?: boolean }>,
  anisotropy = 8
): THREE.CanvasTexture {
  const cols = 6;
  const rows = 6;
  const cellW = 256;
  const cellH = 128;
  const labelSig = gates.map((g) => `${g.number}:${g.labelAr}`).join('|');
  const canvas = getOrBuildCanvas(
    `nabawi_plaza_gates_atlas_v3_${gates.length}_${labelSig.length}`,
    cols * cellW,
    rows * cellH,
    (ctx) => {
      ctx.fillStyle = '#0c4327';
      ctx.fillRect(0, 0, cols * cellW, rows * cellH);

      gates.forEach((g, idx) => {
        if (idx >= cols * rows) return;
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        const x0 = c * cellW;
        const y0 = r * cellH;

        const grad = ctx.createLinearGradient(x0, y0, x0 + cellW, y0 + cellH);
        grad.addColorStop(0, '#0c4628');
        grad.addColorStop(0.5, '#135f38');
        grad.addColorStop(1, '#093820');
        ctx.fillStyle = grad;
        ctx.fillRect(x0 + 2, y0 + 2, cellW - 4, cellH - 4);

        ctx.strokeStyle = '#e7be56';
        ctx.lineWidth = 5;
        ctx.strokeRect(x0 + 6, y0 + 6, cellW - 12, cellH - 12);
        ctx.strokeStyle = '#fae598';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x0 + 12, y0 + 12, cellW - 24, cellH - 24);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Twin gilded circular gate number medallions on BOTH left & right sides
        const cyMed = y0 + cellH * 0.50;
        const medR = 23;
        for (const cxMed of [x0 + 38, x0 + cellW - 38]) {
          ctx.fillStyle = '#062b17';
          ctx.beginPath();
          ctx.arc(cxMed, cyMed, medR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#f5d26b';
          ctx.lineWidth = 3.5;
          ctx.stroke();
          ctx.strokeStyle = '#fff0a8';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cxMed, cyMed, medR - 4.5, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#fff8dc';
          ctx.font = 'bold 18px "Cairo", "Amiri", sans-serif';
          ctx.fillText(g.number, cxMed, cyMed + 1);
        }

        // Gate title centered cleanly between twin medallions
        ctx.fillStyle = '#fae598';
        ctx.font = 'bold 28px "Cairo", "Amiri", sans-serif';
        ctx.fillText(`بوابة ${g.number}`, x0 + cellW * 0.50, y0 + cellH * 0.36);

        // Directional / service label in crisp white
        ctx.fillStyle = '#ffffff';
        let fontSz = 19;
        ctx.font = `bold ${fontSz}px "Cairo", "Amiri", sans-serif`;
        const maxW = cellW - 134;
        while (ctx.measureText(g.labelAr).width > maxW && fontSz > 12) {
          fontSz -= 1;
          ctx.font = `bold ${fontSz}px "Cairo", "Amiri", sans-serif`;
        }
        ctx.fillText(g.labelAr, x0 + cellW * 0.50, y0 + cellH * 0.72);
      });
    }
  );
  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Ornate Dark Emerald-Green Patterned Silk Curtain (ستارة الحجرة النبوية الشريفة المزخرفة) */
export function createHujrahCurtainTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_hujrah_curtain_ornate', 512, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0a4726');
    grad.addColorStop(0.5, '#0d562f');
    grad.addColorStop(1, '#07361c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle vertical pleated silk folds
    for (let x = 0; x < w; x += 24) {
      const fGrad = ctx.createLinearGradient(x, 0, x + 24, 0);
      fGrad.addColorStop(0, 'rgba(3, 24, 12, 0.34)');
      fGrad.addColorStop(0.5, 'rgba(34, 130, 74, 0.16)');
      fGrad.addColorStop(1, 'rgba(3, 24, 12, 0.34)');
      ctx.fillStyle = fGrad;
      ctx.fillRect(x, 0, 24, h);
    }

    // Golden silk damask geometric diamond/arabesque medallions
    ctx.strokeStyle = 'rgba(222, 182, 82, 0.38)';
    ctx.fillStyle = 'rgba(218, 178, 76, 0.18)';
    ctx.lineWidth = 1.6;
    const step = 64;
    for (let y = 0; y <= h + step; y += step) {
      for (let x = 0; x <= w + step; x += step) {
        const ox = ((y / step) % 2 === 0 ? 0 : step * 0.5) + x;
        ctx.beginPath();
        ctx.moveTo(ox, y - 18);
        ctx.lineTo(ox + 16, y);
        ctx.lineTo(ox, y + 18);
        ctx.lineTo(ox - 16, y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(ox, y, 5.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Upper & lower embroidered gold border sash
    ctx.fillStyle = 'rgba(216, 174, 72, 0.45)';
    ctx.fillRect(0, 14, w, 10);
    ctx.fillRect(0, h - 24, w, 10);
  });
  return finalizeTexture(canvas, { repeatX: 2, repeatY: 1, anisotropy });
}

/** Green & Gilded Brass Grillework for Al-Hujrah al-Nabawiyyah (المقصورة الشريفة) */
export function createHujrahGrilleTexture(): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_hujrah_grille_v2', 512, 512, (ctx, w, h) => {
    // Rich dark emerald patterned curtain subtly visible through brass openings
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#0a4324');
    bgGrad.addColorStop(0.5, '#0e552e');
    bgGrad.addColorStop(1, '#08381e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    for (let x = 0; x < w; x += 28) {
      ctx.fillStyle = 'rgba(4, 28, 14, 0.28)';
      ctx.fillRect(x, 64, 10, h - 120);
      ctx.strokeStyle = 'rgba(214, 174, 73, 0.22)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x + 14, h * 0.5, 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ornate emerald & antique brass octagonal lattice pattern
    ctx.fillStyle = '#0d5932';
    ctx.fillRect(0, 0, w, 64);
    ctx.fillRect(0, h - 56, w, 56);

    // Golden Quranic / Shahadah upper frieze band
    ctx.fillStyle = '#d4aa42';
    ctx.fillRect(0, 12, w, 40);
    ctx.fillStyle = '#094224';
    ctx.fillRect(0, 16, w, 32);

    ctx.fillStyle = '#f6dc7a';
    ctx.font = 'bold 21px "Amiri", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('لا إله إلا الله الملك الحق المبين  ·  محمد رسول الله الصادق الوعد الأمين', w / 2, 33);

    // Fine vertical & horizontal brass grille bars
    const step = 32;
    ctx.strokeStyle = '#d6ae49';
    ctx.lineWidth = 4;
    for (let x = 0; x <= w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x, h - 56);
      ctx.stroke();
    }
    for (let y = 64; y <= h - 56; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Small gold rosettes at grille intersections
    ctx.fillStyle = '#f2cf6c';
    for (let x = step; x < w; x += step * 2) {
      for (let y = 96; y < h - 64; y += step * 2) {
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
  return finalizeTexture(canvas, { repeatX: 2, repeatY: 1, anisotropy: 8 });
}

/** Al-Muwajahah al-Sharifah wall with 3 distinct circular gilded apertures & ornate emerald curtain behind grille */
export function createMuwajahahPanelTexture(): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_muwajahah_panel_v3', 2048, 1024, (ctx, w, h) => {
    // Deep forest-green lacquer & subtle vertical silk drapery behind brass grille
    ctx.fillStyle = '#0a4527';
    ctx.fillRect(0, 0, w, h);

    for (let x = 0; x < w; x += 72) {
      ctx.fillStyle = 'rgba(4, 28, 15, 0.24)';
      ctx.fillRect(x, 168, 24, h - 252);
    }

    // Fine brass grille texture across the panel
    ctx.strokeStyle = '#d1a742';
    ctx.lineWidth = 6;
    for (let x = 0; x <= w; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x, 168);
      ctx.lineTo(x, h - 84);
      ctx.stroke();
    }
    for (let y = 168; y <= h - 84; y += 56) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Upper monumental green & gold calligraphy band (each greeting centered directly above its circle)
    ctx.fillStyle = '#0d4e2e';
    ctx.fillRect(0, 0, w, 168);
    ctx.strokeStyle = '#ecc55a';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, 152);

    // Three circular golden apertures aligned vertically with 3D rings at y=3.2 on hH=9.8 -> h * 0.673
    // Horizontal UV positions match exact 3D localX on hW=16m: u = (localX + 8) / 16
    const cy = h * 0.673;
    const apertures = [
      {
        cx: w * 0.26875, // localX = -3.7
        r: 122,
        label: 'النبي ﷺ',
        greeting: 'السَّلَامُ عَلَيْكَ يَا رَسُولَ اللَّهِ',
        boxW: 336,
        maxGreetingW: 308,
      },
      {
        cx: w * 0.51875, // localX = +0.3
        r: 90,
        label: 'أبو بكر',
        greeting: 'السَّلَامُ عَلَيْكَ يَا أَبَا بَكْرٍ',
        boxW: 286,
        maxGreetingW: 262,
      },
      {
        cx: w * 0.75, // localX = +4.0
        r: 90,
        label: 'عمر',
        greeting: 'السَّلَامُ عَلَيْكَ يَا عُمَرُ',
        boxW: 420,
        maxGreetingW: 380,
      },
    ];

    for (const ap of apertures) {
      // Dedicated gilded frieze cartouche directly above each circle in the upper green band
      const boxX = ap.cx - ap.boxW * 0.5;
      ctx.fillStyle = '#093e24';
      ctx.fillRect(boxX, 24, ap.boxW, 120);
      ctx.strokeStyle = '#ecc55a';
      ctx.lineWidth = 4;
      ctx.strokeRect(boxX, 24, ap.boxW, 120);

      ctx.fillStyle = '#fae184';
      ctx.font = 'bold 40px "Amiri", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ap.greeting, ap.cx, 84, ap.maxGreetingW);

      // Outer ornate golden sunburst ring
      ctx.fillStyle = '#e7be56';
      ctx.beginPath();
      ctx.arc(ap.cx, cy, ap.r + 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fff0a8';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(ap.cx, cy, ap.r + 14, 0, Math.PI * 2);
      ctx.stroke();

      // Ornate dark emerald-green pleated & gold-patterned inner curtain
      const cGrad = ctx.createRadialGradient(ap.cx, cy - 12, 8, ap.cx, cy, ap.r);
      cGrad.addColorStop(0, '#106236');
      cGrad.addColorStop(0.65, '#0b4b28');
      cGrad.addColorStop(1, '#07341b');
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.arc(ap.cx, cy, ap.r - 8, 0, Math.PI * 2);
      ctx.fill();

      // Vertical silk drapery folds & golden arabesque motifs inside aperture
      ctx.save();
      ctx.beginPath();
      ctx.arc(ap.cx, cy, ap.r - 8, 0, Math.PI * 2);
      ctx.clip();
      for (let fx = ap.cx - ap.r; fx <= ap.cx + ap.r; fx += 28) {
        ctx.fillStyle = 'rgba(4, 28, 14, 0.28)';
        ctx.fillRect(fx, cy - ap.r, 10, ap.r * 2);
      }
      ctx.strokeStyle = 'rgba(232, 192, 86, 0.55)';
      ctx.lineWidth = 4;
      for (let dy = -52; dy <= 52; dy += 52) {
        for (let dx = -52; dx <= 52; dx += 52) {
          ctx.beginPath();
          ctx.moveTo(ap.cx + dx, cy + dy - 14);
          ctx.lineTo(ap.cx + dx + 14, cy + dy);
          ctx.lineTo(ap.cx + dx, cy + dy + 14);
          ctx.lineTo(ap.cx + dx - 14, cy + dy);
          ctx.closePath();
          ctx.stroke();
        }
      }
      ctx.restore();

      // Delicate inner brass grille crossbars & concentric filigree circle
      ctx.strokeStyle = '#d4aa42';
      ctx.lineWidth = 4.8;
      ctx.beginPath();
      ctx.arc(ap.cx, cy, ap.r * 0.58, 0, Math.PI * 2);
      ctx.stroke();
      for (const a of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
        ctx.beginPath();
        ctx.moveTo(ap.cx - Math.cos(a) * (ap.r - 10), cy - Math.sin(a) * (ap.r - 10));
        ctx.lineTo(ap.cx + Math.cos(a) * (ap.r - 10), cy + Math.sin(a) * (ap.r - 10));
        ctx.stroke();
      }

      // Small golden plaque centered cleanly directly above its aperture circle
      const plaqueW = 224;
      const plaqueH = 54;
      const plaqueY = cy - ap.r - 96;
      ctx.fillStyle = '#e1b74d';
      ctx.fillRect(ap.cx - plaqueW * 0.5, plaqueY, plaqueW, plaqueH);
      ctx.strokeStyle = '#fff0a8';
      ctx.lineWidth = 3;
      ctx.strokeRect(ap.cx - plaqueW * 0.5, plaqueY, plaqueW, plaqueH);
      ctx.fillStyle = '#062c19';
      ctx.font = 'bold 34px "Amiri", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ap.label, ap.cx, plaqueY + plaqueH * 0.5);
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy: 8 });
}

/** Authentic Masjid an-Nabawi warm ivory-stone & soft sage-celadon coffered ceiling cassette texture */
export function createNabawiCeilingTexture(repeatX = 1, repeatY = 1, anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_ceiling_coffered_v2', 512, 512, (ctx, w, h) => {
    // Pale cream/sandstone architectural base matching interior photos
    ctx.fillStyle = '#e7decb';
    ctx.fillRect(0, 0, w, h);

    // Subtle shadowed coffer molding bevels
    ctx.strokeStyle = '#b4a58c';
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, w - 22, h - 22);

    ctx.strokeStyle = '#f4ede0';
    ctx.lineWidth = 8;
    ctx.strokeRect(26, 26, w - 52, h - 52);

    // Recessed sage-celadon & warm sandstone inner cassette panel
    ctx.fillStyle = '#c8cbb8';
    ctx.fillRect(42, 42, w - 84, h - 84);
    ctx.strokeStyle = '#8b8a76';
    ctx.lineWidth = 5;
    ctx.strokeRect(42, 42, w - 84, h - 84);

    // Inner bevel ledge
    ctx.fillStyle = '#d7d6c4';
    ctx.fillRect(58, 58, w - 116, h - 116);
    ctx.strokeStyle = '#a29982';
    ctx.lineWidth = 3;
    ctx.strokeRect(58, 58, w - 116, h - 116);

    const cx = w * 0.5;
    const cy = h * 0.5;
    ctx.save();
    ctx.translate(cx, cy);

    // Subtle geometric 8-pointed Arabesque star lattice matching image_61238ee2
    ctx.fillStyle = '#adb49c';
    for (let k = 0; k < 2; k++) {
      ctx.save();
      ctx.rotate((k * Math.PI) / 4);
      ctx.fillRect(-108, -108, 216, 216);
      ctx.strokeStyle = '#efe8d8';
      ctx.lineWidth = 6;
      ctx.strokeRect(-108, -108, 216, 216);
      ctx.restore();
    }

    // Center molded cream & muted gold 8-petal star rosette boss
    ctx.fillStyle = '#dde0cf';
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9b967f';
    ctx.lineWidth = 4;
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = '#f2ead9';
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(14, -44);
      ctx.lineTo(0, -64);
      ctx.lineTo(-14, -44);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#9f967c';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = '#d6be7a';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8b7748';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  });
  return finalizeTexture(canvas, { repeatX, repeatY, anisotropy });
}

/** Veined white & pale pearl-grey Madinah interior marble column texture (512x512) */
export function createInteriorMarbleColumnTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_interior_marble_col', 512, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#ebe6dd');
    grad.addColorStop(0.5, '#f6f3ed');
    grad.addColorStop(1, '#e8e2d8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Natural delicate grey-taupe marble veining
    for (let v = 0; v < 26; v++) {
      const xStart = (((Math.sin(v * 17.3) * 43758.5) % 1 + 1) % 1) * w;
      const yStart = (((Math.cos(v * 23.7) * 24189.2) % 1 + 1) % 1) * h;
      ctx.beginPath();
      ctx.moveTo(xStart, yStart);
      const cp1x = xStart + Math.sin(v * 3.1) * 70;
      const cp1y = yStart + 70;
      const endX = xStart + Math.cos(v * 5.7) * 90;
      const endY = yStart + 150;
      ctx.quadraticCurveTo(cp1x, cp1y, endX, endY);
      ctx.strokeStyle = v % 3 === 0 ? 'rgba(138, 134, 128, 0.22)' : 'rgba(165, 154, 142, 0.16)';
      ctx.lineWidth = 1.4 + (v % 3) * 0.9;
      ctx.stroke();
    }

    // Subtle horizontal stone drum joints
    for (const yf of [0.25, 0.5, 0.75]) {
      const y = h * yf;
      ctx.strokeStyle = 'rgba(135, 126, 114, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Embossed golden-brass arabesque filigree texture for interior column capitals (512x256) */
export function createInteriorGoldCapitalTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_interior_gold_capital', 512, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#c6982c');
    grad.addColorStop(0.2, '#e8c45a');
    grad.addColorStop(0.55, '#d5a838');
    grad.addColorStop(1, '#9e721a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Top & bottom beaded brass necking moldings
    ctx.fillStyle = '#f5dc82';
    ctx.fillRect(0, 0, w, 16);
    ctx.fillRect(0, h - 18, w, 18);
    ctx.fillStyle = '#735010';
    ctx.fillRect(0, 16, w, 6);
    ctx.fillRect(0, h - 24, w, 6);

    // 4 sculpted arabesque medallion & acanthus scroll panels (1 per capital side)
    const panels = 4;
    const pw = w / panels;
    for (let i = 0; i < panels; i++) {
      const x0 = i * pw;
      const cx = x0 + pw * 0.5;
      ctx.fillStyle = '#8b6114';
      ctx.fillRect(x0 + 8, 32, pw - 16, h - 66);

      ctx.strokeStyle = '#f4d97b';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(x0 + 10, 34, pw - 20, h - 70);

      // Ornate pointed gold foliate leaf motif inside panel
      ctx.fillStyle = '#dfba50';
      ctx.beginPath();
      ctx.moveTo(cx, 44);
      ctx.quadraticCurveTo(cx + pw * 0.34, h * 0.48, cx, h - 46);
      ctx.quadraticCurveTo(cx - pw * 0.34, h * 0.48, cx, 44);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6c4a0d';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Inner sculpted trefoil scrolls
      ctx.fillStyle = '#f8e59a';
      ctx.beginPath();
      ctx.arc(cx, h * 0.46, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx - 24, h * 0.36, 9, 0, Math.PI * 2);
      ctx.arc(cx + 24, h * 0.36, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Carved slate-grey stone impost collar texture with 3 geometric relief stars per face (512x128) */
export function createInteriorGreyImpostTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_interior_grey_impost', 512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#6b6562';
    ctx.fillRect(0, 0, w, h);

    // Top & bottom stone molding shadow lines
    ctx.fillStyle = '#857e79';
    ctx.fillRect(0, 0, w, 14);
    ctx.fillRect(0, h - 14, w, 14);
    ctx.fillStyle = '#47423f';
    ctx.fillRect(0, 14, w, 5);
    ctx.fillRect(0, h - 19, w, 5);

    // 3 sculpted 8-pointed stars on each face (12 stars around 4 sides)
    const count = 3;
    const step = w / count;
    for (let i = 0; i < count; i++) {
      const cx = (i + 0.5) * step;
      const cy = h * 0.5;
      ctx.strokeStyle = '#433e3b';
      ctx.lineWidth = 4;
      ctx.strokeRect(i * step + 14, 24, step - 28, h - 48);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = '#3f3a37';
      for (let k = 0; k < 2; k++) {
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-19, -19, 38, 38);
      }
      ctx.fillStyle = '#8d8680';
      for (let k = 0; k < 2; k++) {
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-10, -10, 20, 20);
      }
      ctx.restore();
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Alternating dark charcoal basalt & carved cream limestone Ablaq arch voussoir texture (512x256) */
export function createInteriorAblaqStoneTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_interior_ablaq_stone', 512, 256, (ctx, w, h) => {
    // Tileable 1-black + 1-cream voussoir module (U repeats N times along arch curve!)
    const halfW = w * 0.5;

    // Cream carved limestone voussoir
    ctx.fillStyle = '#e7dac5';
    ctx.fillRect(0, 0, halfW, h);
    ctx.strokeStyle = '#cab79d';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 12, halfW - 20, h - 24);
    // Delicate carved arabesque floral relief inside cream stone
    ctx.strokeStyle = 'rgba(155, 134, 108, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(halfW * 0.5, h * 0.5, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(halfW * 0.5, h * 0.5, 22, 0, Math.PI * 2);
    ctx.stroke();

    // Dark charcoal-basalt voussoir
    ctx.fillStyle = '#2f3235';
    ctx.fillRect(halfW, 0, halfW, h);
    ctx.strokeStyle = '#1f2124';
    ctx.lineWidth = 4;
    ctx.strokeRect(halfW + 6, 8, halfW - 12, h - 16);

    // Subtle ashlar stone joints on both courses
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(halfW, 0);
    ctx.lineTo(halfW, h);
    ctx.stroke();
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Warm cream carved stone spandrel wall with sawtooth dentil frieze along top cornice (512x256) */
export function createInteriorSpandrelStoneTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_interior_spandrel_stone', 512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e5d7c1';
    ctx.fillRect(0, 0, w, h);

    // Ashlar block joint grid
    ctx.strokeStyle = 'rgba(152, 134, 110, 0.36)';
    ctx.lineWidth = 2;
    for (let y = 44; y < h; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let row = 0; row < 6; row++) {
      const offset = (row % 2) * 48;
      for (let x = offset; x < w; x += 96) {
        ctx.beginPath();
        ctx.moveTo(x, row * 44);
        ctx.lineTo(x, (row + 1) * 44);
        ctx.stroke();
      }
    }

    // Upper horizontal cornice + zigzag dentil sawtooth border (seen under ceilings in all 4 photos)
    ctx.fillStyle = '#d3c2aa';
    ctx.fillRect(0, 0, w, 34);
    ctx.fillStyle = '#5c4e3e';
    const teeth = 24;
    const tw = w / teeth;
    for (let i = 0; i < teeth; i++) {
      ctx.beginPath();
      ctx.moveTo(i * tw, 34);
      ctx.lineTo((i + 0.5) * tw, 14);
      ctx.lineTo((i + 1) * tw, 34);
      ctx.closePath();
      ctx.fill();
    }

    // Subtle carved arabesque circular relief trace
    ctx.strokeStyle = 'rgba(164, 142, 114, 0.42)';
    ctx.lineWidth = 3;
    for (const cx of [w * 0.2, w * 0.8]) {
      ctx.beginPath();
      ctx.arc(cx, h * 0.42, 34, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Full interior perimeter mosque wall elevation: veined marble dado, blind ablaq arches, glowing windows & Allah medallions */
export function createNabawiInteriorWallTexture(repeatX = 10, anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_interior_wall_arcade', 512, 512, (ctx, w, h) => {
    // Upper sandstone-cream masonry background
    ctx.fillStyle = '#e7d9c3';
    ctx.fillRect(0, 0, w, h);

    // Subtle ashlar courses
    ctx.strokeStyle = 'rgba(155, 136, 110, 0.30)';
    ctx.lineWidth = 2;
    for (let y = 36; y < h * 0.72; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Top sawtooth cornice band
    ctx.fillStyle = '#d5c5ad';
    ctx.fillRect(0, 0, w, 30);
    ctx.fillStyle = '#5a4d3f';
    const teeth = 16;
    const tw = w / teeth;
    for (let i = 0; i < teeth; i++) {
      ctx.beginPath();
      ctx.moveTo(i * tw, 30);
      ctx.lineTo((i + 0.5) * tw, 12);
      ctx.lineTo((i + 1) * tw, 30);
      ctx.closePath();
      ctx.fill();
    }

    // Lower veined white & cream marble dado wainscot (0..28% from floor)
    const dadoTop = h * 0.72;
    ctx.fillStyle = '#efeae0';
    ctx.fillRect(0, dadoTop, w, h - dadoTop);
    ctx.fillStyle = '#736557';
    ctx.fillRect(0, dadoTop - 10, w, 12);
    ctx.fillStyle = '#c5a254';
    ctx.fillRect(0, dadoTop + 2, w, 5);
    ctx.fillStyle = '#524942';
    ctx.fillRect(0, h - 22, w, 22);

    // Marble panel dividers
    for (let p = 0; p < 4; p++) {
      ctx.strokeStyle = 'rgba(150, 140, 128, 0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(p * (w / 4) + 8, dadoTop + 14, w / 4 - 16, h - dadoTop - 44);
    }

    // Centered Pointed Blind Ablaq Arch & Recessed Glowing Stained-Glass Clerestory Niche
    const cx = w * 0.5;
    const archSpringY = 178;
    const archW = 292;
    const rOuter = archW * 0.56;

    // Alternating black & cream voussoirs along top arch
    const segments = 15;
    for (let s = 0; s < segments; s++) {
      const a0 = Math.PI + (s / segments) * Math.PI;
      const a1 = Math.PI + ((s + 1) / segments) * Math.PI;
      ctx.beginPath();
      ctx.arc(cx, archSpringY, rOuter, a0, a1);
      ctx.arc(cx, archSpringY, rOuter - 42, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = s % 2 === 0 ? '#2f3235' : '#ede2d0';
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,36,30,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Warm backlit mashrabiya arched window inside niche
    ctx.beginPath();
    ctx.arc(cx, archSpringY, rOuter - 44, Math.PI, 0);
    ctx.lineTo(cx + (rOuter - 44), dadoTop - 16);
    ctx.lineTo(cx - (rOuter - 44), dadoTop - 16);
    ctx.closePath();
    const winGrad = ctx.createRadialGradient(cx, archSpringY + 20, 10, cx, archSpringY + 30, 150);
    winGrad.addColorStop(0, '#fff4cf');
    winGrad.addColorStop(0.65, '#cfa04c');
    winGrad.addColorStop(1, '#583d1c');
    ctx.fillStyle = winGrad;
    ctx.fill();

    // Brass geometric lattice grille over window
    ctx.strokeStyle = '#3b2c1a';
    ctx.lineWidth = 3;
    for (let gx = cx - 90; gx <= cx + 90; gx += 22) {
      ctx.beginPath();
      ctx.moveTo(gx, archSpringY - 90);
      ctx.lineTo(gx, dadoTop - 16);
      ctx.stroke();
    }
    for (let gy = archSpringY - 65; gy < dadoTop - 18; gy += 24) {
      ctx.beginPath();
      ctx.moveTo(cx - 102, gy);
      ctx.lineTo(cx + 102, gy);
      ctx.stroke();
    }

    // Side recessed carved pilasters
    for (const px of [16, w - 58]) {
      ctx.fillStyle = '#d3c1aa';
      ctx.fillRect(px, 44, 42, dadoTop - 62);
      ctx.strokeStyle = '#a48f74';
      ctx.lineWidth = 3;
      ctx.strokeRect(px + 6, 54, 30, dadoTop - 82);
    }

    // Paired glowing alabaster oculus circles & dark-teal "الله" medallion in spandrels
    for (const ox of [90, w - 90]) {
      ctx.fillStyle = '#fff5cf';
      ctx.beginPath();
      ctx.arc(ox, 90, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#bfa684';
      ctx.lineWidth = 5;
      ctx.stroke();
    }

    ctx.fillStyle = '#183746';
    ctx.beginPath();
    ctx.arc(cx, 54, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d8b454';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = '#f5dc82';
    ctx.font = 'bold 20px "Amiri", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('الله', cx, 56);
  });
  return finalizeTexture(canvas, { repeatX, repeatY: 1, anisotropy });
}

/** Solid Southern Qiblah Wall: Rich veined marble panels, gilded mosaic arabesques & calligraphy (NO windows) */
export function createNabawiQiblahWallTexture(repeatX = 8, anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_solid_qiblah_wall', 512, 512, (ctx, w, h) => {
    // Warm cream sandstone & veined white marble masonry
    ctx.fillStyle = '#ece2d0';
    ctx.fillRect(0, 0, w, h);

    // Top sawtooth cornice matching interior perimeter ceiling
    ctx.fillStyle = '#d7c6ae';
    ctx.fillRect(0, 0, w, 30);
    ctx.fillStyle = '#5a4d3f';
    const teeth = 16;
    const tw = w / teeth;
    for (let i = 0; i < teeth; i++) {
      ctx.beginPath();
      ctx.moveTo(i * tw, 30);
      ctx.lineTo((i + 0.5) * tw, 12);
      ctx.lineTo((i + 1) * tw, 30);
      ctx.closePath();
      ctx.fill();
    }

    // Upper gilded emerald calligraphic frieze band
    ctx.fillStyle = '#163f2c';
    ctx.fillRect(0, 34, w, 46);
    ctx.strokeStyle = '#d9b252';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 37, w - 8, 40);
    ctx.fillStyle = '#fae184';
    ctx.font = 'bold 20px "Amiri", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('لا إله إلا الله محمد رسول الله  ·  فَوَلِّ وَجْهَكَ شَطْرَ الْمَسْجِدِ الْحَرَامِ', w / 2, 58);

    // Middle solid marble blind panels with golden geometric mosaic inlays (zero windows)
    const dadoTop = h * 0.72;
    const panelCount = 2;
    const pw = w / panelCount;
    for (let i = 0; i < panelCount; i++) {
      const px = i * pw + 18;
      const py = 96;
      const bw = pw - 36;
      const bh = dadoTop - py - 24;

      // Cream & rose veined marble slab
      const slabGrad = ctx.createLinearGradient(px, py, px + bw, py + bh);
      slabGrad.addColorStop(0, '#f5efe4');
      slabGrad.addColorStop(0.5, '#e8dcc8');
      slabGrad.addColorStop(1, '#dfd0b8');
      ctx.fillStyle = slabGrad;
      ctx.fillRect(px, py, bw, bh);

      // Subtle marble veins
      ctx.strokeStyle = 'rgba(155, 134, 108, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 14, py + 28);
      ctx.bezierCurveTo(px + bw * 0.4, py + bh * 0.35, px + bw * 0.65, py + bh * 0.65, px + bw - 14, py + bh - 24);
      ctx.stroke();

      // Double gold fillet frame
      ctx.strokeStyle = '#c89e3c';
      ctx.lineWidth = 4;
      ctx.strokeRect(px, py, bw, bh);
      ctx.strokeStyle = '#8b6a38';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 10, py + 10, bw - 20, bh - 20);

      // Centered gilded & mosaic star medallion inside solid blind arch outline
      const mx = px + bw * 0.5;
      const my = py + bh * 0.46;
      ctx.fillStyle = '#0f3c28';
      ctx.beginPath();
      ctx.arc(mx, my, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e5be58';
      ctx.lineWidth = 4;
      ctx.stroke();

      // 8-pointed gold mosaic star
      ctx.strokeStyle = '#f6dc7a';
      ctx.lineWidth = 2.5;
      for (let rot = 0; rot < 2; rot++) {
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate((rot * Math.PI) / 4);
        ctx.strokeRect(-22, -22, 44, 44);
        ctx.restore();
      }
      ctx.fillStyle = '#f8e38a';
      ctx.beginPath();
      ctx.arc(mx, my, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gold mosaic geometric border strip above marble dado
    ctx.fillStyle = '#204a38';
    ctx.fillRect(0, dadoTop - 20, w, 18);
    ctx.fillStyle = '#e0b84f';
    for (let x = 10; x < w; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, dadoTop - 17);
      ctx.lineTo(x + 7, dadoTop - 11);
      ctx.lineTo(x, dadoTop - 5);
      ctx.lineTo(x - 7, dadoTop - 11);
      ctx.closePath();
      ctx.fill();
    }

    // Lower veined white & cream marble dado wainscot
    ctx.fillStyle = '#f2ede4';
    ctx.fillRect(0, dadoTop, w, h - dadoTop);
    ctx.fillStyle = '#c5a254';
    ctx.fillRect(0, dadoTop, w, 6);
    ctx.fillStyle = '#524942';
    ctx.fillRect(0, h - 22, w, 22);

    for (let p = 0; p < 4; p++) {
      ctx.strokeStyle = 'rgba(155, 138, 118, 0.48)';
      ctx.lineWidth = 3;
      ctx.strokeRect(p * (w / 4) + 8, dadoTop + 14, w / 4 - 16, h - dadoTop - 44);
    }
  });
  return finalizeTexture(canvas, { repeatX, repeatY: 1, anisotropy });
}

/** Al-Mihrab al-Nabawi carved marble, gold leaf & geometric mosaic niche texture */
export function createMihrabMarbleMosaicTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_mihrab_mosaic', 512, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#f4ebd9');
    bg.addColorStop(0.65, '#e8dac2');
    bg.addColorStop(1, '#d8c5a8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Rich horizontal alternating gold, turquoise, emerald & burgundy marble mosaic bands
    const bands = [
      { y: 24, h: 42, bg: '#154731', fg: '#f0ca63' },
      { y: 120, h: 30, bg: '#7b2824', fg: '#f4d374' },
      { y: 240, h: 32, bg: '#144c54', fg: '#f0ca63' },
      { y: 375, h: 28, bg: '#154731', fg: '#f0ca63' },
    ];
    for (const b of bands) {
      ctx.fillStyle = b.bg;
      ctx.fillRect(0, b.y, w, b.h);
      ctx.strokeStyle = b.fg;
      ctx.lineWidth = 2.2;
      for (let x = 16; x < w; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, b.y + 4);
        ctx.lineTo(x + 11, b.y + b.h * 0.5);
        ctx.lineTo(x, b.y + b.h - 4);
        ctx.lineTo(x - 11, b.y + b.h * 0.5);
        ctx.closePath();
        ctx.stroke();
      }
    }

    // Vertical fluted gold & marble strips with 8-pointed Islamic tesserae
    for (let x = 48; x < w; x += 64) {
      ctx.fillStyle = 'rgba(218, 178, 72, 0.25)';
      ctx.fillRect(x - 6, 72, 12, h - 96);
      ctx.strokeStyle = '#c89b38';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 6, 72, 12, h - 96);
    }

    // Central golden medallion rosette
    ctx.fillStyle = '#154731';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.36, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f4cf67';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#fbe38c';
    ctx.font = 'bold 28px "Amiri", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ﷺ', w * 0.5, h * 0.36);
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Al-Minbar al-Sharif & Dikkat al-Aghawat carved white marble geometric star relief texture */
export function createMinbarMarblePanelTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_minbar_marble_relief', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#f5f1e8';
    ctx.fillRect(0, 0, w, h);

    // Subtle ivory-grey marble veining
    ctx.strokeStyle = 'rgba(170, 158, 142, 0.26)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.25);
    ctx.bezierCurveTo(w * 0.3, h * 0.45, w * 0.7, h * 0.15, w, h * 0.55);
    ctx.stroke();

    // Recessed carved panel border + gold fillet
    ctx.strokeStyle = '#cbbba2';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.strokeStyle = '#d4aa42';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(26, 26, w - 52, h - 52);

    // Geometric Islamic 8-pointed star & rosette marble relief lattice
    const step = 112;
    for (let cy = 88; cy <= h - 72; cy += step) {
      for (let cx = 88; cx <= w - 72; cx += step) {
        ctx.strokeStyle = '#bfa98a';
        ctx.lineWidth = 3;
        for (let r = 0; r < 2; r++) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate((r * Math.PI) / 4);
          ctx.strokeRect(-26, -26, 52, 52);
          ctx.restore();
        }
        ctx.fillStyle = '#e7decb';
        ctx.beginPath();
        ctx.arc(cx, cy, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#d4aa42';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Ornate Gilded Ottoman Arch Voussoir texture for Al-Rawdah al-Sharifah */
export function createRawdahOrnateArchTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_rawdah_ornate_arch', 512, 256, (ctx, w, h) => {
    // Rich alternating Ottoman gold-leaf, warm ivory marble & deep crimson-green accent voussoirs
    const count = 4;
    const vw = w / count;
    for (let i = 0; i < count; i++) {
      const isCrimson = i % 2 === 0;
      ctx.fillStyle = isCrimson ? '#7e2420' : '#f2e7d2';
      ctx.fillRect(i * vw, 0, vw, h);

      ctx.strokeStyle = '#d9b148';
      ctx.lineWidth = 4;
      ctx.strokeRect(i * vw + 3, 4, vw - 6, h - 8);

      // Inner floral arabesque diamond motif
      const cx = i * vw + vw * 0.5;
      const cy = h * 0.5;
      ctx.fillStyle = isCrimson ? '#e7be56' : '#1b5336';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 38);
      ctx.lineTo(cx + 26, cy);
      ctx.lineTo(cx, cy + 38);
      ctx.lineTo(cx - 26, cy);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fae184';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Continuous upper & lower gilded moldings
    ctx.fillStyle = '#d9b148';
    ctx.fillRect(0, 0, w, 14);
    ctx.fillRect(0, h - 14, w, 14);
  });
  return finalizeTexture(canvas, { repeatX: 2, repeatY: 1, anisotropy });
}

/** Ornate Gilded & Floral Ottoman Spandrel texture connecting Rawdah pointed arches to ceiling */
export function createRawdahOrnateSpandrelTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_rawdah_ornate_spandrel', 512, 512, (ctx, w, h) => {
    // Warm cream sandstone & gold-bordered masonry
    ctx.fillStyle = '#ede0c8';
    ctx.fillRect(0, 0, w, h);

    // Subtle warm plaster/stone framing
    ctx.strokeStyle = '#c9a145';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    // Top green & gold calligraphic frieze connecting smoothly to ceiling cornice
    ctx.fillStyle = '#154731';
    ctx.fillRect(0, 0, w, 58);
    ctx.fillStyle = '#d9b148';
    ctx.fillRect(0, 56, w, 8);
    ctx.fillStyle = '#fae184';
    ctx.font = 'bold 24px "Amiri", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('رَوْضَةٌ مِنْ رِيَاضِ الْجَنَّةِ', w * 0.5, 29);

    // Twin gilded Ottoman floral arabesque spandrel rosettes (crimson, emerald & gold)
    for (const [rx, ry, rad] of [
      [w * 0.22, h * 0.52, 46],
      [w * 0.78, h * 0.52, 46],
    ]) {
      ctx.fillStyle = '#7b2622';
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e5be58';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.fillStyle = '#154731';
      ctx.beginPath();
      ctx.arc(rx, ry, rad * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8e288';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#f4cf67';
      ctx.beginPath();
      ctx.arc(rx, ry, rad * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }

    // Delicate foliate scrollwork lines
    ctx.strokeStyle = 'rgba(182, 134, 42, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.85, 110, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Richly gilded & terracotta-crimson painted historic interior ceiling dome (seen over Rawdah in image_f4405866) */
export function createInteriorHistoricCupolaTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_interior_historic_cupola', 1024, 1024, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = w * 0.49;

    const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, maxR);
    bg.addColorStop(0, '#f4c76b');
    bg.addColorStop(0.35, '#b66e2c');
    bg.addColorStop(0.75, '#6a2d1b');
    bg.addColorStop(1, '#3b180e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 16 radial scalloped geometric petal cartouches
    const petals = 16;
    for (let i = 0; i < petals; i++) {
      const a0 = (i / petals) * Math.PI * 2;
      const aMid = ((i + 0.5) / petals) * Math.PI * 2;
      const a1 = ((i + 1) / petals) * Math.PI * 2;

      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0) * 110, cy + Math.sin(a0) * 110);
      ctx.quadraticCurveTo(
        cx + Math.cos(aMid) * (maxR * 0.96),
        cy + Math.sin(aMid) * (maxR * 0.96),
        cx + Math.cos(a1) * 110,
        cy + Math.sin(a1) * 110
      );
      ctx.strokeStyle = '#e8bd5b';
      ctx.lineWidth = 9;
      ctx.stroke();

      // Inner dark crimson/gold almond medallion
      ctx.fillStyle = '#4e1f12';
      ctx.beginPath();
      ctx.ellipse(
        cx + Math.cos(aMid) * (maxR * 0.56),
        cy + Math.sin(aMid) * (maxR * 0.56),
        48,
        22,
        aMid,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.strokeStyle = '#f2cc6c';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }

    // Central golden 16-pointed sunburst rosette
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 16; i++) {
      ctx.rotate((Math.PI * 2) / 16);
      ctx.fillStyle = i % 2 === 0 ? '#f6d87d' : '#c98834';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-14, -70);
      ctx.lineTo(0, -125);
      ctx.lineTo(14, -70);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ffe99d';
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Gilded 27-Dome carved cedar-wood, turquoise-blue & gold geometric arabesque interior texture (1024x1024 polar projection) */
export function createSlidingDomeInnerTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_27dome_inner_polar_v2', 1024, 1024, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = w * 0.49;

    // Warm carved cedar & walnut wood vaulted interior background
    const bg = ctx.createRadialGradient(cx, cy, 16, cx, cy, maxR);
    bg.addColorStop(0, '#6a4021');
    bg.addColorStop(0.32, '#533018');
    bg.addColorStop(0.68, '#3f2310');
    bg.addColorStop(1, '#2a1609');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle concentric cedar coffer rings
    for (const rFrac of [0.24, 0.42, 0.62, 0.80, 0.94]) {
      ctx.strokeStyle = 'rgba(22, 10, 4, 0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * rFrac, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 16 radial alternating turquoise-inlaid & gilded-wood arabesque ribs
    const ribs = 16;
    for (let i = 0; i < ribs; i++) {
      const ang = (i / ribs) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);

      // Coffered wood bay highlight
      ctx.fillStyle = i % 2 === 0 ? '#11798b' : '#4b2a14';
      ctx.beginPath();
      ctx.moveTo(64, -14);
      ctx.lineTo(maxR * 0.86, -42);
      ctx.lineTo(maxR * 0.86, 42);
      ctx.lineTo(64, 14);
      ctx.closePath();
      ctx.fill();

      // Gold geometric rib framing
      ctx.fillStyle = '#e5be54';
      ctx.fillRect(48, -6, maxR - 54, 12);
      ctx.fillStyle = '#fff0a6';
      ctx.fillRect(48, -2, maxR - 54, 4);

      // Turquoise & gold diamond inlays inside each bay
      for (const dDist of [maxR * 0.44, maxR * 0.68]) {
        const halfA = (Math.PI / ribs);
        const mx = Math.cos(halfA) * dDist;
        const my = Math.sin(halfA) * dDist;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(halfA);
        ctx.fillStyle = '#1797ad';
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.lineTo(28, 0);
        ctx.lineTo(0, 24);
        ctx.lineTo(-28, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#f2d374';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#f8e296';
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // Concentric turquoise-blue, dark walnut, and gilded geometric frieze rings
    for (const ring of [
      { r: maxR * 0.92, lw: 34, color: '#0d5e6d' },
      { r: maxR * 0.92, lw: 10, color: '#efc95d' },
      { r: maxR * 0.84, lw: 14, color: '#d8ab3a' },
      { r: maxR * 0.56, lw: 20, color: '#117587' },
      { r: maxR * 0.53, lw: 8, color: '#f3d472' },
      { r: maxR * 0.30, lw: 14, color: '#e5bd52' },
    ]) {
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = ring.lw;
      ctx.beginPath();
      ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Central 16-pointed gilded & turquoise Islamic geometric star rosette
    ctx.save();
    ctx.translate(cx, cy);
    for (let p = 0; p < 16; p++) {
      ctx.rotate((Math.PI * 2) / 16);
      ctx.fillStyle = p % 2 === 0 ? '#ebca64' : '#128599';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-20, -82);
      ctx.lineTo(0, -142);
      ctx.lineTo(20, -82);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fff0a8';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = '#0c5b6a';
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5d97c';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#fae496';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Circular wooden, turquoise & gold geometric arabesque base frieze ring for the inside drum of the 27 Domes */
export function createSlidingDomeBaseFriezeTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_27dome_base_frieze_v1', 1024, 192, (ctx, w, h) => {
    // Rich carved cedar wood base band
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#3a200e');
    bg.addColorStop(0.5, '#593319');
    bg.addColorStop(1, '#311a0b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Top & bottom continuous gilded molding trims
    ctx.fillStyle = '#e7c156';
    ctx.fillRect(0, 0, w, 16);
    ctx.fillRect(0, h - 18, w, 18);
    ctx.fillStyle = '#11798b';
    ctx.fillRect(0, 18, w, 14);
    ctx.fillRect(0, h - 34, w, 14);

    // Repeating geometric turquoise & gold cartouche frieze around circular base
    const panels = 16;
    const pw = w / panels;
    for (let i = 0; i < panels; i++) {
      const x0 = i * pw;
      const cx = x0 + pw * 0.5;
      const cy = h * 0.5;

      ctx.fillStyle = '#0d5e6d';
      ctx.fillRect(x0 + 6, 38, pw - 12, h - 76);
      ctx.strokeStyle = '#ebc85f';
      ctx.lineWidth = 3;
      ctx.strokeRect(x0 + 6, 38, pw - 12, h - 76);

      // 8-pointed gold star rosette inside each base frieze panel
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = '#f2d374';
      for (let r = 0; r < 2; r++) {
        ctx.fillRect(-18, -18, 36, 36);
        ctx.rotate(Math.PI / 4);
      }
      ctx.fillStyle = '#189bb2';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });
  return finalizeTexture(canvas, { repeatX: 2, repeatY: 1, anisotropy });
}

/** Iconic exterior cream-ivory glazed ceramic 27-Dome texture with radial 12-petal dark-umber star arabesque (1024x1024 polar) */
export function createSlidingDomeOuterTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_27dome_outer_polar', 1024, 1024, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = w * 0.49;

    // Warm ivory-sandstone glazed ceramic body matching image_6ccf94c5
    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, maxR);
    grad.addColorStop(0, '#f4ebe0');
    grad.addColorStop(0.55, '#ede0cf');
    grad.addColorStop(0.88, '#e3d3be');
    grad.addColorStop(1, '#d7c5ae');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Faint radial ceramic tile segment seams (24) & subtle concentric rings
    ctx.strokeStyle = 'rgba(138, 114, 92, 0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 56, cy + Math.sin(a) * 56);
      ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
      ctx.stroke();
    }
    for (const rf of [0.58, 0.72, 0.86, 0.94]) {
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * rf, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Iconic 12-pointed scalloped dark-bronze/umber star-arabesque crown medallion (r = 0..53% of dome)
    ctx.save();
    ctx.translate(cx, cy);
    const petals = 12;

    // Outer interlaced scalloped arcade ring
    for (let i = 0; i < petals; i++) {
      const a0 = (i / petals) * Math.PI * 2;
      const aMid = ((i + 0.5) / petals) * Math.PI * 2;
      const a1 = ((i + 1) / petals) * Math.PI * 2;

      const rIn = 112;
      const rMid = 196;
      const rTip = 248;

      // Braided dark umber outer petal arch + pointed finial bud
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      ctx.quadraticCurveTo(
        Math.cos(a0 + 0.08) * rMid,
        Math.sin(a0 + 0.08) * rMid,
        Math.cos(aMid) * rTip,
        Math.sin(aMid) * rTip
      );
      ctx.quadraticCurveTo(
        Math.cos(a1 - 0.08) * rMid,
        Math.sin(a1 - 0.08) * rMid,
        Math.cos(a1) * rIn,
        Math.sin(a1) * rIn
      );
      ctx.strokeStyle = '#5c4637';
      ctx.lineWidth = 10;
      ctx.stroke();

      ctx.strokeStyle = '#b48f5a';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Secondary inner interlacing arch offset by half-petal
      ctx.beginPath();
      ctx.moveTo(Math.cos(aMid) * 66, Math.sin(aMid) * 66);
      ctx.quadraticCurveTo(
        Math.cos(a1) * 150,
        Math.sin(a1) * 150,
        Math.cos(a1 + (Math.PI / petals)) * 66,
        Math.sin(a1 + (Math.PI / petals)) * 66
      );
      ctx.strokeStyle = '#654e3d';
      ctx.lineWidth = 6.5;
      ctx.stroke();

      // Finial bud dot at each of the 12 petal tips
      ctx.fillStyle = '#5c4637';
      ctx.beginPath();
      ctx.arc(Math.cos(aMid) * (rTip + 14), Math.sin(aMid) * (rTip + 14), 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Inner 12-pointed geometric star rosette & center bronze-gold collar ring
    ctx.beginPath();
    for (let i = 0; i < petals * 2; i++) {
      const a = (i / (petals * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? 116 : 68;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(130, 102, 76, 0.22)';
    ctx.fill();
    ctx.strokeStyle = '#594233';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = '#b98f49';
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#543e30';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();

    // Base molded cornice rim ring
    ctx.strokeStyle = '#b79d80';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.96, 0, Math.PI * 2);
    ctx.stroke();
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Layered sandstone & cream-marble recessed perimeter frieze texture for the 27 square dome carriages */
export function createSlidingDomeCorniceTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_27dome_cornice', 512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#d8c5ae';
    ctx.fillRect(0, 0, w, h);

    // Upper & lower overhanging ivory marble ledges
    ctx.fillStyle = '#efe6d8';
    ctx.fillRect(0, 0, w, 24);
    ctx.fillRect(0, h - 22, w, 22);

    // Recessed warm rose-sandstone frieze channels
    ctx.fillStyle = '#b4947a';
    ctx.fillRect(0, 30, w, 68);

    const panels = 10;
    const pw = w / panels;
    for (let i = 0; i < panels; i++) {
      const x0 = i * pw;
      ctx.fillStyle = '#cbb096';
      ctx.fillRect(x0 + 6, 38, pw - 12, 52);
      ctx.strokeStyle = '#7e624d';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x0 + 6, 38, pw - 12, 52);
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Glowing arched clerestory gallery frieze lining the interior courtyard perimeter rims (1024x128) */
export function createCourtyardArchedRimTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_courtyard_arched_rim', 1024, 128, (ctx, w, h) => {
    ctx.fillStyle = '#c9b399';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#e7dac8';
    ctx.fillRect(0, 0, w, 16);
    ctx.fillRect(0, h - 14, w, 14);

    const arches = 24;
    const aw = w / arches;
    for (let i = 0; i < arches; i++) {
      const x0 = i * aw;
      const cx = x0 + aw * 0.5;
      ctx.fillStyle = '#3b2412';
      ctx.beginPath();
      ctx.arc(cx, h * 0.46, aw * 0.30, Math.PI, 0);
      ctx.lineTo(cx + aw * 0.30, h - 18);
      ctx.lineTo(cx - aw * 0.30, h - 18);
      ctx.closePath();
      ctx.fill();

      // Warm golden illuminated interior window glow
      const glow = ctx.createRadialGradient(cx, h * 0.60, 2, cx, h * 0.60, aw * 0.34);
      glow.addColorStop(0, '#ffe89c');
      glow.addColorStop(0.7, '#d99a3a');
      glow.addColorStop(1, '#5a3514');
      ctx.fillStyle = glow;
      ctx.fill();

      ctx.strokeStyle = '#e6d6c0';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Warm cream plaque band for named Rawdah pillars (أسطوانة عائشة، التوبة، السرير، الوفود) */
export function createRawdahPillarBandTexture(nameAr: string): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas(`rawdah_pillar_${nameAr}`, 512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#0d5632';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ecc55a';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    ctx.fillStyle = '#fae28a';
    ctx.font = 'bold 34px "Amiri", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(nameAr, w / 2, h / 2);
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy: 8 });
}

/** Real Masjid an-Nabawi PTFE top canopy texture (1024px) — clean bright Ivory / Off-White PTFE sky-facing surface */
export function createUmbrellaCanopyTopTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_umbrella_canopy_top_v2', 1024, 1024, (ctx, w, h) => {
    const vy = (v: number) => h * (1 - v);

    // Pure bright Ivory / Soft Off-White PTFE architectural membrane
    const baseGrad = ctx.createLinearGradient(0, vy(0), 0, vy(1));
    baseGrad.addColorStop(0, '#f4efe4');
    baseGrad.addColorStop(0.28, '#f7f3ea');
    baseGrad.addColorStop(0.7, '#faf7f0');
    baseGrad.addColorStop(1, '#fcfaf4');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    const sectors = 4;
    const sw = w / sectors;

    // Gentle sunlit tension-flute shading per radial panel
    for (let s = 0; s < sectors; s++) {
      const x0 = s * sw;
      const fluteGrad = ctx.createLinearGradient(x0, 0, x0 + sw, 0);
      fluteGrad.addColorStop(0, 'rgba(208, 198, 180, 0.22)');
      fluteGrad.addColorStop(0.22, 'rgba(255, 255, 255, 0.14)');
      fluteGrad.addColorStop(0.5, 'rgba(222, 212, 194, 0.14)');
      fluteGrad.addColorStop(0.78, 'rgba(255, 255, 255, 0.14)');
      fluteGrad.addColorStop(1, 'rgba(208, 198, 180, 0.22)');
      ctx.fillStyle = fluteGrad;
      ctx.fillRect(x0, 0, sw, h);
    }

    // Subtle ivory-taupe radial welded fabric seams (no blue/brown patterns on top surface)
    for (let s = 0; s <= sectors; s++) {
      const x = s * sw;
      ctx.strokeStyle = 'rgba(206, 194, 174, 0.55)';
      ctx.lineWidth = s === 0 || s === sectors ? 5.5 : 3.5;
      ctx.beginPath();
      ctx.moveTo(x, vy(0));
      ctx.lineTo(x, vy(1));
      ctx.stroke();
    }
    for (let s = 0; s < sectors; s++) {
      const xMid = (s + 0.5) * sw;
      ctx.strokeStyle = 'rgba(214, 204, 186, 0.42)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(xMid, vy(0.04));
      ctx.lineTo(xMid, vy(0.98));
      ctx.stroke();
    }

    // Subtle concentric PTFE tension welt lines
    ctx.strokeStyle = 'rgba(218, 208, 190, 0.38)';
    ctx.lineWidth = 2.2;
    for (const vLine of [0.22, 0.48, 0.74]) {
      ctx.beginPath();
      ctx.moveTo(0, vy(vLine));
      ctx.lineTo(w, vy(vLine));
      ctx.stroke();
    }

    // Fine ivory-gold reinforced outer perimeter edge hem
    ctx.fillStyle = 'rgba(224, 208, 176, 0.42)';
    ctx.fillRect(0, 0, w, 16);
  });
  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Real Masjid an-Nabawi PTFE canopy UNDERSIDE texture (1024px) — Light Turquoise-Blue & Gold Islamic geometric ornamentation */
export function createUmbrellaCanopyUnderTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_umbrella_canopy_under_v2', 1024, 1024, (ctx, w, h) => {
    const vy = (v: number) => h * (1 - v);

    // Bright luminous ivory-cream inner PTFE membrane facing worshippers
    const baseGrad = ctx.createLinearGradient(0, vy(0), 0, vy(1));
    baseGrad.addColorStop(0, '#f3efe4');
    baseGrad.addColorStop(0.32, '#f8f5ec');
    baseGrad.addColorStop(0.75, '#fbf9f3');
    baseGrad.addColorStop(1, '#fcfbf7');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    const sectors = 4;
    const sw = w / sectors;

    // Subtle radial shadow depth across pleated underside bays
    for (let s = 0; s < sectors; s++) {
      const x0 = s * sw;
      const fluteGrad = ctx.createLinearGradient(x0, 0, x0 + sw, 0);
      fluteGrad.addColorStop(0, 'rgba(90, 165, 180, 0.08)');
      fluteGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.06)');
      fluteGrad.addColorStop(1, 'rgba(90, 165, 180, 0.08)');
      ctx.fillStyle = fluteGrad;
      ctx.fillRect(x0, 0, sw, h);
    }

    // Helper: Islamic geometric medallion (soft light turquoise fill + golden & turquoise borders + inner 8-point rosette)
    const drawTurquoiseGoldMedallion = (
      cx: number,
      vMid: number,
      halfU: number,
      halfV: number,
      fillTurq: string,
      strokeTurq: string,
      strokeGold: string
    ) => {
      const topY = vy(vMid + halfV);
      const midY = vy(vMid);
      const botY = vy(vMid - halfV);

      // Outer golden halo diamond
      ctx.beginPath();
      ctx.moveTo(cx, vy(vMid + halfV * 1.09));
      ctx.lineTo(cx + halfU * 1.08, midY);
      ctx.lineTo(cx, vy(vMid - halfV * 1.09));
      ctx.lineTo(cx - halfU * 1.08, midY);
      ctx.closePath();
      ctx.strokeStyle = strokeGold;
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Main light turquoise geometric lozenge
      ctx.beginPath();
      ctx.moveTo(cx, topY);
      ctx.lineTo(cx + halfU, midY);
      ctx.lineTo(cx, botY);
      ctx.lineTo(cx - halfU, midY);
      ctx.closePath();
      ctx.fillStyle = fillTurq;
      ctx.fill();
      ctx.strokeStyle = strokeTurq;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Inner delicate golden star inset
      ctx.beginPath();
      ctx.moveTo(cx, vy(vMid + halfV * 0.62));
      ctx.lineTo(cx + halfU * 0.62, midY);
      ctx.lineTo(cx, vy(vMid - halfV * 0.62));
      ctx.lineTo(cx - halfU * 0.62, midY);
      ctx.closePath();
      ctx.strokeStyle = '#e9c868';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Central golden-turquoise dot rosette
      ctx.fillStyle = '#d4a63a';
      ctx.beginPath();
      ctx.arc(cx, midY, Math.max(4, halfU * 0.13), 0, Math.PI * 2);
      ctx.fill();
    };

    // Delicate crisscrossing turquoise & gold geometric arabesque webbing arcs
    for (let s = 0; s < sectors; s++) {
      const xL = s * sw;
      const xM = xL + sw * 0.5;
      const xR = xL + sw;
      const arcs: Array<[number, number]> = [
        [0.05, 0.19],
        [0.18, 0.34],
        [0.32, 0.49],
        [0.46, 0.64],
        [0.62, 0.78],
      ];
      for (const [vStart, vEnd] of arcs) {
        ctx.strokeStyle = 'rgba(84, 174, 192, 0.52)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(xL, vy(vStart));
        ctx.quadraticCurveTo(xM, vy((vStart + vEnd) * 0.52), xR, vy(vStart));
        ctx.stroke();

        ctx.strokeStyle = 'rgba(216, 170, 62, 0.54)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(xL, vy(vEnd));
        ctx.quadraticCurveTo(xM, vy((vStart + vEnd) * 0.48), xR, vy(vEnd));
        ctx.stroke();
      }
    }

    // Ring 0: Inner collar pointed lotus frieze in light turquoise & gold
    for (let s = 0; s < sectors; s++) {
      const cx = (s + 0.5) * sw;
      drawTurquoiseGoldMedallion(cx, 0.095, sw * 0.28, 0.068, '#5eb7c7', '#3a8c9d', '#d8ab40');
    }

    // Ring 1: Primary light turquoise & gold geometric medallions along radial ribs
    for (let s = 0; s <= sectors; s++) {
      const cx = s * sw;
      drawTurquoiseGoldMedallion(cx, 0.23, sw * 0.33, 0.09, '#73c6d4', '#4297a8', '#dfb54c');
    }

    // Ring 2: Secondary centered soft turquoise & gold geometric stars
    for (let s = 0; s < sectors; s++) {
      const cx = (s + 0.5) * sw;
      drawTurquoiseGoldMedallion(cx, 0.38, sw * 0.30, 0.088, '#88d2de', '#4ca1b2', '#e4bf5e');
    }

    // Ring 3: Delicate pale turquoise & gold outer medallions
    for (let s = 0; s <= sectors; s++) {
      const cx = s * sw;
      drawTurquoiseGoldMedallion(cx, 0.54, sw * 0.24, 0.072, '#a3dce5', '#5eb2c2', '#e7c976');
    }

    // Ring 4: Soft ornamental border stars near outer scalloped rim
    for (let s = 0; s < sectors; s++) {
      const cx = (s + 0.5) * sw;
      drawTurquoiseGoldMedallion(cx, 0.72, sw * 0.19, 0.055, '#bce5ec', '#6dbbc9', '#e8cf86');
    }

    // Radial turquoise & gilded trim tension seams
    for (let s = 0; s <= sectors; s++) {
      const x = s * sw;
      ctx.strokeStyle = 'rgba(212, 166, 62, 0.65)';
      ctx.lineWidth = s === 0 || s === sectors ? 6.0 : 4.0;
      ctx.beginPath();
      ctx.moveTo(x, vy(0));
      ctx.lineTo(x, vy(1));
      ctx.stroke();

      ctx.strokeStyle = 'rgba(72, 162, 180, 0.58)';
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }

    // Ornamental light turquoise & gold scalloped outer perimeter band
    ctx.fillStyle = 'rgba(94, 183, 199, 0.36)';
    ctx.fillRect(0, 0, w, 24);
    ctx.fillStyle = 'rgba(216, 172, 68, 0.72)';
    ctx.fillRect(0, 22, w, 5);
  });
  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Backwards-compatible alias returning top PTFE canopy texture */
export function createUmbrellaCanopyTexture(anisotropy = 8): THREE.CanvasTexture {
  return createUmbrellaCanopyTopTexture(anisotropy);
}

/** Pure bright white Madinah marble umbrella column shaft texture with delicate veining & bronze-gold trim bands (512x1024) */
export function createUmbrellaGraniteShaftTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_umbrella_white_marble_v2', 512, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#f8f6f1';
    ctx.fillRect(0, 0, w, h);

    // Subtle natural white Thassos/Carrara marble tonal veining
    for (let i = 0; i < 1600; i++) {
      const rx = (((Math.sin(i * 12.7) * 43758.5) % 1) + 1) % 1 * w;
      const ry = (((Math.cos(i * 31.3) * 24189.2) % 1) + 1) % 1 * h;
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(212, 206, 196, 0.24)'
          : i % 3 === 1
            ? 'rgba(255, 255, 255, 0.45)'
            : 'rgba(196, 189, 178, 0.16)';
      ctx.fillRect(rx, ry, 3 + (i % 6), 2 + (i % 4));
    }

    // Crisp recessed vertical reveals along octagonal white marble faces
    const cols = 8;
    const cw = w / cols;
    ctx.strokeStyle = 'rgba(186, 178, 165, 0.45)';
    ctx.lineWidth = 2.5;
    for (let c = 0; c <= cols; c++) {
      ctx.beginPath();
      ctx.moveTo(c * cw, 0);
      ctx.lineTo(c * cw, h);
      ctx.stroke();
    }

    // Refined white marble drum joints
    const rows = 4;
    const ch = h / rows;
    for (let r = 1; r < rows; r++) {
      ctx.strokeStyle = 'rgba(174, 165, 150, 0.48)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, r * ch);
      ctx.lineTo(w, r * ch);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, r * ch + 3);
      ctx.lineTo(w, r * ch + 3);
      ctx.stroke();
    }

    // Ornate top & bottom gilded-bronze dado bands framing shaft ends
    for (const yBand of [0, h - 28]) {
      ctx.fillStyle = '#9a7122';
      ctx.fillRect(0, yBand, w, 28);
      ctx.fillStyle = '#dfb54c';
      ctx.fillRect(0, yBand + 6, w, 16);
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Ornate Gilded Bronze & Ivory sculpted decorative umbrella capital texture (1024x512) */
export function createUmbrellaCapitalTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_umbrella_capital_bronze_v2', 1024, 512, (ctx, w, h) => {
    // Burnished gilded-bronze ornamental capital base
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#c69939');
    grad.addColorStop(0.5, '#b08228');
    grad.addColorStop(1, '#8c6318');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Sculpted bronze cornice trim bands
    ctx.fillStyle = '#755011';
    ctx.fillRect(0, 0, w, 34);
    ctx.fillRect(0, h - 34, w, 34);
    ctx.fillStyle = '#f1d277';
    ctx.fillRect(0, 34, w, 8);
    ctx.fillRect(0, h - 42, w, 8);

    const panels = 8;
    const pw = w / panels;
    for (let p = 0; p < panels; p++) {
      const x0 = p * pw;
      const cx = x0 + pw * 0.5;
      ctx.strokeStyle = '#68450d';
      ctx.lineWidth = 4;
      ctx.strokeRect(x0 + 8, 48, pw - 16, h - 96);

      // Luminous white marble backing inlay inside each bronze frame
      ctx.fillStyle = '#f5f2eb';
      ctx.fillRect(x0 + 14, 54, pw - 28, h - 108);

      // Central gilded bronze arabesque foliate medallion
      ctx.fillStyle = '#bd8e2f';
      ctx.beginPath();
      ctx.moveTo(cx, 78);
      ctx.quadraticCurveTo(cx + pw * 0.30, h * 0.46, cx, h - 84);
      ctx.quadraticCurveTo(cx - pw * 0.30, h * 0.46, cx, 78);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#f4d97c';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Inner bronze rosette
      ctx.strokeStyle = '#735012';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, h * 0.46, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f6df8c';
      ctx.beginPath();
      ctx.arc(cx, h * 0.46, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Crisp White Marble & Gilded Bronze Rosette collar frieze texture (1024x256) */
export function createUmbrellaGreyCollarTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_umbrella_white_bronze_collar_v2', 1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f6f3ec';
    ctx.fillRect(0, 0, w, h);

    // Upper & lower gilded-bronze molded cornice rims
    ctx.fillStyle = '#997020';
    ctx.fillRect(0, 0, w, 24);
    ctx.fillRect(0, h - 24, w, 24);
    ctx.fillStyle = '#e5be58';
    ctx.fillRect(0, 22, w, 6);
    ctx.fillRect(0, h - 28, w, 6);

    const faces = 8;
    const fw = w / faces;
    for (let f = 0; f < faces; f++) {
      const x0 = f * fw;
      ctx.strokeStyle = '#b99038';
      ctx.lineWidth = 4;
      ctx.strokeRect(x0 + 8, 36, fw - 16, h - 72);

      // 3 ornate gilded-bronze circular rosettes per white marble collar face
      for (const frac of [0.26, 0.5, 0.74]) {
        const cx = x0 + fw * frac;
        const cy = h * 0.5;
        ctx.fillStyle = '#bd8e2f';
        ctx.beginPath();
        ctx.arc(cx, cy, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f3d776';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#735012';
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Louvered white & warm golden-lit lantern window pane texture (256x256) */
export function createUmbrellaLanternGlassTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_umbrella_lantern_glass_v2', 256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#f4eedf');
    grad.addColorStop(0.5, '#e8dfc9');
    grad.addColorStop(1, '#d8ccb2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Crisp horizontal cream/bronze protective louvers
    const slats = 14;
    const sh = h / slats;
    for (let i = 0; i < slats; i++) {
      const y = i * sh;
      ctx.fillStyle = 'rgba(138, 108, 52, 0.45)';
      ctx.fillRect(10, y + sh * 0.55, w - 20, 4);
      ctx.fillStyle = 'rgba(255, 252, 242, 0.65)';
      ctx.fillRect(10, y + sh * 0.35, w - 20, 3);
    }

    ctx.strokeStyle = 'rgba(178, 138, 54, 0.75)';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Closed Masjid an-Nabawi 8-fluted pure white cylindrical casing texture (1024px) with slender dark-brown / gilded-bronze fold strips */
export function createUmbrellaClosedSleeveTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_umbrella_closed_sleeve_white_v2', 1024, 1024, (ctx, w, h) => {
    const vy = (v: number) => h * (1 - v);

    // Pure bright architectural white outer cylindrical casing
    const baseGrad = ctx.createLinearGradient(0, vy(0), 0, vy(1));
    baseGrad.addColorStop(0, '#f6f4ef');
    baseGrad.addColorStop(0.5, '#fbfaf7');
    baseGrad.addColorStop(0.92, '#f4f2ec');
    baseGrad.addColorStop(1, '#eae5da');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    const ribs = 8;
    const rw = w / ribs;

    // Gentle crisp white facet highlights across the 8 folded white panels
    for (let i = 0; i < ribs; i++) {
      const xStart = i * rw;
      const facetGrad = ctx.createLinearGradient(xStart, 0, xStart + rw, 0);
      facetGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.35)');
      facetGrad.addColorStop(0.42, 'rgba(222, 218, 210, 0.14)');
      facetGrad.addColorStop(0.5, 'rgba(205, 198, 186, 0.22)');
      facetGrad.addColorStop(0.58, 'rgba(222, 218, 210, 0.14)');
      facetGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.35)');
      ctx.fillStyle = facetGrad;
      ctx.fillRect(xStart, 0, rw, h);
    }

    // Slender longitudinal protective strips in dark bronze-brown & gilded bronze along vertical fold edges ((i + 0.5) * rw)
    for (let i = 0; i < ribs; i++) {
      const xEdge = (i + 0.5) * rw;
      // Dark bronze-brown outer protective strip
      ctx.fillStyle = '#4a321d';
      ctx.fillRect(xEdge - 7, vy(0.93), 14, vy(0.02) - vy(0.93));
      // Inner gilded-bronze gleam line
      ctx.fillStyle = '#d1a33f';
      ctx.fillRect(xEdge - 2.5, vy(0.93), 5, vy(0.02) - vy(0.93));
    }

    // Upper & lower sleek gilded-bronze collar trim rings hugging the white cylinder
    for (const vBand of [0.055, 0.895]) {
      ctx.fillStyle = '#5c3f22';
      ctx.fillRect(0, vy(vBand + 0.012), w, h * 0.024);
      ctx.fillStyle = '#dfB652';
      ctx.fillRect(0, vy(vBand + 0.006), w, h * 0.012);
    }

    // Slender gilded-bronze & white architectural crown accents near upper shoulder (v ~ 0.82)
    const vDiamondMid = 0.80;
    const halfDiamondH = 0.055;
    const halfDiamondW = rw * 0.16;
    for (let i = 0; i <= ribs; i++) {
      const cx = i * rw;
      ctx.beginPath();
      ctx.moveTo(cx, vy(vDiamondMid + halfDiamondH));
      ctx.lineTo(cx + halfDiamondW, vy(vDiamondMid));
      ctx.lineTo(cx, vy(vDiamondMid - halfDiamondH));
      ctx.lineTo(cx - halfDiamondW, vy(vDiamondMid));
      ctx.closePath();
      ctx.fillStyle = '#e5be58';
      ctx.fill();
      ctx.strokeStyle = '#6c4d19';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Crisp central white rib highlight lines (preserving pure white backing at u ~ 0.04)
    for (let i = 1; i <= ribs; i++) {
      const cx = i * rw;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx, vy(0.02));
      ctx.lineTo(cx, vy(0.94));
      ctx.stroke();
    }
  });
  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Pure white fluted closed cap texture crowned with a gleaming gilded-gold apex collar (512x512) */
export function createUmbrellaClosedCapTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_umbrella_closed_cap_white_gold_v2', 512, 512, (ctx, w, h) => {
    const vy = (v: number) => h * (1 - v);

    // Bright pure white lower fluted body
    ctx.fillStyle = '#faf8f3';
    ctx.fillRect(0, 0, w, h);

    // Matching slender dark-bronze & gilded-bronze vertical rib strips aligned to the 8 sleeves
    const cols = 8;
    const cw = w / cols;
    for (let i = 0; i < cols; i++) {
      const xEdge = (i + 0.5) * cw;
      ctx.fillStyle = '#4a321d';
      ctx.fillRect(xEdge - 4, vy(0.68), 8, vy(0) - vy(0.68));
      ctx.fillStyle = '#d4a63f';
      ctx.fillRect(xEdge - 1.5, vy(0.68), 3, vy(0) - vy(0.68));
    }

    // Ornate gilded gold crown collar capping the upper summit (v = 0.64 .. 1.0)
    const goldGrad = ctx.createLinearGradient(0, vy(0.64), 0, vy(1));
    goldGrad.addColorStop(0, '#b58424');
    goldGrad.addColorStop(0.35, '#e2b84c');
    goldGrad.addColorStop(0.75, '#f6dc84');
    goldGrad.addColorStop(1, '#d8aa3e');
    ctx.fillStyle = goldGrad;
    ctx.fillRect(0, vy(1), w, vy(0.64));

    ctx.fillStyle = '#5c3f22';
    ctx.fillRect(0, vy(0.645), w, 6);
  });
  const tex = finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Cream Madinah limestone minaret square shaft texture with recessed panels & slit openings */
export function createMinaretStoneShaftTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_minaret_stone_shaft', 512, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#e5d4bd';
    ctx.fillRect(0, 0, w, h);

    // Subtle limestone masonry courses
    const rows = 24;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      ctx.strokeStyle = 'rgba(138, 114, 88, 0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, r * rh);
      ctx.lineTo(w, r * rh);
      ctx.stroke();
    }

    // 1 centered panel per BoxGeometry face (since BoxGeometry maps 0..1 per face)
    const faces = 1;
    const fw = w / faces;
    for (let f = 0; f < faces; f++) {
      const x0 = f * fw;
      const cx = x0 + fw * 0.5;

      // Recessed central vertical architectural panel
      ctx.fillStyle = 'rgba(196, 174, 146, 0.34)';
      ctx.fillRect(x0 + fw * 0.16, h * 0.08, fw * 0.68, h * 0.82);
      ctx.strokeStyle = 'rgba(116, 94, 70, 0.45)';
      ctx.lineWidth = 4;
      ctx.strokeRect(x0 + fw * 0.16, h * 0.08, fw * 0.68, h * 0.82);

      // Vertical corner pilaster trim stripes
      ctx.fillStyle = 'rgba(248, 238, 222, 0.45)';
      ctx.fillRect(x0 + fw * 0.06, 0, 10, h);
      ctx.fillRect(x0 + fw * 0.94 - 10, 0, 10, h);

      // Narrow vertical arrow-slit window & pointed arch niche near upper shaft
      ctx.fillStyle = '#33281f';
      ctx.fillRect(cx - 10, h * 0.68, 20, h * 0.14);
      ctx.fillRect(cx - 10, h * 0.24, 20, h * 0.12);
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Pierced-stone geometric lattice balustrade texture for minaret balconies */
export function createMinaretBalconyLatticeTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_minaret_balcony_lattice', 512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#e7d7c0';
    ctx.fillRect(0, 0, w, h);

    // Top and bottom moulded coping ledges
    ctx.fillStyle = '#cdb99d';
    ctx.fillRect(0, 0, w, 16);
    ctx.fillRect(0, h - 16, w, 16);

    const cells = 24;
    const cw = w / cells;
    for (let i = 0; i < cells; i++) {
      const cx = (i + 0.5) * cw;
      const cy = h * 0.5;
      // Dark recessed openwork geometric aperture
      ctx.fillStyle = '#2b221b';
      ctx.fillRect(i * cw + 5, 22, cw - 10, h - 44);

      // Cream stone diagonal X-lattice inside each opening
      ctx.strokeStyle = '#e8dac4';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(i * cw + 5, 22);
      ctx.lineTo((i + 1) * cw - 5, h - 22);
      ctx.moveTo((i + 1) * cw - 5, 22);
      ctx.lineTo(i * cw + 5, h - 22);
      ctx.stroke();

      ctx.fillStyle = '#dfd0b8';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Grey-beige horizontal carved chevron zigzag band for Saudi Expansion minarets */
export function createMinaretExpansionChevronTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_minaret_exp_chevron', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#dfd1bc';
    ctx.fillRect(0, 0, w, h);

    // Top dark-grey frieze collar strip matching real 104m minarets
    ctx.fillStyle = '#7c7670';
    ctx.fillRect(0, 0, w, h * 0.14);
    ctx.fillStyle = '#cbbba4';
    ctx.fillRect(0, h * 0.14, w, 8);

    const bands = 12;
    const waves = 12;
    const bh = (h * 0.84) / bands;
    const ww = w / waves;

    for (let b = 0; b < bands; b++) {
      const y0 = h * 0.16 + b * bh;
      const isDark = b % 2 === 0;
      ctx.beginPath();
      ctx.moveTo(0, y0 + bh * 0.65);
      for (let i = 0; i < waves; i++) {
        ctx.lineTo((i + 0.5) * ww, y0 + bh * 0.15);
        ctx.lineTo((i + 1) * ww, y0 + bh * 0.65);
      }
      ctx.lineTo(w, y0 + bh + 4);
      ctx.lineTo(0, y0 + bh + 4);
      ctx.closePath();
      ctx.fillStyle = isDark ? '#9e9489' : '#e6d8c3';
      ctx.fill();

      ctx.strokeStyle = 'rgba(78, 70, 62, 0.35)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Iconic Mamluk burgundy-terracotta & cream chevron zigzag (أبلق متعرج) for Bab al-Salam & historic minarets */
export function createMinaretMamlukChevronTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_minaret_mamluk_chevron', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#efe2cf';
    ctx.fillRect(0, 0, w, h);

    const bands = 10;
    const waves = 8; // 1 wave per octagonal face
    const bh = h / bands;
    const ww = w / waves;

    for (let b = 0; b < bands; b++) {
      const y0 = b * bh;
      const isTerracotta = b % 2 === 0;
      ctx.beginPath();
      ctx.moveTo(0, y0 + bh * 0.72);
      for (let i = 0; i < waves; i++) {
        ctx.lineTo((i + 0.5) * ww, y0 + bh * 0.16);
        ctx.lineTo((i + 1) * ww, y0 + bh * 0.72);
      }
      ctx.lineTo(w, y0 + bh + 4);
      ctx.lineTo(0, y0 + bh + 4);
      ctx.closePath();
      ctx.fillStyle = isTerracotta ? '#7c2b25' : '#f1e4d1';
      ctx.fill();

      ctx.strokeStyle = 'rgba(65, 28, 22, 0.38)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Octagonal arched colonnade & upper circular oculus medallion texture for minaret Jawsaq tiers */
export function createMinaretArchLanternTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_minaret_arch_lantern', 512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e5d4bd';
    ctx.fillRect(0, 0, w, h);

    const faces = 8;
    const fw = w / faces;
    for (let f = 0; f < faces; f++) {
      const x0 = f * fw;
      const cx = x0 + fw * 0.5;

      // Upper circular oculus medallion
      ctx.fillStyle = '#2d231b';
      ctx.beginPath();
      ctx.arc(cx, h * 0.20, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#bfa98d';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Tall pointed Islamic arch recess
      ctx.fillStyle = '#292019';
      ctx.beginPath();
      ctx.moveTo(x0 + 13, h * 0.92);
      ctx.lineTo(x0 + 13, h * 0.46);
      ctx.quadraticCurveTo(x0 + 15, h * 0.35, cx, h * 0.32);
      ctx.quadraticCurveTo(x0 + fw - 15, h * 0.35, x0 + fw - 13, h * 0.46);
      ctx.lineTo(x0 + fw - 13, h * 0.92);
      ctx.closePath();
      ctx.fill();

      // Slender marble center mullion column & cream sill
      ctx.fillStyle = '#f2e8d9';
      ctx.fillRect(cx - 2.5, h * 0.48, 5, h * 0.44);
      ctx.fillStyle = '#cbb79c';
      ctx.fillRect(x0 + 8, h * 0.90, fw - 16, 12);
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Standing-seam ribbed olive-emerald lead texture for the Green Dome (512x512) */
export function createGreenDomeRibbedTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_green_dome_ribbed', 512, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#3a6f33');
    grad.addColorStop(0.55, '#2d5c28');
    grad.addColorStop(1, '#21481e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle weathered lead sheet horizontal lap seams
    for (let r = 1; r <= 7; r++) {
      const y = (r / 8) * h;
      ctx.strokeStyle = 'rgba(16, 40, 16, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // 32 radial standing-seam ribs running from cornice to apex
    const ribs = 32;
    const rw = w / ribs;
    for (let i = 0; i < ribs; i++) {
      const x = i * rw;
      ctx.fillStyle = 'rgba(78, 128, 66, 0.35)';
      ctx.fillRect(x, 0, 2.5, h);
      ctx.fillStyle = 'rgba(14, 34, 14, 0.48)';
      ctx.fillRect(x + 2.5, 0, 2.5, h);
    }

    // Authentic historic small upper ventilation grille window ("الشباك الصغير" on the Green Dome)
    ctx.fillStyle = '#182419';
    ctx.fillRect(w * 0.24, h * 0.28, 14, 10);
    ctx.strokeStyle = '#3d6b38';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(w * 0.24, h * 0.28, 14, 10);
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Octagonal & 16-sided stepped dark-green drum texture with blind arches & paired clerestory windows */
export function createGreenDomeDrumTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_green_dome_drum', 1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#244e23';
    ctx.fillRect(0, 0, w, h);

    // Subtle cornice bands separating lower blind arches & upper paired clerestory windows
    ctx.fillStyle = '#193a19';
    ctx.fillRect(0, 0, w, 16);
    ctx.fillRect(0, h * 0.44, w, 12);
    ctx.fillRect(0, h - 14, w, 14);

    // Upper frieze: 16 groups of paired arched clerestory windows
    const pairs = 16;
    const pw = w / pairs;
    for (let i = 0; i < pairs; i++) {
      const x0 = i * pw;
      for (const frac of [0.34, 0.66]) {
        const wx = x0 + pw * frac;
        ctx.fillStyle = '#102412';
        ctx.beginPath();
        ctx.arc(wx, h * 0.22, 6.5, Math.PI, 0);
        ctx.lineTo(wx + 6.5, h * 0.39);
        ctx.lineTo(wx - 6.5, h * 0.39);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#3d6e37';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Lower drum: 8 wide recessed rounded-arch bays
    const bays = 8;
    const bw = w / bays;
    for (let b = 0; b < bays; b++) {
      const x0 = b * bw;
      const cx = x0 + bw * 0.5;
      ctx.fillStyle = '#1c3e1c';
      ctx.beginPath();
      ctx.arc(cx, h * 0.68, bw * 0.28, Math.PI, 0);
      ctx.lineTo(cx + bw * 0.28, h * 0.92);
      ctx.lineTo(cx - bw * 0.28, h * 0.92);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#386734';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Whitewashed masonry square base texture of the Green Dome with arched oculus window clusters */
export function createGreenDomeWhiteBaseTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_green_dome_white_base', 512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f3f0e8';
    ctx.fillRect(0, 0, w, h);

    // Subtle plaster ashlar joints
    ctx.strokeStyle = 'rgba(186, 178, 165, 0.35)';
    ctx.lineWidth = 2;
    for (let r = 1; r < 6; r++) {
      ctx.beginPath();
      ctx.moveTo(0, (r * h) / 6);
      ctx.lineTo(w, (r * h) / 6);
      ctx.stroke();
    }

    // Centered rosette cluster of 6 dark circular/teardrop oculus apertures per square face
    const cx = w * 0.5;
    const cy = h * 0.58;
    const apertures = [
      { dx: 0, dy: -54, r: 22 },
      { dx: -44, dy: -16, r: 22 },
      { dx: 44, dy: -16, r: 22 },
      { dx: -44, dy: 38, r: 20 },
      { dx: 0, dy: 28, r: 20 },
      { dx: 44, dy: 38, r: 20 },
    ];
    for (const ap of apertures) {
      ctx.fillStyle = '#253827';
      ctx.beginPath();
      ctx.arc(cx + ap.dx, cy + ap.dy, ap.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d4cec2';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Ribbed silvery-pewter / burnished metallic-lead texture for rooftop & Al-Mihrab domes (512x512) */
export function createRibbedMetallicDomeTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_ribbed_metallic_dome', 512, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#dce2e8');
    grad.addColorStop(0.5, '#bdc5cd');
    grad.addColorStop(1, '#98a1ab');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle concentric lap seams
    for (let r = 1; r <= 6; r++) {
      const y = (r / 7) * h;
      ctx.strokeStyle = 'rgba(72, 80, 88, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // 24 vertical lead-sheet standing seams
    const ribs = 24;
    const rw = w / ribs;
    for (let i = 0; i < ribs; i++) {
      const x = i * rw;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fillRect(x, 0, 3, h);
      ctx.fillStyle = 'rgba(65, 74, 84, 0.42)';
      ctx.fillRect(x + 3, 0, 3, h);
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Cream-white stone drum texture for the large ribbed metallic dome beside the Green Dome */
export function createMetallicDomeDrumTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_metallic_dome_drum', 512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#efe8da';
    ctx.fillRect(0, 0, w, h);

    // Top stone cornice & dark horizontal frieze band
    ctx.fillStyle = '#d8cbb7';
    ctx.fillRect(0, 0, w, 18);
    ctx.fillRect(0, h - 18, w, 18);

    // 5 recessed dark rectangular windows across upper face
    const count = 5;
    const step = (w - 96) / count;
    for (let i = 0; i < count; i++) {
      const wx = 56 + i * step;
      ctx.fillStyle = '#332920';
      ctx.fillRect(wx, 44, 34, 48);
      ctx.strokeStyle = '#c4b39a';
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, 44, 34, 48);
    }

    // Center bronze/terracotta circular medallion below windows
    ctx.fillStyle = '#7e5a31';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.65, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d4aa4c';
    ctx.lineWidth = 4;
    ctx.stroke();
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Rawdah Ash-Sharifah 8-paneled white marble & gold dado sheathing with circular dark-emerald inlays (image_9f5d4543 right) */
export function createRawdahDadoTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_rawdah_dado_v1', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#f3eee4';
    ctx.fillRect(0, 0, w, h);

    // Top, middle, and bottom raised gold molding belts
    for (const [y, bh] of [
      [0, 22],
      [h * 0.56, 22],
      [h - 24, 24],
    ]) {
      const mg = ctx.createLinearGradient(0, y, 0, y + bh);
      mg.addColorStop(0, '#f6dc82');
      mg.addColorStop(0.5, '#d2a234');
      mg.addColorStop(1, '#9c6e18');
      ctx.fillStyle = mg;
      ctx.fillRect(0, y, w, bh);
    }

    // 8 vertical paneled facets around column circumference
    const panels = 8;
    const pw = w / panels;
    for (let i = 0; i < panels; i++) {
      const x0 = i * pw;
      const cx = x0 + pw * 0.5;

      // Vertical fluted pilaster seam
      ctx.fillStyle = '#ded5c5';
      ctx.fillRect(x0, 22, 5, h - 46);
      ctx.fillStyle = '#faf7f1';
      ctx.fillRect(x0 + 5, 22, 3, h - 46);

      // Upper square cartouche (dark circular medallion framed in gold + rose-cream corner highlights)
      const uTop = 34;
      const uH = h * 0.56 - 46;
      ctx.fillStyle = '#ebe1d2';
      ctx.fillRect(x0 + 10, uTop, pw - 20, uH);
      ctx.strokeStyle = '#d3a53a';
      ctx.lineWidth = 3.2;
      ctx.strokeRect(x0 + 10, uTop, pw - 20, uH);

      // Rose-terracotta accent corners
      ctx.fillStyle = '#b9786b';
      ctx.fillRect(x0 + 13, uTop + 3, 8, 8);
      ctx.fillRect(x0 + pw - 21, uTop + 3, 8, 8);
      ctx.fillRect(x0 + 13, uTop + uH - 11, 8, 8);
      ctx.fillRect(x0 + pw - 21, uTop + uH - 11, 8, 8);

      // Dark obsidian-emerald circular disc framed in gold ring
      ctx.fillStyle = '#19261e';
      ctx.beginPath();
      ctx.arc(cx, uTop + uH * 0.5, Math.min(pw * 0.24, 15), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e5be53';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Lower vertical tall inlaid panel with double gold frame
      const lTop = h * 0.56 + 34;
      const lH = h - 36 - lTop;
      ctx.fillStyle = '#ede3d4';
      ctx.fillRect(x0 + 11, lTop, pw - 22, lH);
      ctx.strokeStyle = '#d2a338';
      ctx.lineWidth = 3;
      ctx.strokeRect(x0 + 11, lTop, pw - 22, lH);

      ctx.strokeStyle = '#7e997e';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x0 + 16, lTop + 6, pw - 32, lH - 12);
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Crisp white & gold veined Carrara marble upper shaft of Al-Rawdah historical pillars */
export function createRawdahShaftTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_rawdah_shaft_v2', 512, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#eee9df');
    grad.addColorStop(0.5, '#fbf9f4');
    grad.addColorStop(1, '#ece7dd');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let v = 0; v < 24; v++) {
      const xStart = (((Math.sin(v * 13.7) * 43758.5) % 1 + 1) % 1) * w;
      const yStart = (((Math.cos(v * 29.1) * 24189.2) % 1 + 1) % 1) * h;
      ctx.beginPath();
      ctx.moveTo(xStart, yStart);
      ctx.quadraticCurveTo(xStart + Math.sin(v * 2.5) * 65, yStart + 75, xStart + Math.cos(v * 4.9) * 80, yStart + 160);
      ctx.strokeStyle = v % 2 === 0 ? 'rgba(176, 165, 148, 0.22)' : 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.6 + (v % 3) * 0.8;
      ctx.stroke();
    }

    // Horizontal thin gold ornamental ring trims
    for (const y of [44, h - 44]) {
      ctx.fillStyle = '#e1b84e';
      ctx.fillRect(0, y, w, 12);
      ctx.fillStyle = '#9c711c';
      ctx.fillRect(0, y + 12, w, 3);
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Circular Emerald-Green & Gold Laurel Wreath Medallion for named Rawdah pillars (image_9f5d4543 left) */
export function createRawdahMedallionTexture(nameAr: string, anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas(`nabawi_rawdah_medal_${nameAr}`, 512, 512, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;

    // Warm gilded outer laurel bezel
    const bezelGrad = ctx.createRadialGradient(cx, cy, 170, cx, cy, 250);
    bezelGrad.addColorStop(0, '#a8791b');
    bezelGrad.addColorStop(0.45, '#f4d97c');
    bezelGrad.addColorStop(0.82, '#cfa032');
    bezelGrad.addColorStop(1, '#7a5410');
    ctx.fillStyle = bezelGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 252, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted scalloped laurel leaves around golden wreath
    const leaves = 24;
    for (let i = 0; i < leaves; i++) {
      const a = (i / leaves) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * 218, cy + Math.sin(a) * 218);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = i % 2 === 0 ? '#fae38c' : '#d6a636';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#755110';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Emerald-green deep lacquered interior field
    const emGrad = ctx.createRadialGradient(cx, cy - 28, 12, cx, cy, 192);
    emGrad.addColorStop(0, '#126b3b');
    emGrad.addColorStop(0.65, '#084725');
    emGrad.addColorStop(1, '#042b16');
    ctx.fillStyle = emGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 190, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#f3d471';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Embossed Golden Arabic Calligraphy ("هذه أسطوانة ...")
    const cleanTitle = nameAr.replace(/\s*\([^)]*\)/g, '').trim();
    ctx.fillStyle = '#fae186';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 6;
    ctx.font = 'bold 46px "Amiri", serif';
    ctx.fillText('هذه', cx, cy - 58);
    ctx.font = cleanTitle.length > 16 ? 'bold 42px "Amiri", serif' : 'bold 50px "Amiri", serif';
    ctx.fillText(cleanTitle, cx, cy + 28);
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Emerald-green & gold calligraphic collar band right below Rawdah capitals (image_29d7bb2c left) */
export function createRawdahNeckCollarTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_rawdah_neck_collar', 512, 192, (ctx, w, h) => {
    ctx.fillStyle = '#0a4826';
    ctx.fillRect(0, 0, w, h);

    // Upper & lower scalloped gold festoon drapes
    ctx.fillStyle = '#dfb548';
    ctx.fillRect(0, 0, w, 16);
    const scallops = 8;
    const sw = w / scallops;
    for (let i = 0; i < scallops; i++) {
      const cx = (i + 0.5) * sw;
      ctx.beginPath();
      ctx.arc(cx, h - 22, sw * 0.48, 0, Math.PI);
      ctx.fillStyle = '#d8aa3b';
      ctx.fill();
      ctx.strokeStyle = '#fae28a';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Gold stylized calligraphy cartouches around collar
    ctx.fillStyle = '#f5da7d';
    ctx.font = 'bold 34px "Amiri", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 4; i++) {
      const cx = (i + 0.5) * (w / 4);
      ctx.fillText('ﷺ محمد', cx, h * 0.44);
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Corinthian gilded acanthus & volute scroll capital with terracotta abacus for Rawdah pillars (image_29d7bb2c left) */
export function createRawdahCorinthianCapitalTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_rawdah_corinthian_cap', 512, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 42, 0, h);
    grad.addColorStop(0, '#f3d673');
    grad.addColorStop(0.45, '#d4a234');
    grad.addColorStop(1, '#986b15');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Top terracotta-crimson abacus band with gold rosettes (matching image_29d7bb2c left)
    ctx.fillStyle = '#8b463b';
    ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = '#ecc55a';
    ctx.fillRect(0, 44, w, 8);
    ctx.fillRect(0, 0, w, 8);

    const sides = 4;
    const sw = w / sides;
    for (let i = 0; i < sides; i++) {
      const x0 = i * sw;
      const cx = x0 + sw * 0.5;

      // Center gold rosette on terracotta abacus
      ctx.fillStyle = '#f4d97b';
      ctx.beginPath();
      ctx.arc(cx, 25, 11, 0, Math.PI * 2);
      ctx.fill();

      // Corner gold spiral volute scrolls
      for (const vx of [x0 + 18, x0 + sw - 18]) {
        ctx.strokeStyle = '#734e0f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(vx, 74, 14, 0, Math.PI * 1.75);
        ctx.stroke();
        ctx.strokeStyle = '#fae596';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Vertical carved acanthus leaf tiers
      for (let l = 0; l < 4; l++) {
        const lx = x0 + 16 + l * ((sw - 32) / 3);
        ctx.fillStyle = '#ecc656';
        ctx.beginPath();
        ctx.ellipse(lx, h * 0.62, 11, 46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#7c5611';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Bottom beaded collar ring
    ctx.fillStyle = '#fae28a';
    ctx.fillRect(0, h - 18, w, 18);
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Deep burgundy-terracotta red painted marble column shafts of the Historic Old Haram (image_0af24394 middle) */
export function createOldHaramRedShaftTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_old_haram_red_shaft', 512, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#5f1d18');
    grad.addColorStop(0.35, '#833028');
    grad.addColorStop(0.55, '#8f392f');
    grad.addColorStop(1, '#581a15');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Natural porphyry/red-marble subtle veining
    for (let v = 0; v < 28; v++) {
      const xs = (((Math.sin(v * 19.3) * 43758.5) % 1 + 1) % 1) * w;
      const ys = (((Math.cos(v * 31.7) * 24189.2) % 1 + 1) % 1) * h;
      ctx.beginPath();
      ctx.moveTo(xs, ys);
      ctx.quadraticCurveTo(xs + Math.sin(v * 2.1) * 55, ys + 60, xs + Math.cos(v * 4.3) * 70, ys + 130);
      ctx.strokeStyle = v % 3 === 0 ? 'rgba(218, 165, 138, 0.16)' : 'rgba(38, 10, 8, 0.28)';
      ctx.lineWidth = 1.5 + (v % 3) * 0.7;
      ctx.stroke();
    }

    // Subtle masonry drum seams & delicate gold top/bottom bands
    for (const yf of [0.25, 0.5, 0.75]) {
      ctx.strokeStyle = 'rgba(35, 10, 8, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, h * yf);
      ctx.lineTo(w, h * yf);
      ctx.stroke();
    }
    ctx.fillStyle = '#d4a741';
    ctx.fillRect(0, 0, w, 12);
    ctx.fillRect(0, h - 12, w, 12);
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Weathered cream-ochre stone column shaft along Old Haram colonnade edge (image_0af24394 left) */
export function createOldHaramStoneShaftTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_old_haram_stone_shaft', 512, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#cfc2ae');
    grad.addColorStop(0.5, '#e6dccb');
    grad.addColorStop(1, '#c9bba6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 420; i++) {
      const rx = (((Math.sin(i * 15.1) * 43758.5) % 1 + 1) % 1) * w;
      const ry = (((Math.cos(i * 27.9) * 24189.2) % 1 + 1) % 1) * h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 114, 92, 0.15)' : 'rgba(255, 250, 240, 0.18)';
      ctx.fillRect(rx, ry, 4, 3);
    }

    for (const yf of [0.25, 0.5, 0.75]) {
      ctx.strokeStyle = 'rgba(108, 94, 75, 0.34)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, h * yf);
      ctx.lineTo(w, h * yf);
      ctx.stroke();
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Carved buff limestone Ottoman impost block with Arabic calligraphic & geometric frieze (image_0af24394) */
export function createOldHaramStoneImpostTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_old_haram_stone_impost', 512, 160, (ctx, w, h) => {
    ctx.fillStyle = '#d7c3a4';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#ede1ce';
    ctx.fillRect(0, 0, w, 16);
    ctx.fillRect(0, h - 16, w, 16);
    ctx.fillStyle = '#998264';
    ctx.fillRect(0, 16, w, 5);
    ctx.fillRect(0, h - 21, w, 5);

    // Carved ornamental cartouches with gilded calligraphic band
    ctx.fillStyle = '#bfa682';
    ctx.fillRect(10, 34, w - 20, h - 68);
    ctx.strokeStyle = '#7d6546';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(10, 34, w - 20, h - 68);

    ctx.fillStyle = '#5a4327';
    ctx.font = 'bold 28px "Amiri", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('لا إله إلا الله محمد رسول الله', w * 0.5, h * 0.5);
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Historic carved dark-basalt & warm cream sandstone Ablaq arch voussoir texture for Old Haram (image_0af24394 left) */
export function createOldHaramAblaqStoneTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_old_haram_ablaq_stone', 512, 256, (ctx, w, h) => {
    const halfW = w * 0.5;

    ctx.fillStyle = '#dfcfb6';
    ctx.fillRect(0, 0, halfW, h);
    ctx.strokeStyle = '#a89275';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 10, halfW - 16, h - 20);
    ctx.strokeStyle = 'rgba(122, 100, 74, 0.5)';
    ctx.beginPath();
    ctx.arc(halfW * 0.5, h * 0.5, 36, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#38322e';
    ctx.fillRect(halfW, 0, halfW, h);
    ctx.strokeStyle = '#221e1b';
    ctx.lineWidth = 4;
    ctx.strokeRect(halfW + 6, 8, halfW - 12, h - 16);

    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(halfW, 0);
    ctx.lineTo(halfW, h);
    ctx.stroke();
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Courtyard perimeter fluted white marble column shaft with dark-olive & gold floral arabesque inlays (image_0af24394 right) */
export function createCourtyardColumnTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_courtyard_floral_col', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#f3efe6';
    ctx.fillRect(0, 0, w, h);

    const panels = 8;
    const pw = w / panels;
    for (let i = 0; i < panels; i++) {
      const x0 = i * pw;
      const cx = x0 + pw * 0.5;

      // Recessed marble flute channel shading
      const fg = ctx.createLinearGradient(x0, 0, x0 + pw, 0);
      fg.addColorStop(0, '#dcd5c8');
      fg.addColorStop(0.25, '#f8f5ef');
      fg.addColorStop(0.75, '#f5f1e9');
      fg.addColorStop(1, '#d8d0c3');
      ctx.fillStyle = fg;
      ctx.fillRect(x0 + 2, 0, pw - 4, h);

      // Vertical floral arabesque dark-olive & gold vine inlay along every panel center
      ctx.strokeStyle = '#4f5d47';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx, 28);
      ctx.lineTo(cx, h - 28);
      ctx.stroke();

      for (let y = 48; y < h - 40; y += 54) {
        ctx.fillStyle = '#53624a';
        ctx.beginPath();
        ctx.ellipse(cx - 8, y, 6, 12, -0.45, 0, Math.PI * 2);
        ctx.ellipse(cx + 8, y, 6, 12, 0.45, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#c89e40';
        ctx.beginPath();
        ctx.arc(cx, y - 16, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Courtyard perimeter slate-blue & carved ivory stone Ablaq arch texture (image_29d7bb2c middle) */
export function createCourtyardAblaqStoneTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_courtyard_ablaq_blue', 512, 256, (ctx, w, h) => {
    const halfW = w * 0.5;

    // Carved cream limestone voussoir
    ctx.fillStyle = '#ece7dd';
    ctx.fillRect(0, 0, halfW, h);
    ctx.strokeStyle = '#cbc3b4';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 10, halfW - 16, h - 20);
    ctx.strokeStyle = 'rgba(145, 138, 125, 0.5)';
    ctx.beginPath();
    ctx.arc(halfW * 0.5, h * 0.5, 38, 0, Math.PI * 2);
    ctx.stroke();

    // Slate steel-blue stone voussoir matching image_29d7bb2c middle
    ctx.fillStyle = '#60768b';
    ctx.fillRect(halfW, 0, halfW, h);
    ctx.strokeStyle = '#47596b';
    ctx.lineWidth = 4;
    ctx.strokeRect(halfW + 6, 8, halfW - 12, h - 16);

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(halfW, 0);
    ctx.lineTo(halfW, h);
    ctx.stroke();
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Crisp pale ivory carved ashlar stone spandrel texture for Courtyard arcades (image_29d7bb2c middle) */
export function createCourtyardSpandrelStoneTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_courtyard_spandrel', 512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#eae6de';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(165, 160, 150, 0.35)';
    ctx.lineWidth = 2;
    for (let y = 42; y < h; y += 42) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#dad4c8';
    ctx.fillRect(0, 0, w, 28);
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Pierced cream-stone diamond mashrabiya lattice screen texture inside Courtyard arch tympanums (image_29d7bb2c middle) */
export function createCourtyardLatticeTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_courtyard_lattice', 512, 512, (ctx, w, h) => {
    // Deep recessed shadowed stone interior behind screen
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#3a342e');
    bg.addColorStop(0.55, '#594b3c');
    bg.addColorStop(1, '#2f2924');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Diagonal carved stone diamond lattice ribs
    ctx.strokeStyle = '#e8e2d6';
    ctx.lineWidth = 11;
    const step = 46;
    for (let d = -h; d < w + h; d += step) {
      ctx.beginPath();
      ctx.moveTo(d, 0);
      ctx.lineTo(d + h, h);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(d, h);
      ctx.lineTo(d + h, 0);
      ctx.stroke();
    }

    // Subtle crisp bevel highlight on ribs
    ctx.strokeStyle = 'rgba(130, 122, 108, 0.45)';
    ctx.lineWidth = 3;
    for (let d = -h; d < w + h; d += step) {
      ctx.beginPath();
      ctx.moveTo(d + 4, 0);
      ctx.lineTo(d + h + 4, h);
      ctx.stroke();
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Rich carved walnut wood grain & Islamic geometric arabesque relief texture for Mushaf cabinets */
export function createMushafCabinetWoodTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_mushaf_cabinet_wood_v2', 512, 512, (ctx, w, h) => {
    const baseGrad = ctx.createLinearGradient(0, 0, w, h);
    baseGrad.addColorStop(0, '#5a361c');
    baseGrad.addColorStop(0.5, '#6b4225');
    baseGrad.addColorStop(1, '#472813');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Fine natural vertical & wavy hardwood grain streaks
    for (let i = 0; i < 160; i++) {
      const x = (((Math.sin(i * 19.3) * 43758.5) % 1 + 1) % 1) * w;
      const sway = Math.sin(i * 2.1) * 14;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(32, 16, 6, 0.30)' : 'rgba(136, 86, 48, 0.22)';
      ctx.lineWidth = 1.2 + (i % 3) * 0.9;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + sway, h * 0.33, x - sway, h * 0.66, x + sway * 0.4, h);
      ctx.stroke();
    }

    // Carved Islamic geometric 8-pointed star wood relief lattice & gilded inlay border
    const step = 128;
    for (let gx = step * 0.5; gx < w; gx += step) {
      for (let gy = step * 0.5; gy < h; gy += step) {
        ctx.save();
        ctx.translate(gx, gy);
        ctx.strokeStyle = 'rgba(28, 14, 6, 0.55)';
        ctx.lineWidth = 5;
        ctx.strokeRect(-44, -44, 88, 88);
        ctx.strokeStyle = 'rgba(218, 178, 88, 0.32)';
        ctx.lineWidth = 2;
        ctx.strokeRect(-38, -38, 76, 76);

        for (let r = 0; r < 2; r++) {
          ctx.strokeStyle = 'rgba(218, 178, 88, 0.38)';
          ctx.lineWidth = 2.2;
          ctx.strokeRect(-22, -22, 44, 44);
          ctx.rotate(Math.PI / 4);
        }
        ctx.restore();
      }
    }

    // Double inlaid carved outer border molding lines
    ctx.strokeStyle = 'rgba(220, 178, 84, 0.36)';
    ctx.lineWidth = 5;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.strokeStyle = 'rgba(30, 15, 6, 0.5)';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, w - 36, h - 36);
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** 6-slot Ornate Madinah Emerald-Green Mushaf Spine & Binding Atlas with gold filigree */
export function createMushafVolumeTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_mushaf_volume_atlas_v2', 512, 256, (ctx, w, h) => {
    const variants = [
      { bg: '#0c5e36', border: '#ebd06a', accent: '#073b21', med: '#f6dc84' },
      { bg: '#0a4f2d', border: '#e3c05a', accent: '#06321c', med: '#fae28e' },
      { bg: '#0e693d', border: '#f0cf6c', accent: '#084225', med: '#f9e392' },
      { bg: '#0d5833', border: '#e6c25c', accent: '#07381f', med: '#f5dc88' },
      { bg: '#116d40', border: '#f2d374', accent: '#094527', med: '#fae496' },
      { bg: '#0b5330', border: '#e5be56', accent: '#06341d', med: '#f2d374' },
    ];

    const slotW = w / variants.length;
    variants.forEach((v, idx) => {
      const x0 = idx * slotW;
      // Rich leatherette shading across rounded spine curve
      const sGrad = ctx.createLinearGradient(x0, 0, x0 + slotW, 0);
      sGrad.addColorStop(0, v.accent);
      sGrad.addColorStop(0.25, v.bg);
      sGrad.addColorStop(0.62, v.bg);
      sGrad.addColorStop(1, v.accent);
      ctx.fillStyle = sGrad;
      ctx.fillRect(x0, 0, slotW, h);

      // Vertical spine separator crease
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x0, 0, 3, h);
      ctx.fillRect(x0 + slotW - 3, 0, 3, h);

      // Gold stamped outer border panel
      ctx.strokeStyle = v.border;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(x0 + 9, 14, slotW - 18, h - 28);

      // Twin raised gold-leaf spine hubs near top & bottom
      for (const gy of [28, 42, h - 42, h - 28]) {
        ctx.fillStyle = v.border;
        ctx.fillRect(x0 + 6, gy, slotW - 12, 5);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(x0 + 6, gy + 5, slotW - 12, 2);
      }

      // Centered ornate Islamic oval rosette & miniature calligraphy mark on spine
      const cx = x0 + slotW * 0.5;
      const cy = h * 0.5;
      ctx.fillStyle = v.accent;
      ctx.beginPath();
      ctx.ellipse(cx, cy, slotW * 0.24, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = v.med;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.strokeStyle = v.border;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy, slotW * 0.14, 20, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Small gold diamond accent above & below medallion
      for (const dy of [-52, 52]) {
        ctx.fillStyle = v.med;
        ctx.beginPath();
        ctx.moveTo(cx, cy + dy - 6);
        ctx.lineTo(cx + 6, cy + dy);
        ctx.lineTo(cx, cy + dy + 6);
        ctx.lineTo(cx - 6, cy + dy);
        ctx.closePath();
        ctx.fill();
      }
    });
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Crisp architectural linear bar-grille AC diffuser texture (deep shadowed plenum + brushed metallic horizontal slats) */
export function createAcGrilleLouverTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_ac_grille_louver_v2', 512, 256, (ctx, w, h) => {
    // Deep recessed dark plenum chamber
    ctx.fillStyle = '#0d1013';
    ctx.fillRect(0, 0, w, h);

    // Subtle interior duct depth shadow vignette
    const vg = ctx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, w * 0.58);
    vg.addColorStop(0, 'rgba(26, 30, 34, 0.85)');
    vg.addColorStop(1, 'rgba(8, 10, 12, 0.98)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);

    // 7 sharp architectural brushed-bronze/aluminum horizontal louver blades
    const bladeCount = 7;
    const padX = 16;
    const padY = 18;
    const usableH = h - padY * 2;
    const pitch = usableH / bladeCount;
    for (let i = 0; i < bladeCount; i++) {
      const y = padY + i * pitch;
      // Top bevel catchlight on angled blade
      const bGrad = ctx.createLinearGradient(0, y, 0, y + pitch * 0.48);
      bGrad.addColorStop(0, '#c8b896');
      bGrad.addColorStop(0.55, '#8c8374');
      bGrad.addColorStop(1, '#3b3935');
      ctx.fillStyle = bGrad;
      ctx.fillRect(padX, y + 2, w - padX * 2, Math.max(6, pitch * 0.44));
    }

    // 3 vertical structural support mullions behind front blades
    ctx.fillStyle = '#5c554b';
    for (const vx of [w * 0.25, w * 0.5, w * 0.75]) {
      ctx.fillRect(vx - 3, padY, 6, usableH);
    }

    // Chamfered brushed bronze outer bezel border
    ctx.strokeStyle = '#9c8660';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.strokeStyle = '#5c4e36';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, w - 28, h - 28);
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Green & Gold illuminated signboard for exterior plaza Escalator, Elevator, Restroom & Parking Kiosks */
export function createEscalatorSignTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_escalator_sign_v2', 1024, 192, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0, '#07361f');
    bg.addColorStop(0.5, '#0d5a35');
    bg.addColorStop(1, '#07361f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle Islamic geometric diamond filigree
    ctx.strokeStyle = 'rgba(235, 198, 98, 0.11)';
    ctx.lineWidth = 2;
    for (let x = 24; x < w; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x, 18);
      ctx.lineTo(x + 18, h * 0.5);
      ctx.lineTo(x, h - 18);
      ctx.lineTo(x - 18, h * 0.5);
      ctx.closePath();
      ctx.stroke();
    }

    // Gold beveled border frame
    ctx.strokeStyle = '#e5be5c';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.strokeStyle = '#8d6e26';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, w - 32, h - 32);

    // Compact side circular badge icons (downward escalator on left, elevator/parking on right)
    const drawBadge = (cx: number, symbol: 'esc' | 'elev') => {
      ctx.fillStyle = '#083d23';
      ctx.beginPath();
      ctx.arc(cx, h * 0.5, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f0cc6c';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 4;
      if (symbol === 'esc') {
        ctx.beginPath();
        ctx.moveTo(cx - 22, h * 0.5 + 16);
        ctx.lineTo(cx - 8, h * 0.5 + 16);
        ctx.lineTo(cx + 10, h * 0.5 - 12);
        ctx.lineTo(cx + 22, h * 0.5 - 12);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - 14, h * 0.5 - 14);
        ctx.lineTo(cx + 2, h * 0.5 - 1);
        ctx.stroke();
      } else {
        ctx.strokeRect(cx - 14, h * 0.5 - 12, 28, 28);
        ctx.fillStyle = '#f5d474';
        ctx.beginPath();
        ctx.moveTo(cx, h * 0.5 - 28);
        ctx.lineTo(cx - 8, h * 0.5 - 18);
        ctx.lineTo(cx + 8, h * 0.5 - 18);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx, h * 0.5 + 28);
        ctx.lineTo(cx - 8, h * 0.5 + 18);
        ctx.lineTo(cx + 8, h * 0.5 + 18);
        ctx.closePath();
        ctx.fill();
      }
    };
    drawBadge(74, 'esc');
    drawBadge(w - 74, 'elev');

    // Main Arabic Signage (exact requested text)
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.font = 'bold 48px "Amiri", "Traditional Arabic", "Tahoma", sans-serif';
    ctx.fillText('دورات مياه • مواضئ • مواقف', w * 0.5, h * 0.42);

    ctx.direction = 'ltr';
    ctx.fillStyle = '#f3d277';
    ctx.font = 'bold 20px "Segoe UI", "Arial", sans-serif';
    ctx.fillText('RESTROOMS  •  ABLUTION  •  PARKING', w * 0.5, h * 0.76);
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Brushed aluminum & safety-yellow escalator tread step texture */
export function createEscalatorStepTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_escalator_step_v1', 256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#2d3238';
    ctx.fillRect(0, 0, w, h);

    const stepH = 32;
    for (let y = 0; y < h; y += stepH) {
      const grad = ctx.createLinearGradient(0, y, 0, y + stepH);
      grad.addColorStop(0, '#6e7680');
      grad.addColorStop(0.55, '#484e57');
      grad.addColorStop(1, '#23272c');
      ctx.fillStyle = grad;
      ctx.fillRect(10, y + 2, w - 20, stepH - 4);

      // Anti-slip grooves
      ctx.fillStyle = '#1b1f24';
      for (let x = 22; x < w - 22; x += 12) {
        ctx.fillRect(x, y + 4, 4, stepH - 10);
      }
    }

    // Yellow safety demarcation stripes along left & right step edges
    ctx.fillStyle = '#e0ac28';
    ctx.fillRect(4, 0, 10, h);
    ctx.fillRect(w - 14, 0, 10, h);
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 2, anisotropy });
}

/** Tileable Madinah plaza dedicated elderly electric-cart & wheelchair corridor lane texture */
export function createPlazaCartLaneTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_plaza_cart_lane_v1', 256, 512, (ctx, w, h) => {
    // Rich honed emerald-granite track with subtle stone speckle
    ctx.fillStyle = '#204938';
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 420; i++) {
      const x = (((Math.sin(i * 19.3) * 43758.5) % 1 + 1) % 1) * w;
      const y = (((Math.sin(i * 47.7) * 29183.1) % 1 + 1) % 1) * h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(8,22,16,0.14)';
      ctx.fillRect(x, y, 3, 3);
    }

    // Crisp outer warm gold & cream granite border curbs
    ctx.fillStyle = '#d4c3a3';
    ctx.fillRect(0, 0, 16, h);
    ctx.fillRect(w - 16, 0, 16, h);
    ctx.fillStyle = '#c89e46';
    ctx.fillRect(16, 0, 6, h);
    ctx.fillRect(w - 22, 0, 6, h);

    // Subtle transverse paving joints
    ctx.fillStyle = 'rgba(10, 26, 18, 0.25)';
    for (let y = 0; y < h; y += 128) {
      ctx.fillRect(22, y, w - 44, 3);
    }

    // Center dashed lane divider for two-way elderly carts / wheelchairs
    ctx.fillStyle = 'rgba(232, 206, 134, 0.72)';
    for (let y = 24; y < h; y += 128) {
      ctx.fillRect(w * 0.5 - 4, y, 8, 72);
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 6, anisotropy });
}

/** Tileable Madinah plaza warm travertine-marble pedestrian promenade runner */
export function createPlazaWalkwayTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_plaza_walkway_v1', 256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#dfd2bc';
    ctx.fillRect(0, 0, w, h);

    // Flanking warm rose-tan marble accent ribbons
    ctx.fillStyle = '#b49573';
    ctx.fillRect(0, 0, 22, h);
    ctx.fillRect(w - 22, 0, 22, h);
    ctx.fillStyle = '#6c5a46';
    ctx.fillRect(22, 0, 5, h);
    ctx.fillRect(w - 27, 0, 5, h);

    // Geometric paving block joints & subtle central rosette diamond every tile
    ctx.strokeStyle = 'rgba(120, 100, 78, 0.28)';
    ctx.lineWidth = 3;
    for (let y = 0; y < h; y += 128) {
      ctx.strokeRect(27, y, w - 54, 128);
      ctx.strokeStyle = 'rgba(180, 145, 95, 0.34)';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, y + 36);
      ctx.lineTo(w * 0.5 + 28, y + 64);
      ctx.lineTo(w * 0.5, y + 92);
      ctx.lineTo(w * 0.5 - 28, y + 64);
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(120, 100, 78, 0.28)';
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 6, anisotropy });
}

/** Textured diamond-scarred date palm trunk bark for Madinah plaza planters */
export function createDatePalmTrunkTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_palm_trunk_v1', 256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#684a31';
    ctx.fillRect(0, 0, w, h);

    const rows = 20;
    const rowH = h / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = (r % 2) * 32;
      for (let x = -32; x < w + 32; x += 64) {
        ctx.fillStyle = '#4e3521';
        ctx.beginPath();
        ctx.moveTo(x + offset, y + rowH);
        ctx.lineTo(x + offset + 32, y + 4);
        ctx.lineTo(x + offset + 64, y + rowH);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#8b6a4b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + offset + 4, y + rowH - 2);
        ctx.lineTo(x + offset + 32, y + 6);
        ctx.lineTo(x + offset + 60, y + rowH - 2);
        ctx.stroke();
      }
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 3, anisotropy });
}

/** Pinnate Madinah date-palm frond leaf texture with golden-green midrib */
export function createDatePalmFrondTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_palm_frond_v1', 256, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    // Central rachis midrib
    const ribGrad = ctx.createLinearGradient(w * 0.5 - 8, 0, w * 0.5 + 8, 0);
    ribGrad.addColorStop(0, '#537a2b');
    ribGrad.addColorStop(0.5, '#8ca843');
    ribGrad.addColorStop(1, '#4b7026');
    ctx.fillStyle = ribGrad;
    ctx.fillRect(w * 0.5 - 5, 0, 10, h);

    // Individual sharp pinnate leaflets along both sides
    const pairs = 28;
    for (let i = 1; i < pairs; i++) {
      const t = i / pairs;
      const y = t * h;
      const span = Math.sin(Math.pow(t, 0.72) * Math.PI) * (w * 0.48);
      if (span < 10) continue;

      for (const dir of [-1, 1]) {
        const lGrad = ctx.createLinearGradient(w * 0.5, y, w * 0.5 + dir * span, y - 16);
        lGrad.addColorStop(0, '#2f6d2f');
        lGrad.addColorStop(0.6, '#3e8436');
        lGrad.addColorStop(1, '#589c44');
        ctx.fillStyle = lGrad;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, y + 5.5);
        ctx.quadraticCurveTo(
          w * 0.5 + dir * span * 0.55,
          y - 12,
          w * 0.5 + dir * span,
          y - 21
        );
        ctx.quadraticCurveTo(
          w * 0.5 + dir * span * 0.5,
          y - 3,
          w * 0.5,
          y - 7.5
        );
        ctx.closePath();
        ctx.fill();
      }
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Green & Gold Madinah gate signboard texture reading "بقيع الغرقد" */
export function createBaqiGateSignTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_baqi_gate_sign_v1', 1024, 224, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0, '#073c22');
    bg.addColorStop(0.5, '#0e6138');
    bg.addColorStop(1, '#073c22');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle geometric lattice watermark
    ctx.strokeStyle = 'rgba(235, 198, 98, 0.12)';
    ctx.lineWidth = 2;
    for (let x = 32; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 22);
      ctx.lineTo(x + 22, h * 0.5);
      ctx.lineTo(x, h - 22);
      ctx.lineTo(x - 22, h * 0.5);
      ctx.closePath();
      ctx.stroke();
    }

    // Crisp gilded frame border
    ctx.strokeStyle = '#e7c15a';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.strokeStyle = '#997728';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    // Corner ornamental brass rosettes
    for (const [rx, ry] of [
      [42, 42],
      [w - 42, 42],
      [42, h - 42],
      [w - 42, h - 42],
    ]) {
      ctx.fillStyle = '#efd06e';
      ctx.beginPath();
      ctx.arc(rx, ry, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Arabic primary title
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.font = 'bold 78px "Amiri", "Traditional Arabic", "Tahoma", sans-serif';
    ctx.fillText('بقيع الغرقد', w * 0.5, h * 0.43);

    // English subtitle
    ctx.direction = 'ltr';
    ctx.fillStyle = '#f4d378';
    ctx.font = 'bold 24px "Segoe UI", "Arial", sans-serif';
    ctx.fillText("AL-BAQI' AL-GHARQAD", w * 0.5, h * 0.80);
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Alpha-tested dark-green decorative metal arched grillework with simple gilded brass frame accents */
export function createBaqiArchedGrilleTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_baqi_arched_grille_v1', 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    // Outer gilded brass inner perimeter border trim
    ctx.strokeStyle = '#c89e42';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, w - 14, h - 14);

    // Dark Madinah heritage green metallic frame & vertical bars
    ctx.strokeStyle = '#0d4226';
    ctx.lineWidth = 14;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    const cols = 10;
    const stepX = (w - 44) / cols;
    for (let i = 0; i <= cols; i++) {
      const x = 22 + i * stepX;
      ctx.fillStyle = '#0f4c2c';
      ctx.fillRect(x - 5, 20, 10, h - 40);
      // Subtle highlight rib on vertical iron bar
      ctx.fillStyle = '#1f6a42';
      ctx.fillRect(x - 2, 20, 3, h - 40);
    }

    // Horizontal structural crossbars with gilded brass collar bands
    for (const yf of [0.18, 0.48, 0.78]) {
      const y = h * yf;
      ctx.fillStyle = '#0c3b22';
      ctx.fillRect(16, y - 7, w - 32, 14);
      ctx.fillStyle = '#cda346';
      ctx.fillRect(16, y - 2, w - 32, 4);
    }

    // Islamic geometric interlocking diamond & 8-pointed star grille medallions along mid-band
    for (let i = 0; i < cols; i += 2) {
      const cx = 22 + (i + 1) * stepX;
      for (const cy of [h * 0.33, h * 0.63]) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.strokeStyle = '#0f4c2c';
        ctx.lineWidth = 8;
        ctx.strokeRect(-26, -26, 52, 52);
        ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-24, -24, 48, 48);
        ctx.strokeStyle = '#cfa64a';
        ctx.lineWidth = 3;
        ctx.strokeRect(-14, -14, 28, 28);
        ctx.restore();
      }
    }
  });
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, anisotropy });
}

/** Warm clean Madinah sand & fine desert gravel texture for Baqi' cemetery plots */
export function createBaqiSandTexture(repeatX = 18, repeatY = 18, anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_baqi_sand_gravel_v1', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#d7c19c';
    ctx.fillRect(0, 0, w, h);

    // Soft natural wind-swept sandy tonal patches
    for (let i = 0; i < 180; i++) {
      const x = (((Math.sin(i * 19.1) * 43758.5) % 1 + 1) % 1) * w;
      const y = (((Math.cos(i * 31.7) * 29183.1) % 1 + 1) % 1) * h;
      const r = 12 + (i % 5) * 8;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(232, 214, 182, 0.20)' : 'rgba(182, 155, 114, 0.16)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine mineral gravel & small pebble grain
    for (let i = 0; i < 1400; i++) {
      const x = (((Math.sin(i * 73.3) * 19384.2) % 1 + 1) % 1) * w;
      const y = (((Math.sin(i * 41.9) * 38471.7) % 1 + 1) % 1) * h;
      const sz = 1.4 + (i % 3) * 1.1;
      ctx.fillStyle =
        i % 4 === 0
          ? 'rgba(130, 108, 78, 0.36)'
          : i % 3 === 0
            ? 'rgba(244, 232, 208, 0.34)'
            : 'rgba(158, 134, 98, 0.28)';
      ctx.fillRect(x, y, sz, sz);
    }
  });
  return finalizeTexture(canvas, { repeatX, repeatY, anisotropy });
}

/** Crisp white & cool light-grey tiled paving for the exterior boulevard between East Plaza and Baqi' */
export function createBaqiAvenuePavingTexture(repeatX = 4, repeatY = 26, anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_baqi_avenue_paving_v1', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#e5e7ea';
    ctx.fillRect(0, 0, w, h);

    // Subtle alternating off-white & cool light-grey exterior stone blocks
    const cols = 4;
    const rows = 8;
    const cw = w / cols;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const isGrey = (r + c) % 2 === 0;
        ctx.fillStyle = isGrey ? '#d8dce0' : '#eceef0';
        ctx.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
      }
    }

    // Crisp outer granite curb edging & thin joint grid
    ctx.fillStyle = '#b4bac0';
    ctx.fillRect(0, 0, 14, h);
    ctx.fillRect(w - 14, 0, 14, h);

    ctx.strokeStyle = 'rgba(125, 132, 140, 0.38)';
    ctx.lineWidth = 2.5;
    for (let c = 0; c <= cols; c++) {
      ctx.beginPath();
      ctx.moveTo(c * cw, 0);
      ctx.lineTo(c * cw, h);
      ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * rh);
      ctx.lineTo(w, r * rh);
      ctx.stroke();
    }
  });
  return finalizeTexture(canvas, { repeatX, repeatY, anisotropy });
}

/** Light sandstone & pale grey pedestrian walkway paving dividing Baqi' cemetery plots */
export function createBaqiStoneWalkwayTexture(repeatX = 1, repeatY = 12, anisotropy = 8): THREE.CanvasTexture {
  const canvas = getOrBuildCanvas('nabawi_baqi_stone_walkway_v1', 256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#e6e1d7';
    ctx.fillRect(0, 0, w, h);

    // Side border curbing stones
    ctx.fillStyle = '#ccc5b8';
    ctx.fillRect(0, 0, 20, h);
    ctx.fillRect(w - 20, 0, 20, h);
    ctx.fillStyle = '#a89f90';
    ctx.fillRect(20, 0, 3, h);
    ctx.fillRect(w - 23, 0, 3, h);

    // Clean stone paver joints
    ctx.strokeStyle = 'rgba(130, 122, 108, 0.34)';
    ctx.lineWidth = 2.5;
    for (let y = 0; y < h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      const midX = (y / 64) % 2 === 0 ? w * 0.5 : w * 0.34;
      ctx.beginPath();
      ctx.moveTo(midX, y);
      ctx.lineTo(midX, y + 64);
      ctx.stroke();
    }
  });
  return finalizeTexture(canvas, { repeatX, repeatY, anisotropy });
}

/** Prewarm all Masjid an-Nabawi procedural textures during idle phase */
export function prewarmNabawiTextureCanvases(): void {
  createNabawiCourtyardMarbleTexture();
  createNabawiRoofSurfaceTexture();
  createNabawiRedCarpetTexture();
  createRawdahGreenCarpetTexture();
  createNabawiFacadeTexture();
  createNabawiDoorLeafTexture();
  createNabawiGateLunetteTexture();
  createNabawiPortalPishtaqTexture();
  createNabawiGatePlaqueTexture('باب السلام', 'محمد رسول الله ﷺ', '1', { isAccessible: true });
  createNabawiGatePlaqueTexture('باب الملك فهد', 'محمد رسول الله ﷺ', '21', { isAccessible: true });
  createNabawiGatePlaqueTexture('باب البقيع', 'محمد رسول الله ﷺ', '41', { isAccessible: true });
  createNabawiGatePlaqueTexture('باب جبريل', 'محمد رسول الله ﷺ', '40');
  createNabawiGatePlaqueTexture('باب النساء', 'محمد رسول الله ﷺ', '39', {
    isWomen: true,
    isAccessible: true,
  });
  createHujrahCurtainTexture();
  createHujrahGrilleTexture();
  createMuwajahahPanelTexture();
  createNabawiQiblahWallTexture();
  createMihrabMarbleMosaicTexture();
  createMinbarMarblePanelTexture();
  createRawdahOrnateArchTexture();
  createRawdahOrnateSpandrelTexture();
  createMushafCabinetWoodTexture();
  createMushafVolumeTexture();
  createEscalatorSignTexture();
  createEscalatorStepTexture();
  createPlazaCartLaneTexture();
  createPlazaWalkwayTexture();
  createDatePalmTrunkTexture();
  createDatePalmFrondTexture();
  createBaqiGateSignTexture();
  createBaqiArchedGrilleTexture();
  createBaqiSandTexture();
  createBaqiAvenuePavingTexture();
  createBaqiStoneWalkwayTexture();
  createNabawiCeilingTexture();
  createInteriorMarbleColumnTexture();
  createInteriorGoldCapitalTexture();
  createInteriorGreyImpostTexture();
  createInteriorAblaqStoneTexture();
  createInteriorSpandrelStoneTexture();
  createNabawiInteriorWallTexture();
  createInteriorHistoricCupolaTexture();
  createRawdahDadoTexture();
  createRawdahShaftTexture();
  createRawdahMedallionTexture('أسطوانة عائشة');
  createRawdahNeckCollarTexture();
  createRawdahCorinthianCapitalTexture();
  createOldHaramRedShaftTexture();
  createOldHaramStoneShaftTexture();
  createOldHaramStoneImpostTexture();
  createOldHaramAblaqStoneTexture();
  createCourtyardColumnTexture();
  createCourtyardAblaqStoneTexture();
  createCourtyardSpandrelStoneTexture();
  createCourtyardLatticeTexture();
  createAcGrilleLouverTexture();
  createSlidingDomeInnerTexture();
  createSlidingDomeBaseFriezeTexture();
  createSlidingDomeOuterTexture();
  createSlidingDomeCorniceTexture();
  createCourtyardArchedRimTexture();
  createUmbrellaCanopyTexture();
  createUmbrellaGraniteShaftTexture();
  createUmbrellaCapitalTexture();
  createUmbrellaGreyCollarTexture();
  createUmbrellaLanternGlassTexture();
  createUmbrellaClosedSleeveTexture();
  createMinaretStoneShaftTexture();
  createMinaretBalconyLatticeTexture();
  createMinaretExpansionChevronTexture();
  createMinaretMamlukChevronTexture();
  createMinaretArchLanternTexture();
  createGreenDomeRibbedTexture();
  createGreenDomeDrumTexture();
  createGreenDomeWhiteBaseTexture();
  createRibbedMetallicDomeTexture();
  createMetallicDomeDrumTexture();
}
