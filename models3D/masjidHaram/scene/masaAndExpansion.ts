import * as THREE from 'three';
import { HARAM_DIMENSIONS, HARAM_GATES } from '../masjidHaram3DData';
import {
  applyWorldPlanarUvs,
  buildRoyalHaramPortal,
  createHaramChandelierGeos,
  createHaramColumnGeometries,
  createHaramMushafStandGeos,
  createMakkahMinaretBuilder,
  createSaudiRibbedDome,
  MinaretTier,
} from '../masjidHaramArchitecture';
import { createGatePlaqueTexture } from '../masjidHaram3DTextures';
import {
  getMasaFloorSlabY,
  getMasaGroundHeightAt,
  MASA_BASE_FLOOR_Y,
  MASA_SUMMIT_STAND_Z,
  MASA_SUMMIT_TERRACE_Y,
} from './typesAndPaths';
import type { GateJambObb, GateThresholdZone, HaramSceneContext } from './materialsAndContext';

export function buildMasaAndExpansion(ctx: HaramSceneContext): void {
  const {
    root,
    track,
    maxAniso,
    isSoftwareGl: _isSoftwareGl,
    dummy: _dummy,
    textures: { safaPlaqueTex, marwahPlaqueTex },
    mats: {
      masaFloorMat,
      matafMat,
      plazaMat,
      carpetMat,
      stoneMat,
      warmGraniteMat,
      whiteMarbleMat,
      bronzeMat,
      mashrabiyaMat,
      goldMat,
      chromeMat,
      darkGreenMarbleMat,
      coolerBeigeMat,
      coolerLidMat,
      coolBlueTapMat,
      zamzamSignMat,
      lampGlowMat,
      greenMasaMat,
      greenNeonMat,
      rockMat,
      roofMatStandard,
      roofMatAccent,
      rooftopWalkwayMat,
      mushafWoodMat,
      mushafPageMat,
      columnMarbleMat,
      darkGranitePlinthMat,
      columnBrassVentMat,
      ceilingCofferMat,
      roofWhiteMarbleMat,
      roofStoneMat,
      roofGoldMat,
      roofMashrabiyaMat,
      roofLampGlowMat,
    },
    archCtx,
    createPointedArchBayGeometry,
    createPointedArchTrimGeometry,
    buildArchedSaudiWall,
    roof: { lowerRoofMeshes, upperRoofMeshes, roofMeshes },
    layout: { colmanRacks, drinkingFountains, mushafStands },
  } = ctx;

  // =========================================================================
  // 5. AL-MAS'A GALLERY (SAFA & MARWAH — FULL INTERIOR & EXTERIOR ARCHITECTURE)
  // =========================================================================
  const masaGroup = new THREE.Group();
  const masaOverheadMeshes: THREE.Object3D[] = ctx.objs.masaOverheadMeshes;
  root.add(masaGroup);

  const masaX = HARAM_DIMENSIONS.masaX;
  const masaW = HARAM_DIMENSIONS.masaWidth + 1.5; // 28.3m
  const masaRoofY = 14.5;

  const createMasaRampedFloorGeometry = (
    width: number,
    zMin: number,
    zMax: number,
    segsZ = 220
  ) => {
    const halfW = width / 2;
    const totalLen = zMax - zMin;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const pushQuad = (
      ax: number, ay: number, az: number, au: number, av: number,
      bx: number, by: number, bz: number, bu: number, bv: number,
      cx: number, cy: number, cz: number, cu: number, cv: number,
      dx: number, dy: number, dz: number, du: number, dv: number
    ) => {
      const base = positions.length / 3;
      positions.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
      uvs.push(au, av, bu, bv, cu, cv, du, dv);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };

    for (let i = 0; i < segsZ; i++) {
      const f0 = i / segsZ;
      const f1 = (i + 1) / segsZ;
      const z0 = zMin + f0 * totalLen;
      const z1 = zMin + f1 * totalLen;
      const y0 = getMasaFloorSlabY(z0);
      const y1 = getMasaFloorSlabY(z1);
      const v0 = 1 - f0;
      const v1 = 1 - f1;

      pushQuad(
        -halfW, y0, z0, 0, v0,
        -halfW, y1, z1, 0, v1,
        halfW, y1, z1, 1, v1,
        halfW, y0, z0, 1, v0
      );
      pushQuad(
        -halfW, 0, z0, 0, v0,
        -halfW, 0, z1, 0, v1,
        -halfW, y1, z1, y1 / 2.4, v1,
        -halfW, y0, z0, y0 / 2.4, v0
      );
      pushQuad(
        halfW, 0, z1, 0, v1,
        halfW, 0, z0, 0, v0,
        halfW, y0, z0, y0 / 2.4, v0,
        halfW, y1, z1, y1 / 2.4, v1
      );
    }

    const yStart = getMasaFloorSlabY(zMin);
    const yEnd = getMasaFloorSlabY(zMax);
    pushQuad(
      -halfW, 0, zMin, 0, 0,
      -halfW, yStart, zMin, 0, 1,
      halfW, yStart, zMin, 1, 1,
      halfW, 0, zMin, 1, 0
    );
    pushQuad(
      halfW, 0, zMax, 0, 0,
      halfW, yEnd, zMax, 0, 1,
      -halfW, yEnd, zMax, 1, 1,
      -halfW, 0, zMax, 1, 0
    );

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  const masaFloor = new THREE.Mesh(
    track(createMasaRampedFloorGeometry(masaW, -82.0, 86.5, 224)),
    masaFloorMat
  );
  masaFloor.position.set(masaX, 0, 0);
  masaFloor.userData.ignoreCameraOcclusion = true;
  masaGroup.add(masaFloor);
  ctx.objs.walkableGroundMeshes.push(masaFloor);

  const createMasaRampedStripGeometry = (
    width: number,
    height: number,
    zStart: number,
    zEnd: number,
    yBottomOffset: number,
    segs = 48
  ) => {
    const halfW = width / 2;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const pushQuad = (
      ax: number, ay: number, az: number,
      bx: number, by: number, bz: number,
      cx: number, cy: number, cz: number,
      dx: number, dy: number, dz: number
    ) => {
      const base = positions.length / 3;
      positions.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
      uvs.push(0, 0, 0, 1, 1, 1, 1, 0);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };

    for (let i = 0; i < segs; i++) {
      const z0 = THREE.MathUtils.lerp(zStart, zEnd, i / segs);
      const z1 = THREE.MathUtils.lerp(zStart, zEnd, (i + 1) / segs);
      const yb0 = getMasaFloorSlabY(z0) + yBottomOffset;
      const yb1 = getMasaFloorSlabY(z1) + yBottomOffset;
      const yt0 = yb0 + height;
      const yt1 = yb1 + height;
      pushQuad(-halfW, yt0, z0, -halfW, yt1, z1, halfW, yt1, z1, halfW, yt0, z0);
      pushQuad(-halfW, yb0, z0, -halfW, yb1, z1, -halfW, yt1, z1, -halfW, yt0, z0);
      pushQuad(halfW, yb1, z1, halfW, yb0, z0, halfW, yt0, z0, halfW, yt1, z1);
    }
    const ybs = getMasaFloorSlabY(zStart) + yBottomOffset;
    const ybe = getMasaFloorSlabY(zEnd) + yBottomOffset;
    pushQuad(-halfW, ybs, zStart, -halfW, ybs + height, zStart, halfW, ybs + height, zStart, halfW, ybs, zStart);
    pushQuad(halfW, ybe, zEnd, halfW, ybe + height, zEnd, -halfW, ybe + height, zEnd, -halfW, ybe, zEnd);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  // Dedicated Central Bidirectional Wheelchair & Electric Cart Corridor (x = masaX ± 2.65)
  const mobilityGuardBaseGeo = track(new THREE.BoxGeometry(0.24, 0.42, 51));
  const mobilityGuardRailGeo = track(new THREE.BoxGeometry(0.12, 0.08, 51));
  const mobilityPostGeo = track(new THREE.CylinderGeometry(0.045, 0.055, 0.42, 8));
  const mobilityCenterCurbGeo = track(new THREE.BoxGeometry(0.16, 0.11, 49.7));
  const mobilityStudGeo = track(new THREE.BoxGeometry(0.09, 0.035, 0.26));
  const mobilityBollardGeo = track(new THREE.CylinderGeometry(0.11, 0.13, 0.92, 10));
  const mobilityBollardCapGeo = track(new THREE.SphereGeometry(0.115, 10, 8));

  const groundPostMatrices: THREE.Matrix4[] = [];
  const groundBollardMatrices: THREE.Matrix4[] = [];
  const groundBollardCapMatrices: THREE.Matrix4[] = [];
  const groundStudMatrices: THREE.Matrix4[] = [];
  _dummy.rotation.set(0, 0, 0);
  _dummy.scale.set(1, 1, 1);

  [-31.5, 31.5].forEach((dz) => {
    const zMinSeg = dz - 25.5;
    const zMaxSeg = dz + 25.5;
    const groundGuardBaseGeo = track(
      createMasaRampedStripGeometry(0.24, 0.42, zMinSeg, zMaxSeg, -0.02, 42)
    );
    const groundGuardRailGeo = track(
      createMasaRampedStripGeometry(0.12, 0.08, zMinSeg, zMaxSeg, 0.65, 42)
    );
    const groundCenterCurbGeo = track(
      createMasaRampedStripGeometry(0.16, 0.11, dz - 24.85, dz + 24.85, -0.015, 42)
    );

    [-2.65, 2.65].forEach((ox) => {
      const gx = masaX + ox;
      const guardBase = new THREE.Mesh(groundGuardBaseGeo, whiteMarbleMat);
      guardBase.position.set(gx, 0, 0);
      const guardRail = new THREE.Mesh(groundGuardRailGeo, goldMat);
      guardRail.position.set(gx, 0, 0);
      masaGroup.add(guardBase, guardRail);

      for (let pz = dz - 25.2; pz <= dz + 25.3; pz += 5.04) {
        const floorRaise = getMasaFloorSlabY(pz) - MASA_BASE_FLOOR_Y;
        _dummy.position.set(gx, 0.64 + floorRaise, pz);
        _dummy.updateMatrix();
        groundPostMatrices.push(_dummy.matrix.clone());
      }

      [dz - 25.5, dz + 25.5].forEach((bz) => {
        const floorRaise = getMasaFloorSlabY(bz) - MASA_BASE_FLOOR_Y;
        _dummy.position.set(gx, 0.54 + floorRaise, bz);
        _dummy.updateMatrix();
        groundBollardMatrices.push(_dummy.matrix.clone());

        _dummy.position.set(gx, 1.02 + floorRaise, bz);
        _dummy.updateMatrix();
        groundBollardCapMatrices.push(_dummy.matrix.clone());
      });
    });

    const centerCurb = new THREE.Mesh(groundCenterCurbGeo, whiteMarbleMat);
    centerCurb.position.set(masaX, 0, 0);
    centerCurb.userData.ignoreCameraOcclusion = true;
    masaGroup.add(centerCurb);

    for (let sz = dz - 24.0; sz <= dz + 24.2; sz += 2.6) {
      const floorRaise = getMasaFloorSlabY(sz) - MASA_BASE_FLOOR_Y;
      _dummy.position.set(masaX, 0.255 + floorRaise, sz);
      _dummy.updateMatrix();
      groundStudMatrices.push(_dummy.matrix.clone());
    }
  });

  const makeStaticInst = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    mats: THREE.Matrix4[],
    parent: THREE.Object3D = masaGroup
  ) => {
    if (mats.length === 0) return null;
    const inst = track(new THREE.InstancedMesh(geo, mat, mats.length));
    for (let i = 0; i < mats.length; i++) inst.setMatrixAt(i, mats[i]);
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    parent.add(inst);
    return inst;
  };
  makeStaticInst(mobilityPostGeo, goldMat, groundPostMatrices);
  makeStaticInst(mobilityBollardGeo, greenMasaMat, groundBollardMatrices);
  makeStaticInst(mobilityBollardCapGeo, goldMat, groundBollardCapMatrices);
  makeStaticInst(mobilityStudGeo, goldMat, groundStudMatrices);

  // Massive Central Dividing Marble Colonnade (38 sculpted multi-part Makkah marble piers)
  const centralColStations: number[] = [];
  for (let k = 0; k < 19; k++) {
    centralColStations.push(-56.25 + k * 6.25);
  }
  const cColSpecs = createHaramColumnGeometries(archCtx, {
    key: 'masaCentral',
    totalHeight: masaRoofY,
    baseRadius: 0.47,
    topRadius: 0.41,
    plinthHeight: 1.12,
    plinthRadius: 0.66,
    capitalHeight: 0.88,
    abacusSize: 1.32,
    hvacHeight: 2.65,
    hasSecondHvac: 9.65,
  });

  const centralCount = centralColStations.length * 2;
  const cPlinthInst = track(new THREE.InstancedMesh(cColSpecs.plinthGeo, darkGranitePlinthMat, centralCount));
  const cTrimInst = track(new THREE.InstancedMesh(cColSpecs.baseTrimGeo, goldMat, centralCount));
  const cShaftInst = track(new THREE.InstancedMesh(cColSpecs.shaftGeo, columnMarbleMat, centralCount));
  const cHvacInst = track(new THREE.InstancedMesh(cColSpecs.hvacGeo, columnBrassVentMat, centralCount));
  const cCapInst = track(new THREE.InstancedMesh(cColSpecs.capitalGeo, goldMat, centralCount));
  const cAbacusInst = track(new THREE.InstancedMesh(cColSpecs.abacusGeo, whiteMarbleMat, centralCount));
  const cMidCollarGeo = track(new THREE.TorusGeometry(0.47, 0.055, 6, 14));
  const cMidCollarInst = track(new THREE.InstancedMesh(cMidCollarGeo, goldMat, centralCount));

  _dummy.scale.set(1, 1, 1);
  centralColStations.forEach((cz, sIdx) => {
    const floorY = getMasaFloorSlabY(cz);
    const rampLift = Math.max(0, floorY - MASA_BASE_FLOOR_Y);
    [-2.65, 2.65].forEach((ox, sideIdx) => {
      const idx = sIdx * 2 + sideIdx;
      const cx = masaX + ox;

      _dummy.rotation.set(0, 0, 0);
      _dummy.position.set(cx, rampLift, cz);
      _dummy.updateMatrix();
      cPlinthInst.setMatrixAt(idx, _dummy.matrix);
      cTrimInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, 0, cz);
      _dummy.updateMatrix();
      cShaftInst.setMatrixAt(idx, _dummy.matrix);
      cHvacInst.setMatrixAt(idx, _dummy.matrix);
      cCapInst.setMatrixAt(idx, _dummy.matrix);
      cAbacusInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, 6.82, cz);
      _dummy.rotation.set(Math.PI / 2, 0, 0);
      _dummy.updateMatrix();
      cMidCollarInst.setMatrixAt(idx, _dummy.matrix);
    });
  });
  [cPlinthInst, cTrimInst, cShaftInst, cHvacInst, cCapInst, cAbacusInst, cMidCollarInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    masaGroup.add(inst);
  });

  // Longitudinal Upper Marble Architrave Beams linking both rows of Massive Central Columns (flush at ceiling soffit)
  const centralBeamGeo = track(new THREE.BoxGeometry(0.88, 0.58, 114));
  [-2.65, 2.65].forEach((ox) => {
    const highBeam = new THREE.Mesh(centralBeamGeo, roofStoneMat);
    highBeam.position.set(masaX + ox, masaRoofY - 0.32, 0);
    masaOverheadMeshes.push(highBeam);
    masaGroup.add(highBeam);
  });

  // Rhythmic Two-Tier Arched East Outer Facade of Al-Mas'a (x = 87.4) between all East gates & corners
  buildArchedSaudiWall(masaGroup, masaX + 14.0, -80.8, masaX + 14.0, -30.6, masaRoofY, 5.0);
  buildArchedSaudiWall(masaGroup, masaX + 14.0, -25.6, masaX + 14.0, -4.4, masaRoofY, 5.3);
  buildArchedSaudiWall(masaGroup, masaX + 14.0, 4.4, masaX + 14.0, 25.6, masaRoofY, 5.3);
  buildArchedSaudiWall(masaGroup, masaX + 14.0, 30.6, masaX + 14.0, 85.5, masaRoofY, 5.0);
  [-28, 28].forEach((gz) => {
    const topWall = new THREE.Mesh(track(new THREE.BoxGeometry(1.45, 2.2, 5.4)), stoneMat);
    topWall.position.set(masaX + 14.0, masaRoofY - 1.1, gz);
    masaGroup.add(topWall);
  });

  // West Partition Wall of Al-Mas'a (x = 59.4)
  const masaArchBayGeo = createPointedArchBayGeometry(5.92, 6.8, 4.3, 3.6, 5.9, 0.95);
  const masaUpperArchGeo = createPointedArchBayGeometry(5.92, masaRoofY - 6.8, 4.1, 3.5, 6.4, 0.95);
  const westWallBackGeo = track(new THREE.BoxGeometry(0.46, 6.8, 5.94));
  const westWallDadoGeo = track(new THREE.BoxGeometry(0.62, 1.75, 5.94));
  const westGroundWinGeo = track(new THREE.BoxGeometry(0.58, 3.95, 3.55));
  const westGroundFrameGeo = track(new THREE.BoxGeometry(0.52, 4.25, 3.85));
  const westUpperWallBackGeo = track(new THREE.BoxGeometry(0.44, masaRoofY - 6.8, 5.94));
  const westUpperWinGeo = track(new THREE.BoxGeometry(0.58, 5.6, 3.65));
  const westUpperFrameGeo = track(new THREE.BoxGeometry(0.52, 5.9, 3.95));
  const westPortalPierGeo = track(new THREE.BoxGeometry(1.32, masaRoofY, 1.12));
  const westPortalPierDadoGeo = track(new THREE.BoxGeometry(1.46, 2.0, 1.24));
  const westPortalHeaderGeo = track(new THREE.BoxGeometry(1.26, 2.1, 5.92));
  const westPortalThresholdGeo = track(new THREE.BoxGeometry(2.3, 0.16, 4.6));

  const westPortalGoldBandGeo = track(new THREE.BoxGeometry(1.36, 0.34, 5.92));

  const wLowerArchMats: THREE.Matrix4[] = [];
  const wUpperArchMats: THREE.Matrix4[] = [];
  const wLowerBackMats: THREE.Matrix4[] = [];
  const wLowerDadoMats: THREE.Matrix4[] = [];
  const wLowerWinFrameMats: THREE.Matrix4[] = [];
  const wLowerWinMats: THREE.Matrix4[] = [];
  const wUpperBackMats: THREE.Matrix4[] = [];
  const wUpperFrameMats: THREE.Matrix4[] = [];
  const wUpperScreenMats: THREE.Matrix4[] = [];
  const wPortalPierMats: THREE.Matrix4[] = [];
  const wPortalDadoMats: THREE.Matrix4[] = [];
  const wPortalHeaderMats: THREE.Matrix4[] = [];
  const wPortalGoldBandMats: THREE.Matrix4[] = [];
  const wPortalThresholdMats: THREE.Matrix4[] = [];

  for (let i = 0; i < 28; i++) {
    const z = -76.96 + i * 5.92;
    const isSafaViewingBay = i >= 23 && i <= 25;
    const isMarwahViewingBay = i >= 1 && i <= 3;
    const isDefinedPortal = i === 4 || i === 22;

    if (isSafaViewingBay || isMarwahViewingBay) {
      _dummy.scale.set(1, 1, 1);
      _dummy.rotation.set(0, Math.PI / 2, 0);
      _dummy.position.set(masaX - 14.0, 0, z);
      _dummy.updateMatrix();
      wLowerArchMats.push(_dummy.matrix.clone());

      _dummy.position.set(masaX - 14.0, 6.8, z);
      _dummy.updateMatrix();
      wUpperArchMats.push(_dummy.matrix.clone());
    } else if (isDefinedPortal) {
      _dummy.scale.set(1, 1, 1);
      _dummy.rotation.set(0, 0, 0);
      _dummy.position.set(masaX - 14.0, masaRoofY / 2, z - 2.4);
      _dummy.updateMatrix();
      wPortalPierMats.push(_dummy.matrix.clone());
      _dummy.position.set(masaX - 14.0, masaRoofY / 2, z + 2.4);
      _dummy.updateMatrix();
      wPortalPierMats.push(_dummy.matrix.clone());

      _dummy.position.set(masaX - 14.0, 1.0, z - 2.4);
      _dummy.updateMatrix();
      wPortalDadoMats.push(_dummy.matrix.clone());
      _dummy.position.set(masaX - 14.0, 1.0, z + 2.4);
      _dummy.updateMatrix();
      wPortalDadoMats.push(_dummy.matrix.clone());

      _dummy.position.set(masaX - 14.0, 5.75, z);
      _dummy.updateMatrix();
      wPortalHeaderMats.push(_dummy.matrix.clone());

      _dummy.position.set(masaX - 14.0, 4.78, z);
      _dummy.updateMatrix();
      wPortalGoldBandMats.push(_dummy.matrix.clone());

      _dummy.position.set(masaX - 14.0, getMasaFloorSlabY(z) - 0.02, z);
      _dummy.updateMatrix();
      wPortalThresholdMats.push(_dummy.matrix.clone());

      _dummy.rotation.set(0, Math.PI / 2, 0);
      _dummy.position.set(masaX - 14.0, 6.8, z);
      _dummy.updateMatrix();
      wUpperArchMats.push(_dummy.matrix.clone());

      _dummy.rotation.set(0, 0, 0);
      _dummy.position.set(masaX - 14.0, 10.2, z);
      _dummy.updateMatrix();
      wUpperScreenMats.push(_dummy.matrix.clone());
      wUpperFrameMats.push(_dummy.matrix.clone());
    } else {
      _dummy.scale.set(1, 1, 1);
      _dummy.rotation.set(0, Math.PI / 2, 0);
      _dummy.position.set(masaX - 14.0, 0, z);
      _dummy.updateMatrix();
      wLowerArchMats.push(_dummy.matrix.clone());

      _dummy.position.set(masaX - 14.0, 6.8, z);
      _dummy.updateMatrix();
      wUpperArchMats.push(_dummy.matrix.clone());

      _dummy.rotation.set(0, 0, 0);
      _dummy.position.set(masaX - 14.35, 3.4, z);
      _dummy.updateMatrix();
      wLowerBackMats.push(_dummy.matrix.clone());

      _dummy.position.set(masaX - 14.05, 0.875, z);
      _dummy.updateMatrix();
      wLowerDadoMats.push(_dummy.matrix.clone());

      _dummy.position.set(masaX - 14.02, 4.05, z);
      _dummy.updateMatrix();
      wLowerWinFrameMats.push(_dummy.matrix.clone());

      _dummy.position.set(masaX - 13.98, 4.05, z);
      _dummy.updateMatrix();
      wLowerWinMats.push(_dummy.matrix.clone());

      _dummy.position.set(masaX - 14.35, 6.8 + (masaRoofY - 6.8) / 2, z);
      _dummy.updateMatrix();
      wUpperBackMats.push(_dummy.matrix.clone());

      _dummy.position.set(masaX - 14.02, 10.2, z);
      _dummy.updateMatrix();
      wUpperFrameMats.push(_dummy.matrix.clone());

      _dummy.position.set(masaX - 13.98, 10.2, z);
      _dummy.updateMatrix();
      wUpperScreenMats.push(_dummy.matrix.clone());
    }
  }

  makeStaticInst(masaArchBayGeo, stoneMat, wLowerArchMats);
  makeStaticInst(masaUpperArchGeo, stoneMat, wUpperArchMats);
  makeStaticInst(westWallBackGeo, whiteMarbleMat, wLowerBackMats);
  makeStaticInst(westWallDadoGeo, warmGraniteMat, wLowerDadoMats);
  makeStaticInst(westGroundFrameGeo, whiteMarbleMat, wLowerWinFrameMats);
  makeStaticInst(westGroundWinGeo, mashrabiyaMat, wLowerWinMats);
  makeStaticInst(westUpperWallBackGeo, whiteMarbleMat, wUpperBackMats);
  makeStaticInst(westUpperFrameGeo, whiteMarbleMat, wUpperFrameMats);
  makeStaticInst(westUpperWinGeo, mashrabiyaMat, wUpperScreenMats);
  makeStaticInst(westPortalPierGeo, whiteMarbleMat, wPortalPierMats);
  makeStaticInst(westPortalPierDadoGeo, warmGraniteMat, wPortalDadoMats);
  makeStaticInst(westPortalHeaderGeo, stoneMat, wPortalHeaderMats);
  makeStaticInst(westPortalGoldBandGeo, goldMat, wPortalGoldBandMats);
  const westThresholdInst = makeStaticInst(westPortalThresholdGeo, whiteMarbleMat, wPortalThresholdMats);
  if (westThresholdInst) westThresholdInst.userData.ignoreCameraOcclusion = true;

  // South-East & North-East End Walls flanking Safa (gate-13) and Marwah (gate-25) portals seamlessly
  [
    { z: 85.5, label: 'safa' },
    { z: -80.8, label: 'marwah' },
  ].forEach(({ z }) => {
    const sideL = new THREE.Mesh(track(new THREE.BoxGeometry(9.5, masaRoofY, 1.6)), stoneMat);
    sideL.position.set(masaX - 9.35, masaRoofY / 2, z);
    const sideR = new THREE.Mesh(track(new THREE.BoxGeometry(9.5, masaRoofY, 1.6)), stoneMat);
    sideR.position.set(masaX + 9.35, masaRoofY / 2, z);
    const sideLDado = new THREE.Mesh(track(new THREE.BoxGeometry(9.6, 2.2, 1.72)), warmGraniteMat);
    sideLDado.position.set(masaX - 9.35, 1.1, z);
    const sideRDado = new THREE.Mesh(track(new THREE.BoxGeometry(9.6, 2.2, 1.72)), warmGraniteMat);
    sideRDado.position.set(masaX + 9.35, 1.1, z);
    masaGroup.add(sideL, sideR, sideLDado, sideRDado);
  });

  // Outer Colonnade Pillars along both sides of Al-Mas'a (52 sculpted Makkah marble piers)
  const mOuterSpecs = createHaramColumnGeometries(archCtx, {
    key: 'masaOuter',
    totalHeight: masaRoofY,
    baseRadius: 0.52,
    topRadius: 0.44,
    plinthHeight: 1.12,
    plinthRadius: 0.74,
    capitalHeight: 0.92,
    abacusSize: 1.44,
    hvacHeight: 2.65,
    hasSecondHvac: 9.65,
  });
  const masaColonnadeCount = 54;
  const mPlinthInst = track(new THREE.InstancedMesh(mOuterSpecs.plinthGeo, darkGranitePlinthMat, masaColonnadeCount));
  const mTrimInst = track(new THREE.InstancedMesh(mOuterSpecs.baseTrimGeo, goldMat, masaColonnadeCount));
  const mShaftInst = track(new THREE.InstancedMesh(mOuterSpecs.shaftGeo, columnMarbleMat, masaColonnadeCount));
  const mHvacInst = track(new THREE.InstancedMesh(mOuterSpecs.hvacGeo, columnBrassVentMat, masaColonnadeCount));
  const mCapInst = track(new THREE.InstancedMesh(mOuterSpecs.capitalGeo, goldMat, masaColonnadeCount));
  const mAbacusInst = track(new THREE.InstancedMesh(mOuterSpecs.abacusGeo, whiteMarbleMat, masaColonnadeCount));

  let masaPillarIdx = 0;
  _dummy.rotation.set(0, 0, 0);
  _dummy.scale.set(1, 1, 1);
  for (let i = 0; i < 28; i++) {
    const pz = -76.96 + i * 5.92;
    const floorY = getMasaFloorSlabY(pz);
    const rampLift = Math.max(0, floorY - MASA_BASE_FLOOR_Y);
    [masaX - 13.15, masaX + 13.15].forEach((px, sideIdx) => {
      if (sideIdx === 0 && (i === 4 || i === 22)) return;
      const idx = masaPillarIdx++;
      _dummy.position.set(px, rampLift, pz);
      _dummy.updateMatrix();
      mPlinthInst.setMatrixAt(idx, _dummy.matrix);
      mTrimInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(px, 0, pz);
      _dummy.updateMatrix();
      mShaftInst.setMatrixAt(idx, _dummy.matrix);
      mHvacInst.setMatrixAt(idx, _dummy.matrix);
      mCapInst.setMatrixAt(idx, _dummy.matrix);
      mAbacusInst.setMatrixAt(idx, _dummy.matrix);
    });
  }
  [mPlinthInst, mTrimInst, mShaftInst, mHvacInst, mCapInst, mAbacusInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    masaGroup.add(inst);
  });

  // Continuous Pointed Arch Arcade + Double-Edged Gold Extrados Trims along East inner side of Mas'a
  const eastInteriorArchInst = track(new THREE.InstancedMesh(masaUpperArchGeo, stoneMat, 27));
  const masaUpperTrimGeo = createPointedArchTrimGeometry(4.1, 3.5, 6.4, 0.16, 1.05);
  const eastInteriorTrimInst = track(new THREE.InstancedMesh(masaUpperTrimGeo, goldMat, 27));
  for (let i = 0; i < 27; i++) {
    const az = -75 + i * 6.0;
    _dummy.position.set(masaX + 12.95, 6.8, az);
    _dummy.rotation.set(0, Math.PI / 2, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    eastInteriorArchInst.setMatrixAt(i, _dummy.matrix);
    eastInteriorTrimInst.setMatrixAt(i, _dummy.matrix);
  }
  eastInteriorArchInst.instanceMatrix.needsUpdate = true;
  eastInteriorArchInst.computeBoundingSphere();
  eastInteriorTrimInst.instanceMatrix.needsUpdate = true;
  eastInteriorTrimInst.computeBoundingSphere();
  masaGroup.add(eastInteriorArchInst, eastInteriorTrimInst);

  // 2nd Floor Mezzanine Balconies (trimmed z = -59..+59 so Safa & Marwah Rotunda Atriums stay open vertically)
  [-12.4, 12.4].forEach((offsetX) => {
    const balconySlab = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.45, 118)), roofStoneMat);
    balconySlab.position.set(masaX + offsetX, 6.8, 0);
    const balconyRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.95, 118)), roofWhiteMarbleMat);
    balconyRail.position.set(masaX + (offsetX > 0 ? offsetX - 1.5 : offsetX + 1.5), 7.5, 0);
    const goldRailTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.14, 118)), roofGoldMat);
    goldRailTop.position.set(masaX + (offsetX > 0 ? offsetX - 1.5 : offsetX + 1.5), 8.02, 0);

    // 3rd-Level Side Viewing Galleries overlooking Safa & Marwah atriums & upper Sa'i deck
    const upperGallerySlab = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 0.38, 146)), roofStoneMat);
    upperGallerySlab.position.set(masaX + (offsetX > 0 ? 12.6 : -12.6), 10.6, 0);
    const upperGalleryRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.88, 146)), roofWhiteMarbleMat);
    upperGalleryRail.position.set(masaX + (offsetX > 0 ? 11.45 : -11.45), 11.24, 0);
    const upperGalleryGold = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.12, 146)), roofGoldMat);
    upperGalleryGold.position.set(masaX + (offsetX > 0 ? 11.45 : -11.45), 11.72, 0);

    masaOverheadMeshes.push(balconySlab, balconyRail, goldRailTop, upperGallerySlab, upperGalleryRail, upperGalleryGold);
    masaGroup.add(balconySlab, balconyRail, goldRailTop, upperGallerySlab, upperGalleryRail, upperGalleryGold);
  });

  // Upper Floor Sa'i Deck (z = -61..+61) leaving Safa (+70) & Marwah (-70) Atriums open vertically to domes
  const masaUpperFloor = new THREE.Mesh(
    track(new THREE.BoxGeometry(masaW - 0.4, 0.35, 122)),
    masaFloorMat
  );
  masaUpperFloor.position.set(masaX, 7.18, 0);
  masaUpperFloor.userData.ignoreCameraOcclusion = true;
  masaOverheadMeshes.push(masaUpperFloor);
  masaGroup.add(masaUpperFloor);

  const masaGroundCeilingGeo = track(new THREE.PlaneGeometry(masaW - 0.8, 120));
  masaGroundCeilingGeo.rotateX(Math.PI / 2);
  applyWorldPlanarUvs(masaGroundCeilingGeo, 7.8);
  const masaGroundCeiling = new THREE.Mesh(masaGroundCeilingGeo, ceilingCofferMat);
  masaGroundCeiling.position.set(masaX, 6.98, 0);
  lowerRoofMeshes.push(masaGroundCeiling);
  masaOverheadMeshes.push(masaGroundCeiling);
  masaGroup.add(masaGroundCeiling);

  // Upper Floor Side + Rotunda Atrium Viewing Balustrades (z = ±60.95 looking down onto Safa & Marwah rocks)
  [-masaW / 2 + 0.6, masaW / 2 - 0.6].forEach((ox) => {
    const upperRailBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, 0.95, 122)), roofWhiteMarbleMat);
    upperRailBase.position.set(masaX + ox, 7.865, 0);
    const upperRailTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.12, 122)), roofGoldMat);
    upperRailTop.position.set(masaX + ox, 8.4, 0);
    masaOverheadMeshes.push(upperRailBase, upperRailTop);
    masaGroup.add(upperRailBase, upperRailTop);
  });
  [-60.95, 60.95].forEach((az) => {
    const atriumRailBase = new THREE.Mesh(track(new THREE.BoxGeometry(masaW - 1.2, 0.96, 0.34)), roofWhiteMarbleMat);
    atriumRailBase.position.set(masaX, 7.865, az);
    const atriumRailGold = new THREE.Mesh(track(new THREE.BoxGeometry(masaW - 1.1, 0.14, 0.4)), roofGoldMat);
    atriumRailGold.position.set(masaX, 8.41, az);
    masaOverheadMeshes.push(atriumRailBase, atriumRailGold);
    masaGroup.add(atriumRailBase, atriumRailGold);
  });

  // Upper Floor Central Mobility Corridor
  const upperPostMatrices: THREE.Matrix4[] = [];
  _dummy.rotation.set(0, 0, 0);
  _dummy.scale.set(1, 1, 1);
  [-31.5, 31.5].forEach((dz) => {
    [-2.65, 2.65].forEach((ox) => {
      const gx = masaX + ox;
      const upperGuardBase = new THREE.Mesh(mobilityGuardBaseGeo, roofWhiteMarbleMat);
      upperGuardBase.position.set(gx, 7.18 + 0.21, dz);
      const upperGuardRail = new THREE.Mesh(mobilityGuardRailGeo, roofGoldMat);
      upperGuardRail.position.set(gx, 7.18 + 0.42, dz);
      masaOverheadMeshes.push(upperGuardBase, upperGuardRail);
      masaGroup.add(upperGuardBase, upperGuardRail);

      for (let pz = dz - 25.2; pz <= dz + 25.3; pz += 5.04) {
        _dummy.position.set(gx, 7.18 + 0.32, pz);
        _dummy.updateMatrix();
        upperPostMatrices.push(_dummy.matrix.clone());
      }
    });

    const upperCenterCurb = new THREE.Mesh(mobilityCenterCurbGeo, roofWhiteMarbleMat);
    upperCenterCurb.position.set(masaX, 7.18 + 0.09, dz);
    upperCenterCurb.userData.ignoreCameraOcclusion = true;
    masaOverheadMeshes.push(upperCenterCurb);
    masaGroup.add(upperCenterCurb);
  });
  const upperPostInst = makeStaticInst(mobilityPostGeo, roofGoldMat, upperPostMatrices);
  if (upperPostInst) masaOverheadMeshes.push(upperPostInst);

  // High Vaulted Mas'a Roof + Rooftop Prayer Sections & Pedestrian Walkways + Full Parapets
  const masaRoofGeo = track(new THREE.BoxGeometry(masaW + 0.6, 1.1, 166.3));
  applyWorldPlanarUvs(masaRoofGeo, 10.0);
  const masaRoof = new THREE.Mesh(
    masaRoofGeo,
    roofMatAccent
  );
  masaRoof.position.set(masaX, masaRoofY + 0.55, 2.35);
  upperRoofMeshes.push(masaRoof);
  roofMeshes.push(masaRoof);
  masaOverheadMeshes.push(masaRoof);
  masaGroup.add(masaRoof);

  // Rooftop Marble Pedestrian Walkways flanking Central Skylight Spine + Transverse Connectors
  [-9.6, 9.6].forEach((wx) => {
    const roofWalkGeo = track(new THREE.BoxGeometry(2.6, 0.04, 118));
    applyWorldPlanarUvs(roofWalkGeo, 2.6);
    const roofWalk = new THREE.Mesh(roofWalkGeo, rooftopWalkwayMat);
    roofWalk.position.set(masaX + wx, masaRoofY + 1.125, 0);
    upperRoofMeshes.push(roofWalk);
    roofMeshes.push(roofWalk);
    masaOverheadMeshes.push(roofWalk);
    masaGroup.add(roofWalk);
  });
  [-56, 0, 56].forEach((cz) => {
    const crossWalkGeo = track(new THREE.BoxGeometry(masaW - 1.4, 0.045, 2.4));
    applyWorldPlanarUvs(crossWalkGeo, 2.4);
    const crossWalk = new THREE.Mesh(crossWalkGeo, rooftopWalkwayMat);
    crossWalk.position.set(masaX, masaRoofY + 1.135, cz);
    upperRoofMeshes.push(crossWalk);
    roofMeshes.push(crossWalk);
    masaOverheadMeshes.push(crossWalk);
    masaGroup.add(crossWalk);
  });

  // Underside Coffered Ceiling Wings beneath Mas'a Roof (flanking central luminous skylight spine)
  const masaUpperCofferGeo = track(new THREE.PlaneGeometry(10.6, 162.7));
  masaUpperCofferGeo.rotateX(Math.PI / 2);
  applyWorldPlanarUvs(masaUpperCofferGeo, 7.8);
  [-8.6, 8.6].forEach((cxOff) => {
    const uCoffer = new THREE.Mesh(masaUpperCofferGeo, ceilingCofferMat);
    uCoffer.position.set(masaX + cxOff, masaRoofY - 0.03, 2.35);
    upperRoofMeshes.push(uCoffer);
    masaOverheadMeshes.push(uCoffer);
    masaGroup.add(uCoffer);
  });
  // Central skylight inner gilded cove soffit along spine
  const masaSpineCofferGeo = track(new THREE.PlaneGeometry(6.4, 162.7));
  masaSpineCofferGeo.rotateX(Math.PI / 2);
  applyWorldPlanarUvs(masaSpineCofferGeo, 6.4);
  const masaSpineSoffit = new THREE.Mesh(masaSpineCofferGeo, ceilingCofferMat);
  masaSpineSoffit.position.set(masaX, masaRoofY - 0.03, 2.35);
  upperRoofMeshes.push(masaSpineSoffit);
  masaOverheadMeshes.push(masaSpineSoffit);
  masaGroup.add(masaSpineSoffit);

  // Full Mas'a Roof Perimeter Marble + Gold Parapet Balustrades
  [-masaW / 2 + 0.1, masaW / 2 - 0.1].forEach((ox) => {
    const masaParapet = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.45, 0.95, 165.9)),
      roofWhiteMarbleMat
    );
    masaParapet.position.set(masaX + ox, masaRoofY + 1.55, 2.35);
    const masaParapetCap = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.5, 0.12, 166.0)),
      roofGoldMat
    );
    masaParapetCap.position.set(masaX + ox, masaRoofY + 2.08, 2.35);
    upperRoofMeshes.push(masaParapet, masaParapetCap);
    masaOverheadMeshes.push(masaParapet, masaParapetCap);
    masaGroup.add(masaParapet, masaParapetCap);
  });
  [-80.5].forEach((ez) => {
    const endParapet = new THREE.Mesh(
      track(new THREE.BoxGeometry(masaW + 0.2, 0.95, 0.44)),
      roofWhiteMarbleMat
    );
    endParapet.position.set(masaX, masaRoofY + 1.55, ez);
    upperRoofMeshes.push(endParapet);
    masaOverheadMeshes.push(endParapet);
    masaGroup.add(endParapet);
  });

  // Longitudinal Stepped Skylight Ridge along Mas'a Spine
  const masaRidgePlinth = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.2, 0.72, 108)),
    roofWhiteMarbleMat
  );
  masaRidgePlinth.position.set(masaX, masaRoofY + 1.42, 0);
  const masaRidgeMonitor = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.6, 0.42, 104)),
    roofMatStandard
  );
  masaRidgeMonitor.position.set(masaX, masaRoofY + 1.98, 0);
  const masaRidgeGlaze = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.8, 0.24, 102)),
    roofMashrabiyaMat
  );
  masaRidgeGlaze.position.set(masaX, masaRoofY + 1.82, 0);
  upperRoofMeshes.push(masaRidgePlinth, masaRidgeMonitor, masaRidgeGlaze);
  masaOverheadMeshes.push(masaRidgePlinth, masaRidgeMonitor, masaRidgeGlaze);
  masaGroup.add(masaRidgePlinth, masaRidgeMonitor, masaRidgeGlaze);

  // Two Protruding Rectangular East Escalator / Service Bays along outer Mas'a wall
  [-14.5, 14.5].forEach((bz) => {
    const bayBody = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.4, masaRoofY + 0.4, 7.6)),
      stoneMat
    );
    bayBody.position.set(masaX + masaW / 2 + 1.9, (masaRoofY + 0.4) / 2, bz);
    const bayCornice = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.7, 0.55, 8.0)),
      whiteMarbleMat
    );
    bayCornice.position.set(masaX + masaW / 2 + 1.9, masaRoofY + 0.68, bz);
    masaGroup.add(bayBody, bayCornice);
  });

  // Transverse Coffered Ceiling Beams (Ground + Upper Floors) & Multi-Tier Chandeliers inside Al-Mas'a
  const masaRibGeo = track(new THREE.BoxGeometry(masaW - 0.8, 0.52, 0.56));
  const masaGroundRibGeo = track(new THREE.BoxGeometry(masaW - 1.2, 0.34, 0.48));
  const masaRibMats: THREE.Matrix4[] = [];
  const masaGroundRibMats: THREE.Matrix4[] = [];
  const masaChandMats: THREE.Matrix4[] = [];
  _dummy.scale.set(1, 1, 1);
  _dummy.rotation.set(0, 0, 0);
  for (let k = 0; k < 19; k++) {
    const z = -56.25 + k * 6.25;
    _dummy.position.set(masaX, masaRoofY - 0.28, z);
    _dummy.updateMatrix();
    masaRibMats.push(_dummy.matrix.clone());

    _dummy.position.set(masaX, 6.76, z);
    _dummy.updateMatrix();
    masaGroundRibMats.push(_dummy.matrix.clone());

    if (k % 2 === 0) {
      // Upper floor grand nave chandelier + side aisle ground/upper chandeliers
      _dummy.position.set(masaX, masaRoofY - 1.85, z);
      _dummy.updateMatrix();
      masaChandMats.push(_dummy.matrix.clone());

      [-7.8, 7.8].forEach((lx) => {
        _dummy.position.set(masaX + lx, 5.75, z);
        _dummy.updateMatrix();
        masaChandMats.push(_dummy.matrix.clone());
      });
    }
  }
  const ribInst = makeStaticInst(masaRibGeo, roofStoneMat, masaRibMats);
  const gRibInst = makeStaticInst(masaGroundRibGeo, roofStoneMat, masaGroundRibMats);
  const { brassGeo: masaChandBrassGeo, glowGeo: masaChandGlowGeo } = createHaramChandelierGeos(archCtx, 0.88);
  const chandBrassInst = makeStaticInst(masaChandBrassGeo, roofGoldMat, masaChandMats);
  const chandGlowInst = makeStaticInst(masaChandGlowGeo, roofLampGlowMat, masaChandMats);
  [ribInst, chandBrassInst, chandGlowInst].forEach((inst) => {
    if (inst) {
      upperRoofMeshes.push(inst);
      masaOverheadMeshes.push(inst);
    }
  });
  if (gRibInst) {
    lowerRoofMeshes.push(gRibInst);
    masaOverheadMeshes.push(gRibInst);
  }

  // Al-Milayn Al-Akhdarayn (Green-Lit Harwalah Zone z = +12.5..+37.5)
  const harwalahCrossBeamGeo = track(new THREE.BoxGeometry(masaW - 1.4, 0.34, 0.72));
  const harwalahCrossLedGeo = track(new THREE.BoxGeometry(masaW - 1.7, 0.16, 0.42));
  const harwalahOuterSleeveGeo = track(new THREE.CylinderGeometry(0.58, 0.6, 5.4, 12));
  const harwalahCentralSleeveGeo = track(new THREE.CylinderGeometry(0.51, 0.53, 5.4, 14));
  const harwalahUpperColRingGeo = track(new THREE.CylinderGeometry(0.52, 0.52, 5.3, 14));
  const harwalahSconceGeo = track(new THREE.BoxGeometry(0.28, 4.6, 0.46));

  const hBeamMats: THREE.Matrix4[] = [];
  const hLedMats: THREE.Matrix4[] = [];
  const hCSleeveLowNeon: THREE.Matrix4[] = [];
  const hCSleeveLowMat: THREE.Matrix4[] = [];
  const hCSleeveHighNeon: THREE.Matrix4[] = [];
  const hCSleeveHighMat: THREE.Matrix4[] = [];
  const hOuterLowMats: THREE.Matrix4[] = [];
  const hOuterHighMats: THREE.Matrix4[] = [];
  const hSconceMats: THREE.Matrix4[] = [];
  _dummy.rotation.set(0, 0, 0);
  _dummy.scale.set(1, 1, 1);

  [12.5, 18.75, 25.0, 31.25, 37.5].forEach((gz, gIdx) => {
    const isMainMarker = gIdx === 0 || gIdx === 2 || gIdx === 4;

    _dummy.position.set(masaX, 6.92, gz);
    _dummy.updateMatrix();
    hBeamMats.push(_dummy.matrix.clone());
    _dummy.position.set(masaX, masaRoofY - 0.42, gz);
    _dummy.updateMatrix();
    hBeamMats.push(_dummy.matrix.clone());

    _dummy.position.set(masaX, 6.72, gz);
    _dummy.updateMatrix();
    hLedMats.push(_dummy.matrix.clone());
    _dummy.position.set(masaX, masaRoofY - 0.62, gz);
    _dummy.updateMatrix();
    hLedMats.push(_dummy.matrix.clone());

    [-2.65, 2.65].forEach((ox) => {
      _dummy.position.set(masaX + ox, 3.65, gz);
      _dummy.updateMatrix();
      if (isMainMarker) hCSleeveLowNeon.push(_dummy.matrix.clone());
      else hCSleeveLowMat.push(_dummy.matrix.clone());

      _dummy.position.set(masaX + ox, 10.2, gz);
      _dummy.updateMatrix();
      if (isMainMarker) hCSleeveHighNeon.push(_dummy.matrix.clone());
      else hCSleeveHighMat.push(_dummy.matrix.clone());
    });

    if (isMainMarker) {
      [-13.15, 13.15].forEach((ox) => {
        _dummy.position.set(masaX + ox, 3.65, gz);
        _dummy.updateMatrix();
        hOuterLowMats.push(_dummy.matrix.clone());

        _dummy.position.set(masaX + ox, 10.2, gz);
        _dummy.updateMatrix();
        hOuterHighMats.push(_dummy.matrix.clone());
      });
      [-13.75, 13.75].forEach((wx) => {
        _dummy.position.set(masaX + wx, 3.85, gz);
        _dummy.updateMatrix();
        hSconceMats.push(_dummy.matrix.clone());
      });
    }
  });

  const hBeamInst = makeStaticInst(harwalahCrossBeamGeo, greenMasaMat, hBeamMats);
  const hLedInst = makeStaticInst(harwalahCrossLedGeo, greenNeonMat, hLedMats);
  const hCHighNeonInst = makeStaticInst(harwalahUpperColRingGeo, greenNeonMat, hCSleeveHighNeon);
  const hCHighMatInst = makeStaticInst(harwalahUpperColRingGeo, greenMasaMat, hCSleeveHighMat);
  const hOuterHighInst = makeStaticInst(harwalahOuterSleeveGeo, greenMasaMat, hOuterHighMats);
  if (hBeamInst) masaOverheadMeshes.push(hBeamInst);
  if (hLedInst) masaOverheadMeshes.push(hLedInst);
  if (hCHighNeonInst) masaOverheadMeshes.push(hCHighNeonInst);
  if (hCHighMatInst) masaOverheadMeshes.push(hCHighMatInst);
  if (hOuterHighInst) masaOverheadMeshes.push(hOuterHighInst);
  makeStaticInst(harwalahCentralSleeveGeo, greenNeonMat, hCSleeveLowNeon);
  makeStaticInst(harwalahCentralSleeveGeo, greenMasaMat, hCSleeveLowMat);
  makeStaticInst(harwalahOuterSleeveGeo, greenNeonMat, hOuterLowMats);
  makeStaticInst(harwalahSconceGeo, greenNeonMat, hSconceMats);

  const harwalahLongLedGeo = track(new THREE.BoxGeometry(0.28, 0.14, 25.2));
  [-7.9, 0, 7.9].forEach((lx) => {
    const lowStrip = new THREE.Mesh(harwalahLongLedGeo, greenNeonMat);
    lowStrip.position.set(masaX + lx, 6.9, 25.0);
    const highStrip = new THREE.Mesh(harwalahLongLedGeo, greenNeonMat);
    highStrip.position.set(masaX + lx, masaRoofY - 0.56, 25.0);
    masaOverheadMeshes.push(lowStrip, highStrip);
    masaGroup.add(lowStrip, highStrip);
  });

  // Zamzam Water Cooler Stations & Drinking Fountains sparsely placed along outer Mas'a edges (none along central wheelchair lane)
  [-44.2, 44.2].forEach((cz) => {
    colmanRacks.push({ x: masaX - 12.75, z: cz, rotY: Math.PI / 2, barrels: 4 });
    colmanRacks.push({ x: masaX + 12.75, z: cz, rotY: -Math.PI / 2, barrels: 4 });
  });
  [-12.95, 12.95].forEach((fz) => {
    drinkingFountains.push({ x: masaX - 12.75, z: fz, rotY: Math.PI / 2, taps: 4 });
    drinkingFountains.push({ x: masaX + 12.75, z: fz, rotY: -Math.PI / 2, taps: 4 });
  });

  // Mount Safa (+Z = 70) & Mount Marwah (-Z = -70)
  const createSafaMarwahMount = (zPos: number, isSafa: boolean) => {
    const g = new THREE.Group();
    g.position.set(masaX, 0, zPos);

    const terraceBaseY = MASA_SUMMIT_TERRACE_Y;

    const terrace1 = new THREE.Mesh(
      track(new THREE.CylinderGeometry(7.8, 8.4, 0.16, 28)),
      whiteMarbleMat
    );
    terrace1.position.set(0, terraceBaseY + 0.06, isSafa ? 1.2 : -1.2);
    terrace1.userData.ignoreCameraOcclusion = true;

    const buildWalkableRockPlateauGeo = () => {
      const segX = 28;
      const segZ = 18;
      const minLx = -9.5;
      const maxLx = 9.5;
      const minLz = -4.6;
      const maxLz = 4.6;
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      for (let iz = 0; iz <= segZ; iz++) {
        const fz = iz / segZ;
        const lz = THREE.MathUtils.lerp(minLz, maxLz, fz);
        const wz = zPos + lz;
        for (let ix = 0; ix <= segX; ix++) {
          const fx = ix / segX;
          const lx = THREE.MathUtils.lerp(minLx, maxLx, fx);
          const wx = masaX + lx;
          let wy = getMasaGroundHeightAt(wx, wz);
          const distFromStand = Math.hypot(lx, wz - (isSafa ? MASA_SUMMIT_STAND_Z : -MASA_SUMMIT_STAND_Z));
          if (distFromStand > 2.4 && wy > MASA_SUMMIT_TERRACE_Y + 0.04) {
            wy += Math.sin(lx * 2.3 + lz * 1.9) * 0.045;
          }
          positions.push(lx, wy, lz);
          uvs.push(fx * 2.6, fz * 2.2);
        }
      }
      const stride = segX + 1;
      for (let iz = 0; iz < segZ; iz++) {
        for (let ix = 0; ix < segX; ix++) {
          const a = iz * stride + ix;
          const b = a + 1;
          const c = (iz + 1) * stride + ix;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };
    const rockPlateau = new THREE.Mesh(track(buildWalkableRockPlateauGeo()), rockMat);
    rockPlateau.userData.ignoreCameraOcclusion = true;

    const rock1 = new THREE.Mesh(track(new THREE.DodecahedronGeometry(3.2, 1)), rockMat);
    rock1.scale.set(2.05, 0.56, 0.85);
    rock1.position.set(0, terraceBaseY + 1.05, isSafa ? 2.1 : -2.1);

    const rock2 = new THREE.Mesh(track(new THREE.DodecahedronGeometry(2.3, 1)), rockMat);
    rock2.scale.set(1.55, 0.65, 0.85);
    rock2.position.set(-2.6, terraceBaseY + 1.38, isSafa ? 2.35 : -2.35);

    const rock3 = new THREE.Mesh(track(new THREE.DodecahedronGeometry(2.05, 1)), rockMat);
    rock3.scale.set(1.6, 0.62, 0.85);
    rock3.position.set(2.7, terraceBaseY + 1.24, isSafa ? 2.15 : -2.15);

    const rock4 = new THREE.Mesh(track(new THREE.DodecahedronGeometry(1.5, 1)), rockMat);
    rock4.scale.set(1.45, 0.55, 0.78);
    rock4.position.set(0.15, terraceBaseY + 1.55, isSafa ? 2.75 : -2.75);

    const railArc = new THREE.Mesh(
      track(new THREE.TorusGeometry(9.4, 0.16, 6, 26, Math.PI)),
      whiteMarbleMat
    );
    railArc.rotation.x = Math.PI / 2;
    railArc.rotation.z = isSafa ? 0 : Math.PI;
    railArc.position.set(0, terraceBaseY + 0.98, isSafa ? -0.4 : 0.4);

    const railGoldCap = new THREE.Mesh(
      track(new THREE.TorusGeometry(9.4, 0.09, 6, 26, Math.PI)),
      goldMat
    );
    railGoldCap.rotation.x = Math.PI / 2;
    railGoldCap.rotation.z = isSafa ? 0 : Math.PI;
    railGoldCap.position.set(0, terraceBaseY + 1.14, isSafa ? -0.4 : 0.4);

    const balusterGeo = track(new THREE.CylinderGeometry(0.08, 0.1, 0.98, 8));
    const balusterInst = track(new THREE.InstancedMesh(balusterGeo, whiteMarbleMat, 11));
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    for (let bi = 0; bi <= 10; bi++) {
      const ang = (bi / 10) * Math.PI * (isSafa ? 1 : -1);
      const bx = Math.cos(ang) * 9.4;
      const bz = (isSafa ? -0.4 : 0.4) + Math.sin(ang) * 9.4;
      _dummy.position.set(bx, terraceBaseY + 0.49, bz);
      _dummy.updateMatrix();
      balusterInst.setMatrixAt(bi, _dummy.matrix);
    }
    balusterInst.instanceMatrix.needsUpdate = true;
    balusterInst.computeBoundingSphere();
    g.add(balusterInst);

    const plaqueMat = track(
      new THREE.MeshStandardMaterial({
        map: isSafa ? safaPlaqueTex : marwahPlaqueTex,
        emissive: new THREE.Color(0x0d4f3c),
        emissiveIntensity: 0.45,
        roughness: 0.35,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const plaqueMesh = new THREE.Mesh(track(new THREE.BoxGeometry(11.0, 1.42, 0.3)), plaqueMat);
    plaqueMesh.position.set(0, 6.02, isSafa ? -5.8 : 5.8);
    plaqueMesh.userData.ignoreCameraOcclusion = true;
    if (!isSafa) plaqueMesh.rotation.y = Math.PI;

    // Safa (circular) & Marwah (octagonal drum) domes raised proudly on drum plinths above masaRoof (y=15.6)
    const rotunda = createSaudiRibbedDome(archCtx, isSafa ? 10.6 : 10.2, 2.5, {
      ribCount: 16,
      finialScale: 1.05,
      sideSegments: isSafa ? 24 : 8,
      useRoofMats: true,
    });
    rotunda.position.set(0, masaRoofY + 1.15, -0.5);

    const { brassGeo: mountBrassGeo, glowGeo: mountGlowGeo } = createHaramChandelierGeos(archCtx, 1.85);
    const mountChandBrass = new THREE.Mesh(mountBrassGeo, roofGoldMat);
    mountChandBrass.position.set(0, masaRoofY - 2.45, -0.5);
    const mountChandGlow = new THREE.Mesh(mountGlowGeo, roofLampGlowMat);
    mountChandGlow.position.set(0, masaRoofY - 2.45, -0.5);

    upperRoofMeshes.push(rotunda, mountChandBrass, mountChandGlow);
    masaOverheadMeshes.push(rotunda, mountChandBrass, mountChandGlow);
    g.add(
      terrace1,
      rockPlateau,
      rock1,
      rock2,
      rock3,
      rock4,
      railArc,
      railGoldCap,
      plaqueMesh,
      rotunda,
      mountChandBrass,
      mountChandGlow
    );
    ctx.objs.walkableGroundMeshes.push(terrace1, rockPlateau, rock1, rock2, rock3, rock4);

    if (isSafa) {
      // Closed solid semicircular Southern Safa Rotunda drum sealing cleanly into Bab Al-Safa (gate-13 at world z = 98.8, local z = 28.8)
      const apseCenterZ = 15.5;
      const buildArcRingGeo = (
        rOut: number,
        rIn: number,
        aStart: number,
        aEnd: number,
        height: number,
        segs = 20
      ) => {
        const s = new THREE.Shape();
        for (let i = 0; i <= segs; i++) {
          const a = THREE.MathUtils.lerp(aStart, aEnd, i / segs);
          const sx = Math.cos(a) * rOut;
          const sy = -Math.sin(a) * rOut;
          if (i === 0) s.moveTo(sx, sy);
          else s.lineTo(sx, sy);
        }
        for (let i = segs; i >= 0; i--) {
          const a = THREE.MathUtils.lerp(aStart, aEnd, i / segs);
          s.lineTo(Math.cos(a) * rIn, -Math.sin(a) * rIn);
        }
        s.closePath();
        const geo = track(new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: false }));
        geo.rotateX(-Math.PI / 2);
        return geo;
      };

      // East & West solid curved drum walls meeting gate-13's outer stone pillars (x = ±4.4) with zero gap
      const gateHalfAng = 0.295; // sin(0.295) * 14.15 = 4.11m, right inside ±4.4m pillar (3.525..5.275)
      const arcRanges: Array<[number, number]> = [
        [0, Math.PI / 2 - gateHalfAng],
        [Math.PI / 2 + gateHalfAng, Math.PI],
      ];
      arcRanges.forEach(([aStart, aEnd]) => {
        const drumWall = new THREE.Mesh(
          buildArcRingGeo(14.15, 12.65, aStart, aEnd, masaRoofY, 20),
          stoneMat
        );
        drumWall.position.set(0, 0, apseCenterZ);

        const drumDado = new THREE.Mesh(
          buildArcRingGeo(14.32, 12.55, aStart, aEnd, 2.22, 20),
          warmGraniteMat
        );
        drumDado.position.set(0, 0, apseCenterZ);

        g.add(drumWall, drumDado);
      });

      // Full continuous 180-degree white marble cornice band crowning the drum
      const drumCornice = new THREE.Mesh(
        buildArcRingGeo(14.44, 12.48, 0, Math.PI, 0.56, 36),
        whiteMarbleMat
      );
      drumCornice.position.set(0, masaRoofY - 0.04, apseCenterZ);
      g.add(drumCornice);

      // 6 Arched mashrabiya facade windows (3 East, 3 West) following the circular rotunda drum
      const rotWinFrameGeo = track(new THREE.BoxGeometry(3.2, 6.8, 1.72));
      const rotWinMashGeo = track(new THREE.BoxGeometry(2.82, 6.4, 1.8));
      const rotWinSillGeo = track(new THREE.BoxGeometry(3.42, 0.28, 1.94));
      const rotWinAngles = [0.27, 0.64, 1.01, Math.PI - 1.01, Math.PI - 0.64, Math.PI - 0.27];
      rotWinAngles.forEach((wa) => {
        const wx = Math.cos(wa) * 13.4;
        const wz = apseCenterZ + Math.sin(wa) * 13.4;
        const ry = Math.PI / 2 - wa;
        const wf = new THREE.Mesh(rotWinFrameGeo, whiteMarbleMat);
        wf.position.set(wx, 7.25, wz);
        wf.rotation.y = ry;
        const wm = new THREE.Mesh(rotWinMashGeo, mashrabiyaMat);
        wm.position.set(wx, 7.25, wz);
        wm.rotation.y = ry;
        const ws = new THREE.Mesh(rotWinSillGeo, goldMat);
        ws.position.set(wx, 3.72, wz);
        ws.rotation.y = ry;
        g.add(wf, wm, ws);
      });

      // Full continuous 180-degree solid semicircular marble roof slab (+0.03m proud of masaRoof top)
      const fullRoofShape = new THREE.Shape();
      fullRoofShape.moveTo(14.35, 0);
      for (let wi = 0; wi <= 36; wi++) {
        const ang = (wi / 36) * Math.PI;
        fullRoofShape.lineTo(Math.cos(ang) * 14.35, -Math.sin(ang) * 14.35);
      }
      fullRoofShape.closePath();
      const apseRoofGeo = track(new THREE.ExtrudeGeometry(fullRoofShape, { depth: 1.12, bevelEnabled: false }));
      apseRoofGeo.rotateX(-Math.PI / 2);
      applyWorldPlanarUvs(apseRoofGeo, 10.0);
      const apseRoof = new THREE.Mesh(apseRoofGeo, roofMatAccent);
      apseRoof.position.set(0, masaRoofY + 0.01, apseCenterZ);

      // Underside coffered ceiling soffit inside the Safa vestibule
      const soffitShape = new THREE.Shape();
      soffitShape.moveTo(13.0, 0);
      for (let wi = 0; wi <= 32; wi++) {
        const ang = (wi / 32) * Math.PI;
        soffitShape.lineTo(Math.cos(ang) * 13.0, Math.sin(ang) * 13.0);
      }
      soffitShape.closePath();
      const apseSoffitGeo = track(new THREE.ShapeGeometry(soffitShape));
      apseSoffitGeo.rotateX(Math.PI / 2);
      applyWorldPlanarUvs(apseSoffitGeo, 7.8);
      const apseSoffit = new THREE.Mesh(apseSoffitGeo, ceilingCofferMat);
      apseSoffit.position.set(0, masaRoofY - 0.02, apseCenterZ);

      upperRoofMeshes.push(apseRoof, apseSoffit);
      masaOverheadMeshes.push(apseRoof, apseSoffit);
      g.add(apseRoof, apseSoffit);

      // Continuous curved marble roof parapet + gold coping cap terminating flush into gate-13 lintel sides (x = ±5.5)
      const parapetHalfAng = 0.39;
      [
        [0, Math.PI / 2 - parapetHalfAng],
        [Math.PI / 2 + parapetHalfAng, Math.PI],
      ].forEach(([pStart, pEnd]) => {
        const apseParapet = new THREE.Mesh(
          buildArcRingGeo(14.34, 13.86, pStart, pEnd, 0.96, 18),
          roofWhiteMarbleMat
        );
        apseParapet.position.set(0, masaRoofY + 1.13, apseCenterZ);
        const apseParapetGold = new THREE.Mesh(
          buildArcRingGeo(14.38, 13.82, pStart, pEnd, 0.12, 18),
          roofGoldMat
        );
        apseParapetGold.position.set(0, masaRoofY + 2.09, apseCenterZ);
        upperRoofMeshes.push(apseParapet, apseParapetGold);
        masaOverheadMeshes.push(apseParapet, apseParapetGold);
        g.add(apseParapet, apseParapetGold);
      });

      // Solid interior marble vestibule floor + gentle entry ramp from gate-13 (z = 98.8) up to Safa portal (z = 85.5)
      const vestFloorGeo = track(new THREE.ExtrudeGeometry(fullRoofShape, { depth: 0.1, bevelEnabled: false }));
      vestFloorGeo.rotateX(-Math.PI / 2);
      applyWorldPlanarUvs(vestFloorGeo, 8.0);
      const vestFloor = new THREE.Mesh(vestFloorGeo, masaFloorMat);
      vestFloor.scale.set(0.92, 1, 0.92);
      vestFloor.position.set(0, -0.01, apseCenterZ);
      vestFloor.userData.ignoreCameraOcclusion = true;
      g.add(vestFloor);

      const safaJoinY = getMasaFloorSlabY(85.5);
      const gateThreshY = 0.1;
      const rampRise = safaJoinY - gateThreshY;
      const rampRun = 13.3;
      const rampLen = Math.hypot(rampRun, rampRise);
      const rampPitch = Math.atan2(rampRise, rampRun);
      const vestRampGeo = track(new THREE.BoxGeometry(9.0, 0.14, rampLen));
      applyWorldPlanarUvs(vestRampGeo, 6.0);
      const vestRamp = new THREE.Mesh(vestRampGeo, masaFloorMat);
      vestRamp.position.set(0, (safaJoinY + gateThreshY) * 0.5 - 0.05, apseCenterZ + rampRun * 0.5);
      vestRamp.rotation.x = rampPitch;
      vestRamp.userData.ignoreCameraOcclusion = true;
      g.add(vestRamp);
    } else {
      // Marwah (2) Northern Vestibule Wings aligned flush with Gate 25 (z = -81.5) so Gate 119 stays fully unobstructed
      [-9.2, 9.2].forEach((vx) => {
        const vestWing = new THREE.Mesh(
          track(new THREE.BoxGeometry(8.8, masaRoofY, 1.7)),
          stoneMat
        );
        vestWing.position.set(vx, masaRoofY / 2, -10.8);
        const vestCornice = new THREE.Mesh(
          track(new THREE.BoxGeometry(9.1, 0.55, 1.95)),
          whiteMarbleMat
        );
        vestCornice.position.set(vx, masaRoofY + 0.28, -10.8);
        g.add(vestWing, vestCornice);
      });
      const vestRoofGeo = track(new THREE.BoxGeometry(27.6, 1.1, 1.95));
      applyWorldPlanarUvs(vestRoofGeo, 10.0);
      const vestRoof = new THREE.Mesh(vestRoofGeo, roofMatAccent);
      vestRoof.position.set(0, masaRoofY + 0.55, -10.8);
      upperRoofMeshes.push(vestRoof);
      masaOverheadMeshes.push(vestRoof);
      g.add(vestRoof);
    }

    return g;
  };
  masaGroup.add(createSafaMarwahMount(HARAM_DIMENSIONS.safaZ, true));
  masaGroup.add(createSafaMarwahMount(HARAM_DIMENSIONS.marwahZ, false));

  // Diagonal Stepped NE Link Gallery (x <= 59.2, strictly west of Al-Mas'a West Facade)
  const neLinkShape = new THREE.Shape();
  neLinkShape.moveTo(51.0, 59.5);
  neLinkShape.lineTo(59.2, 62.5);
  neLinkShape.lineTo(59.2, 78.5);
  neLinkShape.lineTo(55.5, 81.5);
  neLinkShape.lineTo(48.0, 74.0);
  neLinkShape.lineTo(48.0, 62.0);
  neLinkShape.closePath();
  const neLinkRoofGeo = track(new THREE.ExtrudeGeometry(neLinkShape, { depth: 1.25, bevelEnabled: false }));
  neLinkRoofGeo.rotateX(-Math.PI / 2);
  applyWorldPlanarUvs(neLinkRoofGeo, 10.0);
  const neLinkRoof = new THREE.Mesh(neLinkRoofGeo, roofMatAccent);
  neLinkRoof.position.y = 13.6;
  const neLinkCeilingGeo = track(new THREE.ShapeGeometry(neLinkShape));
  neLinkCeilingGeo.rotateX(-Math.PI / 2);
  applyWorldPlanarUvs(neLinkCeilingGeo, 8.5);
  const neLinkCeiling = new THREE.Mesh(neLinkCeilingGeo, ceilingCofferMat);
  neLinkCeiling.position.y = 13.56;
  upperRoofMeshes.push(neLinkRoof, neLinkCeiling);
  roofMeshes.push(neLinkRoof);
  masaGroup.add(neLinkRoof, neLinkCeiling);

  // =========================================================================
  // 6. 3RD SAUDI EXPANSION (KING ABDULLAH COMPLEX: INNER HALL + FORECOURT +
  //    2 SKY-BRIDGES + OUTER CURVED NORTHERN CRESCENT)
  // =========================================================================
  const expGroup = new THREE.Group();
  root.add(expGroup);

  const expH = 15.0;

  // --- PART A: INNER PRAYER HALL (z = -59.8..-102, plus West Shoulder x = -76..-56) ---
  const expInnerFloorShape = new THREE.Shape();
  expInnerFloorShape.moveTo(-56.0, 59.8);
  expInnerFloorShape.lineTo(-76.0, 59.8);
  expInnerFloorShape.lineTo(-76.0, 99.0);
  expInnerFloorShape.lineTo(-71.0, 102.0);
  expInnerFloorShape.lineTo(56.0, 102.0);
  expInnerFloorShape.lineTo(56.0, 59.8);
  expInnerFloorShape.closePath();
  const expInnerFloorGeo = track(new THREE.ShapeGeometry(expInnerFloorShape));
  expInnerFloorGeo.rotateX(-Math.PI / 2);
  const expInnerFloor = new THREE.Mesh(expInnerFloorGeo, carpetMat);
  expInnerFloor.position.y = 0.104;
  expInnerFloor.userData.ignoreCameraOcclusion = true;
  expGroup.add(expInnerFloor);

  const expCentralAisleGeo = track(new THREE.BoxGeometry(11.0, 0.05, 96));
  const expAisleUv = expCentralAisleGeo.getAttribute('uv');
  if (expAisleUv) {
    for (let i = 0; i < expAisleUv.count; i++) {
      expAisleUv.setXY(i, (expAisleUv.getX(i) * 11.0) / 86, (expAisleUv.getY(i) * 96) / 86);
    }
    expAisleUv.needsUpdate = true;
  }
  const expCentralAisle = new THREE.Mesh(expCentralAisleGeo, matafMat);
  expCentralAisle.position.set(0, 0.17, -107.5);
  expCentralAisle.userData.ignoreCameraOcclusion = true;
  expGroup.add(expCentralAisle);

  // Open North Forecourt Marble Plaza (z = -102..-133, x = -78..+54)
  const forecourtGeo = track(new THREE.BoxGeometry(132, 0.12, 34));
  {
    const fPos = forecourtGeo.getAttribute('position');
    const fNorm = forecourtGeo.getAttribute('normal');
    const fUv = forecourtGeo.getAttribute('uv');
    if (fPos && fNorm && fUv) {
      for (let i = 0; i < fUv.count; i++) {
        const px = fPos.getX(i) - 12;
        const py = fPos.getY(i) + 0.02;
        const pz = fPos.getZ(i) - 118;
        if (Math.abs(fNorm.getY(i)) > 0.5) {
          fUv.setXY(i, px / 86, -pz / 86);
        } else if (Math.abs(fNorm.getX(i)) > 0.5) {
          fUv.setXY(i, pz / 86, py / 86);
        } else {
          fUv.setXY(i, px / 86, py / 86);
        }
      }
      fUv.needsUpdate = true;
    }
  }
  const forecourtFloor = new THREE.Mesh(forecourtGeo, plazaMat);
  forecourtFloor.position.set(-12, 0.02, -118);
  forecourtFloor.userData.ignoreCameraOcclusion = true;
  expGroup.add(forecourtFloor);

  // Inner Hall North Courtyard Wall (z = -102) tightly meeting sky-bridge openings (±14.5, width 5.6 -> ±17.3 / ±11.7)
  buildArchedSaudiWall(expGroup, -71.0, -102.0, -17.3, -102.0, expH, 5.8);
  buildArchedSaudiWall(expGroup, -11.7, -102.0, -5.8, -102.0, expH, 5.7);
  buildArchedSaudiWall(expGroup, 5.8, -102.0, 11.7, -102.0, expH, 5.7);
  buildArchedSaudiWall(expGroup, 17.3, -102.0, 56.0, -102.0, expH, 5.4);

  // Inner Hall West Shoulder Walls (framing Western Courtyard (5) & Gate 160)
  buildArchedSaudiWall(expGroup, -76.0, -99.0, -76.0, -89.5, expH, 4.8);
  buildArchedSaudiWall(expGroup, -76.0, -82.5, -76.0, -60.0, expH, 5.6);
  buildArchedSaudiWall(expGroup, -76.0, -60.0, -56.0, -60.0, expH, 5.0);
  buildArchedSaudiWall(expGroup, -76.0, -99.0, -71.0, -102.0, expH, 3.0);

  // Inner Hall East Wall (framing Gate 119 at [56, 0, -86])
  buildArchedSaudiWall(expGroup, 56.0, -102.0, 56.0, -89.5, expH, 4.2);
  buildArchedSaudiWall(expGroup, 56.0, -82.5, 56.0, -75.0, expH, 3.8);

  // South Walls linking into Northern Riwaq (preserving open central corridor)
  buildArchedSaudiWall(expGroup, -56.0, -60.0, -41.6, -60.0, 14.0, 4.8);
  buildArchedSaudiWall(expGroup, -36.4, -60.0, -23.0, -60.0, 14.0, 4.5);
  buildArchedSaudiWall(expGroup, 20.0, -60.0, 39.4, -60.0, 14.0, 4.8);
  buildArchedSaudiWall(expGroup, 44.6, -60.0, 51.0, -60.0, 14.0, 4.5);
  {
    const neLowerArch = new THREE.Mesh(
      createPointedArchBayGeometry(8.4, 7.0, 6.4, 3.8, 6.2, 1.05),
      stoneMat
    );
    neLowerArch.position.set(55.2, 0, -60.0);
    const neUpperArch = new THREE.Mesh(
      createPointedArchBayGeometry(8.4, 7.0, 6.2, 3.6, 6.2, 0.95),
      stoneMat
    );
    neUpperArch.position.set(55.2, 7.0, -60.0);
    const neCornice = new THREE.Mesh(track(new THREE.BoxGeometry(8.6, 0.5, 1.45)), whiteMarbleMat);
    neCornice.position.set(55.2, 14.18, -60.0);
    expGroup.add(neLowerArch, neUpperArch, neCornice);
  }

  // Stepped Recessed Courtyard East Side Wall (trimmed flush to Outer Crescent at z = -116 to avoid overlap; West side uses crescent wall directly)
  buildArchedSaudiWall(expGroup, 54.0, -102.0, 54.0, -116.0, expH, 5.5);

  // --- PART C: TWO ELEVATED COLONNADED SKY-BRIDGES (x = -14.5 & x = +14.5, neatly bounded inside z = -102..-132 rims) ---
  const brSealPierGeo = track(new THREE.BoxGeometry(0.72, expH + 2.02, 0.88));
  const brSealCapGeo = track(new THREE.BoxGeometry(0.8, 0.14, 0.96));
  [-14.5, 14.5].forEach((bx) => {
    const brDeck = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.6, 0.9, 30.8)),
      roofStoneMat
    );
    brDeck.position.set(bx, 7.25, -117.0);

    const brDeckCofferGeo = track(new THREE.PlaneGeometry(5.4, 30.2));
    brDeckCofferGeo.rotateX(Math.PI / 2);
    applyWorldPlanarUvs(brDeckCofferGeo, 5.4);
    const brDeckCoffer = new THREE.Mesh(brDeckCofferGeo, ceilingCofferMat);
    brDeckCoffer.position.set(bx, 6.78, -117.0);
    lowerRoofMeshes.push(brDeckCoffer);
    expGroup.add(brDeckCoffer);

    [-2.5, 2.5].forEach((sideX) => {
      const brSideWall = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.55, 6.8, 30.4)),
        roofStoneMat
      );
      brSideWall.position.set(bx + sideX, 11.1, -117.0);

      const brScreen = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.62, 4.2, 27.6)),
        roofMashrabiyaMat
      );
      brScreen.position.set(bx + sideX, 10.9, -117.0);
      lowerRoofMeshes.push(brSideWall, brScreen);
      expGroup.add(brSideWall, brScreen);
    });

    const brRoofGeo = track(new THREE.BoxGeometry(6.0, 1.05, 30.4));
    applyWorldPlanarUvs(brRoofGeo, 10.0);
    const brRoof = new THREE.Mesh(
      brRoofGeo,
      roofMatAccent
    );
    brRoof.position.set(bx, expH + 0.36, -117.0);

    const brRoofCoffer = new THREE.Mesh(brDeckCofferGeo, ceilingCofferMat);
    brRoofCoffer.position.set(bx, expH - 0.19, -117.0);

    // Parapet copings trimmed strictly inside z = -102.2..-131.6 so zero white stubs poke onto the Outer Crescent roof
    const brCopingL = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.88, 29.4)), roofWhiteMarbleMat);
    brCopingL.position.set(bx - 2.75, expH + 1.32, -116.9);
    const brCopingR = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.88, 29.4)), roofWhiteMarbleMat);
    brCopingR.position.set(bx + 2.75, expH + 1.32, -116.9);
    const brGoldL = new THREE.Mesh(track(new THREE.BoxGeometry(0.49, 0.12, 29.4)), roofGoldMat);
    brGoldL.position.set(bx - 2.75, expH + 1.82, -116.9);
    const brGoldR = new THREE.Mesh(track(new THREE.BoxGeometry(0.49, 0.12, 29.4)), roofGoldMat);
    brGoldR.position.set(bx + 2.75, expH + 1.82, -116.9);

    // Vertical junction seal piers closing angled sky-bridge abutment seams at both ends
    [-2.74, 2.74].forEach((pxOff) => {
      [-131.82, -102.05].forEach((pzEnd) => {
        const sPier = new THREE.Mesh(brSealPierGeo, whiteMarbleMat);
        sPier.position.set(bx + pxOff, (expH + 2.02) * 0.5, pzEnd);
        const sCap = new THREE.Mesh(brSealCapGeo, roofGoldMat);
        sCap.position.set(bx + pxOff, expH + 2.08, pzEnd);
        upperRoofMeshes.push(sCap);
        expGroup.add(sPier, sCap);
      });
    });

    upperRoofMeshes.push(brRoof, brRoofCoffer, brCopingL, brCopingR, brGoldL, brGoldR);
    lowerRoofMeshes.push(brDeck);
    roofMeshes.push(brRoof);
    expGroup.add(brDeck, brRoof, brRoofCoffer, brCopingL, brCopingR, brGoldL, brGoldR);
  });

  // --- PART D: OUTER CURVED NORTHERN CRESCENT WING (z = -132..-155) ---
  // Polygon in Shape coords (X, -Z_world)
  const crescentFloorShape = new THREE.Shape();
  const crescentVerts: Array<[number, number]> = [
    [54.0, 116.0],
    [54.0, 134.0],
    [36.0, 150.5],
    [12.0, 155.0],
    [-12.0, 155.0],
    [-36.0, 150.5],
    [-58.0, 141.0],
    [-78.0, 128.0],
    [-92.0, 112.0],
    [-92.0, 100.0],
    [-74.35, 100.0],
    [-74.0, 100.2],
    [-74.0, 110.0],
    [-58.0, 122.0],
    [-34.0, 129.0],
    [-14.0, 132.0],
    [14.0, 132.0],
    [34.0, 129.0],
    [47.0, 123.0],
    [47.0, 116.0],
  ];
  crescentVerts.forEach(([vx, vy], idx) => {
    if (idx === 0) crescentFloorShape.moveTo(vx, vy);
    else crescentFloorShape.lineTo(vx, vy);
  });
  crescentFloorShape.closePath();

  const crescentFloorGeo = track(new THREE.ShapeGeometry(crescentFloorShape));
  crescentFloorGeo.rotateX(-Math.PI / 2);
  const crescentFloor = new THREE.Mesh(crescentFloorGeo, carpetMat);
  crescentFloor.position.y = 0.10;
  crescentFloor.userData.ignoreCameraOcclusion = true;
  expGroup.add(crescentFloor);

  // Outer Crescent Perimeter Facades (open at Gate 100 [-8.5..+8.5], Gate 104 [26..34], Gate 142 [-34..-26])
  buildArchedSaudiWall(expGroup, -12.0, -155.0, -8.5, -155.0, expH, 3.5);
  buildArchedSaudiWall(expGroup, 8.5, -155.0, 12.0, -155.0, expH, 3.5);
  buildArchedSaudiWall(expGroup, 12.0, -155.0, 26.0, -152.3, expH, 4.8);
  buildArchedSaudiWall(expGroup, 34.0, -150.8, 36.0, -150.5, expH, 2.2);

  // Seal vertical & cornice seams between Gate 104 (x=30, z=-150) and adjacent crescent facade walls
  {
    const addSeamExtrude = (
      pts: Array<[number, number]>,
      yBase: number,
      height: number,
      mat: THREE.Material,
      mapVerticalStoneUvs = false
    ) => {
      const shape = new THREE.Shape();
      pts.forEach(([px, pz], idx) => {
        if (idx === 0) shape.moveTo(px, -pz);
        else shape.lineTo(px, -pz);
      });
      shape.closePath();

      const geo = track(new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false }));
      geo.rotateX(-Math.PI / 2);
      if (mapVerticalStoneUvs) {
        geo.computeVertexNormals();
        const pos = geo.attributes.position as THREE.BufferAttribute;
        const norm = geo.attributes.normal as THREE.BufferAttribute;
        const uv = geo.attributes.uv as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const vx = pos.getX(i);
          const vy = pos.getY(i);
          const vz = pos.getZ(i);
          const nx = norm.getX(i);
          const ny = norm.getY(i);
          const nz = norm.getZ(i);
          if (Math.abs(ny) < 0.5) {
            const u = Math.abs(nx) >= Math.abs(nz) ? vz * 0.25 : vx * 0.25;
            uv.setXY(i, u, vy / expH);
          } else {
            uv.setXY(i, vx * 0.25, vz * 0.25);
          }
        }
        uv.needsUpdate = true;
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = yBase;
      expGroup.add(mesh);
    };

    // West seam return wall: (26.0, -152.3) -> Gate 104 West pillar core (x <= 27.55, z in [-150.65, -149.25])
    addSeamExtrude(
      [
        [25.6, -152.9],
        [26.13, -153.0],
        [26.86, -150.65],
        [27.55, -150.65],
        [27.55, -149.25],
        [26.4, -149.25],
        [25.55, -151.62],
      ],
      0,
      expH - 0.05,
      stoneMat,
      true
    );
    addSeamExtrude(
      [
        [25.55, -152.94],
        [26.2, -153.06],
        [26.94, -150.68],
        [27.52, -150.68],
        [27.52, -149.17],
        [26.32, -149.17],
        [25.47, -151.58],
      ],
      0,
      2.2,
      warmGraniteMat
    );
    addSeamExtrude(
      [
        [25.6, -153.02],
        [26.23, -153.12],
        [26.78, -151.35],
        [25.95, -151.5],
      ],
      expH - 0.07,
      0.5,
      whiteMarbleMat
    );

    // East seam return wall: Gate 104 East pillar core (x >= 32.45, z in [-150.65, -149.25]) -> (34.0, -150.8)
    addSeamExtrude(
      [
        [34.11, -151.5],
        [34.12, -150.1],
        [33.55, -149.25],
        [32.45, -149.25],
        [32.45, -150.65],
        [33.14, -150.65],
      ],
      0,
      expH - 0.05,
      stoneMat,
      true
    );
    addSeamExtrude(
      [
        [34.12, -151.58],
        [34.12, -150.02],
        [33.6, -149.17],
        [32.48, -149.17],
        [32.48, -150.68],
        [33.06, -150.68],
      ],
      0,
      2.2,
      warmGraniteMat
    );
    addSeamExtrude(
      [
        [34.05, -151.65],
        [34.12, -151.64],
        [34.12, -150.7],
        [33.2, -150.55],
        [33.2, -150.82],
      ],
      expH - 0.07,
      0.5,
      whiteMarbleMat
    );
  }

  buildArchedSaudiWall(expGroup, 36.0, -150.5, 54.0, -134.0, expH, 5.6);
  buildArchedSaudiWall(expGroup, 54.0, -134.0, 54.0, -116.0, expH, 5.8);
  buildArchedSaudiWall(expGroup, 47.0, -116.0, 54.0, -116.0, expH, 3.5);

  buildArchedSaudiWall(expGroup, -12.0, -155.0, -26.0, -152.3, expH, 4.8);
  buildArchedSaudiWall(expGroup, -34.0, -150.8, -36.0, -150.5, expH, 2.2);
  buildArchedSaudiWall(expGroup, -36.0, -150.5, -58.0, -141.0, expH, 5.6);
  buildArchedSaudiWall(expGroup, -58.0, -141.0, -78.0, -128.0, expH, 5.6);
  buildArchedSaudiWall(expGroup, -78.0, -128.0, -92.0, -112.0, expH, 5.4);
  buildArchedSaudiWall(expGroup, -92.0, -112.0, -92.0, -100.0, expH, 4.0);
  buildArchedSaudiWall(expGroup, -92.0, -100.0, -74.33, -100.0, expH, 4.5);

  // Outer Crescent Inner Courtyard Facades (tightly sealed around sky-bridges ±17.3 / ±11.7 & central aisle)
  buildArchedSaudiWall(expGroup, 47.0, -116.0, 47.0, -123.0, expH, 3.5);
  buildArchedSaudiWall(expGroup, 47.0, -123.0, 34.0, -129.0, expH, 5.0);
  buildArchedSaudiWall(expGroup, 34.0, -129.0, 17.3, -131.5, expH, 5.2);
  buildArchedSaudiWall(expGroup, 11.7, -132.0, 5.8, -132.0, expH, 5.4);
  buildArchedSaudiWall(expGroup, -5.8, -132.0, -11.7, -132.0, expH, 5.4);
  buildArchedSaudiWall(expGroup, -17.3, -131.5, -34.0, -129.0, expH, 5.2);
  buildArchedSaudiWall(expGroup, -34.0, -129.0, -58.0, -122.0, expH, 5.6);
  buildArchedSaudiWall(expGroup, -58.0, -122.0, -74.0, -110.0, expH, 5.4);
  buildArchedSaudiWall(expGroup, -74.0, -110.0, -74.0, -100.2, expH, 5.0);

  // Octagonal vertical corner junction pilasters sealing every angled vertex of the King Abdullah Expansion (zero bevel slits or Z-fighting)
  {
    const expCornerVerts: Array<[number, number]> = [
      [56.0, -102.0], [54.0, -102.0], [54.0, -116.0], [47.0, -116.0],
      [47.0, -123.0], [34.0, -129.0], [54.0, -134.0], [36.0, -150.5],
      [12.0, -155.0], [-12.0, -155.0], [-36.0, -150.5], [-58.0, -141.0],
      [-78.0, -128.0], [-92.0, -112.0], [-92.0, -100.0], [-74.33, -100.0],
      [-74.0, -100.2], [-74.0, -110.0], [-58.0, -122.0], [-34.0, -129.0],
      [-76.0, -99.0], [-71.0, -102.0], [-76.0, -60.0],
    ];
    ctx.layout.expCornerVerts.push(...expCornerVerts);
    const cShaftGeo = track(new THREE.CylinderGeometry(0.9, 0.9, expH + 0.04, 8));
    const cDadoGeo = track(new THREE.CylinderGeometry(1.0, 1.0, 2.24, 8));
    const cCorniceGeo = track(new THREE.CylinderGeometry(1.08, 1.08, 0.56, 8));
    const cPostGeo = track(new THREE.CylinderGeometry(0.5, 0.5, 1.04, 8));
    const cCapGeo = track(new THREE.CylinderGeometry(0.56, 0.56, 0.14, 8));

    const cShaftInst = track(new THREE.InstancedMesh(cShaftGeo, stoneMat, expCornerVerts.length));
    const cDadoInst = track(new THREE.InstancedMesh(cDadoGeo, warmGraniteMat, expCornerVerts.length));
    const cCorniceInst = track(new THREE.InstancedMesh(cCorniceGeo, whiteMarbleMat, expCornerVerts.length));
    const cPostInst = track(new THREE.InstancedMesh(cPostGeo, roofWhiteMarbleMat, expCornerVerts.length));
    const cCapInst = track(new THREE.InstancedMesh(cCapGeo, roofGoldMat, expCornerVerts.length));

    _dummy.rotation.set(0, Math.PI / 8, 0);
    _dummy.scale.set(1, 1, 1);
    expCornerVerts.forEach(([vx, vz], idx) => {
      _dummy.position.set(vx, expH * 0.5 + 0.02, vz);
      _dummy.updateMatrix();
      cShaftInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(vx, 1.12, vz);
      _dummy.updateMatrix();
      cDadoInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(vx, expH + 0.21, vz);
      _dummy.updateMatrix();
      cCorniceInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(vx, expH + 1.48, vz);
      _dummy.updateMatrix();
      cPostInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(vx, expH + 2.04, vz);
      _dummy.updateMatrix();
      cCapInst.setMatrixAt(idx, _dummy.matrix);
    });
    [cShaftInst, cDadoInst, cCorniceInst, cPostInst, cCapInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      expGroup.add(inst);
    });
    upperRoofMeshes.push(cPostInst, cCapInst);
  }

  // Outer Crescent Roof Slab (+0.03m offset vs expInnerRoof to eliminate Z-fighting at West Shoulder bevel) + Coffered Ceiling
  const crescentRoofGeo = track(
    new THREE.ExtrudeGeometry(crescentFloorShape, {
      depth: 1.5,
      bevelEnabled: false,
    })
  );
  crescentRoofGeo.rotateX(-Math.PI / 2);
  applyWorldPlanarUvs(crescentRoofGeo, 10.0);
  const crescentRoof = new THREE.Mesh(crescentRoofGeo, roofMatAccent);
  crescentRoof.position.y = expH - 0.52;

  const crescentCeilingGeo = track(new THREE.ShapeGeometry(crescentFloorShape));
  crescentCeilingGeo.rotateX(-Math.PI / 2);
  applyWorldPlanarUvs(crescentCeilingGeo, 10.0);
  const crescentCeiling = new THREE.Mesh(crescentCeilingGeo, ceilingCofferMat);
  crescentCeiling.position.y = expH - 0.57;

  upperRoofMeshes.push(crescentRoof, crescentCeiling);
  roofMeshes.push(crescentRoof);
  expGroup.add(crescentRoof, crescentCeiling);

  // Dense Multi-Bay 3rd Expansion Columns (alternating Cylindrical & Octagonal Marble Shafts)
  const expColCoords: Array<[number, number]> = [];
  const expCylCoords: Array<[number, number]> = [];
  const expOctCoords: Array<[number, number]> = [];
  const expGateCorridors = HARAM_GATES.filter(
    (g) => g.direction === 'expansion' || g.id === 'gate-40' || g.id === 'gate-45' || g.id === 'gate-53'
  ).map((g) => {
    const gx = g.position[0];
    const gz = g.position[2];
    const ix = g.interiorWalkPoint[0];
    const iz = g.interiorWalkPoint[2];
    const dx = ix - gx;
    const dz = iz - gz;
    const len = Math.hypot(dx, dz) || 1;
    return {
      gx,
      gz,
      ux: dx / len,
      uz: dz / len,
      maxAlong: Math.min(len, 24),
      clearHalfW: g.id === 'gate-100' || g.id === 'gate-45' ? 6.2 : 4.8,
    };
  });

  const isBlockingExpGate = (cx: number, cz: number) => {
    for (let i = 0; i < expGateCorridors.length; i++) {
      const g = expGateCorridors[i];
      const rx = cx - g.gx;
      const rz = cz - g.gz;
      const along = rx * g.ux + rz * g.uz;
      if (along < -2.0 || along > g.maxAlong) continue;
      const lat = Math.abs(-rx * g.uz + rz * g.ux);
      if (lat < g.clearHalfW) return true;
    }
    return false;
  };

  const addExpCol = (cx: number, cz: number, forceOct: boolean) => {
    if (isBlockingExpGate(cx, cz)) return;
    expColCoords.push([cx, cz]);
    if (forceOct) expOctCoords.push([cx, cz]);
    else expCylCoords.push([cx, cz]);
  };

  const expInnerXs = [-51, -45, -39, -33, -27, -21, -15, 15, 21, 27, 33, 39, 45, 51];
  const expInnerZs = [-97, -90.4, -83.8, -77.2, -70.6, -64.0];
  expInnerXs.forEach((cx, ix) => {
    expInnerZs.forEach((cz, iz) => {
      addExpCol(cx, cz, (ix + iz) % 2 === 1);
    });
  });

  // West Shoulder bays (-76..-56, z=-97..-64)
  [-70, -64, -58].forEach((cx, ix) => {
    [-96, -89.5, -83, -76.5, -70, -64].forEach((cz, iz) => {
      addExpCol(cx, cz, (ix + iz) % 2 === 0);
    });
  });

  // Northern Crescent multi-bay hall columns
  [-136.5, -142.5, -148.5].forEach((cz, iz) => {
    [-42, -33, -24, -15, 15, 24, 33, 42].forEach((cx, ix) => {
      if (cz <= -147 && Math.abs(cx) > 34) return;
      addExpCol(cx, cz, (ix + iz) % 2 === 1);
    });
  });
  [-54, -64, -76].forEach((cx, ix) => {
    [-125, -132].forEach((cz, iz) => {
      if (cx === -76 && cz === -132) return;
      addExpCol(cx, cz, (ix + iz) % 2 === 0);
    });
  });

  // Sky-bridge ground piers
  [-14.5, 14.5].forEach((px) => {
    [-109, -118, -127].forEach((pz) => addExpCol(px, pz, true));
  });

  const expCylSpecs = createHaramColumnGeometries(archCtx, {
    key: 'expMonumentalCyl',
    shaftShape: 'cylindrical',
    totalHeight: expH - 0.55,
    baseRadius: 0.7,
    topRadius: 0.58,
    plinthHeight: 1.32,
    plinthRadius: 1.0,
    capitalHeight: 1.25,
    abacusSize: 1.92,
    hvacHeight: 2.75,
    hasSecondHvac: 10.2,
  });
  const expOctSpecs = createHaramColumnGeometries(archCtx, {
    key: 'expMonumentalOct',
    shaftShape: 'octagonal',
    totalHeight: expH - 0.55,
    baseRadius: 0.72,
    topRadius: 0.6,
    plinthHeight: 1.32,
    plinthRadius: 1.02,
    capitalHeight: 1.25,
    abacusSize: 1.96,
    hvacHeight: 2.75,
    hasSecondHvac: 10.2,
  });

  const populateExpColGroup = (
    coords: Array<[number, number]>,
    specs: ReturnType<typeof createHaramColumnGeometries>
  ) => {
    if (coords.length === 0) return;
    const pInst = track(new THREE.InstancedMesh(specs.plinthGeo, darkGranitePlinthMat, coords.length));
    const tInst = track(new THREE.InstancedMesh(specs.baseTrimGeo, goldMat, coords.length));
    const sInst = track(new THREE.InstancedMesh(specs.shaftGeo, columnMarbleMat, coords.length));
    const hInst = track(new THREE.InstancedMesh(specs.hvacGeo, columnBrassVentMat, coords.length));
    const cInst = track(new THREE.InstancedMesh(specs.capitalGeo, goldMat, coords.length));
    const aInst = track(new THREE.InstancedMesh(specs.abacusGeo, whiteMarbleMat, coords.length));
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    coords.forEach(([cx, cz], idx) => {
      _dummy.position.set(cx, 0, cz);
      _dummy.updateMatrix();
      pInst.setMatrixAt(idx, _dummy.matrix);
      tInst.setMatrixAt(idx, _dummy.matrix);
      sInst.setMatrixAt(idx, _dummy.matrix);
      hInst.setMatrixAt(idx, _dummy.matrix);
      cInst.setMatrixAt(idx, _dummy.matrix);
      aInst.setMatrixAt(idx, _dummy.matrix);
    });
    [pInst, tInst, sInst, hInst, cInst, aInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      expGroup.add(inst);
    });
  };
  populateExpColGroup(expCylCoords, expCylSpecs);
  populateExpColGroup(expOctCoords, expOctSpecs);

  // Carved Wooden Mushaf (Quran) Stands across 3rd Expansion Bays & Al-Mas'a Resting Edges
  const { woodGeo: expMushafWoodGeo, pageGeo: expMushafPageGeo } = createHaramMushafStandGeos(archCtx);
  const mushafPlacements: Array<{ x: number; z: number; rotY: number }> = [
    { x: -15, z: -70.6, rotY: Math.PI / 2 },
    { x: 15, z: -70.6, rotY: -Math.PI / 2 },
    { x: -27, z: -77.2, rotY: 0 },
    { x: 27, z: -77.2, rotY: 0 },
    { x: -39, z: -83.8, rotY: 0 },
    { x: 39, z: -83.8, rotY: 0 },
    { x: -15, z: -90.4, rotY: Math.PI / 2 },
    { x: 15, z: -90.4, rotY: -Math.PI / 2 },
    { x: -24, z: -136.5, rotY: 0 },
    { x: 24, z: -136.5, rotY: 0 },
    { x: -64, z: -83, rotY: 0 },
    { x: 45, z: -90.4, rotY: 0 },
    { x: masaX - 11.4, z: -32, rotY: Math.PI / 2 },
    { x: masaX + 11.4, z: -32, rotY: -Math.PI / 2 },
    { x: masaX - 11.4, z: 32, rotY: Math.PI / 2 },
    { x: masaX + 11.4, z: 32, rotY: -Math.PI / 2 },
  ];
  const expMushafWoodInst = track(new THREE.InstancedMesh(expMushafWoodGeo, mushafWoodMat, mushafPlacements.length));
  const expMushafPageInst = track(new THREE.InstancedMesh(expMushafPageGeo, mushafPageMat, mushafPlacements.length));
  _dummy.scale.set(1, 1, 1);
  mushafPlacements.forEach((m, idx) => {
    _dummy.position.set(m.x, 0.108, m.z);
    _dummy.rotation.set(0, m.rotY, 0);
    _dummy.updateMatrix();
    expMushafWoodInst.setMatrixAt(idx, _dummy.matrix);
    expMushafPageInst.setMatrixAt(idx, _dummy.matrix);
    mushafStands.push({ x: m.x, z: m.z, rotY: m.rotY });
  });
  expMushafWoodInst.instanceMatrix.needsUpdate = true;
  expMushafWoodInst.computeBoundingSphere();
  expMushafPageInst.instanceMatrix.needsUpdate = true;
  expMushafPageInst.computeBoundingSphere();
  expGroup.add(expMushafWoodInst, expMushafPageInst);

  colmanRacks.push(
    { x: -12.8, z: -72, rotY: Math.PI / 2, barrels: 4 },
    { x: 12.8, z: -72, rotY: -Math.PI / 2, barrels: 4 },
    { x: -12.8, z: -96, rotY: Math.PI / 2, barrels: 4 },
    { x: 12.8, z: -96, rotY: -Math.PI / 2, barrels: 4 }
  );
  drinkingFountains.push(
    { x: -36.5, z: -72, rotY: Math.PI / 2, taps: 4 },
    { x: 36.5, z: -72, rotY: -Math.PI / 2, taps: 4 },
    { x: -36.5, z: -96, rotY: Math.PI / 2, taps: 4 },
    { x: 36.5, z: -96, rotY: -Math.PI / 2, taps: 4 }
  );

  const expNaveArchGeo = createPointedArchBayGeometry(10.5, expH - 0.6, 7.8, 6.8, 12.2, 1.1);
  const expNaveTrimGeo = createPointedArchTrimGeometry(7.8, 6.8, 12.2, 0.24, 1.2);
  const expNaveInst = track(new THREE.InstancedMesh(expNaveArchGeo, stoneMat, 8));
  const expNaveTrimInst = track(new THREE.InstancedMesh(expNaveTrimGeo, goldMat, 8));
  for (let i = 0; i < 4; i++) {
    const az = -96 + i * 10.5;
    [-9.5, 9.5].forEach((nx) => {
      ctx.layout.archPierObbs.push(
        { cx: nx, cz: az - 4.575, halfW: 0.68, halfD: 0.58, rotY: Math.PI / 2 },
        { cx: nx, cz: az + 4.575, halfW: 0.68, halfD: 0.58, rotY: Math.PI / 2 }
      );
    });
    _dummy.position.set(-9.5, 0, az);
    _dummy.rotation.set(0, Math.PI / 2, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    expNaveInst.setMatrixAt(i * 2, _dummy.matrix);
    expNaveTrimInst.setMatrixAt(i * 2, _dummy.matrix);

    _dummy.position.set(9.5, 0, az);
    _dummy.updateMatrix();
    expNaveInst.setMatrixAt(i * 2 + 1, _dummy.matrix);
    expNaveTrimInst.setMatrixAt(i * 2 + 1, _dummy.matrix);
  }
  expNaveInst.instanceMatrix.needsUpdate = true;
  expNaveInst.computeBoundingSphere();
  expNaveTrimInst.instanceMatrix.needsUpdate = true;
  expNaveTrimInst.computeBoundingSphere();
  expGroup.add(expNaveInst, expNaveTrimInst);

  // 3rd Expansion Mezzanine Decks + Underside Coffered Ceilings
  [-33.0, 33.0].forEach((mx) => {
    const expMezzGeo = track(new THREE.BoxGeometry(44, 0.48, 40));
    applyWorldPlanarUvs(expMezzGeo, 10.0);
    const expMezz = new THREE.Mesh(expMezzGeo, roofWhiteMarbleMat);
    expMezz.position.set(mx, 7.4, -81);
    const expMezzCofferGeo = track(new THREE.PlaneGeometry(43.6, 39.6));
    expMezzCofferGeo.rotateX(Math.PI / 2);
    applyWorldPlanarUvs(expMezzCofferGeo, 10.0);
    const expMezzCoffer = new THREE.Mesh(expMezzCofferGeo, ceilingCofferMat);
    expMezzCoffer.position.set(mx, 7.14, -81);
    const expRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 1.0, 40)), roofWhiteMarbleMat);
    expRail.position.set(mx > 0 ? 11.1 : -11.1, 8.1, -81);
    lowerRoofMeshes.push(expMezz, expMezzCoffer, expRail);
    roofMeshes.push(expMezz);
    expGroup.add(expMezz, expMezzCoffer, expRail);
  });

  // Inner Hall Roof Slab + Ornate Coffered Islamic Ceiling & Intersecting Structural Grid Ribs
  const expInnerRoofGeo = track(
    new THREE.ExtrudeGeometry(expInnerFloorShape, {
      depth: 1.5,
      bevelEnabled: false,
    })
  );
  expInnerRoofGeo.rotateX(-Math.PI / 2);
  applyWorldPlanarUvs(expInnerRoofGeo, 10.0);
  const expInnerRoof = new THREE.Mesh(expInnerRoofGeo, roofMatStandard);
  expInnerRoof.position.y = expH - 0.55;

  const expInnerCeilingGeo = track(new THREE.ShapeGeometry(expInnerFloorShape));
  expInnerCeilingGeo.rotateX(-Math.PI / 2);
  applyWorldPlanarUvs(expInnerCeilingGeo, 10.0);
  const expInnerCeiling = new THREE.Mesh(expInnerCeilingGeo, ceilingCofferMat);
  expInnerCeiling.position.y = expH - 0.59;

  // Monumental Structural Coffer Grid Ribs aligned cleanly to Dense Bays
  const expLongRibGeo = track(new THREE.BoxGeometry(0.8, 0.72, 42));
  [-51, -39, -27, -15, 15, 27, 39, 51].forEach((rx) => {
    const lRib = new THREE.Mesh(expLongRibGeo, roofStoneMat);
    lRib.position.set(rx, expH - 0.92, -81);
    upperRoofMeshes.push(lRib);
    expGroup.add(lRib);
  });
  const expCrossRibGeo = track(new THREE.BoxGeometry(108, 0.68, 0.8));
  [-97, -83.8, -77.2, -64].forEach((rz) => {
    const cRib = new THREE.Mesh(expCrossRibGeo, roofStoneMat);
    cRib.position.set(0, expH - 0.92, rz);
    upperRoofMeshes.push(cRib);
    expGroup.add(cRib);
  });

  const expCentralNaveRoofGeo = track(new THREE.BoxGeometry(34, 1.2, 42.2));
  applyWorldPlanarUvs(expCentralNaveRoofGeo, 10.0);
  const expCentralNaveRoof = new THREE.Mesh(expCentralNaveRoofGeo, roofMatAccent);
  expCentralNaveRoof.position.set(0, expH + 0.65, -81);
  const expCentralCornice = new THREE.Mesh(track(new THREE.BoxGeometry(34.8, 0.42, 42.8)), roofWhiteMarbleMat);
  expCentralCornice.position.set(0, expH + 1.35, -81);
  upperRoofMeshes.push(expInnerRoof, expInnerCeiling, expCentralNaveRoof, expCentralCornice);
  roofMeshes.push(expInnerRoof, expCentralNaveRoof);
  expGroup.add(expInnerRoof, expInnerCeiling, expCentralNaveRoof, expCentralCornice);

  // 3rd Expansion Rooftop Pedestrian Walkways & Perimeter Marble Parapets
  [-21, 21, -44, 44].forEach((wx) => {
    const expWalkGeo = track(new THREE.BoxGeometry(2.8, 0.04, 40));
    applyWorldPlanarUvs(expWalkGeo, 2.8);
    const expWalk = new THREE.Mesh(expWalkGeo, rooftopWalkwayMat);
    expWalk.position.set(wx, expH + 0.975, -81);
    upperRoofMeshes.push(expWalk);
    roofMeshes.push(expWalk);
    expGroup.add(expWalk);
  });
  const expCrossWalkGeo = track(new THREE.BoxGeometry(126, 0.045, 2.6));
  applyWorldPlanarUvs(expCrossWalkGeo, 2.6);
  const expCrossWalk = new THREE.Mesh(expCrossWalkGeo, rooftopWalkwayMat);
  expCrossWalk.position.set(-10, expH + 0.985, -82);
  upperRoofMeshes.push(expCrossWalk);
  roofMeshes.push(expCrossWalk);
  expGroup.add(expCrossWalk);

  // Exact edge-aligned perimeter marble parapets & gold coping rims strictly bounded to building corners (zero overflowing bars)
  const addExpRoofParapet = (x1: number, z1: number, x2: number, z2: number, yBase: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) return;
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const ry = Math.atan2(-dz, dx);
    const pBase = new THREE.Mesh(track(new THREE.BoxGeometry(len, 0.94, 0.44)), roofWhiteMarbleMat);
    pBase.position.set(cx, yBase + 0.47, cz);
    pBase.rotation.y = ry;
    const pGold = new THREE.Mesh(track(new THREE.BoxGeometry(len + 0.04, 0.12, 0.48)), roofGoldMat);
    pGold.position.set(cx, yBase + 1.0, cz);
    pGold.rotation.y = ry;
    upperRoofMeshes.push(pBase, pGold);
    expGroup.add(pBase, pGold);
  };

  // Inner Hall perimeter rims (top of expInnerRoof = expH + 0.95; open at sky-bridges ±17.3..±11.7)
  const innerParapetY = expH + 0.95;
  addExpRoofParapet(-71.0, -101.76, -17.3, -101.76, innerParapetY);
  addExpRoofParapet(-11.7, -101.76, 11.7, -101.76, innerParapetY);
  addExpRoofParapet(17.3, -101.76, 55.76, -101.76, innerParapetY);
  addExpRoofParapet(-75.76, -98.88, -71.0, -101.76, innerParapetY);
  addExpRoofParapet(-75.76, -60.24, -75.76, -98.88, innerParapetY);
  addExpRoofParapet(-56.0, -60.24, -75.76, -60.24, innerParapetY);
  addExpRoofParapet(55.76, -101.76, 55.76, -60.24, innerParapetY);

  // Outer Crescent outer & inner courtyard angled rims (top of crescentRoof = expH + 0.98; open at Gate 100 & sky-bridges)
  const crescentParapetY = expH + 0.98;
  addExpRoofParapet(-12.0, -154.76, -9.2, -154.76, crescentParapetY);
  addExpRoofParapet(9.2, -154.76, 12.0, -154.76, crescentParapetY);
  addExpRoofParapet(12.0, -154.76, 35.9, -150.28, crescentParapetY);
  addExpRoofParapet(35.9, -150.28, 53.76, -133.9, crescentParapetY);
  addExpRoofParapet(53.76, -133.9, 53.76, -116.24, crescentParapetY);
  addExpRoofParapet(53.76, -116.24, 47.24, -116.24, crescentParapetY);
  addExpRoofParapet(-12.0, -154.76, -35.9, -150.28, crescentParapetY);
  addExpRoofParapet(-35.9, -150.28, -57.9, -140.8, crescentParapetY);
  addExpRoofParapet(-57.9, -140.8, -77.8, -127.85, crescentParapetY);
  addExpRoofParapet(-77.8, -127.85, -91.76, -111.9, crescentParapetY);
  addExpRoofParapet(-91.76, -111.9, -91.76, -100.24, crescentParapetY);
  addExpRoofParapet(-91.76, -100.24, -74.35, -100.24, crescentParapetY);

  addExpRoofParapet(47.24, -116.24, 47.24, -123.12, crescentParapetY);
  addExpRoofParapet(47.24, -123.12, 34.0, -129.22, crescentParapetY);
  addExpRoofParapet(34.0, -129.22, 17.3, -131.74, crescentParapetY);
  addExpRoofParapet(11.7, -132.24, -11.7, -132.24, crescentParapetY);
  addExpRoofParapet(-17.3, -131.74, -34.0, -129.22, crescentParapetY);
  addExpRoofParapet(-34.0, -129.22, -58.0, -122.24, crescentParapetY);
  addExpRoofParapet(-58.0, -122.24, -74.24, -110.12, crescentParapetY);
  addExpRoofParapet(-74.24, -110.12, -74.24, -100.24, crescentParapetY);

  // Authentic 5 Domes on Inner Expansion Hall + Sculpted Cupola Interiors + Monumental 3-Tier Chandeliers
  const expMainDome = createSaudiRibbedDome(archCtx, 9.6, 3.2, {
    ribCount: 16,
    finialScale: 1.15,
    sideSegments: 8,
    useRoofMats: true,
  });
  expMainDome.position.set(0, expH + 1.56, -82);

  const { brassGeo: mainChandBrassGeo, glowGeo: mainChandGlowGeo } = createHaramChandelierGeos(archCtx, 2.75);
  const expMainChandBrass = new THREE.Mesh(mainChandBrassGeo, roofGoldMat);
  expMainChandBrass.position.set(0, expH - 2.35, -82);
  const expMainChandGlow = new THREE.Mesh(mainChandGlowGeo, roofLampGlowMat);
  expMainChandGlow.position.set(0, expH - 2.35, -82);

  upperRoofMeshes.push(expMainDome, expMainChandBrass, expMainChandGlow);
  expGroup.add(expMainDome, expMainChandBrass, expMainChandGlow);

  // Flanking Inner Hall Multi-Tier Chandeliers in Coffer Bay Centers
  const expSideChandCoords: Array<[number, number]> = [
    [-30, -71],
    [-30, -91],
    [-18, -81],
    [18, -81],
    [30, -71],
    [30, -91],
  ];
  const { brassGeo: sideChandBrassGeo, glowGeo: sideChandGlowGeo } = createHaramChandelierGeos(archCtx, 1.35);
  const expSideChandBrass = new THREE.InstancedMesh(sideChandBrassGeo, roofGoldMat, expSideChandCoords.length);
  const expSideChandGlow = new THREE.InstancedMesh(sideChandGlowGeo, roofLampGlowMat, expSideChandCoords.length);
  _dummy.rotation.set(0, 0, 0);
  _dummy.scale.set(1, 1, 1);
  expSideChandCoords.forEach(([cx, cz], idx) => {
    _dummy.position.set(cx, expH - 2.25, cz);
    _dummy.updateMatrix();
    expSideChandBrass.setMatrixAt(idx, _dummy.matrix);
    expSideChandGlow.setMatrixAt(idx, _dummy.matrix);
  });
  expSideChandBrass.instanceMatrix.needsUpdate = true;
  expSideChandGlow.instanceMatrix.needsUpdate = true;
  expSideChandBrass.computeBoundingSphere();
  expSideChandGlow.computeBoundingSphere();
  upperRoofMeshes.push(expSideChandBrass, expSideChandGlow);
  expGroup.add(expSideChandBrass, expSideChandGlow);

  [-35, -25, 25, 35].forEach((dx) => {
    const pairDome = createSaudiRibbedDome(archCtx, 2.6, 0.95, {
      ribCount: 16,
      finialScale: 0.44,
      sideSegments: 16,
      useRoofMats: true,
    });
    pairDome.position.set(dx, expH + 1.15, -82);
    upperRoofMeshes.push(pairDome);
    expGroup.add(pairDome);
  });

  // =========================================================================
  // 7. AUTHENTIC MAKKAH MINARETS — CLEAN PAIRED ARRANGEMENT MATCHING HARAM
  // =========================================================================
  const minaretsGroup = new THREE.Group();
  root.add(minaretsGroup);

  const buildMakkahMinaret = createMakkahMinaretBuilder(archCtx);
  const minaretPlacements: Array<{ x: number; z: number; tier: MinaretTier; scale?: number }> = [
    // King Abdullah Gate (100) Northern Crescent Twin Pair
    { x: -13.5, z: -157.0, tier: 'colossal', scale: 0.96 },
    { x: 13.5, z: -157.0, tier: 'colossal', scale: 0.96 },

    // King Abdulaziz Gate (1 at [-10, 84]) South Twin Pair
    { x: -20.8, z: 85.8, tier: 'classic', scale: 1.04 },
    { x: 0.8, z: 85.8, tier: 'classic', scale: 1.04 },

    // Ajyad (Gate 5) & Ismail (Gate 8) SE Pair — clear of Safa Apse
    { x: 39.5, z: 81.5, tier: 'classic', scale: 1.0 },
    { x: 55.2, z: 76.2, tier: 'classic', scale: 1.02 },

    // NE Mas'a Junction & Expansion NE Corner Pair (clear of Mas'a x=59.25)
    { x: 55.8, z: -60.5, tier: 'classic', scale: 1.02 },
    { x: 57.5, z: -103.5, tier: 'classic', scale: 1.02 },

    // King Fahd Gate (79 at [-86, 24]) West Twin Pair
    { x: -87.8, z: 13.8, tier: 'classic', scale: 1.04 },
    { x: -87.8, z: 34.2, tier: 'classic', scale: 1.04 },

    // Bab Al-Umrah (62) NW Pair
    { x: -57.5, z: -26.5, tier: 'classic', scale: 1.0 },
    { x: -49.5, z: -39.5, tier: 'classic', scale: 1.0 },

    // Bab Al-Fath (45) North Pair
    { x: -7.8, z: -61.8, tier: 'classic', scale: 1.0 },
    { x: 7.8, z: -61.8, tier: 'classic', scale: 1.0 },
  ];
  minaretPlacements.forEach(({ x, z, tier, scale }) => {
    minaretsGroup.add(buildMakkahMinaret(x, z, tier, scale ?? 1));
  });

  // =========================================================================
  // 8. ALL HARAM GATES (ROYAL TRI-ARCH PORTALS, CARVED ARCHES, DOORS & HITBOXES)
  // =========================================================================
  const gatesGroup = new THREE.Group();
  root.add(gatesGroup);
  const gateHitboxes: THREE.Mesh[] = [];
  const gateJambObbs: GateJambObb[] = [];

  const majorPortalPillarGeo = track(new THREE.BoxGeometry(1.75, 15.6, 2.5));
  const majorFlankColGeo = track(new THREE.CylinderGeometry(0.42, 0.48, 11.4, 10));
  const majorFlankCapGeo = track(new THREE.CylinderGeometry(0.66, 0.44, 0.65, 8));
  const majorPortalLintelGeo = track(new THREE.BoxGeometry(11.4, 3.4, 2.7));
  const majorPortalArchGeo = track(new THREE.TorusGeometry(3.4, 0.48, 8, 16, Math.PI));
  const majorSpandrelWallGeo = track(new THREE.BoxGeometry(7.2, 9.25, 2.04));
  const majorDoorTrimGeo = track(new THREE.BoxGeometry(7.26, 0.42, 2.54));
  const majorLowerFriezeGeo = track(new THREE.BoxGeometry(7.08, 1.24, 2.34));
  const majorTransomGeo = track(new THREE.BoxGeometry(6.8, 7.2, 2.18));
  const majorTrimGeo = track(new THREE.BoxGeometry(11.8, 0.6, 2.8));
  const majorCrestStepGeo = track(new THREE.BoxGeometry(8.6, 0.95, 2.4));
  const majorDoorLeafGeo = track(new THREE.BoxGeometry(0.24, 5.2, 2.2));
  const majorDoorBossGeo = track(new THREE.BoxGeometry(0.32, 0.62, 0.62));
  const majorDoorHandleGeo = track(new THREE.TorusGeometry(0.18, 0.04, 6, 12));
  const majorThresholdGeo = track(new THREE.BoxGeometry(8.8, 0.12, 3.6));

  const minorPortalPillarGeo = track(new THREE.BoxGeometry(1.1, 12.2, 1.8));
  const minorFlankColGeo = track(new THREE.CylinderGeometry(0.28, 0.34, 9.2, 8));
  const minorPortalLintelGeo = track(new THREE.BoxGeometry(6.6, 2.4, 2.0));
  const minorPortalArchGeo = track(new THREE.TorusGeometry(2.05, 0.3, 6, 14, Math.PI));
  const minorSpandrelWallGeo = track(new THREE.BoxGeometry(4.2, 6.65, 1.42));
  const minorDoorTrimGeo = track(new THREE.BoxGeometry(4.26, 0.34, 1.84));
  const minorLowerFriezeGeo = track(new THREE.BoxGeometry(4.12, 0.92, 1.68));
  const minorTransomGeo = track(new THREE.BoxGeometry(3.96, 5.1, 1.56));
  const minorGoldBadgeGeo = track(new THREE.BoxGeometry(3.2, 0.52, 2.1));
  const minorGoldCrestGeo = track(new THREE.BoxGeometry(6.7, 0.4, 2.06));
  const minorExpTopWallGeo = track(new THREE.BoxGeometry(6.4, 1.45, 1.65));
  const minorDoorLeafGeo = track(new THREE.BoxGeometry(0.18, 4.85, 1.4));
  const minorThresholdGeo = track(new THREE.BoxGeometry(5.2, 0.1, 2.6));
  const gateLampGeo = track(new THREE.SphereGeometry(0.38, 10, 8));
  const gateBackplateGeo = track(new THREE.BoxGeometry(0.42, 0.88, 0.1));
  const gateBracketGeo = track(new THREE.BoxGeometry(0.16, 0.16, 0.48));
  const gateBraceGeo = track(new THREE.BoxGeometry(0.11, 0.44, 0.11));
  const gateLampCollarGeo = track(new THREE.CylinderGeometry(0.28, 0.14, 0.22, 8));
  const gateLampFinialGeo = track(new THREE.ConeGeometry(0.16, 0.18, 8));
  const hitboxGeo = track(new THREE.BoxGeometry(10.5, 15, 6));

  const majorPlaqueGeo = track(new THREE.PlaneGeometry(8.8, 2.5));
  const minorPlaqueGeo = track(new THREE.PlaneGeometry(5.6, 1.7));
  const gateHitboxMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const gateThresholdZones: GateThresholdZone[] = [];

  const gatePoolAnchor = new THREE.Object3D();
  const gatePoolChild = new THREE.Object3D();
  gatePoolAnchor.add(gatePoolChild);
  const gateInstBatches = new Map<
    string,
    { geo: THREE.BufferGeometry; mat: THREE.Material; matrices: THREE.Matrix4[] }
  >();
  const addPooledGatePart = (
    key: string,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    lx: number,
    ly: number,
    lz: number,
    rx = 0,
    ry = 0,
    rz = 0,
    scale = 1
  ) => {
    gatePoolChild.position.set(lx, ly, lz);
    gatePoolChild.rotation.set(rx, ry, rz);
    gatePoolChild.scale.setScalar(scale);
    gatePoolAnchor.updateMatrixWorld(true);
    let bucket = gateInstBatches.get(key);
    if (!bucket) {
      bucket = { geo, mat, matrices: [] };
      gateInstBatches.set(key, bucket);
    }
    bucket.matrices.push(gatePoolChild.matrixWorld.clone());
  };

  HARAM_GATES.forEach((gate) => {
    const [gx, , gz] = gate.position;
    let yaw = 0;
    if (gate.direction === 'south' || gate.id === 'gate-8' || gate.id === 'gate-13' || gate.id === 'gate-88') yaw = 0;
    else if (gate.id === 'gate-25') yaw = Math.PI;
    else if (gate.id === 'gate-119' || gate.direction === 'east') yaw = Math.PI / 2;
    else if (gate.id === 'gate-160' || gate.id === 'gate-79') yaw = -Math.PI / 2;
    else if (gate.direction === 'north' || gate.direction === 'expansion') yaw = Math.PI;
    else {
      yaw = Math.atan2(gx, gz);
    }

    const plaqueTex = track(
      createGatePlaqueTexture(gate.nameAr, gate.number, Boolean(gate.isMajor), maxAniso)
    );
    const plaqueMat = track(
      new THREE.MeshBasicMaterial({
        map: plaqueTex,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );

    const isRoyalTriArch =
      gate.id === 'gate-1' || gate.id === 'gate-79' || gate.id === 'gate-100';

    let gWrap: THREE.Group;
    const jCos = Math.cos(yaw);
    const jSin = Math.sin(yaw);
    gateThresholdZones.push({
      cx: gx,
      cz: gz,
      cosY: jCos,
      sinY: jSin,
      halfW: isRoyalTriArch ? 9.6 : gate.isMajor ? 4.4 : 2.6,
      halfD: isRoyalTriArch ? 2.2 : gate.isMajor ? 1.8 : 1.3,
      topY: isRoyalTriArch ? 0.13 : gate.isMajor ? 0.11 : 0.09,
    });

    if (isRoyalTriArch) {
      const royal = buildRoyalHaramPortal(archCtx, gate, plaqueMat);
      gWrap = royal.group;
      gWrap.position.set(gx, 0, gz);
      gWrap.rotation.y = yaw;
      royal.jambOffsets.forEach((j) => {
        gateJambObbs.push({
          cx: gx + j.offX * jCos,
          cz: gz - j.offX * jSin,
          halfW: j.halfW,
          halfD: j.halfD,
          rotY: yaw,
        });
      });
    } else {
      gWrap = new THREE.Group();
      gWrap.position.set(gx, 0, gz);
      gWrap.rotation.y = yaw;

      gatePoolAnchor.position.set(gx, 0, gz);
      gatePoolAnchor.rotation.set(0, yaw, 0);

      const jOffX = gate.isMajor ? 4.4 : 2.6;
      const jHalfW = gate.isMajor ? 0.92 : 0.6;
      const jHalfD = gate.isMajor ? 1.32 : 0.96;
      gateJambObbs.push(
        { cx: gx - jOffX * jCos, cz: gz + jOffX * jSin, halfW: jHalfW, halfD: jHalfD, rotY: yaw },
        { cx: gx + jOffX * jCos, cz: gz - jOffX * jSin, halfW: jHalfW, halfD: jHalfD, rotY: yaw }
      );

      if (gate.isMajor) {
        addPooledGatePart('majPillar', majorPortalPillarGeo, stoneMat, -4.4, 7.8, 0);
        addPooledGatePart('majPillar', majorPortalPillarGeo, stoneMat, 4.4, 7.8, 0);
        addPooledGatePart('majFlankCol', majorFlankColGeo, whiteMarbleMat, -3.45, 5.7, 1.12);
        addPooledGatePart('majFlankCol', majorFlankColGeo, whiteMarbleMat, 3.45, 5.7, 1.12);
        addPooledGatePart('majFlankCap', majorFlankCapGeo, goldMat, -3.45, 11.6, 1.12);
        addPooledGatePart('majFlankCap', majorFlankCapGeo, goldMat, 3.45, 11.6, 1.12);
        addPooledGatePart('majLintel', majorPortalLintelGeo, whiteMarbleMat, 0, 16.0, 0);
        addPooledGatePart('majArch', majorPortalArchGeo, goldMat, 0, 11.2, 1.15);
        addPooledGatePart('majSpandrel', majorSpandrelWallGeo, stoneMat, 0, 9.875, 0);
        addPooledGatePart('majDoorTrim', majorDoorTrimGeo, goldMat, 0, 5.44, 0);
        addPooledGatePart('majLowerFrieze', majorLowerFriezeGeo, whiteMarbleMat, 0, 6.24, 0);
        addPooledGatePart('majTransom', majorTransomGeo, mashrabiyaMat, 0, 10.4, 0);
        addPooledGatePart('majTrim', majorTrimGeo, goldMat, 0, 17.8, 0);
        addPooledGatePart('majCrest', majorCrestStepGeo, stoneMat, 0, 18.55, 0);
        addPooledGatePart('majThresh', majorThresholdGeo, whiteMarbleMat, 0, 0.05, 0);

        const plaqueFront = new THREE.Mesh(majorPlaqueGeo, plaqueMat);
        plaqueFront.position.set(0, 16.0, 1.42);
        const plaqueBack = new THREE.Mesh(majorPlaqueGeo, plaqueMat);
        plaqueBack.position.set(0, 16.0, -1.42);
        plaqueBack.rotation.y = Math.PI;

        addPooledGatePart('majDoor', majorDoorLeafGeo, bronzeMat, -3.2, 2.6, -1.1);
        addPooledGatePart('majDoor', majorDoorLeafGeo, bronzeMat, 3.2, 2.6, -1.1);
        [1.65, 3.75].forEach((by) => {
          addPooledGatePart('majBoss', majorDoorBossGeo, goldMat, -3.2, by, -1.1);
          addPooledGatePart('majBoss', majorDoorBossGeo, goldMat, 3.2, by, -1.1);
        });
        addPooledGatePart('majRing', majorDoorHandleGeo, goldMat, -3.04, 2.2, -1.1, 0, Math.PI / 2, 0);
        addPooledGatePart('majRing', majorDoorHandleGeo, goldMat, 3.04, 2.2, -1.1, 0, Math.PI / 2, 0);
        [-4.4, 4.4].forEach((sx) => {
          addPooledGatePart('majBackplate', gateBackplateGeo, bronzeMat, sx, 4.46, 1.29);
          addPooledGatePart('majBracket', gateBracketGeo, bronzeMat, sx, 4.48, 1.48);
          addPooledGatePart('majBrace', gateBraceGeo, bronzeMat, sx, 4.28, 1.45, Math.PI / 4, 0, 0);
          addPooledGatePart('majLampCollar', gateLampCollarGeo, goldMat, sx, 4.62, 1.66);
          addPooledGatePart('gateLamp', gateLampGeo, lampGlowMat, sx, 4.94, 1.66);
          addPooledGatePart('majLampFinial', gateLampFinialGeo, goldMat, sx, 5.36, 1.66);
        });

        gWrap.add(plaqueFront, plaqueBack);
      } else {
        addPooledGatePart('minPillar', minorPortalPillarGeo, stoneMat, -2.6, 6.1, 0);
        addPooledGatePart('minPillar', minorPortalPillarGeo, stoneMat, 2.6, 6.1, 0);
        addPooledGatePart('minFlankCol', minorFlankColGeo, whiteMarbleMat, -1.95, 4.6, 0.78);
        addPooledGatePart('minFlankCol', minorFlankColGeo, whiteMarbleMat, 1.95, 4.6, 0.78);
        addPooledGatePart('minLintel', minorPortalLintelGeo, whiteMarbleMat, 0, 12.6, 0);
        addPooledGatePart('minArch', minorPortalArchGeo, goldMat, 0, 8.8, 0.86);
        addPooledGatePart('minSpandrel', minorSpandrelWallGeo, stoneMat, 0, 8.225, 0);
        addPooledGatePart('minDoorTrim', minorDoorTrimGeo, goldMat, 0, 5.07, 0);
        addPooledGatePart('minLowerFrieze', minorLowerFriezeGeo, whiteMarbleMat, 0, 5.68, 0);
        addPooledGatePart('minTransom', minorTransomGeo, mashrabiyaMat, 0, 8.65, 0);
        addPooledGatePart('minBadge', minorGoldBadgeGeo, goldMat, 0, 11.4, 0);
        addPooledGatePart('minCrest', minorGoldCrestGeo, goldMat, 0, 13.98, 0);
        addPooledGatePart('minThresh', minorThresholdGeo, whiteMarbleMat, 0, 0.04, 0);

        const plaqueFront = new THREE.Mesh(minorPlaqueGeo, plaqueMat);
        plaqueFront.position.set(0, 12.65, 1.06);
        const plaqueBack = new THREE.Mesh(minorPlaqueGeo, plaqueMat);
        plaqueBack.position.set(0, 12.65, -1.06);
        plaqueBack.rotation.y = Math.PI;

        addPooledGatePart('minDoor', minorDoorLeafGeo, bronzeMat, -1.85, 2.425, -0.7);
        addPooledGatePart('minDoor', minorDoorLeafGeo, bronzeMat, 1.85, 2.425, -0.7);
        [-2.6, 2.6].forEach((sx) => {
          addPooledGatePart('majBackplate', gateBackplateGeo, bronzeMat, sx, 3.6, 0.93, 0, 0, 0, 0.68);
          addPooledGatePart('majBracket', gateBracketGeo, bronzeMat, sx, 3.62, 1.07, 0, 0, 0, 0.68);
          addPooledGatePart('majLampCollar', gateLampCollarGeo, goldMat, sx, 3.72, 1.18, 0, 0, 0, 0.68);
          addPooledGatePart('gateLamp', gateLampGeo, lampGlowMat, sx, 3.94, 1.18, 0, 0, 0, 0.72);
          addPooledGatePart('majLampFinial', gateLampFinialGeo, goldMat, sx, 4.24, 1.18, 0, 0, 0, 0.68);
        });

        gWrap.add(plaqueFront, plaqueBack);
        if (gate.direction === 'expansion') {
          addPooledGatePart('minExpTopWall', minorExpTopWallGeo, stoneMat, 0, 14.55, 0);
        }
      }
    }

    const hitbox = new THREE.Mesh(hitboxGeo, gateHitboxMat);
    hitbox.position.set(0, 7.5, 0);
    hitbox.layers.set(1);
    hitbox.userData.gateId = gate.id;
    gWrap.add(hitbox);
    gateHitboxes.push(hitbox);

    gatesGroup.add(gWrap);
  });

  gateInstBatches.forEach(({ geo, mat, matrices }) => {
    makeStaticInst(geo, mat, matrices, gatesGroup);
  });

  // =========================================================================
  // 8B. OUTER PLAZA DRINKING FOUNTAINS & BATCHED ZAMZAM COLMAN / FOUNTAIN RENDERING
  // =========================================================================
  colmanRacks.push(
    { x: -24.5, z: 89.5, rotY: 0, barrels: 4 },
    { x: 14.5, z: 89.5, rotY: 0, barrels: 4 },
    { x: -91.5, z: 12, rotY: -Math.PI / 2, barrels: 4 },
    { x: -16, z: -124, rotY: Math.PI, barrels: 4 }
  );
  drinkingFountains.push(
    { x: 4.5, z: 89.5, rotY: 0, taps: 4 },
    { x: -91.5, z: 36, rotY: -Math.PI / 2, taps: 4 },
    { x: 96, z: 12, rotY: Math.PI / 2, taps: 4 },
    { x: 16, z: -124, rotY: Math.PI, taps: 4 },
    { x: 58, z: 86, rotY: 0, taps: 4 },
    { x: 57.6, z: -92.5, rotY: Math.PI / 2, taps: 4 }
  );

  const totalBarrels = colmanRacks.reduce((sum, r) => sum + r.barrels, 0);
  if (colmanRacks.length > 0 && totalBarrels > 0) {
    const rackBaseGeo = track(new THREE.BoxGeometry(2.1, 0.34, 0.56));
    const rackTrayGeo = track(new THREE.BoxGeometry(2.02, 0.06, 0.24));
    const rackSignPostGeo = track(new THREE.CylinderGeometry(0.025, 0.025, 1.38, 6));
    const rackSignGeo = track(new THREE.BoxGeometry(1.75, 0.42, 0.05));
    const colmanBodyGeo = track(new THREE.CylinderGeometry(0.165, 0.165, 0.68, 12));
    const colmanLidGeo = track(new THREE.CylinderGeometry(0.172, 0.172, 0.09, 12));
    const colmanBandGeo = track(new THREE.CylinderGeometry(0.169, 0.169, 0.07, 12));
    const colmanSpoutGeo = track(new THREE.BoxGeometry(0.04, 0.05, 0.11));

    const rackBaseInst = track(new THREE.InstancedMesh(rackBaseGeo, whiteMarbleMat, colmanRacks.length));
    const rackTrayInst = track(new THREE.InstancedMesh(rackTrayGeo, chromeMat, colmanRacks.length));
    const rackPostInst = track(new THREE.InstancedMesh(rackSignPostGeo, chromeMat, colmanRacks.length * 2));
    const rackSignInst = track(new THREE.InstancedMesh(rackSignGeo, zamzamSignMat, colmanRacks.length));

    const barrelBodyInst = track(new THREE.InstancedMesh(colmanBodyGeo, coolerBeigeMat, totalBarrels));
    const barrelLidInst = track(new THREE.InstancedMesh(colmanLidGeo, coolerLidMat, totalBarrels));
    const barrelBandInst = track(new THREE.InstancedMesh(colmanBandGeo, goldMat, totalBarrels));
    const barrelSpoutInst = track(new THREE.InstancedMesh(colmanSpoutGeo, coolBlueTapMat, totalBarrels));

    let bIdx = 0;
    colmanRacks.forEach((rack, rIdx) => {
      const cosR = Math.cos(rack.rotY);
      const sinR = Math.sin(rack.rotY);
      const inMasa = rack.x >= masaX - 14.2 && rack.x <= masaX + 14.2 && Math.abs(rack.z) < 82;
      const baseRaise = inMasa ? getMasaFloorSlabY(rack.z) - MASA_BASE_FLOOR_Y : 0;

      _dummy.position.set(rack.x, 0.17 + baseRaise, rack.z);
      _dummy.rotation.set(0, rack.rotY, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      rackBaseInst.setMatrixAt(rIdx, _dummy.matrix);

      _dummy.position.set(rack.x + sinR * 0.22, 0.37 + baseRaise, rack.z + cosR * 0.22);
      _dummy.updateMatrix();
      rackTrayInst.setMatrixAt(rIdx, _dummy.matrix);

      [-0.86, 0.86].forEach((ox, pSide) => {
        _dummy.position.set(
          rack.x + cosR * ox - sinR * 0.18,
          0.92 + baseRaise,
          rack.z - sinR * ox - cosR * 0.18
        );
        _dummy.updateMatrix();
        rackPostInst.setMatrixAt(rIdx * 2 + pSide, _dummy.matrix);
      });
      _dummy.position.set(rack.x - sinR * 0.16, 1.48 + baseRaise, rack.z - cosR * 0.16);
      _dummy.updateMatrix();
      rackSignInst.setMatrixAt(rIdx, _dummy.matrix);

      const span = (rack.barrels - 1) * 0.46;
      for (let b = 0; b < rack.barrels; b++) {
        const ox = -span / 2 + b * 0.46;
        const bx = rack.x + cosR * ox - sinR * 0.04;
        const bz = rack.z - sinR * ox - cosR * 0.04;

        _dummy.position.set(bx, 0.72 + baseRaise, bz);
        _dummy.rotation.set(0, rack.rotY, 0);
        _dummy.updateMatrix();
        barrelBodyInst.setMatrixAt(bIdx, _dummy.matrix);

        _dummy.position.set(bx, 1.09 + baseRaise, bz);
        _dummy.updateMatrix();
        barrelLidInst.setMatrixAt(bIdx, _dummy.matrix);

        _dummy.position.set(bx, 0.84 + baseRaise, bz);
        _dummy.updateMatrix();
        barrelBandInst.setMatrixAt(bIdx, _dummy.matrix);

        _dummy.position.set(bx + sinR * 0.19, 0.56 + baseRaise, bz + cosR * 0.19);
        _dummy.updateMatrix();
        barrelSpoutInst.setMatrixAt(bIdx, _dummy.matrix);
        bIdx++;
      }
    });
    [
      rackBaseInst,
      rackTrayInst,
      rackPostInst,
      rackSignInst,
      barrelBodyInst,
      barrelLidInst,
      barrelBandInst,
      barrelSpoutInst,
    ].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      root.add(inst);
    });
  }

  const totalTaps = drinkingFountains.reduce((sum, f) => sum + f.taps, 0);
  if (drinkingFountains.length > 0 && totalTaps > 0) {
    const fPedestalGeo = track(new THREE.BoxGeometry(2.25, 0.78, 0.58));
    const fBasinGeo = track(new THREE.BoxGeometry(2.04, 0.1, 0.36));
    const fSplashGeo = track(new THREE.BoxGeometry(2.18, 0.72, 0.12));
    const fSignGeo = track(new THREE.BoxGeometry(1.78, 0.4, 0.06));
    const fTapStemGeo = track(new THREE.CylinderGeometry(0.025, 0.032, 0.24, 8));
    const fTapNozzleGeo = track(new THREE.BoxGeometry(0.035, 0.04, 0.15));
    const fTapCapGeo = track(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 8));

    const fPedInst = track(new THREE.InstancedMesh(fPedestalGeo, whiteMarbleMat, drinkingFountains.length));
    const fBasinInst = track(new THREE.InstancedMesh(fBasinGeo, chromeMat, drinkingFountains.length));
    const fSplashInst = track(new THREE.InstancedMesh(fSplashGeo, darkGreenMarbleMat, drinkingFountains.length));
    const fSignInst = track(new THREE.InstancedMesh(fSignGeo, zamzamSignMat, drinkingFountains.length));

    const fTapStemInst = track(new THREE.InstancedMesh(fTapStemGeo, chromeMat, totalTaps));
    const fTapNozzleInst = track(new THREE.InstancedMesh(fTapNozzleGeo, chromeMat, totalTaps));
    const fTapCapInst = track(new THREE.InstancedMesh(fTapCapGeo, goldMat, totalTaps));

    let tIdx = 0;
    drinkingFountains.forEach((f, fIdx) => {
      const cosR = Math.cos(f.rotY);
      const sinR = Math.sin(f.rotY);
      const inMasa = f.x >= masaX - 14.2 && f.x <= masaX + 14.2 && Math.abs(f.z) < 82;
      const baseRaise = inMasa ? getMasaFloorSlabY(f.z) - MASA_BASE_FLOOR_Y : 0;

      _dummy.position.set(f.x, 0.39 + baseRaise, f.z);
      _dummy.rotation.set(0, f.rotY, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      fPedInst.setMatrixAt(fIdx, _dummy.matrix);

      _dummy.position.set(f.x + sinR * 0.06, 0.81 + baseRaise, f.z + cosR * 0.06);
      _dummy.updateMatrix();
      fBasinInst.setMatrixAt(fIdx, _dummy.matrix);

      _dummy.position.set(f.x - sinR * 0.22, 1.14 + baseRaise, f.z - cosR * 0.22);
      _dummy.updateMatrix();
      fSplashInst.setMatrixAt(fIdx, _dummy.matrix);

      _dummy.position.set(f.x - sinR * 0.16, 1.32 + baseRaise, f.z - cosR * 0.16);
      _dummy.updateMatrix();
      fSignInst.setMatrixAt(fIdx, _dummy.matrix);

      const span = (f.taps - 1) * 0.48;
      for (let t = 0; t < f.taps; t++) {
        const ox = -span / 2 + t * 0.48;
        const tx = f.x + cosR * ox - sinR * 0.12;
        const tz = f.z - sinR * ox - cosR * 0.12;

        _dummy.position.set(tx, 0.96 + baseRaise, tz);
        _dummy.rotation.set(0, f.rotY, 0);
        _dummy.updateMatrix();
        fTapStemInst.setMatrixAt(tIdx, _dummy.matrix);

        _dummy.position.set(tx + sinR * 0.07, 1.07 + baseRaise, tz + cosR * 0.07);
        _dummy.updateMatrix();
        fTapNozzleInst.setMatrixAt(tIdx, _dummy.matrix);

        _dummy.position.set(tx, 1.11 + baseRaise, tz);
        _dummy.updateMatrix();
        fTapCapInst.setMatrixAt(tIdx, _dummy.matrix);
        tIdx++;
      }
    });
    [fPedInst, fBasinInst, fSplashInst, fSignInst, fTapStemInst, fTapNozzleInst, fTapCapInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      root.add(inst);
    });
  }

  // Glowing Selection Ring
  const gateHighlightRing = new THREE.Mesh(
    track(new THREE.RingGeometry(4.4, 5.6, 28)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    )
  );
  gateHighlightRing.rotation.x = -Math.PI / 2;
  gateHighlightRing.position.y = 0.02;
  gateHighlightRing.renderOrder = 2;
  gateHighlightRing.visible = false;
  root.add(gateHighlightRing);

  ctx.layout.centralColStations.push(...centralColStations);
  ctx.layout.expColCoords.push(...expColCoords);
  ctx.layout.minaretPlacements.push(...minaretPlacements);
  ctx.layout.gateHitboxes.push(...gateHitboxes);
  ctx.layout.gateJambObbs.push(...gateJambObbs);
  ctx.layout.gateThresholdZones.push(...gateThresholdZones);

  ctx.objs.masaGroup = masaGroup;
  ctx.objs.expGroup = expGroup;
  ctx.objs.minaretsGroup = minaretsGroup;
  ctx.objs.gatesGroup = gatesGroup;
  ctx.objs.gateHighlightRing = gateHighlightRing;
}
