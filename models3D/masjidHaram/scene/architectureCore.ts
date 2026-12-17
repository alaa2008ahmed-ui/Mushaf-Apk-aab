import * as THREE from 'three';
import { HARAM_DIMENSIONS, HARAM_GATES } from '../masjidHaram3DData';
import {
  applyWorldPlanarUvs,
  createHaramChandelierGeos,
  createHaramColumnGeometries,
  createHaramMushafStandGeos,
  createOttomanSaucerDomeGeos,
  createSaudiRibbedDome,
} from '../masjidHaramArchitecture';
import { getMasaFloorSlabY } from './typesAndPaths';
import type { HaramSceneContext } from './materialsAndContext';
import { buildMaqamIbrahimModel } from './maqamIbrahimBuilder';
import { StaticMergeAccumulator } from '../../shared/performance/threePerformanceOptimizer';

export function buildArchitectureCore(ctx: HaramSceneContext): void {
  const {
    root,
    track,
    maxAniso: _maxAniso,
    isSoftwareGl: _isSoftwareGl,
    dummy: _dummy,
    textures: { kiswahPlainTex, kiswahSitaraTex, kaabaRoofTex },
    mats: {
      matafMat,
      plazaMat,
      carpetMat,
      stoneMat,
      warmGraniteMat,
      darkMarbleMat,
      whiteMarbleMat,
      bronzeMat,
      mashrabiyaMat,
      goldMat,
      chromeMat,
      coolerBeigeMat,
      darkGreenMarbleMat,
      emissiveGoldMat,
      lampGlowMat,
      domeMat,
      canopyMat,
      desertGroundMat,
      roofMatStandard,
      roofMatAccent,
      columnMarbleMat,
      darkGranitePlinthMat,
      columnBrassVentMat,
      ceilingCofferMat,
      domeSoffitMat,
      roofWhiteMarbleMat,
      roofStoneMat,
      roofGoldMat,
      roofDomeMat,
      roofLampGlowMat,
      rooftopWalkwayMat,
      mushafWoodMat,
      mushafPageMat,
    },
    archCtx,
    createPointedArchBayGeometry,
    createPointedArchTrimGeometry,
    buildArchedSaudiWall,
    roof: { lowerRoofMeshes, upperRoofMeshes, roofMeshes },
    layout: { colmanRacks, drinkingFountains, mushafStands, isNearGateAngle },
  } = ctx;

  // =========================================================================
  // 1. ARCHITECTURAL OUTER PLAZA PODIUM & COURTYARD DETAILS (NO EXTERNAL PYRAMIDS)
  // =========================================================================
  const exteriorGroup = new THREE.Group();
  root.add(exteriorGroup);

  const applyMatafWorldBoxUvs = (
    geo: THREE.BoxGeometry,
    offsetX: number,
    offsetY: number,
    offsetZ: number
  ) => {
    const pos = geo.getAttribute('position');
    const norm = geo.getAttribute('normal');
    const uv = geo.getAttribute('uv');
    if (!pos || !norm || !uv) return;
    const refSpan = (HARAM_DIMENSIONS.matafOuterRadius + 1) * 2; // 86m matches matafFloor CircleGeometry diameter
    for (let i = 0; i < uv.count; i++) {
      const px = pos.getX(i) + offsetX;
      const py = pos.getY(i) + offsetY;
      const pz = pos.getZ(i) + offsetZ;
      if (Math.abs(norm.getY(i)) > 0.5) {
        uv.setXY(i, px / refSpan, -pz / refSpan);
      } else if (Math.abs(norm.getX(i)) > 0.5) {
        uv.setXY(i, pz / refSpan, py / refSpan);
      } else {
        uv.setXY(i, px / refSpan, py / refSpan);
      }
    }
    uv.needsUpdate = true;
  };

  // Outer Marble Plaza Platform (clean architectural plinth extended north for 3rd Expansion)
  const plazaGeo = track(new THREE.BoxGeometry(238, 0.5, 314));
  applyMatafWorldBoxUvs(plazaGeo, 6, -0.25, -27);
  const plazaMesh = new THREE.Mesh(plazaGeo, plazaMat);
  plazaMesh.position.set(6, -0.25, -27);
  exteriorGroup.add(plazaMesh);

  // Stepped Granite & White Marble Base Podium Skirt
  const plinthUpper = new THREE.Mesh(
    track(new THREE.BoxGeometry(241, 0.9, 317)),
    whiteMarbleMat
  );
  plinthUpper.position.set(6, -0.95, -27);
  exteriorGroup.add(plinthUpper);

  const plinthLower = new THREE.Mesh(
    track(new THREE.BoxGeometry(246, 1.4, 322)),
    darkMarbleMat
  );
  plinthLower.position.set(6, -2.1, -27);
  exteriorGroup.add(plinthLower);

  // Continuous 360-degree empty Makkah valley desert ground around Masjid al-Haram
  const makkahValleyGround = new THREE.Mesh(
    track(new THREE.CircleGeometry(1220, 64)),
    desertGroundMat
  );
  makkahValleyGround.rotation.x = -Math.PI / 2;
  makkahValleyGround.position.set(0, -1.55, 0);
  makkahValleyGround.userData.ignoreCameraOcclusion = true;
  exteriorGroup.add(makkahValleyGround);

  // Perimeter Plaza Balustrade Walls (segmented around plaza borders with entrance staircases)
  const plazaMinX = -113;
  const plazaMaxX = 125;
  const plazaMinZ = -184;
  const plazaMaxZ = 130;

  const plazaBorderMerge = new StaticMergeAccumulator();
  const addPlazaWallRail = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 1) return;
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const ang = Math.atan2(x2 - x1, z2 - z1);
    plazaBorderMerge.addBox(stoneMat, 0.9, 1.15, len, cx, 0.57, cz, 0, ang, 0);
    plazaBorderMerge.addBox(whiteMarbleMat, 1.15, 0.22, len + 0.2, cx, 1.22, cz, 0, ang, 0);
  };

  // South Plaza Border with wide central staircase opening
  addPlazaWallRail(plazaMinX, plazaMaxZ, -22, plazaMaxZ);
  addPlazaWallRail(22, plazaMaxZ, plazaMaxX, plazaMaxZ);
  // North Plaza Border with central opening
  addPlazaWallRail(plazaMinX, plazaMinZ, -24, plazaMinZ);
  addPlazaWallRail(24, plazaMinZ, plazaMaxX, plazaMinZ);
  // West Plaza Border with central opening
  addPlazaWallRail(plazaMinX, plazaMinZ, plazaMinX, -8);
  addPlazaWallRail(plazaMinX, 44, plazaMinX, plazaMaxZ);
  // East Plaza Border with central opening
  addPlazaWallRail(plazaMaxX, plazaMinZ, plazaMaxX, -20);
  addPlazaWallRail(plazaMaxX, 20, plazaMaxX, plazaMaxZ);

  // Plaza Access Staircases at the 4 main outer approaches
  const addPlazaStairs = (cx: number, cz: number, rotY: number, width: number) => {
    const sinR = Math.sin(rotY);
    const cosR = Math.cos(rotY);
    for (let s = 0; s < 4; s++) {
      const lz = s * 1.15;
      plazaBorderMerge.addBox(
        s % 2 === 0 ? whiteMarbleMat : stoneMat,
        width,
        0.42,
        1.2,
        cx + sinR * lz,
        -0.22 - s * 0.42,
        cz + cosR * lz,
        0,
        rotY,
        0
      );
    }
  };
  addPlazaStairs(0, plazaMaxZ + 0.6, 0, 44);
  addPlazaStairs(0, plazaMinZ - 0.6, Math.PI, 48);
  addPlazaStairs(plazaMinX - 0.6, 18, -Math.PI / 2, 52);
  addPlazaStairs(plazaMaxX + 0.6, 0, Math.PI / 2, 40);
  plazaBorderMerge.buildIntoGroup(exteriorGroup, track);

  // Detailed Makkah Courtyard Shading Umbrellas (positioned clear of bridges & Tahallul zones)
  const umbrellaPositions: Array<[number, number]> = [
    // South Plaza (clear of expanded z = +84 South facade & closed Bab Al-Safa rotunda)
    [-46, 98], [-28, 98], [24, 101.5], [44, 101.5],
    [-46, 115], [46, 115],
    // West Plaza (clear of expanded x = -86 King Fahd facade)
    [-99, -24], [-99, 6], [-99, 44],
    // East Plaza
    [104, -36], [104, 0], [104, 36],
    // North Forecourt & Outer Gate 100 Plaza
    [36, -114], [-46, -167], [-18, -167], [18, -167], [46, -167],
  ];
  const buildHaramUmbrellaCanopyGeo = (): THREE.BufferGeometry => {
    const canopyAcc = new StaticMergeAccumulator();
    const peakY = 14.35;
    const eaveY = 12.45;
    const cornerR = 6.55;
    const edgeMidR = 4.95;
    const centerR = 0.62;
    const ringThick = 0.16;

    // Thickened 8-panel pitched tensile canopy (outer sunlit white shell + structural sloped underside)
    const verts: number[] = [];
    const uvs: number[] = [];
    const perim: Array<[number, number, number]> = [];
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2 + Math.PI / 8;
      const isCorner = s % 2 === 0;
      const r = isCorner ? cornerR : edgeMidR;
      const y = isCorner ? eaveY : eaveY + 0.24;
      perim.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
    const innerHub: Array<[number, number, number]> = [];
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2 + Math.PI / 8;
      innerHub.push([Math.cos(a) * centerR, peakY, Math.sin(a) * centerR]);
    }
    const pushQuadDouble = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number],
      d: [number, number, number]
    ) => {
      // Top surface
      verts.push(...a, ...b, ...c, ...a, ...c, ...d);
      uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
      // Underside surface shifted down slightly for crisp solid thickness
      verts.push(
        c[0], c[1] - ringThick, c[2],
        b[0], b[1] - ringThick, b[2],
        a[0], a[1] - ringThick, a[2],
        d[0], d[1] - ringThick, d[2],
        c[0], c[1] - ringThick, c[2],
        a[0], a[1] - ringThick, a[2]
      );
      uvs.push(1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0, 0);
    };
    for (let s = 0; s < 8; s++) {
      const next = (s + 1) % 8;
      pushQuadDouble(innerHub[s], perim[s], perim[next], innerHub[next]);
      // Perimeter folded fascia lip closing outer edge thickness cleanly
      const p0 = perim[s];
      const p1 = perim[next];
      verts.push(
        p0[0], p0[1], p0[2],
        p0[0], p0[1] - ringThick, p0[2],
        p1[0], p1[1] - ringThick, p1[2],
        p0[0], p0[1], p0[2],
        p1[0], p1[1] - ringThick, p1[2],
        p1[0], p1[1], p1[2]
      );
      uvs.push(0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1);
    }

    const membraneGeo = new THREE.BufferGeometry();
    membraneGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    membraneGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    membraneGeo.computeVertexNormals();
    canopyAcc.addPart(membraneGeo, canopyMat, 0, 0, 0);
    membraneGeo.dispose();

    // Radial structural support ribs spanning from column mast head (y=11.0) up to canopy eaves
    const armGeo = new THREE.BoxGeometry(0.16, 0.16, 4.95);
    for (let q = 0; q < 4; q++) {
      const ang = (q * Math.PI) / 2 + Math.PI / 4;
      canopyAcc.addPart(
        armGeo,
        whiteMarbleMat,
        Math.cos(ang) * 2.35,
        12.05,
        Math.sin(ang) * 2.35,
        0.22,
        -ang + Math.PI / 2,
        0
      );
    }
    armGeo.dispose();
    return track(canopyAcc.buildCachedEntries()[0]?.geo ?? new THREE.BufferGeometry());
  };

  const umbBaseGeo = track(new THREE.CylinderGeometry(1.15, 1.4, 1.2, 8));
  const umbMastGeo = track(new THREE.CylinderGeometry(0.34, 0.44, 12.2, 8));
  const umbCanopyGeo = buildHaramUmbrellaCanopyGeo();
  const umbCapGeo = track(new THREE.ConeGeometry(0.72, 1.25, 8));

  const umbBaseInst = track(new THREE.InstancedMesh(umbBaseGeo, whiteMarbleMat, umbrellaPositions.length));
  const umbMastInst = track(new THREE.InstancedMesh(umbMastGeo, stoneMat, umbrellaPositions.length));
  const umbCanopyInst = track(new THREE.InstancedMesh(umbCanopyGeo, canopyMat, umbrellaPositions.length));
  const umbCapInst = track(new THREE.InstancedMesh(umbCapGeo, goldMat, umbrellaPositions.length));

  umbrellaPositions.forEach(([x, z], idx) => {
    _dummy.position.set(x, 0.6, z);
    _dummy.rotation.set(0, Math.PI / 4, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    umbBaseInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(x, 6.6, z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.updateMatrix();
    umbMastInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(x, 0, z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.updateMatrix();
    umbCanopyInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(x, 14.95, z);
    _dummy.rotation.set(0, Math.PI / 4, 0);
    _dummy.updateMatrix();
    umbCapInst.setMatrixAt(idx, _dummy.matrix);
  });
  [umbBaseInst, umbMastInst, umbCanopyInst, umbCapInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    exteriorGroup.add(inst);
  });

  // Exterior Plaza Candelabra Lamp Columns (InstancedMesh)
  const plazaLampCoords: Array<[number, number]> = [
    [-68, 92], [-14, 108], [14, 108], [57.5, 104.5],
    [-96, -54], [-96, -12], [-96, 28], [-96, 68],
    [112, -56], [112, -18], [112, 18], [112, 56],
    [-68, -166], [-32, -166], [32, -166], [68, -166],
    [-42, -119], [42, -119],
  ];
  const lampPoleGeo = track(new THREE.CylinderGeometry(0.16, 0.26, 7.6, 8));
  const lampHeadGeo = track(new THREE.SphereGeometry(0.58, 10, 8));
  const lampPoleInst = track(new THREE.InstancedMesh(lampPoleGeo, bronzeMat, plazaLampCoords.length));
  const lampHeadInst = track(new THREE.InstancedMesh(lampHeadGeo, lampGlowMat, plazaLampCoords.length));
  plazaLampCoords.forEach(([lx, lz], idx) => {
    _dummy.position.set(lx, 3.8, lz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    lampPoleInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(lx, 7.9, lz);
    _dummy.updateMatrix();
    lampHeadInst.setMatrixAt(idx, _dummy.matrix);
  });
  lampPoleInst.instanceMatrix.needsUpdate = true;
  lampHeadInst.instanceMatrix.needsUpdate = true;
  lampPoleInst.computeBoundingSphere();
  lampHeadInst.computeBoundingSphere();
  exteriorGroup.add(lampPoleInst, lampHeadInst);

  // =========================================================================
  // 2. KAABA COMPOSITE HERO MODEL (CENTER [0,0,0] — HIGH REALISM REDESIGN)
  // =========================================================================
  const kaabaGroup = new THREE.Group();
  root.add(kaabaGroup);

  const { kaabaWidth: kw, kaabaDepth: kd, kaabaHeight: kh } = HARAM_DIMENSIONS;

  // (a) Multi-tier Chamfered Shadharwan Marble Plinth + Dark Marble Collar + Brass Tie-Rings
  const shadharwanLower = new THREE.Mesh(
    track(new THREE.BoxGeometry(kw + 0.96, 0.24, kd + 0.96)),
    whiteMarbleMat
  );
  shadharwanLower.position.set(0, 0.12, 0);

  const shadharwanUpper = new THREE.Mesh(
    track(new THREE.BoxGeometry(kw + 0.72, 0.26, kd + 0.72)),
    whiteMarbleMat
  );
  shadharwanUpper.position.set(0, 0.36, 0);

  const shadharwanTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(kw + 0.76, 0.08, kd + 0.76)),
    whiteMarbleMat
  );
  shadharwanTrim.position.set(0, 0.51, 0);
  kaabaGroup.add(shadharwanLower, shadharwanUpper, shadharwanTrim);

  // Al-Multazam marble slab inlay on East Shadharwan between Bab al-Kaaba & Black Stone
  const multazamSlab = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.42, 0.06, 1.95)),
    darkGreenMarbleMat
  );
  multazamSlab.position.set(kw / 2 + 0.26, 0.53, 2.35);
  kaabaGroup.add(multazamSlab);

  // Brass Kiswah Tie-Rings (Halqat al-Shadharwan) arrayed along all 4 sides via InstancedMesh
  const tieRingGeo = track(new THREE.TorusGeometry(0.11, 0.028, 6, 14));
  const tiePlateGeo = track(new THREE.BoxGeometry(0.16, 0.16, 0.06));
  const tieRingCoords: Array<[number, number, number, number]> = [];
  // South & North (outside Hatim ends)
  for (let i = -2; i <= 2; i++) {
    tieRingCoords.push([i * 1.12, 0.42, kd / 2 + 0.42, 0]);
    if (Math.abs(i) === 2) {
      tieRingCoords.push([i * 1.32, 0.42, -kd / 2 - 0.42, Math.PI]);
    }
  }
  // East & West
  for (let i = -2; i <= 2; i++) {
    tieRingCoords.push([kw / 2 + 0.42, 0.42, i * 1.25, Math.PI / 2]);
    tieRingCoords.push([-kw / 2 - 0.42, 0.42, i * 1.25, -Math.PI / 2]);
  }
  const tieRingInst = track(new THREE.InstancedMesh(tieRingGeo, goldMat, tieRingCoords.length));
  const tiePlateInst = track(new THREE.InstancedMesh(tiePlateGeo, bronzeMat, tieRingCoords.length));
  tieRingCoords.forEach(([tx, ty, tz, ry], idx) => {
    _dummy.position.set(tx, ty, tz);
    _dummy.rotation.set(0.25, ry, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    tieRingInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(tx - Math.sin(ry) * 0.04, ty + 0.05, tz - Math.cos(ry) * 0.04);
    _dummy.rotation.set(0, ry, 0);
    _dummy.updateMatrix();
    tiePlateInst.setMatrixAt(idx, _dummy.matrix);
  });
  tieRingInst.instanceMatrix.needsUpdate = true;
  tiePlateInst.instanceMatrix.needsUpdate = true;
  tieRingInst.computeBoundingSphere();
  tiePlateInst.computeBoundingSphere();
  kaabaGroup.add(tieRingInst, tiePlateInst);

  // (b) Kaaba main body with 6-material array (+X East has Sitara curtain, +Y has detailed roof pavers)
  const kiswahPlainMat = track(
    new THREE.MeshStandardMaterial({
      map: kiswahPlainTex,
      roughness: 0.74,
      metalness: 0.09,
    })
  );
  const kiswahEastMat = track(
    new THREE.MeshStandardMaterial({
      map: kiswahSitaraTex,
      roughness: 0.68,
      metalness: 0.16,
    })
  );
  const kaabaRoofMat = track(
    new THREE.MeshStandardMaterial({
      map: kaabaRoofTex,
      roughness: 0.46,
      metalness: 0.05,
    })
  );
  const kaabaBodyGeo = track(new THREE.BoxGeometry(kw, kh, kd));
  const kaabaMesh = new THREE.Mesh(kaabaBodyGeo, [
    kiswahEastMat,
    kiswahPlainMat,
    kaabaRoofMat,
    kaabaRoofMat,
    kiswahPlainMat,
    kiswahPlainMat,
  ]);
  kaabaMesh.position.set(0, kh / 2 + 0.35, 0);
  kaabaGroup.add(kaabaMesh);

  // (c) Multi-band 3D Golden Hizam Belt Relief & Corner Seam Trim
  const hizamCenterY = kh * 0.72 + 0.35;
  const hizamUpperRail = new THREE.Mesh(
    track(new THREE.BoxGeometry(kw + 0.12, 0.11, kd + 0.12)),
    emissiveGoldMat
  );
  hizamUpperRail.position.set(0, hizamCenterY + 0.36, 0);
  const hizamLowerRail = new THREE.Mesh(
    track(new THREE.BoxGeometry(kw + 0.12, 0.11, kd + 0.12)),
    emissiveGoldMat
  );
  hizamLowerRail.position.set(0, hizamCenterY - 0.36, 0);
  const hizamBaseBorder = new THREE.Mesh(
    track(new THREE.BoxGeometry(kw + 0.08, 0.09, kd + 0.08)),
    goldMat
  );
  hizamBaseBorder.position.set(0, 0.66, 0);
  kaabaGroup.add(hizamUpperRail, hizamLowerRail, hizamBaseBorder);

  // Subtle vertical golden Kiswah corner trims on Iraqi (+X, -Z) & Shami (-X, -Z) corners
  const cornerSeamGeo = track(new THREE.BoxGeometry(0.14, kh - 0.2, 0.14));
  [
    [kw / 2 + 0.01, kh / 2 + 0.35, -kd / 2 - 0.01],
    [-kw / 2 - 0.01, kh / 2 + 0.35, -kd / 2 - 0.01],
  ].forEach(([cx, cy, cz]) => {
    const seam = new THREE.Mesh(cornerSeamGeo, bronzeMat);
    seam.position.set(cx, cy, cz);
    kaabaGroup.add(seam);
  });

  // (d) Stepped Roof Parapet Rim, Bab al-Tawbah Roof Hatch & Ornate Mizab Al-Rahmah
  const parapetGeo = track(new THREE.BoxGeometry(kw + 0.26, 0.38, kd + 0.26));
  const parapet = new THREE.Mesh(parapetGeo, darkMarbleMat);
  parapet.position.set(0, kh + 0.35, 0);
  const parapetCap = new THREE.Mesh(
    track(new THREE.BoxGeometry(kw + 0.32, 0.12, kd + 0.32)),
    whiteMarbleMat
  );
  parapetCap.position.set(0, kh + 0.56, 0);
  // Raised Bab al-Tawbah roof hatch shelter on Kaaba rooftop
  const roofHatch = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.45, 0.65, 1.85)),
    whiteMarbleMat
  );
  roofHatch.position.set(1.2, kh + 0.68, -1.4);
  const roofHatchTop = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.55, 0.12, 1.95)),
    goldMat
  );
  roofHatchTop.position.set(1.2, kh + 1.04, -1.4);
  kaabaGroup.add(parapet, parapetCap, roofHatch, roofHatchTop);

  // (e) Black Stone (Al-Hajar Al-Aswad) compact sculpted silver bezel recessed into corner (+X, +Z)
  const silverMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdce1e8,
      roughness: 0.16,
      metalness: 0.95,
    })
  );
  const blackStoneGroup = new THREE.Group();
  blackStoneGroup.position.set(kw / 2 + 0.01, 1.48, kd / 2 + 0.01);
  blackStoneGroup.rotation.y = Math.PI / 4;
  const blackStoneBezel = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.11, 0.034, 10, 20)),
    silverMat
  );
  blackStoneBezel.scale.set(0.84, 1.15, 0.72);
  blackStoneBezel.position.z = 0.01;
  const blackStoneBacking = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.132, 0.145, 0.16, 16)),
    silverMat
  );
  blackStoneBacking.rotation.x = Math.PI / 2;
  blackStoneBacking.scale.set(0.84, 1.0, 1.15);
  blackStoneBacking.position.z = -0.072;
  const blackStoneCore = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.082, 12, 12)),
    darkMarbleMat
  );
  blackStoneCore.scale.set(0.78, 1.05, 0.25);
  blackStoneCore.position.z = 0.006;
  blackStoneGroup.add(blackStoneBacking, blackStoneBezel, blackStoneCore);
  kaabaGroup.add(blackStoneGroup);

  // (f) Yemeni Corner ornate gold-bronze vertical casing (-X, +Z)
  const yemeniCornerGroup = new THREE.Group();
  yemeniCornerGroup.position.set(-kw / 2 - 0.02, 0, kd / 2 + 0.02);
  const yemeniCorner = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.3, 2.55, 0.3)),
    goldMat
  );
  yemeniCorner.position.y = 1.65;
  const yemeniCollar = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.36, 0.16, 0.36)),
    bronzeMat
  );
  yemeniCollar.position.y = 2.95;
  yemeniCornerGroup.add(yemeniCorner, yemeniCollar);
  kaabaGroup.add(yemeniCornerGroup);

  // (g) Hijr Ismail / Al-Hatim (curved semicircular marble wall + dark-green marble coping + inner pavement + bollards + 3 ornate lanterns)
  const hatimShape = new THREE.Shape();
  const hatimOuterR = 4.65;
  const hatimInnerR = 3.9;
  hatimShape.absarc(0, 0, hatimOuterR, 0, Math.PI, false);
  hatimShape.lineTo(-hatimInnerR, 0);
  hatimShape.absarc(0, 0, hatimInnerR, Math.PI, 0, true);
  hatimShape.closePath();

  const hatimGeo = track(
    new THREE.ExtrudeGeometry(hatimShape, {
      depth: 1.24,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
    })
  );
  hatimGeo.rotateX(Math.PI / 2);
  const hatimWall = new THREE.Mesh(hatimGeo, whiteMarbleMat);
  hatimWall.position.set(0, 1.26, -kd / 2 - 0.85);
  hatimWall.rotation.y = Math.PI;
  kaabaGroup.add(hatimWall);

  // Dark green/black bevelled marble coping crowning Al-Hatim wall
  const hatimCopingGeo = track(
    new THREE.ExtrudeGeometry(hatimShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.03,
      bevelSegments: 1,
    })
  );
  hatimCopingGeo.rotateX(Math.PI / 2);
  const hatimCoping = new THREE.Mesh(hatimCopingGeo, whiteMarbleMat);
  hatimCoping.position.set(0, 1.38, -kd / 2 - 0.85);
  hatimCoping.rotation.y = Math.PI;
  kaabaGroup.add(hatimCoping);

  // Inner Hijr Ismail Marble Pavement + golden accent border ring
  const hatimFloor = new THREE.Mesh(
    track(new THREE.CircleGeometry(hatimInnerR, 24, 0, Math.PI)),
    whiteMarbleMat
  );
  hatimFloor.rotation.x = -Math.PI / 2;
  hatimFloor.position.set(0, 0.12, -kd / 2 - 0.85);
  const hatimBorderRing = new THREE.Mesh(
    track(new THREE.RingGeometry(hatimInnerR - 0.35, hatimInnerR - 0.12, 24, 1, 0, Math.PI)),
    darkMarbleMat
  );
  hatimBorderRing.rotation.x = -Math.PI / 2;
  hatimBorderRing.position.set(0, 0.135, -kd / 2 - 0.85);
  kaabaGroup.add(hatimFloor, hatimBorderRing);

  // 3 Tall Ornate Mamluk/Ottoman Golden Lanterns crowning Al-Hatim
  const hatimLanternBaseGeo = track(new THREE.CylinderGeometry(0.28, 0.36, 0.38, 8));
  const hatimLanternGeo = track(new THREE.CylinderGeometry(0.15, 0.22, 1.75, 10));
  const hatimOrbGeo = track(new THREE.CylinderGeometry(0.24, 0.18, 0.48, 8));
  const hatimCapGeo = track(new THREE.ConeGeometry(0.26, 0.34, 8));
  [
    [-4.28, -kd / 2 - 0.85],
    [4.28, -kd / 2 - 0.85],
    [0, -kd / 2 - 5.14],
  ].forEach(([lx, lz]) => {
    const lBase = new THREE.Mesh(hatimLanternBaseGeo, whiteMarbleMat);
    lBase.position.set(lx, 0.2, lz);
    const lantern = new THREE.Mesh(hatimLanternGeo, goldMat);
    lantern.position.set(lx, 1.15, lz);
    const orb = new THREE.Mesh(hatimOrbGeo, lampGlowMat);
    orb.position.set(lx, 2.24, lz);
    const lCap = new THREE.Mesh(hatimCapGeo, goldMat);
    lCap.position.set(lx, 2.65, lz);
    kaabaGroup.add(lBase, lantern, orb, lCap);
  });

  // =========================================================================
  // 3. MAQAM IBRAHIM, ZAMZAM STATIONS & MATAF DETAILS
  // =========================================================================
  buildMaqamIbrahimModel(ctx);

  // Imam Prayer Niche & Minbar near South Mataf Edge + Imam Prayer Carpet
  const mihrabGroup = new THREE.Group();
  mihrabGroup.position.set(0, 0, 41.2);
  const mihrabArch = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 3.4, 0.8)), whiteMarbleMat);
  mihrabArch.position.y = 1.7;
  const mihrabInlay = new THREE.Mesh(track(new THREE.BoxGeometry(1.6, 2.4, 0.9)), goldMat);
  mihrabInlay.position.y = 1.4;
  const minbarBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 2.6, 2.2)), bronzeMat);
  minbarBase.position.set(3.2, 1.3, 0.4);
  const imamCarpet = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.04, 3.2)), carpetMat);
  imamCarpet.position.set(0, 0.07, -1.9);
  imamCarpet.userData.ignoreCameraOcclusion = true;
  mihrabGroup.add(mihrabArch, mihrabInlay, minbarBase, imamCarpet);
  root.add(mihrabGroup);

  // =========================================================================
  // 4. AL-MATAF FLOOR, MULTI-LEVEL RIWAQ ARCHES & COMPLETE PERIMETER WALLS
  // =========================================================================
  const matafGroup = new THREE.Group();
  root.add(matafGroup);

  // Mataf Circular White Thassos Marble Courtyard
  const matafFloor = new THREE.Mesh(
    track(new THREE.CircleGeometry(HARAM_DIMENSIONS.matafOuterRadius + 1, 64)),
    matafMat
  );
  matafFloor.rotation.x = -Math.PI / 2;
  matafFloor.position.y = 0.05;
  matafFloor.userData.ignoreCameraOcclusion = true;
  matafGroup.add(matafFloor);

  // Unified Continuous Ground Prayer Carpet (exact deep Saudi South & West Wing footprint minus Mataf)
  const buildOuterMosqueShape = (shape: THREE.Shape) => {
    const aNw = Math.atan2(1.0, -62.49); // (-62.49, world z=-1.0)
    const aNe = Math.atan2(59.5, 19.1); // (19.1, world z=-59.5)

    // Note: rotateX(-PI/2) maps shape (x, y) -> world (x, -y)
    shape.moveTo(59.4, 30.0); // world z = -30.0
    shape.lineTo(59.4, 59.5); // world z = -59.5
    shape.lineTo(19.1, 59.5); // world z = -59.5
    shape.absarc(0, 0, 62.5, aNe, aNw, false);
    shape.lineTo(-86.0, 1.0); // King Fahd North wall (world z = -1.0)
    shape.lineTo(-86.0, -48.0); // King Fahd West facade (world z = +48.0)
    shape.lineTo(-72.0, -48.0);
    shape.lineTo(-72.0, -68.0); // Bab Ibrahim SW terrace (world z = +68.0)
    shape.lineTo(-48.0, -68.0);
    shape.lineTo(-48.0, -84.0); // Deep South King Abdulaziz facade (world z = +84.0)
    shape.lineTo(38.0, -84.0);
    shape.lineTo(38.0, -74.0); // Bab Ismail SE wing (world z = +74.0)
    shape.lineTo(59.4, -74.0);
    shape.closePath();
  };

  const unifiedCarpetShape = new THREE.Shape();
  buildOuterMosqueShape(unifiedCarpetShape);
  const outerMosquePolyXZ: Array<[number, number]> = unifiedCarpetShape
    .getPoints(24)
    .map((pt) => [pt.x, -pt.y]);
  const matafCarpetHole = new THREE.Path();
  matafCarpetHole.absarc(0, 0, 42.4, 0, Math.PI * 2, true);
  unifiedCarpetShape.holes.push(matafCarpetHole);

  const riwaqCarpetGeo = track(new THREE.ShapeGeometry(unifiedCarpetShape, 36));
  const carpetUv = riwaqCarpetGeo.getAttribute('uv');
  if (carpetUv) {
    for (let i = 0; i < carpetUv.count; i++) {
      carpetUv.setXY(i, carpetUv.getX(i) / 120, carpetUv.getY(i) / 120);
    }
    carpetUv.needsUpdate = true;
  }
  riwaqCarpetGeo.rotateX(-Math.PI / 2);
  const riwaqCarpetRing = new THREE.Mesh(riwaqCarpetGeo, carpetMat);
  riwaqCarpetRing.position.y = 0.085;
  riwaqCarpetRing.userData.ignoreCameraOcclusion = true;
  matafGroup.add(riwaqCarpetRing);

  // Dedicated White Thassos Marble Processional Corridor (Mataf -> Bab Ismail passage -> Bab Al-Safa Portal)
  const safaWalkShape = new THREE.Shape();
  safaWalkShape.moveTo(24.79, -33.41);
  safaWalkShape.lineTo(29.05, -29.77);
  safaWalkShape.lineTo(39.75, -42.32);
  safaWalkShape.lineTo(43.8, -46.8);
  safaWalkShape.lineTo(49.5, -49.6);
  safaWalkShape.lineTo(59.4, -50.2);
  safaWalkShape.lineTo(59.4, -56.2);
  safaWalkShape.lineTo(50.2, -56.2);
  safaWalkShape.lineTo(50.2, -58.0);
  safaWalkShape.lineTo(41.6, -58.0);
  safaWalkShape.lineTo(41.6, -53.2);
  safaWalkShape.lineTo(37.7, -49.6);
  safaWalkShape.lineTo(35.49, -45.96);
  safaWalkShape.closePath();

  const safaWalkPolyXZ: Array<[number, number]> = safaWalkShape
    .getPoints(8)
    .map((pt) => [pt.x, -pt.y]);

  const safaWalkGeo = track(new THREE.ShapeGeometry(safaWalkShape, 12));
  const safaWalkUv = safaWalkGeo.getAttribute('uv');
  if (safaWalkUv) {
    for (let i = 0; i < safaWalkUv.count; i++) {
      safaWalkUv.setXY(i, safaWalkUv.getX(i) / 86, safaWalkUv.getY(i) / 86);
    }
    safaWalkUv.needsUpdate = true;
  }
  safaWalkGeo.rotateX(-Math.PI / 2);
  const safaMarbleWalkway = new THREE.Mesh(safaWalkGeo, matafMat);
  safaMarbleWalkway.position.y = 0.105;
  safaMarbleWalkway.userData.ignoreCameraOcclusion = true;
  matafGroup.add(safaMarbleWalkway);

  // Smooth marble ramp connecting the SE Gallery marble walkway (x = 54.2) up to Bab Al-Safa Portal threshold (x = 59.4, z = 53.28)
  const safaThresholdTopY = getMasaFloorSlabY(53.28) - 0.02;
  const safaRampDx = 59.4 - 54.2;
  const safaRampDy = safaThresholdTopY - 0.105;
  const safaRampLen = Math.hypot(safaRampDx, safaRampDy);
  const safaRampGeo = track(new THREE.BoxGeometry(safaRampLen, 0.14, 5.4));
  const safaRampUv = safaRampGeo.getAttribute('uv');
  if (safaRampUv) {
    for (let i = 0; i < safaRampUv.count; i++) {
      safaRampUv.setXY(i, (safaRampUv.getX(i) * safaRampLen) / 86, (safaRampUv.getY(i) * 5.4) / 86);
    }
    safaRampUv.needsUpdate = true;
  }
  const safaThresholdRamp = new THREE.Mesh(
    safaRampGeo,
    matafMat
  );
  safaThresholdRamp.position.set((54.2 + 59.4) * 0.5, (0.105 + safaThresholdTopY) * 0.5 - 0.07, 53.28);
  safaThresholdRamp.rotation.z = Math.atan2(safaRampDy, safaRampDx);
  safaThresholdRamp.userData.ignoreCameraOcclusion = true;
  matafGroup.add(safaThresholdRamp);
  ctx.objs.walkableGroundMeshes.push(safaMarbleWalkway, safaThresholdRamp);

  // Continuous 360-degree Low White Marble & Brass Mataf Threshold Border (no broken curb gaps)
  {
    const curbShape = new THREE.Shape();
    curbShape.absarc(0, 0, 42.68, 0, Math.PI * 2, false);
    const curbHole = new THREE.Path();
    curbHole.absarc(0, 0, 42.34, Math.PI * 2, 0, true);
    curbShape.holes.push(curbHole);
    const curbRingGeo = track(
      new THREE.ExtrudeGeometry(curbShape, { depth: 0.08, bevelEnabled: false, curveSegments: 72 })
    );
    curbRingGeo.rotateX(-Math.PI / 2);
    const curbRingMesh = new THREE.Mesh(curbRingGeo, whiteMarbleMat);
    curbRingMesh.position.y = 0.05;
    curbRingMesh.userData.ignoreCameraOcclusion = true;

    const curbBrassRing = new THREE.Mesh(
      track(new THREE.RingGeometry(42.36, 42.46, 72)),
      goldMat
    );
    curbBrassRing.rotation.x = -Math.PI / 2;
    curbBrassRing.position.y = 0.134;
    curbBrassRing.userData.ignoreCameraOcclusion = true;
    matafGroup.add(curbRingMesh, curbBrassRing);
  }

  const pillarPositions: Array<[number, number, number]> = []; // x, z, ang
  const innerCylCoords: Array<[number, number, number]> = [];
  const innerOctCoords: Array<[number, number, number]> = [];
  const outerCylCoords: Array<[number, number, number]> = [];
  const outerOctCoords: Array<[number, number, number]> = [];

  const gateCorridorSpecs = HARAM_GATES.filter(
    (g) => g.direction !== 'expansion' && g.id !== 'gate-13' && g.id !== 'gate-25'
  ).map((g) => {
    const gx = g.position[0];
    const gz = g.position[2];
    const ix = g.interiorWalkPoint[0];
    const iz = g.interiorWalkPoint[2];
    const dx = ix - gx;
    const dz = iz - gz;
    const len = Math.hypot(dx, dz) || 1;
    const isRoyal = g.id === 'gate-1' || g.id === 'gate-79' || g.id === 'gate-100';
    return {
      gx,
      gz,
      ux: dx / len,
      uz: dz / len,
      maxAlong: Math.min(len, 42),
      clearHalfW: isRoyal ? 5.6 : g.isMajor ? 4.6 : 3.6,
    };
  });

  const isInsideAnyGateCorridor = (px: number, pz: number, extraPad = 0) => {
    for (let i = 0; i < gateCorridorSpecs.length; i++) {
      const g = gateCorridorSpecs[i];
      const rx = px - g.gx;
      const rz = pz - g.gz;
      const along = rx * g.ux + rz * g.uz;
      if (along < -2.0 || along > g.maxAlong) continue;
      const lat = Math.abs(-rx * g.uz + rz * g.ux);
      if (lat < g.clearHalfW + extraPad) return true;
    }
    return false;
  };

  const isAxisClearForColumn = (px: number, pz: number, rIdx: number) => {
    // Check all Riwaq rings (including rIdx === 0) so no pillar stands in the center of any gate opening
    if (isInsideAnyGateCorridor(px, pz, rIdx === 0 ? -0.35 : 0.45)) return false;
    // Main South King Abdulaziz Ceremonial Nave (x = -10 ± 5.2)
    if (pz > 40 && Math.abs(px + 10) < 5.2) return false;
    // Bab Ajyad South aisle (x = 26 ± 4.0)
    if (pz > 40 && Math.abs(px - 26) < 4.0) return false;
    // Bab Ismail SE aisle & Safa marble walkway
    if (pz > 40 && px > 41 && Math.abs(px - 48.5) < 4.2) return false;
    // King Fahd West Ceremonial Nave (z = 24 ± 5.2)
    if (px < -40 && Math.abs(pz - 24) < 5.2) return false;
    // Bab Ibrahim SW aisle
    if (pz > 42 && px < -44 && Math.abs(px + 60) < 4.2) return false;
    // Bab Al-Fath North Grand Axis (x = 0 ± 4.8)
    if (pz < -40 && Math.abs(px) < 4.8) return false;
    // Bab Al-Salam East Axis (z = 0 ± 4.2)
    if (px > 40 && Math.abs(pz) < 4.2) return false;
    return true;
  };

  // 4 dense Riwaq concentric rings aligned radially behind arcade piers so arches stay 100% clear for passage
  const riwaqRings: Array<{ radius: number; count: number; phase: number }> = [
    { radius: 44.5, count: 48, phase: 0.5 },
    { radius: 48.6, count: 48, phase: 0.5 },
    { radius: 53.6, count: 54, phase: 0.5 },
    { radius: 57.8, count: 54, phase: 0.5 },
  ];
  riwaqRings.forEach(({ radius, count, phase }, rIdx) => {
    for (let i = 0; i < count; i++) {
      const ang = ((i + phase) / count) * Math.PI * 2;
      const normAng = Math.atan2(Math.sin(ang), Math.cos(ang));
      const px = Math.cos(normAng) * radius;
      const pz = Math.sin(normAng) * radius;
      if (!isAxisClearForColumn(px, pz, rIdx)) {
        continue;
      }
      const entry: [number, number, number] = [px, pz, normAng];
      pillarPositions.push(entry);
      if (rIdx === 0) innerCylCoords.push(entry);
      else if (rIdx === 1) innerOctCoords.push(entry);
      else if (rIdx % 2 === 0) outerCylCoords.push(entry);
      else outerOctCoords.push(entry);
    }
  });

  const colH = HARAM_DIMENSIONS.riwaqHeight;
  const instantiateRiwaqColumnBatch = (
    coords: Array<[number, number, number]>,
    colSpecs: ReturnType<typeof createHaramColumnGeometries>,
    targetGroup: THREE.Group = matafGroup
  ) => {
    if (coords.length === 0) return;
    const plinthInst = track(new THREE.InstancedMesh(colSpecs.plinthGeo, darkGranitePlinthMat, coords.length));
    const trimInst = track(new THREE.InstancedMesh(colSpecs.baseTrimGeo, goldMat, coords.length));
    const shaftInst = track(new THREE.InstancedMesh(colSpecs.shaftGeo, columnMarbleMat, coords.length));
    const hvacInst = track(new THREE.InstancedMesh(colSpecs.hvacGeo, columnBrassVentMat, coords.length));
    const capInst = track(new THREE.InstancedMesh(colSpecs.capitalGeo, goldMat, coords.length));
    const abacusInst = track(new THREE.InstancedMesh(colSpecs.abacusGeo, whiteMarbleMat, coords.length));

    _dummy.scale.set(1, 1, 1);
    coords.forEach(([px, pz, ang], idx) => {
      _dummy.position.set(px, 0, pz);
      _dummy.rotation.set(0, -ang, 0);
      _dummy.updateMatrix();
      plinthInst.setMatrixAt(idx, _dummy.matrix);
      trimInst.setMatrixAt(idx, _dummy.matrix);
      shaftInst.setMatrixAt(idx, _dummy.matrix);
      hvacInst.setMatrixAt(idx, _dummy.matrix);
      capInst.setMatrixAt(idx, _dummy.matrix);
      abacusInst.setMatrixAt(idx, _dummy.matrix);
    });
    [plinthInst, trimInst, shaftInst, hvacInst, capInst, abacusInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      targetGroup.add(inst);
    });
  };

  instantiateRiwaqColumnBatch(
    innerCylCoords,
    createHaramColumnGeometries(archCtx, {
      key: 'riwaqInnerCyl',
      shaftShape: 'cylindrical',
      totalHeight: colH,
      baseRadius: 0.56,
      topRadius: 0.47,
      plinthHeight: 1.04,
      plinthRadius: 0.78,
      capitalHeight: 0.94,
      abacusSize: 1.54,
      hvacHeight: 2.45,
      hasSecondHvac: 8.2,
    })
  );
  instantiateRiwaqColumnBatch(
    innerOctCoords,
    createHaramColumnGeometries(archCtx, {
      key: 'riwaqInnerOct',
      shaftShape: 'octagonal',
      totalHeight: colH,
      baseRadius: 0.56,
      topRadius: 0.47,
      plinthHeight: 1.04,
      plinthRadius: 0.78,
      capitalHeight: 0.94,
      abacusSize: 1.54,
      hvacHeight: 2.45,
      hasSecondHvac: 8.2,
    })
  );
  instantiateRiwaqColumnBatch(
    outerCylCoords,
    createHaramColumnGeometries(archCtx, {
      key: 'riwaqOuterCyl',
      shaftShape: 'cylindrical',
      totalHeight: colH,
      baseRadius: 0.62,
      topRadius: 0.52,
      plinthHeight: 1.14,
      plinthRadius: 0.86,
      capitalHeight: 0.98,
      abacusSize: 1.66,
      hvacHeight: 2.5,
      hasSecondHvac: 8.3,
    })
  );
  instantiateRiwaqColumnBatch(
    outerOctCoords,
    createHaramColumnGeometries(archCtx, {
      key: 'riwaqOuterOct',
      shaftShape: 'octagonal',
      totalHeight: colH,
      baseRadius: 0.62,
      topRadius: 0.52,
      plinthHeight: 1.14,
      plinthRadius: 0.86,
      capitalHeight: 0.98,
      abacusSize: 1.66,
      hvacHeight: 2.5,
      hasSecondHvac: 8.3,
    })
  );

  // Outer Mataf Edge (r = 40.2) & Riwaq Inner Hall (r = 55.4) Zamzam Colmans & Drinking Fountains
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + 0.14;
    const normAng = Math.atan2(Math.sin(ang), Math.cos(ang));
    if (Math.abs(normAng) < 0.48 || Math.abs(normAng + Math.PI / 2) < 0.42) continue;
    if (isNearGateAngle(normAng, 0.15, true)) continue;

    if (i % 2 === 0) {
      colmanRacks.push({
        x: Math.cos(normAng) * 40.3,
        z: Math.sin(normAng) * 40.3,
        rotY: -normAng - Math.PI / 2,
        barrels: 4,
      });
    } else {
      drinkingFountains.push({
        x: Math.cos(normAng) * 40.3,
        z: Math.sin(normAng) * 40.3,
        rotY: -normAng - Math.PI / 2,
        taps: 4,
      });
    }
  }
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + 0.22;
    const normAng = Math.atan2(Math.sin(ang), Math.cos(ang));
    if (Math.abs(normAng) < 0.52 || Math.abs(normAng + Math.PI / 2) < 0.44) continue;
    if (isNearGateAngle(normAng, 0.16, true)) continue;
    if (i % 2 === 0) {
      colmanRacks.push({
        x: Math.cos(normAng) * 55.4,
        z: Math.sin(normAng) * 55.4,
        rotY: -normAng - Math.PI / 2,
        barrels: 4,
      });
    } else {
      drinkingFountains.push({
        x: Math.cos(normAng) * 55.4,
        z: Math.sin(normAng) * 55.4,
        rotY: -normAng - Math.PI / 2,
        taps: 4,
      });
    }
  }

  // Real Multi-Tier Carved Pointed Islamic Arch Bays with Double-Edged Gold Trim along Inner (r = 43.2) & Mid (r = 52.5) Riwaq Rings
  // Cylindrically curved bay & cornice geometries meet edge-to-edge on exact radial seams -> ZERO vertical gaps or cracks
  const bendGeoToCylinder = (
    srcGeo: THREE.BufferGeometry,
    radius: number,
    arcLen: number,
    isStoneWall = false
  ): THREE.BufferGeometry => {
    const geo = srcGeo.clone();
    const pos = geo.getAttribute('position');
    const uv = geo.getAttribute('uv');
    if (pos) {
      for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i);
        const ly = pos.getY(i);
        const lz = pos.getZ(i);
        const theta = lx / radius;
        const radialR = radius + lz;
        pos.setXYZ(
          i,
          radialR * Math.sin(theta),
          ly,
          radialR * Math.cos(theta) - radius
        );
        if (uv && isStoneWall) {
          // 0.25 U per bay * repeat(4, 2) => 1.0 seamless horizontal stone tile per bay
          uv.setXY(i, (lx / arcLen + 0.5) * 0.25, ly / 6.2);
        }
      }
      pos.needsUpdate = true;
      if (uv && isStoneWall) uv.needsUpdate = true;
      geo.computeVertexNormals();
    }
    return track(geo);
  };

  const RIWAQ_INNER_R = 43.2;
  const RIWAQ_INNER_DEPTH = 0.96;
  const RIWAQ_TRIM_DEPTH = 1.06;
  const innerRingCount = 48;
  const innerArcLen = (Math.PI * 2 * RIWAQ_INNER_R) / innerRingCount;
  const innerArchCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < innerRingCount; i++) {
    const ang = (i / innerRingCount) * Math.PI * 2;
    const normAng = Math.atan2(Math.sin(ang), Math.cos(ang));
    innerArchCoords.push([
      Math.cos(normAng) * RIWAQ_INNER_R,
      Math.sin(normAng) * RIWAQ_INNER_R,
      -normAng + Math.PI / 2,
    ]);
  }
  const groundArchBayGeo = bendGeoToCylinder(
    createPointedArchBayGeometry(innerArcLen, 6.2, 4.1, 3.3, 5.35, RIWAQ_INNER_DEPTH),
    RIWAQ_INNER_R,
    innerArcLen,
    true
  );
  const groundArchTrimGeo = bendGeoToCylinder(
    createPointedArchTrimGeometry(4.1, 3.3, 5.35, 0.22, RIWAQ_TRIM_DEPTH),
    RIWAQ_INNER_R,
    innerArcLen
  );
  const upperArchBayGeo = bendGeoToCylinder(
    createPointedArchBayGeometry(innerArcLen, 5.5, 3.85, 2.8, 4.65, RIWAQ_INNER_DEPTH),
    RIWAQ_INNER_R,
    innerArcLen,
    true
  );
  const upperArchTrimGeo = bendGeoToCylinder(
    createPointedArchTrimGeometry(3.85, 2.8, 4.65, 0.20, RIWAQ_TRIM_DEPTH),
    RIWAQ_INNER_R,
    innerArcLen
  );
  const flatInnerCornice = new THREE.BoxGeometry(innerArcLen, 0.28, 1.12, 8, 1, 1);
  const archCorniceGeo = bendGeoToCylinder(flatInnerCornice, RIWAQ_INNER_R, innerArcLen);
  flatInnerCornice.dispose();

  const groundArchInst = track(new THREE.InstancedMesh(groundArchBayGeo, stoneMat, innerArchCoords.length));
  const groundTrimInst = track(new THREE.InstancedMesh(groundArchTrimGeo, goldMat, innerArchCoords.length));
  const upperArchInst = track(new THREE.InstancedMesh(upperArchBayGeo, stoneMat, innerArchCoords.length));
  const upperTrimInst = track(new THREE.InstancedMesh(upperArchTrimGeo, goldMat, innerArchCoords.length));
  const archCorniceInst = track(new THREE.InstancedMesh(archCorniceGeo, goldMat, innerArchCoords.length * 2));

  _dummy.scale.set(1, 1, 1);
  innerArchCoords.forEach(([ax, az, ry], idx) => {
    const cosR = Math.cos(ry);
    const sinR = Math.sin(ry);
    ctx.layout.archPierObbs.push(
      { cx: ax - 2.45 * cosR, cz: az + 2.45 * sinR, halfW: 0.42, halfD: 0.48, rotY: ry },
      { cx: ax + 2.45 * cosR, cz: az - 2.45 * sinR, halfW: 0.42, halfD: 0.48, rotY: ry }
    );

    _dummy.rotation.set(0, ry, 0);
    _dummy.position.set(ax, 0, az);
    _dummy.updateMatrix();
    groundArchInst.setMatrixAt(idx, _dummy.matrix);
    groundTrimInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(ax, 6.2, az);
    _dummy.updateMatrix();
    upperArchInst.setMatrixAt(idx, _dummy.matrix);
    upperTrimInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(ax, 6.18, az);
    _dummy.updateMatrix();
    archCorniceInst.setMatrixAt(idx * 2, _dummy.matrix);

    _dummy.position.set(ax, HARAM_DIMENSIONS.riwaqHeight + 0.12, az);
    _dummy.updateMatrix();
    archCorniceInst.setMatrixAt(idx * 2 + 1, _dummy.matrix);
  });
  [groundArchInst, groundTrimInst, upperArchInst, upperTrimInst, archCorniceInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    matafGroup.add(inst);
  });

  // Middle Arcade Ring (r = 52.5): complete 360-degree curved colonnade & cornice, zero vertical seams
  const midRingR = 52.5;
  const midRingCount = 54;
  const midArcLen = (Math.PI * 2 * midRingR) / midRingCount;
  const midArchCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < midRingCount; i++) {
    const ang = (i / midRingCount) * Math.PI * 2;
    const normAng = Math.atan2(Math.sin(ang), Math.cos(ang));
    midArchCoords.push([
      Math.cos(normAng) * midRingR,
      Math.sin(normAng) * midRingR,
      -normAng + Math.PI / 2,
    ]);
  }
  const midGroundArchGeo = bendGeoToCylinder(
    createPointedArchBayGeometry(midArcLen, 6.2, 4.45, 3.4, 5.4, 0.86),
    midRingR,
    midArcLen,
    true
  );
  const midGroundTrimGeo = bendGeoToCylinder(
    createPointedArchTrimGeometry(4.45, 3.4, 5.4, 0.22, 0.98),
    midRingR,
    midArcLen
  );
  const midUpperArchGeo = bendGeoToCylinder(
    createPointedArchBayGeometry(midArcLen, 5.5, 4.2, 2.8, 4.7, 0.86),
    midRingR,
    midArcLen,
    true
  );
  const midUpperTrimGeo = bendGeoToCylinder(
    createPointedArchTrimGeometry(4.2, 2.8, 4.7, 0.20, 0.98),
    midRingR,
    midArcLen
  );
  const flatMidCornice = new THREE.BoxGeometry(midArcLen, 0.26, 1.02, 8, 1, 1);
  const midCorniceGeo = bendGeoToCylinder(flatMidCornice, midRingR, midArcLen);
  flatMidCornice.dispose();

  const midGroundArchInst = track(new THREE.InstancedMesh(midGroundArchGeo, stoneMat, midArchCoords.length));
  const midGroundTrimInst = track(new THREE.InstancedMesh(midGroundTrimGeo, goldMat, midArchCoords.length));
  const midUpperArchInst = track(new THREE.InstancedMesh(midUpperArchGeo, stoneMat, midArchCoords.length));
  const midUpperTrimInst = track(new THREE.InstancedMesh(midUpperTrimGeo, goldMat, midArchCoords.length));
  const midCorniceInst = track(new THREE.InstancedMesh(midCorniceGeo, goldMat, midArchCoords.length * 2));
  _dummy.scale.set(1, 1, 1);
  midArchCoords.forEach(([ax, az, ry], idx) => {
    const cosR = Math.cos(ry);
    const sinR = Math.sin(ry);
    ctx.layout.archPierObbs.push(
      { cx: ax - 2.62 * cosR, cz: az + 2.62 * sinR, halfW: 0.42, halfD: 0.45, rotY: ry },
      { cx: ax + 2.62 * cosR, cz: az - 2.62 * sinR, halfW: 0.42, halfD: 0.45, rotY: ry }
    );

    _dummy.rotation.set(0, ry, 0);
    _dummy.position.set(ax, 0, az);
    _dummy.updateMatrix();
    midGroundArchInst.setMatrixAt(idx, _dummy.matrix);
    midGroundTrimInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(ax, 6.2, az);
    _dummy.updateMatrix();
    midUpperArchInst.setMatrixAt(idx, _dummy.matrix);
    midUpperTrimInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(ax, 6.18, az);
    _dummy.updateMatrix();
    midCorniceInst.setMatrixAt(idx * 2, _dummy.matrix);

    _dummy.position.set(ax, HARAM_DIMENSIONS.riwaqHeight + 0.12, az);
    _dummy.updateMatrix();
    midCorniceInst.setMatrixAt(idx * 2 + 1, _dummy.matrix);
  });
  [midGroundArchInst, midGroundTrimInst, midUpperArchInst, midUpperTrimInst, midCorniceInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    matafGroup.add(inst);
  });

  // Full 360-degree 2nd-Floor Mezzanine Slab, Coffered Underside Ceiling & Explicit +0.03m-Offset Segmented Marble Balustrade (dado + balusters + rail)
  {
    const mezzShape = new THREE.Shape();
    mezzShape.absarc(0, 0, 56.0, 0, Math.PI * 2, false);
    const mezzHole = new THREE.Path();
    mezzHole.absarc(0, 0, 43.25, Math.PI * 2, 0, true);
    mezzShape.holes.push(mezzHole);

    const mezzGeo = track(new THREE.ExtrudeGeometry(mezzShape, { depth: 0.45, bevelEnabled: false, curveSegments: 72 }));
    mezzGeo.rotateX(Math.PI / 2);
    applyWorldPlanarUvs(mezzGeo, 9.0);
    const mezzMesh = new THREE.Mesh(mezzGeo, roofMatAccent);
    mezzMesh.position.y = 6.17;
    lowerRoofMeshes.push(mezzMesh);
    roofMeshes.push(mezzMesh);
    matafGroup.add(mezzMesh);

    const soffitGeo = track(new THREE.ShapeGeometry(mezzShape, 72));
    soffitGeo.rotateX(Math.PI / 2);
    applyWorldPlanarUvs(soffitGeo, 8.2);
    const soffitMesh = new THREE.Mesh(soffitGeo, ceilingCofferMat);
    soffitMesh.position.y = 5.7;
    lowerRoofMeshes.push(soffitMesh);
    matafGroup.add(soffitMesh);

    // Explicit +0.03m vertical & radial offsets between 2nd-floor balustrade panels and inter-floor marble facade/piers to eliminate Z-fighting
    const balR = RIWAQ_INNER_R - 0.03;
    const flatDadoBay = new THREE.BoxGeometry(3.78, 0.34, 0.32, 6, 1, 1);
    const dadoBayGeo = bendGeoToCylinder(flatDadoBay, balR, 3.78);
    flatDadoBay.dispose();
    const dadoBayInst = track(new THREE.InstancedMesh(dadoBayGeo, roofWhiteMarbleMat, innerRingCount));

    const flatRailBay = new THREE.BoxGeometry(3.8, 0.14, 0.38, 6, 1, 1);
    const railBayGeo = bendGeoToCylinder(flatRailBay, balR, 3.8);
    flatRailBay.dispose();
    const railBayInst = track(new THREE.InstancedMesh(railBayGeo, roofWhiteMarbleMat, innerRingCount));

    // Carved marble balusters strictly inside every upper arch bay (y = 6.69..7.19, starting +0.03m above lower cornice top 6.32)
    const balusterGeo = track(new THREE.CylinderGeometry(0.065, 0.08, 0.5, 8));
    const balusterCount = innerRingCount * 5;
    const balusterInst = track(new THREE.InstancedMesh(balusterGeo, roofWhiteMarbleMat, balusterCount));
    _dummy.scale.set(1, 1, 1);
    let bIdx = 0;
    for (let i = 0; i < innerRingCount; i++) {
      const bayAng = (i / innerRingCount) * Math.PI * 2;
      const normAng = Math.atan2(Math.sin(bayAng), Math.cos(bayAng));
      const ry = -normAng + Math.PI / 2;
      const bx = Math.cos(normAng) * balR;
      const bz = Math.sin(normAng) * balR;

      _dummy.rotation.set(0, ry, 0);
      _dummy.position.set(bx, 6.52, bz);
      _dummy.updateMatrix();
      dadoBayInst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(bx, 7.26, bz);
      _dummy.updateMatrix();
      railBayInst.setMatrixAt(i, _dummy.matrix);

      _dummy.rotation.set(0, 0, 0);
      for (let sub = -2; sub <= 2; sub++) {
        const a = bayAng + sub * 0.017;
        _dummy.position.set(Math.cos(a) * balR, 6.94, Math.sin(a) * balR);
        _dummy.updateMatrix();
        balusterInst.setMatrixAt(bIdx++, _dummy.matrix);
      }
    }
    [dadoBayInst, balusterInst, railBayInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      lowerRoofMeshes.push(inst);
      matafGroup.add(inst);
    });
  }

  // Seamless Full 360-degree Circular Mataf Roof Inner Opening & Plumb Marble Balustrade Parapet (+0.03m vertical & 0.04m radial offset above upper arch cornice)
  const roofInnerParapetShape = new THREE.Shape();
  roofInnerParapetShape.absarc(0, 0, RIWAQ_INNER_R + (RIWAQ_INNER_DEPTH * 0.5 - 0.04), 0, Math.PI * 2, false);
  const roofInnerParapetHole = new THREE.Path();
  roofInnerParapetHole.absarc(0, 0, RIWAQ_INNER_R - (RIWAQ_INNER_DEPTH * 0.5 - 0.04), Math.PI * 2, 0, true);
  roofInnerParapetShape.holes.push(roofInnerParapetHole);

  const roofInnerParapet = new THREE.Mesh(
    track(
      new THREE.ExtrudeGeometry(roofInnerParapetShape, {
        depth: 0.85,
        bevelEnabled: false,
        curveSegments: 72,
      })
    ),
    roofWhiteMarbleMat
  );
  roofInnerParapet.rotation.x = -Math.PI / 2;
  roofInnerParapet.position.y = HARAM_DIMENSIONS.riwaqHeight + 0.29;
  const roofInnerCap = new THREE.Mesh(
    track(new THREE.TorusGeometry(RIWAQ_INNER_R, 0.14, 6, 72)),
    roofGoldMat
  );
  roofInnerCap.rotation.x = Math.PI / 2;
  roofInnerCap.position.y = HARAM_DIMENSIONS.riwaqHeight + 1.17;
  lowerRoofMeshes.push(roofInnerParapet, roofInnerCap);
  matafGroup.add(roofInnerParapet, roofInnerCap);

  // NORTH-WEST CIRCULAR RIWAQ OUTER WALL (r = 62.5) strictly matching NW circular arc from (-62.49, -1.0) to (19.1, -59.5)
  const wallBayCoords: Array<[number, number, number, number]> = [];
  const addWallArc = (startAng: number, endAng: number) => {
    const span = endAng - startAng;
    if (span <= 0.008) return;
    const bayCount = Math.max(1, Math.ceil((span * 62.5) / 4.8));
    const step = span / bayCount;
    for (let k = 0; k < bayCount; k++) {
      const a = startAng + (k + 0.5) * step;
      const bayWidth = step * 62.5 + 0.45;
      wallBayCoords.push([Math.cos(a) * 62.5, Math.sin(a) * 62.5, -a + Math.PI / 2, bayWidth]);
    }
  };

  const g70Ang = Math.atan2(-6, -63.5) + Math.PI * 2; // 3.236
  const g62Ang = Math.atan2(-34, -54) + Math.PI * 2; // 3.703
  const g45Ang = Math.PI * 1.5; // 4.7124
  const angFahdNorth = Math.atan2(-1.0, -62.49) + Math.PI * 2; // 3.1576
  const angG53Path = Math.atan2(-60, -39) + Math.PI * 2; // 4.136
  const angNeJoin = Math.atan2(-59.5, 19.1) + Math.PI * 2; // 5.0229

  addWallArc(angFahdNorth, g70Ang - 0.044);
  addWallArc(g70Ang + 0.044, g62Ang - 0.072);
  addWallArc(g62Ang + 0.072, angG53Path - 0.045);
  addWallArc(angG53Path + 0.045, g45Ang - 0.078);
  addWallArc(g45Ang + 0.078, angNeJoin);

  const baseBayW = 5.3;
  const wallBodyGeo = track(new THREE.BoxGeometry(baseBayW, 14.0, 1.38));
  const wallDadoGeo = track(new THREE.BoxGeometry(baseBayW + 0.05, 2.2, 1.52));
  const wallWinGeo = track(new THREE.BoxGeometry(3.2, 6.8, 1.54));
  const wallWinFrameGeo = track(new THREE.BoxGeometry(3.58, 7.2, 1.46));
  const wallWinSillGeo = track(new THREE.BoxGeometry(3.78, 0.28, 1.74));
  const wallCorniceGeo = track(new THREE.BoxGeometry(baseBayW + 0.06, 0.45, 1.65));
  const wallMerlonGeo = track(new THREE.BoxGeometry(1.1, 1.15, 0.85));

  const wallBodyInst = track(new THREE.InstancedMesh(wallBodyGeo, stoneMat, wallBayCoords.length));
  const wallDadoInst = track(new THREE.InstancedMesh(wallDadoGeo, warmGraniteMat, wallBayCoords.length));
  const wallWinInst = track(new THREE.InstancedMesh(wallWinGeo, mashrabiyaMat, wallBayCoords.length));
  const wallWinFrameInst = track(new THREE.InstancedMesh(wallWinFrameGeo, whiteMarbleMat, wallBayCoords.length));
  const wallWinSillInst = track(new THREE.InstancedMesh(wallWinSillGeo, goldMat, wallBayCoords.length));
  const wallCorniceInst = track(new THREE.InstancedMesh(wallCorniceGeo, whiteMarbleMat, wallBayCoords.length));
  const wallMerlonInst = track(new THREE.InstancedMesh(wallMerlonGeo, whiteMarbleMat, wallBayCoords.length * 3));

  wallBayCoords.forEach(([wx, wz, ry, bayW], idx) => {
    const sx = bayW / baseBayW;
    _dummy.position.set(wx, 7.0, wz);
    _dummy.rotation.set(0, ry, 0);
    _dummy.scale.set(sx, 1, 1);
    _dummy.updateMatrix();
    wallBodyInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(wx, 1.1, wz);
    _dummy.updateMatrix();
    wallDadoInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(wx, 14.1, wz);
    _dummy.updateMatrix();
    wallCorniceInst.setMatrixAt(idx, _dummy.matrix);

    const winScale = Math.min(1.15, sx);
    _dummy.position.set(wx, 7.2, wz);
    _dummy.scale.set(winScale, 1, 1);
    _dummy.updateMatrix();
    wallWinInst.setMatrixAt(idx, _dummy.matrix);
    wallWinFrameInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(wx, 3.6, wz);
    _dummy.updateMatrix();
    wallWinSillInst.setMatrixAt(idx, _dummy.matrix);

    // 3 crenellated parapet merlons crowning each wall bay
    _dummy.scale.set(1, 1, 1);
    for (let m = -1; m <= 1; m++) {
      const tx = wx + Math.cos(ry) * (m * bayW * 0.31);
      const tz = wz - Math.sin(ry) * (m * bayW * 0.31);
      _dummy.position.set(tx, 14.75, tz);
      _dummy.updateMatrix();
      wallMerlonInst.setMatrixAt(idx * 3 + (m + 1), _dummy.matrix);
    }
  });
  [
    wallBodyInst,
    wallDadoInst,
    wallWinInst,
    wallWinFrameInst,
    wallWinSillInst,
    wallCorniceInst,
    wallMerlonInst,
  ].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    matafGroup.add(inst);
  });

  // Multi-Tier Brass & Crystal Haram Chandeliers inside Riwaq Colonnades (Full 360-degree Ground & Upper Galleries)
  {
    const chandelierCoords: Array<[number, number, number, number]> = [];
    for (let i = 0; i < 28; i++) {
      const ang = ((i + 0.5) / 28) * Math.PI * 2;
      const normAng = Math.atan2(Math.sin(ang), Math.cos(ang));
      chandelierCoords.push([Math.cos(normAng) * 47.5, 4.45, Math.sin(normAng) * 47.5, -normAng]);
      chandelierCoords.push([Math.cos(normAng) * 47.5, 9.15, Math.sin(normAng) * 47.5, -normAng]);
    }
    if (chandelierCoords.length > 0) {
      const { brassGeo, glowGeo } = createHaramChandelierGeos(archCtx, 0.92);
      const chandBrassInst = track(new THREE.InstancedMesh(brassGeo, roofGoldMat, chandelierCoords.length));
      const chandGlowInst = track(new THREE.InstancedMesh(glowGeo, roofLampGlowMat, chandelierCoords.length));
      _dummy.scale.set(1, 1, 1);
      chandelierCoords.forEach(([cx, cy, cz, ry], idx) => {
        _dummy.position.set(cx, cy, cz);
        _dummy.rotation.set(0, ry, 0);
        _dummy.updateMatrix();
        chandBrassInst.setMatrixAt(idx, _dummy.matrix);
        chandGlowInst.setMatrixAt(idx, _dummy.matrix);
      });
      chandBrassInst.instanceMatrix.needsUpdate = true;
      chandGlowInst.instanceMatrix.needsUpdate = true;
      chandBrassInst.computeBoundingSphere();
      chandGlowInst.computeBoundingSphere();
      lowerRoofMeshes.push(chandBrassInst, chandGlowInst);
      matafGroup.add(chandBrassInst, chandGlowInst);
    }
  }

  // =========================================================================
  // 4A. TIER 1: FULL 360-DEGREE RIWAQ ROOF DECK, COFFERED CEILING & OTTOMAN SAUCER DOMES
  // =========================================================================
  const riwaqEastAng = 0.58; // ~33.2°
  const riwaqJoinX = Math.cos(riwaqEastAng) * 56.2;
  const riwaqJoinY = Math.sin(riwaqEastAng) * 56.2;
  const riwaqRoofShape = new THREE.Shape();
  riwaqRoofShape.moveTo(59.4, -riwaqJoinY);
  riwaqRoofShape.lineTo(59.4, riwaqJoinY);
  riwaqRoofShape.lineTo(riwaqJoinX, riwaqJoinY);
  riwaqRoofShape.absarc(0, 0, 56.2, riwaqEastAng, Math.PI * 2 - riwaqEastAng, false);
  riwaqRoofShape.closePath();

  const riwaqInnerHole = new THREE.Path();
  riwaqInnerHole.absarc(0, 0, 43.25, Math.PI * 2, 0, true);
  riwaqRoofShape.holes.push(riwaqInnerHole);

  const riwaqRoofGeo = track(
    new THREE.ExtrudeGeometry(riwaqRoofShape, {
      depth: 1.0,
      bevelEnabled: false,
      curveSegments: 72,
    })
  );
  riwaqRoofGeo.rotateX(-Math.PI / 2);
  applyWorldPlanarUvs(riwaqRoofGeo, 10.0);
  const riwaqRoof = new THREE.Mesh(riwaqRoofGeo, roofMatAccent);
  riwaqRoof.position.y = 10.5;
  lowerRoofMeshes.push(riwaqRoof);
  roofMeshes.push(riwaqRoof);
  matafGroup.add(riwaqRoof);

  // Coffered Islamic Ceiling Soffit on Tier 1 Riwaq Underside (y = 10.46)
  const riwaqCeilingGeo = track(new THREE.ShapeGeometry(riwaqRoofShape, 72));
  riwaqCeilingGeo.rotateX(-Math.PI / 2);
  applyWorldPlanarUvs(riwaqCeilingGeo, 8.2);
  const riwaqCeilingMesh = new THREE.Mesh(riwaqCeilingGeo, ceilingCofferMat);
  riwaqCeilingMesh.position.y = 10.46;
  lowerRoofMeshes.push(riwaqCeilingMesh);
  matafGroup.add(riwaqCeilingMesh);

  // Complete 360-degree Double Ring of Ottoman / Abbasid White Saucer Domes crowning the Mataf Riwaq Roof
  {
    const ottomanDomeBayCoords: Array<[number, number, number]> = [];
    [46.8, 51.6].forEach((dRadius, ringIdx) => {
      const dCount = ringIdx === 0 ? 48 : 52;
      for (let i = 0; i < dCount; i++) {
        const ang = ((i + 0.5) / dCount) * Math.PI * 2;
        const normAng = Math.atan2(Math.sin(ang), Math.cos(ang));
        ottomanDomeBayCoords.push([Math.cos(normAng) * dRadius, Math.sin(normAng) * dRadius, -normAng]);
      }
    });

    if (ottomanDomeBayCoords.length > 0) {
      const { drumGeo, domeGeo, soffitGeo, finialGeo } = createOttomanSaucerDomeGeos(archCtx, 4.35, 1.92);
      const dDrumInst = track(new THREE.InstancedMesh(drumGeo, roofStoneMat, ottomanDomeBayCoords.length));
      const dDomeInst = track(new THREE.InstancedMesh(domeGeo, roofDomeMat, ottomanDomeBayCoords.length));
      const dSoffitInst = track(new THREE.InstancedMesh(soffitGeo, domeSoffitMat, ottomanDomeBayCoords.length));
      const dFinialInst = track(new THREE.InstancedMesh(finialGeo, roofGoldMat, ottomanDomeBayCoords.length));

      _dummy.scale.set(1, 1, 1);
      ottomanDomeBayCoords.forEach(([dx, dz, ry], idx) => {
        _dummy.rotation.set(0, ry, 0);
        _dummy.position.set(dx, 11.48, dz);
        _dummy.updateMatrix();
        dDrumInst.setMatrixAt(idx, _dummy.matrix);
        dDomeInst.setMatrixAt(idx, _dummy.matrix);
        dFinialInst.setMatrixAt(idx, _dummy.matrix);

        _dummy.position.set(dx, 10.42, dz);
        _dummy.updateMatrix();
        dSoffitInst.setMatrixAt(idx, _dummy.matrix);
      });
      [dDrumInst, dDomeInst, dSoffitInst, dFinialInst].forEach((inst) => {
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        lowerRoofMeshes.push(inst);
        matafGroup.add(inst);
      });
    }
  }

  // =========================================================================
  // 4B. TIER 2: DEEP SOUTH & WEST SAUDI EXPANSION WINGS, ROOFTOP ZONING,
  //     8–11 COLUMN BAYS, POINTED NAVES, DOMES, CHANDELIERS & MUSHAF STANDS
  // =========================================================================
  const fahdWingGroup = new THREE.Group();
  root.add(fahdWingGroup);

  // Clean Marble Floor Paving inside the Open Western Courtyard (x = -86..-62.5)
  const westCourtGeo = track(new THREE.BoxGeometry(26, 0.1, 58));
  applyMatafWorldBoxUvs(westCourtGeo, -74, 0.03, -30);
  const westCourtFloor = new THREE.Mesh(westCourtGeo, plazaMat);
  westCourtFloor.position.set(-74, 0.03, -30);
  westCourtFloor.userData.ignoreCameraOcclusion = true;
  fahdWingGroup.add(westCourtFloor);

  const saudiRoofShape = new THREE.Shape();
  buildOuterMosqueShape(saudiRoofShape);
  const saudiInnerHole = new THREE.Path();
  const sHoleAng = 0.58;
  const sHoleX = Math.cos(sHoleAng) * 54.6;
  const sHoleY = Math.sin(sHoleAng) * 54.6;
  saudiInnerHole.moveTo(58.8, -sHoleY);
  saudiInnerHole.lineTo(sHoleX, -sHoleY);
  saudiInnerHole.absarc(0, 0, 54.6, Math.PI * 2 - sHoleAng, sHoleAng, true);
  saudiInnerHole.lineTo(58.8, sHoleY);
  saudiInnerHole.closePath();
  saudiRoofShape.holes.push(saudiInnerHole);

  const saudiRoofGeo = track(
    new THREE.ExtrudeGeometry(saudiRoofShape, {
      depth: 1.45,
      bevelEnabled: false,
      curveSegments: 48,
    })
  );
  saudiRoofGeo.rotateX(-Math.PI / 2);
  applyWorldPlanarUvs(saudiRoofGeo, 10.0);
  const saudiRoof = new THREE.Mesh(saudiRoofGeo, roofMatStandard);
  saudiRoof.position.y = 12.55;
  upperRoofMeshes.push(saudiRoof);
  roofMeshes.push(saudiRoof);
  fahdWingGroup.add(saudiRoof);

  // Coffered Islamic Ceiling Soffit on Tier 2 Saudi Terrace Underside (y = 12.50)
  const saudiCeilingGeo = track(new THREE.ShapeGeometry(saudiRoofShape, 48));
  saudiCeilingGeo.rotateX(-Math.PI / 2);
  applyWorldPlanarUvs(saudiCeilingGeo, 9.0);
  const saudiCeilingMesh = new THREE.Mesh(saudiCeilingGeo, ceilingCofferMat);
  saudiCeilingMesh.position.y = 12.50;
  upperRoofMeshes.push(saudiCeilingMesh);
  fahdWingGroup.add(saudiCeilingMesh);

  // --- Rooftop Prayer Sections (مصليات) & Pedestrian Walkways (ممرات مشاة) atop Tier 2 Roof (y = 14.03m+) ---
  const addRoofZone = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    isWalkway: boolean,
    yLevel?: number,
    order?: number
  ) => {
    const geo = track(new THREE.PlaneGeometry(w, d));
    geo.rotateX(-Math.PI / 2);
    applyWorldPlanarUvs(geo, isWalkway ? 5.2 : 9.0);
    const mesh = new THREE.Mesh(geo, isWalkway ? rooftopWalkwayMat : roofMatAccent);
    mesh.position.set(cx, yLevel ?? (isWalkway ? 14.055 : 14.028), cz);
    mesh.renderOrder = order ?? (isWalkway ? 2 : 1);
    upperRoofMeshes.push(mesh);
    fahdWingGroup.add(mesh);
  };
  // Prayer sections across deep South Wing (flanking Gate 1 & Gate 5 pedestrian avenues)
  addRoofZone(-31.5, 69.5, 25.0, 21.0, false);
  addRoofZone(7.5, 69.5, 23.0, 21.0, false);
  addRoofZone(44.5, 65.5, 16.0, 12.0, false);
  addRoofZone(-59.5, 58.0, 16.0, 14.0, false);
  // Prayer sections across deep King Fahd West Wing (flanking Gate 79 avenue)
  addRoofZone(-72.0, 10.0, 20.0, 16.0, false);
  addRoofZone(-72.0, 38.0, 20.0, 16.0, false);
  // Crisp marble pedestrian circulation walkways on Tier 2 roof (distinct non-overlapping elevations)
  addRoofZone(-14.0, 56.8, 72.0, 3.8, true, 14.048, 2); // Inner South rooftop promenade (z = 54.9..58.7)
  addRoofZone(-10.0, 70.725, 5.6, 24.05, true, 14.068, 3); // South Gate 1 avenue (starts flush at z = 58.7, zero overlap)
  addRoofZone(26.0, 69.5, 4.4, 26.5, true, 14.068, 3); // South Gate 5 avenue
  addRoofZone(-70.5, 24.0, 27.5, 5.6, true, 14.068, 3); // West King Fahd avenue
  addRoofZone(-60.0, 58.0, 4.4, 17.5, true, 14.068, 3); // SW Gate 88 avenue

  // Solid circular step-up fascia sealing Tier 1 Riwaq (y=11.5) to Tier 2 Saudi Terrace (y=14.0) at r=54.6..55.2
  const saudiStepShape = new THREE.Shape();
  const stepStartX = Math.cos(sHoleAng) * 55.2;
  const stepStartY = Math.sin(sHoleAng) * 55.2;
  saudiStepShape.moveTo(stepStartX, stepStartY);
  saudiStepShape.absarc(0, 0, 55.2, sHoleAng, Math.PI * 2 - sHoleAng, false);
  saudiStepShape.lineTo(Math.cos(sHoleAng) * 54.6, -sHoleY);
  saudiStepShape.absarc(0, 0, 54.6, Math.PI * 2 - sHoleAng, sHoleAng, true);
  saudiStepShape.closePath();
  const saudiStepWall = new THREE.Mesh(
    track(new THREE.ExtrudeGeometry(saudiStepShape, { depth: 2.52, bevelEnabled: false, curveSegments: 56 })),
    roofWhiteMarbleMat
  );
  saudiStepWall.rotation.x = -Math.PI / 2;
  saudiStepWall.position.y = 11.45;
  upperRoofMeshes.push(saudiStepWall);
  fahdWingGroup.add(saudiStepWall);

  // Inner step-up white marble parapet separating Tier 1 Riwaq (11.5m) and Tier 2 Saudi Terrace (14.0m)
  const tierStepParapet = new THREE.Mesh(
    track(new THREE.TorusGeometry(54.8, 0.34, 6, 64, Math.PI * 2 - 1.16)),
    roofWhiteMarbleMat
  );
  tierStepParapet.rotation.x = Math.PI / 2;
  tierStepParapet.rotation.z = 0.58;
  tierStepParapet.position.y = 14.25;
  upperRoofMeshes.push(tierStepParapet);
  fahdWingGroup.add(tierStepParapet);

  // Outer Roof Edge Marble Balustrade Parapets around South, SE, SW & King Fahd West Terraces
  const addRoofEdgeParapet = (x1: number, z1: number, x2: number, z2: number, yBase = 14.0) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.8) return;
    const ry = Math.atan2(dx, dz) - Math.PI / 2;
    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(len, 0.92, 0.42)), roofWhiteMarbleMat);
    rail.position.set((x1 + x2) / 2, yBase + 0.46, (z1 + z2) / 2);
    rail.rotation.y = ry;
    const cap = new THREE.Mesh(track(new THREE.BoxGeometry(len + 0.1, 0.14, 0.52)), roofGoldMat);
    cap.position.set((x1 + x2) / 2, yBase + 0.98, (z1 + z2) / 2);
    cap.rotation.y = ry;
    upperRoofMeshes.push(rail, cap);
    fahdWingGroup.add(rail, cap);
  };

  // King Fahd West Wing Outer Arched Facades (x = -86, z = -1..+48)
  buildArchedSaudiWall(fahdWingGroup, -86.0, -1.0, -86.0, 14.7, 14.0, 5.2);
  buildArchedSaudiWall(fahdWingGroup, -86.0, 33.3, -86.0, 48.0, 14.0, 4.9);
  buildArchedSaudiWall(fahdWingGroup, -86.0, -1.0, -62.49, -1.0, 14.0, 4.7);
  buildArchedSaudiWall(fahdWingGroup, -86.0, 48.0, -72.0, 48.0, 14.0, 4.6);

  // Deep SW Step & Bab Ibrahim (gate-88 at [-60, 0, 68]) Outer Arched Facades
  buildArchedSaudiWall(fahdWingGroup, -72.0, 48.0, -72.0, 68.0, 14.0, 5.0);
  buildArchedSaudiWall(fahdWingGroup, -72.0, 68.0, -64.8, 68.0, 14.0, 3.6);
  buildArchedSaudiWall(fahdWingGroup, -55.2, 68.0, -48.0, 68.0, 14.0, 3.6);
  buildArchedSaudiWall(fahdWingGroup, -48.0, 68.0, -48.0, 84.0, 14.0, 5.3);

  // Deep South King Abdulaziz (gate-1 at [-10, 84]) & Bab Ajyad (gate-5 at [26, 84]) Outer Arched Facades
  buildArchedSaudiWall(fahdWingGroup, -48.0, 84.0, -19.3, 84.0, 14.0, 5.4);
  buildArchedSaudiWall(fahdWingGroup, -0.7, 84.0, 21.2, 84.0, 14.0, 5.4);
  buildArchedSaudiWall(fahdWingGroup, 30.8, 84.0, 38.0, 84.0, 14.0, 3.6);

  // SE Step & Bab Ismail (gate-8 at [48.5, 74]) Outer Arched Facades
  buildArchedSaudiWall(fahdWingGroup, 38.0, 84.0, 38.0, 74.0, 14.0, 5.0);
  buildArchedSaudiWall(fahdWingGroup, 38.0, 74.0, 43.7, 74.0, 14.0, 2.8);
  buildArchedSaudiWall(fahdWingGroup, 53.3, 74.0, 59.4, 74.0, 14.0, 3.0);

  // Rooftop Parapets flanking West, SW, South, and SE Roof Edges (y = 14.0)
  addRoofEdgeParapet(-85.5, -0.8, -62.5, -0.8);
  addRoofEdgeParapet(-85.5, -0.8, -85.5, 47.6);
  addRoofEdgeParapet(-85.5, 47.6, -71.6, 47.6);
  addRoofEdgeParapet(-71.6, 47.6, -71.6, 67.6);
  addRoofEdgeParapet(-71.6, 67.6, -47.6, 67.6);
  addRoofEdgeParapet(-47.6, 67.6, -47.6, 83.6);
  addRoofEdgeParapet(-47.6, 83.6, 37.6, 83.6);
  addRoofEdgeParapet(37.6, 83.6, 37.6, 73.6);
  addRoofEdgeParapet(37.6, 73.6, 58.9, 73.6);

  // --- Deep Multi-Bay Column Grids (Cylindrical & Octagonal Alternating) across South & West Halls ---
  {
    const saudiCylCols: Array<[number, number, number]> = [];
    const saudiOctCols: Array<[number, number, number]> = [];
    const seenColKey = new Set<string>();

    const tryAddSaudiCol = (px: number, pz: number, colIdx: number, rowIdx: number) => {
      const k = `${Math.round(px * 2)}:${Math.round(pz * 2)}`;
      if (seenColKey.has(k)) return;
      // Exclude ceremonial gate naves, widened interior gate entry zones & Safa marble walkway
      if (isInsideAnyGateCorridor(px, pz, 0.5)) return;
      if (pz > 40 && Math.abs(px + 10) < 5.4) return; // Gate 1 South nave
      if (pz > 40 && Math.abs(px - 26) < 4.2) return; // Gate 5 aisle
      if (pz > 40 && px > 41 && Math.abs(px - 48.5) < 4.6) return; // Gate 8 aisle
      if (px < -40 && Math.abs(pz - 24) < 5.4) return; // Gate 79 King Fahd nave
      if (pz > 42 && px < -44 && Math.abs(px + 60) < 4.6) return; // Gate 88 SW aisle
      if (px > 34 && pz > 38 && pz < 62 && px < 59.5) return; // Safa marble corridor

      seenColKey.add(k);
      const entry: [number, number, number] = [px, pz, 0];
      pillarPositions.push(entry);
      if ((colIdx + rowIdx) % 2 === 0) saudiCylCols.push(entry);
      else saudiOctCols.push(entry);
    };

    // King Fahd West Wing Deep Grid (x = -58..-82.5, z = 3..45) -> 8 to 10 consecutive bays from Mataf!
    const fahdXs = [-58.5, -64.0, -69.5, -75.0, -80.5];
    const fahdZs = [3.5, 9.2, 15.0, 18.8, 29.2, 33.2, 39.0, 44.5];
    fahdXs.forEach((fx, xi) => {
      fahdZs.forEach((fz, zi) => {
        if (Math.hypot(fx, fz) < 60.2) return; // avoid overlap with outer Riwaq ring
        tryAddSaudiCol(fx, fz, xi, zi);
      });
    });

    // Deep South King Abdulaziz + SW + SE Grid (z = 59..80.5) -> 9 to 11 consecutive bays deep!
    const southZs = [60.0, 65.5, 71.0, 76.2, 80.5];
    const southXs = [-67, -61.5, -56, -50.5, -44, -38.5, -33, -27.5, -22, -16, -4, 2, 8, 14, 20, 32, 37, 42, 54.5];
    southXs.forEach((sx, xi) => {
      southZs.forEach((sz, zi) => {
        // Clamp strictly inside stepped South/SW/SE boundary
        if (sx < -48 && sz > 65.5) return;
        if (sx > 38 && sz > 71.5) return;
        if (Math.hypot(sx, sz) < 60.2) return; // keep outer Riwaq ring clean
        tryAddSaudiCol(sx, sz, xi, zi);
      });
    });

    instantiateRiwaqColumnBatch(
      saudiCylCols,
      createHaramColumnGeometries(archCtx, {
        key: 'kingFahdCyl',
        shaftShape: 'cylindrical',
        totalHeight: 12.55,
        baseRadius: 0.60,
        topRadius: 0.50,
        plinthHeight: 1.15,
        plinthRadius: 0.86,
        capitalHeight: 1.05,
        abacusSize: 1.65,
        hvacHeight: 2.55,
        hasSecondHvac: 8.6,
      }),
      fahdWingGroup
    );
    instantiateRiwaqColumnBatch(
      saudiOctCols,
      createHaramColumnGeometries(archCtx, {
        key: 'kingFahdOct',
        shaftShape: 'octagonal',
        totalHeight: 12.55,
        baseRadius: 0.60,
        topRadius: 0.50,
        plinthHeight: 1.15,
        plinthRadius: 0.86,
        capitalHeight: 1.05,
        abacusSize: 1.65,
        hvacHeight: 2.55,
        hasSecondHvac: 8.6,
      }),
      fahdWingGroup
    );

    // Grand Double-Edged Pointed Arch Arcades flanking King Fahd Nave (z = 18.8 & 29.2) & South Royal Nave (x = -15.6 & -4.4)
    const naveArchCoords: Array<[number, number, number]> = [];
    [-80.2, -73.6, -67.0, -60.4].forEach((nx) => {
      [18.8, 29.2].forEach((nz) => {
        naveArchCoords.push([nx, nz, 0]);
      });
    });
    [59.0, 65.6, 72.2, 78.8].forEach((sz) => {
      [-15.5, -4.5].forEach((sx) => {
        naveArchCoords.push([sx, sz, Math.PI / 2]);
      });
    });
    const fNaveArchGeo = createPointedArchBayGeometry(6.6, 12.5, 4.9, 6.2, 10.6, 0.92);
    const fNaveTrimGeo = createPointedArchTrimGeometry(4.9, 6.2, 10.6, 0.24, 1.04);
    const fNaveInst = track(new THREE.InstancedMesh(fNaveArchGeo, stoneMat, naveArchCoords.length));
    const fNaveTrimInst = track(new THREE.InstancedMesh(fNaveTrimGeo, goldMat, naveArchCoords.length));
    _dummy.scale.set(1, 1, 1);
    naveArchCoords.forEach(([ax, az, ry], idx) => {
      _dummy.position.set(ax, 0, az);
      _dummy.rotation.set(0, ry, 0);
      _dummy.updateMatrix();
      fNaveInst.setMatrixAt(idx, _dummy.matrix);
      fNaveTrimInst.setMatrixAt(idx, _dummy.matrix);

      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      for (const offX of [-2.875, 2.875]) {
        ctx.layout.archPierObbs.push({
          cx: ax + offX * cosY,
          cz: az - offX * sinY,
          halfW: 0.46,
          halfD: 0.50,
          rotY: ry,
        });
      }
    });
    [fNaveInst, fNaveTrimInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      fahdWingGroup.add(inst);
    });

    // Coffered ceiling structural beams across King Fahd West & Deep South Halls
    const fBeamLongGeo = track(new THREE.BoxGeometry(0.62, 0.54, 46));
    fahdXs.forEach((fx) => {
      const fBeam = new THREE.Mesh(fBeamLongGeo, roofStoneMat);
      fBeam.position.set(fx, 12.24, 24.0);
      upperRoofMeshes.push(fBeam);
      fahdWingGroup.add(fBeam);
    });
    const sBeamCrossGeo = track(new THREE.BoxGeometry(86, 0.54, 0.62));
    [60.0, 65.5, 71.0, 76.2].forEach((sz) => {
      const sBeam = new THREE.Mesh(sBeamCrossGeo, roofStoneMat);
      sBeam.position.set(-5.0, 12.24, sz);
      upperRoofMeshes.push(sBeam);
      fahdWingGroup.add(sBeam);
    });

    // Multi-Tier Brass & Crystal Chandeliers illuminating Deep King Fahd West & South Halls
    const fChandPositions: Array<[number, number]> = [
      // King Fahd West Nave & Bays
      [-76, 24], [-68, 24], [-60, 24],
      [-72, 12], [-64, 12], [-72, 36], [-64, 36],
      // South King Abdulaziz Royal Nave & Deep Prayer Bays
      [-10, 76], [-10, 66], [-10, 56],
      [-32, 68], [-22, 74], [6, 74], [18, 68], [26, 74], [-58, 58],
    ];
    const { brassGeo, glowGeo } = createHaramChandelierGeos(archCtx, 1.18);
    const fChandBrass = track(new THREE.InstancedMesh(brassGeo, roofGoldMat, fChandPositions.length));
    const fChandGlow = track(new THREE.InstancedMesh(glowGeo, roofLampGlowMat, fChandPositions.length));
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    fChandPositions.forEach(([cx, cz], idx) => {
      _dummy.position.set(cx, 10.65, cz);
      _dummy.updateMatrix();
      fChandBrass.setMatrixAt(idx, _dummy.matrix);
      fChandGlow.setMatrixAt(idx, _dummy.matrix);
    });
    fChandBrass.instanceMatrix.needsUpdate = true;
    fChandGlow.instanceMatrix.needsUpdate = true;
    fChandBrass.computeBoundingSphere();
    fChandGlow.computeBoundingSphere();
    upperRoofMeshes.push(fChandBrass, fChandGlow);
    fahdWingGroup.add(fChandBrass, fChandGlow);

    // Instanced Wooden Haram Quran Mushaf Stands neatly placed beside prayer hall piers
    const mushafStandCoords: Array<[number, number, number]> = [
      // South Deep Wing
      [-33, 66.8, Math.PI], [-22, 66.8, Math.PI], [2, 66.8, Math.PI], [14, 66.8, Math.PI],
      [-33, 77.5, Math.PI], [-22, 77.5, Math.PI], [2, 77.5, Math.PI], [14, 77.5, Math.PI],
      [-56, 58.2, Math.PI], [37, 66.8, Math.PI],
      // West King Fahd Wing
      [-64, 10.5, Math.PI / 2], [-75, 10.5, Math.PI / 2],
      [-64, 38.0, Math.PI / 2], [-75, 38.0, Math.PI / 2],
      // Riwaq & North Wing inner rows
      [0, -49.5, 0], [-22, -46.0, 0], [22, -46.0, 0],
      [-38, 36.0, Math.PI / 4], [38, 36.0, -Math.PI / 4],
      [-32, -68.0, 0], [32, -68.0, 0], [-32, -88.0, 0], [32, -88.0, 0],
    ];
    const { woodGeo: mushafWoodGeo, pageGeo: mushafPageGeo } = createHaramMushafStandGeos(archCtx);
    const mushafWoodInst = track(new THREE.InstancedMesh(mushafWoodGeo, mushafWoodMat, mushafStandCoords.length));
    const mushafPageInst = track(new THREE.InstancedMesh(mushafPageGeo, mushafPageMat, mushafStandCoords.length));
    _dummy.scale.set(1, 1, 1);
    mushafStandCoords.forEach(([mx, mz, ry], idx) => {
      _dummy.position.set(mx, 0.09, mz);
      _dummy.rotation.set(0, ry, 0);
      _dummy.updateMatrix();
      mushafWoodInst.setMatrixAt(idx, _dummy.matrix);
      mushafPageInst.setMatrixAt(idx, _dummy.matrix);
      mushafStands.push({ x: mx, z: mz, rotY: ry });
    });
    mushafWoodInst.instanceMatrix.needsUpdate = true;
    mushafPageInst.instanceMatrix.needsUpdate = true;
    mushafWoodInst.computeBoundingSphere();
    mushafPageInst.computeBoundingSphere();
    fahdWingGroup.add(mushafWoodInst, mushafPageInst);
  }

  colmanRacks.push(
    { x: -83.8, z: 7.5, rotY: Math.PI / 2, barrels: 4 },
    { x: -83.8, z: 39.5, rotY: Math.PI / 2, barrels: 4 },
    { x: -24.5, z: 79.0, rotY: Math.PI, barrels: 4 },
    { x: 14.5, z: 79.0, rotY: Math.PI, barrels: 4 }
  );
  drinkingFountains.push(
    { x: -83.8, z: 13.5, rotY: Math.PI / 2, taps: 4 },
    { x: -83.8, z: 34.5, rotY: Math.PI / 2, taps: 4 },
    { x: 4.5, z: 79.0, rotY: Math.PI, taps: 4 }
  );

  // Signature Aligned White Ottoman Domes on NW Terrace + Elevated Nave Domes on South & West Rooftops
  [
    [-49.5, -26.0],
    [-51.5, -18.0],
    [-53.0, -10.0],
    [-54.0, -2.0],
  ].forEach(([dx, dz]) => {
    const d = createSaudiRibbedDome(archCtx, 2.55, 1.2, {
      ribCount: 16,
      finialScale: 0.42,
      sideSegments: 18,
      useRoofMats: true,
    });
    d.position.set(dx, 14.0, dz);
    upperRoofMeshes.push(d);
    fahdWingGroup.add(d);
  });

  // Grand Elevated Calligraphy Interior Domes crowning South King Abdulaziz Nave & West King Fahd Nave
  [
    { x: -10.0, z: 70.0, r: 5.2, dh: 2.2 },
    { x: -28.0, z: 72.0, r: 2.8, dh: 1.2 },
    { x: 10.0, z: 72.0, r: 2.8, dh: 1.2 },
    { x: -70.0, z: 24.0, r: 5.2, dh: 2.2 },
  ].forEach(({ x, z, r, dh }) => {
    const d = createSaudiRibbedDome(archCtx, r, dh, {
      ribCount: 16,
      finialScale: r > 4 ? 0.85 : 0.45,
      sideSegments: r > 4 ? 12 : 16,
      useRoofMats: true,
    });
    d.position.set(x, 14.0, z);
    upperRoofMeshes.push(d);
    fahdWingGroup.add(d);
  });

  // Stepped Rooftop Nave Monitors over King Fahd Axis (z = 24) & King Abdulaziz Axis (x = -10)
  const fahdAxisDeckGeo = track(new THREE.BoxGeometry(26, 0.52, 14));
  applyWorldPlanarUvs(fahdAxisDeckGeo, 10.0);
  const fahdAxisDeck = new THREE.Mesh(fahdAxisDeckGeo, roofMatAccent);
  fahdAxisDeck.position.set(-70, 14.28, 24);
  upperRoofMeshes.push(fahdAxisDeck);
  fahdWingGroup.add(fahdAxisDeck);

  const southAxisDeckGeo = track(new THREE.BoxGeometry(16, 0.52, 24));
  applyWorldPlanarUvs(southAxisDeckGeo, 10.0);
  const southAxisDeck = new THREE.Mesh(southAxisDeckGeo, roofMatAccent);
  southAxisDeck.position.set(-10, 14.28, 70);
  upperRoofMeshes.push(southAxisDeck);
  fahdWingGroup.add(southAxisDeck);

  // SE Viewing Arcade facing Bab Al-Safa Portal inside the South-East Gallery (x = 56.1, z = 53..59)
  {
    const seLowerArch = new THREE.Mesh(
      createPointedArchBayGeometry(6.6, 7.0, 5.1, 3.8, 6.2, 1.05),
      stoneMat
    );
    seLowerArch.position.set(56.1, 0, 57.8);
    const seUpperArch = new THREE.Mesh(
      createPointedArchBayGeometry(6.6, 7.0, 4.9, 3.6, 6.2, 0.95),
      stoneMat
    );
    seUpperArch.position.set(56.1, 7.0, 57.8);
    const seCornice = new THREE.Mesh(track(new THREE.BoxGeometry(6.7, 0.5, 1.45)), whiteMarbleMat);
    seCornice.position.set(56.1, 14.18, 57.8);
    fahdWingGroup.add(seLowerArch, seUpperArch, seCornice);
  }

  // Populate shared layout & object references on context
  ctx.layout.umbrellaPositions.push(...umbrellaPositions);
  ctx.layout.plazaLampCoords.push(...plazaLampCoords);
  ctx.layout.outerMosquePolyXZ.push(...outerMosquePolyXZ);
  ctx.layout.safaWalkPolyXZ.push(...safaWalkPolyXZ);
  ctx.layout.safaThresholdTopY = safaThresholdTopY;
  ctx.layout.pillarPositions.push(...pillarPositions);
  ctx.layout.wallBayCoords.push(...wallBayCoords);

  ctx.objs.umbBaseInst = umbBaseInst;
  ctx.objs.umbMastInst = umbMastInst;
  ctx.objs.umbCanopyInst = umbCanopyInst;
  ctx.objs.umbCapInst = umbCapInst;
  ctx.objs.lampPoleInst = lampPoleInst;
  ctx.objs.kaabaMesh = kaabaMesh;
  ctx.objs.parapet = parapet;
  ctx.objs.hatimWall = hatimWall;
  ctx.objs.matafGroup = matafGroup;
  ctx.objs.fahdWingGroup = fahdWingGroup;
}
