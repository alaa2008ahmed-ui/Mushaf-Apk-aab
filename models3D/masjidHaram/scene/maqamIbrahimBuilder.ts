import * as THREE from 'three';
import { HARAM_DIMENSIONS } from '../masjidHaram3DData';
import type { HaramSceneContext } from './materialsAndContext';

/**
 * Creates a procedural cool white Thassos marble texture matching the Mataf floor
 * for the octagonal Maqam Ibrahim base.
 */
function createWhiteThassosMarbleTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d')!;

  g.fillStyle = '#f3f6fa';
  g.fillRect(0, 0, size, size);

  // Subtle crystalline marble clouding
  for (let i = 0; i < 48; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    const r = 18 + (i % 5) * 8;
    const grad = g.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, i % 2 === 0 ? 'rgba(222, 230, 240, 0.22)' : 'rgba(255, 255, 255, 0.28)');
    grad.addColorStop(1, 'rgba(243, 246, 250, 0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Delicate cool grey mineral veins
  g.strokeStyle = 'rgba(184, 196, 210, 0.34)';
  g.lineWidth = 1.1;
  for (let v = 0; v < 7; v++) {
    g.beginPath();
    let vx = (v * 41) % size;
    let vy = (v * 29) % size;
    g.moveTo(vx, vy);
    for (let s = 0; s < 5; s++) {
      vx += 32 + ((v + s) % 3) * 14;
      vy += Math.sin(v * 1.7 + s * 1.1) * 18;
      g.lineTo(vx % size, (vy + size) % size);
    }
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Creates a procedural dark emerald green marble texture inlaid with delicate warm gold veins
 * for the inner pedestal supporting the Sacred Stone.
 */
function createGreenMarbleGoldInlayTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d')!;

  const baseGrad = g.createLinearGradient(0, 0, size, size);
  baseGrad.addColorStop(0, '#0f3d2d');
  baseGrad.addColorStop(0.5, '#15503b');
  baseGrad.addColorStop(1, '#0c3325');
  g.fillStyle = baseGrad;
  g.fillRect(0, 0, size, size);

  // Dark serpentine marbling patches
  for (let i = 0; i < 42; i++) {
    const x = (i * 59 + 17) % size;
    const y = (i * 97 + 31) % size;
    const r = 14 + (i % 6) * 7;
    const grad = g.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, i % 3 === 0 ? 'rgba(8, 28, 20, 0.42)' : 'rgba(34, 108, 79, 0.25)');
    grad.addColorStop(1, 'rgba(15, 61, 45, 0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine warm gold mineral veins
  g.strokeStyle = 'rgba(222, 184, 92, 0.62)';
  g.lineWidth = 1.15;
  for (let v = 0; v < 9; v++) {
    g.beginPath();
    let vx = (v * 37) % size;
    let vy = (v * 53) % size;
    g.moveTo(vx, vy);
    for (let s = 0; s < 6; s++) {
      vx += 24 + ((v * 3 + s) % 4) * 11;
      vy += Math.cos(v * 2.1 + s * 1.4) * 16;
      g.lineTo(vx, vy);
    }
    g.stroke();
  }

  // Crisp subtle horizontal gold inlay fillets near borders
  g.fillStyle = 'rgba(232, 198, 108, 0.45)';
  g.fillRect(0, 14, size, 2);
  g.fillRect(0, size - 16, size, 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Creates a procedural grainy sandstone-quartzite texture & bump map for the Sacred Stone.
 */
function createSacredStoneTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cg = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bg = bumpCanvas.getContext('2d')!;

  cg.fillStyle = '#c8b496';
  cg.fillRect(0, 0, size, size);
  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, size, size);

  // Deterministic pseudo-random mineral speckles (earthy ochre, warm beige, weathered grey)
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.8 + rand() * 3.2;
    const tone = rand();
    if (tone < 0.35) {
      cg.fillStyle = 'rgba(138, 118, 92, 0.35)';
      bg.fillStyle = 'rgba(90, 90, 90, 0.4)';
    } else if (tone < 0.7) {
      cg.fillStyle = 'rgba(196, 174, 138, 0.35)';
      bg.fillStyle = 'rgba(165, 165, 165, 0.35)';
    } else {
      cg.fillStyle = 'rgba(116, 108, 96, 0.28)';
      bg.fillStyle = 'rgba(110, 110, 110, 0.32)';
    }
    cg.beginPath();
    cg.arc(x, y, r, 0, Math.PI * 2);
    cg.fill();
    bg.beginPath();
    bg.arc(x, y, r, 0, Math.PI * 2);
    bg.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

/**
 * Builds the sculpturally carved Sacred Stone with two clearly recessed, darkened
 * footprint impressions on its gently sloped upper plateau facing the Kaaba.
 */
function buildSacredStoneGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.21, 4);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const colors = new Float32Array(count * 3);

  const baseColor = new THREE.Color(0xb29a76); // warm earthy brownish-yellow-grey sandstone
  const ridgeColor = new THREE.Color(0xc5b190); // slightly lighter raised weathered stone
  const shadowCreviceColor = new THREE.Color(0x7c6b57); // natural darker mineral crevices
  const printWallColor = new THREE.Color(0x5a4633); // beveled edge around footprints
  const printBottomColor = new THREE.Color(0x2d2116); // deep recessed footprint impressions
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;

    // Shape into an authentic squared-off irregular rock block (~0.36 x 0.39 x 0.33)
    const rockNoise =
      Math.sin(nx * 5.2 + nz * 3.7) * 0.012 +
      Math.cos(ny * 6.4 - nx * 4.1) * 0.01 +
      Math.sin((nx + ny + nz) * 9.0) * 0.005;

    x *= 0.92;
    z *= 0.86;
    y *= 1.04;

    // Gently flatten bottom inside the mounting cradle
    if (y < -0.14) {
      y = -0.14 + (y + 0.14) * 0.35;
    }

    // Gentle plateau on top tilted slightly toward East (+X) so viewers clearly see both footprints
    const plateauTiltY = 0.15 - x * 0.24;
    if (y > plateauTiltY - 0.05) {
      const excess = Math.max(0, y - (plateauTiltY - 0.05));
      y = plateauTiltY - 0.05 + excess * 0.22;
    }

    // Apply organic stone surface displacement away from the smooth upper footprint zones
    x += nx * rockNoise;
    z += nz * rockNoise;
    y += ny * rockNoise * 0.7;

    // Two sculpted recessed footprints on the upper surface:
    // Oriented along X (toes toward Kaaba at -X, heel at +X), spaced symmetrically along Z.
    let printDepthFactor = 0;
    let rimFactor = 0;
    if (y > 0.05) {
      const footprintOffsets = [-0.056, 0.056];
      for (let f = 0; f < footprintOffsets.length; f++) {
        const fz = footprintOffsets[f];
        // Slight anatomical pinch at arch + wider ball/heel
        const archRatio = THREE.MathUtils.clamp((x + 0.095) / 0.19, 0, 1);
        const rx = x / 0.092;
        const widthAtX = 0.036 + 0.006 * Math.cos((archRatio - 0.5) * Math.PI * 2);
        const rz = (z - fz) / widthAtX;
        const d2 = rx * rx + rz * rz;
        if (d2 < 1.0) {
          const depth = Math.pow(1.0 - d2, 0.85);
          printDepthFactor = Math.max(printDepthFactor, depth);
        } else if (d2 < 1.55) {
          const rim = Math.sin(((d2 - 1.0) / 0.55) * Math.PI);
          rimFactor = Math.max(rimFactor, rim * 0.55);
        }
      }
    }

    if (printDepthFactor > 0) {
      y -= printDepthFactor * 0.052;
    } else if (rimFactor > 0) {
      y += rimFactor * 0.009;
    }

    pos.setXYZ(i, x, y, z);

    // Vertex color shading for rich contrast inside the crystal glass
    tmpColor.copy(baseColor);
    if (rockNoise > 0.005) {
      tmpColor.lerp(ridgeColor, THREE.MathUtils.clamp((rockNoise - 0.005) * 40, 0, 0.65));
    } else if (rockNoise < -0.004) {
      tmpColor.lerp(shadowCreviceColor, THREE.MathUtils.clamp((-rockNoise - 0.004) * 35, 0, 0.75));
    }

    if (rimFactor > 0) {
      tmpColor.lerp(ridgeColor, rimFactor * 0.45);
    }
    if (printDepthFactor > 0) {
      if (printDepthFactor < 0.35) {
        tmpColor.lerp(printWallColor, printDepthFactor / 0.35);
      } else {
        tmpColor.copy(printWallColor).lerp(printBottomColor, (printDepthFactor - 0.35) / 0.65);
      }
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an octagonal collar/band mesh with a clean octagonal cutout using ExtrudeGeometry
 * so all corners align accurately to angles `i * PI/4 + PI/8`.
 */
function createOctagonalRingGeometry(
  outerRadius: number,
  innerRadius: number,
  height: number,
  bevelSize = 0.004
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = i * (Math.PI / 4) + Math.PI / 8;
    const x = Math.cos(a) * outerRadius;
    const y = Math.sin(a) * outerRadius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const hole = new THREE.Path();
  for (let i = 7; i >= 0; i--) {
    const a = i * (Math.PI / 4) + Math.PI / 8;
    const x = Math.cos(a) * innerRadius;
    const y = Math.sin(a) * innerRadius;
    if (i === 7) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Helper to place a slim golden brass strut between two 3D points inside an octagonal bay group.
 */
function addBrassBar(
  parent: THREE.Group,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  radius: number,
  unitCylGeo: THREE.CylinderGeometry,
  mat: THREE.Material
): void {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  if (len < 1e-4) return;
  const bar = new THREE.Mesh(unitCylGeo, mat);
  bar.position.copy(p1).addScaledVector(dir, 0.5);
  bar.scale.set(radius, len, radius);
  bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(bar);
}

/**
 * Builds a single open Islamic golden brass mashrabiya bay centered at local origin
 * (facing +Z, width = `baySpan`). Keeps the central sightline (`y = 0.56..1.54`) open
 * so the Sacred Stone and footprints inside remain crystal clear from every angle.
 */
function buildOpenMashrabiyaBay(
  baySpan: number,
  unitCylGeo: THREE.CylinderGeometry,
  ornateGoldMat: THREE.Material,
  finialKnobGeo: THREE.SphereGeometry
): THREE.Group {
  const bay = new THREE.Group();
  const halfW = baySpan * 0.5 - 0.032; // Clear of the corner pillars
  const barR = 0.0052;
  const heavyR = 0.0072;

  // 1. Lower pierced geometric balustrade (y = 0.34 .. 0.56) — below Sacred Stone height
  addBrassBar(bay, new THREE.Vector3(-halfW, 0.345, 0), new THREE.Vector3(halfW, 0.345, 0), heavyR, unitCylGeo, ornateGoldMat);
  addBrassBar(bay, new THREE.Vector3(-halfW, 0.56, 0), new THREE.Vector3(halfW, 0.56, 0), heavyR, unitCylGeo, ornateGoldMat);

  const diamondCount = 3;
  const stepW = (halfW * 2) / diamondCount;
  for (let d = 0; d < diamondCount; d++) {
    const xL = -halfW + d * stepW;
    const xM = xL + stepW * 0.5;
    const xR = xL + stepW;
    addBrassBar(bay, new THREE.Vector3(xL, 0.452, 0), new THREE.Vector3(xM, 0.555, 0), barR, unitCylGeo, ornateGoldMat);
    addBrassBar(bay, new THREE.Vector3(xM, 0.555, 0), new THREE.Vector3(xR, 0.452, 0), barR, unitCylGeo, ornateGoldMat);
    addBrassBar(bay, new THREE.Vector3(xR, 0.452, 0), new THREE.Vector3(xM, 0.35, 0), barR, unitCylGeo, ornateGoldMat);
    addBrassBar(bay, new THREE.Vector3(xM, 0.35, 0), new THREE.Vector3(xL, 0.452, 0), barR, unitCylGeo, ornateGoldMat);
  }

  // 2. Slim vertical side filigree borders flanking the crystal window (leaving central 76% open!)
  const innerWindowX = halfW * 0.76;
  [-1, 1].forEach((side) => {
    const xOuter = side * (halfW - 0.004);
    const xInner = side * innerWindowX;
    addBrassBar(bay, new THREE.Vector3(xInner, 0.56, 0), new THREE.Vector3(xInner, 1.56, 0), barR, unitCylGeo, ornateGoldMat);

    // Delicate side diamond lace along the narrow outer edge
    const segs = 6;
    const segH = (1.56 - 0.56) / segs;
    for (let s = 0; s < segs; s++) {
      const y0 = 0.56 + s * segH;
      const yMid = y0 + segH * 0.5;
      const y1 = y0 + segH;
      addBrassBar(bay, new THREE.Vector3(xOuter, y0, 0), new THREE.Vector3(xInner, yMid, 0), barR * 0.82, unitCylGeo, ornateGoldMat);
      addBrassBar(bay, new THREE.Vector3(xInner, yMid, 0), new THREE.Vector3(xOuter, y1, 0), barR * 0.82, unitCylGeo, ornateGoldMat);
    }
  });

  // 3. Upper Islamic pointed trefoil arch spandrel (y = 1.54 .. 1.91) — above Sacred Stone
  addBrassBar(bay, new THREE.Vector3(-halfW, 1.90, 0), new THREE.Vector3(halfW, 1.90, 0), heavyR, unitCylGeo, ornateGoldMat);

  const archSteps = 6;
  const archPtsL: THREE.Vector3[] = [];
  const archPtsR: THREE.Vector3[] = [];
  for (let i = 0; i <= archSteps; i++) {
    const t = i / archSteps;
    // Pointed ogee curve from springline (innerWindowX, 1.54) to apex (0, 1.845)
    const lx = THREE.MathUtils.lerp(-innerWindowX, 0, t);
    const rx = THREE.MathUtils.lerp(innerWindowX, 0, t);
    const curveY = 1.54 + Math.pow(Math.sin(t * Math.PI * 0.5), 0.72) * 0.305 + Math.sin(t * Math.PI * 2) * 0.014;
    archPtsL.push(new THREE.Vector3(lx, curveY, 0));
    archPtsR.push(new THREE.Vector3(rx, curveY, 0));
  }
  for (let i = 0; i < archSteps; i++) {
    addBrassBar(bay, archPtsL[i], archPtsL[i + 1], heavyR * 0.9, unitCylGeo, ornateGoldMat);
    addBrassBar(bay, archPtsR[i], archPtsR[i + 1], heavyR * 0.9, unitCylGeo, ornateGoldMat);
    // Vertical filigree spandrel struts between pointed arch and top rail
    if (i > 0 && i < archSteps) {
      addBrassBar(bay, archPtsL[i], new THREE.Vector3(archPtsL[i].x, 1.90, 0), barR * 0.85, unitCylGeo, ornateGoldMat);
      addBrassBar(bay, archPtsR[i], new THREE.Vector3(archPtsR[i].x, 1.90, 0), barR * 0.85, unitCylGeo, ornateGoldMat);
    }
  }
  // Tiny delicate brass pendant drop at arch apex
  addBrassBar(bay, new THREE.Vector3(0, 1.845, 0), new THREE.Vector3(0, 1.90, 0), barR, unitCylGeo, ornateGoldMat);
  const drop = new THREE.Mesh(finialKnobGeo, ornateGoldMat);
  drop.position.set(0, 1.825, 0);
  drop.scale.set(0.75, 1.15, 0.75);
  bay.add(drop);

  return bay;
}

/**
 * Builds the extruded 3D Islamic Crescent Moon finial (`هلال`) crowning the Maqam dome.
 */
function createCrescentShape(): THREE.Shape {
  const shape = new THREE.Shape();
  const outerR = 0.098;
  const innerR = 0.080;
  // Offset inner cutout center upward-right so horns point symmetrically up-right (~25 deg)
  const ox = 0.032;
  const oy = 0.022;

  // Compute intersection angles between outer circle (0,0,outerR) and inner circle (ox,oy,innerR)
  const d = Math.hypot(ox, oy);
  const baseAngle = Math.atan2(oy, ox);
  const cosAlpha = THREE.MathUtils.clamp((outerR * outerR + d * d - innerR * innerR) / (2 * outerR * d), -1, 1);
  const alpha = Math.acos(cosAlpha);

  const startOuter = baseAngle + alpha;
  const endOuter = baseAngle - alpha + Math.PI * 2;
  shape.absarc(0, 0, outerR, startOuter, endOuter, false);

  // Inner arc returns along the concave face from end tip back to start tip
  const pEndX = Math.cos(endOuter) * outerR;
  const pEndY = Math.sin(endOuter) * outerR;
  const pStartX = Math.cos(startOuter) * outerR;
  const pStartY = Math.sin(startOuter) * outerR;
  const innerStart = Math.atan2(pEndY - oy, pEndX - ox);
  const innerEnd = Math.atan2(pStartY - oy, pStartX - ox);

  shape.absarc(ox, oy, innerR, innerStart, innerEnd, true);
  shape.closePath();
  return shape;
}

/**
 * Rebuilds Maqam Ibrahim (`مقام إبراهيم عليه السلام`) from scratch with exact
 * real-world architectural anatomy and spatial placement opposite Bab al-Kaaba.
 */
export function buildMaqamIbrahimModel(ctx: HaramSceneContext): THREE.Group {
  const { root, track, maxAniso, isSoftwareGl, mats } = ctx;

  const maqamGroup = new THREE.Group();
  maqamGroup.name = 'MaqamIbrahimMonument';
  // Seated directly on the Mataf floor surface (y = 0.05) opposite Bab al-Kaaba
  maqamGroup.position.set(HARAM_DIMENSIONS.maqamX, 0.05, HARAM_DIMENSIONS.maqamZ);
  root.add(maqamGroup);

  // Materials
  const whiteMarbleTex = track(createWhiteThassosMarbleTexture(maxAniso));
  const maqamMarbleMat = track(
    new THREE.MeshStandardMaterial({
      map: whiteMarbleTex,
      color: 0xf7f9fc,
      roughness: 0.22,
      metalness: 0.03,
      envMapIntensity: 0.85,
    })
  );

  const greenMarbleTex = track(createGreenMarbleGoldInlayTexture(maxAniso));
  const maqamGreenMarbleMat = track(
    new THREE.MeshStandardMaterial({
      map: greenMarbleTex,
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.08,
      envMapIntensity: 0.9,
    })
  );

  const stoneTextures = createSacredStoneTextures(maxAniso);
  track(stoneTextures.map);
  track(stoneTextures.bumpMap);
  const sacredStoneMat = track(
    new THREE.MeshStandardMaterial({
      map: stoneTextures.map,
      bumpMap: stoneTextures.bumpMap,
      bumpScale: 0.014,
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.04,
      emissive: 0x1e170f,
      emissiveIntensity: 0.22,
    })
  );

  const polishedGoldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1c24e,
      metalness: 0.94,
      roughness: 0.14,
      envMapIntensity: 1.35,
    })
  );

  const domeGoldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf6c957,
      metalness: 0.96,
      roughness: 0.09,
      envMapIntensity: 1.45,
    })
  );

  const recessedBronzeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b2c1a,
      metalness: 0.72,
      roughness: 0.42,
      envMapIntensity: 0.7,
    })
  );

  const crystalGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4fbff,
      roughness: 0.08,
      metalness: 0.08,
      transparent: true,
      opacity: 0.35,
      envMapIntensity: 1.15,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  // =========================================================================
  // 1. OCTAGONAL WHITE MARBLE BASE & ORNATE GOLDEN BRASS COLLAR
  // =========================================================================
  const OCT_ROT = Math.PI / 8;

  // Low single octagonal white marble step matching the cool Mataf floor
  const marbleStepMain = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.90, 0.93, 0.155, 8)),
    maqamMarbleMat
  );
  marbleStepMain.rotation.y = OCT_ROT;
  marbleStepMain.position.y = 0.0775;
  maqamGroup.add(marbleStepMain);

  // Chamfered top marble plinth edge (top surface at y = 0.20)
  const marbleStepTop = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.845, 0.885, 0.045, 8)),
    maqamMarbleMat
  );
  marbleStepTop.rotation.y = OCT_ROT;
  marbleStepTop.position.y = 0.1775;
  maqamGroup.add(marbleStepTop);

  // Low ornate golden brass collar/rim encircling the octagonal platform edge
  const brassCurbGeo = track(createOctagonalRingGeometry(0.715, 0.615, 0.085, 0.005));
  const brassCurb = new THREE.Mesh(brassCurbGeo, polishedGoldMat);
  brassCurb.position.y = 0.205;
  maqamGroup.add(brassCurb);

  const brassCurbUpperBead = new THREE.Mesh(
    track(createOctagonalRingGeometry(0.685, 0.625, 0.028, 0.004)),
    polishedGoldMat
  );
  brassCurbUpperBead.position.y = 0.295;
  maqamGroup.add(brassCurbUpperBead);

  // =========================================================================
  // 2. INNER GREEN MARBLE PEDESTAL & SACRED STONE WITH FOOTPRINTS
  // =========================================================================
  const innerChamber = new THREE.Group();
  innerChamber.name = 'MaqamInnerSanctuary';
  maqamGroup.add(innerChamber);

  // Octagonal dark green marble plinth base (y = 0.20 .. 0.34)
  const greenBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.285, 0.315, 0.14, 8)),
    maqamGreenMarbleMat
  );
  greenBase.rotation.y = OCT_ROT;
  greenBase.position.y = 0.27;
  greenBase.renderOrder = 1;
  innerChamber.add(greenBase);

  const greenBaseGoldTrim = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.292, 0.292, 0.018, 8)),
    polishedGoldMat
  );
  greenBaseGoldTrim.rotation.y = OCT_ROT;
  greenBaseGoldTrim.position.y = 0.345;
  greenBaseGoldTrim.renderOrder = 1;
  innerChamber.add(greenBaseGoldTrim);

  // Tapered octagonal dark green marble pedestal column (y = 0.35 .. 0.85)
  const greenColumn = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.215, 0.245, 0.50, 8)),
    maqamGreenMarbleMat
  );
  greenColumn.rotation.y = OCT_ROT;
  greenColumn.position.y = 0.60;
  greenColumn.renderOrder = 1;
  innerChamber.add(greenColumn);

  // Gold inlay ribs along the 8 octagonal ridges of the green marble column
  const inlayRibGeo = track(new THREE.BoxGeometry(0.011, 0.49, 0.011));
  for (let i = 0; i < 8; i++) {
    const a = i * (Math.PI / 4) + OCT_ROT;
    const rib = new THREE.Mesh(inlayRibGeo, polishedGoldMat);
    rib.position.set(Math.cos(a) * 0.228, 0.60, Math.sin(a) * 0.228);
    rib.rotation.y = -a;
    rib.rotation.z = 0.055; // Slight tilt matching tapered column
    rib.renderOrder = 1;
    innerChamber.add(rib);
  }

  // Mid & upper golden collar bands on green pedestal
  const midGoldBand = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.238, 0.238, 0.022, 8)),
    polishedGoldMat
  );
  midGoldBand.rotation.y = OCT_ROT;
  midGoldBand.position.y = 0.60;
  midGoldBand.renderOrder = 1;
  innerChamber.add(midGoldBand);

  const topGreenCradle = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.262, 0.218, 0.095, 8)),
    maqamGreenMarbleMat
  );
  topGreenCradle.rotation.y = OCT_ROT;
  topGreenCradle.position.y = 0.895;
  topGreenCradle.renderOrder = 1;
  innerChamber.add(topGreenCradle);

  // Ornate gilded bezel collar holding the Sacred Stone
  const stoneBezel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.258, 0.268, 0.042, 16)),
    polishedGoldMat
  );
  stoneBezel.position.y = 0.955;
  stoneBezel.renderOrder = 1;
  innerChamber.add(stoneBezel);

  const stoneBezelRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.242, 0.016, 10, 28)),
    polishedGoldMat
  );
  stoneBezelRing.rotation.x = Math.PI / 2;
  stoneBezelRing.position.y = 0.976;
  stoneBezelRing.renderOrder = 1;
  innerChamber.add(stoneBezelRing);

  // Sacred Stone with sculpted recessed footprints of Prophet Ibrahim (AS)
  const sacredStoneGeo = track(buildSacredStoneGeometry());
  const sacredStone = new THREE.Mesh(sacredStoneGeo, sacredStoneMat);
  sacredStone.position.y = 1.145;
  sacredStone.renderOrder = 1;
  innerChamber.add(sacredStone);

  // =========================================================================
  // 3. TRANSPARENT CRYSTAL GLASS ENCLOSURE (360-DEGREE VISIBILITY)
  // =========================================================================
  const glassRadius = 0.485;
  const glassHeight = 1.62;
  const glassBottomY = 0.325;

  const crystalWall = new THREE.Mesh(
    track(new THREE.CylinderGeometry(glassRadius, glassRadius, glassHeight, 36, 1, true)),
    crystalGlassMat
  );
  crystalWall.position.y = glassBottomY + glassHeight * 0.5;
  crystalWall.renderOrder = 4;
  maqamGroup.add(crystalWall);

  // Subtle curved crystal cap inside the upper frame
  const crystalCap = new THREE.Mesh(
    track(new THREE.SphereGeometry(glassRadius, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.42)),
    crystalGlassMat
  );
  crystalCap.scale.set(1, 0.36, 1);
  crystalCap.position.y = glassBottomY + glassHeight - 0.03;
  crystalCap.renderOrder = 4;
  maqamGroup.add(crystalCap);

  // Delicate gold trim rings anchoring bottom & top of crystal glass
  const glassSealGeo = track(new THREE.TorusGeometry(glassRadius, 0.013, 8, 40));
  const bottomGlassSeal = new THREE.Mesh(glassSealGeo, polishedGoldMat);
  bottomGlassSeal.rotation.x = Math.PI / 2;
  bottomGlassSeal.position.y = glassBottomY;
  maqamGroup.add(bottomGlassSeal);

  const topGlassSeal = new THREE.Mesh(glassSealGeo, polishedGoldMat);
  topGlassSeal.rotation.x = Math.PI / 2;
  topGlassSeal.position.y = glassBottomY + glassHeight;
  maqamGroup.add(topGlassSeal);

  // =========================================================================
  // 4. EIGHT SLENDER GOLDEN PILLARS & DELICATE OPEN BRASS MASHRABIYA
  // =========================================================================
  const pillarRadius = 0.615;
  const pillarPlinthGeo = track(new THREE.CylinderGeometry(0.044, 0.052, 0.12, 8));
  const pillarBaseTorusGeo = track(new THREE.TorusGeometry(0.034, 0.01, 8, 16));
  const pillarShaftGeo = track(new THREE.CylinderGeometry(0.023, 0.025, 1.50, 14));
  const pillarRingGeo = track(new THREE.TorusGeometry(0.028, 0.007, 8, 16));
  const pillarCapitalLowerGeo = track(new THREE.CylinderGeometry(0.042, 0.025, 0.065, 8));
  const pillarCapitalAbacusGeo = track(new THREE.CylinderGeometry(0.052, 0.045, 0.035, 8));

  for (let i = 0; i < 8; i++) {
    const angle = i * (Math.PI / 4) + OCT_ROT;
    const px = Math.cos(angle) * pillarRadius;
    const pz = Math.sin(angle) * pillarRadius;

    const pillar = new THREE.Group();
    pillar.position.set(px, 0, pz);
    pillar.rotation.y = -angle;

    const pPlinth = new THREE.Mesh(pillarPlinthGeo, polishedGoldMat);
    pPlinth.position.y = 0.265;

    const pTorus = new THREE.Mesh(pillarBaseTorusGeo, polishedGoldMat);
    pTorus.rotation.x = Math.PI / 2;
    pTorus.position.y = 0.332;

    const pShaft = new THREE.Mesh(pillarShaftGeo, polishedGoldMat);
    pShaft.position.y = 1.09;

    const pMidRing = new THREE.Mesh(pillarRingGeo, polishedGoldMat);
    pMidRing.rotation.x = Math.PI / 2;
    pMidRing.position.y = 1.12;

    const pNeckRing = new THREE.Mesh(pillarRingGeo, polishedGoldMat);
    pNeckRing.rotation.x = Math.PI / 2;
    pNeckRing.position.y = 1.85;

    const pCapLower = new THREE.Mesh(pillarCapitalLowerGeo, polishedGoldMat);
    pCapLower.position.y = 1.89;

    const pCapTop = new THREE.Mesh(pillarCapitalAbacusGeo, polishedGoldMat);
    pCapTop.position.y = 1.94;

    pillar.add(pPlinth, pTorus, pShaft, pMidRing, pNeckRing, pCapLower, pCapTop);
    maqamGroup.add(pillar);
  }

  // Open Islamic brass filigree / mashrabiya panels centered on all 8 octagonal faces
  const bayApothem = pillarRadius * Math.cos(Math.PI / 8); // ~0.5682
  const baySpan = 2 * pillarRadius * Math.sin(Math.PI / 8); // ~0.4707
  const unitCylGeo = track(new THREE.CylinderGeometry(1, 1, 1, 8));
  const finialKnobGeo = track(new THREE.SphereGeometry(0.015, 10, 8));

  for (let i = 0; i < 8; i++) {
    const faceAngle = i * (Math.PI / 4);
    const bay = buildOpenMashrabiyaBay(baySpan, unitCylGeo, mats.goldMat, finialKnobGeo);
    bay.position.set(Math.cos(faceAngle) * bayApothem, 0, Math.sin(faceAngle) * bayApothem);
    // Align bay's local +Z normal outward along faceAngle
    bay.rotation.y = Math.PI / 2 - faceAngle;
    maqamGroup.add(bay);
  }

  // =========================================================================
  // 5. PROPORTIONAL PIERCED OCTAGONAL NECK, SMOOTH DOME & CRESCENT FINIAL
  // =========================================================================
  // Architrave cornice sitting flush on the 8 capitals (R = 0.615 — never wider than pillars)
  const upperArchitrave = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.615, 0.625, 0.068, 8)),
    polishedGoldMat
  );
  upperArchitrave.rotation.y = OCT_ROT;
  upperArchitrave.position.y = 1.992;
  maqamGroup.add(upperArchitrave);

  const architraveStep = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.59, 0.61, 0.032, 8)),
    polishedGoldMat
  );
  architraveStep.rotation.y = OCT_ROT;
  architraveStep.position.y = 2.042;
  maqamGroup.add(architraveStep);

  // Ornate pierced octagonal drum/neck (R = 0.585 — flush with pillar line, zero overhang!)
  const neckBottomY = 2.058;
  const neckHeight = 0.22;

  // Recessed dark bronze octagonal inner wall creates deep relief behind pierced golden arches
  const neckInnerCore = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.515, 0.515, neckHeight - 0.01, 8)),
    recessedBronzeMat
  );
  neckInnerCore.rotation.y = OCT_ROT;
  neckInnerCore.position.y = neckBottomY + neckHeight * 0.5;
  maqamGroup.add(neckInnerCore);

  // Bottom and top octagonal neck molding rings
  const neckBandGeo = track(createOctagonalRingGeometry(0.59, 0.515, 0.022, 0.003));
  const neckBotBand = new THREE.Mesh(neckBandGeo, polishedGoldMat);
  neckBotBand.position.y = neckBottomY;
  maqamGroup.add(neckBotBand);

  const neckTopBand = new THREE.Mesh(neckBandGeo, polishedGoldMat);
  neckTopBand.position.y = neckBottomY + neckHeight - 0.022;
  maqamGroup.add(neckTopBand);

  // Pierced arcade filigree along each of the 8 faces of the octagonal neck
  const neckRadius = 0.585;
  const neckApothem = neckRadius * Math.cos(Math.PI / 8); // ~0.5405
  const neckSpan = 2 * neckRadius * Math.sin(Math.PI / 8); // ~0.4478
  const neckCornerPilasterGeo = track(new THREE.CylinderGeometry(0.016, 0.016, neckHeight, 8));

  for (let i = 0; i < 8; i++) {
    const cornerAngle = i * (Math.PI / 4) + OCT_ROT;
    const pilaster = new THREE.Mesh(neckCornerPilasterGeo, polishedGoldMat);
    pilaster.position.set(
      Math.cos(cornerAngle) * (neckRadius - 0.012),
      neckBottomY + neckHeight * 0.5,
      Math.sin(cornerAngle) * (neckRadius - 0.012)
    );
    maqamGroup.add(pilaster);

    const faceAngle = i * (Math.PI / 4);
    const neckBay = new THREE.Group();
    neckBay.position.set(Math.cos(faceAngle) * neckApothem, neckBottomY, Math.sin(faceAngle) * neckApothem);
    neckBay.rotation.y = Math.PI / 2 - faceAngle;

    // 2 arched pierced window colonnettes + pointed arch ribs per octagonal neck face (16 total)
    const winW = neckSpan * 0.42;
    [-winW * 0.55, winW * 0.55].forEach((cx) => {
      const halfArch = winW * 0.42;
      addBrassBar(neckBay, new THREE.Vector3(cx - halfArch, 0.02, 0), new THREE.Vector3(cx - halfArch, 0.13, 0), 0.006, unitCylGeo, mats.goldMat);
      addBrassBar(neckBay, new THREE.Vector3(cx + halfArch, 0.02, 0), new THREE.Vector3(cx + halfArch, 0.13, 0), 0.006, unitCylGeo, mats.goldMat);
      addBrassBar(neckBay, new THREE.Vector3(cx - halfArch, 0.13, 0), new THREE.Vector3(cx, 0.185, 0), 0.0065, unitCylGeo, mats.goldMat);
      addBrassBar(neckBay, new THREE.Vector3(cx, 0.185, 0), new THREE.Vector3(cx + halfArch, 0.13, 0), 0.0065, unitCylGeo, mats.goldMat);
    });
    // Central divider colonnette between the 2 pierced openings
    addBrassBar(neckBay, new THREE.Vector3(0, 0.02, 0), new THREE.Vector3(0, 0.195, 0), 0.0065, unitCylGeo, mats.goldMat);
    maqamGroup.add(neckBay);
  }

  // Transition octagonal cornice atop neck (y = 2.278 .. 2.332)
  const domeDrumCap = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.535, 0.585, 0.054, 8)),
    polishedGoldMat
  );
  domeDrumCap.rotation.y = OCT_ROT;
  domeDrumCap.position.y = 2.305;
  maqamGroup.add(domeDrumCap);

  // Smooth shiny golden dome (base radius 0.522 <= octagonal neck width — well-proportioned, never bulbous)
  const domeBaseY = 2.332;
  const domeHeight = 0.575;
  const domeBaseR = 0.522;
  const domeProfile: THREE.Vector2[] = [];
  const profileSteps = 22;
  for (let i = 0; i <= profileSteps; i++) {
    const t = i / profileSteps;
    // Graceful classic Islamic dome profile: slight vertical spring then smooth rounded crown
    const theta = t * (Math.PI * 0.5);
    const r = domeBaseR * Math.pow(Math.cos(theta), 0.86);
    const y = domeHeight * Math.pow(Math.sin(theta), 0.94);
    domeProfile.push(new THREE.Vector2(Math.max(0, r), y));
  }
  const domeGeo = track(new THREE.LatheGeometry(domeProfile, 40));
  const goldenDome = new THREE.Mesh(domeGeo, domeGoldMat);
  goldenDome.position.y = domeBaseY;
  maqamGroup.add(goldenDome);

  // Delicate circular gold collar molding at dome springing line
  const domeSpringRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(domeBaseR, 0.015, 10, 40)),
    polishedGoldMat
  );
  domeSpringRing.rotation.x = Math.PI / 2;
  domeSpringRing.position.y = domeBaseY + 0.005;
  maqamGroup.add(domeSpringRing);

  // Crowned Islamic Crescent Finial (`هلال ذهبي`)
  const finialBaseY = domeBaseY + domeHeight;
  const finialGroup = new THREE.Group();
  finialGroup.position.y = finialBaseY;
  maqamGroup.add(finialGroup);

  const finialCollar = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.032, 0.068, 0.045, 16)),
    domeGoldMat
  );
  finialCollar.position.y = 0.012;
  finialGroup.add(finialCollar);

  const finialRod = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.012, 0.015, 0.25, 12)),
    domeGoldMat
  );
  finialRod.position.y = 0.14;
  finialGroup.add(finialRod);

  const lowerOrb = new THREE.Mesh(track(new THREE.SphereGeometry(0.048, 16, 12)), domeGoldMat);
  lowerOrb.position.y = 0.085;
  finialGroup.add(lowerOrb);

  const upperOrb = new THREE.Mesh(track(new THREE.SphereGeometry(0.032, 16, 12)), domeGoldMat);
  upperOrb.position.y = 0.185;
  finialGroup.add(upperOrb);

  const crescentGeo = track(
    new THREE.ExtrudeGeometry(createCrescentShape(), {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 2,
    })
  );
  crescentGeo.center();
  const crescentMesh = new THREE.Mesh(crescentGeo, domeGoldMat);
  crescentMesh.position.y = 0.315;
  // Angle slightly so the crescent silhouette reads prominently from both cardinal & diagonal views
  crescentMesh.rotation.y = Math.PI / 5;
  finialGroup.add(crescentMesh);

  return maqamGroup;
}
