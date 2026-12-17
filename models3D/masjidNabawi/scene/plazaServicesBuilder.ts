import * as THREE from 'three';
import {
  NABAWI_GATES,
  NABAWI_PLAZA_PERIMETER_GATES,
  NABAWI_UMBRELLA_COORDS,
  isInsideNabawiFootprint,
} from '../masjidNabawi3DData';
import {
  createEscalatorSignTexture,
  createEscalatorStepTexture,
  createPlazaCartLaneTexture,
  createPlazaWalkwayTexture,
} from '../masjidNabawi3DTextures';
import type { NabawiSceneContext } from './typesAndContext';

export function buildPlazaServices(ctx: NabawiSceneContext): void {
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
    fountainCoords,
    extZamzamSpots,
    mats: {
      goldMat,
      chromeMat,
      acBezelMat,
      lampGlowMat,
      whiteSteelMat,
      umbPlinthMat,
      darkGraniteMat,
      palmTrunkMat,
      palmFrondMat,
    },
  } = ctx;

  // =========================================================================
  // STAGE 2B: EXTERIOR PLAZA SERVICE & ARCHITECTURAL INFRASTRUCTURE (INSTANCED MESH)
  // (Escalator/Elevator Pavilions, Drinking Fountains, Zamzam Points, Adhan Light Poles,
  //  Eastern Pyramidal Canopies, Date-Palm Planters, Pedestrian & Elderly Cart Lanes)
  // =========================================================================
  const plazaTopY = 0.09;
  const isClearOfUmbrellas = (x: number, z: number, minReach = 8.4): boolean => {
    for (let i = 0; i < NABAWI_UMBRELLA_COORDS.length; i++) {
      const [ux, uz] = NABAWI_UMBRELLA_COORDS[i];
      if (Math.abs(x - ux) < minReach && Math.abs(z - uz) < minReach) return false;
    }
    return true;
  };
  const isClearOfPerimeterGates = (x: number, z: number, pad = 7.8): boolean => {
    for (let i = 0; i < NABAWI_PLAZA_PERIMETER_GATES.length; i++) {
      const g = NABAWI_PLAZA_PERIMETER_GATES[i];
      if (Math.hypot(x - g.x, z - g.z) < pad) return false;
    }
    return true;
  };
  const isClearOfMosqueGates = (x: number, z: number, pad = 9.2): boolean => {
    for (let i = 0; i < NABAWI_GATES.length; i++) {
      const g = NABAWI_GATES[i];
      if (Math.hypot(x - g.position[0], z - g.position[2]) < pad) return false;
    }
    return true;
  };
  const isClearOfGateCorridors = (x: number, z: number): boolean => {
    for (let i = 0; i < NABAWI_GATES.length; i++) {
      const g = NABAWI_GATES[i];
      const cos = Math.cos(g.rotY);
      const sin = Math.sin(g.rotY);
      const dx = x - g.position[0];
      const dz = z - g.position[2];
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (lz < 0 && lz > -28 && Math.abs(lx) < g.width * 0.5 + 2.0) return false;
    }
    for (let i = 0; i < NABAWI_PLAZA_PERIMETER_GATES.length; i++) {
      const pg = NABAWI_PLAZA_PERIMETER_GATES[i];
      const cos = Math.cos(pg.rotY);
      const sin = Math.sin(pg.rotY);
      const dx = x - pg.x;
      const dz = z - pg.z;
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (lz > 0 && lz < 16 && Math.abs(lx) < pg.width * 0.5 + 1.6) return false;
    }
    return true;
  };
  const isInsidePlazaBounds = (x: number, z: number, margin = 2.0): boolean =>
    Math.abs(x) <= D.plazaHalfW - margin &&
    z >= -D.plazaHalfD + D.plazaCenterZ + margin &&
    z <= D.plazaHalfD + D.plazaCenterZ - margin;

  const escIvoryMarbleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf5efe2,
      roughness: 0.25,
      metalness: 0.04,
    })
  );
  const escRoofWhiteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfcfcfc,
      roughness: 0.30,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const escPitMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x10141a,
      roughness: 0.85,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const escSignMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createEscalatorSignTexture(maxAniso)),
      roughness: 0.34,
      metalness: 0.14,
      emissive: 0x0b3a22,
      emissiveIntensity: 0.24,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const escStepMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createEscalatorStepTexture(maxAniso)),
      roughness: 0.38,
      metalness: 0.62,
    })
  );
  const escGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd8eef6,
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.44,
    })
  );
  const plazaIronPoleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e242b,
      roughness: 0.34,
      metalness: 0.76,
    })
  );
  const extZamzamBeigeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1e8d6,
      roughness: 0.30,
      metalness: 0.04,
    })
  );
  const extZamzamBlueMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3898d4,
      roughness: 0.28,
      metalness: 0.06,
    })
  );
  const coolerStandGreyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7b8490,
      roughness: 0.40,
      metalness: 0.52,
    })
  );
  const coolerLidMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd8ccb4,
      roughness: 0.34,
      metalness: 0.05,
    })
  );
  const coolerDarkTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2d343e,
      roughness: 0.38,
      metalness: 0.35,
    })
  );
  const cupDispenserMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4f6f8,
      roughness: 0.30,
      metalness: 0.06,
    })
  );
  const palmSoilMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x453222,
      roughness: 0.94,
      metalness: 0.01,
    })
  );
  const flowerGoldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe69f24,
      roughness: 0.68,
      metalness: 0.02,
    })
  );
  const flowerCrimsonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc22b3e,
      roughness: 0.68,
      metalness: 0.02,
    })
  );
  const plazaCartLaneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createPlazaCartLaneTexture(maxAniso)),
      roughness: 0.56,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const plazaWalkwayMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createPlazaWalkwayTexture(maxAniso)),
      roughness: 0.52,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  ctx.registerEnvCompensatedMat({ mat: escSignMat, baseMetalness: 0.14, baseRoughness: 0.34, baseEmissiveHex: 0x0b3a22 });
  ctx.registerEnvCompensatedMat({ mat: escStepMat, baseMetalness: 0.62, baseRoughness: 0.38, baseEmissiveHex: 0x000000 });
  ctx.registerEnvCompensatedMat({
    mat: plazaIronPoleMat,
    baseMetalness: 0.76,
    baseRoughness: 0.34,
    baseEmissiveHex: 0x000000,
    noEnvEmissiveHex: 0x161c24,
  });
  ctx.registerEnvCompensatedMat({
    mat: coolerStandGreyMat,
    baseMetalness: 0.52,
    baseRoughness: 0.40,
    baseEmissiveHex: 0x000000,
    noEnvEmissiveHex: 0x1e2228,
  });
  ctx.registerEnvCompensatedMat({ mat: coolerDarkTrimMat, baseMetalness: 0.35, baseRoughness: 0.38, baseEmissiveHex: 0x000000 });

  ctx.lightingSyncedCallbacks.push((preset, noEnv) => {
    escSignMat.emissiveIntensity =
      preset === 'day'
        ? noEnv
          ? 0.28
          : 0.16
        : preset === 'sunset'
          ? noEnv
            ? 0.65
            : 0.55
          : noEnv
            ? 0.95
            : 0.85;
  });

  // Track placed exterior footprint centers so service structures never overlap one another
  const placedPlazaProps: Array<{ x: number; z: number; r: number }> = [];
  const isClearOfPlacedProps = (x: number, z: number, minR: number): boolean => {
    for (let i = 0; i < placedPlazaProps.length; i++) {
      const p = placedPlazaProps[i];
      if (Math.hypot(x - p.x, z - p.z) < p.r + minR) return false;
    }
    return true;
  };

  // --- 1. ESCALATOR & ELEVATOR ENTRANCE KIOSKS (16 Units along North, West & East Outer Perimeters: 7.0m L x 3.5m W x 3.5m H) ---
  interface EscPavilionSpec {
    x: number;
    z: number;
    rotY: number;
  }
  const escCandidates: EscPavilionSpec[] = [
    { x: -122, z: -142.8, rotY: 0 },
    { x: -86, z: -142.8, rotY: 0 },
    { x: -51, z: -142.8, rotY: 0 },
    { x: 51, z: -142.8, rotY: 0 },
    { x: 86, z: -142.8, rotY: 0 },
    { x: 122, z: -142.8, rotY: 0 },
    { x: -165.4, z: -95, rotY: Math.PI / 2 },
    { x: -165.4, z: -63, rotY: Math.PI / 2 },
    { x: -165.4, z: -33, rotY: Math.PI / 2 },
    { x: -165.4, z: 29, rotY: Math.PI / 2 },
    { x: -165.4, z: 91, rotY: Math.PI / 2 },
    { x: 165.4, z: -95, rotY: -Math.PI / 2 },
    { x: 165.4, z: -63, rotY: -Math.PI / 2 },
    { x: 165.4, z: -33, rotY: -Math.PI / 2 },
    { x: 165.4, z: 65, rotY: -Math.PI / 2 },
    { x: 165.4, z: 93, rotY: -Math.PI / 2 },
  ];
  const escPavilions = escCandidates.filter(
    (c) =>
      isInsidePlazaBounds(c.x, c.z, 2.2) &&
      !isInsideNabawiFootprint(c.x, c.z, 8.0) &&
      isClearOfUmbrellas(c.x, c.z, 8.8) &&
      isClearOfPerimeterGates(c.x, c.z, 10.5) &&
      isClearOfMosqueGates(c.x, c.z, 12.0) &&
      isClearOfGateCorridors(c.x, c.z)
  );

  if (escPavilions.length > 0) {
    const buildEscWhiteRoofGeo = (w = 7.00, d = 3.50, eaveY = 2.72, peakY = 3.24): THREE.BufferGeometry => {
      const geo = new THREE.PlaneGeometry(w, d, 10, 8);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const hw = w * 0.5;
      const hd = d * 0.5;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const nx = Math.abs(vx) / hw;
        const nz = Math.abs(vz) / hd;
        const pyr = Math.max(nx, nz);
        const rad = Math.min(1, Math.hypot(nx, nz) / Math.SQRT2);
        const blend = pyr * 0.68 + rad * 0.32;
        const domeCurve = Math.pow(Math.max(0, 1 - blend), 0.78);
        pos.setY(i, eaveY + (peakY - eaveY) * domeCurve);
      }
      geo.computeVertexNormals();
      return geo;
    };

    const buildEscMarbleGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      const frontCurb = new THREE.BoxGeometry(7.00, 0.08, 0.56);
      frontCurb.translate(0, 0.04, 1.47);
      parts.push(frontCurb);

      const rearPlinth = new THREE.BoxGeometry(7.00, 0.08, 0.40);
      rearPlinth.translate(0, 0.04, -1.55);
      parts.push(rearPlinth);

      const leftPlinth = new THREE.BoxGeometry(0.60, 0.08, 2.54);
      leftPlinth.translate(-3.20, 0.04, -0.08);
      parts.push(leftPlinth);

      const rightElevFloor = new THREE.BoxGeometry(2.60, 0.10, 2.54);
      rightElevFloor.translate(2.20, 0.05, -0.08);
      parts.push(rightElevFloor);

      const rearWall = new THREE.BoxGeometry(6.74, 2.38, 0.20);
      rearWall.translate(0, 1.25, -1.50);
      parts.push(rearWall);

      const leftRearWall = new THREE.BoxGeometry(0.20, 2.38, 1.72);
      leftRearWall.translate(-3.27, 1.25, -0.64);
      parts.push(leftRearWall);

      const leftFrontPier = new THREE.BoxGeometry(0.22, 2.38, 0.42);
      leftFrontPier.translate(-3.27, 1.25, 1.38);
      parts.push(leftFrontPier);

      const leftLowParapet = new THREE.BoxGeometry(0.18, 0.96, 0.98);
      leftLowParapet.translate(-3.27, 0.54, 0.68);
      parts.push(leftLowParapet);

      const rightWall = new THREE.BoxGeometry(0.20, 2.38, 2.98);
      rightWall.translate(3.27, 1.25, -0.06);
      parts.push(rightWall);

      for (const ex of [1.26, 2.98]) {
        const elevPier = new THREE.BoxGeometry(0.36, 2.36, 1.50);
        elevPier.translate(ex, 1.24, -0.62);
        parts.push(elevPier);
      }
      const elevLint = new THREE.BoxGeometry(2.08, 0.36, 1.50);
      elevLint.translate(2.12, 2.24, -0.62);
      parts.push(elevLint);

      const elevBack = new THREE.BoxGeometry(1.36, 2.08, 0.14);
      elevBack.translate(2.12, 1.10, 0.02);
      parts.push(elevBack);

      const midPier = new THREE.BoxGeometry(0.22, 2.36, 0.24);
      midPier.translate(1.04, 1.24, 1.52);
      parts.push(midPier);

      const entablature = new THREE.BoxGeometry(6.84, 0.26, 3.34);
      entablature.translate(0, 2.53, 0);
      parts.push(entablature);

      const corniceLip = new THREE.BoxGeometry(6.96, 0.06, 3.46);
      corniceLip.translate(0, 2.69, 0);
      parts.push(corniceLip);

      return mergeStaticGeos(parts);
    };

    const buildEscPitGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      const pitFloor = new THREE.BoxGeometry(3.78, 0.03, 2.50);
      pitFloor.translate(-0.98, 0.018, -0.08);
      parts.push(pitFloor);

      const throatSlope = new THREE.BoxGeometry(3.56, 0.10, 1.10);
      throatSlope.translate(-0.98, 0.05, -0.88);
      parts.push(throatSlope);

      for (const sx of [-2.48, -0.98, 0.52]) {
        const skirt = new THREE.BoxGeometry(0.09, 0.30, 2.24);
        skirt.rotateX(-0.14);
        skirt.translate(sx, 0.22, -0.06);
        parts.push(skirt);
      }
      return mergeStaticGeos(parts);
    };

    const buildEscTreadsGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const bx of [-1.73, -0.23]) {
        const entryPlate = new THREE.BoxGeometry(1.18, 0.06, 0.32);
        entryPlate.translate(bx, 0.14, 1.04);
        parts.push(entryPlate);

        for (let s = 0; s < 7; s++) {
          const step = new THREE.BoxGeometry(1.14, 0.055, 0.24);
          step.translate(bx, 0.145 - s * 0.018, 0.78 - s * 0.23);
          parts.push(step);
        }
      }
      return mergeStaticGeos(parts);
    };

    const buildEscGoldGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      const colCoords: Array<[number, number]> = [
        [-3.38, 1.62],
        [3.38, 1.62],
        [-3.38, -1.62],
        [3.38, -1.62],
        [1.04, 1.64],
      ];
      for (const [cx, cz] of colCoords) {
        const shaft = new THREE.CylinderGeometry(0.065, 0.072, 2.34, 10);
        shaft.translate(cx, 1.24, cz);
        parts.push(shaft);

        const baseRing = new THREE.CylinderGeometry(0.098, 0.108, 0.08, 10);
        baseRing.translate(cx, 0.11, cz);
        parts.push(baseRing);

        const capRing = new THREE.CylinderGeometry(0.105, 0.072, 0.10, 10);
        capRing.translate(cx, 2.38, cz);
        parts.push(capRing);
      }

      for (const fy of [2.41, 2.67]) {
        const frontTrim = new THREE.BoxGeometry(6.92, 0.035, 0.04);
        frontTrim.translate(0, fy, 1.69);
        parts.push(frontTrim);

        const rearTrim = new THREE.BoxGeometry(6.92, 0.035, 0.04);
        rearTrim.translate(0, fy, -1.69);
        parts.push(rearTrim);

        for (const sx of [-3.44, 3.44]) {
          const sideTrim = new THREE.BoxGeometry(0.04, 0.035, 3.40);
          sideTrim.translate(sx, fy, 0);
          parts.push(sideTrim);
        }
      }

      for (const ex of [1.54, 2.70]) {
        const jamb = new THREE.BoxGeometry(0.07, 1.94, 0.08);
        jamb.translate(ex, 1.07, 0.14);
        parts.push(jamb);
      }
      const doorHead = new THREE.BoxGeometry(1.24, 0.08, 0.09);
      doorHead.translate(2.12, 2.02, 0.14);
      parts.push(doorHead);

      const signBezel = new THREE.BoxGeometry(3.62, 0.72, 0.05);
      signBezel.translate(0, 2.54, 1.70);
      parts.push(signBezel);

      for (const hx of [-2.48, -0.98, 0.52]) {
        const rail = new THREE.BoxGeometry(0.075, 0.07, 2.28);
        rail.rotateX(-0.22);
        rail.translate(hx, 0.76, -0.06);
        parts.push(rail);

        const frontPost = new THREE.CylinderGeometry(0.036, 0.042, 0.96, 8);
        frontPost.translate(hx, 0.54, 1.04);
        parts.push(frontPost);
      }

      const crownBase = new THREE.CylinderGeometry(0.18, 0.26, 0.07, 8);
      crownBase.translate(0, 3.255, 0);
      parts.push(crownBase);

      const crownOrb = new THREE.SphereGeometry(0.11, 10, 8);
      crownOrb.translate(0, 3.36, 0);
      parts.push(crownOrb);

      const crownTip = new THREE.ConeGeometry(0.055, 0.14, 8);
      crownTip.translate(0, 3.43, 0);
      parts.push(crownTip);

      return mergeStaticGeos(parts);
    };

    const buildEscGlassGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const gx of [-2.48, -0.98, 0.52]) {
        const panel = new THREE.BoxGeometry(0.035, 0.44, 2.20);
        panel.rotateX(-0.22);
        panel.translate(gx, 0.50, -0.06);
        parts.push(panel);
      }
      const elevTransom = new THREE.BoxGeometry(1.10, 0.24, 0.04);
      elevTransom.translate(2.12, 1.88, 0.14);
      parts.push(elevTransom);
      return mergeStaticGeos(parts);
    };

    const buildEscElevatorDoorsGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const dx of [-0.275, 0.275]) {
        const leaf = new THREE.BoxGeometry(0.52, 1.78, 0.05);
        leaf.translate(2.12 + dx, 0.99, 0.12);
        parts.push(leaf);
      }
      const callPlate = new THREE.BoxGeometry(0.12, 0.28, 0.04);
      callPlate.translate(2.82, 1.05, 0.14);
      parts.push(callPlate);
      return mergeStaticGeos(parts);
    };

    const escSignPlaneGeo = new THREE.PlaneGeometry(3.52, 0.66);
    escSignPlaneGeo.translate(0, 2.54, 1.76);

    const escMarbleInst = new THREE.InstancedMesh(track(buildEscMarbleGeo()), escIvoryMarbleMat, escPavilions.length);
    const escRoofInst = new THREE.InstancedMesh(track(buildEscWhiteRoofGeo()), escRoofWhiteMat, escPavilions.length);
    const escPitInst = new THREE.InstancedMesh(track(buildEscPitGeo()), escPitMat, escPavilions.length);
    const escTreadInst = new THREE.InstancedMesh(track(buildEscTreadsGeo()), escStepMat, escPavilions.length);
    const escGoldInst = new THREE.InstancedMesh(track(buildEscGoldGeo()), goldMat, escPavilions.length);
    const escGlassInst = new THREE.InstancedMesh(track(buildEscGlassGeo()), escGlassMat, escPavilions.length);
    const escElevatorInst = new THREE.InstancedMesh(track(buildEscElevatorDoorsGeo()), chromeMat, escPavilions.length);
    const escSignInst = new THREE.InstancedMesh(track(escSignPlaneGeo), escSignMat, escPavilions.length);

    escPavilions.forEach((p, idx) => {
      _dummy.position.set(p.x, plazaTopY, p.z);
      _dummy.rotation.set(0, p.rotY, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();

      escMarbleInst.setMatrixAt(idx, _dummy.matrix);
      escRoofInst.setMatrixAt(idx, _dummy.matrix);
      escPitInst.setMatrixAt(idx, _dummy.matrix);
      escTreadInst.setMatrixAt(idx, _dummy.matrix);
      escGoldInst.setMatrixAt(idx, _dummy.matrix);
      escGlassInst.setMatrixAt(idx, _dummy.matrix);
      escElevatorInst.setMatrixAt(idx, _dummy.matrix);
      escSignInst.setMatrixAt(idx, _dummy.matrix);

      placedPlazaProps.push({ x: p.x, z: p.z, r: 4.5 });
      const rotated = Math.abs(Math.sin(p.rotY)) > 0.5;
      const hx = rotated ? 1.75 : 3.50;
      const hz = rotated ? 3.50 : 1.75;
      wallAabbs.push({ minX: p.x - hx, maxX: p.x + hx, minZ: p.z - hz, maxZ: p.z + hz });
    });

    [
      escMarbleInst,
      escRoofInst,
      escPitInst,
      escTreadInst,
      escGoldInst,
      escGlassInst,
      escElevatorInst,
      escSignInst,
    ].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
    occluderMeshes.push(escMarbleInst, escRoofInst);
  }

  // --- 2. WHITE MARBLE DRINKING FOUNTAINS (سبل مياه الشرب) & EXTERIOR ZAMZAM COOLERS ---
  const umbSet = new Set(NABAWI_UMBRELLA_COORDS.map(([ux, uz]) => `${Math.round(ux)},${Math.round(uz)}`));
  const hasUmbrellaAt = (ux: number, uz: number): boolean =>
    umbSet.has(`${Math.round(ux)},${Math.round(uz)}`);

  const rawFountainCandidates: Array<[number, number]> = [
    ...[-140, -112, -84, -56, -28, 28, 56, 84, 112, 140]
      .filter((x) => hasUmbrellaAt(x, -126))
      .map((x): [number, number] => [x, -129.0]),
    ...[-126, -112, -98].flatMap((z): Array<[number, number]> => [
      ...(hasUmbrellaAt(-14, z) ? [[-11.0, z] as [number, number]] : []),
      ...(hasUmbrellaAt(14, z) ? [[11.0, z] as [number, number]] : []),
    ]),
    ...[-140, -112, 112, 140]
      .filter((x) => hasUmbrellaAt(x, -70))
      .map((x): [number, number] => [x, -67.0]),
    ...[-84, -56, 56, 84]
      .filter((x) => hasUmbrellaAt(x, -84))
      .map((x): [number, number] => [x, -81.0]),
    ...[-28, 28]
      .filter((x) => hasUmbrellaAt(x, -98))
      .map((x): [number, number] => [x, -95.0]),
    ...[-112, -84, -56, -28, 0, 28, 70, 98]
      .filter((z) => hasUmbrellaAt(-154, z))
      .map((z): [number, number] => [-157.0, z]),
    ...[-112, -84, -56, -28, 0, 70, 98]
      .filter((z) => hasUmbrellaAt(154, z))
      .map((z): [number, number] => [157.0, z]),
    ...[-56, -28].flatMap((z): Array<[number, number]> => [
      ...(hasUmbrellaAt(-112, z) ? [[-109.0, z] as [number, number]] : []),
      ...(hasUmbrellaAt(112, z) ? [[109.0, z] as [number, number]] : []),
    ]),
    ...[-140, -112].flatMap((x): Array<[number, number]> => [
      ...(hasUmbrellaAt(x, 0) ? [[x, 3.0] as [number, number]] : []),
      ...(hasUmbrellaAt(x, 28) ? [[x, 25.0] as [number, number], [x, 31.0] as [number, number]] : []),
    ]),
    ...[112, 140].flatMap((x): Array<[number, number]> => [
      ...(hasUmbrellaAt(x, 0) ? [[x, 3.0] as [number, number]] : []),
      ...(hasUmbrellaAt(x, 42) ? [[x, 39.2] as [number, number]] : []),
    ]),
    ...[-140, -112, -84, -56, -28, 28, 56, 84, 112, 140]
      .filter((x) => hasUmbrellaAt(x, 84))
      .map((x): [number, number] => [x, 81.0]),
    ...[-154, -98, -84, -14, 14, 84, 98, 154]
      .filter((x) => hasUmbrellaAt(x, 126))
      .map((x): [number, number] => [x, 128.8]),
  ];

  for (const [fx, fz] of rawFountainCandidates) {
    if (!isInsidePlazaBounds(fx, fz, 2.8)) continue;
    if (isInsideNabawiFootprint(fx, fz, 6.0)) continue;
    if (!isClearOfMosqueGates(fx, fz, 10.5)) continue;
    if (!isClearOfPerimeterGates(fx, fz, 9.5)) continue;
    if (!isClearOfUmbrellas(fx, fz, 2.4)) continue;
    if (!isClearOfPlacedProps(fx, fz, 2.5)) continue;
    fountainCoords.push([fx, fz]);
    placedPlazaProps.push({ x: fx, z: fz, r: 1.5 });
  }

  if (fountainCoords.length > 0) {
    const buildFountainMarbleGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      const pedestalCol = new THREE.CylinderGeometry(0.38, 0.42, 0.70, 24);
      pedestalCol.translate(0, 0.35, 0);
      parts.push(pedestalCol);

      const basinRim = new THREE.CylinderGeometry(0.82, 0.78, 0.14, 24);
      basinRim.translate(0, 0.77, 0);
      parts.push(basinRim);

      const drum = new THREE.CylinderGeometry(0.42, 0.46, 0.62, 8);
      drum.rotateY(Math.PI / 8);
      drum.translate(0, 1.12, 0);
      parts.push(drum);

      const capDome = new THREE.CylinderGeometry(0.14, 0.46, 0.24, 16);
      capDome.translate(0, 1.55, 0);
      parts.push(capDome);

      return mergeStaticGeos(parts);
    };

    const buildFountainBasinGeo = (): THREE.BufferGeometry => {
      const trough = new THREE.CylinderGeometry(0.72, 0.72, 0.04, 24);
      trough.translate(0, 0.83, 0);
      return trough;
    };

    const buildFountainBrassGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const nozzle = new THREE.CylinderGeometry(0.022, 0.022, 0.18, 6);
        nozzle.rotateZ(Math.PI / 2);
        nozzle.translate(0.50, 0, 0);
        nozzle.rotateY(ang);
        nozzle.translate(0, 0.98, 0);
        parts.push(nozzle);

        const tip = new THREE.CylinderGeometry(0.018, 0.015, 0.08, 6);
        tip.translate(0.57, -0.04, 0);
        tip.rotateY(ang);
        tip.translate(0, 0.98, 0);
        parts.push(tip);
      }
      const crownCollar = new THREE.CylinderGeometry(0.46, 0.46, 0.06, 16);
      crownCollar.translate(0, 1.43, 0);
      parts.push(crownCollar);

      const finial = new THREE.SphereGeometry(0.08, 8, 6);
      finial.translate(0, 1.72, 0);
      parts.push(finial);
      return mergeStaticGeos(parts);
    };

    const fMarbleInst = new THREE.InstancedMesh(track(buildFountainMarbleGeo()), umbPlinthMat, fountainCoords.length);
    const fBasinInst = new THREE.InstancedMesh(track(buildFountainBasinGeo()), darkGraniteMat, fountainCoords.length);
    const fBrassInst = new THREE.InstancedMesh(track(buildFountainBrassGeo()), goldMat, fountainCoords.length);

    fountainCoords.forEach(([fx, fz], idx) => {
      _dummy.position.set(fx, plazaTopY, fz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      fMarbleInst.setMatrixAt(idx, _dummy.matrix);
      fBasinInst.setMatrixAt(idx, _dummy.matrix);
      fBrassInst.setMatrixAt(idx, _dummy.matrix);
      circleCols.push({ x: fx, z: fz, r: 1.05 });
    });

    [fMarbleInst, fBasinInst, fBrassInst].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
    occluderMeshes.push(fMarbleInst);
  }

  // Exterior Zamzam Distribution Stations
  const rawZamzamCandidates: Array<{ x: number; z: number; rotY: number }> = [
    ...[-126, -98, -70, -42, 42, 70, 98, 126]
      .filter((x) => hasUmbrellaAt(x, -112))
      .map((x) => ({ x, z: -112 + 2.45, rotY: 0 })),
    ...[-126, -98, -70, 70, 98, 126]
      .filter((x) => hasUmbrellaAt(x, -84))
      .map((x) => ({ x, z: -84 - 2.45, rotY: Math.PI })),
    ...[-70, -42, -14, 70, 98]
      .filter((z) => hasUmbrellaAt(-126, z))
      .map((z) => ({ x: -126 + 2.45, z, rotY: Math.PI / 2 })),
    ...[-42, -14]
      .filter((z) => hasUmbrellaAt(-112, z))
      .map((z) => ({ x: -112 - 2.45, z, rotY: -Math.PI / 2 })),
    ...[-70, -42, -14, 70, 98]
      .filter((z) => hasUmbrellaAt(126, z))
      .map((z) => ({ x: 126 - 2.45, z, rotY: -Math.PI / 2 })),
    ...[-42, -14]
      .filter((z) => hasUmbrellaAt(112, z))
      .map((z) => ({ x: 112 + 2.45, z, rotY: Math.PI / 2 })),
    ...[-112, -84, -56, -28, 28, 56, 84, 112]
      .filter((x) => hasUmbrellaAt(x, 98))
      .map((x) => ({ x, z: 98 - 2.45, rotY: Math.PI })),
  ];
  for (const c of rawZamzamCandidates) {
    if (!isInsidePlazaBounds(c.x, c.z, 3.0)) continue;
    if (isInsideNabawiFootprint(c.x, c.z, 3.2)) continue;
    if (!isClearOfMosqueGates(c.x, c.z, 9.0)) continue;
    if (!isClearOfPerimeterGates(c.x, c.z, 8.0)) continue;
    if (!isClearOfUmbrellas(c.x, c.z, 2.2)) continue;
    if (!isClearOfGateCorridors(c.x, c.z)) continue;
    if (!isClearOfPlacedProps(c.x, c.z, 2.0)) continue;
    extZamzamSpots.push(c);
    placedPlazaProps.push({ x: c.x, z: c.z, r: 1.8 });
  }

  if (extZamzamSpots.length > 0) {
    const coolerOffsetsX = [-1.20, -0.40, 0.40, 1.20];

    const buildCoolerStandGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const lx of [-1.52, 0, 1.52]) {
        for (const lz of [-0.27, 0.27]) {
          const leg = new THREE.CylinderGeometry(0.032, 0.036, 0.36, 8);
          leg.translate(lx, 0.18, lz);
          parts.push(leg);

          const foot = new THREE.CylinderGeometry(0.05, 0.056, 0.025, 8);
          foot.translate(lx, 0.0125, lz);
          parts.push(foot);
        }
      }
      const deck = new THREE.BoxGeometry(3.26, 0.06, 0.62);
      deck.translate(0, 0.38, 0);
      parts.push(deck);

      const dripShelf = new THREE.BoxGeometry(3.22, 0.04, 0.20);
      dripShelf.translate(0, 0.36, 0.39);
      parts.push(dripShelf);

      const backRail = new THREE.BoxGeometry(3.22, 0.045, 0.045);
      backRail.translate(0, 0.60, -0.29);
      parts.push(backRail);

      for (const rx of [-1.52, 1.52]) {
        const post = new THREE.CylinderGeometry(0.024, 0.024, 0.22, 6);
        post.translate(rx, 0.49, -0.29);
        parts.push(post);
      }
      return mergeStaticGeos(parts);
    };

    const buildCoolerBarrelGeo = (xOffsets: number[]): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const cx of xOffsets) {
        const body = new THREE.CylinderGeometry(0.235, 0.232, 0.78, 16);
        body.translate(cx, 0.80, 0);
        parts.push(body);

        const baseRim = new THREE.CylinderGeometry(0.244, 0.246, 0.06, 16);
        baseRim.translate(cx, 0.44, 0);
        parts.push(baseRim);

        const neckRim = new THREE.CylinderGeometry(0.244, 0.238, 0.05, 16);
        neckRim.translate(cx, 1.17, 0);
        parts.push(neckRim);
      }
      return mergeStaticGeos(parts);
    };

    const buildCoolerLidsGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const cx of coolerOffsetsX) {
        const lidRim = new THREE.CylinderGeometry(0.252, 0.258, 0.065, 16);
        lidRim.translate(cx, 1.225, 0);
        parts.push(lidRim);

        const lidDome = new THREE.CylinderGeometry(0.145, 0.185, 0.038, 16);
        lidDome.translate(cx, 1.275, 0);
        parts.push(lidDome);
      }
      return mergeStaticGeos(parts);
    };

    const buildCoolerDarkTrimGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      const drainGrate = new THREE.BoxGeometry(3.10, 0.015, 0.14);
      drainGrate.translate(0, 0.386, 0.39);
      parts.push(drainGrate);

      for (const cx of coolerOffsetsX) {
        for (const sx of [-1, 1]) {
          const topArm = new THREE.BoxGeometry(0.065, 0.022, 0.11);
          topArm.translate(cx + sx * 0.258, 1.21, 0);
          parts.push(topArm);

          const botArm = new THREE.BoxGeometry(0.065, 0.022, 0.11);
          botArm.translate(cx + sx * 0.258, 1.12, 0);
          parts.push(botArm);

          const grip = new THREE.CylinderGeometry(0.017, 0.017, 0.11, 8);
          grip.translate(cx + sx * 0.285, 1.165, 0);
          parts.push(grip);
        }

        const lever = new THREE.BoxGeometry(0.028, 0.048, 0.022);
        lever.translate(cx, 0.585, 0.34);
        parts.push(lever);

        const cupCap = new THREE.CylinderGeometry(0.058, 0.060, 0.038, 12);
        cupCap.translate(cx + 0.285, 1.07, 0.18);
        parts.push(cupCap);

        const cupClamp = new THREE.BoxGeometry(0.09, 0.036, 0.045);
        cupClamp.rotateY(-0.56);
        cupClamp.translate(cx + 0.235, 0.82, 0.15);
        parts.push(cupClamp);
      }
      return mergeStaticGeos(parts);
    };

    const buildCoolerFaucetsGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const cx of coolerOffsetsX) {
        const flange = new THREE.CylinderGeometry(0.038, 0.044, 0.028, 10);
        flange.rotateX(Math.PI / 2);
        flange.translate(cx, 0.545, 0.245);
        parts.push(flange);

        const spout = new THREE.CylinderGeometry(0.019, 0.021, 0.13, 8);
        spout.rotateX(Math.PI / 2);
        spout.translate(cx, 0.545, 0.305);
        parts.push(spout);

        const tip = new THREE.CylinderGeometry(0.015, 0.012, 0.072, 8);
        tip.translate(cx, 0.51, 0.365);
        parts.push(tip);
      }
      return mergeStaticGeos(parts);
    };

    const buildCoolerCupTubesGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const cx of coolerOffsetsX) {
        const tube = new THREE.CylinderGeometry(0.050, 0.050, 0.52, 12);
        tube.translate(cx + 0.285, 0.795, 0.18);
        parts.push(tube);

        const cupRim = new THREE.CylinderGeometry(0.054, 0.054, 0.028, 12);
        cupRim.translate(cx + 0.285, 0.535, 0.18);
        parts.push(cupRim);
      }
      return mergeStaticGeos(parts);
    };

    const coolerStandInst = new THREE.InstancedMesh(track(buildCoolerStandGeo()), coolerStandGreyMat, extZamzamSpots.length);
    const coolerBeigeInst = new THREE.InstancedMesh(track(buildCoolerBarrelGeo([-1.20, 0.40])), extZamzamBeigeMat, extZamzamSpots.length);
    const coolerBlueInst = new THREE.InstancedMesh(track(buildCoolerBarrelGeo([-0.40, 1.20])), extZamzamBlueMat, extZamzamSpots.length);
    const coolerLidInst = new THREE.InstancedMesh(track(buildCoolerLidsGeo()), coolerLidMat, extZamzamSpots.length);
    const coolerTrimInst = new THREE.InstancedMesh(track(buildCoolerDarkTrimGeo()), coolerDarkTrimMat, extZamzamSpots.length);
    const coolerFaucetInst = new THREE.InstancedMesh(track(buildCoolerFaucetsGeo()), chromeMat, extZamzamSpots.length);
    const coolerCupTubeInst = new THREE.InstancedMesh(track(buildCoolerCupTubesGeo()), cupDispenserMat, extZamzamSpots.length);

    extZamzamSpots.forEach((s, idx) => {
      _dummy.position.set(s.x, plazaTopY, s.z);
      _dummy.rotation.set(0, s.rotY, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      coolerStandInst.setMatrixAt(idx, _dummy.matrix);
      coolerBeigeInst.setMatrixAt(idx, _dummy.matrix);
      coolerBlueInst.setMatrixAt(idx, _dummy.matrix);
      coolerLidInst.setMatrixAt(idx, _dummy.matrix);
      coolerTrimInst.setMatrixAt(idx, _dummy.matrix);
      coolerFaucetInst.setMatrixAt(idx, _dummy.matrix);
      coolerCupTubeInst.setMatrixAt(idx, _dummy.matrix);
      const rotCos = Math.abs(Math.cos(s.rotY));
      const rotSin = Math.abs(Math.sin(s.rotY));
      const hx = rotCos * 1.66 + rotSin * 0.50;
      const hz = rotSin * 1.66 + rotCos * 0.50;
      wallAabbs.push({ minX: s.x - hx, maxX: s.x + hx, minZ: s.z - hz, maxZ: s.z + hz });
      circleCols.push({ x: s.x, z: s.z, r: 1.68 });
    });

    [
      coolerStandInst,
      coolerBeigeInst,
      coolerBlueInst,
      coolerLidInst,
      coolerTrimInst,
      coolerFaucetInst,
      coolerCupTubeInst,
    ].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
  }

  // --- 3. ISLAMIC PLAZA LIGHT POLES & INTEGRATED ADHAN SPEAKERS ---
  const lightPoleSpots: Array<[number, number]> = [];
  const rawPoleCandidates: Array<[number, number]> = [
    [-14.8, -74],
    [14.8, -74],
    ...[-152, -134, -116, -98, -78].flatMap((x): Array<[number, number]> => [
      [x, 40.4],
      [x, 53.6],
    ]),
    ...[-152, -134, -116, -98].flatMap((x): Array<[number, number]> => [
      [x, 7.0],
      [x, 20.0],
    ]),
    ...[78, 98, 116, 134, 152].flatMap((x): Array<[number, number]> => [
      [x, 44.8],
      [x, 58.0],
    ]),
    ...[78, 98, 116, 134, 152].flatMap((x): Array<[number, number]> => [
      [x, 25.6],
      [x, 38.4],
    ]),
    ...[98, 116, 134, 152].flatMap((x): Array<[number, number]> => [
      [x, 7.0],
      [x, 20.0],
    ]),
    ...[-124, -86, -68, -26, -10, 68, 118].flatMap((z): Array<[number, number]> => [
      [-162.4, z],
      [162.4, z],
    ]),
    [-68.5, -59.5],
    [-48.5, -59.5],
    [48.5, -59.5],
    [68.5, -59.5],
    [-90.2, -43.0],
    [-90.2, -26.0],
    [-90.2, -10.0],
    [90.2, -43.0],
    [90.2, -26.0],
    [90.2, -10.0],
    [90.2, 5.75],
    [-58, 66.2],
    [-22, 66.2],
    [22, 66.2],
    [58, 66.2],
  ];

  for (const [px, pz] of rawPoleCandidates) {
    if (!isInsidePlazaBounds(px, pz, 2.5)) continue;
    if (isInsideNabawiFootprint(px, pz, 3.6)) continue;
    if (!isClearOfUmbrellas(px, pz, 7.6)) continue;
    if (!isClearOfPerimeterGates(px, pz, 6.8)) continue;
    if (!isClearOfMosqueGates(px, pz, 7.6)) continue;
    if (!isClearOfGateCorridors(px, pz)) continue;
    if (!isClearOfPlacedProps(px, pz, 2.5)) continue;
    lightPoleSpots.push([px, pz]);
    placedPlazaProps.push({ x: px, z: pz, r: 1.0 });
  }

  if (lightPoleSpots.length > 0) {
    const buildPoleBodyGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      const plinth = new THREE.CylinderGeometry(0.32, 0.38, 0.56, 8);
      plinth.translate(0, 0.28, 0);
      parts.push(plinth);

      const lowerShaft = new THREE.CylinderGeometry(0.16, 0.24, 2.1, 10);
      lowerShaft.translate(0, 1.61, 0);
      parts.push(lowerShaft);

      const upperShaft = new THREE.CylinderGeometry(0.095, 0.14, 3.3, 10);
      upperShaft.translate(0, 4.31, 0);
      parts.push(upperShaft);

      for (const ang of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const arm = new THREE.BoxGeometry(0.12, 0.09, 0.72);
        arm.translate(0, 0, 0.36);
        arm.rotateY(ang);
        arm.translate(0, 5.88, 0);
        parts.push(arm);

        const cap = new THREE.ConeGeometry(0.24, 0.22, 6);
        cap.translate(0, 6.54, 0.66);
        cap.rotateY(ang);
        parts.push(cap);
      }
      return mergeStaticGeos(parts);
    };

    const buildPoleGoldGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const ry of [0.58, 2.66, 5.15, 5.95]) {
        const collar = new THREE.CylinderGeometry(0.20, 0.22, 0.12, 10);
        collar.translate(0, ry, 0);
        parts.push(collar);
      }
      const centerCrown = new THREE.ConeGeometry(0.16, 0.45, 8);
      centerCrown.translate(0, 6.32, 0);
      parts.push(centerCrown);
      return mergeStaticGeos(parts);
    };

    const buildPoleSpeakerGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const ang of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const horn = new THREE.CylinderGeometry(0.14, 0.06, 0.34, 8);
        horn.rotateX(Math.PI / 2 + 0.24);
        horn.translate(0, 0, 0.28);
        horn.rotateY(ang);
        horn.translate(0, 5.15, 0);
        parts.push(horn);
      }
      return mergeStaticGeos(parts);
    };

    const buildPoleLampGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const ang of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const glass = new THREE.CylinderGeometry(0.16, 0.13, 0.34, 6);
        glass.translate(0, 6.26, 0.66);
        glass.rotateY(ang);
        parts.push(glass);
      }
      return mergeStaticGeos(parts);
    };

    const poleBodyInst = new THREE.InstancedMesh(track(buildPoleBodyGeo()), plazaIronPoleMat, lightPoleSpots.length);
    const poleGoldInst = new THREE.InstancedMesh(track(buildPoleGoldGeo()), goldMat, lightPoleSpots.length);
    const poleSpeakerInst = new THREE.InstancedMesh(track(buildPoleSpeakerGeo()), acBezelMat, lightPoleSpots.length);
    const poleLampInst = new THREE.InstancedMesh(track(buildPoleLampGeo()), lampGlowMat, lightPoleSpots.length);

    lightPoleSpots.forEach(([px, pz], idx) => {
      _dummy.position.set(px, plazaTopY, pz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      poleBodyInst.setMatrixAt(idx, _dummy.matrix);
      poleGoldInst.setMatrixAt(idx, _dummy.matrix);
      poleSpeakerInst.setMatrixAt(idx, _dummy.matrix);
      poleLampInst.setMatrixAt(idx, _dummy.matrix);
      circleCols.push({ x: px, z: pz, r: 0.55 });
    });

    [poleBodyInst, poleGoldInst, poleSpeakerInst, poleLampInst].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
  }

  // --- 4. EASTERN PLAZA PYRAMIDAL / DOMED TENSILE CANOPIES (مظلات الساحة الشرقية الهرمية) ---
  const eastPeakCandidates: Array<[number, number]> = [
    [164.6, -126],
    [164.6, -63],
    [164.6, +14],
    [164.6, +65],
    [164.6, +121],
    [74.5, 41.7],
    [93.2, -39],
    [93.2, -10],
    [93.2, 22],
    [152, -138],
    [152, +124],
  ];
  const eastPeakCanopies = eastPeakCandidates.filter(
    ([cx, cz]) =>
      isInsidePlazaBounds(cx, cz, 3.0) &&
      !isInsideNabawiFootprint(cx, cz, 5.2) &&
      isClearOfUmbrellas(cx, cz, 8.2) &&
      isClearOfPerimeterGates(cx, cz, 8.2) &&
      isClearOfMosqueGates(cx, cz, 7.6) &&
      isClearOfPlacedProps(cx, cz, 4.2)
  );

  if (eastPeakCanopies.length > 0) {
    const buildEastCanopyMembraneGeo = (span = 5.2, eaveY = 3.55, peakY = 5.45): THREE.BufferGeometry => {
      const geo = new THREE.PlaneGeometry(span, span, 6, 6);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const half = span * 0.5;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const nx = Math.abs(vx) / half;
        const nz = Math.abs(vz) / half;
        const r = Math.min(1, Math.hypot(nx, nz) / Math.SQRT2);
        const scallop = 0.24 * (1 - Math.min(nx, nz) * Math.min(nx, nz));
        const dome = (peakY - eaveY - 0.24) * Math.pow(1 - r, 1.45);
        pos.setY(i, eaveY + scallop + dome);
      }
      geo.computeVertexNormals();
      return geo;
    };

    const buildEastCanopyFrameGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const sx of [-2.45, 2.45]) {
        for (const sz of [-2.45, 2.45]) {
          const post = new THREE.CylinderGeometry(0.11, 0.13, 3.55, 8);
          post.translate(sx, 1.775, sz);
          parts.push(post);
        }
      }
      for (const sz of [-2.45, 2.45]) {
        const beamX = new THREE.CylinderGeometry(0.06, 0.06, 4.9, 6);
        beamX.rotateZ(Math.PI / 2);
        beamX.translate(0, 3.55, sz);
        parts.push(beamX);
      }
      for (const sx of [-2.45, 2.45]) {
        const beamZ = new THREE.CylinderGeometry(0.06, 0.06, 4.9, 6);
        beamZ.rotateX(Math.PI / 2);
        beamZ.translate(sx, 3.55, 0);
        parts.push(beamZ);
      }
      return mergeStaticGeos(parts);
    };

    const buildEastCanopyGoldGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      for (const sx of [-2.45, 2.45]) {
        for (const sz of [-2.45, 2.45]) {
          const shoe = new THREE.CylinderGeometry(0.18, 0.22, 0.24, 8);
          shoe.translate(sx, 0.12, sz);
          parts.push(shoe);
        }
      }
      const spire = new THREE.CylinderGeometry(0.04, 0.12, 0.62, 8);
      spire.translate(0, 5.72, 0);
      parts.push(spire);
      return mergeStaticGeos(parts);
    };

    const { ptfePeakTopMat, ptfePeakUnderMat } = ctx.mats;
    const eastPeakTopInst = new THREE.InstancedMesh(track(buildEastCanopyMembraneGeo()), ptfePeakTopMat, eastPeakCanopies.length);
    const eastPeakUnderInst = new THREE.InstancedMesh(track(buildEastCanopyMembraneGeo()), ptfePeakUnderMat, eastPeakCanopies.length);
    const eastPeakFrameInst = new THREE.InstancedMesh(track(buildEastCanopyFrameGeo()), whiteSteelMat, eastPeakCanopies.length);
    const eastPeakGoldInst = new THREE.InstancedMesh(track(buildEastCanopyGoldGeo()), goldMat, eastPeakCanopies.length);

    eastPeakCanopies.forEach(([cx, cz], idx) => {
      _dummy.position.set(cx, plazaTopY, cz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      eastPeakTopInst.setMatrixAt(idx, _dummy.matrix);
      eastPeakUnderInst.setMatrixAt(idx, _dummy.matrix);
      eastPeakFrameInst.setMatrixAt(idx, _dummy.matrix);
      eastPeakGoldInst.setMatrixAt(idx, _dummy.matrix);
      placedPlazaProps.push({ x: cx, z: cz, r: 3.4 });
      for (const sx of [-2.45, 2.45]) {
        for (const sz of [-2.45, 2.45]) {
          circleCols.push({ x: cx + sx, z: cz + sz, r: 0.30 });
        }
      }
    });

    [eastPeakTopInst, eastPeakUnderInst, eastPeakFrameInst, eastPeakGoldInst].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
  }

  // --- 5. MARBLE DATE-PALM & FLOWER PLANTERS + DEDICATED PEDESTRIAN & ELDERLY CART LANES ---
  const palmSpots: Array<[number, number]> = [];
  const rawPalmCandidates: Array<[number, number]> = [];
  for (let pz = -134; pz <= 118; pz += 14) {
    rawPalmCandidates.push([-164.8, pz], [164.8, pz]);
  }
  for (let px = -152; px <= 152; px += 16) {
    rawPalmCandidates.push([px, -143.2], [px, 130.8]);
  }
  NABAWI_PLAZA_PERIMETER_GATES.filter((g) => g.width >= 10).forEach((g) => {
    const signZ = g.direction === 'north' ? 6.8 : g.direction === 'south' ? -6.8 : 0;
    const signX = g.direction === 'west' ? 6.8 : g.direction === 'east' ? -6.8 : 0;
    if (g.direction === 'north' || g.direction === 'south') {
      rawPalmCandidates.push([g.x - 8.2, g.z + signZ], [g.x + 8.2, g.z + signZ]);
    } else {
      rawPalmCandidates.push([g.x + signX, g.z - 8.2], [g.x + signX, g.z + 8.2]);
    }
  });

  for (const [px, pz] of rawPalmCandidates) {
    if (!isInsidePlazaBounds(px, pz, 2.2)) continue;
    if (isInsideNabawiFootprint(px, pz, 5.5)) continue;
    if (!isClearOfUmbrellas(px, pz, 7.6)) continue;
    if (!isClearOfPerimeterGates(px, pz, 7.2)) continue;
    if (!isClearOfMosqueGates(px, pz, 8.0)) continue;
    if (!isClearOfPlacedProps(px, pz, 3.0)) continue;
    palmSpots.push([px, pz]);
    placedPlazaProps.push({ x: px, z: pz, r: 1.8 });
  }

  if (palmSpots.length > 0) {
    const buildPalmPlanterMarbleGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      const base = new THREE.CylinderGeometry(1.48, 1.56, 0.20, 8);
      base.rotateY(Math.PI / 8);
      base.translate(0, 0.10, 0);
      parts.push(base);

      const wall = new THREE.CylinderGeometry(1.36, 1.42, 0.47, 8);
      wall.rotateY(Math.PI / 8);
      wall.translate(0, 0.405, 0);
      parts.push(wall);

      const coping = new THREE.CylinderGeometry(1.46, 1.40, 0.10, 8);
      coping.rotateY(Math.PI / 8);
      coping.translate(0, 0.66, 0);
      parts.push(coping);
      return mergeStaticGeos(parts);
    };

    const buildPalmSoilFlowerParts = (): {
      soil: THREE.BufferGeometry;
      goldFlowers: THREE.BufferGeometry;
      crimsonFlowers: THREE.BufferGeometry;
    } => {
      const soil = new THREE.CylinderGeometry(1.26, 1.28, 0.12, 12);
      soil.translate(0, 0.69, 0);

      const gParts: THREE.BufferGeometry[] = [];
      const cParts: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 10; k++) {
        const ang = (k * Math.PI * 2) / 10;
        const rad = 0.84 + (k % 2) * 0.14;
        const mound = new THREE.DodecahedronGeometry(0.24, 0);
        mound.scale(1.05, 0.60, 1.05);
        mound.translate(Math.cos(ang) * rad, k % 2 === 0 ? 0.85 : 0.86, Math.sin(ang) * rad);
        if (k % 2 === 0) gParts.push(mound);
        else cParts.push(mound);
      }
      return {
        soil,
        goldFlowers: mergeStaticGeos(gParts),
        crimsonFlowers: mergeStaticGeos(cParts),
      };
    };

    const buildPalmTrunkGeo = (): THREE.BufferGeometry => {
      const pts = [
        new THREE.Vector2(0.32, 0.64),
        new THREE.Vector2(0.28, 1.40),
        new THREE.Vector2(0.25, 2.80),
        new THREE.Vector2(0.22, 4.30),
        new THREE.Vector2(0.20, 5.35),
        new THREE.Vector2(0.26, 5.68),
        new THREE.Vector2(0.05, 5.82),
      ];
      return new THREE.LatheGeometry(pts, 10);
    };

    const buildPalmFrondsGeo = (): THREE.BufferGeometry => {
      const parts: THREE.BufferGeometry[] = [];
      const tiers = [
        { count: 8, pitch: 0.48, droop: 0.72, len: 2.55, w: 0.92, yOff: 5.64, phase: 0 },
        { count: 6, pitch: 0.88, droop: 0.46, len: 2.15, w: 0.80, yOff: 5.84, phase: 0.41 },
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
            const foldDrop = Math.abs(vx) * 0.24;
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

    const flowerParts = buildPalmSoilFlowerParts();
    const palmMarbleInst = new THREE.InstancedMesh(track(buildPalmPlanterMarbleGeo()), umbPlinthMat, palmSpots.length);
    const palmSoilInst = new THREE.InstancedMesh(track(flowerParts.soil), palmSoilMat, palmSpots.length);
    const palmGoldFlwInst = new THREE.InstancedMesh(track(flowerParts.goldFlowers), flowerGoldMat, palmSpots.length);
    const palmCrimFlwInst = new THREE.InstancedMesh(track(flowerParts.crimsonFlowers), flowerCrimsonMat, palmSpots.length);
    const palmTrunkInst = new THREE.InstancedMesh(track(buildPalmTrunkGeo()), palmTrunkMat, palmSpots.length);
    const palmFrondInst = new THREE.InstancedMesh(track(buildPalmFrondsGeo()), palmFrondMat, palmSpots.length);

    const palmPlanterY = plazaTopY + 0.03;
    const tmpPalmColor = new THREE.Color();
    palmSpots.forEach(([px, pz], idx) => {
      const scaleH = 0.90 + ((idx * 17) % 7) * 0.032;
      _dummy.position.set(px, palmPlanterY, pz);
      _dummy.rotation.set(0, (idx * 0.95) % (Math.PI * 2), 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      palmMarbleInst.setMatrixAt(idx, _dummy.matrix);
      palmSoilInst.setMatrixAt(idx, _dummy.matrix);
      palmGoldFlwInst.setMatrixAt(idx, _dummy.matrix);
      palmCrimFlwInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.scale.set(1, scaleH, 1);
      _dummy.updateMatrix();
      palmTrunkInst.setMatrixAt(idx, _dummy.matrix);
      palmFrondInst.setMatrixAt(idx, _dummy.matrix);

      tmpPalmColor.setHSL(0.27 + (idx % 3) * 0.015, 0.56, 0.92 + (idx % 2) * 0.08);
      palmFrondInst.setColorAt(idx, tmpPalmColor);

      circleCols.push({ x: px, z: pz, r: 1.65 });
    });

    if (palmFrondInst.instanceColor) palmFrondInst.instanceColor.needsUpdate = true;
    [
      palmMarbleInst,
      palmSoilInst,
      palmGoldFlwInst,
      palmCrimFlwInst,
      palmTrunkInst,
      palmFrondInst,
    ].forEach((im) => {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      root.add(im);
    });
    occluderMeshes.push(palmMarbleInst);
  }

  // Dedicated Pedestrian Walkways & Elderly Electric Cart / Wheelchair Corridors
  const cartLaneGeos: THREE.BufferGeometry[] = [];
  const walkwayGeos: THREE.BufferGeometry[] = [];
  const addLaneStrip = (
    bucket: THREE.BufferGeometry[],
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    width: number,
    y: number
  ) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.5) return;
    const g = new THREE.PlaneGeometry(width, len);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setY(i, uv.getY(i) * (len / 12));
    }
    uv.needsUpdate = true;
    g.rotateX(-Math.PI / 2);
    g.rotateY(Math.atan2(dx, dz));
    g.translate((x0 + x1) * 0.5, y, (z0 + z1) * 0.5);
    bucket.push(g);
  };

  const cartLaneY = plazaTopY + 0.05;
  const walkwayY = plazaTopY + 0.025;
  addLaneStrip(cartLaneGeos, -93.5, -60.8, -93.5, 34.0, 3.4, cartLaneY);
  addLaneStrip(cartLaneGeos, 93.5, -60.8, 93.5, 34.0, 3.4, cartLaneY);
  addLaneStrip(cartLaneGeos, -95.2, -62.5, -35.0, -62.5, 3.4, cartLaneY);
  addLaneStrip(cartLaneGeos, 35.0, -62.5, 95.2, -62.5, 3.4, cartLaneY);
  addLaneStrip(cartLaneGeos, -35.0, -72.5, 35.0, -72.5, 3.4, cartLaneY);
  addLaneStrip(cartLaneGeos, -75.2, 69.5, 75.2, 69.5, 3.4, cartLaneY);
  addLaneStrip(cartLaneGeos, -73.5, 34.0, -73.5, 67.8, 3.4, cartLaneY);
  addLaneStrip(cartLaneGeos, 73.5, 34.0, 73.5, 67.8, 3.4, cartLaneY);
  addLaneStrip(cartLaneGeos, -7.2, -145.5, -7.2, -74.2, 3.0, cartLaneY);
  addLaneStrip(cartLaneGeos, 7.2, -145.5, 7.2, -74.2, 3.0, cartLaneY);
  addLaneStrip(cartLaneGeos, -167.5, 43.0, -75.2, 43.0, 3.0, cartLaneY);
  addLaneStrip(cartLaneGeos, 75.2, 55.2, 167.5, 55.2, 3.0, cartLaneY);
  addLaneStrip(cartLaneGeos, 95.2, 10.2, 167.5, 10.2, 3.0, cartLaneY);

  addLaneStrip(walkwayGeos, 0, -145.5, 0, -67.5, 8.8, walkwayY);
  addLaneStrip(walkwayGeos, -167.5, 48.2, -67.5, 48.2, 6.2, walkwayY);
  addLaneStrip(walkwayGeos, -167.5, 13.5, -87.5, 13.5, 6.2, walkwayY);
  addLaneStrip(walkwayGeos, 67.5, 50.8, 167.5, 50.8, 5.2, walkwayY);
  addLaneStrip(walkwayGeos, 67.5, 31.8, 167.5, 31.8, 5.2, walkwayY);
  addLaneStrip(walkwayGeos, 87.5, 14.8, 167.5, 14.8, 5.2, walkwayY);
  addLaneStrip(walkwayGeos, 0, 63.5, 0, 133.5, 6.2, walkwayY);

  if (cartLaneGeos.length > 0) {
    root.add(new THREE.Mesh(track(mergeStaticGeos(cartLaneGeos)), plazaCartLaneMat));
  }
  if (walkwayGeos.length > 0) {
    root.add(new THREE.Mesh(track(mergeStaticGeos(walkwayGeos)), plazaWalkwayMat));
  }

  // Parked Electric Elderly Golf Carts staged cleanly along designated cart corridor bays
  const cartParkSpots: Array<{ x: number; z: number; rotY: number }> = [
    { x: -7.2, z: -84, rotY: 0 },
    { x: -7.2, z: -90, rotY: 0 },
    { x: 7.2, z: -84, rotY: Math.PI },
    { x: -84, z: 43.0, rotY: Math.PI / 2 },
    { x: -90, z: 43.0, rotY: Math.PI / 2 },
    { x: 84, z: 55.2, rotY: -Math.PI / 2 },
    { x: 90, z: 55.2, rotY: -Math.PI / 2 },
    { x: 104, z: 10.2, rotY: -Math.PI / 2 },
    { x: -34, z: 69.5, rotY: Math.PI / 2 },
    { x: 34, z: 69.5, rotY: -Math.PI / 2 },
  ];
  const buildCartBodyGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const chassis = new THREE.BoxGeometry(1.36, 0.42, 3.05);
    chassis.translate(0, 0.42, 0);
    parts.push(chassis);

    const hood = new THREE.BoxGeometry(1.28, 0.34, 0.78);
    hood.translate(0, 0.76, 1.05);
    parts.push(hood);

    const seats = new THREE.BoxGeometry(1.22, 0.38, 1.85);
    seats.translate(0, 0.76, -0.35);
    parts.push(seats);

    const roof = new THREE.BoxGeometry(1.34, 0.09, 2.75);
    roof.translate(0, 1.86, -0.10);
    parts.push(roof);
    return mergeStaticGeos(parts);
  };
  const buildCartTrimGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (const px of [-0.62, 0.62]) {
      for (const pz of [-1.25, 0.05, 1.08]) {
        const strut = new THREE.CylinderGeometry(0.028, 0.028, 1.18, 6);
        strut.translate(px, 1.26, pz);
        parts.push(strut);
      }
    }
    const roofTrim = new THREE.BoxGeometry(1.38, 0.04, 2.79);
    roofTrim.translate(0, 1.86, -0.10);
    parts.push(roofTrim);
    return mergeStaticGeos(parts);
  };
  const buildCartWheelGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (const wx of [-0.66, 0.66]) {
      for (const wz of [-0.98, 1.02]) {
        const wheel = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 10);
        wheel.rotateZ(Math.PI / 2);
        wheel.translate(wx, 0.24, wz);
        parts.push(wheel);
      }
    }
    return mergeStaticGeos(parts);
  };

  const cartBodyInst = new THREE.InstancedMesh(track(buildCartBodyGeo()), whiteSteelMat, cartParkSpots.length);
  const cartTrimInst = new THREE.InstancedMesh(track(buildCartTrimGeo()), goldMat, cartParkSpots.length);
  const cartWheelInst = new THREE.InstancedMesh(track(buildCartWheelGeo()), plazaIronPoleMat, cartParkSpots.length);

  cartParkSpots.forEach((c, idx) => {
    _dummy.position.set(c.x, plazaTopY + 0.046, c.z);
    _dummy.rotation.set(0, c.rotY, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    cartBodyInst.setMatrixAt(idx, _dummy.matrix);
    cartTrimInst.setMatrixAt(idx, _dummy.matrix);
    cartWheelInst.setMatrixAt(idx, _dummy.matrix);
    circleCols.push({ x: c.x, z: c.z, r: 1.55 });
  });
  [cartBodyInst, cartTrimInst, cartWheelInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    root.add(im);
  });
}
