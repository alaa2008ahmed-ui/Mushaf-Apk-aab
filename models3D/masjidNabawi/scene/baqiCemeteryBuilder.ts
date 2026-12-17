import * as THREE from 'three';
import {
  createBaqiArchedGrilleTexture,
  createBaqiAvenuePavingTexture,
  createBaqiGateSignTexture,
  createBaqiSandTexture,
  createBaqiStoneWalkwayTexture,
} from '../masjidNabawi3DTextures';
import { BAQI_BOUNDS, type NabawiSceneContext } from './typesAndContext';

export function buildBaqiCemetery(ctx: NabawiSceneContext): void {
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
    mats: { goldMat, whiteSteelMat, palmTrunkMat, palmFrondMat },
  } = ctx;

  // =========================================================================
  // STAGE 2B: BAQI' AL-GHARQAD (بقيع الغرقد) SOUTHEASTERN HISTORIC CEMETERY
  // Positioned directly opposite Bab al-Baqi (#41) & Green Dome behind East Piazza
  // =========================================================================
  const {
    minX: baqiMinX,
    maxX: baqiMaxX,
    minZ: baqiMinZ,
    maxZ: baqiMaxZ,
    gateZ: baqiGateZ, // Strictly aligned with Plaza Gate #365 (52.0) & Bab al-Baqi' (#41, 51.4)
    gateHalfW: baqiGateHalfW, // 10.0m clear open entrance portal
    wallH: baqiWallH,
  } = BAQI_BOUNDS;
  const baqiW = baqiMaxX - baqiMinX; // 136m
  const baqiD = baqiMaxZ - baqiMinZ; // 138m
  const baqiCenterX = (baqiMinX + baqiMaxX) * 0.5;
  const baqiCenterZ = (baqiMinZ + baqiMaxZ) * 0.5;

  const baqiGroup = new THREE.Group();
  baqiGroup.name = 'baqiAlGharqad';
  root.add(baqiGroup);

  const baqiWallStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xeee6d7,
      roughness: 0.44,
      metalness: 0.04,
    })
  );
  const baqiWallPlinthMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9ccb6,
      roughness: 0.52,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const baqiWallGrilleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createBaqiArchedGrilleTexture(maxAniso)),
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.38,
      metalness: 0.46,
    })
  );
  const baqiCanopyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf7f5ef,
      roughness: 0.48,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const baqiSignMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createBaqiGateSignTexture(maxAniso)),
      roughness: 0.34,
      metalness: 0.16,
      emissive: 0x0b3a22,
      emissiveIntensity: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const baqiAvenueMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createBaqiAvenuePavingTexture(4, 26, maxAniso)),
      roughness: 0.56,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const baqiSandMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createBaqiSandTexture(22, 22, maxAniso)),
      roughness: 0.94,
      metalness: 0.01,
    })
  );
  const baqiWalkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createBaqiStoneWalkwayTexture(1, 10, maxAniso)),
      roughness: 0.58,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const baqiGraveMoundMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.01,
    })
  );
  const baqiGravePebbleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7c7061,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const baqiShrubMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4f6b3a,
      roughness: 0.82,
      metalness: 0.02,
    })
  );

  ctx.registerEnvCompensatedMat({ mat: baqiWallStoneMat, baseMetalness: 0.04, baseRoughness: 0.44, baseEmissiveHex: 0x000000 });
  ctx.registerEnvCompensatedMat({ mat: baqiWallPlinthMat, baseMetalness: 0.04, baseRoughness: 0.52, baseEmissiveHex: 0x000000 });
  ctx.registerEnvCompensatedMat({
    mat: baqiWallGrilleMat,
    baseMetalness: 0.46,
    baseRoughness: 0.38,
    baseEmissiveHex: 0x000000,
    noEnvEmissiveHex: 0x061f10,
  });
  ctx.registerEnvCompensatedMat({ mat: baqiCanopyMat, baseMetalness: 0.04, baseRoughness: 0.48, baseEmissiveHex: 0x2e2a23 });
  ctx.registerEnvCompensatedMat({ mat: baqiSignMat, baseMetalness: 0.16, baseRoughness: 0.34, baseEmissiveHex: 0x0b3a22 });

  ctx.lightingSyncedCallbacks.push((preset, noEnv) => {
    if (preset === 'day') {
      baqiSignMat.emissiveIntensity = noEnv ? 0.30 : 0.18;
      baqiCanopyMat.emissiveIntensity = noEnv ? 0.12 : 0.04;
    } else if (preset === 'sunset') {
      baqiSignMat.emissiveIntensity = noEnv ? 0.68 : 0.58;
      baqiCanopyMat.emissiveIntensity = noEnv ? 0.20 : 0.12;
    } else {
      baqiSignMat.emissiveIntensity = noEnv ? 1.0 : 0.90;
      baqiCanopyMat.emissiveIntensity = noEnv ? 0.24 : 0.16;
    }
  });

  // 1. Wide Exterior White/Grey Paved Boulevard separating East Plaza (x=170.0) and Baqi' West Wall (x=188.0)
  const avenueMinX = D.plazaHalfW - 0.05; // 169.95 (tucks 5cm beneath plazaMesh top 0.09 at y = -0.02)
  const avenueMaxX = baqiMinX - 0.02; // 187.98 (terminates strictly before Baqi' threshold & sand floor)
  const avenueMinZ = -18.0;
  const avenueMaxZ = D.fenceSouthZ + 1.5; // 136.7
  const avenueW = avenueMaxX - avenueMinX;
  const avenueD = avenueMaxZ - avenueMinZ;
  const baqiAvenueMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(avenueW, 0.12, avenueD)),
    baqiAvenueMat
  );
  baqiAvenueMesh.position.set((avenueMinX + avenueMaxX) * 0.5, -0.08, (avenueMinZ + avenueMaxZ) * 0.5); // top y = -0.02
  baqiGroup.add(baqiAvenueMesh);
  occluderMeshes.push(baqiAvenueMesh);

  // Axial travertine-bordered approach walkway linking Plaza Gate #365 granite apron (173.02) strictly up to Baqi' Gate threshold (187.98)
  const axialStartX = 173.02;
  const axialEndX = baqiMinX - 0.02;
  const axialApronGeo = track(new THREE.BoxGeometry(axialEndX - axialStartX, 0.08, 10.6));
  const axialApronMesh = new THREE.Mesh(axialApronGeo, baqiWalkMat);
  axialApronMesh.position.set((axialStartX + axialEndX) * 0.5, -0.035, baqiGateZ); // top y = +0.005 (zero overlap inside Baqi')
  baqiGroup.add(axialApronMesh);

  // 2. Perimeter Wall (~4.5m high, light beige-off-white marble/stone, instanced arched bays with dark-green metal grilles & brass frames)
  const bayW = 5.0;
  const bayWallDepth = 0.58;
  const archHalfW = 1.52;
  const archSpringY = 2.74;
  const archApexY = 3.72;
  const sillY = 1.36;

  // Modular Wall Stone Bay Geometry (centered at origin along X: -2.5..+2.5, bottom at y=0, top at y=4.5)
  const buildBaqiBayStoneParts = (): { stoneGeo: THREE.BufferGeometry; plinthGeo: THREE.BufferGeometry } => {
    const stoneParts: THREE.BufferGeometry[] = [];
    const plinthParts: THREE.BufferGeometry[] = [];

    // Lower solid dado & plinth (trimmed -0.02m so adjacent instanced bays never overlap coplanarly)
    const plinth = new THREE.BoxGeometry(bayW - 0.02, 0.34, bayWallDepth + 0.14);
    plinth.translate(0, 0.17, 0);
    plinthParts.push(plinth);

    const dado = new THREE.BoxGeometry(bayW - 0.015, sillY - 0.34, bayWallDepth);
    dado.translate(0, 0.34 + (sillY - 0.34) * 0.5, 0);
    stoneParts.push(dado);

    const sillLip = new THREE.BoxGeometry(bayW - 0.02, 0.10, bayWallDepth + 0.10);
    sillLip.translate(0, sillY - 0.05, 0);
    plinthParts.push(sillLip);

    // Side structural pilasters (x = +-2.02..2.50)
    for (const sx of [-1, 1]) {
      const pier = new THREE.BoxGeometry(0.98, baqiWallH - 0.22 - sillY, bayWallDepth + 0.06);
      pier.translate(sx * (bayW * 0.5 - 0.49), sillY + (baqiWallH - 0.22 - sillY) * 0.5, 0);
      stoneParts.push(pier);
    }

    // Upper Arched Spandrel Wall with true Arched Opening Cutout
    const hw = bayW * 0.5;
    const spShape = new THREE.Shape();
    spShape.moveTo(-hw, sillY);
    spShape.lineTo(-archHalfW, sillY);
    spShape.lineTo(-archHalfW, archSpringY);
    spShape.quadraticCurveTo(-archHalfW * 0.84, archSpringY + (archApexY - archSpringY) * 0.68, 0, archApexY);
    spShape.quadraticCurveTo(archHalfW * 0.84, archSpringY + (archApexY - archSpringY) * 0.68, archHalfW, archSpringY);
    spShape.lineTo(archHalfW, sillY);
    spShape.lineTo(hw, sillY);
    spShape.lineTo(hw, baqiWallH - 0.22);
    spShape.lineTo(-hw, baqiWallH - 0.22);
    spShape.closePath();

    const spGeo = new THREE.ExtrudeGeometry(spShape, {
      depth: bayWallDepth - 0.08,
      bevelEnabled: false,
      curveSegments: 10,
    });
    spGeo.translate(0, 0, -(bayWallDepth - 0.08) * 0.5);
    stoneParts.push(spGeo);

    // Molded coping cornice along wall crown (y = 4.28..4.52, trimmed to prevent inter-bay coplanar flicker)
    const cornice = new THREE.BoxGeometry(bayW - 0.02, 0.24, bayWallDepth + 0.18);
    cornice.translate(0, baqiWallH - 0.10, 0);
    plinthParts.push(cornice);

    return {
      stoneGeo: mergeStaticGeos(stoneParts),
      plinthGeo: mergeStaticGeos(plinthParts),
    };
  };

  // Arched Grille Window Shape Geometry (fits inside bay arch cutout with UV 0..1)
  const buildBaqiGrilleGeo = (): THREE.BufferGeometry => {
    const sh = new THREE.Shape();
    sh.moveTo(-archHalfW, sillY);
    sh.lineTo(archHalfW, sillY);
    sh.lineTo(archHalfW, archSpringY);
    sh.quadraticCurveTo(archHalfW * 0.84, archSpringY + (archApexY - archSpringY) * 0.68, 0, archApexY);
    sh.quadraticCurveTo(-archHalfW * 0.84, archSpringY + (archApexY - archSpringY) * 0.68, -archHalfW, archSpringY);
    sh.closePath();

    const geo = new THREE.ShapeGeometry(sh, 10);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const totalH = archApexY - sillY;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + archHalfW) / (archHalfW * 2), (pos.getY(i) - sillY) / totalH);
    }
    uv.needsUpdate = true;
    return geo;
  };

  // Simple Gilded Brass Arch Molding & Sill Trim Geometry per bay
  const buildBaqiBrassFrameGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const rimW = 0.08;
    const sh = new THREE.Shape();
    sh.moveTo(-archHalfW - rimW, archSpringY);
    sh.quadraticCurveTo(-(archHalfW + rimW) * 0.84, archSpringY + (archApexY - archSpringY + rimW) * 0.68, 0, archApexY + rimW);
    sh.quadraticCurveTo((archHalfW + rimW) * 0.84, archSpringY + (archApexY - archSpringY + rimW) * 0.68, archHalfW + rimW, archSpringY);
    sh.lineTo(archHalfW, archSpringY);
    sh.quadraticCurveTo(archHalfW * 0.84, archSpringY + (archApexY - archSpringY) * 0.68, 0, archApexY);
    sh.quadraticCurveTo(-archHalfW * 0.84, archSpringY + (archApexY - archSpringY) * 0.68, -archHalfW, archSpringY);
    sh.closePath();

    const archRim = new THREE.ExtrudeGeometry(sh, {
      depth: bayWallDepth + 0.04,
      bevelEnabled: false,
      curveSegments: 10,
    });
    archRim.translate(0, 0, -(bayWallDepth + 0.04) * 0.5);
    parts.push(archRim);

    const sillBrass = new THREE.BoxGeometry(archHalfW * 2 + 0.12, 0.06, bayWallDepth + 0.06);
    sillBrass.translate(0, sillY + 0.03, 0);
    parts.push(sillBrass);

    return mergeStaticGeos(parts);
  };

  const baqiBayTransforms: Array<{ x: number; z: number; rotY: number; scaleX: number }> = [];
  const pushBaqiWallRun = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    rotY: number
  ) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const count = Math.max(1, Math.round(len / bayW));
    const step = len / count;
    const scaleX = step / bayW;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      baqiBayTransforms.push({
        x: THREE.MathUtils.lerp(x1, x2, t),
        z: THREE.MathUtils.lerp(z1, z2, t),
        rotY,
        scaleX,
      });
    }
  };

  // Corner piers sit at the 4 corners (+-0.8m inset for neat wall-bay joints)
  const cornerInset = 0.8;
  // North wall (z = baqiMinZ)
  pushBaqiWallRun(baqiMinX + cornerInset, baqiMinZ, baqiMaxX - cornerInset, baqiMinZ, 0);
  // South wall (z = baqiMaxZ)
  pushBaqiWallRun(baqiMinX + cornerInset, baqiMaxZ, baqiMaxX - cornerInset, baqiMaxZ, Math.PI);
  // East wall (x = baqiMaxX)
  pushBaqiWallRun(baqiMaxX, baqiMinZ + cornerInset, baqiMaxX, baqiMaxZ - cornerInset, Math.PI / 2);
  // West wall North & South segments stop 0.05m clear of gate pylon bases (±6.79m) to eliminate coplanar overlap
  pushBaqiWallRun(baqiMinX, baqiMinZ + cornerInset, baqiMinX, baqiGateZ - 6.84, -Math.PI / 2);
  pushBaqiWallRun(baqiMinX, baqiGateZ + 6.84, baqiMinX, baqiMaxZ - cornerInset, -Math.PI / 2);

  const bayGeoParts = buildBaqiBayStoneParts();
  const baqiBayStoneInst = new THREE.InstancedMesh(track(bayGeoParts.stoneGeo), baqiWallStoneMat, baqiBayTransforms.length);
  const baqiBayPlinthInst = new THREE.InstancedMesh(track(bayGeoParts.plinthGeo), baqiWallPlinthMat, baqiBayTransforms.length);
  const baqiBayGrilleInst = new THREE.InstancedMesh(track(buildBaqiGrilleGeo()), baqiWallGrilleMat, baqiBayTransforms.length);
  const baqiBayBrassInst = new THREE.InstancedMesh(track(buildBaqiBrassFrameGeo()), goldMat, baqiBayTransforms.length);

  baqiBayTransforms.forEach((b, idx) => {
    // +0.025m lift above baqiSandGround (top y = 0.00) to prevent ground-base Z-fighting
    _dummy.position.set(b.x, 0.025, b.z);
    _dummy.rotation.set(0, b.rotY, 0);
    _dummy.scale.set(b.scaleX, 1, 1);
    _dummy.updateMatrix();
    baqiBayStoneInst.setMatrixAt(idx, _dummy.matrix);
    baqiBayPlinthInst.setMatrixAt(idx, _dummy.matrix);
    baqiBayGrilleInst.setMatrixAt(idx, _dummy.matrix);
    baqiBayBrassInst.setMatrixAt(idx, _dummy.matrix);
  });
  [baqiBayStoneInst, baqiBayPlinthInst, baqiBayGrilleInst, baqiBayBrassInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    baqiGroup.add(im);
  });
  occluderMeshes.push(baqiBayStoneInst);

  // 4 Corner Anchor Piers + Collision AABBs for Baqi' Perimeter Walls
  const baqiCorners: Array<[number, number]> = [
    [baqiMinX, baqiMinZ],
    [baqiMaxX, baqiMinZ],
    [baqiMaxX, baqiMaxZ],
    [baqiMinX, baqiMaxZ],
  ];
  const baqiCornerStoneParts: THREE.BufferGeometry[] = [];
  const baqiCornerPlinthParts: THREE.BufferGeometry[] = [];
  for (const [cx, cz] of baqiCorners) {
    const pBase = new THREE.BoxGeometry(1.76, 0.42, 1.76);
    pBase.translate(cx, 0.235, cz);
    baqiCornerPlinthParts.push(pBase);

    const pBody = new THREE.BoxGeometry(1.56, baqiWallH + 0.16, 1.56);
    pBody.translate(cx, 0.025 + (baqiWallH + 0.16) * 0.5, cz);
    baqiCornerStoneParts.push(pBody);

    const pCap = new THREE.BoxGeometry(1.76, 0.24, 1.76);
    pCap.translate(cx, baqiWallH + 0.305, cz);
    baqiCornerPlinthParts.push(pCap);
  }
  const baqiCornersMesh = new THREE.Mesh(track(mergeStaticGeos(baqiCornerStoneParts)), baqiWallStoneMat);
  baqiGroup.add(
    baqiCornersMesh,
    new THREE.Mesh(track(mergeStaticGeos(baqiCornerPlinthParts)), baqiWallPlinthMat)
  );
  occluderMeshes.push(baqiCornersMesh);

  // Solid Wall Collision AABBs (Main West Entrance Gate z: 47.0..57.0 remains completely open!)
  wallAabbs.push(
    { minX: baqiMinX - 0.6, maxX: baqiMaxX + 0.6, minZ: baqiMinZ - 0.6, maxZ: baqiMinZ + 0.6 }, // North wall
    { minX: baqiMinX - 0.6, maxX: baqiMaxX + 0.6, minZ: baqiMaxZ - 0.6, maxZ: baqiMaxZ + 0.6 }, // South wall
    { minX: baqiMaxX - 0.6, maxX: baqiMaxX + 0.6, minZ: baqiMinZ - 0.6, maxZ: baqiMaxZ + 0.6 }, // East wall
    { minX: baqiMinX - 0.6, maxX: baqiMinX + 0.6, minZ: baqiMinZ - 0.6, maxZ: baqiGateZ - baqiGateHalfW }, // West North
    { minX: baqiMinX - 0.6, maxX: baqiMinX + 0.6, minZ: baqiGateZ + baqiGateHalfW, maxZ: baqiMaxZ + 0.6 } // West South
  );

  // 3. Baqi' Main West Entrance Gate ("بقيع الغرقد") at [188.0, 0, 52.0] facing West toward Bab al-Baqi'
  const baqiGateGroup = new THREE.Group();
  baqiGateGroup.position.set(baqiMinX, 0, baqiGateZ);
  baqiGroup.add(baqiGateGroup);

  const gatePylonH = 5.4;
  const gatePylonW = 1.65;
  const gatePylonD = 1.75;
  for (const sideZ of [-1, 1]) {
    const pz = sideZ * (baqiGateHalfW + gatePylonW * 0.5);
    const pylonBase = new THREE.Mesh(
      track(new THREE.BoxGeometry(gatePylonD + 0.28, 0.45, gatePylonW + 0.28)),
      baqiWallPlinthMat
    );
    pylonBase.position.set(0, 0.225, pz);

    const pylonShaft = new THREE.Mesh(
      track(new THREE.BoxGeometry(gatePylonD, gatePylonH - 0.45, gatePylonW)),
      baqiWallStoneMat
    );
    pylonShaft.position.set(0, 0.45 + (gatePylonH - 0.45) * 0.5, pz);
    occluderMeshes.push(pylonShaft);

    // Recessed shadow-gap stone reveal bridging the 5cm architectural separation between wall end and gate pylon
    const shadowJoint = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.34, 4.30, 0.14)),
      baqiWallStoneMat
    );
    shadowJoint.position.set(0, 2.15, sideZ * 6.815);

    const pylonCap = new THREE.Mesh(
      track(new THREE.BoxGeometry(gatePylonD + 0.26, 0.26, gatePylonW + 0.26)),
      baqiWallPlinthMat
    );
    pylonCap.position.set(0, gatePylonH + 0.13, pz);

    const brassBand = new THREE.Mesh(
      track(new THREE.BoxGeometry(gatePylonD + 0.08, 0.08, gatePylonW + 0.08)),
      goldMat
    );
    brassBand.position.set(0, gatePylonH - 0.36, pz);

    baqiGateGroup.add(pylonBase, pylonShaft, shadowJoint, pylonCap, brassBand);

    // Gate pylon collision AABBs (keeping center 10m open for walking in!)
    wallAabbs.push({
      minX: baqiMinX - gatePylonD * 0.5 - 0.15,
      maxX: baqiMinX + gatePylonD * 0.5 + 0.15,
      minZ: baqiGateZ + pz - gatePylonW * 0.5 - 0.1,
      maxZ: baqiGateZ + pz + gatePylonW * 0.5 + 0.1,
    });
  }

  // Overhead Marble Portal Header Beam & Green Signboard ("بقيع الغرقد") with strict 0.03-0.05m layered geometric separation
  const portalBeam = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.40, 1.12, baqiGateHalfW * 2 - 0.04)),
    baqiWallStoneMat
  );
  portalBeam.position.set(0, 4.52, 0);
  occluderMeshes.push(portalBeam);
  baqiGateGroup.add(portalBeam);

  const portalGoldTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.48, 0.08, baqiGateHalfW * 2 - 0.02)),
    goldMat
  );
  portalGoldTrim.position.set(0, 3.92, 0);
  baqiGateGroup.add(portalGoldTrim);

  // Exterior (-X facing Bab al-Baqi') & Interior (+X) Green Signboards reading "بقيع الغرقد" (+0.04m proud of bezel, +0.12m proud of beam)
  const baqiSignBezel = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.56, 1.04, 6.2)),
    goldMat
  );
  baqiSignBezel.position.set(0, 4.52, 0);
  baqiGateGroup.add(baqiSignBezel);

  const baqiExtSign = new THREE.Mesh(
    track(new THREE.PlaneGeometry(5.96, 0.96)),
    baqiSignMat
  );
  baqiExtSign.position.set(-0.82, 4.52, 0);
  baqiExtSign.rotation.y = -Math.PI / 2;

  const baqiIntSign = new THREE.Mesh(
    track(new THREE.PlaneGeometry(5.96, 0.96)),
    baqiSignMat
  );
  baqiIntSign.position.set(0.82, 4.52, 0);
  baqiIntSign.rotation.y = Math.PI / 2;
  baqiGateGroup.add(baqiExtSign, baqiIntSign);

  // Light Crisp White Architectural Entrance Canopy over Baqi' Gate
  const buildBaqiCanopyGeo = (): THREE.BufferGeometry => {
    const cW = 4.6; // X depth across portal
    const cD = 12.2; // Z width covering gate & pylons
    const geo = new THREE.PlaneGeometry(cW, cD, 10, 12);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const nx = Math.abs(vx) / (cW * 0.5);
      const nz = Math.abs(vz) / (cD * 0.5);
      const blend = Math.max(nx, nz) * 0.65 + Math.min(1, Math.hypot(nx, nz) / Math.SQRT2) * 0.35;
      const yOff = 5.22 + 0.72 * Math.pow(Math.max(0, 1 - blend), 0.82);
      pos.setY(i, yOff);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const baqiCanopy = new THREE.Mesh(track(buildBaqiCanopyGeo()), baqiCanopyMat);
  baqiGateGroup.add(baqiCanopy);

  // Slender white canopy support struts + subtle finial spire
  const canopyStrutParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1.85, 1.85]) {
    for (const sz of [-5.2, 5.2]) {
      const strut = new THREE.CylinderGeometry(0.055, 0.065, 0.52, 8);
      strut.rotateZ(sx > 0 ? -0.45 : 0.45);
      strut.translate(sx * 0.72, 5.05, sz);
      canopyStrutParts.push(strut);
    }
  }
  baqiGateGroup.add(new THREE.Mesh(track(mergeStaticGeos(canopyStrutParts)), whiteSteelMat));

  const canopyFinial = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 10, 8)), goldMat);
  canopyFinial.position.set(0, 6.06, 0);
  baqiGateGroup.add(canopyFinial);

  // 4. Baqi' Interior Ground, Geometric Light-Stone Walkways & Plot Grid
  const baqiSandGround = new THREE.Mesh(
    track(new THREE.BoxGeometry(baqiW - 0.5, 0.04, baqiD - 0.5)),
    baqiSandMat
  );
  baqiSandGround.position.set(baqiCenterX, -0.02, baqiCenterZ); // top at y = 0.00
  baqiGroup.add(baqiSandGround);
  occluderMeshes.push(baqiSandGround);

  const baqiWalkGeos: THREE.BufferGeometry[] = [];
  const baqiCurbGeos: THREE.BufferGeometry[] = [];
  const BAQI_WALK_Y = 0.03; // Explicitly +0.03m above baqiSandGround top (0.00)
  const addBaqiWalkway = (x0: number, z0: number, x1: number, z1: number, width: number) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.4) return;
    const g = new THREE.PlaneGeometry(width, len);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setY(i, uv.getY(i) * (len / 10));
    }
    uv.needsUpdate = true;
    g.rotateX(-Math.PI / 2);
    g.rotateY(Math.atan2(dx, dz));
    g.translate((x0 + x1) * 0.5, BAQI_WALK_Y, (z0 + z1) * 0.5);
    baqiWalkGeos.push(g);
  };

  // N–S Walkways dividing into 4 neat East–West columns of plots (continuous north-to-south)
  const baqiNsCols = [
    { x: 191.2, w: 3.4 }, // [189.5..192.9]
    { x: 223.5, w: 3.2 }, // [221.9..225.1]
    { x: 255.0, w: 3.2 }, // [253.4..256.6]
    { x: 286.5, w: 3.2 }, // [284.9..288.1]
    { x: 316.6, w: 3.2 }, // [315.0..318.2]
  ];
  for (const col of baqiNsCols) {
    addBaqiWalkway(col.x, baqiMinZ + 2.1, col.x, baqiMaxZ - 2.1, col.w);
  }

  // Disjoint E–W Walkways strictly filling gaps between N–S columns (zero crossing coplanar overlap!)
  // & main gate boulevard terminates cleanly AT baqiMinX (188.0) threshold (zero overlap onto exterior plaza/avenue)
  addBaqiWalkway(baqiMinX, baqiGateZ, 189.5, baqiGateZ, 5.8);
  const ewGapRanges: Array<[number, number]> = [
    [192.9, 221.9],
    [225.1, 253.4],
    [256.6, 284.9],
    [288.1, 315.0],
  ];
  const ewRows: Array<{ z: number; w: number }> = [
    { z: -6.4, w: 3.0 },
    { z: 22.0, w: 3.2 },
    { z: baqiGateZ, w: 5.8 },
    { z: 88.0, w: 3.2 },
    { z: 124.4, w: 3.0 },
  ];
  for (const row of ewRows) {
    for (const [gx0, gx1] of ewGapRanges) {
      addBaqiWalkway(gx0, row.z, gx1, row.z, row.w);
    }
  }
  baqiGroup.add(new THREE.Mesh(track(mergeStaticGeos(baqiWalkGeos)), baqiWalkMat));

  // Regular Geometric Rectangular Cemetery Plots (16 plots = 4 E–W cols x 4 N–S rows)
  const plotXRanges: Array<[number, number]> = [
    [193.0, 221.8],
    [225.2, 253.3],
    [256.7, 284.8],
    [288.2, 314.9],
  ];
  const plotZRanges: Array<[number, number]> = [
    [-4.8, 20.3],
    [23.7, 49.0],
    [55.0, 86.3],
    [89.7, 122.8],
  ];

  // Low light-stone borders framing every rectangular plot cleanly (trimmed at corners to prevent overlap)
  for (const [px0, px1] of plotXRanges) {
    for (const [pz0, pz1] of plotZRanges) {
      const pw = px1 - px0 + 0.18;
      const pd = Math.max(0.2, pz1 - pz0 - 0.18);
      const pmx = (px0 + px1) * 0.5;
      const pmz = (pz0 + pz1) * 0.5;
      const curbN = new THREE.BoxGeometry(pw, 0.06, 0.18);
      curbN.translate(pmx, 0.03, pz0);
      const curbS = new THREE.BoxGeometry(pw, 0.06, 0.18);
      curbS.translate(pmx, 0.03, pz1);
      const curbW = new THREE.BoxGeometry(0.18, 0.06, pd);
      curbW.translate(px0, 0.03, pmz);
      const curbE = new THREE.BoxGeometry(0.18, 0.06, pd);
      curbE.translate(px1, 0.03, pmz);
      baqiCurbGeos.push(curbN, curbS, curbW, curbE);
    }
  }
  baqiGroup.add(new THREE.Mesh(track(mergeStaticGeos(baqiCurbGeos)), baqiWallPlinthMat));

  // 5. Instanced Low-Mounded Musannam Graves (Strictly 15-20 cm high, zero domes or tall monuments!)
  const buildGraveMoundGeo = (): THREE.BufferGeometry => {
    // Low trapezoidal / softly rounded earthen grave ridge: 1.76m E-W (X), 0.64m N-S (Z), 0.175m tall (15-20cm)
    const geo = new THREE.BoxGeometry(1.76, 0.175, 0.64, 4, 2, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      const y = pos.getY(i) + 0.0875; // shift base flush to y=0
      let z = pos.getZ(i);
      const t = Math.min(1, y / 0.175);
      // Taper inward gently toward soft camel-hump crest
      x *= 1 - t * 0.18;
      z *= 1 - t * 0.34;
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const buildGraveMarkerPebblesGeo = (): THREE.BufferGeometry => {
    // Subtle uncarved low natural stone pebbles (~12cm) at head & foot, faithful to Madinah Sunnah
    const headStone = new THREE.DodecahedronGeometry(0.068, 0);
    headStone.scale(0.85, 1.05, 1.15);
    headStone.translate(-0.76, 0.075, 0);
    const footStone = new THREE.DodecahedronGeometry(0.056, 0);
    footStone.scale(0.85, 0.95, 1.05);
    footStone.translate(0.76, 0.065, 0);
    return mergeStaticGeos([headStone, footStone]);
  };

  const gravePositions: Array<{ x: number; z: number; yaw: number; scaleY: number; shadeIdx: number }> = [];
  const stepX = 2.65;
  const stepZ = 1.65;
  const plotPad = 1.45;
  let gCounter = 0;
  for (const [px0, px1] of plotXRanges) {
    for (const [pz0, pz1] of plotZRanges) {
      for (let gx = px0 + plotPad + 0.7; gx <= px1 - plotPad - 0.7; gx += stepX) {
        for (let gz = pz0 + plotPad; gz <= pz1 - plotPad; gz += stepZ) {
          const jitter = Math.sin(gCounter * 12.9898) * 0.02;
          const scaleY = 0.88 + ((gCounter * 7) % 11) * 0.026; // 0.154m..0.199m (15-20cm)
          gravePositions.push({
            x: gx,
            z: gz,
            yaw: jitter,
            scaleY,
            shadeIdx: gCounter % 4,
          });
          gCounter++;
        }
      }
    }
  }

  if (gravePositions.length > 0) {
    const graveMoundInst = new THREE.InstancedMesh(
      track(buildGraveMoundGeo()),
      baqiGraveMoundMat,
      gravePositions.length
    );
    const gravePebbleInst = new THREE.InstancedMesh(
      track(buildGraveMarkerPebblesGeo()),
      baqiGravePebbleMat,
      gravePositions.length
    );
    const graveTints = [
      new THREE.Color(0xd2bc97),
      new THREE.Color(0xcab28b),
      new THREE.Color(0xd8c4a0),
      new THREE.Color(0xc2aa82),
    ];

    gravePositions.forEach((gp, idx) => {
      _dummy.position.set(gp.x, 0, gp.z);
      _dummy.rotation.set(0, gp.yaw, 0);
      _dummy.scale.set(1, gp.scaleY, 1);
      _dummy.updateMatrix();
      graveMoundInst.setMatrixAt(idx, _dummy.matrix);
      gravePebbleInst.setMatrixAt(idx, _dummy.matrix);
      graveMoundInst.setColorAt(idx, graveTints[gp.shadeIdx]);
    });
    if (graveMoundInst.instanceColor) graveMoundInst.instanceColor.needsUpdate = true;
    [graveMoundInst, gravePebbleInst].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      baqiGroup.add(im);
    });
  }

  // 6. Widely Spaced Date Palms & Desert Shrubs STRICTLY along the far Eastern Boundary Wall ONLY
  const baqiEastPalmZs = [1.5, 17.5, 34.0, 62.5, 79.0, 96.5, 114.0];
  const buildBaqiPalmTrunkGeo = (): THREE.BufferGeometry => {
    const pts = [
      new THREE.Vector2(0.30, 0.0),
      new THREE.Vector2(0.27, 0.8),
      new THREE.Vector2(0.24, 2.2),
      new THREE.Vector2(0.21, 3.8),
      new THREE.Vector2(0.19, 5.1),
      new THREE.Vector2(0.24, 5.45),
      new THREE.Vector2(0.05, 5.62),
    ];
    return new THREE.LatheGeometry(pts, 10);
  };
  const buildBaqiPalmFrondsGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const tiers = [
      { count: 8, pitch: 0.48, droop: 0.74, len: 2.50, w: 0.90, yOff: 5.42, phase: 0 },
      { count: 6, pitch: 0.86, droop: 0.45, len: 2.10, w: 0.78, yOff: 5.62, phase: 0.41 },
    ];
    for (const tier of tiers) {
      for (let k = 0; k < tier.count; k++) {
        const yaw = (k * Math.PI * 2) / tier.count + tier.phase;
        const yStagger = (k % 2) * 0.045;
        const pitchAdj = tier.pitch + (k % 2 === 0 ? 0.025 : -0.025);
        const frond = new THREE.PlaneGeometry(tier.w, tier.len, 2, 6);
        const pos = frond.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const vx = pos.getX(i);
          const vy = pos.getY(i) + tier.len * 0.5;
          const t = vy / tier.len;
          const archY = Math.sin(t * Math.PI * 0.72) * pitchAdj * 1.45 - t * t * tier.droop;
          const zOut = 0.10 + t * (tier.len - 0.10);
          const foldDrop = Math.abs(vx) * 0.22;
          pos.setXYZ(i, vx, archY - foldDrop, zOut);
        }
        frond.computeVertexNormals();
        frond.rotateY(yaw);
        frond.translate(0, tier.yOff + yStagger, 0);
        parts.push(frond);
      }
    }
    return mergeStaticGeos(parts);
  };

  const baqiPalmTrunkInst = new THREE.InstancedMesh(
    track(buildBaqiPalmTrunkGeo()),
    palmTrunkMat,
    baqiEastPalmZs.length
  );
  const baqiPalmFrondInst = new THREE.InstancedMesh(
    track(buildBaqiPalmFrondsGeo()),
    palmFrondMat,
    baqiEastPalmZs.length
  );
  const tmpBaqiPalmColor = new THREE.Color();
  baqiEastPalmZs.forEach((pz, idx) => {
    const scaleH = 0.88 + (idx % 3) * 0.08;
    _dummy.position.set(320.5, 0, pz);
    _dummy.rotation.set(0, (idx * 1.15) % (Math.PI * 2), 0);
    _dummy.scale.set(1, scaleH, 1);
    _dummy.updateMatrix();
    baqiPalmTrunkInst.setMatrixAt(idx, _dummy.matrix);
    baqiPalmFrondInst.setMatrixAt(idx, _dummy.matrix);
    tmpBaqiPalmColor.setHSL(0.26 + (idx % 2) * 0.015, 0.48, 0.90);
    baqiPalmFrondInst.setColorAt(idx, tmpBaqiPalmColor);
    circleCols.push({ x: 320.5, z: pz, r: 0.65 });
  });
  if (baqiPalmFrondInst.instanceColor) baqiPalmFrondInst.instanceColor.needsUpdate = true;
  [baqiPalmTrunkInst, baqiPalmFrondInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    baqiGroup.add(im);
  });

  // Few low desert shrubs scattered strictly along the same far-eastern boundary strip
  const buildDesertShrubGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const blobs: Array<[number, number, number, number]> = [
      [0, 0.46, 0, 0.62],
      [-0.42, 0.34, 0.24, 0.46],
      [0.44, 0.32, -0.22, 0.44],
      [0.12, 0.38, 0.40, 0.42],
    ];
    for (const [bx, by, bz, r] of blobs) {
      const b = new THREE.DodecahedronGeometry(r, 1);
      b.scale(1.1, 0.78, 1.1);
      b.translate(bx, by, bz);
      parts.push(b);
    }
    return mergeStaticGeos(parts);
  };
  const baqiShrubZs = [-4.2, 9.5, 25.8, 43.0, 58.2, 70.5, 87.5, 105.0, 121.5];
  const baqiShrubInst = new THREE.InstancedMesh(
    track(buildDesertShrubGeo()),
    baqiShrubMat,
    baqiShrubZs.length
  );
  baqiShrubZs.forEach((sz, idx) => {
    const s = 0.85 + (idx % 3) * 0.14;
    _dummy.position.set(320.2 + (idx % 2) * 0.8, 0, sz);
    _dummy.rotation.set(0, idx * 0.9, 0);
    _dummy.scale.set(s, s * 0.92, s);
    _dummy.updateMatrix();
    baqiShrubInst.setMatrixAt(idx, _dummy.matrix);
  });
  baqiShrubInst.instanceMatrix.needsUpdate = true;
  baqiShrubInst.computeBoundingSphere();
  baqiGroup.add(baqiShrubInst);
}
