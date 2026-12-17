import * as THREE from 'three';
import type { HaramSceneContext } from './materialsAndContext';

function makeCanvasTex(
  ctx: HaramSceneContext,
  width: number,
  height: number,
  draw: (c: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d')!;
  draw(g, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, ctx.maxAniso);
  tex.needsUpdate = true;
  return ctx.track(tex);
}

export function buildKaabaInteriorGroup(ctx: HaramSceneContext): THREE.Group {
  const track = ctx.track;
  const group = new THREE.Group();
  group.name = 'kaabaInteriorGroup';
  group.visible = false;

  const ROOM_W = 11.0; // X: -5.5 (West) .. +5.5 (East)
  const ROOM_D = 12.6; // Z: -6.3 (North / Shami) .. +6.3 (South / Yemeni)
  const ROOM_H = 11.4; // Y: 0 .. 11.4
  const DADO_H = 4.4;
  const DRAPE_H = ROOM_H - DADO_H;

  // =========================================================================
  // 1. HIGH-RES PROCEDURAL TEXTURES (LAZY-LOADED ONLY UPON ENTERING KAABA)
  // =========================================================================

  // (a) Glossy Creamy-White Marble Floor with Sleek Dark-Green Veined Marble Runner Borders
  const floorTex = makeCanvasTex(ctx, 2048, 2048, (g, S) => {
    const baseGrad = g.createLinearGradient(0, 0, S, S);
    baseGrad.addColorStop(0, '#f3f1ea');
    baseGrad.addColorStop(0.5, '#f7f5ef');
    baseGrad.addColorStop(1, '#efece4');
    g.fillStyle = baseGrad;
    g.fillRect(0, 0, S, S);

    // Delicate natural creamy-grey marble veining
    for (let i = 0; i < 48; i++) {
      g.strokeStyle = i % 3 === 0 ? 'rgba(176, 168, 152, 0.22)' : 'rgba(198, 192, 178, 0.16)';
      g.lineWidth = 1.5 + (i % 3);
      const y0 = (i * 89) % S;
      g.beginPath();
      g.moveTo(0, y0);
      g.bezierCurveTo(
        S * 0.28,
        y0 + ((i % 5) - 2) * 38,
        S * 0.68,
        y0 - ((i % 4) - 1) * 42,
        S,
        y0 + 22
      );
      g.stroke();
    }

    // Large polished white marble slab joints
    const cols = 8;
    const rows = 9;
    g.strokeStyle = 'rgba(148, 142, 130, 0.28)';
    g.lineWidth = 2;
    for (let i = 1; i < cols; i++) {
      const x = (S * i) / cols;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, S);
      g.stroke();
    }
    for (let j = 1; j < rows; j++) {
      const y = (S * j) / rows;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(S, y);
      g.stroke();
    }

    const paintGreenMarbleStrip = (x: number, y: number, w: number, h: number) => {
      g.fillStyle = '#124a37';
      g.fillRect(x, y, w, h);
      // White calcite veins inside green marble
      g.save();
      g.beginPath();
      g.rect(x, y, w, h);
      g.clip();
      g.strokeStyle = 'rgba(225, 238, 230, 0.28)';
      g.lineWidth = 2;
      const steps = Math.max(4, Math.floor((w + h) / 70));
      for (let k = 0; k < steps; k++) {
        g.beginPath();
        if (w > h) {
          const sx = x + (k / steps) * w;
          g.moveTo(sx, y);
          g.lineTo(sx + 28, y + h);
        } else {
          const sy = y + (k / steps) * h;
          g.moveTo(x, sy);
          g.lineTo(x + w, sy + 28);
        }
        g.stroke();
      }
      g.restore();
      g.strokeStyle = 'rgba(244, 242, 236, 0.85)';
      g.lineWidth = 3;
      g.strokeRect(x + 2, y + 2, w - 4, h - 4);
    };

    // Outer perimeter green marble runner frame (inset cleanly from walls, matching video 0:06 / 0:35)
    const pad = 115;
    const bandW = 46;
    paintGreenMarbleStrip(pad, pad, S - pad * 2, bandW);
    paintGreenMarbleStrip(pad, S - pad - bandW, S - pad * 2, bandW);
    paintGreenMarbleStrip(pad, pad, bandW, S - pad * 2);
    paintGreenMarbleStrip(S - pad - bandW, pad, bandW, S - pad * 2);

    // Centerline green marble runner connecting the 3 columns along X=0 (Z axis)
    const centerStripW = 48;
    paintGreenMarbleStrip(S / 2 - centerStripW / 2, pad, centerStripW, S - pad * 2);

    // Perpendicular green marble cross-runners framing each column bay
    const crossZs = [0.25, 0.5, 0.75];
    crossZs.forEach((zf) => {
      paintGreenMarbleStrip(pad, S * zf - 20, S - pad * 2, 40);
    });
  });

  // (b) White Marble Lower Wall Dado (Green Baseboard + White Slabs + Upper Green Band & Pierced Diamond Rosettes)
  const marbleWallTex = makeCanvasTex(ctx, 2048, 896, (g, W, H) => {
    g.fillStyle = '#f4f2eb';
    g.fillRect(0, 0, W, H);

    // Subtle stone veins across white marble tiles
    for (let i = 0; i < 36; i++) {
      g.strokeStyle = i % 2 === 0 ? 'rgba(170, 162, 148, 0.2)' : 'rgba(195, 188, 174, 0.14)';
      g.lineWidth = 1.8;
      const y0 = (i * 53) % H;
      g.beginPath();
      g.moveTo(0, y0);
      g.bezierCurveTo(W * 0.3, y0 + 22, W * 0.7, y0 - 22, W, y0 + 8);
      g.stroke();
    }

    // Crisp marble ashlar tile lines
    const tileCols = 8;
    const tileRows = 5;
    const bodyTop = 185;
    const bodyBot = H - 104;
    const bodyH = bodyBot - bodyTop;
    g.strokeStyle = 'rgba(140, 134, 122, 0.34)';
    g.lineWidth = 2;
    for (let r = 0; r <= tileRows; r++) {
      const y = bodyTop + (r * bodyH) / tileRows;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    for (let c = 1; c < tileCols; c++) {
      const x = (c * W) / tileCols;
      g.beginPath();
      g.moveTo(x, bodyTop);
      g.lineTo(x, bodyBot);
      g.stroke();
    }

    // Dark-green veined marble skirting baseboard (bottom ~0.5m)
    const drawVeinedGreenBand = (y: number, h: number) => {
      const gr = g.createLinearGradient(0, y, W, y + h);
      gr.addColorStop(0, '#104433');
      gr.addColorStop(0.5, '#175943');
      gr.addColorStop(1, '#0e3c2d');
      g.fillStyle = gr;
      g.fillRect(0, y, W, h);

      g.save();
      g.beginPath();
      g.rect(0, y, W, h);
      g.clip();
      g.strokeStyle = 'rgba(225, 240, 232, 0.25)';
      g.lineWidth = 2;
      for (let x = -40; x < W + 40; x += 44) {
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(x + 18, y + h * 0.4, x - 12, y + h * 0.7, x + 24, y + h);
        g.stroke();
      }
      g.restore();
    };

    drawVeinedGreenBand(H - 104, 104);
    // White-grey molding lip above baseboard
    g.fillStyle = '#dcd7cc';
    g.fillRect(0, H - 114, W, 10);
    g.fillStyle = 'rgba(90, 85, 76, 0.35)';
    g.fillRect(0, H - 116, W, 2);

    // Upper dark-green marble horizontal band (as seen clearly in 0:06, 0:17, 0:34, 0:45)
    drawVeinedGreenBand(116, 68);
    g.fillStyle = '#c9a342';
    g.fillRect(0, 184, W, 4);

    // Top white marble frieze with pierced 4-diamond floral rosettes (matching 0:34 & 0:17!)
    g.fillStyle = '#f2efe7';
    g.fillRect(0, 18, W, 98);
    drawVeinedGreenBand(0, 18);

    const rosetteCount = 16;
    const rStep = W / rosetteCount;
    for (let i = 0; i < rosetteCount; i++) {
      const cx = (i + 0.5) * rStep;
      const cy = 67;
      const d = 14;
      const drawDiamond = (dx: number, dy: number, sz: number) => {
        g.beginPath();
        g.moveTo(dx, dy - sz);
        g.lineTo(dx + sz, dy);
        g.lineTo(dx, dy + sz);
        g.lineTo(dx - sz, dy);
        g.closePath();
        g.fillStyle = '#0e3528';
        g.fill();
      };
      drawDiamond(cx, cy - d, 7.5);
      drawDiamond(cx + d, cy, 7.5);
      drawDiamond(cx, cy + d, 7.5);
      drawDiamond(cx - d, cy, 7.5);
    }
  });

  // (c) Luminous Emerald-Green Silk Interior Kiswah (2048x1280 for razor-sharp calligraphy!)
  const greenKiswahTex = makeCanvasTex(ctx, 2048, 1280, (g, W, H) => {
    const bgGrad = g.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#0f4c35');
    bgGrad.addColorStop(0.45, '#166345');
    bgGrad.addColorStop(0.85, '#12553b');
    bgGrad.addColorStop(1, '#0d422d');
    g.fillStyle = bgGrad;
    g.fillRect(0, 0, W, H);

    // Vertical woven silk drapery shading
    for (let x = 0; x < W; x += 64) {
      const pGrad = g.createLinearGradient(x, 0, x + 64, 0);
      pGrad.addColorStop(0, 'rgba(0,0,0,0.11)');
      pGrad.addColorStop(0.5, 'rgba(255,255,255,0.04)');
      pGrad.addColorStop(1, 'rgba(0,0,0,0.11)');
      g.fillStyle = pGrad;
      g.fillRect(x, 0, 64, H);
    }

    // Authentic repeating chevron / zig-zag jacquard silk weave (very visible in 0:17-0:23!)
    g.lineWidth = 2.2;
    const stepX = 34;
    const stepY = 28;
    for (let row = 0; row * stepY < H - 120; row++) {
      const y = row * stepY;
      g.strokeStyle =
        row % 2 === 0 ? 'rgba(220, 240, 224, 0.10)' : 'rgba(6, 30, 20, 0.16)';
      g.beginPath();
      for (let col = 0; col * stepX <= W + stepX; col++) {
        const x = col * stepX;
        const dy = col % 2 === 0 ? 0 : 14;
        if (col === 0) g.moveTo(x, y + dy);
        else g.lineTo(x, y + dy);
      }
      g.stroke();
    }

    // Fine embroidered calligraphic frieze band (subtle, sharp, generous breathing room)
    const drawCalligraphyFrieze = (y: number, h: number, text: string, silverStyle: boolean) => {
      g.fillStyle = 'rgba(9, 44, 30, 0.72)';
      g.fillRect(0, y, W, h);

      g.fillStyle = silverStyle ? '#dce4ec' : '#ebd07a';
      g.fillRect(0, y, W, 5);
      g.fillRect(0, y + h - 5, W, 5);

      g.fillStyle = silverStyle ? 'rgba(220, 228, 236, 0.5)' : 'rgba(235, 208, 122, 0.55)';
      g.fillRect(0, y + 12, W, 2);
      g.fillRect(0, y + h - 14, W, 2);

      const segW = W / 2;
      for (let i = 0; i < 2; i++) {
        const cx = i * segW + segW / 2;
        g.strokeStyle = silverStyle ? 'rgba(230, 238, 245, 0.72)' : 'rgba(244, 218, 132, 0.78)';
        g.lineWidth = 3;
        g.strokeRect(i * segW + 46, y + 22, segW - 92, h - 44);

        g.fillStyle = silverStyle ? '#f3f7fa' : '#f9e6a2';
        g.font = 'bold 52px "Amiri", "Traditional Arabic", serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(text, cx, y + h * 0.52);
      }
    };

    drawCalligraphyFrieze(110, 148, 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ سُبْحَانَ اللَّهِ الْعَظِيمِ', true);
    drawCalligraphyFrieze(495, 165, 'لَا إِلَهَ إِلَّا اللَّهُ مُحَمَّدٌ رَسُولُ اللَّهِ', false);

    // Clean, perfectly round / well-padded hanging calligraphic medallions (zero clipping/stretch)
    for (let i = 0; i < 3; i++) {
      const mx = W * (0.18 + i * 0.32);
      const my = 890;
      const rOuter = 135;
      const rInner = 117;

      g.beginPath();
      g.arc(mx, my, rOuter, 0, Math.PI * 2);
      g.fillStyle = 'rgba(8, 39, 27, 0.84)';
      g.fill();
      g.lineWidth = 5;
      g.strokeStyle = i % 2 === 0 ? '#edd078' : '#e0e7ef';
      g.stroke();

      g.beginPath();
      g.arc(mx, my, rInner, 0, Math.PI * 2);
      g.lineWidth = 2.5;
      g.strokeStyle = i % 2 === 0 ? '#faeaaf' : '#f8fafc';
      g.stroke();

      g.fillStyle = i % 2 === 0 ? '#faeaaf' : '#f1f5f9';
      g.font = 'bold 46px "Amiri", "Traditional Arabic", serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('يَا حَنَّانُ يَا مَنَّانُ', mx, my + 2);
    }

    // Bottom scalloped dark-emerald & pale-gold trim border sitting right above the marble dado (0:17, 0:45)
    const botY = H - 82;
    g.fillStyle = '#0a3323';
    g.fillRect(0, botY, W, 82);
    g.fillStyle = '#e3c46c';
    g.fillRect(0, botY, W, 6);
    g.fillRect(0, H - 10, W, 10);

    const motifStep = 64;
    for (let x = motifStep / 2; x < W; x += motifStep) {
      g.beginPath();
      g.arc(x, botY + 42, 16, 0, Math.PI * 2);
      g.strokeStyle = 'rgba(232, 206, 128, 0.72)';
      g.lineWidth = 2.5;
      g.stroke();
      g.beginPath();
      g.arc(x, botY + 42, 6, 0, Math.PI * 2);
      g.fillStyle = 'rgba(232, 206, 128, 0.55)';
      g.fill();
    }
  });

  // (d) Luminous Emerald-Green Silk Ceiling Texture (matching 0:06 & 0:40!)
  const ceilingTex = makeCanvasTex(ctx, 2048, 2048, (g, S) => {
    g.fillStyle = '#145a3e';
    g.fillRect(0, 0, S, S);

    // Subtle silk ribbing & chevron weave
    for (let x = 0; x < S; x += 48) {
      g.fillStyle = x % 96 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
      g.fillRect(x, 0, 48, S);
    }

    // Coffered border matching walls
    g.strokeStyle = '#e3c46c';
    g.lineWidth = 20;
    g.strokeRect(52, 52, S - 104, S - 104);
    g.strokeStyle = '#dce4ec';
    g.lineWidth = 7;
    g.strokeRect(86, 86, S - 172, S - 172);

    // Fine diamond grid lines
    g.strokeStyle = 'rgba(227, 196, 108, 0.22)';
    g.lineWidth = 3;
    for (let i = 1; i < 4; i++) {
      g.beginPath();
      g.moveTo((S * i) / 4, 86);
      g.lineTo((S * i) / 4, S - 86);
      g.stroke();
      g.beginPath();
      g.moveTo(86, (S * i) / 4);
      g.lineTo(S - 86, (S * i) / 4);
      g.stroke();
    }

    // Center embroidered star roundel
    g.save();
    g.translate(S / 2, S / 2);
    for (let rIdx = 0; rIdx < 2; rIdx++) {
      g.save();
      g.rotate((rIdx * Math.PI) / 4);
      g.strokeStyle = rIdx === 0 ? '#f0d27a' : '#e2e8f0';
      g.lineWidth = 10;
      g.strokeRect(-290, -290, 580, 580);
      g.restore();
    }
    g.beginPath();
    g.arc(0, 0, 210, 0, Math.PI * 2);
    g.fillStyle = '#0d3f2b';
    g.fill();
    g.strokeStyle = '#f0d27a';
    g.lineWidth = 7;
    g.stroke();

    g.fillStyle = '#faeaaf';
    g.font = 'bold 58px "Amiri", "Traditional Arabic", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('لَا إِلَهَ إِلَّا اللَّهُ', 0, -34);
    g.fillStyle = '#e5edf4';
    g.font = 'bold 46px "Amiri", "Traditional Arabic", serif';
    g.fillText('مُحَمَّدٌ رَسُولُ اللَّهِ', 0, 40);
    g.restore();
  });

  // (e) Burmese Teak Wood Texture for Columns
  const teakTex = makeCanvasTex(ctx, 512, 512, (g, S) => {
    const grad = g.createLinearGradient(0, 0, S, 0);
    grad.addColorStop(0, '#5a2210');
    grad.addColorStop(0.32, '#7c351b');
    grad.addColorStop(0.66, '#692a14');
    grad.addColorStop(1, '#521e0d');
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);

    for (let i = 0; i < 64; i++) {
      const x = (i * 8) % S;
      g.strokeStyle = i % 3 === 0 ? 'rgba(34, 10, 4, 0.28)' : 'rgba(162, 84, 42, 0.16)';
      g.lineWidth = 1.5 + (i % 3);
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + 8, S * 0.35, x - 8, S * 0.7, x + 2, S);
      g.stroke();
    }
  });

  // (f) Carved Wooden Pedestal Side Panel Texture (matching 0:25-0:30!)
  const carvedPedestalTex = makeCanvasTex(ctx, 512, 512, (g, S) => {
    g.fillStyle = '#5a2311';
    g.fillRect(0, 0, S, S);
    g.strokeStyle = '#3d1508';
    g.lineWidth = 14;
    g.strokeRect(20, 20, S - 40, S - 40);
    g.strokeStyle = '#9c5a2c';
    g.lineWidth = 5;
    g.strokeRect(40, 40, S - 80, S - 80);

    // Ornate carved arabesque frame inside panel
    g.strokeStyle = '#c89e48';
    g.lineWidth = 4;
    g.strokeRect(66, 66, S - 132, S - 132);
    g.beginPath();
    g.arc(S / 2, S / 2, 110, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(S / 2, S / 2, 74, 0, Math.PI * 2);
    g.stroke();
  });

  // (g) Upper Gold Column Band with Dark-Green Arabesque Medallions (matching 0:17-0:23!)
  const goldArabesqueBandTex = makeCanvasTex(ctx, 1024, 256, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#c89b2d');
    gr.addColorStop(0.5, '#f6db7b');
    gr.addColorStop(1, '#b6861e');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);

    g.fillStyle = '#124936';
    for (let i = 0; i < 8; i++) {
      const cx = (i + 0.5) * (W / 8);
      g.beginPath();
      g.ellipse(cx, H / 2, 42, 66, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#fff0a8';
      g.lineWidth = 3;
      g.stroke();
    }
  });

  // (h) White Engraved Commemorative Tablet (beside Bab al-Tawbah 0:34)
  const whitePlaqueTex = makeCanvasTex(ctx, 512, 640, (g, W, H) => {
    g.fillStyle = '#f3efe6';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(130, 122, 108, 0.6)';
    g.lineWidth = 8;
    g.strokeRect(8, 8, W - 16, H - 16);

    g.fillStyle = '#1e293b';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 34px "Amiri", "Traditional Arabic", serif';
    g.fillText('بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ', W / 2, 58);

    const lines = [
      'أَمَرَ بِتَجْدِيدِ عِمَارَةِ الْكَعْبَةِ الْمُشَرَّفَةِ',
      'خَادِمُ الْحَرَمَيْنِ الشَّرِيفَيْنِ',
      'الْمَلِكُ فَهْدُ بْنُ عَبْدِ الْعَزِيزِ آلُ سُعُودٍ',
      'عَامَ ١٤١٧ هـ تَقَبَّلَ اللَّهُ مِنْهُ',
      'وَجَعَلَ ذَلِكَ فِي مِيزَانِ حَسَنَاتِهِ',
      'صَلَّى اللَّهُ عَلَى نَبِيِّنَا مُحَمَّدٍ',
    ];
    g.font = 'bold 26px "Amiri", "Traditional Arabic", serif';
    g.fillStyle = '#334155';
    lines.forEach((line, idx) => {
      g.fillText(line, W / 2, 145 + idx * 72);
    });
  });

  // (i) Dark Carved Historical Stone Tablet (matching the 10 stones in 0:35-0:38!)
  const darkStonePlaqueTex = makeCanvasTex(ctx, 512, 320, (g, W, H) => {
    g.fillStyle = '#2d3b32';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#6f7c6b';
    g.lineWidth = 10;
    g.strokeRect(10, 10, W - 20, H - 20);
    g.fillStyle = '#cfd8cc';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 28px "Amiri", "Traditional Arabic", serif';
    g.fillText('جُدِّدَ بِنَاءُ الْبَيْتِ الْحَرَامِ', W / 2, 85);
    g.font = 'bold 24px "Amiri", "Traditional Arabic", serif';
    g.fillText('فِي عَهْدِ الْخُلَفَاءِ وَالسَّلَاطِينِ', W / 2, 155);
    g.fillText('عِبَارَةٌ تَارِيخِيَّةٌ مَنْقُوشَةٌ', W / 2, 225);
  });

  // (j) Golden Bab al-Tawbah Texture with 2 Sunburst Medallions & Calligraphic Bands (matching 0:32-0:34!)
  const babTawbahTex = makeCanvasTex(ctx, 512, 1024, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, '#b5841d');
    gr.addColorStop(0.35, '#f0cc64');
    gr.addColorStop(0.55, '#fae48b');
    gr.addColorStop(0.85, '#c9982b');
    gr.addColorStop(1, '#9c6f16');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);

    g.strokeStyle = '#6b490a';
    g.lineWidth = 10;
    g.strokeRect(14, 14, W - 28, H - 28);

    // Top & bottom rectangular inscription bands
    const drawBand = (y: number, h: number, txt: string) => {
      g.fillStyle = 'rgba(72, 46, 6, 0.22)';
      g.fillRect(36, y, W - 72, h);
      g.strokeStyle = '#fff2b8';
      g.lineWidth = 3;
      g.strokeRect(36, y, W - 72, h);
      g.fillStyle = '#fff4c8';
      g.font = 'bold 30px "Amiri", "Traditional Arabic", serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(txt, W / 2, y + h / 2);
    };
    drawBand(36, 95, 'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ');
    drawBand(145, 76, 'ادْخُلُوهَا بِسَلَامٍ آمِنِينَ');
    drawBand(792, 76, 'وَتُوبُوا إِلَى اللَّهِ جَمِيعًا');
    drawBand(882, 95, 'رَبَّنَا تَقَبَّلْ مِنَّا إِنَّكَ أَنْتَ السَّمِيعُ');

    // Two iconic golden circular sunburst medallions (matching 0:32-0:34!)
    const drawSunMedallion = (cy: number, txt: string) => {
      g.save();
      g.translate(W / 2, cy);
      // Sunburst rays
      g.strokeStyle = '#fff0ad';
      g.lineWidth = 3;
      for (let a = 0; a < 24; a++) {
        const ang = (a / 24) * Math.PI * 2;
        g.beginPath();
        g.moveTo(Math.cos(ang) * 112, Math.sin(ang) * 112);
        g.lineTo(Math.cos(ang) * 158, Math.sin(ang) * 158);
        g.stroke();
      }
      g.beginPath();
      g.arc(0, 0, 114, 0, Math.PI * 2);
      g.fillStyle = 'rgba(130, 90, 14, 0.42)';
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = '#fff4c2';
      g.stroke();
      g.fillStyle = '#fff7d4';
      g.font = 'bold 36px "Amiri", "Traditional Arabic", serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(txt, 0, 0);
      g.restore();
    };
    drawSunMedallion(365, 'لَا إِلَهَ إِلَّا اللَّهُ');
    drawSunMedallion(642, 'مُحَمَّدٌ رَسُولُ اللَّهِ');
  });

  // =========================================================================
  // 2. MATERIALS
  // =========================================================================
  const floorMat = track(
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.18, metalness: 0.08 })
  );
  const marbleWallMat = track(
    new THREE.MeshStandardMaterial({ map: marbleWallTex, roughness: 0.24, metalness: 0.05 })
  );
  const greenSilkMat = track(
    new THREE.MeshStandardMaterial({ map: greenKiswahTex, roughness: 0.72, metalness: 0.06 })
  );
  const ceilingSilkMat = track(
    new THREE.MeshStandardMaterial({ map: ceilingTex, roughness: 0.72, metalness: 0.06 })
  );
  const teakMat = track(
    new THREE.MeshStandardMaterial({ map: teakTex, roughness: 0.36, metalness: 0.08 })
  );
  const carvedPedestalMat = track(
    new THREE.MeshStandardMaterial({ map: carvedPedestalTex, roughness: 0.42, metalness: 0.1 })
  );
  const goldArabesqueMat = track(
    new THREE.MeshStandardMaterial({ map: goldArabesqueBandTex, roughness: 0.24, metalness: 0.85 })
  );
  const whitePlaqueMat = track(
    new THREE.MeshStandardMaterial({ map: whitePlaqueTex, roughness: 0.3, metalness: 0.05 })
  );
  const darkStonePlaqueMat = track(
    new THREE.MeshStandardMaterial({ map: darkStonePlaqueTex, roughness: 0.36, metalness: 0.08 })
  );
  const babTawbahMat = track(
    new THREE.MeshStandardMaterial({ map: babTawbahTex, roughness: 0.24, metalness: 0.88 })
  );
  const whiteChestMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.24, metalness: 0.06 })
  );
  const greenMarbleIntMat = track(
    new THREE.MeshStandardMaterial({ color: 0x124b38, roughness: 0.22, metalness: 0.08 })
  );
  const prayerMintMarbleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xa2d6ca,
      roughness: 0.18,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const goldTrimMat = track(
    new THREE.MeshStandardMaterial({ color: 0xe6bf52, roughness: 0.22, metalness: 0.9 })
  );
  const silverTrimMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd9e0e8, roughness: 0.2, metalness: 0.92 })
  );
  const bronzeTrimMat = track(
    new THREE.MeshStandardMaterial({ color: 0x7c5328, roughness: 0.32, metalness: 0.84 })
  );
  const copperBowlMat = track(
    new THREE.MeshStandardMaterial({ color: 0x9c5230, roughness: 0.28, metalness: 0.86 })
  );
  const glassBottleMat = track(
    new THREE.MeshStandardMaterial({ color: 0x2a7d5c, roughness: 0.16, metalness: 0.2 })
  );
  const qandilGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffe8a8,
      emissive: 0xffc15e,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.15,
    })
  );

  // =========================================================================
  // 3. FLOOR, FOUR WALLS (MARBLE DADO + GREEN SILK UPPER), CEILING
  // =========================================================================
  const floorMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(ROOM_W, ROOM_D)), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  group.add(floorMesh);

  const ceilingMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(ROOM_W, ROOM_D)), ceilingSilkMat);
  ceilingMesh.rotation.x = Math.PI / 2;
  ceilingMesh.position.y = ROOM_H;
  group.add(ceilingMesh);

  const addWallPair = (span: number, px: number, pz: number, rotY: number) => {
    const dado = new THREE.Mesh(track(new THREE.PlaneGeometry(span, DADO_H)), marbleWallMat);
    dado.position.set(px, DADO_H / 2, pz);
    dado.rotation.y = rotY;
    group.add(dado);

    const silk = new THREE.Mesh(track(new THREE.PlaneGeometry(span, DRAPE_H)), greenSilkMat);
    silk.position.set(px, DADO_H + DRAPE_H / 2, pz);
    silk.rotation.y = rotY;
    group.add(silk);

    const cornice = new THREE.Mesh(track(new THREE.BoxGeometry(span, 0.12, 0.1)), goldTrimMat);
    cornice.position.set(px, DADO_H, pz);
    cornice.rotation.y = rotY;
    group.add(cornice);
  };

  addWallPair(ROOM_D, -ROOM_W / 2, 0, Math.PI / 2); // West wall (-X)
  addWallPair(ROOM_D, ROOM_W / 2, 0, -Math.PI / 2); // East wall (+X)
  addWallPair(ROOM_W, 0, -ROOM_D / 2, 0); // North / Shami wall (-Z)
  addWallPair(ROOM_W, 0, ROOM_D / 2, Math.PI); // South / Yemeni wall (+Z)

  // =========================================================================
  // 4. TEN COMMEMORATIVE ENGRAVED MARBLE STONES (matching 0:34 & 0:35-0:38!)
  // =========================================================================
  const addStonePlaque = (
    x: number,
    y: number,
    z: number,
    rotY: number,
    w: number,
    h: number,
    isWhite: boolean
  ) => {
    const mat = isWhite ? whitePlaqueMat : darkStonePlaqueMat;
    const tablet = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, 0.04)), mat);
    tablet.position.set(x, y, z);
    tablet.rotation.y = rotY;
    group.add(tablet);
  };

  // White inscription tablet immediately left of Bab al-Tawbah (exact match to 0:33-0:34)
  addStonePlaque(-4.22, 2.38, -ROOM_D / 2 + 0.03, 0, 1.15, 1.48, true);
  // 9 additional historical commemorative stone tablets across North, West & South walls (0:35-0:38)
  addStonePlaque(1.45, 2.55, -ROOM_D / 2 + 0.03, 0, 1.35, 0.86, false);
  addStonePlaque(3.45, 2.55, -ROOM_D / 2 + 0.03, 0, 1.1, 0.72, true);
  addStonePlaque(-ROOM_W / 2 + 0.03, 2.65, -3.55, Math.PI / 2, 1.15, 0.76, false);
  addStonePlaque(-ROOM_W / 2 + 0.03, 2.6, -1.7, Math.PI / 2, 1.55, 1.02, false);
  addStonePlaque(-ROOM_W / 2 + 0.03, 2.65, 0.45, Math.PI / 2, 0.95, 0.85, false);
  addStonePlaque(-ROOM_W / 2 + 0.03, 2.6, 2.35, Math.PI / 2, 1.38, 0.9, true);
  addStonePlaque(-ROOM_W / 2 + 0.03, 2.65, 4.3, Math.PI / 2, 1.1, 0.76, false);
  addStonePlaque(-1.85, 2.6, ROOM_D / 2 - 0.03, Math.PI, 1.42, 0.92, false);
  addStonePlaque(1.65, 2.6, ROOM_D / 2 - 0.03, Math.PI, 1.15, 0.78, true);

  // =========================================================================
  // 5. PROPHET'S ﷺ PRAYER SPOT (PALE MINT-GREEN ROUNDED MARBLE SLAB, 0:42-0:43!)
  // =========================================================================
  const archShape = new THREE.Shape();
  const slabW = 0.72;
  const slabStraightLen = 0.82;
  const r = slabW / 2;
  archShape.moveTo(-r, 0);
  archShape.lineTo(-r, slabStraightLen);
  archShape.absarc(0, slabStraightLen, r, Math.PI, 0, true);
  archShape.lineTo(r, 0);
  archShape.closePath();

  const archGeo = track(
    new THREE.ExtrudeGeometry(archShape, {
      depth: 0.016,
      bevelEnabled: false,
      curveSegments: 24,
    })
  );
  archGeo.rotateX(-Math.PI / 2);
  // Rotate so straight back sits flush against West wall (-X) and rounded arch points East (+X)
  archGeo.rotateY(-Math.PI / 2);
  const prophetSlabMesh = new THREE.Mesh(archGeo, prayerMintMarbleMat);
  prophetSlabMesh.position.set(-ROOM_W / 2 + 0.02, 0.012, -0.55);
  group.add(prophetSlabMesh);

  // =========================================================================
  // 6. BAB AL-TAWBAH (SHAMI / NORTH CORNER, MATCHING 0:31-0:34) & BAB AL-KAABA
  // =========================================================================
  const babTawbahGroup = new THREE.Group();
  babTawbahGroup.position.set(-2.72, 0, -ROOM_D / 2 + 0.05);
  // Tall narrow golden door with two sunburst medallions
  const tawbahLeaf = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.12, 2.95, 0.06)),
    babTawbahMat
  );
  tawbahLeaf.position.set(0, 1.52, 0.01);
  // Crisp thin gold bezel frame around door
  const tawbahBezel = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.22, 3.04, 0.04)),
    goldTrimMat
  );
  tawbahBezel.position.set(0, 1.54, -0.01);
  // Horizontal golden latch/lock bar across waist height (0:32-0:34)
  const tawbahLockBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.68, 0.06, 0.05)),
    goldTrimMat
  );
  tawbahLockBar.position.set(-0.24, 1.36, 0.05);
  const tawbahKnob = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.032, 0.032, 0.07, 12)),
    goldTrimMat
  );
  tawbahKnob.rotation.x = Math.PI / 2;
  tawbahKnob.position.set(-0.56, 1.36, 0.06);
  babTawbahGroup.add(tawbahBezel, tawbahLeaf, tawbahLockBar, tawbahKnob);
  group.add(babTawbahGroup);

  // Bab al-Kaaba Interior Portal (East Wall +X, matching 0:06 & 0:40)
  const babKaabaGroup = new THREE.Group();
  babKaabaGroup.position.set(ROOM_W / 2 - 0.04, 0, -1.05);
  const bkOuterFrame = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.16, 3.72, 2.24)),
    goldTrimMat
  );
  bkOuterFrame.position.y = 1.86;
  const bkLeafL = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.1, 3.45, 0.94)),
    babTawbahMat
  );
  bkLeafL.position.set(-0.04, 1.75, -0.49);
  const bkLeafR = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.1, 3.45, 0.94)),
    babTawbahMat
  );
  bkLeafR.position.set(-0.04, 1.75, 0.49);
  const bkStep = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.55, 0.08, 2.35)),
    whiteChestMat
  );
  bkStep.position.set(-0.22, 0.04, 0);
  babKaabaGroup.add(bkOuterFrame, bkLeafL, bkLeafR, bkStep);
  group.add(babKaabaGroup);

  // =========================================================================
  // 7. THREE MONUMENTAL TEAKWOOD COLUMNS (MATCHING 0:06, 0:17-0:30, 0:40)
  // =========================================================================
  const colZPositions = [-3.15, 0, 3.15];
  const greenPlinthGeo = track(new THREE.BoxGeometry(1.06, 0.14, 1.06));
  const teakPedestalGeo = track(new THREE.BoxGeometry(0.86, 0.78, 0.86));
  const pedestalTopGoldGeo = track(new THREE.BoxGeometry(0.94, 0.11, 0.94));
  const baseTorusGeo = track(new THREE.CylinderGeometry(0.38, 0.44, 0.18, 24));
  const flutedDrumGeo = track(new THREE.CylinderGeometry(0.33, 0.34, 1.22, 24));
  const fluteRibGeo = track(new THREE.BoxGeometry(0.032, 1.16, 0.025));
  const midCollarGeo = track(new THREE.CylinderGeometry(0.38, 0.38, 0.22, 24));
  const mainShaftGeo = track(new THREE.CylinderGeometry(0.295, 0.305, 8.2, 28));
  const beamRingGeo = track(new THREE.CylinderGeometry(0.335, 0.335, 0.14, 24));
  const arabesqueBandGeo = track(new THREE.CylinderGeometry(0.325, 0.325, 0.44, 24));
  const capitalLowerGeo = track(new THREE.CylinderGeometry(0.45, 0.3, 0.52, 24));
  const capitalTopGeo = track(new THREE.BoxGeometry(0.92, 0.32, 0.92));

  colZPositions.forEach((cz) => {
    const col = new THREE.Group();
    col.position.set(0, 0, cz);

    const gPlinth = new THREE.Mesh(greenPlinthGeo, greenMarbleIntMat);
    gPlinth.position.y = 0.07;

    const pedBox = new THREE.Mesh(teakPedestalGeo, carvedPedestalMat);
    pedBox.position.y = 0.53;

    const pedGold = new THREE.Mesh(pedestalTopGoldGeo, goldTrimMat);
    pedGold.position.y = 0.97;

    const baseRing = new THREE.Mesh(baseTorusGeo, goldTrimMat);
    baseRing.position.y = 1.11;

    const flutedDrum = new THREE.Mesh(flutedDrumGeo, teakMat);
    flutedDrum.position.y = 1.81;

    // Carved vertical flutes on the lower column drum (exact match to 0:25-0:30)
    for (let f = 0; f < 16; f++) {
      const ang = (f / 16) * Math.PI * 2;
      const rib = new THREE.Mesh(fluteRibGeo, carvedPedestalMat);
      rib.position.set(Math.sin(ang) * 0.335, 1.81, Math.cos(ang) * 0.335);
      rib.rotation.y = ang;
      col.add(rib);
    }

    const midCollar = new THREE.Mesh(midCollarGeo, goldTrimMat);
    midCollar.position.y = 2.52;

    const shaft = new THREE.Mesh(mainShaftGeo, teakMat);
    shaft.position.y = 6.72;

    const beamRing = new THREE.Mesh(beamRingGeo, goldTrimMat);
    beamRing.position.y = 7.15;

    const arabesqueBand = new THREE.Mesh(arabesqueBandGeo, goldArabesqueMat);
    arabesqueBand.position.y = 8.65;

    const capLower = new THREE.Mesh(capitalLowerGeo, goldTrimMat);
    capLower.position.y = 11.02;

    const capTop = new THREE.Mesh(capitalTopGeo, goldTrimMat);
    capTop.position.y = 11.24;

    col.add(
      gPlinth,
      pedBox,
      pedGold,
      baseRing,
      flutedDrum,
      midCollar,
      shaft,
      beamRing,
      arabesqueBand,
      capLower,
      capTop
    );
    group.add(col);
  });

  // =========================================================================
  // 8. WHITE OCTAGONAL PERFUME & BAKHOOR CHEST (PROMINENT IN 0:05-0:07, 0:24-0:30, 0:40!)
  // =========================================================================
  const chestGroup = new THREE.Group();
  chestGroup.position.set(0.55, 0, 1.62);

  const cW = 0.92;
  const cD = 1.38;
  const cham = 0.18;
  const chestShape = new THREE.Shape();
  chestShape.moveTo(-cW / 2 + cham, -cD / 2);
  chestShape.lineTo(cW / 2 - cham, -cD / 2);
  chestShape.lineTo(cW / 2, -cD / 2 + cham);
  chestShape.lineTo(cW / 2, cD / 2 - cham);
  chestShape.lineTo(cW / 2 - cham, cD / 2);
  chestShape.lineTo(-cW / 2 + cham, cD / 2);
  chestShape.lineTo(-cW / 2, cD / 2 - cham);
  chestShape.lineTo(-cW / 2, -cD / 2 + cham);
  chestShape.closePath();

  const chestBodyGeo = track(
    new THREE.ExtrudeGeometry(chestShape, { depth: 0.96, bevelEnabled: false })
  );
  chestBodyGeo.rotateX(-Math.PI / 2);
  const chestBody = new THREE.Mesh(chestBodyGeo, whiteChestMat);
  chestBody.position.y = 0.07;

  const chestBaseGeo = track(
    new THREE.ExtrudeGeometry(chestShape, { depth: 0.07, bevelEnabled: false })
  );
  chestBaseGeo.rotateX(-Math.PI / 2);
  const chestBase = new THREE.Mesh(chestBaseGeo, goldTrimMat);
  chestBase.scale.set(1.03, 1, 1.03);

  const chestTopGeo = track(
    new THREE.ExtrudeGeometry(chestShape, { depth: 0.06, bevelEnabled: false })
  );
  chestTopGeo.rotateX(-Math.PI / 2);
  const chestTop = new THREE.Mesh(chestTopGeo, greenMarbleIntMat);
  chestTop.position.y = 1.03;
  chestTop.scale.set(1.04, 1, 1.03);

  // Recessed white door frames & golden circular ring handles on East/West faces
  const doorPanelGeo = track(new THREE.BoxGeometry(0.03, 0.72, 0.42));
  const handleRingGeo = track(new THREE.TorusGeometry(0.042, 0.011, 8, 16));
  [-0.25, 0.25].forEach((dz) => {
    const pEast = new THREE.Mesh(doorPanelGeo, whiteChestMat);
    pEast.position.set(cW / 2 + 0.012, 0.56, dz);
    const pWest = new THREE.Mesh(doorPanelGeo, whiteChestMat);
    pWest.position.set(-cW / 2 - 0.012, 0.56, dz);
    const rEast = new THREE.Mesh(handleRingGeo, goldTrimMat);
    rEast.rotation.y = Math.PI / 2;
    rEast.position.set(cW / 2 + 0.032, 0.58, dz);
    const rWest = new THREE.Mesh(handleRingGeo, goldTrimMat);
    rWest.rotation.y = Math.PI / 2;
    rWest.position.set(-cW / 2 - 0.032, 0.58, dz);
    chestGroup.add(pEast, pWest, rEast, rWest);
  });

  // Shallow copper/bronze bakhoor bowl & perfume flasks on top of the chest (0:06 & 0:25)
  const copperBowl = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.24, 0.14, 0.09, 20)),
    copperBowlMat
  );
  copperBowl.position.set(0, 1.135, -0.22);
  const bottleGeo = track(new THREE.CylinderGeometry(0.032, 0.038, 0.15, 10));
  const capGeo = track(new THREE.CylinderGeometry(0.018, 0.02, 0.035, 8));
  for (let b = 0; b < 4; b++) {
    const bx = -0.18 + (b % 2) * 0.16;
    const bz = 0.18 + Math.floor(b / 2) * 0.18;
    const bottle = new THREE.Mesh(bottleGeo, glassBottleMat);
    bottle.position.set(bx, 1.165, bz);
    const bCap = new THREE.Mesh(capGeo, silverTrimMat);
    bCap.position.set(bx, 1.255, bz);
    chestGroup.add(bottle, bCap);
  }
  // Small silver flasks resting cleanly beside the chest on the floor (0:25)
  const canisterGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 16));
  const canister1 = new THREE.Mesh(canisterGeo, silverTrimMat);
  canister1.position.set(0.14, 0.17, 0.85);
  const canister2 = new THREE.Mesh(canisterGeo, silverTrimMat);
  canister2.position.set(-0.14, 0.17, 0.88);

  chestGroup.add(chestBase, chestBody, chestTop, copperBowl, canister1, canister2);
  group.add(chestGroup);

  // =========================================================================
  // 9. OVERHEAD BRASS BAR + LATHE-TURNED ANTIQUE QANDIL VESSELS (0:17-0:23!)
  // =========================================================================
  const horizontalBar = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.046, 0.046, ROOM_D - 0.08, 16)),
    goldTrimMat
  );
  horizontalBar.rotation.x = Math.PI / 2;
  horizontalBar.position.set(0, 7.15, 0);
  group.add(horizontalBar);

  // Three authentic historic lathe-turned hanging vessel silhouettes (ewers, censers, mosque lamps)
  const makeLatheVessel = (points: Array<[number, number]>) =>
    track(
      new THREE.LatheGeometry(
        points.map(([rx, py]) => new THREE.Vector2(rx, py)),
        16
      )
    );

  const ewerGeo = makeLatheVessel([
    [0.01, -0.26],
    [0.055, -0.2],
    [0.145, -0.06],
    [0.16, 0.04],
    [0.075, 0.14],
    [0.045, 0.22],
    [0.085, 0.28],
    [0.02, 0.3],
  ]);
  const censerGeo = makeLatheVessel([
    [0.01, -0.22],
    [0.09, -0.14],
    [0.175, -0.02],
    [0.14, 0.06],
    [0.19, 0.1],
    [0.08, 0.2],
    [0.02, 0.26],
  ]);
  const lampGeo = makeLatheVessel([
    [0.01, -0.24],
    [0.06, -0.16],
    [0.135, -0.02],
    [0.085, 0.1],
    [0.12, 0.22],
    [0.04, 0.26],
  ]);
  const vesselGeos = [ewerGeo, censerGeo, lampGeo];
  const vesselMats = [goldTrimMat, silverTrimMat, bronzeTrimMat];
  const chainGeo = track(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 6));
  const glowBulbGeo = track(new THREE.SphereGeometry(0.065, 8, 8));

  const qandilZCoords = [
    -5.45, -4.85, -4.12, -2.52, -1.98, -1.42, -0.88, -0.45, 0.48, 0.98, 1.52, 2.08, 2.6, 4.08,
    4.78, 5.42,
  ];
  qandilZCoords.forEach((qz, idx) => {
    const dropLen = 0.85 + (idx % 3) * 0.28;
    const lampY = 7.15 - dropLen;
    const vGeo = vesselGeos[idx % vesselGeos.length];
    const vMat = vesselMats[idx % vesselMats.length];

    const qGroup = new THREE.Group();
    qGroup.position.set(0, 0, qz);

    const rod = new THREE.Mesh(chainGeo, goldTrimMat);
    rod.scale.y = dropLen;
    rod.position.y = 7.15 - dropLen / 2;

    const vessel = new THREE.Mesh(vGeo, vMat);
    vessel.position.y = lampY - 0.14;

    qGroup.add(rod, vessel);
    if (idx % 3 === 2) {
      const glow = new THREE.Mesh(glowBulbGeo, qandilGlowMat);
      glow.position.y = lampY - 0.02;
      qGroup.add(glow);
    }
    group.add(qGroup);
  });

  // Historic brass & copper bowls/ewers placed along the floor wall perimeter (matching 0:35-0:38!)
  const perimeterVessels: Array<[number, number, number]> = [
    [-ROOM_W / 2 + 0.36, -4.2, 0],
    [-ROOM_W / 2 + 0.36, -2.75, 1],
    [-ROOM_W / 2 + 0.36, -1.85, 2],
    [-ROOM_W / 2 + 0.36, 1.15, 0],
    [-ROOM_W / 2 + 0.36, 2.65, 1],
    [-ROOM_W / 2 + 0.36, 3.85, 2],
    [0.85, -ROOM_D / 2 + 0.36, 1],
    [2.35, -ROOM_D / 2 + 0.36, 0],
    [-1.4, ROOM_D / 2 - 0.36, 2],
    [1.4, ROOM_D / 2 - 0.36, 0],
  ];
  perimeterVessels.forEach(([vx, vz, kind]) => {
    const v = new THREE.Mesh(vesselGeos[kind], vesselMats[(kind + 2) % vesselMats.length]);
    v.scale.setScalar(1.08);
    v.position.set(vx, 0.28, vz);
    group.add(v);
  });

  // =========================================================================
  // 10. BALANCED WARM-NEUTRAL INTERIOR LIGHTING (CRISP MARBLE & EMERALD SILK)
  // =========================================================================
  const intAmbient = new THREE.AmbientLight(0xfffaf0, 0.72);
  const intHemi = new THREE.HemisphereLight(0xfff8ea, 0xd8cfc0, 1.25);
  intHemi.position.set(0, ROOM_H - 0.4, 0);
  group.add(intAmbient, intHemi);

  const lanternLights: Array<[number, number, number, number]> = [
    [0, 6.4, -3.2, 22],
    [0, 6.4, 0, 26],
    [0, 6.4, 3.2, 22],
    [-2.8, 4.2, -2.6, 14],
    [2.8, 4.2, 1.8, 14],
  ];
  lanternLights.forEach(([lx, ly, lz, intensity]) => {
    const pl = new THREE.PointLight(0xfff0d4, intensity, 22, 1.35);
    pl.position.set(lx, ly, lz);
    group.add(pl);
  });

  return group;
}
