import * as THREE from 'three';
import {
  NABAWI_27_DOMES_COORDS,
  NABAWI_FOOTPRINT_POLYGON,
  isInsideNabawiFootprint,
} from '../masjidNabawi3DData';
import {
  createCourtyardArchedRimTexture,
  createNabawiCeilingTexture,
  createNabawiRedCarpetTexture,
  createRawdahGreenCarpetTexture,
  createSlidingDomeBaseFriezeTexture,
  createSlidingDomeCorniceTexture,
  createSlidingDomeInnerTexture,
  createSlidingDomeOuterTexture,
} from '../masjidNabawi3DTextures';
import type { NabawiSceneContext } from './typesAndContext';

export function buildInteriorArchitecture(ctx: NabawiSceneContext): void {
  const {
    root,
    track,
    mergeStaticGeos,
    maxAniso,
    D,
    wallAabbs,
    circleCols,
    occluderMeshes,
    _dummy,
    mosqueFootprintShape,
    polyN,
    courtyardCenters,
    isInInternalCourtyard,
    columnCoords,
    rawdahCompanionCols,
    buildHistoricOctPlinthGeo,
    buildGoldCapitalGeo,
    getSharedGreyImpostGeo,
    textures: { marbleTex, interiorMarbleTex },
    mats: {
      goldMat,
      roofPavingMat,
      interiorMarbleMat,
      interiorGoldCapMat,
      interiorGreyImpostMat,
      interiorAblaqMat,
      interiorSpandrelMat,
      interiorCupolaMat,
      darkAcVentMat,
      acBezelMat,
      mushafWoodMat,
      mushafBooksMat,
      mushafPagesMat,
      rawdahCapMat,
      oldHaramRedShaftMat,
      oldHaramStoneShaftMat,
      oldHaramImpostMat,
      oldHaramAblaqMat,
      courtyardFloralShaftMat,
      courtyardAblaqMat,
      courtyardSpandrelMat,
      courtyardLatticeMat,
      whiteMasonryMat,
      warmStoneMat,
      lampGlowMat,
      chromeMat,
    },
  } = ctx;

  // =========================================================================
  // STAGE 3: INTERIOR ARCHITECTURE (CARPETS, COLUMNS, ARCHES, CEILING, 27 DOMES, MUSHAFS, ZAMZAM)
  // =========================================================================
  const redCarpetTex = track(createNabawiRedCarpetTexture(1, 1, maxAniso));
  const redCarpetGeo = track(new THREE.ShapeGeometry(mosqueFootprintShape));
  redCarpetGeo.rotateX(-Math.PI / 2);
  const rcPos = redCarpetGeo.attributes.position;
  const rcUv = redCarpetGeo.attributes.uv;
  if (rcPos && rcUv) {
    for (let i = 0; i < rcPos.count; i++) {
      rcUv.setXY(i, (rcPos.getX(i) + 86) / 6.1, (rcPos.getZ(i) + 66) / 6.1);
    }
    rcUv.needsUpdate = true;
  }
  const redCarpetMesh = new THREE.Mesh(
    redCarpetGeo,
    track(
      new THREE.MeshStandardMaterial({
        map: redCarpetTex,
        roughness: 0.88,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    )
  );
  redCarpetMesh.position.set(0, D.floorY + 0.03, 0);
  root.add(redCarpetMesh);

  // Internal Courtyard Marble Floors under the 3 Courtyard Openings
  const interiorOverlayPlazaMat = track(
    new THREE.MeshStandardMaterial({
      map: marbleTex,
      roughness: 0.38,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  courtyardCenters.forEach(([cx, cz]) => {
    const cyFloor = new THREE.Mesh(
      track(new THREE.PlaneGeometry(30, 30)),
      interiorOverlayPlazaMat
    );
    cyFloor.rotation.x = -Math.PI / 2;
    cyFloor.position.set(cx, D.floorY + 0.06, cz);
    root.add(cyFloor);
  });

  // Polished White Marble Interior Walkways crossing the Red Prayer Carpet
  const addMarbleAisle = (x: number, z: number, w: number, d: number) => {
    const aisle = new THREE.Mesh(
      track(new THREE.PlaneGeometry(w, d)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0xf4f0e8,
          map: interiorMarbleTex,
          roughness: 0.20,
          metalness: 0.06,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      )
    );
    aisle.rotation.x = -Math.PI / 2;
    aisle.position.set(x, D.floorY + 0.06, z);
    root.add(aisle);
  };
  addMarbleAisle(0, -48.5, 5.2, 26.8);
  addMarbleAisle(0, 2.7, 5.2, 15.2);
  addMarbleAisle(0, 29.15, 5.2, 29.1);
  addMarbleAisle(0, 54.1, 5.2, 11.6);
  addMarbleAisle(-33.8, 46.0, 62.4, 4.6);
  addMarbleAisle(5.8, 46.0, 6.4, 4.6);
  addMarbleAisle(0, 12.5, 168.0, 4.2);

  // Iconic Emerald-Green Al-Rawdah al-Sharifah Carpet (+0.032m above red carpet)
  const rawdahTex = track(createRawdahGreenCarpetTexture(5, 5, maxAniso));
  const rawdahW = D.rawdahMaxX - D.rawdahMinX;
  const rawdahD = D.rawdahMaxZ - D.rawdahMinZ;
  const rawdahCenterX = (D.rawdahMinX + D.rawdahMaxX) * 0.5;
  const rawdahCenterZ = (D.rawdahMinZ + D.rawdahMaxZ) * 0.5;

  const rawdahCarpetMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(rawdahW, rawdahD)),
    track(
      new THREE.MeshStandardMaterial({
        map: rawdahTex,
        roughness: 0.82,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    )
  );
  rawdahCarpetMesh.rotation.x = -Math.PI / 2;
  rawdahCarpetMesh.position.set(rawdahCenterX, D.floorY + 0.062, rawdahCenterZ);
  root.add(rawdahCarpetMesh);

  // Brass & Oak Perimeter Trim Framing Al-Rawdah
  const trimThickness = 0.22;
  const trimH = 0.08;
  const addRawdahBorder = (x: number, z: number, w: number, d: number) => {
    const bm = new THREE.Mesh(track(new THREE.BoxGeometry(w, trimH, d)), goldMat);
    bm.position.set(x, D.floorY + 0.072, z);
    root.add(bm);
  };
  addRawdahBorder(rawdahCenterX, D.rawdahMinZ, rawdahW + trimThickness, trimThickness);
  addRawdahBorder(rawdahCenterX, D.rawdahMaxZ, rawdahW + trimThickness, trimThickness);
  addRawdahBorder(D.rawdahMinX, rawdahCenterZ, trimThickness, rawdahD - trimThickness);
  addRawdahBorder(D.rawdahMaxX, rawdahCenterZ, trimThickness, rawdahD - trimThickness);

  // True 3D Recessed Multi-Tier Coffered Islamic Ceiling Grid
  const ceilingTex = track(createNabawiCeilingTexture(1, 1, maxAniso));
  const ceilingUnderMat = track(
    new THREE.MeshStandardMaterial({
      map: ceilingTex,
      roughness: 0.52,
      metalness: 0.06,
      side: THREE.FrontSide,
    })
  );

  const domeCoordSet = new Set(NABAWI_27_DOMES_COORDS.map((d) => `${d.x},${d.z}`));
  const roofBayCoords: Array<[number, number]> = [];
  for (let bx = -80; bx <= 80; bx += 10) {
    for (let bz = -60; bz <= 50; bz += 10) {
      if (domeCoordSet.has(`${bx},${bz}`)) continue;
      if (!isInsideNabawiFootprint(bx, bz, -0.5)) continue;
      roofBayCoords.push([bx, bz]);
    }
  }

  const buildCofferedCeilingFrameGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const beamB = new THREE.BoxGeometry(10.0, 0.28, 0.72);
    beamB.translate(0, -0.14, -4.64);
    parts.push(beamB);
    const beamF = new THREE.BoxGeometry(10.0, 0.28, 0.72);
    beamF.translate(0, -0.14, 4.64);
    parts.push(beamF);
    const beamL = new THREE.BoxGeometry(0.72, 0.28, 8.56);
    beamL.translate(-4.64, -0.14, 0);
    parts.push(beamL);
    const beamR = new THREE.BoxGeometry(0.72, 0.28, 8.56);
    beamR.translate(4.64, -0.14, 0);
    parts.push(beamR);

    for (const off of [-1.45, 1.45]) {
      const rx = new THREE.BoxGeometry(8.64, 0.24, 0.34);
      rx.translate(0, -0.12, off);
      parts.push(rx);

      const rz = new THREE.BoxGeometry(0.34, 0.24, 8.64);
      rz.translate(off, -0.12, 0);
      parts.push(rz);
    }

    for (const cx of [-4.55, 4.55]) {
      for (const cz of [-4.55, 4.55]) {
        const boss = new THREE.CylinderGeometry(0.46, 0.46, 0.08, 8);
        boss.rotateY(Math.PI / 8);
        boss.translate(cx, -0.30, cz);
        parts.push(boss);
      }
    }
    return mergeStaticGeos(parts);
  };

  const buildCofferedCassettesGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const centers = [-2.92, 0, 2.92];
    for (const px of centers) {
      for (const pz of centers) {
        const tile = new THREE.PlaneGeometry(2.68, 2.68);
        tile.rotateX(Math.PI / 2);
        tile.translate(px, -0.02, pz);
        parts.push(tile);
      }
    }
    return mergeStaticGeos(parts);
  };

  const roofSlabGroup = new THREE.Group();
  const topRoofGeo = track(new THREE.BoxGeometry(10.0, 0.65, 10.0));
  const topRoofInst = new THREE.InstancedMesh(topRoofGeo, roofPavingMat, roofBayCoords.length);
  const cofferFrameInst = new THREE.InstancedMesh(
    track(buildCofferedCeilingFrameGeo()),
    interiorSpandrelMat,
    roofBayCoords.length
  );
  const cofferUnderInst = new THREE.InstancedMesh(
    track(buildCofferedCassettesGeo()),
    ceilingUnderMat,
    roofBayCoords.length
  );

  roofBayCoords.forEach(([bx, bz], idx) => {
    _dummy.position.set(bx, D.roofHeight - 0.15, bz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    topRoofInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(bx, D.roofHeight - 0.49, bz);
    _dummy.updateMatrix();
    cofferFrameInst.setMatrixAt(idx, _dummy.matrix);
    cofferUnderInst.setMatrixAt(idx, _dummy.matrix);
  });
  topRoofInst.instanceMatrix.needsUpdate = true;
  cofferFrameInst.instanceMatrix.needsUpdate = true;
  cofferUnderInst.instanceMatrix.needsUpdate = true;
  topRoofInst.computeBoundingSphere();
  cofferFrameInst.computeBoundingSphere();
  cofferUnderInst.computeBoundingSphere();
  roofSlabGroup.add(topRoofInst, cofferFrameInst, cofferUnderInst);

  // Historic Gilded & Terracotta Painted Interior Dome Cupola over Al-Rawdah / Mihrab
  const rawdahInteriorDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(4.15, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.48)),
    interiorCupolaMat
  );
  rawdahInteriorDome.scale.set(1, 0.24, 1);
  rawdahInteriorDome.position.set(20.0, D.roofHeight - 1.05, 50.0);
  root.add(rawdahInteriorDome);

  const rawdahDomeRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(4.15, 0.18, 10, 32)),
    goldMat
  );
  rawdahDomeRim.rotation.x = Math.PI / 2;
  rawdahDomeRim.position.set(20.0, D.roofHeight - 1.05, 50.0);
  root.add(rawdahDomeRim);

  // Exact polygon-aligned roof & ceiling edge skirts
  const addSkirt = (x: number, z: number, w: number, d: number) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.65, d)), roofPavingMat);
    m.position.set(x, D.roofHeight - 0.175, z);
    roofSlabGroup.add(m);

    const cm = new THREE.Mesh(track(new THREE.PlaneGeometry(w, d)), ceilingUnderMat);
    cm.rotation.x = Math.PI / 2;
    cm.position.set(x, D.roofHeight - 0.535, z);
    roofSlabGroup.add(cm);
  };
  addSkirt(0, 58.5, 132, 7.0);
  for (let i = 0; i < polyN; i++) {
    const p0 = NABAWI_FOOTPRINT_POLYGON[i];
    const p1 = NABAWI_FOOTPRINT_POLYGON[(i + 1) % polyN];
    const dx = p1[0] - p0[0];
    const dz = p1[1] - p0[1];
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.2) continue;
    const nx = dz / segLen;
    const nz = -dx / segLen;
    if (Math.abs(nz) > 0.5) {
      addSkirt((p0[0] + p1[0]) * 0.5, p0[1] - nz * 0.65, segLen + 0.2, 1.35);
    } else {
      addSkirt(p0[0] - nx * 0.65, (p0[1] + p1[1]) * 0.5, 1.35, segLen + 0.2);
    }
  }
  root.add(roofSlabGroup);

  // Rooftop Stairwell / Escalator Access Pavilions & Clerestory Service Kiosks along Expansion Terraces
  const roofPavilionCoords: Array<[number, number]> = [
    [-10, -60],
    [10, -60],
    [-50, -50],
    [-30, -50],
    [30, -50],
    [50, -50],
    [-70, -30],
    [-70, 10],
    [70, -30],
    [70, 10],
  ];
  const pavBodyInst = new THREE.InstancedMesh(
    track(new THREE.BoxGeometry(7.2, 2.35, 5.4)),
    whiteMasonryMat,
    roofPavilionCoords.length
  );
  const pavLouverInst = new THREE.InstancedMesh(
    track(new THREE.BoxGeometry(7.32, 0.72, 5.52)),
    darkAcVentMat,
    roofPavilionCoords.length
  );
  const pavCapInst = new THREE.InstancedMesh(
    track(new THREE.BoxGeometry(7.8, 0.34, 6.0)),
    warmStoneMat,
    roofPavilionCoords.length
  );
  roofPavilionCoords.forEach(([px, pz], idx) => {
    _dummy.position.set(px, D.roofHeight + 0.195 + 1.175, pz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    pavBodyInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(px, D.roofHeight + 0.175 + 1.65, pz);
    _dummy.updateMatrix();
    pavLouverInst.setMatrixAt(idx, _dummy.matrix);

    _dummy.position.set(px, D.roofHeight + 0.175 + 2.48, pz);
    _dummy.updateMatrix();
    pavCapInst.setMatrixAt(idx, _dummy.matrix);
  });
  [pavBodyInst, pavLouverInst, pavCapInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    root.add(im);
  });

  // =========================================================================
  // ARCHITECTURALLY DISTINCT INTERIOR COLUMNS & ARCHES BY MOSQUE ZONE
  // =========================================================================
  const isInOldHaramZone = (x: number, z: number): boolean =>
    x >= -40 && x <= 48 && z >= 22 && z <= 60;

  const isOnCourtyardRim = (x: number, z: number): boolean =>
    !isInInternalCourtyard(x, z, 0.5) && isInInternalCourtyard(x, z, -0.5);

  for (let cx = -75; cx <= 75; cx += 10) {
    for (let cz = -55; cz <= 55; cz += 10) {
      if (!isInsideNabawiFootprint(cx, cz, -1.8)) continue;
      if (isInInternalCourtyard(cx, cz, 0.5)) continue;
      if (cx >= 27.5 && cx <= 44.5 && cz >= 35.5 && cz <= 52.5) continue;
      if (cx >= 12 && cx <= 26 && cz >= 35 && cz <= 56) continue;
      if (cx === 35 && cz === 55) continue;
      columnCoords.push([cx, cz]);
    }
  }
  const colCoordSet = new Set(columnCoords.map(([cx, cz]) => `${cx},${cz}`));

  const saudiColCoords: Array<[number, number]> = [];
  const courtyardColCoords: Array<[number, number]> = [];
  const oldHaramRedCols: Array<[number, number]> = [];
  const oldHaramStoneCols: Array<[number, number]> = [];

  columnCoords.forEach(([cx, cz]) => {
    if (isOnCourtyardRim(cx, cz)) {
      courtyardColCoords.push([cx, cz]);
    } else if (isInOldHaramZone(cx, cz)) {
      if (cx === 35 && cz === 35) {
        rawdahCompanionCols.push({ x: cx, z: cz, labelAr: 'الحجرة الشريفة' });
      } else if (cz >= 32) {
        oldHaramRedCols.push([cx, cz]);
      } else {
        oldHaramStoneCols.push([cx, cz]);
      }
    } else {
      saudiColCoords.push([cx, cz]);
    }
  });

  // 1. Saudi Expansion Chamfered White Marble AC Pedestal + Stepped Circular Base Collar
  const buildColumnPlinthGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const octPlinth = new THREE.CylinderGeometry(1.16, 1.18, 1.04, 8);
    octPlinth.rotateY(Math.PI / 8);
    octPlinth.translate(0, 0.52, 0);
    parts.push(octPlinth);

    const collarLower = new THREE.CylinderGeometry(0.74, 0.80, 0.14, 20);
    collarLower.translate(0, 1.11, 0);
    parts.push(collarLower);

    const collarUpper = new THREE.CylinderGeometry(0.56, 0.68, 0.18, 20);
    collarUpper.translate(0, 1.27, 0);
    parts.push(collarUpper);
    return mergeStaticGeos(parts);
  };

  // 2. Four Architectural Linear Bar-Grille AC Diffusers on Saudi Pedestal Cardinal Faces
  const buildColumnAcPlenumGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (const [vx, vz, ry] of [
      [0, 1.088, 0],
      [0, -1.088, Math.PI],
      [1.088, 0, Math.PI / 2],
      [-1.088, 0, -Math.PI / 2],
    ]) {
      const plenum = new THREE.BoxGeometry(0.74, 0.31, 0.028);
      plenum.rotateY(ry);
      plenum.translate(vx, 0.52, vz);
      parts.push(plenum);
    }
    return mergeStaticGeos(parts);
  };

  const buildColumnAcFrameGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (const [dx, dz, ry] of [
      [0, 1, 0],
      [0, -1, Math.PI],
      [1, 0, Math.PI / 2],
      [-1, 0, -Math.PI / 2],
    ]) {
      const addPart = (geo: THREE.BufferGeometry, lx: number, ly: number, lz: number) => {
        geo.translate(lx, ly, lz);
        geo.rotateY(ry);
        geo.translate(dx * 1.094, 0.52, dz * 1.094);
        parts.push(geo);
      };

      for (const railY of [-0.165, 0.165]) {
        addPart(new THREE.BoxGeometry(0.80, 0.032, 0.042), 0, railY, 0);
      }
      for (const stileX of [-0.384, 0.384]) {
        addPart(new THREE.BoxGeometry(0.032, 0.362, 0.042), stileX, 0, 0);
      }
      for (const mulX of [-0.184, 0, 0.184]) {
        addPart(new THREE.BoxGeometry(0.014, 0.30, 0.022), mulX, 0, -0.004);
      }
      for (let i = 0; i < 5; i++) {
        const blade = new THREE.BoxGeometry(0.736, 0.014, 0.034);
        blade.rotateX(-0.34);
        addPart(blade, 0, (i - 2) * 0.056, 0.004);
      }
    }
    return mergeStaticGeos(parts);
  };

  // 5. Four Projecting Brass & Frosted-Glass Sconce Lanterns per Pier
  const buildPierSconcesParts = (): { frame: THREE.BufferGeometry; glow: THREE.BufferGeometry } => {
    const frames: THREE.BufferGeometry[] = [];
    const glows: THREE.BufferGeometry[] = [];
    for (const [dx, dz, ry] of [
      [0, 0.68, 0],
      [0, -0.68, Math.PI],
      [0.68, 0, Math.PI / 2],
      [-0.68, 0, -Math.PI / 2],
    ]) {
      const topCap = new THREE.BoxGeometry(0.42, 0.09, 0.18);
      topCap.rotateY(ry);
      topCap.translate(dx, 0.27, dz);
      frames.push(topCap);

      const botCap = new THREE.BoxGeometry(0.42, 0.09, 0.18);
      botCap.rotateY(ry);
      botCap.translate(dx, -0.27, dz);
      frames.push(botCap);

      for (const sx of [-0.18, 0.18]) {
        const bar = new THREE.BoxGeometry(0.05, 0.46, 0.16);
        bar.translate(sx, 0, 0);
        bar.rotateY(ry);
        bar.translate(dx, 0, dz);
        frames.push(bar);
      }

      const pane = new THREE.BoxGeometry(0.32, 0.44, 0.13);
      pane.rotateY(ry);
      pane.translate(dx, 0, dz);
      glows.push(pane);
    }
    return {
      frame: mergeStaticGeos(frames),
      glow: mergeStaticGeos(glows),
    };
  };

  const buildHorizontalAblaqBoxGeo = (
    w: number,
    h: number,
    d: number,
    bandPairs = 1.5
  ): THREE.BufferGeometry => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      uv.setXY(i, v * bandPairs, u);
    }
    uv.needsUpdate = true;
    return geo;
  };

  const sconceParts = buildPierSconcesParts();
  const sharedSconceFrameGeo = track(sconceParts.frame);
  const sharedSconceGlowGeo = track(sconceParts.glow);
  const sharedGreyImpostGeo = getSharedGreyImpostGeo();
  const sharedPierAblaqGeo = track(
    (() => {
      const g = buildHorizontalAblaqBoxGeo(1.28, 4.92, 1.28, 7.8);
      g.translate(0, 1.98, 0);
      return g;
    })()
  );

  // --- ZONE A BUILD: Saudi Expansion White Marble Columns ---
  if (saudiColCoords.length > 0) {
    const n = saudiColCoords.length;
    const colPlinthInst = new THREE.InstancedMesh(track(buildColumnPlinthGeo()), interiorMarbleMat, n);
    const colAcVentInst = new THREE.InstancedMesh(track(buildColumnAcPlenumGeo()), darkAcVentMat, n);
    const colAcFrameInst = new THREE.InstancedMesh(track(buildColumnAcFrameGeo()), acBezelMat, n);
    const colShaftInst = new THREE.InstancedMesh(
      track(new THREE.CylinderGeometry(0.46, 0.50, 4.05, 20)),
      interiorMarbleMat,
      n
    );
    const colGoldRingInst = new THREE.InstancedMesh(
      track(new THREE.CylinderGeometry(0.54, 0.54, 0.14, 20)),
      goldMat,
      n
    );
    const colGoldCapInst = new THREE.InstancedMesh(track(buildGoldCapitalGeo(0.60, 0.92)), interiorGoldCapMat, n);
    const colGreyImpostInst = new THREE.InstancedMesh(sharedGreyImpostGeo, interiorGreyImpostMat, n);
    const colPierCapInst = new THREE.InstancedMesh(sharedPierAblaqGeo, interiorAblaqMat, n);
    const colSconceFrameInst = new THREE.InstancedMesh(sharedSconceFrameGeo, goldMat, n);
    const colSconceGlowInst = new THREE.InstancedMesh(sharedSconceGlowGeo, lampGlowMat, n);

    saudiColCoords.forEach(([cx, cz], idx) => {
      _dummy.position.set(cx, D.floorY, cz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      colPlinthInst.setMatrixAt(idx, _dummy.matrix);
      colAcVentInst.setMatrixAt(idx, _dummy.matrix);
      colAcFrameInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 3.36, cz);
      _dummy.updateMatrix();
      colShaftInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 1.48, cz);
      _dummy.updateMatrix();
      colGoldRingInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 5.38, cz);
      _dummy.updateMatrix();
      colGoldCapInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 6.50, cz);
      _dummy.updateMatrix();
      colGreyImpostInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 7.75, cz);
      _dummy.updateMatrix();
      colPierCapInst.setMatrixAt(idx, _dummy.matrix);
      colSconceFrameInst.setMatrixAt(idx, _dummy.matrix);
      colSconceGlowInst.setMatrixAt(idx, _dummy.matrix);

      circleCols.push({ x: cx, z: cz, r: 1.24 });
    });

    [
      colPlinthInst,
      colAcVentInst,
      colAcFrameInst,
      colShaftInst,
      colGoldRingInst,
      colGoldCapInst,
      colGreyImpostInst,
      colPierCapInst,
      colSconceFrameInst,
      colSconceGlowInst,
    ].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
    occluderMeshes.push(colPlinthInst, colGoldRingInst, colShaftInst, colGoldCapInst, colGreyImpostInst, colPierCapInst);
  }

  // --- ZONE B BUILD: Courtyard Arcade Fluted Floral Marble Columns + Lush Basket Capitals ---
  if (courtyardColCoords.length > 0) {
    const n = courtyardColCoords.length;
    const cyPlinthInst = new THREE.InstancedMesh(
      track(buildHistoricOctPlinthGeo(0.96, 0.54, 1.02)),
      interiorMarbleMat,
      n
    );
    const cyShaftGeo = new THREE.CylinderGeometry(0.47, 0.50, 4.30, 8);
    cyShaftGeo.rotateY(Math.PI / 8);
    const cyShaftInst = new THREE.InstancedMesh(track(cyShaftGeo), courtyardFloralShaftMat, n);
    const cyBaseRingInst = new THREE.InstancedMesh(
      track(new THREE.CylinderGeometry(0.55, 0.57, 0.14, 16)),
      goldMat,
      n
    );
    const cyBasketCapInst = new THREE.InstancedMesh(
      track(buildGoldCapitalGeo(0.68, 1.06)),
      interiorGoldCapMat,
      n
    );
    const cyImpostInst = new THREE.InstancedMesh(sharedGreyImpostGeo, interiorGreyImpostMat, n);
    const cyPierCapInst = new THREE.InstancedMesh(sharedPierAblaqGeo, courtyardAblaqMat, n);
    const cySconceFrameInst = new THREE.InstancedMesh(sharedSconceFrameGeo, goldMat, n);
    const cySconceGlowInst = new THREE.InstancedMesh(sharedSconceGlowGeo, lampGlowMat, n);

    courtyardColCoords.forEach(([cx, cz], idx) => {
      _dummy.position.set(cx, D.floorY, cz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      cyPlinthInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 3.16, cz);
      _dummy.updateMatrix();
      cyShaftInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 1.06, cz);
      _dummy.updateMatrix();
      cyBaseRingInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 5.26, cz);
      _dummy.updateMatrix();
      cyBasketCapInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 6.50, cz);
      _dummy.updateMatrix();
      cyImpostInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 7.75, cz);
      _dummy.updateMatrix();
      cyPierCapInst.setMatrixAt(idx, _dummy.matrix);
      cySconceFrameInst.setMatrixAt(idx, _dummy.matrix);
      cySconceGlowInst.setMatrixAt(idx, _dummy.matrix);

      circleCols.push({ x: cx, z: cz, r: 1.06 });
    });

    [
      cyPlinthInst,
      cyShaftInst,
      cyBaseRingInst,
      cyBasketCapInst,
      cyImpostInst,
      cyPierCapInst,
      cySconceFrameInst,
      cySconceGlowInst,
    ].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
    occluderMeshes.push(cyPlinthInst, cyBaseRingInst, cyShaftInst, cyBasketCapInst, cyImpostInst, cyPierCapInst);
  }

  // --- ZONE C BUILD: Historic Old Haram (Ottoman Crimson & Cream Stone Columns) ---
  const addOldHaramColumnGroup = (
    coords: Array<[number, number]>,
    shaftMat: THREE.Material
  ) => {
    if (coords.length === 0) return;
    const n = coords.length;
    const ohPlinthInst = new THREE.InstancedMesh(
      track(buildHistoricOctPlinthGeo(0.88, 0.55, 0.74)),
      warmStoneMat,
      n
    );
    const ohCollarInst = new THREE.InstancedMesh(
      track(new THREE.CylinderGeometry(0.58, 0.60, 0.16, 20)),
      goldMat,
      n
    );
    const ohShaftInst = new THREE.InstancedMesh(
      track(new THREE.CylinderGeometry(0.49, 0.53, 4.62, 20)),
      shaftMat,
      n
    );
    const ohGoldCapInst = new THREE.InstancedMesh(
      track(buildGoldCapitalGeo(0.63, 0.96)),
      rawdahCapMat,
      n
    );
    const ohStoneImpostInst = new THREE.InstancedMesh(sharedGreyImpostGeo, oldHaramImpostMat, n);
    const ohPierCapInst = new THREE.InstancedMesh(sharedPierAblaqGeo, oldHaramAblaqMat, n);
    const ohSconceFrameInst = new THREE.InstancedMesh(sharedSconceFrameGeo, goldMat, n);
    const ohSconceGlowInst = new THREE.InstancedMesh(sharedSconceGlowGeo, lampGlowMat, n);

    coords.forEach(([cx, cz], idx) => {
      _dummy.position.set(cx, D.floorY, cz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      ohPlinthInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 0.76, cz);
      _dummy.updateMatrix();
      ohCollarInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 3.09, cz);
      _dummy.updateMatrix();
      ohShaftInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 5.36, cz);
      _dummy.updateMatrix();
      ohGoldCapInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 6.50, cz);
      _dummy.updateMatrix();
      ohStoneImpostInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(cx, D.floorY + 7.75, cz);
      _dummy.updateMatrix();
      ohPierCapInst.setMatrixAt(idx, _dummy.matrix);
      ohSconceFrameInst.setMatrixAt(idx, _dummy.matrix);
      ohSconceGlowInst.setMatrixAt(idx, _dummy.matrix);

      circleCols.push({ x: cx, z: cz, r: 0.98 });
    });

    [
      ohPlinthInst,
      ohCollarInst,
      ohShaftInst,
      ohGoldCapInst,
      ohStoneImpostInst,
      ohPierCapInst,
      ohSconceFrameInst,
      ohSconceGlowInst,
    ].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
    occluderMeshes.push(ohPlinthInst, ohCollarInst, ohShaftInst, ohGoldCapInst, ohStoneImpostInst, ohPierCapInst);
  };

  addOldHaramColumnGroup(oldHaramRedCols, oldHaramRedShaftMat);
  addOldHaramColumnGroup(oldHaramStoneCols, oldHaramStoneShaftMat);

  // True 3D Pointed Islamic Ablaq Voussoir Arches + Carved Spandrels + Oculus Lamps + Courtyard Lattice Screens
  const buildPointedAblaqArchParts = (includeLattice = false): {
    ablaqGeo: THREE.BufferGeometry;
    spandrelGeo: THREE.BufferGeometry;
    oculusGeo: THREE.BufferGeometry;
    latticeGeo: THREE.BufferGeometry | null;
  } => {
    const halfSpan = 4.38;
    const archRise = 2.98;
    const archThick = 0.62;
    const ringDepth = 0.88;
    const spandrelDepth = 0.66;
    const topY = 4.02;

    const evalRightBezier = (t: number): [number, number, number, number] => {
      const p0x = 0, p0y = archRise;
      const p1x = 0.46 * halfSpan, p1y = 0.88 * archRise;
      const p2x = 1.0 * halfSpan, p2y = 0.56 * archRise;
      const p3x = halfSpan, p3y = 0;

      const mt = 1 - t;
      const x = mt * mt * mt * p0x + 3 * mt * mt * t * p1x + 3 * mt * t * t * p2x + t * t * t * p3x;
      const y = mt * mt * mt * p0y + 3 * mt * mt * t * p1y + 3 * mt * t * t * p2y + t * t * t * p3y;

      const dx = 3 * mt * mt * (p1x - p0x) + 6 * mt * t * (p2x - p1x) + 3 * t * t * (p3x - p2x);
      const dy = 3 * mt * mt * (p1y - p0y) + 6 * mt * t * (p2y - p1y) + 3 * t * t * (p3y - p2y);
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      return [x, y, nx, ny];
    };

    const halfSegs = 12;
    const inPts: Array<[number, number]> = [];
    const outPts: Array<[number, number]> = [];

    for (let i = halfSegs; i >= 1; i--) {
      const t = i / halfSegs;
      const [rx, ry, rnx, rny] = evalRightBezier(t);
      const lx = -rx;
      const lnx = -rnx;
      inPts.push([lx, ry]);
      outPts.push([lx + lnx * archThick, ry + rny * archThick]);
    }
    inPts.push([0, archRise]);
    outPts.push([0, Math.min(topY - 0.04, archRise + archThick * 1.08)]);

    for (let i = 1; i <= halfSegs; i++) {
      const t = i / halfSegs;
      const [rx, ry, rnx, rny] = evalRightBezier(t);
      inPts.push([rx, ry]);
      outPts.push([rx + rnx * archThick, ry + rny * archThick]);
    }

    const pushQuad = (
      arrPos: number[],
      arrUv: number[],
      p0: [number, number, number],
      p1: [number, number, number],
      p2: [number, number, number],
      p3: [number, number, number],
      u0: number,
      v0: number,
      u1: number,
      v1: number
    ) => {
      arrPos.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
      arrUv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    };

    const aPos: number[] = [];
    const aUv: number[] = [];
    const sPos: number[] = [];
    const sUv: number[] = [];

    const hdA = ringDepth * 0.5;
    const hdS = spandrelDepth * 0.5;
    const totalSegs = inPts.length - 1;

    for (let i = 0; i < totalSegs; i++) {
      const [ix0, iy0] = inPts[i];
      const [ox0, oy0] = outPts[i];
      const [ix1, iy1] = inPts[i + 1];
      const [ox1, oy1] = outPts[i + 1];
      const u0 = i * 0.5;
      const u1 = (i + 1) * 0.5;

      pushQuad(aPos, aUv, [ix0, iy0, hdA], [ix1, iy1, hdA], [ox1, oy1, hdA], [ox0, oy0, hdA], u0, 0, u1, 1);
      pushQuad(aPos, aUv, [ix1, iy1, -hdA], [ix0, iy0, -hdA], [ox0, oy0, -hdA], [ox1, oy1, -hdA], u0, 0, u1, 1);
      pushQuad(aPos, aUv, [ix0, iy0, -hdA], [ix1, iy1, -hdA], [ix1, iy1, hdA], [ix0, iy0, hdA], u0, 0, u1, 1);
      pushQuad(aPos, aUv, [ox0, oy0, hdA], [ox1, oy1, hdA], [ox1, oy1, -hdA], [ox0, oy0, -hdA], u0, 0, u1, 1);

      const sy0 = Math.min(topY, oy0);
      const sy1 = Math.min(topY, oy1);
      const su0 = (ox0 + halfSpan) / (halfSpan * 2);
      const su1 = (ox1 + halfSpan) / (halfSpan * 2);
      const sv0 = sy0 / topY;
      const sv1 = sy1 / topY;

      pushQuad(sPos, sUv, [ox0, sy0, hdS], [ox1, sy1, hdS], [ox1, topY, hdS], [ox0, topY, hdS], su0, sv0, su1, 1);
      pushQuad(sPos, sUv, [ox1, sy1, -hdS], [ox0, sy0, -hdS], [ox0, topY, -hdS], [ox1, topY, -hdS], su1, sv1, su0, 1);
    }

    for (const side of [-1, 1]) {
      const xIn = side * halfSpan;
      const xOut = side * (halfSpan + 0.64);
      const lx0 = Math.min(xIn, xOut);
      const lx1 = Math.max(xIn, xOut);
      pushQuad(sPos, sUv, [lx0, -0.62, hdS], [lx1, -0.62, hdS], [lx1, topY, hdS], [lx0, topY, hdS], 0, 0, 0.1, 1);
      pushQuad(sPos, sUv, [lx1, -0.62, -hdS], [lx0, -0.62, -hdS], [lx0, topY, -hdS], [lx1, topY, -hdS], 0, 0, 0.1, 1);
    }

    const ablaqGeo = new THREE.BufferGeometry();
    ablaqGeo.setAttribute('position', new THREE.Float32BufferAttribute(aPos, 3));
    ablaqGeo.setAttribute('uv', new THREE.Float32BufferAttribute(aUv, 2));
    ablaqGeo.computeVertexNormals();

    const spandrelGeo = new THREE.BufferGeometry();
    spandrelGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    spandrelGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
    spandrelGeo.computeVertexNormals();

    const oculusParts: THREE.BufferGeometry[] = [];
    for (const ox of [-3.35, 3.35]) {
      for (const oz of [hdS + 0.025, -(hdS + 0.025)]) {
        const lamp = new THREE.CylinderGeometry(0.24, 0.24, 0.04, 14);
        lamp.rotateX(Math.PI / 2);
        lamp.translate(ox, 2.86, oz);
        oculusParts.push(lamp);
      }
    }

    let latticeGeo: THREE.BufferGeometry | null = null;
    if (includeLattice) {
      const shape = new THREE.Shape();
      shape.moveTo(inPts[0][0], inPts[0][1]);
      for (let i = 1; i < inPts.length; i++) {
        shape.lineTo(inPts[i][0], inPts[i][1]);
      }
      shape.closePath();
      latticeGeo = new THREE.ShapeGeometry(shape, 1);
      const lUv = latticeGeo.attributes.uv;
      const lPos = latticeGeo.attributes.position;
      for (let i = 0; i < lPos.count; i++) {
        const px = lPos.getX(i);
        const py = lPos.getY(i);
        lUv.setXY(i, (px / (halfSpan * 2) + 0.5) * 1.45, (py / archRise) * 1.15);
      }
      lUv.needsUpdate = true;
      latticeGeo.computeVertexNormals();
    }

    return {
      ablaqGeo,
      spandrelGeo,
      oculusGeo: mergeStaticGeos(oculusParts),
      latticeGeo,
    };
  };

  const saudiArchSpans: Array<{ x: number; z: number; rotY: number }> = [];
  const courtyardArchSpans: Array<{ x: number; z: number; rotY: number }> = [];
  const oldHaramArchSpans: Array<{ x: number; z: number; rotY: number }> = [];

  const classifyArchSpan = (sx: number, sz: number, rotY: number) => {
    const sp = { x: sx, z: sz, rotY };
    if (isOnCourtyardRim(sx, sz)) {
      courtyardArchSpans.push(sp);
    } else if (isInOldHaramZone(sx, sz)) {
      oldHaramArchSpans.push(sp);
    } else {
      saudiArchSpans.push(sp);
    }
  };

  columnCoords.forEach(([cx, cz]) => {
    if (colCoordSet.has(`${cx + 10},${cz}`) && !isInInternalCourtyard(cx + 5, cz, 0.5)) {
      classifyArchSpan(cx + 5, cz, 0);
    }
    if (colCoordSet.has(`${cx},${cz + 10}`) && !isInInternalCourtyard(cx, cz + 5, 0.5)) {
      classifyArchSpan(cx, cz + 5, Math.PI / 2);
    }
  });

  const mountArchSpanGroup = (
    spans: Array<{ x: number; z: number; rotY: number }>,
    ablaqMat: THREE.Material,
    spandrelMat: THREE.Material,
    withLattice: boolean
  ) => {
    if (spans.length === 0) return;
    const parts = buildPointedAblaqArchParts(withLattice);
    const ablaqInst = new THREE.InstancedMesh(track(parts.ablaqGeo), ablaqMat, spans.length);
    const spandrelInst = new THREE.InstancedMesh(track(parts.spandrelGeo), spandrelMat, spans.length);
    const oculusInst = new THREE.InstancedMesh(track(parts.oculusGeo), lampGlowMat, spans.length);
    const latticeInst =
      withLattice && parts.latticeGeo
        ? new THREE.InstancedMesh(track(parts.latticeGeo), courtyardLatticeMat, spans.length)
        : null;

    spans.forEach((sp, idx) => {
      _dummy.position.set(sp.x, D.floorY + 8.18, sp.z);
      _dummy.rotation.set(0, sp.rotY, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      ablaqInst.setMatrixAt(idx, _dummy.matrix);
      spandrelInst.setMatrixAt(idx, _dummy.matrix);
      oculusInst.setMatrixAt(idx, _dummy.matrix);
      if (latticeInst) latticeInst.setMatrixAt(idx, _dummy.matrix);
    });

    [ablaqInst, spandrelInst, oculusInst, latticeInst].forEach((im) => {
      if (!im) return;
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
  };

  mountArchSpanGroup(saudiArchSpans, interiorAblaqMat, interiorSpandrelMat, false);
  mountArchSpanGroup(courtyardArchSpans, courtyardAblaqMat, courtyardSpandrelMat, true);
  mountArchSpanGroup(oldHaramArchSpans, oldHaramAblaqMat, interiorSpandrelMat, false);

  // Monumental Double-Tier Circular Brass Wheel Chandeliers across Saudi Expansion Bays
  const buildWheelChandelierParts = (): { body: THREE.BufferGeometry; glow: THREE.BufferGeometry } => {
    const bParts: THREE.BufferGeometry[] = [];
    const gParts: THREE.BufferGeometry[] = [];

    const rose = new THREE.CylinderGeometry(0.32, 0.42, 0.14, 16);
    rose.translate(0, 3.04, 0);
    bParts.push(rose);

    const stem = new THREE.CylinderGeometry(0.045, 0.055, 2.95, 10);
    stem.translate(0, 1.56, 0);
    bParts.push(stem);

    const hubCap = new THREE.CylinderGeometry(0.18, 0.52, 0.34, 16);
    hubCap.translate(0, 0.48, 0);
    bParts.push(hubCap);

    const hubBot = new THREE.CylinderGeometry(0.88, 0.34, 0.22, 16);
    hubBot.translate(0, -0.18, 0);
    bParts.push(hubBot);

    const hubCoreGlow = new THREE.CylinderGeometry(0.28, 0.28, 0.42, 14);
    hubCoreGlow.translate(0, 0.14, 0);
    gParts.push(hubCoreGlow);

    const innerRing = new THREE.TorusGeometry(0.88, 0.065, 8, 24);
    innerRing.rotateX(Math.PI / 2);
    innerRing.translate(0, -0.14, 0);
    bParts.push(innerRing);

    for (let s = 0; s < 8; s++) {
      const ang = (s / 8) * Math.PI * 2;
      const spoke = new THREE.BoxGeometry(0.06, 0.08, 2.34);
      spoke.translate(0, -0.02, 1.19);
      spoke.rotateY(ang);
      bParts.push(spoke);

      const innerBulb = new THREE.SphereGeometry(0.065, 8, 6);
      innerBulb.translate(Math.sin(ang) * 0.88, -0.24, Math.cos(ang) * 0.88);
      gParts.push(innerBulb);
    }

    const outerWheelTop = new THREE.TorusGeometry(2.38, 0.075, 8, 36);
    outerWheelTop.rotateX(Math.PI / 2);
    outerWheelTop.translate(0, 0.14, 0);
    bParts.push(outerWheelTop);

    const outerWheelBot = new THREE.TorusGeometry(2.38, 0.075, 8, 36);
    outerWheelBot.rotateX(Math.PI / 2);
    outerWheelBot.translate(0, -0.12, 0);
    bParts.push(outerWheelBot);

    const wheelWall = new THREE.LatheGeometry(
      [
        new THREE.Vector2(2.33, -0.12),
        new THREE.Vector2(2.41, -0.12),
        new THREE.Vector2(2.43, 0.14),
        new THREE.Vector2(2.33, 0.14),
        new THREE.Vector2(2.33, -0.12),
      ],
      36
    );
    bParts.push(wheelWall);

    const lanterns = 12;
    for (let l = 0; l < lanterns; l++) {
      const ang = (l / lanterns) * Math.PI * 2;
      const armH = new THREE.BoxGeometry(0.05, 0.06, 0.56);
      armH.translate(0, 0.36, 2.58);
      armH.rotateY(ang);
      bParts.push(armH);

      const armPost = new THREE.BoxGeometry(0.05, 0.32, 0.05);
      armPost.translate(0, 0.22, 2.38);
      armPost.rotateY(ang);
      bParts.push(armPost);

      const lCap = new THREE.ConeGeometry(0.11, 0.10, 8);
      lCap.translate(Math.sin(ang) * 2.84, 0.28, Math.cos(ang) * 2.84);
      bParts.push(lCap);

      const lGlow = new THREE.CylinderGeometry(0.10, 0.085, 0.28, 10);
      lGlow.translate(Math.sin(ang) * 2.84, 0.10, Math.cos(ang) * 2.84);
      gParts.push(lGlow);
    }

    const bulbs = 24;
    for (let b = 0; b < bulbs; b++) {
      const ang = (b / bulbs) * Math.PI * 2;
      const globe = new THREE.SphereGeometry(0.075, 8, 6);
      globe.translate(Math.sin(ang) * 2.36, -0.21, Math.cos(ang) * 2.36);
      gParts.push(globe);
    }

    return {
      body: mergeStaticGeos(bParts),
      glow: mergeStaticGeos(gParts),
    };
  };

  const chandelierCoords: Array<[number, number]> = [];
  for (let bx = -70; bx <= 70; bx += 20) {
    for (let bz = -50; bz <= 50; bz += 20) {
      if (!isInsideNabawiFootprint(bx, bz, -3.5)) continue;
      if (isInInternalCourtyard(bx, bz, -2)) continue;
      if (isInOldHaramZone(bx, bz)) continue;
      chandelierCoords.push([bx, bz]);
    }
  }
  if (chandelierCoords.length > 0) {
    const chandParts = buildWheelChandelierParts();
    const chandBodyInst = new THREE.InstancedMesh(track(chandParts.body), goldMat, chandelierCoords.length);
    const chandGlowInst = new THREE.InstancedMesh(track(chandParts.glow), lampGlowMat, chandelierCoords.length);
    chandelierCoords.forEach(([cx, cz], idx) => {
      _dummy.position.set(cx, 8.95, cz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      chandBodyInst.setMatrixAt(idx, _dummy.matrix);
      chandGlowInst.setMatrixAt(idx, _dummy.matrix);
    });
    chandBodyInst.instanceMatrix.needsUpdate = true;
    chandGlowInst.instanceMatrix.needsUpdate = true;
    chandBodyInst.computeBoundingSphere();
    chandGlowInst.computeBoundingSphere();
    root.add(chandBodyInst, chandGlowInst);
  }

  // Historic Ottoman Frosted Mosque Pendant Lamps across Old Haram & Rawdah bays
  const buildOttomanPendantParts = (): { brass: THREE.BufferGeometry; glow: THREE.BufferGeometry } => {
    const bParts: THREE.BufferGeometry[] = [];
    const gParts: THREE.BufferGeometry[] = [];

    const stem = new THREE.CylinderGeometry(0.03, 0.035, 4.45, 8);
    stem.translate(0, 2.55, 0);
    bParts.push(stem);

    const crown = new THREE.ConeGeometry(0.24, 0.22, 12);
    crown.translate(0, 0.42, 0);
    bParts.push(crown);

    const collar = new THREE.CylinderGeometry(0.26, 0.28, 0.08, 12);
    collar.translate(0, 0.29, 0);
    bParts.push(collar);

    const tip = new THREE.ConeGeometry(0.10, 0.20, 10);
    tip.rotateX(Math.PI);
    tip.translate(0, -0.34, 0);
    bParts.push(tip);

    const shade = new THREE.CylinderGeometry(0.24, 0.14, 0.50, 14);
    shade.translate(0, 0.02, 0);
    gParts.push(shade);

    return {
      brass: mergeStaticGeos(bParts),
      glow: mergeStaticGeos(gParts),
    };
  };

  const ottomanPendantCoords: Array<[number, number]> = [];
  for (let px = -30; px <= 40; px += 10) {
    for (let pz = 30; pz <= 50; pz += 10) {
      if (!isInsideNabawiFootprint(px, pz, -2.0)) continue;
      if (px >= 27 && px <= 45 && pz >= 35 && pz <= 53) continue;
      ottomanPendantCoords.push([px, pz]);
    }
  }
  if (ottomanPendantCoords.length > 0) {
    const pParts = buildOttomanPendantParts();
    const pendantBrassInst = new THREE.InstancedMesh(track(pParts.brass), goldMat, ottomanPendantCoords.length);
    const pendantGlowInst = new THREE.InstancedMesh(track(pParts.glow), lampGlowMat, ottomanPendantCoords.length);
    ottomanPendantCoords.forEach(([px, pz], idx) => {
      _dummy.position.set(px, 7.25, pz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      pendantBrassInst.setMatrixAt(idx, _dummy.matrix);
      pendantGlowInst.setMatrixAt(idx, _dummy.matrix);
    });
    pendantBrassInst.instanceMatrix.needsUpdate = true;
    pendantGlowInst.instanceMatrix.needsUpdate = true;
    pendantBrassInst.computeBoundingSphere();
    pendantGlowInst.computeBoundingSphere();
    root.add(pendantBrassInst, pendantGlowInst);
  }

  // 27 Sliding / Retractable Domes over the 3 Internal Courtyards
  const dome27InnerTex = track(createSlidingDomeInnerTexture(maxAniso));
  const dome27BaseFriezeTex = track(createSlidingDomeBaseFriezeTexture(maxAniso));
  const dome27OuterTex = track(createSlidingDomeOuterTexture(maxAniso));
  const dome27CorniceTex = track(createSlidingDomeCorniceTexture(maxAniso));
  const courtyardRimTex = track(createCourtyardArchedRimTexture(maxAniso));

  const dome27InnerMat = track(
    new THREE.MeshStandardMaterial({
      map: dome27InnerTex,
      roughness: 0.36,
      metalness: 0.22,
      emissive: 0x1a1207,
      emissiveIntensity: 0.10,
      side: THREE.BackSide,
    })
  );
  const dome27BaseFriezeMat = track(
    new THREE.MeshStandardMaterial({
      map: dome27BaseFriezeTex,
      roughness: 0.38,
      metalness: 0.24,
      emissive: 0x1a1207,
      emissiveIntensity: 0.12,
      side: THREE.BackSide,
    })
  );
  const dome27OuterMat = track(
    new THREE.MeshStandardMaterial({
      map: dome27OuterTex,
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0.08,
      emissive: 0x16120c,
      emissiveIntensity: 0.08,
    })
  );
  const dome27CorniceMat = track(
    new THREE.MeshStandardMaterial({
      map: dome27CorniceTex,
      roughness: 0.52,
      metalness: 0.04,
    })
  );
  const courtyardRimMat = track(
    new THREE.MeshStandardMaterial({
      map: courtyardRimTex,
      roughness: 0.45,
      metalness: 0.06,
      emissive: 0xffb84d,
      emissiveMap: courtyardRimTex,
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
    })
  );
  const domeRailMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c646e,
      roughness: 0.38,
      metalness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  ctx.registerEnvCompensatedMat({ mat: ceilingUnderMat, baseMetalness: 0.06, baseRoughness: 0.52, baseEmissiveHex: 0x000000 });
  ctx.registerEnvCompensatedMat({ mat: dome27InnerMat, baseMetalness: 0.22, baseRoughness: 0.36, baseEmissiveHex: 0x1a1207 });
  ctx.registerEnvCompensatedMat({ mat: dome27BaseFriezeMat, baseMetalness: 0.24, baseRoughness: 0.38, baseEmissiveHex: 0x1a1207 });
  ctx.registerEnvCompensatedMat({ mat: dome27OuterMat, baseMetalness: 0.08, baseRoughness: 0.36, baseEmissiveHex: 0x16120c });
  ctx.registerEnvCompensatedMat({ mat: dome27CorniceMat, baseMetalness: 0.04, baseRoughness: 0.52, baseEmissiveHex: 0x000000 });
  ctx.registerEnvCompensatedMat({ mat: courtyardRimMat, baseMetalness: 0.06, baseRoughness: 0.45, baseEmissiveHex: 0xffb84d });
  ctx.registerEnvCompensatedMat({ mat: domeRailMat, baseMetalness: 0.55, baseRoughness: 0.38, baseEmissiveHex: 0x000000 });

  ctx.lightingSyncedCallbacks.push((preset, noEnv) => {
    if (preset === 'day') {
      courtyardRimMat.emissiveIntensity = 0.25;
      dome27OuterMat.emissiveIntensity = noEnv ? 0.10 : 0.04;
      dome27InnerMat.emissiveIntensity = noEnv ? 0.16 : 0.10;
      dome27BaseFriezeMat.emissiveIntensity = noEnv ? 0.18 : 0.12;
    } else if (preset === 'sunset') {
      courtyardRimMat.emissiveIntensity = 0.95;
      dome27OuterMat.emissiveIntensity = noEnv ? 0.26 : 0.18;
      dome27InnerMat.emissiveIntensity = noEnv ? 0.34 : 0.26;
      dome27BaseFriezeMat.emissiveIntensity = noEnv ? 0.36 : 0.28;
    } else {
      courtyardRimMat.emissiveIntensity = 1.25;
      dome27OuterMat.emissiveIntensity = noEnv ? 0.32 : 0.22;
      dome27InnerMat.emissiveIntensity = noEnv ? 0.46 : 0.38;
      dome27BaseFriezeMat.emissiveIntensity = noEnv ? 0.48 : 0.40;
    }
  });

  // Ornamental glowing arched courtyard clerestory rims + marble curbs around all 3 courtyards
  courtyardCenters.forEach(([cx, cz]) => {
    const rimSpecs: Array<{ x: number; z: number; ry: number; curbLen: number }> = [
      { x: cx, z: cz - 14.92, ry: 0, curbLen: 30.32 },
      { x: cx, z: cz + 14.92, ry: Math.PI, curbLen: 30.32 },
      { x: cx - 14.92, z: cz, ry: Math.PI / 2, curbLen: 29.36 },
      { x: cx + 14.92, z: cz, ry: -Math.PI / 2, curbLen: 29.36 },
    ];
    rimSpecs.forEach((rs) => {
      const archWall = new THREE.Mesh(
        track(new THREE.PlaneGeometry(29.8, 1.35)),
        courtyardRimMat
      );
      archWall.position.set(rs.x, D.roofHeight - 0.50, rs.z);
      archWall.rotation.y = rs.ry;
      root.add(archWall);

      const curbBeam = new THREE.Mesh(
        track(new THREE.BoxGeometry(rs.curbLen, 0.16, 0.48)),
        whiteMasonryMat
      );
      curbBeam.position.set(rs.x, D.roofHeight + 0.16, rs.z);
      curbBeam.rotation.y = rs.ry;
      root.add(curbBeam);
    });
  });

  const buildPolarSlidingDomeGeo = (
    radius: number,
    height: number,
    radialSegs: number,
    ringSegs: number
  ): THREE.BufferGeometry => {
    const pts: THREE.Vector2[] = [];
    for (let ir = 0; ir <= ringSegs; ir++) {
      const theta = (ir / ringSegs) * (Math.PI * 0.5);
      pts.push(new THREE.Vector2(radius * Math.cos(theta), height * Math.sin(theta)));
    }
    const geo = new THREE.LatheGeometry(pts, radialSegs);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const denom = radius * 2.04;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, 0.5 + pos.getX(i) / denom, 0.5 + pos.getZ(i) / denom);
    }
    uv.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  const buildHollowSquareDeckRingGeo = (
    outerHalf: number,
    holeRadius: number,
    depth: number,
    yCenter: number
  ): THREE.BufferGeometry => {
    const outer = new THREE.Shape();
    outer.moveTo(-outerHalf, -outerHalf);
    outer.lineTo(outerHalf, -outerHalf);
    outer.lineTo(outerHalf, outerHalf);
    outer.lineTo(-outerHalf, outerHalf);
    outer.closePath();

    const hole = new THREE.Path();
    hole.absarc(0, 0, holeRadius, 0, Math.PI * 2, true);
    outer.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(outer, {
      depth,
      bevelEnabled: false,
      curveSegments: 32,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, yCenter - depth * 0.5, 0);
    return geo;
  };

  const buildHollowSquareFrameGeo = (
    outerHalf: number,
    innerHalf: number,
    height: number
  ): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const barW = outerHalf - innerHalf;
    const mid = (outerHalf + innerHalf) * 0.5;

    const northBar = new THREE.BoxGeometry(outerHalf * 2, height, barW);
    northBar.translate(0, 0, -mid);
    parts.push(northBar);

    const southBar = new THREE.BoxGeometry(outerHalf * 2, height, barW);
    southBar.translate(0, 0, mid);
    parts.push(southBar);

    const westBar = new THREE.BoxGeometry(barW, height, innerHalf * 2);
    westBar.translate(-mid, 0, 0);
    parts.push(westBar);

    const eastBar = new THREE.BoxGeometry(barW, height, innerHalf * 2);
    eastBar.translate(mid, 0, 0);
    parts.push(eastBar);

    return mergeStaticGeos(parts);
  };

  const buildDomeCarriageTrimGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    parts.push(buildHollowSquareDeckRingGeo(5.01, 4.14, 0.22, 0.68));
    parts.push(buildHollowSquareDeckRingGeo(4.92, 4.14, 0.10, 0.54));
    parts.push(buildHollowSquareFrameGeo(4.69, 4.26, 0.16));

    for (const sx of [-4.72, 4.72]) {
      for (const sz of [-4.72, 4.72]) {
        const cap = new THREE.BoxGeometry(0.62, 0.80, 0.62);
        cap.translate(sx, 0.40, sz);
        parts.push(cap);
      }
    }

    const collarRing = new THREE.LatheGeometry(
      [
        new THREE.Vector2(4.14, 0.77),
        new THREE.Vector2(4.46, 0.77),
        new THREE.Vector2(4.32, 1.11),
        new THREE.Vector2(4.12, 1.11),
        new THREE.Vector2(4.14, 0.77),
      ],
      36
    );
    parts.push(collarRing);

    return mergeStaticGeos(parts);
  };

  const buildDomeBudFinialGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const baseRing = new THREE.CylinderGeometry(0.32, 0.42, 0.14, 14);
    baseRing.translate(0, 0.07, 0);
    parts.push(baseRing);
    const orb = new THREE.SphereGeometry(0.21, 14, 10);
    orb.translate(0, 0.28, 0);
    parts.push(orb);
    const tip = new THREE.ConeGeometry(0.11, 0.34, 10);
    tip.translate(0, 0.55, 0);
    parts.push(tip);
    return mergeStaticGeos(parts);
  };

  const domeCount = NABAWI_27_DOMES_COORDS.length;
  const domeOuterInst = new THREE.InstancedMesh(
    track(buildPolarSlidingDomeGeo(4.24, 2.55, 36, 14)),
    dome27OuterMat,
    domeCount
  );
  const domeInnerInst = new THREE.InstancedMesh(
    track(buildPolarSlidingDomeGeo(4.12, 2.46, 32, 12)),
    dome27InnerMat,
    domeCount
  );
  const domeBaseFriezeInst = new THREE.InstancedMesh(
    track(new THREE.CylinderGeometry(4.11, 4.11, 0.46, 36, 1, true)),
    dome27BaseFriezeMat,
    domeCount
  );
  const domeCarriageFriezeInst = new THREE.InstancedMesh(
    track(buildHollowSquareFrameGeo(4.82, 4.26, 0.46)),
    dome27CorniceMat,
    domeCount
  );
  const domeCarriageTrimInst = new THREE.InstancedMesh(
    track(buildDomeCarriageTrimGeo()),
    whiteMasonryMat,
    domeCount
  );
  const domeFinialInst = new THREE.InstancedMesh(
    track(buildDomeBudFinialGeo()),
    goldMat,
    domeCount
  );

  // Continuous parallel cream-stone carrier rail plinths + steel track caps across the 3 courtyards
  const railParts: THREE.BufferGeometry[] = [];
  const stoneRailPlinthParts: THREE.BufferGeometry[] = [];
  const railMinZ = -45.2;
  const railMaxZ = 15.2;
  const railSpanLen = railMaxZ - railMinZ;
  const railMidZ = (railMinZ + railMaxZ) * 0.5;
  const railTopY = D.roofHeight + 0.48;
  const railCenterY = D.roofHeight + 0.39;

  courtyardCenters.forEach(([cx, cz]) => {
    const cyNorthRim = cz - 15.0;
    const cySouthRim = cz + 15.0;
    const northRoofLen = cyNorthRim - railMinZ;
    const southRoofLen = railMaxZ - cySouthRim;

    for (const ix of [-1, 0, 1]) {
      const colX = cx + ix * 10;
      for (const side of [-4.48, 4.48]) {
        const railX = colX + side;

        if (northRoofLen > 0.2) {
          const nPlinth = new THREE.BoxGeometry(0.62, 0.28, northRoofLen);
          nPlinth.translate(railX, D.roofHeight + 0.30, railMinZ + northRoofLen * 0.5);
          stoneRailPlinthParts.push(nPlinth);
        }
        if (southRoofLen > 0.2) {
          const sPlinth = new THREE.BoxGeometry(0.62, 0.28, southRoofLen);
          sPlinth.translate(railX, D.roofHeight + 0.30, cySouthRim + southRoofLen * 0.5);
          stoneRailPlinthParts.push(sPlinth);
        }

        const railBeam = new THREE.BoxGeometry(0.24, 0.16, railSpanLen);
        railBeam.translate(railX, railCenterY + 0.01, railMidZ);
        railParts.push(railBeam);

        for (const endZ of [railMinZ + 0.12, railMaxZ - 0.12]) {
          const stop = new THREE.BoxGeometry(0.42, 0.30, 0.30);
          stop.translate(railX, D.roofHeight + 0.49, endZ);
          railParts.push(stop);
        }
      }
    }
  });
  const domeStoneRailsMesh = new THREE.Mesh(
    track(mergeStaticGeos(stoneRailPlinthParts)),
    whiteMasonryMat
  );
  const domeRailsMesh = new THREE.Mesh(track(mergeStaticGeos(railParts)), domeRailMat);
  root.add(domeStoneRailsMesh, domeRailsMesh);

  const applySlidingDomesPosition = (openFactor: number) => {
    const t = THREE.MathUtils.clamp(openFactor, 0, 1);
    for (let idx = 0; idx < NABAWI_27_DOMES_COORDS.length; idx++) {
      const dm = NABAWI_27_DOMES_COORDS[idx];
      const localIdx = idx % 9;
      const iz = (localIdx % 3) - 1;

      let shiftZ = 0;
      if (dm.courtyardIdx === 1) {
        if (iz === -1) shiftZ = -10.0 * t;
        else shiftZ = 20.0 * t;
      } else {
        if (iz === 1) shiftZ = 10.0 * t;
        else shiftZ = -20.0 * t;
      }

      const px = dm.x;
      const pz = dm.z + shiftZ;

      _dummy.position.set(px, railTopY, pz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      domeCarriageTrimInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(px, railTopY + 0.34, pz);
      _dummy.updateMatrix();
      domeCarriageFriezeInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(px, railTopY + 0.85, pz);
      _dummy.updateMatrix();
      domeBaseFriezeInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(px, railTopY + 1.04, pz);
      _dummy.updateMatrix();
      domeOuterInst.setMatrixAt(idx, _dummy.matrix);
      domeInnerInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(px, railTopY + 3.56, pz);
      _dummy.updateMatrix();
      domeFinialInst.setMatrixAt(idx, _dummy.matrix);
    }
    domeOuterInst.instanceMatrix.needsUpdate = true;
    domeInnerInst.instanceMatrix.needsUpdate = true;
    domeBaseFriezeInst.instanceMatrix.needsUpdate = true;
    domeCarriageFriezeInst.instanceMatrix.needsUpdate = true;
    domeCarriageTrimInst.instanceMatrix.needsUpdate = true;
    domeFinialInst.instanceMatrix.needsUpdate = true;
  };

  ctx.applySlidingDomesPosition = applySlidingDomesPosition;
  applySlidingDomesPosition(ctx.domesState.openFactor);
  ctx.domesState.lastApplied = ctx.domesState.openFactor;

  [
    domeOuterInst,
    domeInnerInst,
    domeBaseFriezeInst,
    domeCarriageFriezeInst,
    domeCarriageTrimInst,
    domeFinialInst,
  ].forEach((im) => {
    im.frustumCulled = false;
    im.computeBoundingSphere();
    root.add(im);
  });

  // Sleek Low-Profile Carved Walnut Mushaf Bookcases
  const mushafCoords = saudiColCoords.filter((_, i) => i % 4 === 0);
  if (mushafCoords.length > 0) {
    const shelfYs = [0.08, 0.49];
    const topShelfY = 0.90;
    const bayCentersX = [-0.155, 0.155];

    const buildMushafCabinetGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      const basePlinth = new THREE.BoxGeometry(0.70, 0.06, 0.28);
      basePlinth.translate(0, 0.03, 0);
      parts.push(basePlinth);

      const back = new THREE.BoxGeometry(0.64, 0.86, 0.028);
      back.translate(0, 0.49, -0.115);
      parts.push(back);

      for (const sx of [-0.31, 0.31]) {
        const stile = new THREE.BoxGeometry(0.048, 0.88, 0.25);
        stile.translate(sx, 0.50, 0);
        parts.push(stile);

        const pilaster = new THREE.BoxGeometry(0.032, 0.88, 0.024);
        pilaster.translate(sx, 0.50, 0.125);
        parts.push(pilaster);
      }

      for (const sy of [...shelfYs, topShelfY]) {
        const shelf = new THREE.BoxGeometry(0.60, 0.032, 0.245);
        shelf.translate(0, sy, 0);
        parts.push(shelf);
      }

      for (const bayBaseY of [0.285, 0.695]) {
        const divider = new THREE.BoxGeometry(0.028, 0.38, 0.22);
        divider.translate(0, bayBaseY, 0.006);
        parts.push(divider);
      }

      const lowerCornice = new THREE.BoxGeometry(0.68, 0.045, 0.275);
      lowerCornice.translate(0, 0.935, 0);
      parts.push(lowerCornice);

      const upperCornice = new THREE.BoxGeometry(0.70, 0.04, 0.29);
      upperCornice.translate(0, 0.978, 0);
      parts.push(upperCornice);

      const crest = new THREE.BoxGeometry(0.38, 0.082, 0.058);
      crest.translate(0, 1.039, 0.08);
      parts.push(crest);

      const crestApex = new THREE.BoxGeometry(0.18, 0.02, 0.05);
      crestApex.translate(0, 1.09, 0.08);
      parts.push(crestApex);

      return mergeStaticGeos(parts);
    };

    const buildMushafBrassGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const sy of [...shelfYs, topShelfY]) {
        const trim = new THREE.BoxGeometry(0.59, 0.012, 0.010);
        trim.translate(0, sy, 0.124);
        parts.push(trim);
      }
      const plaque = new THREE.BoxGeometry(0.28, 0.048, 0.014);
      plaque.translate(0, 1.038, 0.112);
      parts.push(plaque);

      const baseBand = new THREE.BoxGeometry(0.66, 0.012, 0.010);
      baseBand.translate(0, 0.04, 0.142);
      parts.push(baseBand);

      return mergeStaticGeos(parts);
    };

    const buildMushafBooksParts = (): { covers: THREE.BufferGeometry; pages: THREE.BufferGeometry } => {
      const coverParts: THREE.BufferGeometry[] = [];
      const pageParts: THREE.BufferGeometry[] = [];
      const slotOrder = [0, 1, 4, 5, 0, 2, 3, 1];

      shelfYs.forEach((sy, sIdx) => {
        const shelfTopY = sy + 0.016;
        bayCentersX.forEach((bayCx, bIdx) => {
          const booksInBay = 4;
          for (let k = 0; k < booksInBay; k++) {
            const globalIdx = sIdx * 8 + bIdx * booksInBay + k;
            const hash = Math.abs(Math.sin(globalIdx * 12.9898 + 4.1414) * 43758.5453) % 1;
            const hash2 = Math.abs(Math.sin(globalIdx * 78.233 + 1.732) * 29431.117) % 1;

            const bw = 0.050 + hash * 0.005;
            const bh = 0.258 + hash2 * 0.022;
            const bd = 0.178 + hash * 0.014;

            const xOffset = (k - (booksInBay - 1) * 0.5) * 0.062;
            const bx = bayCx + xOffset;
            const bz = 0.014;

            const slot = slotOrder[globalIdx % slotOrder.length];
            const uMin = slot / 6 + 0.008;
            const uMax = (slot + 1) / 6 - 0.008;

            const coverGeo = new THREE.BoxGeometry(bw, bh, bd);
            const uv = coverGeo.attributes.uv;
            for (let i = 0; i < uv.count; i++) {
              uv.setX(i, uMin + uv.getX(i) * (uMax - uMin));
            }
            uv.needsUpdate = true;

            coverGeo.translate(0, bh * 0.5, 0);
            coverGeo.translate(bx, shelfTopY, bz);
            coverParts.push(coverGeo);

            const pageGeo = new THREE.BoxGeometry(bw * 0.78, bh * 0.96, bd * 0.90);
            pageGeo.translate(0, bh * 0.5 + 0.006, -0.006);
            pageGeo.translate(bx, shelfTopY, bz);
            pageParts.push(pageGeo);
          }
        });
      });

      return {
        covers: mergeStaticGeos(coverParts),
        pages: mergeStaticGeos(pageParts),
      };
    };

    const mushafBooksParts = buildMushafBooksParts();
    const mushafFrameInst = new THREE.InstancedMesh(
      track(buildMushafCabinetGeo()),
      mushafWoodMat,
      mushafCoords.length
    );
    const mushafBrassInst = new THREE.InstancedMesh(
      track(buildMushafBrassGeo()),
      goldMat,
      mushafCoords.length
    );
    const mushafBookInst = new THREE.InstancedMesh(
      track(mushafBooksParts.covers),
      mushafBooksMat,
      mushafCoords.length
    );
    const mushafPagesInst = new THREE.InstancedMesh(
      track(mushafBooksParts.pages),
      mushafPagesMat,
      mushafCoords.length
    );

    mushafCoords.forEach(([cx, cz], idx) => {
      _dummy.position.set(cx + 0.86, D.floorY, cz + 0.86);
      _dummy.rotation.set(0, Math.PI / 4, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      mushafFrameInst.setMatrixAt(idx, _dummy.matrix);
      mushafBrassInst.setMatrixAt(idx, _dummy.matrix);
      mushafBookInst.setMatrixAt(idx, _dummy.matrix);
      mushafPagesInst.setMatrixAt(idx, _dummy.matrix);
      circleCols.push({ x: cx + 0.86, z: cz + 0.86, r: 0.45 });
    });

    [mushafFrameInst, mushafBrassInst, mushafBookInst, mushafPagesInst].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
    occluderMeshes.push(mushafFrameInst);
  }

  // Chilled Zamzam Containers distributed evenly along prayer corridors
  const zamzamStations: Array<[number, number]> = [];
  for (let zx = -60; zx <= 60; zx += 20) {
    for (let zz = -45; zz <= 5; zz += 25) {
      if (!isInsideNabawiFootprint(zx + 3.2, zz, -3.5)) continue;
      if (isInInternalCourtyard(zx, zz, -1)) continue;
      zamzamStations.push([zx + 3.2, zz]);
    }
  }
  const zamzamRackInst = new THREE.InstancedMesh(
    track(new THREE.BoxGeometry(2.1, 0.55, 0.65)),
    chromeMat,
    zamzamStations.length
  );
  const zamzamDrumInst = new THREE.InstancedMesh(
    track(new THREE.CylinderGeometry(0.24, 0.24, 0.78, 12)),
    track(new THREE.MeshStandardMaterial({ color: 0xe2d5c1, roughness: 0.3 })),
    zamzamStations.length * 3
  );
  zamzamStations.forEach(([zx, zz], idx) => {
    _dummy.position.set(zx, D.floorY + 0.28, zz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    zamzamRackInst.setMatrixAt(idx, _dummy.matrix);

    for (let k = -1; k <= 1; k++) {
      _dummy.position.set(zx + k * 0.62, D.floorY + 0.92, zz);
      _dummy.updateMatrix();
      zamzamDrumInst.setMatrixAt(idx * 3 + (k + 1), _dummy.matrix);
    }

    wallAabbs.push({
      minX: zx - 1.2,
      maxX: zx + 1.2,
      minZ: zz - 0.5,
      maxZ: zz + 0.5,
    });
  });
  zamzamRackInst.instanceMatrix.needsUpdate = true;
  zamzamDrumInst.instanceMatrix.needsUpdate = true;
  zamzamRackInst.computeBoundingSphere();
  zamzamDrumInst.computeBoundingSphere();
  root.add(zamzamRackInst, zamzamDrumInst);
}
