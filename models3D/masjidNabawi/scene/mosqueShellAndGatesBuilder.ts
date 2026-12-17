import * as THREE from 'three';
import {
  NABAWI_FOOTPRINT_POLYGON,
  NABAWI_GATES,
  NABAWI_MINARETS,
  NABAWI_PLAZA_PERIMETER_GATES,
  type NabawiGateInfo,
} from '../masjidNabawi3DData';
import {
  createNabawiDoorLeafTexture,
  createNabawiFacadeTexture,
  createNabawiGateLunetteTexture,
  createNabawiGatePlaqueTexture,
  createNabawiInteriorWallTexture,
  createNabawiPlazaGateAtlasTexture,
  createNabawiPortalPishtaqTexture,
  createNabawiQiblahWallTexture,
} from '../masjidNabawi3DTextures';
import type { NabawiSceneContext } from './typesAndContext';

export function buildMosqueShellAndGates(ctx: NabawiSceneContext): void {
  const {
    root,
    track,
    mergeStaticGeos,
    maxAniso,
    D,
    wallAabbs,
    circleCols,
    nabawiDoorways,
    pushLocalGateAabb,
    occluderMeshes,
    gateHitboxes,
    _dummy,
    mosqueFootprintShape,
    polyN,
    mats,
  } = ctx;

  const {
    creamMarbleMat,
    darkGraniteMat,
    warmStoneMat,
    goldMat,
    bronzeMat,
    whiteMasonryMat,
    lampGlowMat,
    minaretDarkVoidMat,
    minaretIronRailMat,
    marblePlazaMat,
  } = mats;

  // Outer Surrounding Madinah Ground Apron
  const outerApron = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1150, 1150)),
    track(new THREE.MeshStandardMaterial({ color: 0xc9b99c, roughness: 0.92 }))
  );
  outerApron.rotation.x = -Math.PI / 2;
  outerApron.position.y = -0.08;
  root.add(outerApron);

  // Heat-reflecting White Marble Courtyards Plaza
  const plazaMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(D.plazaHalfW * 2, 0.22, D.plazaHalfD * 2)),
    marblePlazaMat
  );
  plazaMesh.position.set(0, -0.02, -6);
  root.add(plazaMesh);
  occluderMeshes.push(plazaMesh);

  // Main Mosque Raised Floor Slab (authentic stepped polygon silhouette)
  const mosquePlinthGeo = track(
    new THREE.ExtrudeGeometry(mosqueFootprintShape, {
      depth: D.floorY,
      bevelEnabled: false,
      curveSegments: 1,
    })
  );
  mosquePlinthGeo.rotateX(-Math.PI / 2);
  const mosquePlinth = new THREE.Mesh(mosquePlinthGeo, creamMarbleMat);
  // Subtle horizontal inset so plinth side faces never share coplanar depth with exterior walls
  mosquePlinth.scale.set(0.9994, 1, 0.9994);
  root.add(mosquePlinth);
  occluderMeshes.push(mosquePlinth);

  // Exterior Facade Walls with Real Open Gate Portals following the stepped edges
  const facadeTexH = track(createNabawiFacadeTexture(1, 1, maxAniso));
  const facadeMatH = track(
    new THREE.MeshStandardMaterial({
      map: facadeTexH,
      roughness: 0.48,
      metalness: 0.05,
    })
  );
  const facadeMatV = facadeMatH;

  const wallH = D.roofHeight;
  const wallBaseY = 0.115; // +0.025m explicit lift above plazaMesh top (0.09) to prevent base Z-fighting
  const wallSegH = wallH - wallBaseY;
  const wallThick = 1.6;
  const minaretWinClearance = 0.5; // 0.5m shift keeping first arched window clear of adjacent minaret shafts

  const isEndpointNearMinaret = (px: number, pz: number): boolean => {
    for (let mi = 0; mi < NABAWI_MINARETS.length; mi++) {
      const m = NABAWI_MINARETS[mi];
      if (Math.hypot(px - m.x, pz - m.z) < 5.6) return true;
    }
    return false;
  };

  const addWallSegment = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    mat: THREE.Material
  ) => {
    let wMinX = minX;
    let wMaxX = maxX;
    let wMinZ = minZ;
    let wMaxZ = maxZ;
    const rawW = wMaxX - wMinX;
    const rawD = wMaxZ - wMinZ;
    if (rawW <= 0.1 || rawD <= 0.1) return;

    const isHorizontal = rawW >= rawD;
    let uvShiftStart = 0;
    if (isHorizontal && rawW > 2.4) {
      const midZ = (wMinZ + wMaxZ) * 0.5;
      if (isEndpointNearMinaret(wMinX, midZ)) {
        const pier = new THREE.Mesh(
          track(new THREE.BoxGeometry(minaretWinClearance - 0.02, wallSegH, rawD - 0.02)),
          warmStoneMat
        );
        pier.position.set(wMinX + minaretWinClearance * 0.5, wallBaseY + wallSegH * 0.5, midZ);
        root.add(pier);
        occluderMeshes.push(pier);
        wMinX += minaretWinClearance;
        uvShiftStart = 0.08;
      }
      if (isEndpointNearMinaret(wMaxX, midZ) && wMaxX - wMinX > 1.8) {
        const pier = new THREE.Mesh(
          track(new THREE.BoxGeometry(minaretWinClearance - 0.02, wallSegH, rawD - 0.02)),
          warmStoneMat
        );
        pier.position.set(wMaxX - minaretWinClearance * 0.5, wallBaseY + wallSegH * 0.5, midZ);
        root.add(pier);
        occluderMeshes.push(pier);
        wMaxX -= minaretWinClearance;
      }
    } else if (!isHorizontal && rawD > 2.4) {
      const midX = (wMinX + wMaxX) * 0.5;
      if (isEndpointNearMinaret(midX, wMinZ)) {
        const pier = new THREE.Mesh(
          track(new THREE.BoxGeometry(rawW - 0.02, wallSegH, minaretWinClearance - 0.02)),
          warmStoneMat
        );
        pier.position.set(midX, wallBaseY + wallSegH * 0.5, wMinZ + minaretWinClearance * 0.5);
        root.add(pier);
        occluderMeshes.push(pier);
        wMinZ += minaretWinClearance;
        uvShiftStart = 0.08;
      }
      if (isEndpointNearMinaret(midX, wMaxZ) && wMaxZ - wMinZ > 1.8) {
        const pier = new THREE.Mesh(
          track(new THREE.BoxGeometry(rawW - 0.02, wallSegH, minaretWinClearance - 0.02)),
          warmStoneMat
        );
        pier.position.set(midX, wallBaseY + wallSegH * 0.5, wMaxZ - minaretWinClearance * 0.5);
        root.add(pier);
        occluderMeshes.push(pier);
        wMaxZ -= minaretWinClearance;
      }
    }

    const w = wMaxX - wMinX;
    const d = wMaxZ - wMinZ;
    if (w <= 0.1 || d <= 0.1) return;
    const geo = track(new THREE.BoxGeometry(w, wallSegH, d));
    const normAttr = geo.attributes.normal;
    const uvAttr = geo.attributes.uv;
    if (normAttr && uvAttr) {
      const repZ = Math.max(1, Math.round(d / 2.6)) / 4;
      const repX = Math.max(1, Math.round(w / 2.6)) / 4;
      for (let i = 0; i < uvAttr.count; i++) {
        if (Math.abs(normAttr.getX(i)) > 0.5) {
          uvAttr.setX(i, uvAttr.getX(i) * repZ + uvShiftStart);
        } else if (Math.abs(normAttr.getZ(i)) > 0.5) {
          uvAttr.setX(i, uvAttr.getX(i) * repX + uvShiftStart);
        }
      }
      uvAttr.needsUpdate = true;
    }
    const m = new THREE.Mesh(geo, mat);
    m.position.set((wMinX + wMaxX) * 0.5, wallBaseY + wallSegH * 0.5, (wMinZ + wMaxZ) * 0.5);
    root.add(m);
    occluderMeshes.push(m);
    wallAabbs.push({ minX, maxX, minZ, maxZ });
  };

  const buildSplitSpans = (
    start: number,
    end: number,
    gatesList: NabawiGateInfo[],
    axis: 'x' | 'z',
    insetPad = 0.05
  ): Array<[number, number]> => {
    const sorted = [...gatesList].sort((a, b) =>
      axis === 'x' ? a.position[0] - b.position[0] : a.position[2] - b.position[2]
    );
    const spans: Array<[number, number]> = [];
    let cursor = start;
    for (const g of sorted) {
      const center = axis === 'x' ? g.position[0] : g.position[2];
      const openMin = center - g.width * 0.5 + insetPad;
      const openMax = center + g.width * 0.5 - insetPad;
      if (openMin > cursor + 0.15) spans.push([cursor, openMin]);
      cursor = Math.max(cursor, openMax);
    }
    if (end > cursor + 0.15) spans.push([cursor, end]);
    return spans;
  };

  // Interior Perimeter Arcade Wall Linings (Side walls: marble dado + windows; South Qiblah wall: solid marble & mosaic)
  const interiorWallPanelMats: THREE.MeshStandardMaterial[] = [];
  const qiblahWallMats: THREE.MeshStandardMaterial[] = [];
  const addInteriorWallLining = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    rotY: number,
    bayScale = 10,
    isQiblahSolid = false
  ) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 1) return;
    const innerH = D.roofHeight - 0.50 - D.floorY;
    const repX = Math.max(1, Math.round(len / bayScale));
    const tex = track(
      isQiblahSolid
        ? createNabawiQiblahWallTexture(repX, maxAniso)
        : createNabawiInteriorWallTexture(repX, maxAniso)
    );
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        roughness: isQiblahSolid ? 0.38 : 0.48,
        metalness: isQiblahSolid ? 0.08 : 0.05,
        emissive: isQiblahSolid ? 0xffe0a0 : 0xffd282,
        emissiveIntensity: isQiblahSolid ? 0.02 : 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const panel = new THREE.Mesh(track(new THREE.PlaneGeometry(len, innerH)), mat);
    panel.position.set((x1 + x2) * 0.5, D.floorY + innerH * 0.5, (z1 + z2) * 0.5);
    panel.rotation.y = rotY;
    root.add(panel);
    occluderMeshes.push(panel);
    if (isQiblahSolid) {
      qiblahWallMats.push(mat);
      ctx.registerEnvCompensatedMat({
        mat,
        baseMetalness: 0.08,
        baseRoughness: 0.38,
        baseEmissiveHex: 0xffe0a0,
      });
    } else {
      interiorWallPanelMats.push(mat);
      ctx.registerEnvCompensatedMat({
        mat,
        baseMetalness: 0.05,
        baseRoughness: 0.48,
        baseEmissiveHex: 0xffd282,
      });
    }
  };

  ctx.lightingSyncedCallbacks.push((preset, noEnv) => {
    const val =
      preset === 'day'
        ? noEnv
          ? 0.10
          : 0.06
        : preset === 'sunset'
          ? noEnv
            ? 0.22
            : 0.14
          : noEnv
            ? 0.28
            : 0.20;
    for (let i = 0; i < interiorWallPanelMats.length; i++) {
      interiorWallPanelMats[i].emissiveIntensity = val;
    }
  });

  // Build exterior walls, interior arcade linings, and crenellated rooftop parapet along all 20 polygon edges
  const parapetH = 1.65;
  const parapetCopingH = 0.22;
  const parapetPilasterCoords: Array<[number, number]> = [];

  for (let i = 0; i < polyN; i++) {
    const pPrev = NABAWI_FOOTPRINT_POLYGON[(i - 1 + polyN) % polyN];
    const p0 = NABAWI_FOOTPRINT_POLYGON[i];
    const p1 = NABAWI_FOOTPRINT_POLYGON[(i + 1) % polyN];
    const pNext = NABAWI_FOOTPRINT_POLYGON[(i + 2) % polyN];

    const dx = p1[0] - p0[0];
    const dz = p1[1] - p0[1];
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.2) continue;

    // Clockwise polygon outward normal in XZ
    const nx = dz / segLen;
    const nz = -dx / segLen;

    // Corner convexity check (clockwise: positive cross = convex outward turn, negative = concave inward turn)
    const crossStart = (p0[0] - pPrev[0]) * dz - (p0[1] - pPrev[1]) * dx;
    const crossEnd = dx * (pNext[1] - p1[1]) - dz * (pNext[0] - p1[0]);
    const trimStart = crossStart > 0 ? wallThick + 0.04 : -(wallThick + 0.04);
    const trimEnd = crossEnd > 0 ? wallThick + 0.04 : -(wallThick + 0.04);

    if (Math.abs(nz) > 0.5) {
      // Horizontal wall segment along zEdge
      const zEdge = p0[1];
      const xMin = Math.min(p0[0], p1[0]);
      const xMax = Math.max(p0[0], p1[0]);
      const wallMinZ = nz < 0 ? zEdge : zEdge - wallThick;
      const wallMaxZ = nz < 0 ? zEdge + wallThick : zEdge;
      const innerZ = zEdge - nz * (wallThick + 0.04);
      const innerRotY = nz < 0 ? 0 : Math.PI;

      const segGates = NABAWI_GATES.filter(
        (g) =>
          Math.abs(g.position[2] - zEdge) < 0.6 && g.position[0] > xMin && g.position[0] < xMax
      );
      for (const [sMin, sMax] of buildSplitSpans(xMin, xMax, segGates, 'x')) {
        addWallSegment(sMin, sMax, wallMinZ, wallMaxZ, facadeMatH);
      }

      const isSouthQiblahEdge = nz > 0.5 && Math.abs(zEdge - 62) < 1.0;
      const linStart = dx > 0 ? p0[0] + trimStart : p1[0] + trimEnd;
      const linEnd = dx > 0 ? p1[0] - trimEnd : p0[0] - trimStart;
      for (const [sMin, sMax] of buildSplitSpans(
        Math.min(linStart, linEnd),
        Math.max(linStart, linEnd),
        segGates,
        'x',
        0
      )) {
        addInteriorWallLining(sMin, innerZ, sMax, innerZ, innerRotY, 10, isSouthQiblahEdge);
      }

      // Stepped stone rooftop parapet + molded coping cap (+0.025m above roof top to prevent Z-fighting)
      const pZ = zEdge - nz * 0.62;
      const pBody = new THREE.Mesh(
        track(new THREE.BoxGeometry(Math.max(0.4, segLen - 0.02), parapetH, 1.24)),
        warmStoneMat
      );
      pBody.position.set((xMin + xMax) * 0.5, D.roofHeight + 0.025 + parapetH * 0.5, pZ);
      root.add(pBody);

      const pCoping = new THREE.Mesh(
        track(new THREE.BoxGeometry(Math.max(0.4, segLen + 0.04), parapetCopingH, 1.44)),
        whiteMasonryMat
      );
      pCoping.position.set(
        (xMin + xMax) * 0.5,
        D.roofHeight + 0.025 + parapetH + parapetCopingH * 0.5,
        pZ
      );
      root.add(pCoping);

      const pSteps = Math.max(2, Math.round(segLen / 10));
      for (let k = 0; k <= pSteps; k++) {
        parapetPilasterCoords.push([xMin + (k / pSteps) * segLen, pZ]);
      }
    } else {
      // Vertical wall segment along xEdge (trimmed at convex corners to avoid coplanar overlap with horizontal walls)
      const xEdge = p0[0];
      const zMin = Math.min(p0[1], p1[1]);
      const zMax = Math.max(p0[1], p1[1]);
      const wallMinX = nx < 0 ? xEdge : xEdge - wallThick;
      const wallMaxX = nx < 0 ? xEdge + wallThick : xEdge;
      const innerX = xEdge - nx * (wallThick + 0.04);
      const innerRotY = nx < 0 ? Math.PI / 2 : -Math.PI / 2;

      const zTrimMin = (dz > 0 ? crossStart > 0 : crossEnd > 0) ? wallThick + 0.02 : 0.02;
      const zTrimMax = (dz > 0 ? crossEnd > 0 : crossStart > 0) ? wallThick + 0.02 : 0.02;
      const segZStart = zMin + zTrimMin;
      const segZEnd = zMax - zTrimMax;

      const segGates = NABAWI_GATES.filter(
        (g) =>
          Math.abs(g.position[0] - xEdge) < 0.6 && g.position[2] > zMin && g.position[2] < zMax
      );
      if (segZEnd > segZStart + 0.2) {
        for (const [sMin, sMax] of buildSplitSpans(segZStart, segZEnd, segGates, 'z')) {
          addWallSegment(wallMinX, wallMaxX, sMin, sMax, facadeMatV);
        }
      }

      const linStart = dz > 0 ? p0[1] + trimStart : p1[1] + trimEnd;
      const linEnd = dz > 0 ? p1[1] - trimEnd : p0[1] - trimStart;
      for (const [sMin, sMax] of buildSplitSpans(
        Math.min(linStart, linEnd),
        Math.max(linStart, linEnd),
        segGates,
        'z',
        0
      )) {
        addInteriorWallLining(innerX, sMin, innerX, sMax, innerRotY);
      }

      // Stepped stone rooftop parapet + molded coping cap (trimmed clear of horizontal parapets at corners)
      const pX = xEdge - nx * 0.62;
      const vParapetLen = Math.max(0.4, segLen - 1.28);
      const pBody = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.24, parapetH, vParapetLen)),
        warmStoneMat
      );
      pBody.position.set(pX, D.roofHeight + 0.025 + parapetH * 0.5, (zMin + zMax) * 0.5);
      root.add(pBody);

      const pCoping = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.44, parapetCopingH, Math.max(0.4, segLen - 1.46))),
        whiteMasonryMat
      );
      pCoping.position.set(
        pX,
        D.roofHeight + 0.025 + parapetH + parapetCopingH * 0.5,
        (zMin + zMax) * 0.5
      );
      root.add(pCoping);

      const pSteps = Math.max(2, Math.round(segLen / 10));
      for (let k = 0; k <= pSteps; k++) {
        parapetPilasterCoords.push([pX, zMin + (k / pSteps) * segLen]);
      }
    }
  }

  // Rhythmic crenellated stone parapet piers along the stepped roof crown (`InstancedMesh`)
  if (parapetPilasterCoords.length > 0) {
    const pilInst = new THREE.InstancedMesh(
      track(new THREE.BoxGeometry(1.48, parapetH + 0.52, 1.48)),
      whiteMasonryMat,
      parapetPilasterCoords.length
    );
    parapetPilasterCoords.forEach(([px, pz], idx) => {
      _dummy.position.set(px, D.roofHeight + (parapetH + 0.52) * 0.5, pz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      pilInst.setMatrixAt(idx, _dummy.matrix);
    });
    pilInst.instanceMatrix.needsUpdate = true;
    pilInst.computeBoundingSphere();
    root.add(pilInst);
  }

  // Shared materials for Women's Entrance Accents & Accessibility Ramps
  const accessibleRampMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc2b7a3,
      roughness: 0.42,
      metalness: 0.08,
    })
  );
  ctx.registerEnvCompensatedMat({
    mat: accessibleRampMat,
    baseMetalness: 0.08,
    baseRoughness: 0.42,
    baseEmissiveHex: 0x000000,
  });

  const womenCrestMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f5c35,
      roughness: 0.36,
      metalness: 0.16,
      emissive: 0x052414,
      emissiveIntensity: 0.14,
    })
  );
  ctx.registerEnvCompensatedMat({
    mat: womenCrestMat,
    baseMetalness: 0.16,
    baseRoughness: 0.36,
    baseEmissiveHex: 0x052414,
  });

  // Shared monumental gate portal materials (ashlar stone pishtaq, carved gilded wood-brass doors, backlit pierced mashrabiya openings)
  const portalPishtaqTex = track(createNabawiPortalPishtaqTexture(maxAniso));
  const portalPishtaqMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: portalPishtaqTex,
      roughness: 0.44,
      metalness: 0.04,
    })
  );
  ctx.registerEnvCompensatedMat({
    mat: portalPishtaqMat,
    baseMetalness: 0.04,
    baseRoughness: 0.44,
    baseEmissiveHex: 0x000000,
  });

  const nabawiDoorLeafTex = track(createNabawiDoorLeafTexture(maxAniso));
  const nabawiDoorLeafMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: nabawiDoorLeafTex,
      roughness: 0.34,
      metalness: 0.36,
    })
  );
  ctx.registerEnvCompensatedMat({
    mat: nabawiDoorLeafMat,
    baseMetalness: 0.36,
    baseRoughness: 0.34,
    baseEmissiveHex: 0x000000,
    noEnvEmissiveHex: 0x1c1206,
  });

  const nabawiGateLunetteTex = track(createNabawiGateLunetteTexture(maxAniso));
  const nabawiGateLunetteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: nabawiGateLunetteTex,
      roughness: 0.32,
      metalness: 0.32,
      emissive: 0x9b5a18,
      emissiveIntensity: 0.36,
    })
  );
  ctx.registerEnvCompensatedMat({
    mat: nabawiGateLunetteMat,
    baseMetalness: 0.32,
    baseRoughness: 0.32,
    baseEmissiveHex: 0x9b5a18,
  });

  // Parametric Pointed Islamic Arch Geometry Builders
  const buildPointedArchSpandrelGeo = (
    spanW: number,
    archHalfW: number,
    springY: number,
    archRise: number,
    topY: number,
    depth: number
  ): THREE.BufferGeometry => {
    const hw = spanW * 0.5;
    const ahw = Math.min(archHalfW, hw - 0.12);
    const sh = new THREE.Shape();
    sh.moveTo(-hw, springY);
    sh.lineTo(-ahw, springY);
    sh.quadraticCurveTo(-ahw * 0.86, springY + archRise * 0.62, 0, springY + archRise);
    sh.quadraticCurveTo(ahw * 0.86, springY + archRise * 0.62, ahw, springY);
    sh.lineTo(hw, springY);
    sh.lineTo(hw, topY);
    sh.lineTo(-hw, topY);
    sh.closePath();

    const geo = new THREE.ExtrudeGeometry(sh, {
      depth,
      bevelEnabled: false,
      curveSegments: 14,
    });
    geo.translate(0, 0, -depth * 0.5);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    if (pos && uv) {
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(
          i,
          (pos.getX(i) + pos.getZ(i) * 0.35 + hw) / 7.5,
          (pos.getY(i) - springY) / 7.5
        );
      }
      uv.needsUpdate = true;
    }
    return geo;
  };

  const buildPointedArchHoodGeo = (
    innerHalfW: number,
    springY: number,
    innerRise: number,
    rimW: number,
    depth: number
  ): THREE.BufferGeometry => {
    const ow = innerHalfW + rimW;
    const orise = innerRise + rimW * 1.15;
    const sh = new THREE.Shape();
    sh.moveTo(-ow, springY);
    sh.quadraticCurveTo(-ow * 0.86, springY + orise * 0.62, 0, springY + orise);
    sh.quadraticCurveTo(ow * 0.86, springY + orise * 0.62, ow, springY);
    sh.lineTo(innerHalfW, springY);
    sh.quadraticCurveTo(innerHalfW * 0.86, springY + innerRise * 0.62, 0, springY + innerRise);
    sh.quadraticCurveTo(-innerHalfW * 0.86, springY + innerRise * 0.62, -innerHalfW, springY);
    sh.closePath();

    const geo = new THREE.ExtrudeGeometry(sh, {
      depth,
      bevelEnabled: false,
      curveSegments: 14,
    });
    geo.translate(0, 0, -depth * 0.5);
    return geo;
  };

  const buildPointedArchWindowGeo = (
    halfW: number,
    bottomY: number,
    rectH: number,
    archRise: number
  ): THREE.BufferGeometry => {
    const springY = bottomY + rectH;
    const sh = new THREE.Shape();
    sh.moveTo(-halfW, bottomY);
    sh.lineTo(halfW, bottomY);
    sh.lineTo(halfW, springY);
    sh.quadraticCurveTo(halfW * 0.86, springY + archRise * 0.62, 0, springY + archRise);
    sh.quadraticCurveTo(-halfW * 0.86, springY + archRise * 0.62, -halfW, springY);
    sh.closePath();

    const geo = new THREE.ShapeGeometry(sh, 14);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const totalH = Math.max(0.2, rectH + archRise);
    if (pos && uv) {
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(
          i,
          (pos.getX(i) + halfW) / (halfW * 2),
          (pos.getY(i) - bottomY) / totalH
        );
      }
      uv.needsUpdate = true;
    }
    return geo;
  };

  // 17 Mosque Building Gates (Grand Royal Tripartite + Monumental & Numbered Portals)
  const gateHighlightRing = new THREE.Mesh(
    track(new THREE.RingGeometry(4.6, 5.8, 32)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    )
  );
  gateHighlightRing.rotation.x = -Math.PI / 2;
  gateHighlightRing.position.y = 0.34;
  gateHighlightRing.visible = false;
  root.add(gateHighlightRing);
  ctx.gateHighlightRing = gateHighlightRing;

  NABAWI_GATES.forEach((gate) => {
    const gGroup = new THREE.Group();
    gGroup.position.set(gate.position[0], 0, gate.position[2]);
    gGroup.rotation.y = gate.rotY;

    const gw = gate.width;
    const isRoyalFahd = gate.id === 'bab-al-malik-fahd' || gw >= 20;
    const isMonumental = Boolean(gate.isMain) || gw >= 11;
    const towerW = isRoyalFahd ? 2.65 : isMonumental ? 2.3 : 1.9;
    const portalH = isRoyalFahd ? 22.4 : isMonumental ? 19.6 : 17.4;
    const pylonDepth = isRoyalFahd ? 5.4 : isMonumental ? 4.6 : 3.9;
    const totalPortalW = gw + towerW * 2;
    const extFaceZ = -pylonDepth * 0.5;
    const intFaceZ = pylonDepth * 0.5;

    // 1. Flanking Monumental Pishtaq Pylon Towers + Stepped Granite Plinths + Blind Arched Niches + Turrets
    const pylonGeo = track(new THREE.BoxGeometry(towerW, portalH, pylonDepth));
    const plinthH = isRoyalFahd ? 2.75 : isMonumental ? 2.4 : 2.1;
    const plinthGeo = track(new THREE.BoxGeometry(towerW + 0.36, plinthH, pylonDepth + 0.36));
    const dadoBandGeo = track(new THREE.BoxGeometry(towerW + 0.42, 0.22, pylonDepth + 0.42));
    const capCollarGeo = track(new THREE.BoxGeometry(towerW + 0.45, 0.48, pylonDepth + 0.45));

    const leftPylon = new THREE.Mesh(pylonGeo, portalPishtaqMat);
    leftPylon.position.set(-gw * 0.5 - towerW * 0.5, portalH * 0.5, 0);
    const rightPylon = new THREE.Mesh(pylonGeo, portalPishtaqMat);
    rightPylon.position.set(gw * 0.5 + towerW * 0.5, portalH * 0.5, 0);
    gGroup.add(leftPylon, rightPylon);

    const towerPilotColGeo = track(
      new THREE.CylinderGeometry(0.24, 0.28, portalH - plinthH - 1.2, 12)
    );
    const towerPilotCapGeo = track(new THREE.CylinderGeometry(0.38, 0.26, 0.52, 8));
    const nicheBackGeo = track(new THREE.BoxGeometry(towerW * 0.54, 4.4, 0.24));
    const nicheWinGeo = track(buildPointedArchWindowGeo(towerW * 0.26, 0, 2.8, 1.4));
    const nicheHoodGeo = track(buildPointedArchHoodGeo(towerW * 0.26, 2.8, 1.4, 0.16, 0.22));
    const turretShaftGeo = track(new THREE.CylinderGeometry(0.46, 0.54, 1.45, 8));
    const turretCapGeo = track(new THREE.ConeGeometry(0.52, 0.95, 8));
    const turretOrbGeo = track(new THREE.SphereGeometry(0.22, 10, 8));

    [-1, 1].forEach((side) => {
      const tx = side * (gw * 0.5 + towerW * 0.5);
      pushLocalGateAabb(
        gate.position[0],
        gate.position[2],
        gate.rotY,
        tx,
        0,
        (towerW + 0.40) * 0.5,
        (pylonDepth + 0.42) * 0.5
      );

      const lpBase = new THREE.Mesh(plinthGeo, darkGraniteMat);
      lpBase.position.set(tx, plinthH * 0.5, 0);
      const lpDado = new THREE.Mesh(dadoBandGeo, goldMat);
      lpDado.position.set(tx, plinthH + 0.11, 0);
      const towerCap = new THREE.Mesh(capCollarGeo, whiteMasonryMat);
      towerCap.position.set(tx, portalH - 0.24, 0);
      gGroup.add(lpBase, lpDado, towerCap);

      // Corner engaged marble colonnettes with gilded capitals along front of flanking towers
      for (const edgeX of [-towerW * 0.42, towerW * 0.42]) {
        const col = new THREE.Mesh(towerPilotColGeo, creamMarbleMat);
        col.position.set(tx + edgeX, plinthH + (portalH - plinthH - 1.2) * 0.5, extFaceZ - 0.04);
        const cap = new THREE.Mesh(towerPilotCapGeo, goldMat);
        cap.position.set(tx + edgeX, portalH - 1.15, extFaceZ - 0.04);
        gGroup.add(col, cap);
      }

      // Tower tall blind pointed-arch mashrabiya niche on exterior face
      const nicheY = plinthH + 2.4;
      const nBack = new THREE.Mesh(nicheBackGeo, minaretDarkVoidMat);
      nBack.position.set(tx, nicheY + 2.2, extFaceZ + 0.08);
      const nWin = new THREE.Mesh(nicheWinGeo, nabawiGateLunetteMat);
      nWin.position.set(tx, nicheY, extFaceZ - 0.05);
      nWin.rotation.y = Math.PI;
      const nHood = new THREE.Mesh(nicheHoodGeo, goldMat);
      nHood.position.set(tx, nicheY, extFaceZ - 0.06);
      gGroup.add(nBack, nWin, nHood);

      // Octagonal pinnacle turret + gilded spire crowning each tower
      const turret = new THREE.Mesh(turretShaftGeo, whiteMasonryMat);
      turret.position.set(tx, portalH + 0.72, extFaceZ * 0.5);
      const tCap = new THREE.Mesh(turretCapGeo, whiteMasonryMat);
      tCap.position.set(tx, portalH + 1.9, extFaceZ * 0.5);
      const tOrb = new THREE.Mesh(turretOrbGeo, goldMat);
      tOrb.position.set(tx, portalH + 2.52, extFaceZ * 0.5);
      gGroup.add(turret, tCap, tOrb);

      // Wall sconces flanking the outer gate face
      const lampY = plinthH + 5.8;
      const bracket = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.20, 0.52)), goldMat);
      bracket.position.set(tx, lampY, extFaceZ - 0.24);
      const lamp = new THREE.Mesh(track(new THREE.SphereGeometry(0.38, 12, 10)), lampGlowMat);
      lamp.position.set(tx, lampY - 0.16, extFaceZ - 0.52);
      gGroup.add(bracket, lamp);
    });

    // 2. Define Portal Arch Bays (3-Bay Tripartite for King Fahd Gate #21, Single Grand Portal for all others)
    type BaySpec = {
      cx: number;
      spanW: number;
      archHalfW: number;
      doorH: number;
      archRise: number;
      spandrelTopY: number;
      isCenter: boolean;
    };

    const plaqueBandH = isRoyalFahd ? 2.55 : isMonumental ? 2.4 : 2.15;
    const upperGalleryH = isRoyalFahd ? 3.85 : isMonumental ? 3.25 : 2.95;
    const galleryTopY = portalH - 0.45;
    const galleryBaseY = galleryTopY - upperGalleryH;
    const plaqueCenterY = galleryBaseY - plaqueBandH * 0.5 - 0.18;
    const mainSpandrelTopY = plaqueCenterY - plaqueBandH * 0.5 - 0.25;

    const bays: BaySpec[] = isRoyalFahd
      ? [
          {
            cx: -7.9,
            spanW: 5.5,
            archHalfW: 2.2,
            doorH: 7.4,
            archRise: 3.1,
            spandrelTopY: mainSpandrelTopY,
            isCenter: false,
          },
          {
            cx: 0,
            spanW: 10.3,
            archHalfW: 4.5,
            doorH: 9.6,
            archRise: 4.8,
            spandrelTopY: mainSpandrelTopY,
            isCenter: true,
          },
          {
            cx: 7.9,
            spanW: 5.5,
            archHalfW: 2.2,
            doorH: 7.4,
            archRise: 3.1,
            spandrelTopY: mainSpandrelTopY,
            isCenter: false,
          },
        ]
      : [
          {
            cx: 0,
            spanW: gw + 0.12,
            archHalfW: gw * 0.44,
            doorH: isMonumental ? 8.4 : 7.5,
            archRise: isMonumental ? 3.8 : 3.2,
            spandrelTopY: mainSpandrelTopY,
            isCenter: true,
          },
        ];

    // Inner Dividing Arcade Piers on Tripartite King Fahd Gate
    if (isRoyalFahd) {
      const midPierGeo = track(new THREE.BoxGeometry(1.42, mainSpandrelTopY, pylonDepth - 0.35));
      const midPlinthGeo = track(new THREE.BoxGeometry(1.74, 2.2, pylonDepth - 0.05));
      for (const px of [-5.15, 5.15]) {
        const pier = new THREE.Mesh(midPierGeo, portalPishtaqMat);
        pier.position.set(px, mainSpandrelTopY * 0.5, 0);
        const pierBase = new THREE.Mesh(midPlinthGeo, darkGraniteMat);
        pierBase.position.set(px, 1.1, 0);
        gGroup.add(pier, pierBase);
        occluderMeshes.push(pier);

        pushLocalGateAabb(
          gate.position[0],
          gate.position[2],
          gate.rotY,
          px,
          0,
          0.90,
          (pylonDepth - 0.04) * 0.5
        );
      }
    }

    // Register explicit walkable doorways for this gate so walkers align & funnel cleanly through open bays
    {
      const gCos = Math.cos(gate.rotY);
      const gSin = Math.sin(gate.rotY);
      const nx = gSin;
      const nz = gCos;
      const tx = gCos;
      const tz = -gSin;
      const gx = gate.position[0];
      const gz = gate.position[2];
      if (isRoyalFahd) {
        nabawiDoorways.push({
          x: gx,
          z: gz,
          nx,
          nz,
          clearHalfW: 4.35,
          approachDist: 10.5,
        });
        for (const sx of [-1, 1]) {
          nabawiDoorways.push({
            x: gx + sx * 7.9 * tx,
            z: gz + sx * 7.9 * tz,
            nx,
            nz,
            clearHalfW: 2.05,
            approachDist: 8.5,
          });
        }
      } else {
        nabawiDoorways.push({
          x: gx,
          z: gz,
          nx,
          nz,
          clearHalfW: Math.max(1.85, gw * 0.42 - 0.25),
          approachDist: 8.5,
        });
      }
    }

    // 3. Build Every Pointed Arch Bay: Spandrel + Gilded Archivolt + Columns + Arched Lunette Opening Above Door + Carved Doors
    const rosetteGeo = track(
      new THREE.CylinderGeometry(isRoyalFahd ? 0.62 : 0.48, isRoyalFahd ? 0.62 : 0.48, 0.14, 18)
    );
    rosetteGeo.rotateX(Math.PI / 2);

    bays.forEach((bay) => {
      const springY = bay.doorH;
      const clampedTop = Math.max(springY + bay.archRise + 0.65, bay.spandrelTopY);

      // Solid carved limestone & marble arch spandrel extruding full portal depth
      const spandrelMesh = new THREE.Mesh(
        track(
          buildPointedArchSpandrelGeo(
            bay.spanW,
            bay.archHalfW,
            springY,
            bay.archRise,
            clampedTop,
            pylonDepth - 0.2
          )
        ),
        portalPishtaqMat
      );
      spandrelMesh.position.set(bay.cx, 0, 0);
      gGroup.add(spandrelMesh);
      occluderMeshes.push(spandrelMesh);

      // Raised Golden + Cream Stone Molded Archivolt Hoods on Exterior (-Z) and Interior (+Z) Faces
      const outerHoodGeo = track(
        buildPointedArchHoodGeo(
          bay.archHalfW,
          springY,
          bay.archRise,
          bay.isCenter ? 0.42 : 0.28,
          0.22
        )
      );
      const innerGoldTrimGeo = track(
        buildPointedArchHoodGeo(bay.archHalfW - 0.14, springY, bay.archRise - 0.16, 0.16, 0.26)
      );
      for (const faceZ of [extFaceZ + 0.12, intFaceZ - 0.12]) {
        const hood = new THREE.Mesh(outerHoodGeo, whiteMasonryMat);
        hood.position.set(bay.cx, 0, faceZ);
        const trim = new THREE.Mesh(innerGoldTrimGeo, goldMat);
        trim.position.set(bay.cx, 0, faceZ + (faceZ < 0 ? -0.02 : 0.02));
        gGroup.add(hood, trim);
      }

      // Twin carved gold rosette bosses in upper spandrel triangles on exterior face
      const rosY = springY + bay.archRise * 0.72;
      const rosXOff = bay.archHalfW * 0.74;
      for (const sx of [-1, 1]) {
        const ros = new THREE.Mesh(rosetteGeo, goldMat);
        ros.position.set(bay.cx + sx * rosXOff, rosY, extFaceZ + 0.06);
        gGroup.add(ros);
      }

      // Engaged Supporting Marble Columns + Granite Bases + Gilded Capitals at Arch Springings
      const colR = bay.isCenter ? 0.34 : 0.26;
      const colH = springY - 1.1;
      const supBaseGeo = track(new THREE.BoxGeometry(colR * 2.8, 0.95, colR * 2.8));
      const supColGeo = track(new THREE.CylinderGeometry(colR * 0.92, colR, colH, 14));
      const supCapGeo = track(new THREE.CylinderGeometry(colR * 1.48, colR * 0.95, 0.55, 8));

      for (const sx of [-1, 1]) {
        const colX = bay.cx + sx * bay.archHalfW;
        for (const fz of [extFaceZ + 0.36, intFaceZ - 0.36]) {
          const cb = new THREE.Mesh(supBaseGeo, darkGraniteMat);
          cb.position.set(colX, 0.48, fz);
          const cc = new THREE.Mesh(supColGeo, creamMarbleMat);
          cc.position.set(colX, 0.95 + colH * 0.5, fz);
          const cap = new THREE.Mesh(supCapGeo, goldMat);
          cap.position.set(colX, springY - 0.16, fz);
          gGroup.add(cb, cc, cap);
        }
      }

      // Horizontal Carved Gilded Bronze Transom Beam separating Walkable Doorway from Arched Lunette Opening Above
      const transom = new THREE.Mesh(
        track(new THREE.BoxGeometry(bay.archHalfW * 2, 0.44, pylonDepth * 0.62)),
        bronzeMat
      );
      transom.position.set(bay.cx, bay.doorH + 0.12, 0);
      const transomGoldTrim = new THREE.Mesh(
        track(new THREE.BoxGeometry(bay.archHalfW * 2 + 0.08, 0.12, pylonDepth * 0.68)),
        goldMat
      );
      transomGoldTrim.position.set(bay.cx, bay.doorH + 0.36, 0);
      gGroup.add(transom, transomGoldTrim);

      // Arched Pierced Mashrabiya Lunette Window Opening ABOVE Door Transom (on both exterior & interior!)
      const lunWinGeo = track(
        buildPointedArchWindowGeo(bay.archHalfW - 0.12, bay.doorH + 0.36, 0.12, bay.archRise - 0.48)
      );
      const lunExt = new THREE.Mesh(lunWinGeo, nabawiGateLunetteMat);
      lunExt.position.set(bay.cx, 0, -pylonDepth * 0.24);
      lunExt.rotation.y = Math.PI;
      const lunInt = new THREE.Mesh(lunWinGeo, nabawiGateLunetteMat);
      lunInt.position.set(bay.cx, 0, pylonDepth * 0.24);
      gGroup.add(lunExt, lunInt);

      // Suspended Glowing Portal Chandelier Lantern under the Vault
      if (bay.isCenter) {
        const chain = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.04, 0.04, 1.35, 6)),
          goldMat
        );
        chain.position.set(bay.cx, bay.doorH - 0.62, 0);
        const lanternBody = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.46, 0.28, 0.72, 8)),
          lampGlowMat
        );
        lanternBody.position.set(bay.cx, bay.doorH - 1.42, 0);
        const lanternCrown = new THREE.Mesh(
          track(new THREE.ConeGeometry(0.50, 0.38, 8)),
          goldMat
        );
        lanternCrown.position.set(bay.cx, bay.doorH - 0.92, 0);
        gGroup.add(chain, lanternBody, lanternCrown);
      }

      // Grand Carved Teakwood & Gilded Brass Double Doors swung welcomingly open (~76 deg) inside portal vestibule
      const leafW = Math.min(3.45, bay.archHalfW * 0.72);
      const leafGeo = track(new THREE.BoxGeometry(leafW, bay.doorH - 0.18, 0.22));
      const leafMedallionGeo = track(
        new THREE.CylinderGeometry(leafW * 0.28, leafW * 0.28, 0.30, 18)
      );
      leafMedallionGeo.rotateX(Math.PI / 2);

      for (const sx of [-1, 1]) {
        const doorPivot = new THREE.Group();
        doorPivot.position.set(bay.cx + sx * (bay.archHalfW - 0.36), 0.28, -pylonDepth * 0.22);
        doorPivot.rotation.y = sx * (Math.PI * 0.42);

        const leafMesh = new THREE.Mesh(leafGeo, nabawiDoorLeafMat);
        leafMesh.position.set(-sx * leafW * 0.5, (bay.doorH - 0.18) * 0.5, 0);
        const bossMesh = new THREE.Mesh(leafMedallionGeo, goldMat);
        bossMesh.position.set(-sx * leafW * 0.5, (bay.doorH - 0.18) * 0.54, 0);
        doorPivot.add(leafMesh, bossMesh);
        gGroup.add(doorPivot);
      }
    });

    // 4. Monumental Framed Plaque Spandrel Frieze ("محمد رسول الله ﷺ" + Gate Name & Number)
    const plaqueBackedLint = new THREE.Mesh(
      track(new THREE.BoxGeometry(gw + 0.16, plaqueBandH + 0.56, pylonDepth - 0.12)),
      portalPishtaqMat
    );
    plaqueBackedLint.position.set(0, plaqueCenterY, 0);
    gGroup.add(plaqueBackedLint);
    occluderMeshes.push(plaqueBackedLint);

    // Horizontal gold cornice moldings framing the plaque zone
    for (const fy of [
      plaqueCenterY - plaqueBandH * 0.5 - 0.16,
      plaqueCenterY + plaqueBandH * 0.5 + 0.16,
    ]) {
      const fBelt = new THREE.Mesh(
        track(new THREE.BoxGeometry(gw + 0.3, 0.18, pylonDepth + 0.1)),
        goldMat
      );
      fBelt.position.set(0, fy, 0);
      gGroup.add(fBelt);
    }

    const plaqueTex = track(
      createNabawiGatePlaqueTexture(gate.nameAr, 'محمد رسول الله ﷺ', gate.number, {
        isWomen: gate.isWomen,
        isAccessible: gate.isAccessible,
      })
    );
    const plaqueMat = track(
      new THREE.MeshStandardMaterial({
        map: plaqueTex,
        roughness: 0.35,
        metalness: 0.25,
        emissive: 0x201504,
        emissiveIntensity: 0.2,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const plaqueW = isRoyalFahd ? 13.6 : Math.min(gw * 0.9, 10.6);
    const plaqueMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(plaqueW, plaqueBandH * 0.92)),
      plaqueMat
    );
    plaqueMesh.position.set(0, plaqueCenterY, extFaceZ + 0.02);
    plaqueMesh.rotation.y = Math.PI;
    gGroup.add(plaqueMesh);

    const innerPlaque = new THREE.Mesh(
      track(new THREE.PlaneGeometry(plaqueW * 0.88, plaqueBandH * 0.82)),
      plaqueMat
    );
    innerPlaque.position.set(0, D.roofHeight - 1.65, intFaceZ - 0.02);
    innerPlaque.rotation.y = 0;
    gGroup.add(innerPlaque);

    // 5. UPPER GALLERY: Pierced Arched Clerestory Openings ABOVE the Portal Arches (فتحات أعلى الأقواس)
    const upperCoreBlock = new THREE.Mesh(
      track(new THREE.BoxGeometry(gw + 0.2, upperGalleryH + 0.4, pylonDepth - 0.85)),
      portalPishtaqMat
    );
    upperCoreBlock.position.set(0, galleryBaseY + upperGalleryH * 0.5, 0);
    gGroup.add(upperCoreBlock);
    occluderMeshes.push(upperCoreBlock);

    const upperOpenCount = isRoyalFahd ? 5 : 3;
    const upperSpanW = gw * 0.92;
    const upperSlotStep = upperSpanW / upperOpenCount;
    const upperWinHalfW = Math.min(1.12, upperSlotStep * 0.32);
    const upperWinRectH = upperGalleryH * 0.38;
    const upperWinRise = upperGalleryH * 0.34;
    const upperWinBottomY = galleryBaseY + 0.36;

    const uWinGeo = track(
      buildPointedArchWindowGeo(upperWinHalfW, upperWinBottomY, upperWinRectH, upperWinRise)
    );
    const uWinVoidGeo = track(
      new THREE.BoxGeometry(
        upperWinHalfW * 2.04,
        upperWinRectH + upperWinRise * 0.85,
        pylonDepth - 0.45
      )
    );
    const uWinHoodGeo = track(
      buildPointedArchHoodGeo(upperWinHalfW, upperWinBottomY + upperWinRectH, upperWinRise, 0.16, 0.22)
    );
    const uSillGeo = track(new THREE.BoxGeometry(upperWinHalfW * 2.3, 0.16, pylonDepth + 0.06));
    const uColGeo = track(new THREE.CylinderGeometry(0.11, 0.12, upperWinRectH + 0.2, 8));

    // Solid stone piers framing the ends & gaps between the pierced upper arched openings
    const uPierW = Math.max(0.45, upperSlotStep - upperWinHalfW * 2);
    const uFrontWallGeo = track(new THREE.BoxGeometry(uPierW, upperGalleryH, 0.46));
    const uHeaderBandGeo = track(new THREE.BoxGeometry(gw + 0.2, 0.45, 0.48));

    for (const faceDir of [-1, 1]) {
      const fz = faceDir * (pylonDepth * 0.5 - 0.22);
      const topBar = new THREE.Mesh(uHeaderBandGeo, portalPishtaqMat);
      topBar.position.set(0, galleryTopY - 0.22, fz);
      gGroup.add(topBar);
    }

    for (let k = 0; k <= upperOpenCount; k++) {
      const pierX = -upperSpanW * 0.5 + k * upperSlotStep;
      for (const fz of [extFaceZ + 0.22, intFaceZ - 0.22]) {
        const uPier = new THREE.Mesh(uFrontWallGeo, portalPishtaqMat);
        uPier.position.set(pierX, galleryBaseY + upperGalleryH * 0.5, fz);
        gGroup.add(uPier);
      }
    }

    for (let k = 0; k < upperOpenCount; k++) {
      const wx = -upperSpanW * 0.5 + (k + 0.5) * upperSlotStep;
      // Recessed dark window reveal cavity
      const wVoid = new THREE.Mesh(uWinVoidGeo, minaretDarkVoidMat);
      wVoid.position.set(wx, upperWinBottomY + (upperWinRectH + upperWinRise * 0.85) * 0.5, 0);
      const wSill = new THREE.Mesh(uSillGeo, whiteMasonryMat);
      wSill.position.set(wx, upperWinBottomY - 0.08, 0);
      gGroup.add(wVoid, wSill);

      // Exterior & interior backlit mashrabiya arched lattice panes + stone hoods + flanking colonnettes
      const extPane = new THREE.Mesh(uWinGeo, nabawiGateLunetteMat);
      extPane.position.set(wx, 0, extFaceZ + 0.28);
      extPane.rotation.y = Math.PI;

      const intPane = new THREE.Mesh(uWinGeo, nabawiGateLunetteMat);
      intPane.position.set(wx, 0, intFaceZ - 0.28);

      gGroup.add(extPane, intPane);

      for (const fz of [extFaceZ + 0.08, intFaceZ - 0.08]) {
        const uHood = new THREE.Mesh(uWinHoodGeo, goldMat);
        uHood.position.set(wx, 0, fz);
        gGroup.add(uHood);
        for (const sx of [-1, 1]) {
          const uc = new THREE.Mesh(uColGeo, creamMarbleMat);
          uc.position.set(wx + sx * upperWinHalfW, upperWinBottomY + upperWinRectH * 0.5, fz);
          gGroup.add(uc);
        }
      }
    }

    // 6. Monumental Corbelled Cornice & Stepped Islamic Crenellated Battlements (`الشرفات المدرجة`)
    const crownBase = new THREE.Mesh(
      track(new THREE.BoxGeometry(totalPortalW + 0.5, 0.44, pylonDepth + 0.5)),
      whiteMasonryMat
    );
    crownBase.position.set(0, portalH + 0.14, 0);
    gGroup.add(crownBase);

    const merlonCount = Math.max(7, Math.round(totalPortalW / 1.15));
    const merlonGeo = track(new THREE.BoxGeometry(0.56, 0.92, 0.42));
    const merlonCapGeo = track(new THREE.BoxGeometry(0.32, 0.34, 0.42));
    for (let m = 0; m < merlonCount; m++) {
      const mx = -totalPortalW * 0.46 + (m / (merlonCount - 1)) * (totalPortalW * 0.92);
      const merl = new THREE.Mesh(merlonGeo, whiteMasonryMat);
      merl.position.set(mx, portalH + 0.78, extFaceZ + 0.24);
      const mCap = new THREE.Mesh(merlonCapGeo, whiteMasonryMat);
      mCap.position.set(mx, portalH + 1.38, extFaceZ + 0.24);
      gGroup.add(merl, mCap);
    }

    // Emerald & Gold crest trim for dedicated Women's entrances
    if (gate.isWomen) {
      const crest = new THREE.Mesh(
        track(new THREE.BoxGeometry(gw * 0.65, 0.46, 0.55)),
        womenCrestMat
      );
      crest.position.set(0, portalH + 0.58, extFaceZ + 0.42);
      const crestTrim = new THREE.Mesh(
        track(new THREE.BoxGeometry(gw * 0.68, 0.12, 0.6)),
        goldMat
      );
      crestTrim.position.set(0, portalH + 0.85, extFaceZ + 0.42);
      gGroup.add(crest, crestTrim);
    }

    // Raycast Hitbox for tapping gate on 3D canvas (Layer 1)
    const hitbox = new THREE.Mesh(
      track(new THREE.BoxGeometry(totalPortalW + 1.0, portalH + 2.0, pylonDepth + 1.5)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hitbox.position.set(0, portalH * 0.5, 0);
    hitbox.layers.set(1);
    hitbox.userData = { gateId: gate.id };
    gGroup.add(hitbox);
    gateHitboxes.push(hitbox);

    root.add(gGroup);
    occluderMeshes.push(leftPylon, rightPylon);
  });

  // =========================================================================
  // EXTERIOR PLAZA PERIMETER FENCE & 35 NUMBERED GATES (301–369)
  // Includes crowd-flow bollards, women's access badges, and accessibility ramps
  // =========================================================================
  const plazaFenceGroup = new THREE.Group();
  plazaFenceGroup.name = 'exteriorPlazaPerimeterFence';
  root.add(plazaFenceGroup);

  const plazaAtlasTex = track(
    createNabawiPlazaGateAtlasTexture(NABAWI_PLAZA_PERIMETER_GATES, maxAniso)
  );
  const plazaAtlasMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: plazaAtlasTex,
      roughness: 0.36,
      metalness: 0.18,
      emissive: 0x0a2e18,
      emissiveIntensity: 0.16,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  ctx.registerEnvCompensatedMat({
    mat: plazaAtlasMat,
    baseMetalness: 0.18,
    baseRoughness: 0.36,
    baseEmissiveHex: 0x0a2e18,
  });

  const fenceGraniteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4c3f37,
      roughness: 0.45,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  ctx.registerEnvCompensatedMat({
    mat: fenceGraniteMat,
    baseMetalness: 0.08,
    baseRoughness: 0.45,
    baseEmissiveHex: 0x000000,
  });

  const fenceCurbMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xefe9de,
      roughness: 0.36,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  ctx.registerEnvCompensatedMat({
    mat: fenceCurbMat,
    baseMetalness: 0.04,
    baseRoughness: 0.36,
    baseEmissiveHex: 0x000000,
  });

  const fenceY0 = 0.12; // +0.03m explicit elevation above plazaMesh (0.09) to eliminate Z-fighting
  const fenceCurbGeos: THREE.BufferGeometry[] = [];
  const fenceGraniteGeos: THREE.BufferGeometry[] = [];
  const fenceRailGeos: THREE.BufferGeometry[] = [];
  const fenceStoneGeos: THREE.BufferGeometry[] = [];
  const fenceGoldGeos: THREE.BufferGeometry[] = [];
  const fenceRampGeos: THREE.BufferGeometry[] = [];
  const fenceWomenCrestGeos: THREE.BufferGeometry[] = [];

  const pushBoxAt = (
    bucket: THREE.BufferGeometry[],
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    rotX = 0
  ) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rotX !== 0) g.rotateX(rotX);
    if (rotY !== 0) g.rotateY(rotY);
    g.translate(x, y, z);
    bucket.push(g);
  };

  // Pier, Finial, & Crowd-Flow Bollard transforms collected for InstancedMesh
  const fencePierMatrices: THREE.Matrix4[] = [];
  const fenceFinialMatrices: THREE.Matrix4[] = [];
  const bollardMatrices: THREE.Matrix4[] = [];
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpV = new THREE.Vector3();
  const tmpS = new THREE.Vector3(1, 1, 1);

  // Build spans along each of the 4 exterior perimeter boundaries
  type FenceSideSpec = {
    dir: 'south' | 'west' | 'north' | 'east';
    fixedCoord: number;
    startCoord: number;
    endCoord: number;
    axis: 'x' | 'z';
  };
  const fenceSides: FenceSideSpec[] = [
    { dir: 'south', fixedCoord: D.fenceSouthZ, startCoord: D.fenceWestX, endCoord: D.fenceEastX, axis: 'x' },
    { dir: 'north', fixedCoord: D.fenceNorthZ, startCoord: D.fenceWestX, endCoord: D.fenceEastX, axis: 'x' },
    { dir: 'west', fixedCoord: D.fenceWestX, startCoord: D.fenceNorthZ, endCoord: D.fenceSouthZ, axis: 'z' },
    { dir: 'east', fixedCoord: D.fenceEastX, startCoord: D.fenceNorthZ, endCoord: D.fenceSouthZ, axis: 'z' },
  ];

  for (const side of fenceSides) {
    const sideGates = NABAWI_PLAZA_PERIMETER_GATES.filter((g) => g.direction === side.dir).sort((a, b) =>
      side.axis === 'x' ? a.x - b.x : a.z - b.z
    );
    const spans: Array<[number, number]> = [];
    let cursor = side.startCoord;
    for (const g of sideGates) {
      const center = side.axis === 'x' ? g.x : g.z;
      const gMin = center - g.width * 0.5;
      const gMax = center + g.width * 0.5;
      if (gMin > cursor + 0.4) spans.push([cursor, gMin]);
      cursor = Math.max(cursor, gMax);
    }
    if (side.endCoord > cursor + 0.4) spans.push([cursor, side.endCoord]);

    const rotY = side.axis === 'x' ? 0 : Math.PI / 2;

    for (const [sA, sB] of spans) {
      const spanLen = sB - sA;
      const mid = (sA + sB) * 0.5;
      const wx = side.axis === 'x' ? mid : side.fixedCoord;
      const wz = side.axis === 'x' ? side.fixedCoord : mid;

      // Solid collision barrier for Walk Mode along fence spans (open at every gate)
      const halfThick = 0.45;
      if (side.axis === 'x') {
        wallAabbs.push({
          minX: sA,
          maxX: sB,
          minZ: side.fixedCoord - halfThick,
          maxZ: side.fixedCoord + halfThick,
        });
      } else {
        wallAabbs.push({
          minX: side.fixedCoord - halfThick,
          maxX: side.fixedCoord + halfThick,
          minZ: sA,
          maxZ: sB,
        });
      }

      // Granite lower base + Cream Marble coping curb
      pushBoxAt(fenceGraniteGeos, spanLen, 0.46, 0.48, wx, fenceY0 + 0.23, wz, rotY);
      pushBoxAt(fenceCurbGeos, spanLen, 0.24, 0.54, wx, fenceY0 + 0.58, wz, rotY);

      // Top and bottom wrought-iron horizontal rails
      pushBoxAt(fenceRailGeos, spanLen, 0.08, 0.09, wx, fenceY0 + 0.86, wz, rotY);
      pushBoxAt(fenceRailGeos, spanLen, 0.09, 0.10, wx, fenceY0 + 2.18, wz, rotY);

      // Vertical bronze/iron pickets every ~0.55m across bay intervals
      const numPiers = Math.max(2, Math.round(spanLen / 6.4) + 1);
      const bayStep = spanLen / (numPiers - 1);
      for (let p = 0; p < numPiers; p++) {
        const posAlong = sA + p * bayStep;
        const px = side.axis === 'x' ? posAlong : side.fixedCoord;
        const pz = side.axis === 'x' ? side.fixedCoord : posAlong;

        // Avoid duplicating gate-flanking piers right on span boundaries
        if (p > 0 && p < numPiers - 1) {
          tmpM.makeTranslation(px, fenceY0 + 1.18, pz);
          fencePierMatrices.push(tmpM.clone());
          tmpM.makeTranslation(px, fenceY0 + 2.48, pz);
          fenceFinialMatrices.push(tmpM.clone());
        }

        if (p < numPiers - 1) {
          const bayMid = posAlong + bayStep * 0.5;
          const picketCount = Math.max(2, Math.floor((bayStep - 0.6) / 0.58));
          for (let k = 0; k < picketCount; k++) {
            const offset = -((picketCount - 1) * 0.5) * 0.55 + k * 0.55;
            const pkAlong = bayMid + offset;
            const pkx = side.axis === 'x' ? pkAlong : side.fixedCoord;
            const pkz = side.axis === 'x' ? side.fixedCoord : pkAlong;
            pushBoxAt(fenceRailGeos, 0.055, 1.32, 0.055, pkx, fenceY0 + 1.52, pkz, rotY);
          }
        }
      }
    }
  }

  // 4 Corner Fence Anchor Piers
  const cornerCoords: Array<[number, number]> = [
    [D.fenceWestX, D.fenceNorthZ],
    [D.fenceEastX, D.fenceNorthZ],
    [D.fenceEastX, D.fenceSouthZ],
    [D.fenceWestX, D.fenceSouthZ],
  ];
  for (const [cx, cz] of cornerCoords) {
    pushBoxAt(fenceGraniteGeos, 1.1, 0.9, 1.1, cx, fenceY0 + 0.45, cz);
    pushBoxAt(fenceStoneGeos, 0.92, 2.8, 0.92, cx, fenceY0 + 1.4, cz);
    const sph = new THREE.SphereGeometry(0.28, 10, 8);
    sph.translate(cx, fenceY0 + 3.05, cz);
    fenceGoldGeos.push(sph);
  }

  // Build 35 Numbered Plaza Gates (301–369) + Single Texture-Atlas Signboard Geometry
  const plazaPylonMatrices: THREE.Matrix4[] = [];
  const plazaPlinthMatrices: THREE.Matrix4[] = [];
  const plazaLampMatrices: THREE.Matrix4[] = [];
  const atlasSignGeos: THREE.BufferGeometry[] = [];
  const atlasCols = 6;
  const atlasRows = 6;

  const transformLocalOffset = (
    gx: number,
    gz: number,
    rotY: number,
    lx: number,
    ly: number,
    lz: number
  ): [number, number, number] => {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    return [gx + lx * cos + lz * sin, ly, gz - lx * sin + lz * cos];
  };

  NABAWI_PLAZA_PERIMETER_GATES.forEach((g, idx) => {
    const pylonOffset = g.width * 0.5 + 0.56;

    // Left & Right Stone Gate Pylons + Granite Plinths + Glowing Lanterns
    for (const side of [-1, 1]) {
      pushLocalGateAabb(g.x, g.z, g.rotY, side * pylonOffset, 0, 0.68, 0.68);
      const [px, py, pz] = transformLocalOffset(
        g.x,
        g.z,
        g.rotY,
        side * pylonOffset,
        fenceY0 + 2.55,
        0
      );
      tmpQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), g.rotY);
      tmpV.set(px, py, pz);
      plazaPylonMatrices.push(tmpM.compose(tmpV, tmpQ, tmpS).clone());

      tmpV.set(px, fenceY0 + 0.55, pz);
      plazaPlinthMatrices.push(tmpM.compose(tmpV, tmpQ, tmpS).clone());

      tmpV.set(px, fenceY0 + 5.42, pz);
      plazaLampMatrices.push(tmpM.compose(tmpV, tmpQ, tmpS).clone());
    }

    nabawiDoorways.push({
      x: g.x,
      z: g.z,
      nx: Math.sin(g.rotY),
      nz: Math.cos(g.rotY),
      clearHalfW: Math.max(2.0, g.width * 0.44),
      approachDist: 7.5,
    });

    // Overhead Signboard Architrave Beam spanning across gate width
    pushBoxAt(fenceStoneGeos, g.width + 1.2, 1.46, 0.70, g.x, fenceY0 + 4.35, g.z, g.rotY);

    // Optional Green-Gold Women's Entrance Header Crest
    if (g.isWomen) {
      const [cx, , cz] = transformLocalOffset(g.x, g.z, g.rotY, 0, fenceY0 + 5.28, 0);
      pushBoxAt(fenceWomenCrestGeos, g.width * 0.58, 0.38, 0.44, cx, fenceY0 + 5.26, cz, g.rotY);
      pushBoxAt(fenceGoldGeos, g.width * 0.62, 0.08, 0.48, cx, fenceY0 + 5.48, cz, g.rotY);
    }

    // Exterior Approach Apron Slab connecting outerApron (y=-0.08) cleanly up to gate threshold (top y = 0.105, clear below fenceY0 = 0.12)
    const [ax, , az] = transformLocalOffset(g.x, g.z, g.rotY, 0, 0, -2.2);
    pushBoxAt(fenceGraniteGeos, g.width + 0.8, 0.21, 3.2, ax, 0.0, az, g.rotY);

    // Dedicated Wheelchair Accessibility Ramp & Handrails
    if (g.isAccessible) {
      const rampX = g.width * 0.25;
      const [rx, , rz] = transformLocalOffset(g.x, g.z, g.rotY, rampX, 0, -2.55);
      pushBoxAt(fenceRampGeos, 2.8, 0.08, 3.8, rx, 0.015, rz, g.rotY, -0.044);
      for (const s of [-1, 1]) {
        const [rlx, , rlz] = transformLocalOffset(g.x, g.z, g.rotY, rampX + s * 1.44, 0, -2.55);
        pushBoxAt(fenceRailGeos, 0.07, 0.72, 3.6, rlx, 0.39, rlz, g.rotY);
      }
    }

    // Crowd-Flow Organizing Bollards on major gates, women's gates, and accessible routes
    if (g.width >= 8.6 || g.isWomen || g.isAccessible) {
      const laneOffsets =
        g.width >= 10 ? [-g.width * 0.28, 0, g.width * 0.28] : [-g.width * 0.24, g.width * 0.24];
      for (const lx of laneOffsets) {
        for (const lz of [-3.4, 2.6, 5.2]) {
          const [bx, , bz] = transformLocalOffset(g.x, g.z, g.rotY, lx, 0, lz);
          tmpM.makeTranslation(bx, fenceY0 + 0.45, bz);
          bollardMatrices.push(tmpM.clone());
          circleCols.push({ x: bx, z: bz, r: 0.24 });
        }
      }
    }

    // Double-Sided Numbered Gate Sign Quads mapped directly to 6x6 Texture Atlas cell (col, row)
    if (idx < atlasCols * atlasRows) {
      const col = idx % atlasCols;
      const row = Math.floor(idx / atlasCols);
      const uMin = col / atlasCols + 0.002;
      const uMax = (col + 1) / atlasCols - 0.002;
      const vMax = 1 - row / atlasRows - 0.004;
      const vMin = 1 - (row + 1) / atlasRows + 0.004;

      const signW = Math.min(g.width * 0.90, 7.6);
      const signH = 1.24;

      // Exterior-facing plane (-Z local -> facing outward) & Interior-facing plane (+Z local -> facing plaza), +0.04m off beam face
      const faceConfigs: Array<{ lz: number; localRotY: number }> = [
        { lz: -0.39, localRotY: Math.PI },
        { lz: 0.39, localRotY: 0 },
      ];
      for (const fc of faceConfigs) {
        const qGeo = new THREE.PlaneGeometry(signW, signH);
        const uvAttr = qGeo.attributes.uv;
        for (let v = 0; v < uvAttr.count; v++) {
          const u = uvAttr.getX(v);
          const tv = uvAttr.getY(v);
          uvAttr.setXY(v, uMin + u * (uMax - uMin), vMin + tv * (vMax - vMin));
        }
        qGeo.rotateY(fc.localRotY + g.rotY);
        const [sx, sy, sz] = transformLocalOffset(g.x, g.z, g.rotY, 0, fenceY0 + 4.35, fc.lz);
        qGeo.translate(sx, sy, sz);
        atlasSignGeos.push(qGeo);
      }
    }
  });

  // Merge & Mount Static Perimeter Fence Geometry Batches
  if (fenceCurbGeos.length > 0) {
    plazaFenceGroup.add(new THREE.Mesh(track(mergeStaticGeos(fenceCurbGeos)), fenceCurbMat));
  }
  if (fenceGraniteGeos.length > 0) {
    plazaFenceGroup.add(new THREE.Mesh(track(mergeStaticGeos(fenceGraniteGeos)), fenceGraniteMat));
  }
  if (fenceRailGeos.length > 0) {
    plazaFenceGroup.add(new THREE.Mesh(track(mergeStaticGeos(fenceRailGeos)), minaretIronRailMat));
  }
  if (fenceStoneGeos.length > 0) {
    plazaFenceGroup.add(new THREE.Mesh(track(mergeStaticGeos(fenceStoneGeos)), warmStoneMat));
  }
  if (fenceGoldGeos.length > 0) {
    plazaFenceGroup.add(new THREE.Mesh(track(mergeStaticGeos(fenceGoldGeos)), goldMat));
  }
  if (fenceRampGeos.length > 0) {
    plazaFenceGroup.add(new THREE.Mesh(track(mergeStaticGeos(fenceRampGeos)), accessibleRampMat));
  }
  if (fenceWomenCrestGeos.length > 0) {
    plazaFenceGroup.add(new THREE.Mesh(track(mergeStaticGeos(fenceWomenCrestGeos)), womenCrestMat));
  }
  if (atlasSignGeos.length > 0) {
    plazaFenceGroup.add(new THREE.Mesh(track(mergeStaticGeos(atlasSignGeos)), plazaAtlasMat));
  }

  // Instanced Fence Piers, Finials, Gate Pylons, Gate Lanterns, & Crowd-Flow Bollards
  const addInstancedBatch = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: THREE.Matrix4[]
  ) => {
    if (matrices.length === 0) {
      geo.dispose();
      return;
    }
    const inst = new THREE.InstancedMesh(track(geo), mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, matrices[i]);
    inst.instanceMatrix.needsUpdate = true;
    plazaFenceGroup.add(inst);
  };

  addInstancedBatch(new THREE.BoxGeometry(0.56, 2.36, 0.56), fenceCurbMat, fencePierMatrices);
  addInstancedBatch(new THREE.SphereGeometry(0.18, 8, 6), goldMat, fenceFinialMatrices);
  addInstancedBatch(new THREE.BoxGeometry(1.12, 5.1, 1.24), fenceCurbMat, plazaPylonMatrices);
  addInstancedBatch(new THREE.BoxGeometry(1.30, 1.1, 1.42), fenceGraniteMat, plazaPlinthMatrices);
  addInstancedBatch(new THREE.SphereGeometry(0.32, 10, 8), lampGlowMat, plazaLampMatrices);
  addInstancedBatch(new THREE.CylinderGeometry(0.11, 0.14, 0.90, 10), bronzeMat, bollardMatrices);
}
