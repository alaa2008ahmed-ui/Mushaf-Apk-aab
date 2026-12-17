import * as THREE from 'three';
import {
  HARAM_DIMENSIONS,
  HARAM_GATES,
  MAKKAH_SURROUNDING_LANDMARKS,
} from '../masjidHaram3DData';
import {
  BARBER_CENTER_X,
  BARBER_CENTER_Z,
  getKaabaSanctuaryBoundaryR,
  getMasaGroundHeightAt,
  MASA_RAMP_END_Z,
} from './typesAndPaths';
import type { HaramSceneContext } from './materialsAndContext';
import {
  enforceSweptNonTunnelingStep,
  resolveObstacles2D,
  type DoorwayPortal,
  type ObstacleColliderSet,
  type PillarCircle,
  type Vec2Out,
  type WallAabb,
  type WallObb,
} from '../../shared/crowdAndPrayer/unifiedCrowdAvoidance';

export function initGroundTerrain(ctx: HaramSceneContext): void {
  const masaX = HARAM_DIMENSIONS.masaX;

  const pointInPolyXZ = (px: number, pz: number, poly: Array<[number, number]>): boolean => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0];
      const zi = poly[i][1];
      const xj = poly[j][0];
      const zj = poly[j][1];
      if ((zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi || 1e-9) + xi) {
        inside = !inside;
      }
    }
    return inside;
  };

  const innerExpansionPolyXZ: Array<[number, number]> = [
    [-56.0, -59.8],
    [-76.0, -59.8],
    [-76.0, -99.0],
    [-71.0, -102.0],
    [56.0, -102.0],
    [56.0, -59.8],
  ];

  const outerCrescentPolyXZ: Array<[number, number]> = [
    [54.0, -116.0],
    [54.0, -134.0],
    [36.0, -150.5],
    [12.0, -155.0],
    [-12.0, -155.0],
    [-36.0, -150.5],
    [-58.0, -141.0],
    [-78.0, -128.0],
    [-92.0, -112.0],
    [-92.0, -100.0],
    [-74.0, -100.0],
    [-74.0, -110.0],
    [-58.0, -122.0],
    [-34.0, -129.0],
    [-14.0, -132.0],
    [14.0, -132.0],
    [34.0, -129.0],
    [47.0, -123.0],
    [47.0, -116.0],
  ];

  const _groundRaycaster = new THREE.Raycaster();
  const _groundRayOrigin = new THREE.Vector3();
  const _groundRayDir = new THREE.Vector3(0, -1, 0);
  const _groundRayHits: THREE.Intersection[] = [];
  const SAFA_FOOT_PROBES: ReadonlyArray<readonly [number, number]> = [
    [-0.14, 0],
    [0.14, 0],
    [0, -0.16],
    [0, 0.16],
  ];
  let _walkableRootSynced = false;

  const sampleWalkableMeshY = (wx: number, wz: number): number | null => {
    const meshes = ctx.objs.walkableGroundMeshes;
    if (!meshes || meshes.length === 0) return null;
    if (!_walkableRootSynced) {
      ctx.root.updateMatrixWorld(true);
      _walkableRootSynced = true;
    }
    _groundRayOrigin.set(wx, 5.4, wz);
    _groundRaycaster.set(_groundRayOrigin, _groundRayDir);
    _groundRaycaster.near = 0.05;
    _groundRaycaster.far = 5.9;
    _groundRayHits.length = 0;
    _groundRaycaster.intersectObjects(meshes, false, _groundRayHits);
    return _groundRayHits.length > 0 ? _groundRayHits[0].point.y : null;
  };

  // Lazy O(1) memoized heightfield cache over Al-Mas'a walkable meshes (0.5m resolution)
  const MASA_GRID_MIN_X = 53.0;
  const MASA_GRID_MIN_Z = -84.5;
  const MASA_GRID_STEP = 0.5;
  const MASA_GRID_COLS = 73; // 53.0 .. 89.0
  const MASA_GRID_ROWS = 339; // -84.5 .. 84.5
  const _masaHeightGrid = new Float32Array(MASA_GRID_COLS * MASA_GRID_ROWS).fill(-999);
  let _masaGridMeshCount = 0;

  const sampleCachedMasaGridNode = (ix: number, iz: number): number => {
    const idx = iz * MASA_GRID_COLS + ix;
    let val = _masaHeightGrid[idx];
    if (val > -900) return val;

    const gx = MASA_GRID_MIN_X + ix * MASA_GRID_STEP;
    const gz = MASA_GRID_MIN_Z + iz * MASA_GRID_STEP;
    const centerY = sampleWalkableMeshY(gx, gz);
    if (centerY === null) {
      _masaHeightGrid[idx] = -100;
      return -100;
    }
    if (Math.abs(gz) >= 61.5 && Math.abs(gx - masaX) <= 10.5) {
      let bestY = centerY;
      for (let p = 0; p < SAFA_FOOT_PROBES.length; p++) {
        const py = sampleWalkableMeshY(gx + SAFA_FOOT_PROBES[p][0], gz + SAFA_FOOT_PROBES[p][1]);
        if (py !== null && py > bestY && py <= centerY + 0.14) {
          bestY = py;
        }
      }
      val = bestY + 0.008;
    } else {
      val = centerY + 0.004;
    }
    _masaHeightGrid[idx] = val;
    return val;
  };

  const sampleCachedMasaWalkableY = (x: number, z: number): number | null => {
    const meshLen = ctx.objs.walkableGroundMeshes.length;
    if (meshLen === 0) return null;
    if (meshLen !== _masaGridMeshCount) {
      _masaGridMeshCount = meshLen;
      _masaHeightGrid.fill(-999);
      _walkableRootSynced = false;
    }
    const fx = (x - MASA_GRID_MIN_X) / MASA_GRID_STEP;
    const fz = (z - MASA_GRID_MIN_Z) / MASA_GRID_STEP;
    const ix = Math.max(0, Math.min(MASA_GRID_COLS - 2, Math.floor(fx)));
    const iz = Math.max(0, Math.min(MASA_GRID_ROWS - 2, Math.floor(fz)));
    const tx = Math.max(0, Math.min(1, fx - ix));
    const tz = Math.max(0, Math.min(1, fz - iz));

    const h00 = sampleCachedMasaGridNode(ix, iz);
    const h10 = sampleCachedMasaGridNode(ix + 1, iz);
    const h01 = sampleCachedMasaGridNode(ix, iz + 1);
    const h11 = sampleCachedMasaGridNode(ix + 1, iz + 1);

    if (h00 > -90 && h10 > -90 && h01 > -90 && h11 > -90) {
      return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
    }
    let wSum = 0;
    let hSum = 0;
    const w00 = (1 - tx) * (1 - tz);
    const w10 = tx * (1 - tz);
    const w01 = (1 - tx) * tz;
    const w11 = tx * tz;
    if (h00 > -90) { hSum += h00 * w00; wSum += w00; }
    if (h10 > -90) { hSum += h10 * w10; wSum += w10; }
    if (h01 > -90) { hSum += h01 * w01; wSum += w01; }
    if (h11 > -90) { hSum += h11 * w11; wSum += w11; }
    return wSum > 0 ? hSum / wSum : null;
  };

  const getHaramGroundHeightAt = (x: number, z: number): number => {
    if (x >= 53.5 && x <= 88.5 && Math.abs(z) <= 84.0 && ctx.objs.walkableGroundMeshes.length > 0) {
      const cachedY = sampleCachedMasaWalkableY(x, z);
      if (cachedY !== null) {
        return cachedY;
      }
    }
    if (x >= masaX - 14.1 && x <= masaX + 14.2 && z >= -82.0 && z <= 85.5) {
      return getMasaGroundHeightAt(x, z);
    }
    if (z > 85.5 && z <= 99.6 && Math.hypot(x - masaX, z - 85.5) <= 14.15) {
      const safaJoinY = getMasaGroundHeightAt(x, 85.5);
      const t = THREE.MathUtils.clamp((z - 85.5) / (98.8 - 85.5), 0, 1);
      return THREE.MathUtils.lerp(safaJoinY, 0.11, t);
    }
    if (x >= 54.0 && x <= 59.6 && Math.abs(z - 53.28) <= 2.85) {
      const rampU = THREE.MathUtils.clamp((x - 54.2) / (59.4 - 54.2), 0, 1);
      return THREE.MathUtils.lerp(0.105, ctx.layout.safaThresholdTopY, rampU);
    }

    if (
      Math.abs(x - BARBER_CENTER_X) <= 1.62 &&
      z >= BARBER_CENTER_Z + 2.84 &&
      z <= BARBER_CENTER_Z + 4.36
    ) {
      return 0.078;
    }
    if (
      Math.abs(x - BARBER_CENTER_X) <= 5.4 &&
      Math.abs(z - BARBER_CENTER_Z) <= 3.9
    ) {
      return 0.06;
    }

    let baseY = 0.0;
    const r = Math.hypot(x, z);
    if (pointInPolyXZ(x, z, ctx.layout.safaWalkPolyXZ)) {
      baseY = 0.105;
    } else if (Math.abs(x) <= 5.65 && z >= -155.6 && z <= -59.6) {
      baseY = 0.195;
    } else if (
      pointInPolyXZ(x, z, innerExpansionPolyXZ) ||
      pointInPolyXZ(x, z, outerCrescentPolyXZ)
    ) {
      baseY = 0.15;
    } else if (
      (x >= -78.0 && x <= 54.0 && z >= -135.0 && z <= -101.0) ||
      (x >= -79.0 && x <= -55.0 && z >= -59.0 && z <= -1.0)
    ) {
      baseY = 0.08;
    } else if (r <= 42.4) {
      baseY = Math.abs(x) <= 2.15 && z >= 37.65 && z <= 40.95 ? 0.09 : 0.05;
    } else if (pointInPolyXZ(x, z, ctx.layout.outerMosquePolyXZ)) {
      baseY = 0.085;
    }

    if (x > 125.0) {
      if (x <= 130.0 && Math.abs(z) <= 20.4) {
        const stairU = THREE.MathUtils.clamp((x - 125.0) / 4.8, 0, 1);
        return THREE.MathUtils.lerp(0.0, -1.5, stairU);
      }
      if (x <= 202.5 && z >= -58.5 && z <= 34.5) {
        return -1.5;
      }
      return -1.55;
    }

    const zones = ctx.layout.gateThresholdZones;
    for (let i = 0; i < zones.length; i++) {
      const t = zones[i];
      const dx = x - t.cx;
      const dz = z - t.cz;
      const lx = dx * t.cosY - dz * t.sinY;
      const lz = dx * t.sinY + dz * t.cosY;
      if (Math.abs(lx) <= t.halfW && Math.abs(lz) <= t.halfD && t.topY > baseY) {
        baseY = t.topY;
      }
    }
    return baseY;
  };

  const isPointInHaramPolys = (x: number, z: number): boolean =>
    pointInPolyXZ(x, z, innerExpansionPolyXZ) ||
    pointInPolyXZ(x, z, outerCrescentPolyXZ) ||
    pointInPolyXZ(x, z, ctx.layout.outerMosquePolyXZ);

  const isInsideHaramInterior = (x: number, z: number): boolean => {
    if (x >= masaX - 15.0 && x <= masaX + 15.0 && z >= -86.5 && z <= 86.5) return true;
    if (z >= 85.0 && Math.hypot(x - masaX, z - 85.5) <= 14.8) return true;
    if (z <= -81.0 && Math.hypot(x - masaX, z + 81.5) <= 14.8) return true;
    if (x >= 52.5 && x <= 60.5 && Math.abs(z - 53.28) <= 4.0) return true;
    if (Math.hypot(x, z) <= 43.2) return true;
    if (isPointInHaramPolys(x, z)) return true;
    // 1.0m doorway/carpet-edge buffer so no character in a Haram gate threshold wears footwear
    const pad = 1.0;
    if (
      isPointInHaramPolys(x + pad, z) ||
      isPointInHaramPolys(x - pad, z) ||
      isPointInHaramPolys(x, z + pad) ||
      isPointInHaramPolys(x, z - pad)
    ) {
      return true;
    }
    return false;
  };

  ctx.terrain.getHaramGroundHeightAt = getHaramGroundHeightAt;
  ctx.terrain.isInsideHaramInterior = isInsideHaramInterior;
}

export function buildCollisionAndVisibility(ctx: HaramSceneContext): void {
  const masaX = HARAM_DIMENSIONS.masaX;
  const { getHaramGroundHeightAt } = ctx.terrain;
  const {
    kaabaMesh,
    parapet,
    hatimWall,
    matafGroup,
    fahdWingGroup,
    masaGroup,
    expGroup,
    minaretsGroup,
    gatesGroup,
    landmarksGroup,
    makkahLandmarksGroup,
    umbBaseInst,
    umbMastInst,
    umbCanopyInst,
    umbCapInst,
    lampPoleInst,
  } = ctx.objs;
  const {
    centralColStations,
    expColCoords,
    expCornerVerts,
    minaretPlacements,
    wallBayCoords,
    curbCoords,
    gateJambObbs,
    archPierObbs,
    colmanRacks,
    drinkingFountains,
    mushafStands,
    pillarPositions,
    umbrellaPositions,
    plazaLampCoords,
  } = ctx.layout;

  const _visRaycaster = new THREE.Raycaster();
  _visRaycaster.layers.set(0);
  const _visDir = new THREE.Vector3();
  const labelOccluderRoots: THREE.Object3D[] = [
    kaabaMesh,
    parapet,
    hatimWall,
    matafGroup,
    fahdWingGroup,
    masaGroup,
    expGroup,
    minaretsGroup,
    gatesGroup,
    landmarksGroup,
    ...(makkahLandmarksGroup ? [makkahLandmarksGroup] : []),
  ];
  const instancedOccluderMeshes: THREE.InstancedMesh[] = [
    umbBaseInst,
    umbMastInst,
    umbCanopyInst,
    umbCapInst,
    lampPoleInst,
  ];

  interface OccluderEntry {
    obj: THREE.Object3D;
    box: THREE.Box3;
    instBoxes?: THREE.Box3[];
  }

  const labelOccluders: OccluderEntry[] = [];
  const cameraOccluders: OccluderEntry[] = [];
  const _tmpInstMat = new THREE.Matrix4();
  const _tmpWorldMat = new THREE.Matrix4();

  const buildInstancedEntry = (im: THREE.InstancedMesh): OccluderEntry | null => {
    if (!im || im.userData?.ignoreCameraOcclusion) return null;
    im.updateMatrixWorld(true);
    if (!im.geometry.boundingBox) im.geometry.computeBoundingBox();
    const baseBox = im.geometry.boundingBox;
    if (!baseBox) return null;
    const totalBox = new THREE.Box3();
    const instBoxes: THREE.Box3[] = [];
    for (let k = 0; k < im.count; k++) {
      im.getMatrixAt(k, _tmpInstMat);
      _tmpWorldMat.multiplyMatrices(im.matrixWorld, _tmpInstMat);
      const b = baseBox.clone().applyMatrix4(_tmpWorldMat);
      if (!b.isEmpty()) {
        instBoxes.push(b);
        totalBox.union(b);
      }
    }
    if (totalBox.isEmpty()) return null;
    return { obj: im, box: totalBox, instBoxes };
  };

  const seenOccluderObjs = new Set<THREE.Object3D>();
  for (let r = 0; r < labelOccluderRoots.length; r++) {
    const root = labelOccluderRoots[r];
    if (!root) continue;
    root.updateMatrixWorld(true);
    root.traverse((child) => {
      if (seenOccluderObjs.has(child)) return;
      if (child.userData && child.userData.ignoreCameraOcclusion) return;
      if ((child as THREE.InstancedMesh).isInstancedMesh) {
        const entry = buildInstancedEntry(child as THREE.InstancedMesh);
        if (entry) {
          seenOccluderObjs.add(child);
          labelOccluders.push(entry);
          cameraOccluders.push(entry);
        }
      } else if ((child as THREE.Mesh).isMesh) {
        const b = new THREE.Box3().setFromObject(child);
        if (!b.isEmpty()) {
          seenOccluderObjs.add(child);
          const entry: OccluderEntry = { obj: child, box: b };
          labelOccluders.push(entry);
          cameraOccluders.push(entry);
        }
      }
    });
  }
  for (let i = 0; i < instancedOccluderMeshes.length; i++) {
    const im = instancedOccluderMeshes[i];
    if (!im || seenOccluderObjs.has(im)) continue;
    const entry = buildInstancedEntry(im);
    if (entry) {
      seenOccluderObjs.add(im);
      cameraOccluders.push(entry);
    }
  }

  const isObjectHierarchyVisible = (obj: THREE.Object3D | null): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  };
  const isValidOccluderMesh = (obj: THREE.Object3D): boolean => {
    if (!isObjectHierarchyVisible(obj)) return false;
    if (obj.userData && obj.userData.ignoreCameraOcclusion) return false;
    const mesh = obj as THREE.Mesh;
    const mat = mesh.material;
    const m = Array.isArray(mat) ? mat[0] : mat;
    if (!m || !m.visible) return false;
    if (m.transparent && (m.opacity ?? 1) < 0.75) return false;
    return true;
  };

  const _raySegBox = new THREE.Box3();
  const _rayTest = new THREE.Ray();
  const _raySegPtA = new THREE.Vector3();
  const _raySegPtB = new THREE.Vector3();
  const _broadphaseObjs: THREE.Object3D[] = [];
  const _instProxyMesh = new THREE.Mesh();
  _instProxyMesh.matrixAutoUpdate = false;
  const _broadphaseInstHits: Array<{ im: THREE.InstancedMesh; indices: number[] }> = [];

  const collectBroadphaseHits = (
    occluders: OccluderEntry[],
    startPt: THREE.Vector3,
    dir: THREE.Vector3,
    nearDist: number,
    farDist: number
  ): void => {
    _broadphaseObjs.length = 0;
    _broadphaseInstHits.length = 0;
    _raySegPtA.copy(startPt).addScaledVector(dir, nearDist);
    _raySegPtB.copy(startPt).addScaledVector(dir, farDist);
    _raySegBox.makeEmpty();
    _raySegBox.expandByPoint(_raySegPtA);
    _raySegBox.expandByPoint(_raySegPtB);
    _raySegBox.expandByScalar(0.15);
    _rayTest.set(startPt, dir);

    for (let i = 0; i < occluders.length; i++) {
      const entry = occluders[i];
      if (!entry.box.intersectsBox(_raySegBox)) continue;
      if (!isValidOccluderMesh(entry.obj)) continue;
      if (entry.instBoxes) {
        const boxes = entry.instBoxes;
        let matched: number[] | null = null;
        for (let k = 0; k < boxes.length; k++) {
          if (boxes[k].intersectsBox(_raySegBox) && _rayTest.intersectsBox(boxes[k])) {
            if (!matched) matched = [];
            matched.push(k);
          }
        }
        if (matched) {
          _broadphaseInstHits.push({ im: entry.obj as THREE.InstancedMesh, indices: matched });
        }
      } else if (_rayTest.intersectsBox(entry.box)) {
        _broadphaseObjs.push(entry.obj);
      }
    }
  };

  const _raycastProxyHits: THREE.Intersection[] = [];
  const findNearestBroadphaseHit = (
    startPt: THREE.Vector3,
    dir: THREE.Vector3,
    nearDist: number,
    farDist: number
  ): number => {
    let minHitDist = Infinity;
    _visRaycaster.set(startPt, dir);
    _visRaycaster.near = nearDist;
    _visRaycaster.far = farDist;

    if (_broadphaseObjs.length > 0) {
      _raycastProxyHits.length = 0;
      _visRaycaster.intersectObjects(_broadphaseObjs, false, _raycastProxyHits);
      for (let i = 0; i < _raycastProxyHits.length; i++) {
        if (!isValidOccluderMesh(_raycastProxyHits[i].object)) continue;
        if (_raycastProxyHits[i].distance < minHitDist) {
          minHitDist = _raycastProxyHits[i].distance;
        }
        break;
      }
    }

    for (let j = 0; j < _broadphaseInstHits.length; j++) {
      const { im, indices } = _broadphaseInstHits[j];
      if (!im.geometry.boundingSphere) im.geometry.computeBoundingSphere();
      _instProxyMesh.geometry = im.geometry;
      _instProxyMesh.material = im.material;
      for (let m = 0; m < indices.length; m++) {
        im.getMatrixAt(indices[m], _tmpInstMat);
        _instProxyMesh.matrixWorld.multiplyMatrices(im.matrixWorld, _tmpInstMat);
        _raycastProxyHits.length = 0;
        _instProxyMesh.raycast(_visRaycaster, _raycastProxyHits);
        for (let h = 0; h < _raycastProxyHits.length; h++) {
          if (_raycastProxyHits[h].distance < minHitDist) {
            minHitDist = _raycastProxyHits[h].distance;
          }
        }
      }
    }

    return minHitDist;
  };

  const isWorldPointVisible = (
    cameraPos: THREE.Vector3,
    targetPoint: THREE.Vector3,
    clearanceMargin = 0.65
  ): boolean => {
    _visDir.subVectors(targetPoint, cameraPos);
    const dist = _visDir.length();
    const farDist = dist - clearanceMargin;
    if (farDist <= 0.25) return true;
    _visDir.divideScalar(dist);
    collectBroadphaseHits(labelOccluders, cameraPos, _visDir, 0.25, farDist);
    if (_broadphaseObjs.length === 0 && _broadphaseInstHits.length === 0) return true;
    return findNearestBroadphaseHit(cameraPos, _visDir, 0.25, farDist) === Infinity;
  };

  const raycastHaramStructure = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    nearDist = 0.05,
    farDist = 300,
    outPoint?: THREE.Vector3
  ): number => {
    collectBroadphaseHits(cameraOccluders, origin, dir, nearDist, farDist);
    if (_broadphaseObjs.length === 0 && _broadphaseInstHits.length === 0) {
      return Infinity;
    }
    const hitDist = findNearestBroadphaseHit(origin, dir, nearDist, farDist);
    if (hitDist < Infinity && outPoint) {
      outPoint.copy(origin).addScaledVector(dir, hitDist);
    }
    return hitDist;
  };

  const _occDir = new THREE.Vector3();
  const _occRight = new THREE.Vector3();
  const _occTestStart = new THREE.Vector3();
  const _occTestEnd = new THREE.Vector3();
  const _occCandPos = new THREE.Vector3();
  const _occBestPos = new THREE.Vector3();
  const _occHitPos = new THREE.Vector3();
  const _occWorldUp = new THREE.Vector3(0, 1, 0);
  const _occYawOffsets = [0, 0.32, -0.32, 0.72, -0.72, 1.35, -1.35, 2.25, -2.25];
  const _occYOffsets = [0, 1.0, 2.0];
  const _occDistScales = [1.0, 0.72];
  let _prevOccValid = false;
  let _prevOccOffX = 0;
  let _prevOccOffY = 0;
  let _prevOccOffZ = 0;
  let _occReuseFrames = 0;

  const measureOcclusionAlongRay = (
    startPt: THREE.Vector3,
    endPt: THREE.Vector3,
    nearSkip = 0.28,
    endSkip = 0.18
  ): number => {
    _occDir.subVectors(endPt, startPt);
    const dist = _occDir.length();
    const farDist = dist - endSkip;
    if (farDist <= nearSkip + 0.1) return Infinity;
    _occDir.divideScalar(dist);
    collectBroadphaseHits(cameraOccluders, startPt, _occDir, nearSkip, farDist);
    if (_broadphaseObjs.length === 0 && _broadphaseInstHits.length === 0) return Infinity;
    return findNearestBroadphaseHit(startPt, _occDir, nearSkip, farDist);
  };

  const measureCameraFrustumClearance = (
    focusPt: THREE.Vector3,
    camPt: THREE.Vector3
  ): number => {
    _occDir.subVectors(camPt, focusPt);
    const dist = _occDir.length();
    if (dist < 0.5) return Infinity;
    _occRight.crossVectors(_occDir, _occWorldUp);
    if (_occRight.lengthSq() < 1e-4) {
      _occRight.set(1, 0, 0);
    } else {
      _occRight.normalize();
    }

    let minHitDist = measureOcclusionAlongRay(focusPt, camPt, 0.3, 0.15);
    if (minHitDist < Infinity) return minHitDist;

    for (let s = -1; s <= 1; s += 2) {
      _occTestStart.copy(focusPt).addScaledVector(_occRight, s * 0.36);
      _occTestEnd.copy(camPt).addScaledVector(_occRight, s * 0.72);
      const sideHit = measureOcclusionAlongRay(_occTestStart, _occTestEnd, 0.3, 0.12);
      if (sideHit < minHitDist) return sideHit;
    }

    _occTestStart.set(focusPt.x, focusPt.y + 0.38, focusPt.z);
    _occTestEnd.set(camPt.x, camPt.y + 0.35, camPt.z);
    const topHit = measureOcclusionAlongRay(_occTestStart, _occTestEnd, 0.3, 0.12);
    if (topHit < minHitDist) minHitDist = topHit;

    return minHitDist;
  };

  const resolveTourCameraOcclusion = (
    focusPoint: THREE.Vector3,
    desiredCamPos: THREE.Vector3,
    outCamPos = new THREE.Vector3(),
    minDist = 3.6,
    preferredCamPos?: THREE.Vector3,
    centerRayOnly = false
  ): THREE.Vector3 => {
    const directHitDist = centerRayOnly
      ? measureOcclusionAlongRay(focusPoint, desiredCamPos, 0.3, 0.15)
      : measureCameraFrustumClearance(focusPoint, desiredCamPos);
    if (directHitDist === Infinity) {
      _prevOccValid = false;
      _occReuseFrames = 0;
      return outCamPos.copy(desiredCamPos);
    }

    const baseDx = desiredCamPos.x - focusPoint.x;
    const baseDz = desiredCamPos.z - focusPoint.z;
    const baseHorizR = Math.hypot(baseDx, baseDz);
    const baseDist = Math.hypot(baseHorizR, desiredCamPos.y - focusPoint.y);
    if (baseDist < 0.5) {
      return outCamPos.copy(desiredCamPos);
    }

    const baseAzimuth = Math.atan2(baseDx, baseDz);
    const baseDy = desiredCamPos.y - focusPoint.y;
    const minGroundFloorY = Math.max(1.85, focusPoint.y - 0.35);
    const maxCandY =
      baseHorizR < 10.5 && desiredCamPos.y <= 4.5
        ? Math.min(focusPoint.y + 3.2, 4.45)
        : focusPoint.y + 8.5;

    if (centerRayOnly && _prevOccValid && _occReuseFrames < 6) {
      _occCandPos.set(
        focusPoint.x + _prevOccOffX,
        Math.max(minGroundFloorY, focusPoint.y + _prevOccOffY),
        focusPoint.z + _prevOccOffZ
      );
      if (measureOcclusionAlongRay(focusPoint, _occCandPos, 0.3, 0.15) === Infinity) {
        _occReuseFrames++;
        return outCamPos.copy(_occCandPos);
      }
    }

    let bestScore = Infinity;
    let foundClear = false;
    const isCandClear = (cand: THREE.Vector3): boolean =>
      centerRayOnly
        ? measureOcclusionAlongRay(focusPoint, cand, 0.3, 0.15) === Infinity
        : measureCameraFrustumClearance(focusPoint, cand) === Infinity;

    if (directHitDist > minDist + 1.15) {
      const pullDist = directHitDist - 1.15;
      const pullFrac = pullDist / baseDist;
      _occCandPos.set(
        focusPoint.x + baseDx * pullFrac,
        Math.max(minGroundFloorY, focusPoint.y + baseDy * pullFrac),
        focusPoint.z + baseDz * pullFrac
      );
      if (isCandClear(_occCandPos)) {
        foundClear = true;
        _occBestPos.copy(_occCandPos);
        const prefCost = preferredCamPos ? _occCandPos.distanceTo(preferredCamPos) * 0.55 : 0;
        bestScore = (1 - pullFrac) * 6.5 + prefCost;
      }
    }

    for (let dIdx = 0; dIdx < _occDistScales.length; dIdx++) {
      const distScale = _occDistScales[dIdx];
      const candDist = Math.max(minDist, baseDist * distScale);
      const scaleFactor = candDist / baseDist;
      const horizR = Math.max(2.6, baseHorizR * scaleFactor);
      const distPenalty = (1 - scaleFactor) * 8.0;

      if (foundClear && dIdx > 0 && bestScore <= distPenalty) break;
      if (foundClear && bestScore < 2.2) break;

      for (let yIdx = 0; yIdx < _occYOffsets.length; yIdx++) {
        const yOff = _occYOffsets[yIdx];
        const candY = Math.max(minGroundFloorY, focusPoint.y + baseDy * distScale + yOff);
        if (candY > maxCandY) continue;
        const yPenalty = Math.abs(yOff) * 1.4;
        if (foundClear && distPenalty + yPenalty >= bestScore) continue;

        for (let aIdx = 0; aIdx < _occYawOffsets.length; aIdx++) {
          const yawOff = _occYawOffsets[aIdx];
          if (dIdx === 0 && yIdx === 0 && aIdx === 0) continue;
          const flipPenalty = preferredCamPos && Math.abs(yawOff) > 1.6 ? 4.0 : 0;
          const minPossibleScore = distPenalty + yPenalty + Math.abs(yawOff) * 3.8 + flipPenalty;
          if (foundClear && minPossibleScore >= bestScore) continue;

          const az = baseAzimuth + yawOff;
          _occCandPos.set(
            focusPoint.x + Math.sin(az) * horizR,
            candY,
            focusPoint.z + Math.cos(az) * horizR
          );

          if (isCandClear(_occCandPos)) {
            const prefCost = preferredCamPos ? _occCandPos.distanceTo(preferredCamPos) * 0.55 : 0;
            const score = minPossibleScore + prefCost;
            if (!foundClear || score < bestScore) {
              foundClear = true;
              bestScore = score;
              _occBestPos.copy(_occCandPos);
              if (bestScore < 2.2) break;
            }
          }
        }
        if (foundClear && bestScore < 2.2) break;
      }
    }

    if (foundClear) {
      _prevOccValid = true;
      _prevOccOffX = _occBestPos.x - focusPoint.x;
      _prevOccOffY = _occBestPos.y - focusPoint.y;
      _prevOccOffZ = _occBestPos.z - focusPoint.z;
      _occReuseFrames = 0;
      return outCamPos.copy(_occBestPos);
    }

    _prevOccValid = false;
    _occReuseFrames = 0;
    const minSafeFrac = Math.min(0.95, Math.max(0.45, 2.3 / baseDist));
    const safeFrac = THREE.MathUtils.clamp((directHitDist - 0.95) / baseDist, minSafeFrac, 0.95);
    _occHitPos.set(
      focusPoint.x + baseDx * safeFrac,
      Math.max(minGroundFloorY, focusPoint.y + baseDy * safeFrac),
      focusPoint.z + baseDz * safeFrac
    );
    return outCamPos.copy(_occHitPos);
  };

  // =========================================================================
  // 11F. UNIFIED 2D ARCHITECTURAL OBSTACLE & WALL/COLUMN COLLISION RESOLVER
  // =========================================================================
  const staticAabbs: WallAabb[] = [
    { minX: -3.68, maxX: 3.68, minZ: -4.18, maxZ: 4.18 },
    { minX: -1.45, maxX: 1.45, minZ: 40.75, maxZ: 41.65 },
    { minX: 2.5, maxX: 3.9, minZ: 40.45, maxZ: 42.75 },
    // Expanded West King Fahd & SW Terrace Walls (open at Gate 79 z=19..29 & Gate 88 x=-65..-55)
    { minX: -86.9, maxX: -85.1, minZ: -1.5, maxZ: 19.0 },
    { minX: -86.9, maxX: -85.1, minZ: 29.0, maxZ: 48.5 },
    { minX: -86.5, maxX: -62.0, minZ: -1.8, maxZ: -0.2 },
    { minX: -86.5, maxX: -72.0, minZ: 47.2, maxZ: 48.8 },
    { minX: -72.9, maxX: -71.1, minZ: 48.0, maxZ: 68.5 },
    { minX: -72.5, maxX: -65.0, minZ: 67.1, maxZ: 68.9 },
    { minX: -55.0, maxX: -48.0, minZ: 67.1, maxZ: 68.9 },
    { minX: -48.9, maxX: -47.1, minZ: 68.0, maxZ: 84.5 },
    // Expanded South King Abdulaziz & SE Facades (open at Gate 1 x=-20.5..0.5, Gate 5 x=21..31, Gate 8 x=44.5..52.5)
    { minX: -48.2, maxX: -20.5, minZ: 83.1, maxZ: 84.9 },
    { minX: 0.5, maxX: 21.0, minZ: 83.1, maxZ: 84.9 },
    { minX: 31.0, maxX: 38.4, minZ: 83.1, maxZ: 84.9 },
    { minX: 37.3, maxX: 38.7, minZ: 73.5, maxZ: 84.5 },
    { minX: 38.0, maxX: 44.5, minZ: 73.1, maxZ: 74.9 },
    { minX: 52.5, maxX: 59.6, minZ: 73.1, maxZ: 74.9 },
    // SE Viewing Arcade beige stone piers flanking the gallery passage (x=56.1 ± 3.0, z=57.8)
    { minX: 52.8, maxX: 53.55, minZ: 57.25, maxZ: 58.35 },
    { minX: 58.65, maxX: 59.4, minZ: 57.25, maxZ: 58.35 },
    // NE Inner Hall Lower Arch Piers (x=55.2 ± 3.7, z=-60.0)
    { minX: 50.95, maxX: 52.05, minZ: -60.6, maxZ: -59.4 },
    { minX: 58.35, maxX: 59.45, minZ: -60.6, maxZ: -59.4 },
    // Masa East/West Walls & Ramps (surrounding Makkah landmarks handled dynamically when visible)
    { minX: masaX + 13.3, maxX: masaX + 14.7, minZ: -80.8, maxZ: -30.6 },
    { minX: masaX + 13.3, maxX: masaX + 14.7, minZ: -25.6, maxZ: -4.4 },
    { minX: masaX + 13.3, maxX: masaX + 14.7, minZ: 4.4, maxZ: 25.6 },
    { minX: masaX + 13.3, maxX: masaX + 14.7, minZ: 30.6, maxZ: 85.5 },
    { minX: masaX - 14.1, maxX: masaX - 4.6, minZ: 84.7, maxZ: 86.3 },
    { minX: masaX + 4.6, maxX: masaX + 14.1, minZ: 84.7, maxZ: 86.3 },
    { minX: masaX - 14.1, maxX: masaX - 4.6, minZ: -81.6, maxZ: -80.0 },
    { minX: masaX + 4.6, maxX: masaX + 14.1, minZ: -81.6, maxZ: -80.0 },
    { minX: masaX - 2.8, maxX: masaX - 2.5, minZ: -57.0, maxZ: -6.0 },
    { minX: masaX + 2.5, maxX: masaX + 2.8, minZ: -57.0, maxZ: -6.0 },
    { minX: masaX - 2.8, maxX: masaX - 2.5, minZ: 6.0, maxZ: 57.0 },
    { minX: masaX + 2.5, maxX: masaX + 2.8, minZ: 6.0, maxZ: 57.0 },
    // Inner Hall North Courtyard Wall (z = -102, open at Central Nave & Sky-Bridge Portals ±17.3..±11.7)
    { minX: -71.2, maxX: -17.1, minZ: -102.9, maxZ: -101.1 },
    { minX: -11.9, maxX: -5.6, minZ: -102.9, maxZ: -101.1 },
    { minX: 5.6, maxX: 11.9, minZ: -102.9, maxZ: -101.1 },
    { minX: 17.1, maxX: 56.2, minZ: -102.9, maxZ: -101.1 },
    // Inner Hall West Shoulder Walls (open at Gate 160 z = -86)
    { minX: -76.9, maxX: -75.1, minZ: -99.2, maxZ: -89.3 },
    { minX: -76.9, maxX: -75.1, minZ: -82.7, maxZ: -59.8 },
    { minX: -76.2, maxX: -55.8, minZ: -60.9, maxZ: -59.1 },
    // Inner Hall East Wall (open at Gate 119 z = -86)
    { minX: 55.1, maxX: 56.9, minZ: -102.2, maxZ: -89.3 },
    { minX: 55.1, maxX: 56.9, minZ: -82.7, maxZ: -74.8 },
    // Inner Hall South Walls linking into Northern Riwaq
    { minX: -56.2, maxX: -41.4, minZ: -60.9, maxZ: -59.1 },
    { minX: -36.6, maxX: -22.8, minZ: -60.9, maxZ: -59.1 },
    { minX: 19.8, maxX: 39.6, minZ: -60.9, maxZ: -59.1 },
    { minX: 44.4, maxX: 51.2, minZ: -60.9, maxZ: -59.1 },
    // Forecourt East Recessed Side Wall (trimmed flush at crescent z = -116)
    { minX: 53.1, maxX: 54.9, minZ: -116.2, maxZ: -101.8 },
    // Two East Mas'a Protruding Escalator / Service Bays
    { minX: masaX + (HARAM_DIMENSIONS.masaWidth + 1.5) / 2 - 0.3, maxX: masaX + (HARAM_DIMENSIONS.masaWidth + 1.5) / 2 + 4.1, minZ: -18.3, maxZ: -10.7 },
    { minX: masaX + (HARAM_DIMENSIONS.masaWidth + 1.5) / 2 - 0.3, maxX: masaX + (HARAM_DIMENSIONS.masaWidth + 1.5) / 2 + 4.1, minZ: 10.7, maxZ: 18.3 },
    // Marwah Northern Vestibule Wings aligned flush with Gate 25 (keeps Gate 119 clear)
    { minX: masaX - 13.6, maxX: masaX - 4.8, minZ: -81.7, maxZ: -79.9 },
    { minX: masaX + 4.8, maxX: masaX + 13.6, minZ: -81.7, maxZ: -79.9 },
    { minX: BARBER_CENTER_X - 5.65, maxX: BARBER_CENTER_X + 5.65, minZ: BARBER_CENTER_Z - 4.25, maxZ: BARBER_CENTER_Z - 3.6 },
    { minX: BARBER_CENTER_X - 5.65, maxX: BARBER_CENTER_X - 5.05, minZ: BARBER_CENTER_Z - 4.2, maxZ: BARBER_CENTER_Z + 4.2 },
    { minX: BARBER_CENTER_X + 5.05, maxX: BARBER_CENTER_X + 5.65, minZ: BARBER_CENTER_Z - 4.2, maxZ: BARBER_CENTER_Z + 4.2 },
    { minX: BARBER_CENTER_X - 5.65, maxX: BARBER_CENTER_X - 1.75, minZ: BARBER_CENTER_Z + 3.65, maxZ: BARBER_CENTER_Z + 4.25 },
    { minX: BARBER_CENTER_X + 1.75, maxX: BARBER_CENTER_X + 5.65, minZ: BARBER_CENTER_Z + 3.65, maxZ: BARBER_CENTER_Z + 4.25 },
  ];

  // South & West column circles are already registered dynamically from ctx.layout.pillarPositions.

  for (let i = 0; i < 28; i++) {
    const pz = -76.96 + i * 5.92;
    if (i !== 4 && i !== 22) {
      staticAabbs.push(
        { minX: masaX - 13.15 - 0.72, maxX: masaX - 13.15 + 0.72, minZ: pz - 0.72, maxZ: pz + 0.72 }
      );
    }
    staticAabbs.push(
      { minX: masaX + 13.15 - 0.72, maxX: masaX + 13.15 + 0.72, minZ: pz - 0.72, maxZ: pz + 0.72 }
    );
    const isSafaViewingBay = i >= 23 && i <= 25;
    const isMarwahViewingBay = i >= 1 && i <= 3;
    const isDefinedPortal = i === 4 || i === 22;
    if (isSafaViewingBay || isMarwahViewingBay) {
      staticAabbs.push(
        { minX: masaX - 14.0 - 0.52, maxX: masaX - 14.0 + 0.52, minZ: pz - 2.96, maxZ: pz - 2.15 },
        { minX: masaX - 14.0 - 0.52, maxX: masaX - 14.0 + 0.52, minZ: pz + 2.15, maxZ: pz + 2.96 }
      );
    } else if (isDefinedPortal) {
      staticAabbs.push(
        { minX: masaX - 14.0 - 0.68, maxX: masaX - 14.0 + 0.68, minZ: pz - 2.96, maxZ: pz - 1.84 },
        { minX: masaX - 14.0 - 0.68, maxX: masaX - 14.0 + 0.68, minZ: pz + 1.84, maxZ: pz + 2.96 }
      );
    } else {
      staticAabbs.push({
        minX: masaX - 14.65,
        maxX: masaX - 13.55,
        minZ: pz - 2.97,
        maxZ: pz + 2.97,
      });
    }
  }

  centralColStations.forEach((cz) => {
    [-2.65, 2.65].forEach((ox) => {
      const cx = masaX + ox;
      staticAabbs.push({ minX: cx - 0.54, maxX: cx + 0.54, minZ: cz - 0.54, maxZ: cz + 0.54 });
    });
  });

  expColCoords.forEach(([cx, cz]) => {
    staticAabbs.push({ minX: cx - 1.08, maxX: cx + 1.08, minZ: cz - 1.08, maxZ: cz + 1.08 });
  });

  minaretPlacements.forEach(({ x: mx, z: mz, tier }) => {
    const half = tier === 'colossal' ? 2.4 : tier === 'classic' ? 1.85 : 1.3;
    staticAabbs.push({ minX: mx - half, maxX: mx + half, minZ: mz - half, maxZ: mz + half });
  });

  const staticObbs: WallObb[] = [];
  const pushObb = (cx: number, cz: number, halfW: number, halfD: number, rotY: number) => {
    staticObbs.push({ cx, cz, halfW, halfD, cosR: Math.cos(rotY), sinR: Math.sin(rotY) });
  };
  wallBayCoords.forEach(([wx, wz, ry, bayW]) => {
    pushObb(wx, wz, bayW * 0.5, 0.86, ry);
  });
  curbCoords.forEach(([cx, cz, ry]) => {
    pushObb(cx, cz, 2.1, 0.28, ry);
  });
  gateJambObbs.forEach((g) => {
    pushObb(g.cx, g.cz, g.halfW, g.halfD, g.rotY);
  });
  archPierObbs.forEach((p) => {
    pushObb(p.cx, p.cz, p.halfW, p.halfD, p.rotY);
  });
  colmanRacks.forEach((r) => {
    pushObb(r.x, r.z, 1.06, 0.34, r.rotY);
  });
  drinkingFountains.forEach((f) => {
    pushObb(f.x, f.z, 1.06, 0.34, f.rotY);
  });
  mushafStands.forEach((m) => {
    pushObb(m.x, m.z, 0.56, 0.30, m.rotY);
  });
  const pushWallSegObb = (x1: number, z1: number, x2: number, z2: number, halfThick = 0.85) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.1) return;
    pushObb((x1 + x2) * 0.5, (z1 + z2) * 0.5, len * 0.5, halfThick, Math.atan2(-dz, dx));
  };

  // West Shoulder diagonal bevel
  pushWallSegObb(-76.0, -99.0, -71.0, -102.0);
  // Outer Crescent Perimeter Facades (open at Gate 100 [-8.5..8.5], Gate 104 [26..34], Gate 142 [-34..-26])
  pushWallSegObb(-12.0, -155.0, -8.5, -155.0);
  pushWallSegObb(8.5, -155.0, 12.0, -155.0);
  pushWallSegObb(12.0, -155.0, 26.0, -152.3);
  pushWallSegObb(26.0, -152.3, 27.15, -150.0, 0.78);
  pushWallSegObb(32.85, -150.0, 34.0, -150.8, 0.78);
  pushWallSegObb(34.0, -150.8, 36.0, -150.5);
  pushWallSegObb(36.0, -150.5, 54.0, -134.0);
  pushWallSegObb(54.0, -134.0, 54.0, -116.0);
  pushWallSegObb(47.0, -116.0, 54.0, -116.0);
  pushWallSegObb(-12.0, -155.0, -26.0, -152.3);
  pushWallSegObb(-34.0, -150.8, -36.0, -150.5);
  pushWallSegObb(-36.0, -150.5, -58.0, -141.0);
  pushWallSegObb(-58.0, -141.0, -78.0, -128.0);
  pushWallSegObb(-78.0, -128.0, -92.0, -112.0);
  pushWallSegObb(-92.0, -112.0, -92.0, -100.0);
  pushWallSegObb(-92.0, -100.0, -74.33, -100.0);
  // Outer Crescent Inner Courtyard Facades (open at central aisle & sky-bridge portals ±17.3..±11.7)
  pushWallSegObb(47.0, -116.0, 47.0, -123.0);
  pushWallSegObb(47.0, -123.0, 34.0, -129.0);
  pushWallSegObb(34.0, -129.0, 17.3, -131.5);
  pushWallSegObb(11.7, -132.0, 5.8, -132.0);
  pushWallSegObb(-5.8, -132.0, -11.7, -132.0);
  pushWallSegObb(-17.3, -131.5, -34.0, -129.0);
  pushWallSegObb(-34.0, -129.0, -58.0, -122.0);
  pushWallSegObb(-58.0, -122.0, -74.0, -110.0);
  pushWallSegObb(-74.0, -110.0, -74.0, -100.2);

  // East Plaza Perimeter Balustrade Walls (leaving central x=125 staircase gap z=[-20..20] open toward Eastern Plaza & Makkah Library)
  pushWallSegObb(125.0, -184.0, 125.0, -20.5, 0.62);
  pushWallSegObb(125.0, 20.5, 125.0, 130.0, 0.62);

  // Closed semicircular Bab Al-Safa (gate-13) rotunda drum collision segments (leaving doorway open at |x - masaX| < 3.5)
  {
    const safaApseZ = 85.5;
    const safaMidR = 13.4;
    const gateGapAng = 0.305;
    const safaArcs: Array<[number, number]> = [
      [0, Math.PI / 2 - gateGapAng],
      [Math.PI / 2 + gateGapAng, Math.PI],
    ];
    safaArcs.forEach(([a0, a1]) => {
      const segs = 6;
      for (let i = 0; i < segs; i++) {
        const t0 = THREE.MathUtils.lerp(a0, a1, i / segs);
        const t1 = THREE.MathUtils.lerp(a0, a1, (i + 1) / segs);
        pushWallSegObb(
          masaX + Math.cos(t0) * safaMidR,
          safaApseZ + Math.sin(t0) * safaMidR,
          masaX + Math.cos(t1) * safaMidR,
          safaApseZ + Math.sin(t1) * safaMidR,
          0.78
        );
      }
    });
  }

  const staticCircles: PillarCircle[] = [
    { x: HARAM_DIMENSIONS.maqamX, z: HARAM_DIMENSIONS.maqamZ, r: 1.08 },
    { x: -4.275, z: -4.45, r: 0.42 },
    { x: 4.275, z: -4.45, r: 0.42 },
    { x: masaX, z: 71.8, r: 4.5 },
    { x: masaX, z: -71.8, r: 4.5 },
  ];
  expCornerVerts.forEach(([vx, vz]) => {
    staticCircles.push({ x: vx, z: vz, r: 1.04 });
  });
  pillarPositions.forEach(([px, pz]) => {
    staticCircles.push({ x: px, z: pz, r: 1.08 });
  });
  umbrellaPositions.forEach(([ux, uz]) => {
    staticCircles.push({ x: ux, z: uz, r: 1.38 });
  });
  plazaLampCoords.forEach(([lx, lz]) => {
    staticCircles.push({ x: lx, z: lz, r: 0.34 });
  });

  // Register explicit open doorways & thresholds so characters funnel cleanly through gates
  const haramDoorways: DoorwayPortal[] = ctx.layout.doorways;
  haramDoorways.length = 0;
  HARAM_GATES.forEach((gate) => {
    const [gx, , gz] = gate.position;
    let yaw = 0;
    if (gate.direction === 'south' || gate.id === 'gate-8' || gate.id === 'gate-13' || gate.id === 'gate-88') yaw = 0;
    else if (gate.id === 'gate-25') yaw = Math.PI;
    else if (gate.id === 'gate-119' || gate.direction === 'east') yaw = Math.PI / 2;
    else if (gate.id === 'gate-160' || gate.id === 'gate-79') yaw = -Math.PI / 2;
    else if (gate.direction === 'north' || gate.direction === 'expansion') yaw = Math.PI;
    else yaw = Math.atan2(gx, gz);

    const nx = Math.sin(yaw);
    const nz = Math.cos(yaw);
    const tx = Math.cos(yaw);
    const tz = -Math.sin(yaw);
    const isRoyalTriArch = gate.id === 'gate-1' || gate.id === 'gate-79' || gate.id === 'gate-100';
    if (isRoyalTriArch) {
      haramDoorways.push({ x: gx, z: gz, nx, nz, clearHalfW: 3.45, approachDist: 10.5 });
    } else if (gate.isMajor) {
      haramDoorways.push({ x: gx, z: gz, nx, nz, clearHalfW: 3.42, approachDist: 9.0 });
    } else {
      haramDoorways.push({ x: gx, z: gz, nx, nz, clearHalfW: 1.95, approachDist: 8.0 });
    }
  });
  haramDoorways.push(
    { x: -14.5, z: -102.0, nx: 0, nz: 1, clearHalfW: 2.55, approachDist: 7.5 },
    { x: 14.5, z: -102.0, nx: 0, nz: 1, clearHalfW: 2.55, approachDist: 7.5 },
    { x: 0, z: -102.0, nx: 0, nz: 1, clearHalfW: 5.5, approachDist: 8.0 },
    { x: 0, z: -132.0, nx: 0, nz: 1, clearHalfW: 5.5, approachDist: 8.0 },
    { x: -14.5, z: -131.7, nx: 0, nz: 1, clearHalfW: 2.55, approachDist: 7.5 },
    { x: 14.5, z: -131.7, nx: 0, nz: 1, clearHalfW: 2.55, approachDist: 7.5 },
    { x: 55.2, z: -60.0, nx: 0, nz: 1, clearHalfW: 3.1, approachDist: 7.5 },
    { x: -39.0, z: -60.0, nx: 0, nz: 1, clearHalfW: 2.35, approachDist: 7.5 },
    { x: 42.0, z: -60.0, nx: 0, nz: 1, clearHalfW: 2.35, approachDist: 7.5 },
    { x: -1.5, z: -60.0, nx: 0, nz: 1, clearHalfW: 18.0, approachDist: 7.5 },
    { x: 56.1, z: 57.8, nx: 0, nz: 1, clearHalfW: 2.55, approachDist: 6.5 },
    { x: masaX - 14.0, z: 53.28, nx: 1, nz: 0, clearHalfW: 1.75, approachDist: 6.5 },
    { x: masaX - 14.0, z: -53.28, nx: 1, nz: 0, clearHalfW: 1.75, approachDist: 6.5 }
  );

  const landmarkDynamicAabbs: WallAabb[] = MAKKAH_SURROUNDING_LANDMARKS.map((l) => l.aabb);
  const haramColliders: ObstacleColliderSet = {
    aabbs: staticAabbs,
    obbs: staticObbs,
    circles: staticCircles,
    dynamicAabbs: landmarkDynamicAabbs,
    isDynamicActive: () => Boolean(makkahLandmarksGroup && makkahLandmarksGroup.visible),
    extraResolve: (x: number, z: number, bodyRadius: number, out: Vec2Out) => {
      const hdx = x;
      const hdz = z + 4.45;
      if (hdz <= 0) {
        const hd = Math.hypot(hdx, hdz);
        if (hd > 0.001 && hd > 3.9 - bodyRadius && hd < 4.65 + bodyRadius) {
          const targetR = hd < 4.275 ? 3.9 - bodyRadius : 4.65 + bodyRadius;
          x = (hdx / hd) * targetR;
          z = -4.45 + (hdz / hd) * targetR;
        }
      }
      out.x = x;
      out.z = z;
    },
  };
  ctx.layout.colliders = haramColliders;

  const _archResolveOut: Vec2Out = { x: 0, z: 0 };
  const resolveArchitectureCollision = (pos: THREE.Vector3, bodyRadius: number) => {
    resolveObstacles2D(pos.x, pos.z, bodyRadius, haramColliders, _archResolveOut, 3);
    pos.x = _archResolveOut.x;
    pos.z = _archResolveOut.z;
  };

  const resolveSweptArchitectureStep = (
    prevX: number,
    prevZ: number,
    candX: number,
    candZ: number,
    bodyRadius: number,
    out: Vec2Out
  ) => {
    enforceSweptNonTunnelingStep(prevX, prevZ, candX, candZ, bodyRadius, haramColliders, out, 5.0);
  };

  const _walkResolveOut = new THREE.Vector3();
  let _lastWalkPrevValid = false;
  let _lastWalkPrevX = 0;
  let _lastWalkPrevZ = 0;
  const _walkSweepOut: Vec2Out = { x: 0, z: 0 };
  const resolveWalkCollision = (
    x: number,
    z: number,
    bodyRadius = 0.72,
    out = _walkResolveOut
  ): THREE.Vector3 => {
    const onEastOuterPlaza = x > 125.5 && z >= -58 && z <= 34;
    const cx = THREE.MathUtils.clamp(
      x,
      -124,
      onEastOuterPlaza || Math.abs(z) <= 20 ? 199 : 126
    );
    const cz = THREE.MathUtils.clamp(
      z,
      cx > 126 ? -55 : -186,
      cx > 126 ? 31 : 134
    );
    if (_lastWalkPrevValid && Math.hypot(cx - _lastWalkPrevX, cz - _lastWalkPrevZ) <= 3.2) {
      enforceSweptNonTunnelingStep(
        _lastWalkPrevX,
        _lastWalkPrevZ,
        cx,
        cz,
        bodyRadius,
        haramColliders,
        _walkSweepOut,
        3.5
      );
      out.set(_walkSweepOut.x, 0, _walkSweepOut.z);
    } else {
      out.set(cx, 0, cz);
      resolveArchitectureCollision(out, bodyRadius);
    }
    _lastWalkPrevValid = true;
    _lastWalkPrevX = out.x;
    _lastWalkPrevZ = out.z;
    out.y = getHaramGroundHeightAt(out.x, out.z);
    return out;
  };

  const resolveMatafCollisions = (pos: THREE.Vector3) => {
    const clearCircularObstacle = (ox: number, oz: number, minDist: number) => {
      const dx = pos.x - ox;
      const dz = pos.z - oz;
      if (dx * dx + dz * dz >= minDist * minDist) return;
      const r = Math.hypot(pos.x, pos.z) || 1;
      const rx = pos.x / r;
      const rz = pos.z / r;
      const proj = ox * rx + oz * rz;
      const perpSq = Math.max(0, ox * ox + oz * oz - proj * proj);
      const radClear = Math.sqrt(Math.max(0, minDist * minDist - perpSq));
      if (r < proj) {
        const rIn = Math.max(0.5, proj - radClear - 0.04);
        if (rIn < r) {
          pos.x = rx * rIn;
          pos.z = rz * rIn;
        }
      } else {
        const rOut = proj + radClear + 0.04;
        if (rOut > r) {
          pos.x = rx * rOut;
          pos.z = rz * rOut;
        }
      }
    };

    clearCircularObstacle(HARAM_DIMENSIONS.maqamX, HARAM_DIMENSIONS.maqamZ, 1.52);

    const rFinal = Math.hypot(pos.x, pos.z) || 1;
    const thetaFinal = Math.atan2(pos.z, pos.x);
    const minSanctuaryR = getKaabaSanctuaryBoundaryR(thetaFinal) + 0.72;
    if (rFinal < minSanctuaryR) {
      const rx = pos.x / rFinal;
      const rz = pos.z / rFinal;
      pos.x = rx * minSanctuaryR;
      pos.z = rz * minSanctuaryR;
    }

    clearCircularObstacle(HARAM_DIMENSIONS.maqamX, HARAM_DIMENSIONS.maqamZ, 1.48);
  };

  const resolveMasaCollisions = (
    pos: THREE.Vector3,
    isGoingNorth: boolean,
    maxExtentZ = MASA_RAMP_END_Z
  ) => {
    const inCorridor = Math.abs(pos.z) < 57.5;
    const minX = inCorridor ? (isGoingNorth ? 77.15 : 61.7) : 62.2;
    const maxX = inCorridor ? (isGoingNorth ? 85.1 : 69.65) : 84.6;
    pos.x = THREE.MathUtils.clamp(pos.x, minX, maxX);
    pos.z = THREE.MathUtils.clamp(pos.z, -maxExtentZ, maxExtentZ);
  };

  ctx.terrain.isWorldPointVisible = isWorldPointVisible;
  ctx.terrain.raycastHaramStructure = raycastHaramStructure;
  ctx.terrain.resolveTourCameraOcclusion = resolveTourCameraOcclusion;
  ctx.terrain.resolveArchitectureCollision = resolveArchitectureCollision;
  ctx.terrain.resolveSweptArchitectureStep = resolveSweptArchitectureStep;
  ctx.terrain.resolveWalkCollision = resolveWalkCollision;
  ctx.terrain.resolveMatafCollisions = resolveMatafCollisions;
  ctx.terrain.resolveMasaCollisions = resolveMasaCollisions;
}
