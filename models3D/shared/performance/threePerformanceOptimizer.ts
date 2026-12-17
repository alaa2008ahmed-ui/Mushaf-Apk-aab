import * as THREE from 'three';

export type ShadowQualityMode = 'high' | 'medium' | 'low' | 'off';
export type GraphicsQualityPreset = 'auto' | 'high' | 'balanced' | 'eco';

export interface AdaptiveQualityState {
  tier: 0 | 1 | 2 | 3;
  maxPixelRatio: number;
  shadowMode: ShadowQualityMode;
  enableEnvMap: boolean;
  targetFpsCap: number;
  crowdDensityRatio: number;
  lodNearDist: number;
  lodMidDist: number;
  remoteAnimStride: number;
  frameCount: number;
}

const QUALITY_STORAGE_KEY = 'noor_3d_quality_preset_v3';

export function getStoredQualityPreset(): GraphicsQualityPreset {
  try {
    const val = typeof window !== 'undefined' ? window.localStorage.getItem(QUALITY_STORAGE_KEY) : null;
    if (val === 'auto' || val === 'high' || val === 'balanced' || val === 'eco') {
      return val;
    }
  } catch {
    // Ignore storage access failures in private browsing
  }
  return 'eco';
}

export function setStoredQualityPreset(preset: GraphicsQualityPreset): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(QUALITY_STORAGE_KEY, preset);
    }
  } catch {
    // Ignore storage access failures
  }
}

export function detectLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 3) return true;
  if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency > 0 && nav.hardwareConcurrency <= 4) {
    return true;
  }
  return false;
}

export function getAdaptiveTextureScale(
  preset: GraphicsQualityPreset,
  isLowEnd = detectLowEndDevice()
): number {
  if (preset === 'eco') return 0.5;
  if (preset === 'balanced') return 0.75;
  if (preset === 'high') return 1;
  return isLowEnd ? 0.55 : 1;
}

const TIER_PRESETS: Record<0 | 1 | 2 | 3, Omit<AdaptiveQualityState, 'frameCount'>> = {
  0: {
    tier: 0,
    maxPixelRatio: 1.5,
    shadowMode: 'off',
    enableEnvMap: true,
    targetFpsCap: 60,
    crowdDensityRatio: 1,
    lodNearDist: 38,
    lodMidDist: 46,
    remoteAnimStride: 2,
  },
  1: {
    tier: 1,
    maxPixelRatio: 1.3,
    shadowMode: 'off',
    enableEnvMap: true,
    targetFpsCap: 60,
    crowdDensityRatio: 0.78,
    lodNearDist: 28,
    lodMidDist: 35,
    remoteAnimStride: 3,
  },
  2: {
    tier: 2,
    maxPixelRatio: 1.1,
    shadowMode: 'off',
    enableEnvMap: false,
    targetFpsCap: 45,
    crowdDensityRatio: 0.56,
    lodNearDist: 20,
    lodMidDist: 26,
    remoteAnimStride: 4,
  },
  3: {
    tier: 3,
    maxPixelRatio: 1.0,
    shadowMode: 'off',
    enableEnvMap: false,
    targetFpsCap: 35,
    crowdDensityRatio: 0.36,
    lodNearDist: 14,
    lodMidDist: 20,
    remoteAnimStride: 6,
  },
};

export const DEFAULT_QUALITY_STATE: AdaptiveQualityState = {
  ...TIER_PRESETS[0],
  frameCount: 0,
};

/**
 * Silent background FPS & thermal monitor that adapts pixel ratio,
 * environment reflections, frame rate cap, crowd density, and LOD cutoffs smoothly.
 */
export class AdaptiveQualityController {
  readonly state: AdaptiveQualityState;
  private readonly isSoftwareGl: boolean;
  private readonly isLowEnd: boolean;
  private preset: GraphicsQualityPreset;
  private warmupRemainingSec = 2.0;
  private windowTime = 0;
  private windowFrames = 0;
  private lowFpsStreak = 0;
  private highFpsStreak = 0;
  private cooldownSec = 0;

  constructor(isSoftwareGl: boolean, preset: GraphicsQualityPreset = 'eco') {
    this.isSoftwareGl = isSoftwareGl;
    this.isLowEnd = detectLowEndDevice();
    this.preset = preset;
    this.state = { ...TIER_PRESETS[0], frameCount: 0 };
    this.applyPresetState(preset);
  }

  private applyPresetState(preset: GraphicsQualityPreset): void {
    if (this.isSoftwareGl) {
      Object.assign(this.state, {
        ...TIER_PRESETS[3],
        maxPixelRatio: 1,
        shadowMode: 'off',
        enableEnvMap: true,
      });
      return;
    }
    if (preset === 'high') {
      Object.assign(this.state, TIER_PRESETS[0]);
    } else if (preset === 'balanced') {
      Object.assign(this.state, TIER_PRESETS[1]);
    } else if (preset === 'eco') {
      Object.assign(this.state, { ...TIER_PRESETS[3], maxPixelRatio: 1 });
    } else {
      const startTier = this.isLowEnd ? 2 : 0;
      Object.assign(this.state, TIER_PRESETS[startTier]);
    }
  }

  setPreset(preset: GraphicsQualityPreset): boolean {
    this.preset = preset;
    this.lowFpsStreak = 0;
    this.highFpsStreak = 0;
    this.cooldownSec = 0;
    this.windowTime = 0;
    this.windowFrames = 0;
    this.applyPresetState(preset);
    return true;
  }

  getPreset(): GraphicsQualityPreset {
    return this.preset;
  }

  /**
   * Advances the silent FPS sampler. Returns true when quality tier changed.
   */
  recordFrame(frameDtSec: number): boolean {
    this.state.frameCount++;
    if (this.isSoftwareGl || this.preset !== 'auto') return false;
    if (frameDtSec <= 0 || frameDtSec > 0.25) return false;

    if (this.warmupRemainingSec > 0) {
      this.warmupRemainingSec -= frameDtSec;
      return false;
    }

    if (this.cooldownSec > 0) {
      this.cooldownSec -= frameDtSec;
    }

    this.windowTime += frameDtSec;
    this.windowFrames++;
    if (this.windowTime < 0.75) return false;

    const avgFps = this.windowFrames / this.windowTime;
    this.windowTime = 0;
    this.windowFrames = 0;

    if (avgFps < 30) {
      this.lowFpsStreak++;
      this.highFpsStreak = 0;
      const requiredStreak = avgFps < 20 ? 1 : 2;
      if (this.cooldownSec <= 0 && this.lowFpsStreak >= requiredStreak && this.state.tier < 3) {
        const nextTier = Math.min(3, this.state.tier + 1) as 0 | 1 | 2 | 3;
        Object.assign(this.state, TIER_PRESETS[nextTier]);
        this.lowFpsStreak = 0;
        this.cooldownSec = 2.2;
        return true;
      }
    } else if (avgFps >= 54) {
      this.lowFpsStreak = 0;
      this.highFpsStreak++;
      const minAutoTier = this.isLowEnd ? 2 : 0;
      if (this.cooldownSec <= 0 && this.highFpsStreak >= 6 && this.state.tier > minAutoTier) {
        const nextTier = Math.max(minAutoTier, this.state.tier - 1) as 0 | 1 | 2 | 3;
        Object.assign(this.state, TIER_PRESETS[nextTier]);
        this.highFpsStreak = 0;
        this.cooldownSec = 6.0;
        return true;
      }
    } else {
      this.lowFpsStreak = 0;
      this.highFpsStreak = 0;
    }

    return false;
  }
}

export function disposeTrackedItems(disposables: Array<{ dispose: () => void }>): void {
  for (let i = 0; i < disposables.length; i++) {
    try {
      disposables[i].dispose();
    } catch {
      // Ignore already-disposed items
    }
  }
  disposables.length = 0;
}

export function getCappedPixelRatio(maxPixelRatio: number, isSoftwareGl: boolean): number {
  if (isSoftwareGl) return 1;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  return Math.min(dpr, maxPixelRatio, 1.5);
}

export function applyDirectionalShadowQuality(
  renderer: THREE.WebGLRenderer,
  lights: ReadonlyArray<THREE.DirectionalLight | null | undefined>,
  _mode: ShadowQualityMode,
  _isSoftwareGl: boolean
): void {
  renderer.shadowMap.enabled = false;
  for (let i = 0; i < lights.length; i++) {
    const light = lights[i];
    if (!light) continue;
    light.castShadow = false;
  }
}

/**
 * Merges multiple BufferGeometries (indexed or non-indexed) into a single indexed BufferGeometry
 * with normalized position, normal, and uv attributes so repeated static parts render in 1 draw call.
 */
export function mergeGeometriesNormalized(
  geometries: ReadonlyArray<THREE.BufferGeometry>,
  disposeInputs = true
): THREE.BufferGeometry {
  if (geometries.length === 0) return new THREE.BufferGeometry();
  if (geometries.length === 1) {
    const single = geometries[0].clone();
    if (!single.getAttribute('normal')) single.computeVertexNormals();
    if (disposeInputs) geometries[0].dispose();
    single.computeBoundingBox();
    single.computeBoundingSphere();
    return single;
  }

  let totalVerts = 0;
  let totalIndices = 0;
  for (let i = 0; i < geometries.length; i++) {
    const g = geometries[i];
    const pos = g.getAttribute('position');
    if (!pos) continue;
    totalVerts += pos.count;
    const idx = g.getIndex();
    totalIndices += idx ? idx.count : pos.count;
  }

  if (totalVerts === 0) {
    if (disposeInputs) geometries.forEach((g) => g.dispose());
    return new THREE.BufferGeometry();
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;

  for (let gIdx = 0; gIdx < geometries.length; gIdx++) {
    const g = geometries[gIdx];
    const pos = g.getAttribute('position');
    if (!pos) {
      if (disposeInputs) g.dispose();
      continue;
    }
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const norm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    const count = pos.count;

    for (let v = 0; v < count; v++) {
      const pBase = (vOffset + v) * 3;
      positions[pBase] = pos.getX(v);
      positions[pBase + 1] = pos.getY(v);
      positions[pBase + 2] = pos.getZ(v);

      if (norm) {
        normals[pBase] = norm.getX(v);
        normals[pBase + 1] = norm.getY(v);
        normals[pBase + 2] = norm.getZ(v);
      } else {
        normals[pBase + 1] = 1;
      }

      const uvBase = (vOffset + v) * 2;
      if (uv) {
        uvs[uvBase] = uv.getX(v);
        uvs[uvBase + 1] = uv.getY(v);
      }
    }

    const idx = g.getIndex();
    if (idx) {
      for (let k = 0; k < idx.count; k++) {
        indices[iOffset++] = idx.getX(k) + vOffset;
      }
    } else {
      for (let k = 0; k < count; k++) {
        indices[iOffset++] = vOffset + k;
      }
    }

    vOffset += count;
    if (disposeInputs) g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

interface StaticMergeBucket {
  material: THREE.Material;
  geos: THREE.BufferGeometry[];
  castShadow: boolean;
  receiveShadow: boolean;
}

/**
 * Accumulates static geometry parts grouped by Material and emits 1 merged Mesh per Material.
 */
export class StaticMergeAccumulator {
  private readonly buckets = new Map<THREE.Material, StaticMergeBucket>();
  private readonly tempMat = new THREE.Matrix4();
  private readonly tempQuat = new THREE.Quaternion();
  private readonly tempEuler = new THREE.Euler();
  private readonly tempPos = new THREE.Vector3();
  private readonly tempScale = new THREE.Vector3(1, 1, 1);

  addTransformedGeometry(
    baseGeo: THREE.BufferGeometry,
    material: THREE.Material,
    matrix: THREE.Matrix4,
    castShadow = false,
    receiveShadow = false
  ): void {
    const cloned = baseGeo.clone();
    cloned.applyMatrix4(matrix);
    let bucket = this.buckets.get(material);
    if (!bucket) {
      bucket = { material, geos: [], castShadow, receiveShadow };
      this.buckets.set(material, bucket);
    } else {
      bucket.castShadow = bucket.castShadow || castShadow;
      bucket.receiveShadow = bucket.receiveShadow || receiveShadow;
    }
    bucket.geos.push(cloned);
  }

  addBox(
    material: THREE.Material,
    w: number,
    h: number,
    d: number,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
    castShadow = false,
    receiveShadow = false
  ): void {
    const g = new THREE.BoxGeometry(w, h, d);
    this.tempPos.set(px, py, pz);
    this.tempEuler.set(rx, ry, rz);
    this.tempQuat.setFromEuler(this.tempEuler);
    this.tempScale.set(1, 1, 1);
    this.tempMat.compose(this.tempPos, this.tempQuat, this.tempScale);
    this.addTransformedGeometry(g, material, this.tempMat, castShadow, receiveShadow);
    g.dispose();
  }

  addPart(
    baseGeo: THREE.BufferGeometry,
    material: THREE.Material,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
    castShadow = false,
    receiveShadow = false
  ): void {
    this.tempPos.set(px, py, pz);
    this.tempEuler.set(rx, ry, rz);
    this.tempQuat.setFromEuler(this.tempEuler);
    this.tempScale.set(sx, sy, sz);
    this.tempMat.compose(this.tempPos, this.tempQuat, this.tempScale);
    this.addTransformedGeometry(baseGeo, material, this.tempMat, castShadow, receiveShadow);
  }

  buildIntoGroup(
    targetGroup: THREE.Group,
    track: <T extends { dispose: () => void }>(item: T) => T,
    options?: { ignoreCameraOcclusion?: boolean }
  ): THREE.Mesh[] {
    const created: THREE.Mesh[] = [];
    this.buckets.forEach((bucket) => {
      if (bucket.geos.length === 0) return;
      const mergedGeo = track(mergeGeometriesNormalized(bucket.geos, true));
      const mesh = new THREE.Mesh(mergedGeo, bucket.material);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      if (options?.ignoreCameraOcclusion) {
        mesh.userData.ignoreCameraOcclusion = true;
      }
      targetGroup.add(mesh);
      created.push(mesh);
    });
    this.buckets.clear();
    return created;
  }

  buildCachedEntries(): Array<{
    material: THREE.Material;
    geo: THREE.BufferGeometry;
    castShadow: boolean;
    receiveShadow: boolean;
  }> {
    const entries: Array<{
      material: THREE.Material;
      geo: THREE.BufferGeometry;
      castShadow: boolean;
      receiveShadow: boolean;
    }> = [];
    this.buckets.forEach((bucket) => {
      if (bucket.geos.length === 0) return;
      const geo = mergeGeometriesNormalized(bucket.geos, true);
      entries.push({
        material: bucket.material,
        geo,
        castShadow: false,
        receiveShadow: false,
      });
    });
    this.buckets.clear();
    return entries;
  }
}

const TEXTURE_SLOTS = [
  'map',
  'bumpMap',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'alphaMap',
  'aoMap',
  'lightMap',
  'specularMap',
  'envMap',
] as const;

/**
 * Recursively disposes every BufferGeometry, Material, Texture, and InstancedMesh in a Three.js Scene
 * plus optional extra disposable handles, preventing GPU/RAM leaks on scene switch.
 */
export function disposeSceneResources(
  scene: THREE.Scene,
  extraDisposables?: ReadonlyArray<{ dispose: () => void }>,
  renderer?: THREE.WebGLRenderer
): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTexs = new Set<THREE.Texture>();

  const disposeMat = (mat: THREE.Material | null | undefined) => {
    if (!mat || disposedMats.has(mat)) return;
    disposedMats.add(mat);
    const matRecord = mat as unknown as Record<string, unknown>;
    for (let i = 0; i < TEXTURE_SLOTS.length; i++) {
      const tex = matRecord[TEXTURE_SLOTS[i]];
      if (tex instanceof THREE.Texture && !disposedTexs.has(tex)) {
        disposedTexs.add(tex);
        tex.dispose();
      }
    }
    mat.dispose();
  };

  scene.traverse((obj) => {
    const meshLike = obj as THREE.Mesh & { isInstancedMesh?: boolean; dispose?: () => void };
    if (meshLike.isInstancedMesh && typeof meshLike.dispose === 'function') {
      meshLike.dispose();
    }
    if (meshLike.geometry && !disposedGeos.has(meshLike.geometry)) {
      disposedGeos.add(meshLike.geometry);
      meshLike.geometry.dispose();
    }
    const mat = meshLike.material;
    if (Array.isArray(mat)) {
      for (let i = 0; i < mat.length; i++) disposeMat(mat[i]);
    } else if (mat) {
      disposeMat(mat);
    }
  });

  if (extraDisposables) {
    for (let i = 0; i < extraDisposables.length; i++) {
      try {
        extraDisposables[i].dispose();
      } catch {
        // Ignore already-disposed items
      }
    }
  }

  scene.environment = null;
  scene.background = null;
  scene.clear();
  if (renderer && renderer.renderLists) {
    renderer.renderLists.dispose();
  }
}
