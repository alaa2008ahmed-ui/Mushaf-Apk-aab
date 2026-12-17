import * as THREE from 'three';
import type { LightingPreset } from './typesAndPaths';

export interface MakkahLibraryBuildParams {
  own: <T extends { dispose: () => void }>(res: T) => T;
  maxAniso: number;
  centerX: number;
  centerZ: number;
  valleyGroundY: number;
  initialPreset: LightingPreset;
}

export interface MakkahLibraryBuildOutput {
  group: THREE.Group;
  applyLighting: (preset: LightingPreset) => void;
}

export const EASTERN_PLAZA_TOP_Y = -1.5;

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

function createEasternPlazaTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#ddd7cb';
  ctx.fillRect(0, 0, 512, 512);

  // Clean courtyard marble/granite grid paving matching Masjid al-Haram eastern plaza
  const tileSize = 64;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const x = col * tileSize;
      const y = row * tileSize;
      const isBand = row === 0 || col === 0;
      const shade = ((row * 13 + col * 7) % 5) - 2;
      if (isBand) {
        ctx.fillStyle = '#cec5b5';
      } else {
        const base = 223 + shade * 2;
        ctx.fillStyle = `rgb(${base}, ${base - 4}, ${base - 11})`;
      }
      ctx.fillRect(x + 1, y + 1, tileSize - 2, tileSize - 2);
      ctx.strokeStyle = 'rgba(135, 126, 112, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 0.5, y + 0.5, tileSize - 1, tileSize - 1);
    }
  }

  // Subtle natural mineral grain
  for (let i = 0; i < 1400; i++) {
    const gx = (i * 197) % 512;
    const gy = (i * 313) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(95,88,78,0.05)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  return makeTex(c, maxAniso, 7, 8, true);
}

function createPlasterWallTexture(
  baseHex: string,
  grainHexA: string,
  grainHexB: string,
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle horizontal & vertical architectural plaster panel joints
  ctx.strokeStyle = 'rgba(130, 115, 86, 0.14)';
  ctx.lineWidth = 2;
  for (let y = 128; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let x = 128; x < 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  for (let i = 0; i < 2400; i++) {
    const px = (i * 173 + 29) % 512;
    const py = (i * 251 + 43) % 512;
    ctx.fillStyle = i % 2 === 0 ? grainHexA : grainHexB;
    ctx.fillRect(px, py, 2, 2);
  }
  return makeTex(c, maxAniso, 3, 2, true);
}

function createLibraryGreenSignTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 320);

  // Rich emerald green signboard matching specification ("لوحة خضراء مكتوب عليها «مكتبة مكة المكرمة»")
  const bgGrad = ctx.createLinearGradient(0, 0, 0, 320);
  bgGrad.addColorStop(0, '#0a4d34');
  bgGrad.addColorStop(0.5, '#0e5d40');
  bgGrad.addColorStop(1, '#083f2b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 320);

  // Double cream & gold heritage border
  ctx.strokeStyle = '#efe5c6';
  ctx.lineWidth = 12;
  ctx.strokeRect(14, 14, 996, 292);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 4;
  ctx.strokeRect(30, 30, 964, 260);

  // Corner rosettes
  const corners: Array<[number, number]> = [
    [46, 46],
    [978, 46],
    [46, 274],
    [978, 274],
  ];
  ctx.fillStyle = '#e7cf78';
  for (let i = 0; i < corners.length; i++) {
    ctx.beginPath();
    ctx.arc(corners[i][0], corners[i][1], 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main Arabic title
  ctx.fillStyle = '#fbf8ee';
  ctx.font = 'bold 104px "Amiri", "Traditional Arabic", "Noto Naskh Arabic", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillText('مكتبة مكة المكرمة', 512, 134);

  // Clean English subtitle below
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#e6d8a7';
  ctx.font = '600 32px "Inter", "Segoe UI", sans-serif';
  ctx.fillText('MAKKAH AL-MUKARRAMAH LIBRARY', 512, 232);

  return makeTex(c, maxAniso);
}

function createBlueInfoBoardTexture(variant: 0 | 1, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(768, 448);

  // Deep royal cobalt blue informational display board matching reference photograph
  const bg = ctx.createLinearGradient(0, 0, 0, 448);
  bg.addColorStop(0, '#0f3c96');
  bg.addColorStop(1, '#144ec2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 768, 448);

  // Crisp outer white border
  ctx.strokeStyle = '#e6ebf5';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 748, 428);

  // Header strip
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Amiri", "Noto Sans Arabic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    variant === 0
      ? 'مكتبة مكة المكرمة — معلم تاريخي وثقافي'
      : 'إرشادات الزائرين والمصادر التاريخية',
    384,
    56
  );

  ctx.fillStyle = '#cfe0ff';
  ctx.font = '600 20px "Inter", "Segoe UI", sans-serif';
  ctx.fillText(
    variant === 0
      ? 'Makkah Al-Mukarramah Historical Library'
      : 'Visitor Guidance & Archival Heritage Information',
    384,
    92
  );

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(36, 114, 696, 3);

  if (variant === 0) {
    // Three archival photo cards inside the lower board matching photo's visual collage
    const cardColors = ['#d9c69f', '#b59a74', '#d1c1a4'];
    const rects: Array<[number, number, number, number]> = [
      [40, 134, 214, 276],
      [276, 134, 216, 276],
      [514, 134, 214, 276],
    ];
    for (let i = 0; i < rects.length; i++) {
      const [rx, ry, rw, rh] = rects[i];
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(rx - 4, ry - 4, rw + 8, rh + 8);
      ctx.fillStyle = cardColors[i];
      ctx.fillRect(rx, ry, rw, rh);
      // Decorative interior frame / reading table motif
      ctx.fillStyle = 'rgba(38, 28, 18, 0.25)';
      ctx.fillRect(rx + 18, ry + 26, rw - 36, rh * 0.45);
      ctx.fillStyle = '#173e8f';
      ctx.fillRect(rx + 18, ry + rh - 54, rw - 36, 34);
    }
  } else {
    // Structured bilingual informative lines
    for (let row = 0; row < 6; row++) {
      const y = 148 + row * 44;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.fillRect(72, y, 624, 14);
      ctx.fillStyle = 'rgba(191, 219, 254, 0.72)';
      ctx.fillRect(140, y + 20, 556, 8);
    }
  }

  return makeTex(c, maxAniso);
}

function createWindowShutterTexture(maxAniso: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(256, 384);
  const [ec, ectx] = makeCanvas(256, 384);

  // Dark walnut-brown exterior wooden casing matching photo & user spec
  ctx.fillStyle = '#472c1a';
  ctx.fillRect(0, 0, 256, 384);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 256, 384);

  // Inner beveled brown frame
  ctx.strokeStyle = '#6b442b';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 356);

  // Twin recessed glazed/shuttered leaf panes
  const drawPane = (px: number, py: number, pw: number, ph: number) => {
    const g = ctx.createLinearGradient(px, py, px, py + ph);
    g.addColorStop(0, '#362317');
    g.addColorStop(0.55, '#4b3121');
    g.addColorStop(1, '#2a1a10');
    ctx.fillStyle = g;
    ctx.fillRect(px, py, pw, ph);

    // Subtle warm glass & wooden louver horizontal slats
    for (let sy = py + 12; sy < py + ph - 10; sy += 14) {
      ctx.fillStyle = 'rgba(22, 13, 8, 0.52)';
      ctx.fillRect(px + 6, sy, pw - 12, 5);
      ctx.fillStyle = 'rgba(130, 92, 62, 0.30)';
      ctx.fillRect(px + 6, sy + 5, pw - 12, 3);
    }

    // Center & horizontal muntin bars
    ctx.fillStyle = '#5c3b25';
    ctx.fillRect(px, py + ph * 0.48, pw, 10);

    // Soft warm interior glow for night preset
    const eg = ectx.createLinearGradient(px, py, px, py + ph);
    eg.addColorStop(0, '#d99b43');
    eg.addColorStop(1, '#a36820');
    ectx.fillStyle = eg;
    ectx.fillRect(px + 6, py + 8, pw - 12, ph - 16);
    ectx.fillStyle = '#000000';
    for (let sy = py + 12; sy < py + ph - 10; sy += 14) {
      ectx.fillRect(px + 6, sy, pw - 12, 5);
    }
  };

  drawPane(24, 24, 98, 336);
  drawPane(134, 24, 98, 336);

  // Vertical center wooden mullion post
  ctx.fillStyle = '#593924';
  ctx.fillRect(122, 16, 12, 352);

  return {
    map: makeTex(c, maxAniso),
    emissiveMap: makeTex(ec, maxAniso),
  };
}

function createDoorPortalTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 384);
  ctx.fillStyle = '#3d2516';
  ctx.fillRect(0, 0, 256, 384);

  // Cream arched doorway surround
  ctx.fillStyle = '#dfd6bd';
  ctx.fillRect(0, 0, 256, 384);

  // Inner brown arched wooden double-door
  ctx.fillStyle = '#4e301d';
  ctx.beginPath();
  ctx.moveTo(28, 384);
  ctx.lineTo(28, 122);
  ctx.quadraticCurveTo(128, 14, 228, 122);
  ctx.lineTo(228, 384);
  ctx.closePath();
  ctx.fill();

  // Carved golden-tan door panels & center seam
  ctx.strokeStyle = '#9c7840';
  ctx.lineWidth = 4;
  ctx.strokeRect(46, 138, 74, 214);
  ctx.strokeRect(136, 138, 74, 214);
  ctx.fillStyle = '#2b190d';
  ctx.fillRect(126, 72, 4, 312);

  // Brass door pulls
  ctx.fillStyle = '#d4af37';
  ctx.fillRect(112, 232, 8, 32);
  ctx.fillRect(136, 232, 8, 32);

  return makeTex(c, maxAniso);
}

function createClerestoryLouverTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#8b968a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#6b7569';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);

  for (let y = 14; y < 118; y += 12) {
    ctx.fillStyle = '#555e53';
    ctx.fillRect(10, y, 236, 5);
    ctx.fillStyle = '#a5b0a3';
    ctx.fillRect(10, y + 5, 236, 3);
  }
  return makeTex(c, maxAniso, 2, 1, true);
}

function createJerseyBarrierGeometry(length: number): THREE.BufferGeometry {
  // Trapezoidal low concrete Jersey-profile pedestrian barrier matching reference photo
  const halfB = 0.28;
  const halfM = 0.2;
  const halfT = 0.13;
  const shape = new THREE.Shape();
  shape.moveTo(-halfB, 0);
  shape.lineTo(halfB, 0);
  shape.lineTo(halfB, 0.14);
  shape.lineTo(halfM, 0.3);
  shape.lineTo(halfT, 0.88);
  shape.lineTo(-halfT, 0.88);
  shape.lineTo(-halfM, 0.3);
  shape.lineTo(-halfB, 0.14);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  // Center extrusion along Z (-length/2 .. +length/2) while keeping Y bottom at y = 0
  geo.translate(0, 0, -length * 0.5);
  geo.computeVertexNormals();
  return geo;
}

export function buildMakkahLibrary({
  own,
  maxAniso,
  centerX,
  centerZ,
  valleyGroundY: _valleyGroundY,
  initialPreset,
}: MakkahLibraryBuildParams): MakkahLibraryBuildOutput {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'makkahLibraryAreaGroup';

  // =========================================================================
  // 1. WIDE PAVED EASTERN OUTER PLAZA (الساحة الشرقية المبلطة)
  //    Extends seamlessly from East Plaza Staircase foot (x = 126) well past
  //    the standalone library (x = 296), clean 0.05m above Makkah valley floor.
  // =========================================================================
  const plazaMinX = 126;
  const plazaMaxX = 202;
  const plazaMinZ = -58;
  const plazaMaxZ = 34;
  const plazaW = plazaMaxX - plazaMinX;
  const plazaD = plazaMaxZ - plazaMinZ;
  const plazaCx = (plazaMinX + plazaMaxX) * 0.5;
  const plazaCz = (plazaMinZ + plazaMaxZ) * 0.5;

  const easternPlazaTex = own(createEasternPlazaTexture(maxAniso));
  const easternPlazaMat = own(
    new THREE.MeshStandardMaterial({
      map: easternPlazaTex,
      color: 0xece6da,
      roughness: 0.42,
      metalness: 0.04,
      envMapIntensity: 0.35,
    })
  );
  const plazaCurbMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xc2b8a6,
      roughness: 0.52,
      metalness: 0.06,
    })
  );

  // Slab thickness 0.30 with top at EASTERN_PLAZA_TOP_Y (-1.50) and valley at -1.55
  const plazaSlab = new THREE.Mesh(own(new THREE.BoxGeometry(plazaW, 0.3, plazaD)), easternPlazaMat);
  plazaSlab.position.set(plazaCx, EASTERN_PLAZA_TOP_Y - 0.15, plazaCz);
  plazaSlab.userData.ignoreCameraOcclusion = true;
  rootGroup.add(plazaSlab);

  // Subtle perimeter curbs bounding the paved courtyard against desert valley
  const curbH = 0.14;
  const addPlazaCurb = (w: number, d: number, cx: number, cz: number) => {
    const m = new THREE.Mesh(own(new THREE.BoxGeometry(w, curbH, d)), plazaCurbMat);
    m.position.set(cx, EASTERN_PLAZA_TOP_Y + curbH * 0.5 - 0.06, cz);
    rootGroup.add(m);
  };
  addPlazaCurb(plazaW, 0.7, plazaCx, plazaMinZ + 0.35);
  addPlazaCurb(plazaW, 0.7, plazaCx, plazaMaxZ - 0.35);
  addPlazaCurb(0.7, plazaD, plazaMaxX - 0.35, plazaCz);

  // Graceful eastern outer plaza streetlamps (widely spaced clear of standalone building)
  const lampPoleMat = own(
    new THREE.MeshStandardMaterial({ color: 0x45423d, roughness: 0.42, metalness: 0.55 })
  );
  const lampGlobeMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xfff8de,
      emissive: new THREE.Color(0xfde68a),
      emissiveIntensity: 0.25,
      roughness: 0.2,
    })
  );
  const lampCoords: Array<[number, number]> = [
    [140, -34],
    [140, 10],
    [192, -34],
    [192, 10],
  ];
  const poleGeo = own(new THREE.CylinderGeometry(0.11, 0.18, 7.6, 10));
  const poleBaseGeo = own(new THREE.CylinderGeometry(0.32, 0.42, 0.9, 10));
  const armGeo = own(new THREE.BoxGeometry(1.6, 0.12, 0.12));
  const lanternGeo = own(new THREE.CylinderGeometry(0.24, 0.18, 0.52, 8));

  for (let i = 0; i < lampCoords.length; i++) {
    const [lx, lz] = lampCoords[i];
    const poleBase = new THREE.Mesh(poleBaseGeo, lampPoleMat);
    poleBase.position.set(lx, EASTERN_PLAZA_TOP_Y + 0.45, lz);
    const pole = new THREE.Mesh(poleGeo, lampPoleMat);
    pole.position.set(lx, EASTERN_PLAZA_TOP_Y + 3.8, lz);
    const arm = new THREE.Mesh(armGeo, lampPoleMat);
    arm.position.set(lx, EASTERN_PLAZA_TOP_Y + 7.55, lz);
    const lLeft = new THREE.Mesh(lanternGeo, lampGlobeMat);
    lLeft.position.set(lx - 0.72, EASTERN_PLAZA_TOP_Y + 7.28, lz);
    const lRight = new THREE.Mesh(lanternGeo, lampGlobeMat);
    lRight.position.set(lx + 0.72, EASTERN_PLAZA_TOP_Y + 7.28, lz);
    rootGroup.add(poleBase, pole, arm, lLeft, lRight);
  }

  // =========================================================================
  // 2. MAKKAH AL-MUKARRAMAH LIBRARY BUILDING (مكتبة مكة المكرمة)
  //    24m (East-West) x 13m (North-South) x 10m (Height)
  //    Seated directly on EASTERN_PLAZA_TOP_Y (-1.50), facing West (-X)
  // =========================================================================
  const libraryGroup = new THREE.Group();
  libraryGroup.name = 'makkahLibraryBuildingGroup';
  libraryGroup.position.set(centerX, EASTERN_PLAZA_TOP_Y, centerZ);
  rootGroup.add(libraryGroup);

  const upperPlasterTex = own(
    createPlasterWallTexture('#ecdba4', 'rgba(255,248,220,0.09)', 'rgba(170,145,92,0.08)', maxAniso)
  );
  const groundPlasterTex = own(
    createPlasterWallTexture('#d9ddd7', 'rgba(255,255,255,0.08)', 'rgba(130,136,128,0.07)', maxAniso)
  );
  const { map: windowTex, emissiveMap: windowEmissiveTex } = createWindowShutterTexture(maxAniso);
  own(windowTex);
  own(windowEmissiveTex);
  const doorTex = own(createDoorPortalTexture(maxAniso));
  const greenSignTex = own(createLibraryGreenSignTexture(maxAniso));
  const blueBoardTexA = own(createBlueInfoBoardTexture(0, maxAniso));
  const blueBoardTexB = own(createBlueInfoBoardTexture(1, maxAniso));
  const clerestoryTex = own(createClerestoryLouverTexture(maxAniso));

  const upperCreamMat = own(
    new THREE.MeshStandardMaterial({
      map: upperPlasterTex,
      color: 0xffffff,
      roughness: 0.76,
      metalness: 0.02,
    })
  );
  const groundStuccoMat = own(
    new THREE.MeshStandardMaterial({
      map: groundPlasterTex,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.02,
    })
  );
  const corniceCreamMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xf1e4bc,
      roughness: 0.65,
      metalness: 0.03,
    })
  );
  const plinthTrimMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xb7beb6,
      roughness: 0.56,
      metalness: 0.05,
    })
  );
  const brownWoodFrameMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x52331f,
      roughness: 0.58,
      metalness: 0.06,
    })
  );
  const windowPaneMat = own(
    new THREE.MeshStandardMaterial({
      map: windowTex,
      emissiveMap: windowEmissiveTex,
      emissive: new THREE.Color(0xffb85c),
      emissiveIntensity: 0.06,
      roughness: 0.42,
      metalness: 0.08,
    })
  );
  const doorMat = own(
    new THREE.MeshStandardMaterial({
      map: doorTex,
      roughness: 0.48,
      metalness: 0.1,
    })
  );
  const greenSignMat = own(
    new THREE.MeshStandardMaterial({
      map: greenSignTex,
      emissiveMap: greenSignTex,
      emissive: new THREE.Color(0x88f5c2),
      emissiveIntensity: 0.14,
      roughness: 0.34,
      metalness: 0.06,
    })
  );
  const blueBoardMatA = own(
    new THREE.MeshStandardMaterial({
      map: blueBoardTexA,
      emissiveMap: blueBoardTexA,
      emissive: new THREE.Color(0x93c5fd),
      emissiveIntensity: 0.08,
      roughness: 0.38,
      metalness: 0.05,
    })
  );
  const blueBoardMatB = own(
    new THREE.MeshStandardMaterial({
      map: blueBoardTexB,
      emissiveMap: blueBoardTexB,
      emissive: new THREE.Color(0x93c5fd),
      emissiveIntensity: 0.08,
      roughness: 0.38,
      metalness: 0.05,
    })
  );
  const clerestoryMat = own(
    new THREE.MeshStandardMaterial({
      map: clerestoryTex,
      roughness: 0.7,
      metalness: 0.06,
    })
  );
  const darkStripMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x1e2226,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.08,
      roughness: 0.35,
      metalness: 0.25,
    })
  );
  const roofDeckMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xd0c6ae,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const acUnitMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      roughness: 0.45,
      metalness: 0.2,
    })
  );

  const addLibBox = (
    w: number,
    h: number,
    d: number,
    lx: number,
    bottomY: number,
    lz: number,
    mat: THREE.Material
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(own(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(lx, bottomY + h * 0.5, lz);
    libraryGroup.add(mesh);
    return mesh;
  };

  // Dimensions (24m East-West x 13m North-South x 10m Height)
  const L = 24.0;
  const W = 13.0;
  const halfL = L * 0.5; // 12.0
  const halfW = W * 0.5; // 6.5

  // 2a. Base stone plinth (0.0 .. 0.18m)
  addLibBox(L + 0.28, 0.18, W + 0.28, 0, 0.0, 0, plinthTrimMat);

  // 2b. Ground floor massing (0.18 .. 4.30m) — pale off-white/stone-cream stucco
  addLibBox(L, 4.12, W, 0, 0.18, 0, groundStuccoMat);

  // Mid-height horizontal floor cornice / ledge band (4.24 .. 4.52m)
  addLibBox(L + 0.26, 0.28, W + 0.26, 0, 4.24, 0, corniceCreamMat);

  // 2c. Upper story massing (4.52 .. 8.95m, h = 4.43m)
  // Constructed cleanly with West-front central loggia recess (0.76m setback) — zero coplanar overlap!
  const recessDepth = 0.76;
  const wingZSpan = 4.15; // z = -6.5..-2.35 and +2.35..+6.5
  const wingCenterZ = halfW - wingZSpan * 0.5; // 4.425
  const centerGapZ = W - wingZSpan * 2; // 4.70

  // Main upper body behind the West recess (x = -12 + 0.76 .. +12 => width = 23.24, centerX = +0.38)
  addLibBox(L - recessDepth, 4.43, W, recessDepth * 0.5, 4.52, 0, upperCreamMat);
  // Projecting NW and SW upper wings completing West facade down to x = -12.0
  addLibBox(recessDepth, 4.43, wingZSpan, -halfL + recessDepth * 0.5, 4.52, -wingCenterZ, upperCreamMat);
  addLibBox(recessDepth, 4.43, wingZSpan, -halfL + recessDepth * 0.5, 4.52, wingCenterZ, upperCreamMat);
  // Overhanging upper fascia beam spanning across the central West loggia
  addLibBox(recessDepth + 0.04, 0.72, centerGapZ + 0.06, -halfL + recessDepth * 0.5, 8.23, 0, upperCreamMat);

  // Vertical corner & rhythmic pilasters along South, North, East corners
  [
    [-halfL + 0.28, -halfW - 0.04],
    [halfL - 0.28, -halfW - 0.04],
    [-halfL + 0.28, halfW + 0.04],
    [halfL - 0.28, halfW + 0.04],
  ].forEach(([px, pz]) => {
    addLibBox(0.56, 8.75, 0.16, px, 0.18, pz, corniceCreamMat);
  });

  // 2d. Projecting flat roof cornice (8.95 .. 9.44m) + Parapet wall (9.44 .. 10.0m -> exact 10m!)
  addLibBox(L + 1.12, 0.49, W + 1.12, 0, 8.95, 0, corniceCreamMat);
  addLibBox(L + 1.24, 0.14, W + 1.24, 0, 9.32, 0, upperCreamMat);

  // Parapet ring (exact top at y = 10.00m local = +8.50 world)
  addLibBox(L + 0.18, 0.56, 0.34, 0, 9.44, -halfW + 0.08, upperCreamMat);
  addLibBox(L + 0.18, 0.56, 0.34, 0, 9.44, halfW - 0.08, upperCreamMat);
  addLibBox(0.34, 0.56, W - 0.5, -halfL + 0.08, 9.44, 0, upperCreamMat);
  addLibBox(0.34, 0.56, W - 0.5, halfL - 0.08, 9.44, 0, upperCreamMat);

  // Roof deck & subtle interior AC equipment set cleanly inside parapet
  addLibBox(L - 0.7, 0.08, W - 0.7, 0, 9.44, 0, roofDeckMat);
  addLibBox(2.8, 0.65, 1.8, 4.2, 9.52, -1.6, acUnitMat);
  addLibBox(2.2, 0.55, 1.4, -3.5, 9.52, 1.8, acUnitMat);

  // =========================================================================
  // 3. WINDOWS, CLERESTORY FRIEZE, PORTAL, SIGNBOARD & DISPLAY PANELS
  //    Every trim & panel offset clearly outward to guarantee zero Z-fighting.
  // =========================================================================
  const addWindowAssembly = (
    axis: 'x' | 'z',
    wallCoord: number,
    outDir: 1 | -1,
    alongCoord: number,
    bottomY: number,
    winW: number,
    winH: number
  ) => {
    const frameDepth = 0.14;
    const frameCenterOut = wallCoord + outDir * 0.06;
    const paneCenterOut = wallCoord + outDir * 0.085;
    const sillDepth = 0.18;

    if (axis === 'z') {
      // North (-1) or South (+1) facade window
      addLibBox(winW, winH, frameDepth, alongCoord, bottomY, frameCenterOut, brownWoodFrameMat);
      addLibBox(winW - 0.18, winH - 0.18, 0.14, alongCoord, bottomY + 0.09, paneCenterOut, windowPaneMat);
      addLibBox(
        winW + 0.24,
        0.13,
        sillDepth,
        alongCoord,
        bottomY - 0.11,
        wallCoord + outDir * 0.1,
        corniceCreamMat
      );
      addLibBox(
        winW + 0.2,
        0.12,
        0.16,
        alongCoord,
        bottomY + winH,
        wallCoord + outDir * 0.08,
        corniceCreamMat
      );
    } else {
      // West (-1) or East (+1) facade window
      addLibBox(frameDepth, winH, winW, frameCenterOut, bottomY, alongCoord, brownWoodFrameMat);
      addLibBox(0.14, winH - 0.18, winW - 0.18, paneCenterOut, bottomY + 0.09, alongCoord, windowPaneMat);
      addLibBox(
        sillDepth,
        0.13,
        winW + 0.24,
        wallCoord + outDir * 0.1,
        bottomY - 0.11,
        alongCoord,
        corniceCreamMat
      );
      addLibBox(
        0.16,
        0.12,
        winW + 0.2,
        wallCoord + outDir * 0.08,
        bottomY + winH,
        alongCoord,
        corniceCreamMat
      );
    }
  };

  // --- WEST MAIN FACADE (-X, facing Masjid al-Haram) ---
  // Main central entrance portal + flanking pilasters + flat entrance canopy
  addLibBox(0.32, 3.65, 2.75, -halfL - 0.04, 0.18, 0, corniceCreamMat);
  addLibBox(0.38, 3.65, 0.34, -halfL - 0.08, 0.18, -1.32, corniceCreamMat);
  addLibBox(0.38, 3.65, 0.34, -halfL - 0.08, 0.18, 1.32, corniceCreamMat);
  addLibBox(0.18, 3.05, 1.98, -halfL - 0.16, 0.2, 0, doorMat);
  // Entrance threshold step
  addLibBox(0.95, 0.14, 3.3, -halfL - 0.48, 0.0, 0, plinthTrimMat);
  // Projecting flat entrance canopy
  addLibBox(1.18, 0.26, 4.1, -halfL - 0.56, 3.72, 0, corniceCreamMat);

  // Prominent GREEN SIGNBOARD «مكتبة مكة المكرمة» centered directly above main entrance canopy
  const signW = 4.5;
  const signH = 1.24;
  const signFrame = addLibBox(0.24, signH + 0.16, signW + 0.18, -halfL + 0.06, 4.18, 0, corniceCreamMat);
  signFrame.castShadow = false;
  const signPlane = new THREE.Mesh(own(new THREE.PlaneGeometry(signW, signH)), greenSignMat);
  signPlane.rotation.y = -Math.PI / 2;
  signPlane.position.set(-halfL - 0.075, 4.18 + (signH + 0.16) * 0.5, 0);
  libraryGroup.add(signPlane);

  // Blue informational display panels on West ground floor flanking main entrance (matching photo)
  const addInfoBoard = (
    axis: 'x' | 'z',
    wallCoord: number,
    outDir: 1 | -1,
    alongCoord: number,
    bottomY: number,
    boardW: number,
    boardH: number,
    mat: THREE.Material
  ) => {
    if (axis === 'x') {
      addLibBox(0.08, boardH + 0.12, boardW + 0.12, wallCoord + outDir * 0.05, bottomY - 0.06, alongCoord, acUnitMat);
      const p = new THREE.Mesh(own(new THREE.PlaneGeometry(boardW, boardH)), mat);
      p.rotation.y = outDir < 0 ? -Math.PI / 2 : Math.PI / 2;
      p.position.set(wallCoord + outDir * 0.1, bottomY + boardH * 0.5, alongCoord);
      libraryGroup.add(p);
    } else {
      addLibBox(boardW + 0.12, boardH + 0.12, 0.08, alongCoord, bottomY - 0.06, wallCoord + outDir * 0.05, acUnitMat);
      const p = new THREE.Mesh(own(new THREE.PlaneGeometry(boardW, boardH)), mat);
      p.rotation.y = outDir < 0 ? Math.PI : 0;
      p.position.set(alongCoord, bottomY + boardH * 0.5, wallCoord + outDir * 0.1);
      libraryGroup.add(p);
    }
  };
  addInfoBoard('x', -halfL, -1, -4.3, 1.15, 3.25, 1.9, blueBoardMatB);
  addInfoBoard('x', -halfL, -1, 4.3, 1.15, 3.25, 1.9, blueBoardMatA);

  // Dark digital LED ticker strip on right wing floor cornice (exact match to photo!)
  addLibBox(0.18, 0.52, 3.25, -halfL - 0.22, 4.34, 4.3, darkStripMat);

  // Upper West Windows: 2 on left wing + 2 inside central recessed bay + 2 on right wing = 6 bays
  addWindowAssembly('x', -halfL, -1, -5.3, 5.2, 1.38, 2.32);
  addWindowAssembly('x', -halfL, -1, -3.45, 5.2, 1.38, 2.32);
  addWindowAssembly('x', -halfL + recessDepth, -1, -1.15, 5.2, 1.35, 2.25);
  addWindowAssembly('x', -halfL + recessDepth, -1, 1.15, 5.2, 1.35, 2.25);
  addWindowAssembly('x', -halfL, -1, 3.45, 5.2, 1.38, 2.32);
  addWindowAssembly('x', -halfL, -1, 5.3, 5.2, 1.38, 2.32);

  // Corner exterior AC condenser unit on SW ground corner (visible in reference photo!)
  addLibBox(0.42, 0.64, 0.88, -halfL + 0.52, 3.12, halfW + 0.22, acUnitMat);
  addLibBox(0.32, 0.46, 0.14, -halfL + 0.52, 3.2, halfW + 0.62, darkStripMat);

  // --- SOUTH (+Z) & NORTH (-Z) 24m FACADES ---
  const sideWinXs = [-8.8, -4.4, 0.0, 4.4, 8.8];
  const sidePierXs = [-6.6, -2.2, 2.2, 6.6];

  // Upper 5 rhythmic brown-framed windows + upper clerestory vent frieze on South & North walls
  for (let i = 0; i < sideWinXs.length; i++) {
    addWindowAssembly('z', halfW, 1, sideWinXs[i], 5.15, 1.72, 2.35);
    addWindowAssembly('z', -halfW, -1, sideWinXs[i], 5.15, 1.72, 2.35);
  }
  // Clerestory recessed frieze band below cornice (y = 7.95 .. 8.75) with intermediate pilasters
  addLibBox(L - 1.2, 0.72, 0.1, 0, 7.98, halfW + 0.02, clerestoryMat);
  addLibBox(L - 1.2, 0.72, 0.1, 0, 7.98, -halfW - 0.02, clerestoryMat);
  for (let i = 0; i < sidePierXs.length; i++) {
    addLibBox(0.46, 4.4, 0.14, sidePierXs[i], 4.52, halfW + 0.05, upperCreamMat);
    addLibBox(0.46, 4.4, 0.14, sidePierXs[i], 4.52, -halfW - 0.05, upperCreamMat);
  }

  // South ground floor: blue informational board + dark LED strip + 3 rectangular brown windows
  addInfoBoard('z', halfW, 1, -8.3, 1.15, 3.3, 1.9, blueBoardMatB);
  addLibBox(1.9, 0.44, 0.22, -6.2, 3.25, halfW + 0.12, darkStripMat);
  addWindowAssembly('z', halfW, 1, -2.2, 1.35, 1.65, 2.05);
  addWindowAssembly('z', halfW, 1, 3.2, 1.35, 1.65, 2.05);
  addWindowAssembly('z', halfW, 1, 8.4, 1.35, 1.65, 2.05);

  // North ground floor: 5 symmetrical brown-framed windows matching upper bays
  for (let i = 0; i < sideWinXs.length; i++) {
    addWindowAssembly('z', -halfW, -1, sideWinXs[i], 1.35, 1.65, 2.05);
  }

  // --- EAST REAR FACADE (+X, 13m) ---
  [-4.4, -1.5, 1.5, 4.4].forEach((wz) => {
    addWindowAssembly('x', halfL, 1, wz, 5.15, 1.42, 2.3);
  });
  addWindowAssembly('x', halfL, 1, -4.2, 1.35, 1.55, 2.05);
  addWindowAssembly('x', halfL, 1, 4.2, 1.35, 1.55, 2.05);
  addLibBox(0.18, 2.85, 1.55, halfL + 0.08, 0.2, 0, doorMat);

  // =========================================================================
  // 4. LOW REGULATORY PEDESTRIAN BARRIERS AROUND THE LIBRARY (حواجز تنظيمية منخفضة)
  //    Interlocking white/light-grey concrete Jersey barriers with realistic gaps
  //    and a clear entrance opening directly in front of the West main portal.
  // =========================================================================
  const whiteBarrierMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xe9ecef,
      roughness: 0.62,
      metalness: 0.04,
    })
  );
  const greyBarrierMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xbac2c9,
      roughness: 0.64,
      metalness: 0.06,
    })
  );

  const barrierLen = 1.82;
  const barrierGeo = own(createJerseyBarrierGeometry(barrierLen));
  const barrierRingX = halfL + 2.7; // +/- 14.7
  const barrierRingZ = halfW + 2.6; // +/- 9.1

  const whiteBarriers: Array<{ x: number; z: number; rotY: number }> = [];
  const greyBarriers: Array<{ x: number; z: number; rotY: number }> = [];

  const pushBarrierRun = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    rotY: number,
    skipWindowZ?: [number, number]
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    const step = 1.94; // 1.82m unit + 0.12m visual seam gap
    const count = Math.max(1, Math.floor(dist / step));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const bx = x1 + dx * t;
      const bz = z1 + dz * t;
      if (skipWindowZ && bz >= skipWindowZ[0] && bz <= skipWindowZ[1]) {
        continue;
      }
      // Subtle grey corner accent barriers matching the photo's corner transition block
      if ((i === 0 && Math.abs(rotY - Math.PI / 2) < 0.05) || (i === count - 1 && Math.abs(rotY) < 0.05)) {
        greyBarriers.push({ x: bx, z: bz, rotY });
      } else {
        whiteBarriers.push({ x: bx, z: bz, rotY });
      }
    }
  };

  // West front barriers (with central 4.6m opening for visitors entering West portal)
  pushBarrierRun(-barrierRingX, -barrierRingZ, -barrierRingX, barrierRingZ, 0, [-2.3, 2.3]);
  // East rear barriers
  pushBarrierRun(barrierRingX, -barrierRingZ, barrierRingX, barrierRingZ, 0);
  // South barriers (axis along X => rotate barrier Z-length by 90 deg)
  pushBarrierRun(-barrierRingX, barrierRingZ, barrierRingX, barrierRingZ, Math.PI / 2);
  // North barriers
  pushBarrierRun(-barrierRingX, -barrierRingZ, barrierRingX, -barrierRingZ, Math.PI / 2);

  const buildBarrierInst = (
    entries: Array<{ x: number; z: number; rotY: number }>,
    mat: THREE.Material
  ) => {
    if (entries.length === 0) return;
    const inst = new THREE.InstancedMesh(barrierGeo, mat, entries.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < entries.length; i++) {
      dummy.position.set(entries[i].x, 0, entries[i].z);
      dummy.rotation.set(0, entries[i].rotY, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    libraryGroup.add(inst);
  };
  buildBarrierInst(whiteBarriers, whiteBarrierMat);
  buildBarrierInst(greyBarriers, greyBarrierMat);

  // =========================================================================
  // 5. DAY / SUNSET / NIGHT LIGHTING HARMONIZATION
  // =========================================================================
  const applyLighting = (preset: LightingPreset) => {
    if (preset === 'night') {
      upperCreamMat.color.setHex(0xd8c898);
      groundStuccoMat.color.setHex(0xc4c9c2);
      corniceCreamMat.color.setHex(0xdfd3ad);
      windowPaneMat.emissiveIntensity = 0.62;
      greenSignMat.emissiveIntensity = 0.78;
      blueBoardMatA.emissiveIntensity = 0.42;
      blueBoardMatB.emissiveIntensity = 0.42;
      darkStripMat.emissiveIntensity = 0.55;
      lampGlobeMat.emissiveIntensity = 1.65;
    } else if (preset === 'sunset') {
      upperCreamMat.color.setHex(0xf5dc9f);
      groundStuccoMat.color.setHex(0xe0dcd0);
      corniceCreamMat.color.setHex(0xf6e6b8);
      windowPaneMat.emissiveIntensity = 0.28;
      greenSignMat.emissiveIntensity = 0.36;
      blueBoardMatA.emissiveIntensity = 0.22;
      blueBoardMatB.emissiveIntensity = 0.22;
      darkStripMat.emissiveIntensity = 0.28;
      lampGlobeMat.emissiveIntensity = 0.95;
    } else {
      upperCreamMat.color.setHex(0xffffff);
      groundStuccoMat.color.setHex(0xffffff);
      corniceCreamMat.color.setHex(0xf1e4bc);
      windowPaneMat.emissiveIntensity = 0.05;
      greenSignMat.emissiveIntensity = 0.12;
      blueBoardMatA.emissiveIntensity = 0.06;
      blueBoardMatB.emissiveIntensity = 0.06;
      darkStripMat.emissiveIntensity = 0.08;
      lampGlobeMat.emissiveIntensity = 0.25;
    }
  };
  applyLighting(initialPreset);

  return { group: rootGroup, applyLighting };
}
