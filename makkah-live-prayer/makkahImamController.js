import * as THREE from 'three';
import { HARAM_DIMENSIONS } from '../models3D/masjidHaram/masjidHaram3DData';
import {
  createHeroCharacterRig,
  mergeSculptedParts,
} from '../models3D/shared/characters/haramCharacters3D';
import {
  computeUnifiedHeroPrayerJoints,
  createEmptyHeroPrayerJoints,
  createEmptySalahPose,
} from '../models3D/shared/crowdAndPrayer/unifiedPrayerSystem';

// Exact Eastern Mataf Sanctuary Coordinates:
// Bab al-Kaaba (East wall) at x = +3.10, z = -0.95
// Maqam Ibrahim at x = 9.35, z = -0.95 (octagonal base radius = 0.93 -> East edge x = 10.28)
export const KAABA_DOOR_TARGET = Object.freeze({
  x: HARAM_DIMENSIONS.kaabaWidth * 0.5,
  z: HARAM_DIMENSIONS.maqamZ,
});

export const IMAM_STAND_POSITION = Object.freeze({
  x: 11.08,
  z: HARAM_DIMENSIONS.maqamZ,
});

export const IMAM_POSITION = Object.freeze({
  x: 12.10,
  z: HARAM_DIMENSIONS.maqamZ,
});

const IMAM_ENTRY_START_X = 24.5;
const IMAM_EXIT_END_X = 43.5;
const IMAM_QIBLAH_YAW = Math.atan2(
  KAABA_DOOR_TARGET.x - IMAM_POSITION.x,
  KAABA_DOOR_TARGET.z - IMAM_POSITION.z
);
const IMAM_EXIT_YAW = Math.PI * 0.5;

const _imamPose = createEmptySalahPose();
const _imamJoints = createEmptyHeroPrayerJoints();
const _imamHeroOpts = { isFemale: false, isChild: false, breathe: 0 };

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeInOutSmooth(t) {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
}

function lerpShortestYaw(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/**
 * Generates a delicate metallic Gold Zari embroidery weave CanvasTexture
 * for the Saudi Bisht lapels, shoulder yoke, and wide sleeve borders.
 */
function createGoldZariTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  if (!g) return null;

  g.fillStyle = '#c89628';
  g.fillRect(0, 0, 128, 128);

  // Braided metallic thread shimmer bands
  for (let y = 0; y < 128; y += 8) {
    g.fillStyle = y % 16 === 0 ? '#f6d878' : '#b27f18';
    g.fillRect(0, y, 128, 4);
  }

  // Geometric diamond filigree Zari motif
  g.strokeStyle = '#fff0b2';
  g.lineWidth = 2;
  for (let y = 0; y < 128; y += 16) {
    for (let x = 0; x < 128; x += 16) {
      g.beginPath();
      g.moveTo(x + 8, y + 1);
      g.lineTo(x + 15, y + 8);
      g.lineTo(x + 8, y + 15);
      g.lineTo(x + 1, y + 8);
      g.closePath();
      g.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an illuminated open Mushaf al-Sharif double-page parchment CanvasTexture.
 */
function createOpenMushafTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const g = canvas.getContext('2d');
  if (!g) return null;

  g.fillStyle = '#f8f0dc';
  g.fillRect(0, 0, 256, 192);

  // Illuminated gold outer & middle page frames
  g.strokeStyle = '#c6932b';
  g.lineWidth = 4;
  g.strokeRect(10, 10, 110, 172);
  g.strokeRect(136, 10, 110, 172);

  g.strokeStyle = '#1b5e3b';
  g.lineWidth = 1.5;
  g.strokeRect(16, 16, 98, 160);
  g.strokeRect(142, 16, 98, 160);

  // Subtle calligraphic script lines on both open pages
  g.fillStyle = '#261e16';
  for (let row = 0; row < 13; row++) {
    const y = 30 + row * 11;
    const inset = row === 0 ? 18 : 0;
    g.fillRect(24 + inset, y, 82 - inset * 2, 2.5);
    g.fillRect(150 + inset, y, 82 - inset * 2, 2.5);
  }

  // Center spine crease shadow
  const grad = g.createLinearGradient(118, 0, 138, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.5, 'rgba(40,25,10,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(118, 0, 20, 192);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Applies the identical 7-bone SkinnedMesh garment weights used by HeroCharacterRig's Saudi Thobe
 * so the Bisht & Gold Zari trim deform smoothly during Ruku, Sujood, Sitting, and Walking.
 */
function applyBishtGarmentSkinAttributes(geo) {
  const posAttr = geo.getAttribute('position');
  const count = posAttr.count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const sideL = THREE.MathUtils.smoothstep(x, -0.06, 0.06);

    let i0 = 1;
    let i1 = 0;
    let i2 = 0;
    let i3 = 0;
    let w0 = 1;
    let w1 = 0;
    let w2 = 0;
    let w3 = 0;

    if (y >= 0.98) {
      i0 = 2;
      i1 = 1;
      i2 = 3;
      i3 = 4;
      w0 = 1.0;
    } else if (y >= 0.83) {
      const tSp = THREE.MathUtils.smoothstep(y, 0.83, 0.98);
      i0 = 2;
      i1 = 1;
      i2 = 3;
      i3 = 4;
      w0 = tSp;
      w1 = 1 - tSp;
    } else if (y >= 0.6) {
      const wPelv = THREE.MathUtils.smoothstep(y, 0.6, 0.83);
      const rem = 1 - wPelv;
      i0 = 1;
      i1 = 3;
      i2 = 4;
      i3 = 5;
      w0 = wPelv;
      w1 = rem * sideL;
      w2 = rem * (1 - sideL);
    } else if (y >= 0.47) {
      i0 = 3;
      i1 = 4;
      i2 = 1;
      i3 = 5;
      w0 = sideL;
      w1 = 1 - sideL;
    } else {
      const tCalf = THREE.MathUtils.smoothstep(0.47 - y, 0.0, 0.15);
      const tThigh = 1 - tCalf;
      i0 = 3;
      i1 = 4;
      i2 = 5;
      i3 = 6;
      w0 = tThigh * sideL;
      w1 = tThigh * (1 - sideL);
      w2 = tCalf * sideL;
      w3 = tCalf * (1 - sideL);
    }

    const sum = w0 + w1 + w2 + w3 || 1;
    const off = i * 4;
    skinIndices[off] = i0;
    skinIndices[off + 1] = i1;
    skinIndices[off + 2] = i2;
    skinIndices[off + 3] = i3;
    skinWeights[off] = w0 / sum;
    skinWeights[off + 1] = w1 / sum;
    skinWeights[off + 2] = w2 / sum;
    skinWeights[off + 3] = w3 / sum;
  }

  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  return geo;
}

/**
 * Insets the back, side, and shoulder portions of the Imam's inner white Thobe that sit
 * behind the opaque black Bisht so no inner garment triangles can protrude during deep Ruku or Sujood,
 * while keeping the exposed front chest placket, collar, and ankle hem completely untouched.
 */
function insetConcealedImamThobe(thobeMesh, track) {
  if (!thobeMesh || !thobeMesh.geometry) return;
  const clonedGeo = thobeMesh.geometry.clone();
  track(clonedGeo);
  const posAttr = clonedGeo.getAttribute('position');
  if (!posAttr) return;

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);

    const vBlend =
      THREE.MathUtils.smoothstep(y, 0.165, 0.24) *
      (1 - THREE.MathUtils.smoothstep(y, 1.415, 1.445));
    if (vBlend <= 0.001) continue;

    const yNorm = clamp01((y - 0.135) / (1.454 - 0.135));
    const gapAtY = THREE.MathUtils.lerp(0.42, 0.25, yNorm);
    const theta = Math.abs(Math.atan2(x, z));
    const thetaBlend = THREE.MathUtils.smoothstep(theta, gapAtY + 0.10, gapAtY + 0.26);
    if (thetaBlend <= 0.001) continue;

    const scale = 1 - 0.28 * vBlend * thetaBlend;
    posAttr.setX(i, x * scale);
    posAttr.setZ(i, z * scale);
  }

  posAttr.needsUpdate = true;
  clonedGeo.computeVertexNormals();
  thobeMesh.geometry = clonedGeo;
}

/**
 * Builds the flowing open-front Saudi Bisht (Mishlah) robe geometry + raised Gold Zari embroidery border.
 * Sits cleanly outside the inner white Saudi Thobe while leaving the center chest placket visible.
 */
function createBishtAndZariGeometries() {
  // Dense, generous radial profile outside Saudi Thobe (y = 0.135 .. 1.454) to avoid chord clipping
  const baseProfile = [
    { y: 0.135, rx: 0.284, rz: 0.232, gap: 0.42 },
    { y: 0.28, rx: 0.276, rz: 0.226, gap: 0.40 },
    { y: 0.46, rx: 0.266, rz: 0.217, gap: 0.37 },
    { y: 0.66, rx: 0.256, rz: 0.209, gap: 0.35 },
    { y: 0.86, rx: 0.248, rz: 0.202, gap: 0.33 },
    { y: 1.05, rx: 0.248, rz: 0.202, gap: 0.31 },
    { y: 1.22, rx: 0.248, rz: 0.202, gap: 0.29 },
    { y: 1.35, rx: 0.242, rz: 0.197, gap: 0.27 },
    { y: 1.385, rx: 0.214, rz: 0.174, gap: 0.265 },
    { y: 1.415, rx: 0.175, rz: 0.144, gap: 0.26 },
    { y: 1.438, rx: 0.142, rz: 0.119, gap: 0.253 },
    { y: 1.454, rx: 0.122, rz: 0.104, gap: 0.25 },
  ];

  const ringProfile = [];
  const subdivs = 3;
  for (let i = 0; i < baseProfile.length - 1; i++) {
    const p0 = baseProfile[i];
    const p1 = baseProfile[i + 1];
    for (let s = 0; s < subdivs; s++) {
      const t = s / subdivs;
      ringProfile.push({
        y: THREE.MathUtils.lerp(p0.y, p1.y, t),
        rx: THREE.MathUtils.lerp(p0.rx, p1.rx, t),
        rz: THREE.MathUtils.lerp(p0.rz, p1.rz, t),
        gap: THREE.MathUtils.lerp(p0.gap, p1.gap, t),
      });
    }
  }
  ringProfile.push(baseProfile[baseProfile.length - 1]);

  const rows = ringProfile.length - 1;
  const cols = 36;
  const stride = cols + 1;

  const cloakPos = [];
  const cloakUvs = [];
  const cloakIdx = [];

  for (let r = 0; r <= rows; r++) {
    const p = ringProfile[r];
    const startTheta = p.gap;
    const endTheta = Math.PI * 2 - p.gap;
    const vNorm = r / rows;
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const theta = THREE.MathUtils.lerp(startTheta, endTheta, u);
      const foldAmp = (1 - vNorm * 0.65) * 0.0055;
      // Outward-only drape folds so cloth ripples never dip into the inner Thobe
      const fold = (Math.sin(theta * 9 + p.y * 4.2) * 0.5 + 0.5) * foldAmp;
      const x = Math.sin(theta) * (p.rx + fold);
      const z = Math.cos(theta) * (p.rz + fold * 0.85);
      cloakPos.push(x, p.y, z);
      cloakUvs.push(u, vNorm);
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      cloakIdx.push(a, d, b, b, d, e);
    }
  }

  const bishtGeo = new THREE.BufferGeometry();
  bishtGeo.setAttribute('position', new THREE.Float32BufferAttribute(cloakPos, 3));
  bishtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cloakUvs, 2));
  bishtGeo.setIndex(cloakIdx);
  bishtGeo.computeVertexNormals();
  applyBishtGarmentSkinAttributes(bishtGeo);

  // ── Gold Zari Embroidery (Front Vertical Lapels + Neck Collar + Shoulder Yoke) ─
  const zariParts = [];

  const buildStripRibbon = (thetaSpanForSide) => {
    const sPos = [];
    const sUvs = [];
    const sIdx = [];
    const subCols = 3;
    const sStride = subCols + 1;

    for (let r = 0; r <= rows; r++) {
      const p = ringProfile[r];
      const vNorm = r / rows;
      const t0 = thetaSpanForSide(p.gap, 0);
      const t1 = thetaSpanForSide(p.gap, 1);
      for (let c = 0; c <= subCols; c++) {
        const u = c / subCols;
        const theta = THREE.MathUtils.lerp(t0, t1, u);
        // Slightly raised above Bisht wool surface (+5mm) to catch light crisply
        const raise = 0.005;
        const x = Math.sin(theta) * (p.rx + raise);
        const z = Math.cos(theta) * (p.rz + raise);
        sPos.push(x, p.y, z);
        sUvs.push(u, vNorm);
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < subCols; c++) {
        const a = r * sStride + c;
        const b = a + 1;
        const d = (r + 1) * sStride + c;
        const e = d + 1;
        sIdx.push(a, d, b, b, d, e);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(sUvs, 2));
    g.setIndex(sIdx);
    g.computeVertexNormals();
    return g;
  };

  // Left & Right front Zari lapel embroidery (theta = gap .. gap + 0.16, and mirrored 2π - gap - 0.16 .. 2π - gap)
  zariParts.push(buildStripRibbon((gap, u) => gap - 0.01 + u * 0.165));
  zariParts.push(buildStripRibbon((gap, u) => Math.PI * 2 - gap - 0.155 + u * 0.165));

  // Collar & upper shoulder Zari trim circling the yoke (y = 1.385 .. 1.456)
  {
    const cRows = 3;
    const cCols = 28;
    const cPos = [];
    const cUvs = [];
    const cIdx = [];
    const cStride = cCols + 1;
    const collarLevels = [
      { y: 1.385, rx: 0.219, rz: 0.179, gap: 0.265 },
      { y: 1.415, rx: 0.180, rz: 0.149, gap: 0.26 },
      { y: 1.438, rx: 0.147, rz: 0.124, gap: 0.253 },
      { y: 1.456, rx: 0.126, rz: 0.108, gap: 0.25 },
    ];
    for (let r = 0; r <= cRows; r++) {
      const lv = collarLevels[r];
      const vNorm = r / cRows;
      for (let c = 0; c <= cCols; c++) {
        const u = c / cCols;
        const theta = THREE.MathUtils.lerp(lv.gap, Math.PI * 2 - lv.gap, u);
        const shoulderAccent = Math.pow(Math.abs(Math.sin(theta)), 3) * 0.012;
        const x = Math.sin(theta) * (lv.rx + shoulderAccent);
        const z = Math.cos(theta) * (lv.rz + 0.004);
        cPos.push(x, lv.y, z);
        cUvs.push(u * 4.0, vNorm);
      }
    }
    for (let r = 0; r < cRows; r++) {
      for (let c = 0; c < cCols; c++) {
        const a = r * cStride + c;
        const b = a + 1;
        const d = (r + 1) * cStride + c;
        const e = d + 1;
        cIdx.push(a, d, b, b, d, e);
      }
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    cg.setAttribute('uv', new THREE.Float32BufferAttribute(cUvs, 2));
    cg.setIndex(cIdx);
    cg.computeVertexNormals();
    zariParts.push(cg);
  }

  const zariGeo = mergeSculptedParts(zariParts);
  applyBishtGarmentSkinAttributes(zariGeo);

  // ── Wide Bisht Upper-Arm Cape Sleeves + Zari Cuff Trim (attach to shoulderPivot L/R) ─
  const sleeveWall = new THREE.CylinderGeometry(0.075, 0.102, 0.265, 18, 6, true);
  sleeveWall.translate(0, -0.116, 0);

  const sleeveShoulderCap = new THREE.SphereGeometry(0.076, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54);
  sleeveShoulderCap.scale(1.0, 0.86, 1.0);
  sleeveShoulderCap.translate(0, 0.015, 0);

  const bishtSleeveGeo = mergeSculptedParts([sleeveWall, sleeveShoulderCap]);

  const sleeveZariCuffGeo = new THREE.CylinderGeometry(0.098, 0.105, 0.036, 18, 1, true);
  sleeveZariCuffGeo.translate(0, -0.233, 0);

  return { bishtGeo, zariGeo, bishtSleeveGeo, sleeveZariCuffGeo };
}

/**
 * Builds the Masjid al-Haram Imam's Microphone & Mushaf Stand positioned directly
 * ahead of the Imam between Maqam Ibrahim and his prayer spot.
 */
function buildImamMicMushafStand(track, texBundle) {
  const standGroup = new THREE.Group();
  standGroup.name = 'MakkahImamMicMushafStand';

  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9ad43,
      metalness: 0.88,
      roughness: 0.24,
      envMapIntensity: 1.15,
    })
  );
  const darkMarbleBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x26292e,
      roughness: 0.28,
      metalness: 0.14,
    })
  );
  const walnutWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4b2a17,
      roughness: 0.45,
      metalness: 0.08,
    })
  );
  const micDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x17181c,
      roughness: 0.62,
      metalness: 0.28,
    })
  );
  const mushafCoverMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c1a1b,
      roughness: 0.48,
      metalness: 0.18,
    })
  );

  const mushafTex = createOpenMushafTexture();
  if (mushafTex) track(mushafTex);
  const mushafPageMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      ...(mushafTex ? { map: mushafTex } : { color: 0xf7efd8 }),
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );

  // Weighted stepped dark marble & brass base plinth (flush y = 0..0.055)
  const baseDisc = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.21, 0.036, 20)), darkMarbleBaseMat);
  baseDisc.position.y = 0.018;
  standGroup.add(baseDisc);

  const baseCollar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.115, 0.026, 20)), brassMat);
  baseCollar.position.y = 0.049;
  standGroup.add(baseCollar);

  // Vertical slender brass pole + decorative sleeve
  const lowerPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.021, 0.62, 14)), brassMat);
  lowerPole.position.y = 0.36;
  standGroup.add(lowerPole);

  const midRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.026, 0.035, 16)), brassMat);
  midRing.position.y = 0.67;
  standGroup.add(midRing);

  const upperPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.017, 0.45, 14)), brassMat);
  upperPole.position.y = 0.895;
  standGroup.add(upperPole);

  // Tilted Walnut & Gold-trimmed Mushaf Lectern facing the Imam (+Z locally)
  const lecternPivot = new THREE.Group();
  lecternPivot.position.set(0, 1.11, 0.02);
  lecternPivot.rotation.x = 0.44;
  standGroup.add(lecternPivot);

  const board = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.016, 0.26)), walnutWoodMat);
  lecternPivot.add(board);

  const trimFront = new THREE.Mesh(track(new THREE.BoxGeometry(0.39, 0.022, 0.014)), brassMat);
  trimFront.position.set(0, 0.012, 0.125);
  lecternPivot.add(trimFront);

  // Open Mushaf al-Sharif resting on the lectern
  const coverMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.31, 0.012, 0.21)), mushafCoverMat);
  coverMesh.position.set(0, 0.014, -0.004);
  lecternPivot.add(coverMesh);

  const pagesMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.295, 0.018, 0.195)), mushafPageMat);
  pagesMesh.position.set(0, 0.025, -0.004);
  lecternPivot.add(pagesMesh);

  // Twin curved gooseneck condenser microphones facing Imam standing height (~1.42m)
  const micBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.022, 0.024)), brassMat);
  micBar.position.set(0, 1.155, -0.04);
  standGroup.add(micBar);

  [-0.042, 0.042].forEach((mx) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(mx, 1.165, -0.04),
      new THREE.Vector3(mx * 1.15, 1.29, -0.01),
      new THREE.Vector3(mx * 1.25, 1.38, 0.08),
      new THREE.Vector3(mx * 1.18, 1.405, 0.165),
    ]);
    const neckGeo = track(new THREE.TubeGeometry(curve, 12, 0.0055, 8, false));
    const neckMesh = new THREE.Mesh(neckGeo, micDarkMat);
    standGroup.add(neckMesh);

    const capsule = new THREE.Mesh(track(new THREE.SphereGeometry(0.014, 10, 8)), micDarkMat);
    capsule.scale.set(0.95, 0.95, 1.55);
    capsule.position.set(mx * 1.18, 1.408, 0.18);
    standGroup.add(capsule);
  });

  // Subtle floor shadow under stand base
  if (texBundle && texBundle.contactShadowMap) {
    const shGeo = track(new THREE.PlaneGeometry(0.56, 0.56));
    shGeo.rotateX(-Math.PI / 2);
    const shMat = track(
      new THREE.MeshBasicMaterial({
        map: texBundle.contactShadowMap,
        color: 0xffffff,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      })
    );
    const shMesh = new THREE.Mesh(shGeo, shMat);
    shMesh.position.y = 0.006;
    standGroup.add(shMesh);
  }

  return standGroup;
}

/**
 * MakkahImamController:
 * Dedicated high-detail controller for the Imam of Masjid al-Haram:
 *   - Exact placement on the East side of the Mataf behind Maqam Ibrahim, facing Bab al-Kaaba
 *   - Protected forward-offset sanctuary (2–3m ahead of first congregation row) + Mic & Mushaf stand
 *   - Official Saudi Imam attire: crisp white Thobe, dark Bisht with Gold Zari embroidery, white Ghutra & black Agal, barefoot
 *   - Arrives gracefully before Iqamah, leads every prayer posture at 0.00s master reference, and departs calmly after Tasleem.
 */
export class MakkahImamController {
  /**
   * @param {import('../models3D/masjidHaram/scene/materialsAndContext').HaramSceneContext} ctx
   * @param {THREE.Group} parentGroup
   * @param {{
   *   evaluatePose: (elapsed: number, rakahs: number, out: any, oscTime: number, mode?: string, standBlend?: number) => any,
   *   evaluateJanazahPose?: (janazahElapsed: number, janazahDur: number, out: any, oscTime: number) => any,
   *   applyTakbirJoints: (pose: any, joints: any) => void,
   * }} prayerSyncFns
   */
  constructor(ctx, parentGroup, prayerSyncFns) {
    this.ctx = ctx;
    this.parentGroup = parentGroup;
    this._evaluatePose = prayerSyncFns.evaluatePose;
    this._evaluateJanazahPose = prayerSyncFns.evaluateJanazahPose || null;
    this._applyTakbirJoints = prayerSyncFns.applyTakbirJoints;
    this._disposables = [];

    this._root = new THREE.Group();
    this._root.name = 'MakkahImamMasterGroup';
    this._root.visible = false;
    this.parentGroup.add(this._root);

    this._rig = null;
    this._standGroup = null;
    this._prevElapsed = -1;
    this._lastPhase = 'NONE';
    this._despawnWaitElapsed = 0;

    this._appearance = {
      visible: true,
      walking: false,
      praying: false,
      prayRakahs: 4,
      sittingDhikr: false,
      sitStyle: 'iftirash',
      sitActivity: 'dua',
      wearingRegularClothes: true,
      barefoot: true,
      maleOutfit: 'thobe',
      maleHeadgear: 'ghutra',
      facialHair: 'full_beard',
      characterType: 'man',
      walkSpeedScale: 0.92,
      speedMps: undefined,
      externalPrayerJoints: undefined,
    };

    this._buildAssets();
  }

  _track(item) {
    this._disposables.push(item);
    return item;
  }

  _buildAssets() {
    const texBundle = this.ctx.textures ? this.ctx.textures.charTextures : null;
    const emissiveGoldMat = this.ctx.mats ? this.ctx.mats.emissiveGoldMat : null;
    if (!texBundle || !emissiveGoldMat) return;

    const rig = createHeroCharacterRig((item) => this._track(item), texBundle, emissiveGoldMat, {
      regularClothes: true,
      barefoot: true,
      maleOutfit: 'thobe',
      maleHeadgear: 'ghutra',
      thobeHex: 0xfdfdfb,
      skinHex: 0xcf956c,
      hairHex: 0x1b1613,
      facialHair: 'full_beard',
      showIndicators: false,
    });
    rig.root.scale.setScalar(1.0);
    rig.setAppearance('man', false, false, true, {
      barefoot: true,
      maleOutfit: 'thobe',
      maleHeadgear: 'ghutra',
      facialHair: 'full_beard',
      hairStyle: 'short_stubble',
    });

    // Attach custom dark Saudi Bisht (Mishlah) + Gold Zari Embroidery directly to Hero skeleton
    const thobeMesh = rig.bodyPivot.getObjectByName('heroMaleThobe');
    const shoulderL = rig.bodyPivot.getObjectByName('heroShoulderL');
    const shoulderR = rig.bodyPivot.getObjectByName('heroShoulderR');

    if (thobeMesh && thobeMesh.isSkinnedMesh && thobeMesh.skeleton) {
      insetConcealedImamThobe(thobeMesh, (item) => this._track(item));
      const { bishtGeo, zariGeo, bishtSleeveGeo, sleeveZariCuffGeo } = createBishtAndZariGeometries();
      this._track(bishtGeo);
      this._track(zariGeo);
      this._track(bishtSleeveGeo);
      this._track(sleeveZariCuffGeo);

      const bishtMat = this._track(
        new THREE.MeshStandardMaterial({
          color: 0x171311,
          ...(texBundle.abayaColorMap ? { map: texBundle.abayaColorMap } : {}),
          ...(texBundle.abayaBumpMap ? { bumpMap: texBundle.abayaBumpMap, bumpScale: 0.012 } : {}),
          roughness: 0.80,
          metalness: 0.04,
          side: THREE.DoubleSide,
        })
      );

      const zariTex = createGoldZariTexture();
      if (zariTex) this._track(zariTex);
      const zariGoldMat = this._track(
        new THREE.MeshStandardMaterial({
          color: 0xe8be4a,
          ...(zariTex ? { map: zariTex } : {}),
          metalness: 0.78,
          roughness: 0.25,
          emissive: 0x3b2806,
          emissiveIntensity: 0.24,
          side: THREE.DoubleSide,
        })
      );

      const bishtMesh = new THREE.SkinnedMesh(bishtGeo, bishtMat);
      bishtMesh.name = 'ImamBishtCloak';
      bishtMesh.frustumCulled = false;
      bishtMesh.bind(thobeMesh.skeleton, thobeMesh.bindMatrix);

      const zariMesh = new THREE.SkinnedMesh(zariGeo, zariGoldMat);
      zariMesh.name = 'ImamBishtGoldZari';
      zariMesh.frustumCulled = false;
      zariMesh.bind(thobeMesh.skeleton, thobeMesh.bindMatrix);

      rig.bodyPivot.add(bishtMesh, zariMesh);

      if (shoulderL) {
        const sleeveL = new THREE.Mesh(bishtSleeveGeo, bishtMat);
        const cuffL = new THREE.Mesh(sleeveZariCuffGeo, zariGoldMat);
        shoulderL.add(sleeveL, cuffL);
      }
      if (shoulderR) {
        const sleeveR = new THREE.Mesh(bishtSleeveGeo, bishtMat);
        const cuffR = new THREE.Mesh(sleeveZariCuffGeo, zariGoldMat);
        shoulderR.add(sleeveR, cuffR);
      }
    }

    rig.root.visible = false;
    this._rig = rig;
    this._root.add(rig.root);

    // Build Imam's Microphone & Mushaf Stand behind Maqam Ibrahim
    const stand = buildImamMicMushafStand((item) => this._track(item), texBundle);
    const getH = this.ctx.terrain && this.ctx.terrain.getHaramGroundHeightAt;
    const standY = getH ? getH(IMAM_STAND_POSITION.x, IMAM_STAND_POSITION.z) : 0.05;
    stand.position.set(IMAM_STAND_POSITION.x, standY, IMAM_STAND_POSITION.z);
    stand.rotation.y = Math.PI * 0.5; // +Z lectern faces +X toward Imam behind the stand
    stand.visible = false;
    this._standGroup = stand;
    this._root.add(stand);
  }

  /**
   * Synchronizes Imam appearance, location, and Master Prayer Timeline every frame.
   *
   * @param {any} state
   */
  update(state) {
    if (!this._rig || !this._standGroup) return;

    if (!state || !state.active || state.phase === 'NORMAL') {
      this._root.visible = false;
      this._rig.root.visible = false;
      this._standGroup.visible = false;
      this._lastPhase = 'NORMAL';
      return;
    }

    this._root.visible = true;
    const elapsed = state.elapsedSec ?? 0;
    const dt =
      state.dtSec !== undefined
        ? Math.max(0, Math.min(0.25, state.dtSec))
        : this._prevElapsed >= 0 && elapsed >= this._prevElapsed
          ? Math.min(0.25, elapsed - this._prevElapsed)
          : 0.016;
    this._prevElapsed = elapsed;

    const getH = this.ctx.terrain && this.ctx.terrain.getHaramGroundHeightAt;
    const imamY = getH ? getH(IMAM_POSITION.x, IMAM_POSITION.z) : 0.05;
    const phase = state.phase;
    const isPreview = Boolean(state.isPreview);

    let showImam = false;
    let showStand = true;
    let px = IMAM_POSITION.x;
    let pz = IMAM_POSITION.z;
    let yaw = IMAM_QIBLAH_YAW;
    let walking = false;
    let praying = false;
    let sittingDhikr = false;
    let speedMps = undefined;
    let externalPrayerJoints = undefined;

    if (phase === 'ADHAN_PREPARATION') {
      if (state.isPreAdhan || state.isAdhanActive) {
        // Imam arrives shortly before Iqamah (after Adhan and Sunnah)
        showImam = false;
        showStand = true;
      } else {
        const prepRem = state.prepRemainingSec ?? 999;
        const postTotal = Math.max(10, state.postAdhanTotalSec || 600);
        const entryLeadSec = isPreview
          ? Math.min(postTotal * 0.45, 7.8)
          : Math.min(postTotal * 0.5, 21.0);
        const walkDur = isPreview ? 3.1 : 9.2;

        if (prepRem <= entryLeadSec) {
          showImam = true;
          const sinceEntry = entryLeadSec - prepRem;
          const walkT = clamp01(sinceEntry / walkDur);
          if (walkT < 1.0) {
            const u = easeInOutSmooth(walkT);
            px = THREE.MathUtils.lerp(IMAM_ENTRY_START_X, IMAM_POSITION.x, u);
            pz = IMAM_POSITION.z;
            yaw = IMAM_QIBLAH_YAW;
            walking = true;
            speedMps = (IMAM_ENTRY_START_X - IMAM_POSITION.x) / walkDur;
          } else {
            px = IMAM_POSITION.x;
            pz = IMAM_POSITION.z;
            yaw = IMAM_QIBLAH_YAW;
            walking = false;
          }
        }
      }
    } else if (phase === 'PRAYING') {
      showImam = true;
      praying = true;
      px = IMAM_POSITION.x;
      pz = IMAM_POSITION.z;
      yaw = IMAM_QIBLAH_YAW;

      // Master 0.00s reference pose for the entire Masjid al-Haram congregation
      this._evaluatePose(
        state.prayerElapsedSec || 0,
        state.rakahs || 4,
        _imamPose,
        elapsed,
        'PRAYING',
        1.0,
        state.audioPoseState,
        0
      );
      _imamHeroOpts.breathe = Math.sin(elapsed * 2.1);
      computeUnifiedHeroPrayerJoints(_imamPose, _imamHeroOpts, _imamJoints);
      this._applyTakbirJoints(_imamPose, _imamJoints);
      externalPrayerJoints = _imamJoints;
    } else if (phase === 'POST_PRAYER_PEACE') {
      showImam = true;
      sittingDhikr = true;
      px = IMAM_POSITION.x;
      pz = IMAM_POSITION.z;
      yaw = IMAM_QIBLAH_YAW;
      this._despawnWaitElapsed = 0;
    } else if (phase === 'DESPAWNING') {
      const despawnDur = Math.max(10, state.despawnDurationSec || (isPreview ? 60 : 1200));
      const despawnElapsed =
        state.despawnElapsedSec !== undefined && state.despawnElapsedSec > 0
          ? state.despawnElapsedSec
          : clamp01(state.despawnProgress || 0) * despawnDur;

      if (this._lastPhase !== 'DESPAWNING') {
        this._despawnWaitElapsed = despawnElapsed;
      } else {
        this._despawnWaitElapsed = Math.max(despawnElapsed, this._despawnWaitElapsed + dt);
      }

      if (state.janazahActive && this._evaluateJanazahPose) {
        // Imam leads Janazah prayer (standing only, 4 consecutive Takbeers, no ruku or sujood)
        showImam = true;
        praying = true;
        sittingDhikr = false;
        px = IMAM_POSITION.x;
        pz = IMAM_POSITION.z;
        yaw = IMAM_QIBLAH_YAW;
        this._evaluateJanazahPose(
          state.janazahElapsedSec || 0,
          state.janazahDurationSec || (isPreview ? 16 : 64),
          _imamPose,
          elapsed
        );
        _imamHeroOpts.breathe = Math.sin(elapsed * 2.0);
        computeUnifiedHeroPrayerJoints(_imamPose, _imamHeroOpts, _imamJoints);
        this._applyTakbirJoints(_imamPose, _imamJoints);
        externalPrayerJoints = _imamJoints;
      } else {
        const janazahStartInDespawn = isPreview ? 15 : 170; // 3m after Tasleem - 10s post-peace
        const janazahDur = state.janazahDurationSec || (isPreview ? 16 : 64);
        const janazahDoneInDespawn = janazahStartInDespawn + janazahDur;
        const standSec = isPreview ? 0.9 : 1.5;
        const turnSec = isPreview ? 0.75 : 1.4;
        const walkSpeed = isPreview ? 2.9 : 1.22;
        const walkDist = IMAM_EXIT_END_X - IMAM_POSITION.x;
        const walkStart = janazahDoneInDespawn + standSec + turnSec;
        const walkEnd = walkStart + walkDist / walkSpeed;

        if (despawnElapsed < janazahDoneInDespawn) {
          // Remain calmly at Mihrab spot facing Qiblah awaiting/preparing for Janazah prayer
          showImam = true;
          sittingDhikr = despawnElapsed < (isPreview ? 13.5 : janazahStartInDespawn - 6);
          px = IMAM_POSITION.x;
          pz = IMAM_POSITION.z;
          yaw = IMAM_QIBLAH_YAW;
        } else if (despawnElapsed < janazahDoneInDespawn + standSec) {
          showImam = true;
          sittingDhikr = false;
          px = IMAM_POSITION.x;
          pz = IMAM_POSITION.z;
          yaw = IMAM_QIBLAH_YAW;
        } else if (despawnElapsed < walkStart) {
          showImam = true;
          const turnU = easeInOutSmooth(
            (despawnElapsed - janazahDoneInDespawn - standSec) / turnSec
          );
          px = IMAM_POSITION.x;
          pz = IMAM_POSITION.z;
          yaw = lerpShortestYaw(IMAM_QIBLAH_YAW, IMAM_EXIT_YAW, turnU);
        } else if (despawnElapsed < walkEnd) {
          showImam = true;
          walking = true;
          speedMps = walkSpeed;
          const tWalk = despawnElapsed - walkStart;
          px = IMAM_POSITION.x + tWalk * walkSpeed;
          pz = IMAM_POSITION.z;
          yaw = IMAM_EXIT_YAW;
        } else {
          showImam = false;
        }
      }
    }

    this._lastPhase = phase;
    this._standGroup.visible = showStand;
    this._rig.root.visible = showImam;

    if (!showImam) return;

    this._rig.root.position.set(px, imamY, pz);
    this._rig.root.rotation.y = yaw;

    this._appearance.visible = true;
    this._appearance.walking = walking;
    this._appearance.praying = praying;
    this._appearance.prayRakahs = state.rakahs || 4;
    this._appearance.sittingDhikr = sittingDhikr;
    this._appearance.speedMps = speedMps;
    this._appearance.externalPrayerJoints = externalPrayerJoints;

    this._rig.updateAnimation(this._appearance, elapsed, false);
  }

  dispose() {
    if (this._standGroup && this._standGroup.parent) {
      this._standGroup.parent.remove(this._standGroup);
    }
    if (this._rig && this._rig.root && this._rig.root.parent) {
      this._rig.root.parent.remove(this._rig.root);
    }
    if (this._root.parent) {
      this._root.parent.remove(this._root);
    }
    for (let i = 0; i < this._disposables.length; i++) {
      try {
        this._disposables[i].dispose();
      } catch {}
    }
    this._disposables = [];
    this._rig = null;
    this._standGroup = null;
  }
}
