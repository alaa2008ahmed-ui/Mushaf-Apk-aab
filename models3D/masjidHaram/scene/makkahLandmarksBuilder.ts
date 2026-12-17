import * as THREE from 'three';
import { MAKKAH_SURROUNDING_LANDMARKS } from '../masjidHaram3DData';
import { createLandmarkBillboardTexture } from '../masjidHaram3DTextures';
import { buildMakkahClockTower } from './clockTowerBuilder';
import { buildMakkahLibrary } from './makkahLibraryBuilder';
import { buildSurroundingMakkahTowers } from './surroundingTowersBuilder';
import type { HaramSceneContext } from './materialsAndContext';

export interface LandmarkLabelSpriteEntry {
  id: string;
  sprite: THREE.Sprite;
  aspect: number;
  baseScale: number;
}

export interface MakkahLandmarksBuildResult {
  makkahLandmarksGroup: THREE.Group;
  landmarkLabelsGroup: THREE.Group;
  labelSprites: LandmarkLabelSpriteEntry[];
  dispose: () => void;
}

const FOUND_BASE_Y = -1.65;

/**
 * Recursively disposes every geometry, material, and owned texture inside a Three.js group.
 */
export function disposeObjectGroup(group: THREE.Object3D): void {
  const seenGeos = new Set<THREE.BufferGeometry>();
  const seenMats = new Set<THREE.Material>();
  group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry && !seenGeos.has(mesh.geometry)) {
      seenGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const rawMat = (child as THREE.Mesh | THREE.Sprite).material;
    if (rawMat) {
      const mats = Array.isArray(rawMat) ? rawMat : [rawMat];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        if (m && !seenMats.has(m)) {
          seenMats.add(m);
          m.dispose();
        }
      }
    }
  });
  group.clear();
}

/**
 * Builds the dedicated `makkahLandmarksGroup` containing the 7 real-world
 * Makkah landmark complexes surrounding Masjid al-Haram (keeping the Northern
 * Al-Shamiyah front open), perimeter avenue separation strips, and floating Arabic labels.
 */
export function buildMakkahLandmarksGroup(ctx: HaramSceneContext): MakkahLandmarksBuildResult {
  const {
    maxAniso,
    mats: {
      whiteMarbleMat,
      stoneMat,
      goldMat,
      emissiveGoldMat,
    },
    objs: { clockHandPivots },
  } = ctx;

  // Dedicated disposable registry for all resources created exclusively for makkahLandmarksGroup
  const ownedDisposables: Array<{ dispose: () => void }> = [];
  const own = <T extends { dispose: () => void }>(res: T): T => {
    ownedDisposables.push(res);
    return res;
  };

  // Clear any legacy clock hand pivot references before attaching the new Royal Clock Tower
  clockHandPivots.length = 0;

  const makkahLandmarksGroup = new THREE.Group();
  makkahLandmarksGroup.name = 'makkahLandmarksGroup';

  // =========================================================================
  // AUTHENTIC REAL-WORLD MAKKAH ARCHITECTURAL MATERIALS & PROCEDURAL TEXTURES
  // =========================================================================
  const sidewalkMat = own(
    new THREE.MeshStandardMaterial({
      color: 0xd8cfc0,
      roughness: 0.72,
      metalness: 0.04,
    })
  );

  // Dark granite base dado shared across tower plinths
  const baseGraniteMat = own(
    new THREE.MeshStandardMaterial({
      color: 0x4b443d,
      roughness: 0.36,
      metalness: 0.16,
    })
  );

  // =========================================================================
  // SIDE 1 — SOUTH (+Z, facing King Abdulaziz Gate & South Plaza)
  // =========================================================================

  // --- 1. برج الساعة الملكي — وقف الملك عبدالعزيز (Makkah Royal Clock Tower — x=-10, z=186, peak=260) ---
  const builtClockTower = buildMakkahClockTower({
    own,
    maxAniso,
    centerX: -10,
    centerZ: 186,
    foundBaseY: FOUND_BASE_Y,
    clockHandPivots,
    sidewalkMat,
    baseGraniteMat,
    initialPreset: ctx.lighting.currentPreset ?? 'day',
  });
  ctx.objs.applyClockTowerLighting = builtClockTower.applyLighting;
  makkahLandmarksGroup.add(builtClockTower.group);

  // --- 2..7. الأبراج والفنادق المحيطة بالحرم المكي (Authentic Multi-Part Surrounding Towers) ---
  const builtSurroundingTowers = buildSurroundingMakkahTowers({
    own,
    maxAniso,
    foundBaseY: FOUND_BASE_Y,
    sidewalkMat,
    baseGraniteMat,
    whiteMarbleMat,
    stoneMat,
    goldMat,
    emissiveGoldMat,
    initialPreset: ctx.lighting.currentPreset ?? 'day',
  });
  const builtMakkahLibrary = buildMakkahLibrary({
    own,
    maxAniso,
    centerX: 166,
    centerZ: -12,
    valleyGroundY: -1.55,
    initialPreset: ctx.lighting.currentPreset ?? 'day',
  });
  makkahLandmarksGroup.add(builtMakkahLibrary.group);

  ctx.objs.applyLandmarksLighting = (preset) => {
    builtSurroundingTowers.applyLighting(preset);
    builtMakkahLibrary.applyLighting(preset);
  };
  for (let i = 0; i < builtSurroundingTowers.groups.length; i++) {
    makkahLandmarksGroup.add(builtSurroundingTowers.groups[i]);
  }

  // =========================================================================
  // 8. FLOATING BILLBOARD LABELS ABOVE ALL 7 LANDMARK COMPLEXES (THREE.Sprite)
  //    Matching Kaaba & Maqam Ibrahim badge styling: semi-transparent dark emerald,
  //    rounded corners, thin golden border, crisp bold white Arabic text.
  // =========================================================================
  const landmarkLabelsGroup = new THREE.Group();
  landmarkLabelsGroup.name = 'makkahLandmarkLabelsGroup';
  const labelSprites: LandmarkLabelSpriteEntry[] = [];

  for (let i = 0; i < MAKKAH_SURROUNDING_LANDMARKS.length; i++) {
    const spec = MAKKAH_SURROUNDING_LANDMARKS[i];
    const { texture, aspect } = createLandmarkBillboardTexture(spec.nameAr, maxAniso);
    own(texture);
    const spriteMat = own(
      new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        fog: false,
      })
    );
    const sprite = new THREE.Sprite(spriteMat);
    sprite.name = `label-${spec.id}`;
    sprite.position.set(spec.centerX, spec.labelY, spec.centerZ);
    const baseScale = spec.id === 'clock-tower' ? 14.5 : 12.2;
    sprite.scale.set(baseScale * aspect, baseScale, 1);
    sprite.center.set(0.5, 0.0);
    sprite.renderOrder = 12;
    sprite.userData.ignoreCameraOcclusion = true;
    landmarkLabelsGroup.add(sprite);
    labelSprites.push({ id: spec.id, sprite, aspect, baseScale });
  }

  makkahLandmarksGroup.add(landmarkLabelsGroup);

  const dispose = () => {
    for (let i = 0; i < ownedDisposables.length; i++) {
      try {
        ownedDisposables[i].dispose();
      } catch {}
    }
    ownedDisposables.length = 0;
    labelSprites.length = 0;
    clockHandPivots.length = 0;
    ctx.objs.applyClockTowerLighting = undefined;
    ctx.objs.applyLandmarksLighting = undefined;
    makkahLandmarksGroup.clear();
  };

  return {
    makkahLandmarksGroup,
    landmarkLabelsGroup,
    labelSprites,
    dispose,
  };
}
