import * as THREE from 'three';
import { HaramGateInfo } from './masjidHaram3DData';
import { StaticMergeAccumulator } from '../shared/performance/threePerformanceOptimizer';

export type MinaretTier = 'colossal' | 'classic' | 'small';

export interface HaramArchMaterials {
  stoneMat: THREE.Material;
  whiteMarbleMat: THREE.Material;
  warmGraniteMat: THREE.Material;
  darkMarbleMat: THREE.Material;
  goldMat: THREE.Material;
  emissiveGoldMat: THREE.Material;
  bronzeMat: THREE.Material;
  mashrabiyaMat: THREE.Material;
  domeMat: THREE.Material;
  lampGlowMat: THREE.Material;
  roofMatStandard: THREE.Material;
  roofMatAccent: THREE.Material;
  columnMarbleMat: THREE.Material;
  darkGranitePlinthMat: THREE.Material;
  columnBrassVentMat: THREE.Material;
  ceilingCofferMat: THREE.Material;
  domeSoffitMat: THREE.Material;
  roofWhiteMarbleMat: THREE.Material;
  roofStoneMat: THREE.Material;
  roofGoldMat: THREE.Material;
  roofDomeMat: THREE.Material;
  roofMashrabiyaMat: THREE.Material;
  roofLampGlowMat: THREE.Material;
  rooftopWalkwayMat: THREE.Material;
  mushafWoodMat: THREE.Material;
  mushafPageMat: THREE.Material;
}

export interface HaramArchContext {
  mats: HaramArchMaterials;
  track: <T extends { dispose: () => void }>(item: T) => T;
  isSoftwareGl: boolean;
  geoCache?: Map<string, THREE.BufferGeometry>;
}

/**
 * Builds an authentic multi-tier Makkah Masjid al-Haram minaret matching the real
 * architectural hierarchy:
 * - 'colossal': 135m-class 3rd Expansion (King Abdullah) 3-balcony minarets (~69m scene height)
 * - 'classic': 89m-class Saudi Grand Portal 2-balcony minarets (~46m scene height)
 * - 'small': Smaller secondary portal & corner minarets/turrets (~27m scene height)
 *
 * Uses StaticMergeAccumulator + per-tier caching so each minaret renders in ~7 merged draw calls
 * (down from ~30) and all minarets of the same tier share geometry buffers.
 */
export function createMakkahMinaretBuilder(ctx: HaramArchContext) {
  const { mats, track, isSoftwareGl } = ctx;
  const {
    stoneMat,
    whiteMarbleMat,
    warmGraniteMat,
    goldMat,
    emissiveGoldMat,
    mashrabiyaMat,
    domeMat,
    lampGlowMat,
  } = mats;

  const tierMergedCache = new Map<
    MinaretTier,
    Array<{ material: THREE.Material; geo: THREE.BufferGeometry; castShadow: boolean }>
  >();

  const getTierBlueprint = (tier: MinaretTier) => {
    const cached = tierMergedCache.get(tier);
    if (cached) return cached;

    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const unitOct = new THREE.CylinderGeometry(1, 1, 1, 8);
    const unitDodec = new THREE.CylinderGeometry(1, 1, 1, 12);
    const unitCol = new THREE.CylinderGeometry(0.11, 0.13, 1, 8);
    const unitCorbel = new THREE.CylinderGeometry(1.38, 0.92, 1, 12);
    const unitBalcDeck = new THREE.CylinderGeometry(1.42, 1.38, 1, 12);
    const unitBalcRail = new THREE.CylinderGeometry(1.42, 1.42, 1, 12, 1, true);
    const unitCollar = new THREE.TorusGeometry(1, 0.14, 6, 16);
    const unitSpire = new THREE.CylinderGeometry(0.06, 0.13, 1, 8);
    const unitOrb = new THREE.SphereGeometry(0.24, 10, 8);
    const unitCrescent = new THREE.TorusGeometry(0.55, 0.12, 8, 16, Math.PI * 1.45);
    const unitCupola = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const unitArchCrown = new THREE.TorusGeometry(0.45, 0.08, 6, 12, Math.PI);

    const acc = new StaticMergeAccumulator();

    const addCupolaRibs = (baseY: number, radius: number, ribCount: number) => {
      acc.addPart(unitCupola, domeMat, 0, baseY, 0, 0, 0, 0, radius, radius * 1.32, radius);
      acc.addPart(unitCollar, goldMat, 0, baseY + 0.05, 0, Math.PI / 2, 0, 0, radius * 1.03, radius * 1.03, 0.85);
      if (!isSoftwareGl) {
        for (let i = 0; i < ribCount; i++) {
          const a = (i / ribCount) * Math.PI * 2;
          acc.addPart(
            unitBox,
            whiteMarbleMat,
            Math.cos(a) * radius * 0.68,
            baseY + radius * 0.52,
            Math.sin(a) * radius * 0.68,
            0,
            -a,
            0.58,
            radius * 0.09,
            radius * 1.18,
            radius * 0.16
          );
        }
      }
    };

    const addLanternPavilion = (baseY: number, height: number, radius: number) => {
      acc.addPart(unitOct, whiteMarbleMat, 0, baseY + 0.22, 0, 0, 0, 0, radius * 1.08, 0.45, radius * 1.08);
      acc.addPart(unitOct, lampGlowMat, 0, baseY + height * 0.48, 0, 0, 0, 0, radius * 0.52, height * 0.82, radius * 0.52);
      const colCount = 8;
      for (let i = 0; i < colCount; i++) {
        const a = (i / colCount) * Math.PI * 2;
        acc.addPart(
          unitCol,
          whiteMarbleMat,
          Math.cos(a) * radius * 0.88,
          baseY + height * 0.48,
          Math.sin(a) * radius * 0.88,
          0,
          0,
          0,
          radius * 1.1,
          height * 0.88,
          radius * 1.1
        );
      }
      acc.addPart(unitOct, goldMat, 0, baseY + height - 0.15, 0, 0, 0, 0, radius * 1.05, 0.55, radius * 1.05);
    };

    const addBalcony = (y: number, radius: number, corbelH: number) => {
      acc.addPart(unitCorbel, whiteMarbleMat, 0, y - corbelH * 0.5, 0, 0, 0, 0, radius * 0.72, corbelH, radius * 0.72);
      acc.addPart(unitBalcDeck, stoneMat, 0, y + 0.21, 0, 0, 0, 0, radius * 0.74, 0.42, radius * 0.74);
      acc.addPart(unitBalcRail, whiteMarbleMat, 0, y + 0.85, 0, 0, 0, 0, radius * 0.73, 0.92, radius * 0.73);
      acc.addPart(unitCollar, goldMat, 0, y + 1.32, 0, Math.PI / 2, 0, 0, radius * 1.04, radius * 1.04, 0.75);
    };

    const addFinial = (baseY: number, scale: number) => {
      const spireH = 4.2 * scale;
      acc.addPart(unitSpire, emissiveGoldMat, 0, baseY + spireH * 0.5, 0, 0, 0, 0, scale, spireH, scale);
      [0.24, 0.50, 0.72].forEach((f, idx) => {
        const s = scale * (1.18 - idx * 0.24);
        acc.addPart(unitOrb, emissiveGoldMat, 0, baseY + spireH * f, 0, 0, 0, 0, s, s * 0.85, s);
      });
      acc.addPart(unitCrescent, emissiveGoldMat, 0, baseY + spireH + 0.35 * scale, 0, 0, 0, Math.PI * 0.78, scale * 1.12, scale * 1.12, scale * 1.12);
    };

    if (tier === 'colossal') {
      const baseW = 3.6;
      const baseH = 17.2;
      acc.addPart(unitBox, warmGraniteMat, 0, 1.1, 0, 0, 0, 0, baseW + 0.55, 2.2, baseW + 0.55);
      acc.addPart(unitBox, stoneMat, 0, baseH / 2, 0, 0, 0, 0, baseW, baseH, baseW, false);
      acc.addPart(unitBox, mashrabiyaMat, 0, 9.2, 0, 0, 0, 0, baseW + 0.12, 10.2, 1.65);
      acc.addPart(unitBox, mashrabiyaMat, 0, 9.2, 0, 0, 0, 0, 1.65, 10.2, baseW + 0.12);
      // Raised rooftop marble collar plinth sitting cleanly above roof deck (y=14.6..16.2)
      acc.addPart(unitBox, warmGraniteMat, 0, 15.15, 0, 0, 0, 0, baseW + 0.88, 0.72, baseW + 0.88);
      acc.addPart(unitBox, whiteMarbleMat, 0, 15.85, 0, 0, 0, 0, baseW + 0.68, 0.68, baseW + 0.68);
      acc.addPart(unitBox, whiteMarbleMat, 0, baseH + 0.38, 0, 0, 0, 0, baseW + 0.48, 0.78, baseW + 0.48);
      acc.addPart(unitBox, goldMat, 0, baseH + 0.88, 0, 0, 0, 0, baseW + 0.54, 0.28, baseW + 0.54);

      acc.addPart(unitOct, stoneMat, 0, 25.2, 0, 0, 0, 0, 1.65, 15.2, 1.65, false);
      acc.addPart(unitOct, mashrabiyaMat, 0, 25.2, 0, 0, 0, 0, 1.7, 10.6, 1.7);
      addBalcony(32.9, 2.15, 1.4);

      acc.addPart(unitDodec, stoneMat, 0, 39.7, 0, 0, 0, 0, 1.35, 12.6, 1.35, false);
      acc.addPart(unitCollar, goldMat, 0, 40.2, 0, Math.PI / 2, 0, 0, 1.42, 1.42, 0.9);
      addBalcony(46.0, 1.82, 1.2);

      acc.addPart(unitDodec, whiteMarbleMat, 0, 50.1, 0, 0, 0, 0, 1.08, 7.2, 1.08);
      addBalcony(53.7, 1.52, 0.98);
      addLanternPavilion(54.1, 5.8, 1.18);
      addCupolaRibs(60.0, 1.24, 10);
      addFinial(61.6, 1.25);
    } else if (tier === 'classic') {
      const baseW = 2.8;
      const baseH = 15.6;
      acc.addPart(unitBox, warmGraniteMat, 0, 0.95, 0, 0, 0, 0, baseW + 0.44, 1.9, baseW + 0.44);
      acc.addPart(unitBox, stoneMat, 0, baseH / 2, 0, 0, 0, 0, baseW, baseH, baseW, false);
      acc.addPart(unitBox, mashrabiyaMat, 0, 8.1, 0, 0, 0, 0, baseW + 0.1, 8.6, 1.25);
      acc.addPart(unitBox, mashrabiyaMat, 0, 8.1, 0, 0, 0, 0, 1.25, 8.6, baseW + 0.1);
      // Raised rooftop marble collar plinth sitting cleanly above roof deck (y=14.4..15.8)
      acc.addPart(unitBox, warmGraniteMat, 0, 14.75, 0, 0, 0, 0, baseW + 0.74, 0.65, baseW + 0.74);
      acc.addPart(unitBox, whiteMarbleMat, 0, baseH + 0.31, 0, 0, 0, 0, baseW + 0.46, 0.64, baseW + 0.46);
      acc.addPart(unitBox, goldMat, 0, baseH + 0.72, 0, 0, 0, 0, baseW + 0.52, 0.24, baseW + 0.52);

      acc.addPart(unitOct, stoneMat, 0, 21.8, 0, 0, 0, 0, 1.32, 12.0, 1.32, false);
      acc.addPart(unitOct, mashrabiyaMat, 0, 21.9, 0, 0, 0, 0, 1.36, 8.0, 1.36);
      addBalcony(27.8, 1.72, 1.12);

      acc.addPart(unitDodec, stoneMat, 0, 32.8, 0, 0, 0, 0, 1.02, 9.2, 1.02, false);
      acc.addPart(unitCollar, goldMat, 0, 33.1, 0, Math.PI / 2, 0, 0, 1.08, 1.08, 0.75);
      addBalcony(37.4, 1.4, 0.92);
      addLanternPavilion(37.8, 4.5, 0.96);
      addCupolaRibs(42.4, 1.02, 8);
      addFinial(43.7, 0.94);
    } else {
      const baseW = 2.05;
      const baseH = 14.9;
      acc.addPart(unitBox, warmGraniteMat, 0, 0.75, 0, 0, 0, 0, baseW + 0.34, 1.5, baseW + 0.34);
      acc.addPart(unitBox, stoneMat, 0, baseH / 2, 0, 0, 0, 0, baseW, baseH, baseW, false);
      acc.addPart(unitArchCrown, goldMat, 0, 10.4, baseW * 0.51, 0, 0, 0, 0.95, 0.95, 0.95);
      acc.addPart(unitBox, warmGraniteMat, 0, 14.3, 0, 0, 0, 0, baseW + 0.62, 0.58, baseW + 0.62);
      acc.addPart(unitBox, whiteMarbleMat, 0, baseH + 0.24, 0, 0, 0, 0, baseW + 0.36, 0.52, baseW + 0.36);

      acc.addPart(unitOct, stoneMat, 0, 18.8, 0, 0, 0, 0, 0.92, 7.6, 0.92);
      acc.addPart(unitOct, mashrabiyaMat, 0, 18.8, 0, 0, 0, 0, 0.96, 4.8, 0.96);
      addBalcony(22.6, 1.22, 0.78);
      addLanternPavilion(22.9, 3.2, 0.74);
      addCupolaRibs(26.2, 0.8, 6);
      addFinial(27.2, 0.68);
    }

    const entries = acc.buildCachedEntries().map((e) => ({
      material: e.material,
      geo: track(e.geo),
      castShadow: e.castShadow,
    }));

    [
      unitBox,
      unitOct,
      unitDodec,
      unitCol,
      unitCorbel,
      unitBalcDeck,
      unitBalcRail,
      unitCollar,
      unitSpire,
      unitOrb,
      unitCrescent,
      unitCupola,
      unitArchCrown,
    ].forEach((u) => u.dispose());

    tierMergedCache.set(tier, entries);
    return entries;
  };

  return (x: number, z: number, tier: MinaretTier, heightMult = 1): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const blueprint = getTierBlueprint(tier);
    for (let i = 0; i < blueprint.length; i++) {
      const part = blueprint[i];
      const mesh = new THREE.Mesh(part.geo, part.material);
      mesh.castShadow = false;
      g.add(mesh);
    }
    g.scale.set(1, heightMult, 1);
    return g;
  };
}

/**
 * Builds an authentic multi-sided clerestory drum + sculpted ribbed Saudi dome + golden finial.
 * Merges engaged clerestory pilasters and meridional ribs into single cached geometries per dome signature.
 */
export function createSaudiRibbedDome(
  ctx: HaramArchContext,
  radius: number,
  drumHeight: number,
  options?: {
    ribCount?: number;
    finialScale?: number;
    sideSegments?: number;
    drumMat?: THREE.Material;
    domeMat?: THREE.Material;
    useRoofMats?: boolean;
  }
): THREE.Group {
  const { mats, track, isSoftwareGl, geoCache } = ctx;
  const g = new THREE.Group();
  const segs = options?.sideSegments ?? 16;
  const ribCount = options?.ribCount ?? 16;
  const finialScale = options?.finialScale ?? Math.max(0.75, radius / 6.5);
  const useRoof = options?.useRoofMats ?? true;

  const marbleM = useRoof ? mats.roofWhiteMarbleMat : mats.whiteMarbleMat;
  const stoneM = useRoof ? mats.roofStoneMat : mats.stoneMat;
  const goldM = useRoof ? mats.roofGoldMat : mats.goldMat;
  const mashM = useRoof ? mats.roofMashrabiyaMat : mats.mashrabiyaMat;
  const drumBodyMat = options?.drumMat ?? stoneM;
  const domeShellMat = options?.domeMat ?? (useRoof ? mats.roofDomeMat : mats.domeMat);

  const getGeo = (key: string, factory: () => THREE.BufferGeometry): THREE.BufferGeometry => {
    if (!geoCache) return track(factory());
    let geo = geoCache.get(key);
    if (!geo) {
      geo = track(factory());
      geoCache.set(key, geo);
    }
    return geo;
  };
  const domeKey = `${radius.toFixed(2)}:${drumHeight.toFixed(2)}:${segs}:${finialScale.toFixed(2)}`;

  // Lower stone plinth drum
  const drumBase = new THREE.Mesh(
    getGeo(`dBase:${domeKey}`, () => new THREE.CylinderGeometry(radius * 1.04, radius * 1.07, drumHeight * 0.35, segs)),
    marbleM
  );
  drumBase.position.y = drumHeight * 0.175;
  g.add(drumBase);

  // Clerestory windowed drum (open bottom so interior cupola soffit is visible from below)
  const clerestoryDrum = new THREE.Mesh(
    getGeo(`dClerestory:${domeKey}`, () => new THREE.CylinderGeometry(radius * 1.0, radius * 1.03, drumHeight * 0.65, segs, 1, true)),
    drumBodyMat
  );
  clerestoryDrum.position.y = drumHeight * 0.675;
  g.add(clerestoryDrum);

  // Recessed arched mashrabiya clerestory strip
  const windowBand = new THREE.Mesh(
    getGeo(`dWinBand:${domeKey}`, () => new THREE.CylinderGeometry(radius * 1.015, radius * 1.015, drumHeight * 0.42, segs, 1, true)),
    mashM
  );
  windowBand.position.y = drumHeight * 0.66;
  g.add(windowBand);

  // Engaged stone pilasters dividing clerestory windows — merged into 1 draw call
  const mergedPiersGeo = getGeo(`dPiersMerged:${domeKey}`, () => {
    const unitPier = new THREE.BoxGeometry(radius * 0.13, drumHeight * 0.72, radius * 0.12);
    const acc = new StaticMergeAccumulator();
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      acc.addPart(
        unitPier,
        stoneM,
        Math.cos(a) * radius * 0.99,
        drumHeight * 0.66,
        Math.sin(a) * radius * 0.99,
        0,
        -a + Math.PI / 2,
        0
      );
    }
    unitPier.dispose();
    return acc.buildCachedEntries()[0]?.geo ?? new THREE.BufferGeometry();
  });
  g.add(new THREE.Mesh(mergedPiersGeo, stoneM));

  // Stepped golden & white marble cornice collar
  const cornice = new THREE.Mesh(
    getGeo(`dCornice:${domeKey}`, () => new THREE.CylinderGeometry(radius * 1.08, radius * 1.02, 0.55, segs, 1, true)),
    marbleM
  );
  cornice.position.y = drumHeight + 0.18;
  const goldFrieze = new THREE.Mesh(
    getGeo(`dGoldFrieze:${domeKey}`, () => new THREE.TorusGeometry(radius * 1.04, 0.16, 6, segs)),
    goldM
  );
  goldFrieze.rotation.x = Math.PI / 2;
  goldFrieze.position.y = drumHeight + 0.42;

  // Inner gilded drum springline ring visible from below
  const innerDrumRing = new THREE.Mesh(
    getGeo(`dInnerRing:${domeKey}`, () => new THREE.TorusGeometry(radius * 0.94, Math.max(0.08, radius * 0.025), 6, Math.max(16, segs))),
    goldM
  );
  innerDrumRing.rotation.x = Math.PI / 2;
  innerDrumRing.position.y = drumHeight * 0.35;
  g.add(cornice, goldFrieze, innerDrumRing);

  // Sculpted dome exterior shell
  const domeMesh = new THREE.Mesh(
    getGeo(`dShell:${radius.toFixed(2)}`, () => new THREE.SphereGeometry(radius * 0.98, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2)),
    domeShellMat
  );
  domeMesh.scale.set(1, 0.92, 1);
  domeMesh.position.y = drumHeight + 0.38;
  g.add(domeMesh);

  // Ornate carved & gilded interior cupola soffit visible when orbiting inside beneath the dome
  const innerSoffitMesh = new THREE.Mesh(
    getGeo(`dInnerSoffit:${radius.toFixed(2)}`, () => new THREE.SphereGeometry(radius * 0.945, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2)),
    mats.domeSoffitMat
  );
  innerSoffitMesh.scale.set(1, 0.90, 1);
  innerSoffitMesh.position.y = drumHeight + 0.36;
  g.add(innerSoffitMesh);

  // Meridional architectural ribs crowning the dome — merged into 1 draw call
  if (!isSoftwareGl && ribCount > 0) {
    const mergedRibsGeo = getGeo(`dRibsMerged:${domeKey}:${ribCount}`, () => {
      const ribGeo = new THREE.TorusGeometry(radius * 0.985, Math.max(0.08, radius * 0.024), 5, 16, Math.PI);
      const acc = new StaticMergeAccumulator();
      for (let i = 0; i < ribCount / 2; i++) {
        acc.addPart(
          ribGeo,
          marbleM,
          0,
          drumHeight + 0.38,
          0,
          0,
          (i / (ribCount / 2)) * Math.PI,
          0,
          1,
          0.92,
          1
        );
      }
      ribGeo.dispose();
      return acc.buildCachedEntries()[0]?.geo ?? new THREE.BufferGeometry();
    });
    g.add(new THREE.Mesh(mergedRibsGeo, marbleM));
  }

  // Sculpted white marble keystone medallion sealing the dome pole & meridional rib convergence
  const ribTube = Math.max(0.08, radius * 0.024);
  const domeTopY = drumHeight + 0.38 + (radius * 0.985 + ribTube) * 0.92;
  const keystone = new THREE.Mesh(
    getGeo(
      `dKeystone:${domeKey}`,
      () => new THREE.CylinderGeometry(radius * 0.22, radius * 0.29, 0.28, Math.max(16, segs))
    ),
    marbleM
  );
  keystone.position.y = domeTopY - 0.03;

  // Raised golden apex collar, orb pedestal, spire shaft, & crescent clear above dome surface
  const finialBaseY = domeTopY + 0.11;
  const apexCollar = new THREE.Mesh(
    getGeo(
      `dApexCollar:${domeKey}`,
      () => new THREE.TorusGeometry(radius * 0.21, Math.max(0.055, radius * 0.016), 8, 18)
    ),
    goldM
  );
  apexCollar.rotation.x = Math.PI / 2;
  apexCollar.position.y = finialBaseY;

  const apexCapH = 0.42;
  const apexCap = new THREE.Mesh(
    getGeo(`dApex:${radius.toFixed(2)}`, () => new THREE.CylinderGeometry(radius * 0.14, radius * 0.21, apexCapH, 16)),
    goldM
  );
  apexCap.position.y = finialBaseY + apexCapH * 0.5;

  const orb1Y = finialBaseY + apexCapH + 0.18 * finialScale;
  const orb1 = new THREE.Mesh(
    getGeo(`dOrb1:${finialScale.toFixed(2)}`, () => new THREE.SphereGeometry(0.24 * finialScale, 12, 10)),
    goldM
  );
  orb1.position.y = orb1Y;

  const spireH = 2.4 * finialScale;
  const spireBaseY = orb1Y + 0.14 * finialScale;
  const spire = new THREE.Mesh(
    getGeo(`dSpire:${finialScale.toFixed(2)}`, () => new THREE.CylinderGeometry(0.08 * finialScale, 0.20 * finialScale, spireH, 10)),
    goldM
  );
  spire.position.y = spireBaseY + spireH * 0.5;

  const orb2 = new THREE.Mesh(
    getGeo(`dOrb2:${finialScale.toFixed(2)}`, () => new THREE.SphereGeometry(0.16 * finialScale, 10, 8)),
    goldM
  );
  orb2.position.y = spireBaseY + spireH * 0.54;

  const crescent = new THREE.Mesh(
    getGeo(
      `dCrescent:${finialScale.toFixed(2)}`,
      () => new THREE.TorusGeometry(0.42 * finialScale, 0.09 * finialScale, 8, 16, Math.PI * 1.45)
    ),
    goldM
  );
  crescent.position.y = spireBaseY + spireH + 0.26 * finialScale;
  crescent.rotation.z = Math.PI * 0.78;

  g.add(keystone, apexCollar, apexCap, orb1, spire, orb2, crescent);
  return g;
}

/**
 * Normalizes top/bottom planar UVs on extruded or box roof/ceiling slabs to clean
 * world-meter tiling so coffered Islamic ceiling patterns and rooftop marble tiles
 * render crisply without stretching or UV-coordinate blowout.
 */
export function applyWorldPlanarUvs(
  geo: THREE.BufferGeometry,
  tileWorldSize: number,
  offsetX = 0,
  offsetZ = 0
): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  const uv = geo.getAttribute('uv');
  if (!pos || !uv) return geo;
  const inv = 1 / Math.max(0.5, tileWorldSize);
  for (let i = 0; i < uv.count; i++) {
    const px = pos.getX(i) + offsetX;
    const py = pos.getY(i);
    const pz = pos.getZ(i) + offsetZ;
    const ny = norm ? Math.abs(norm.getY(i)) : 1;
    if (ny > 0.45) {
      uv.setXY(i, px * inv, -pz * inv);
    } else {
      const nx = norm ? Math.abs(norm.getX(i)) : 0;
      uv.setXY(i, (nx > 0.5 ? pz : px) * inv, py * inv);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

export interface HaramColumnSpec {
  key: string;
  totalHeight: number;
  baseRadius: number;
  topRadius: number;
  shaftShape?: 'cylindrical' | 'octagonal';
  plinthHeight?: number;
  plinthRadius?: number;
  capitalHeight?: number;
  abacusSize?: number;
  hvacHeight?: number;
  hasSecondHvac?: number;
  radialSegments?: number;
}

export interface HaramColumnGeometries {
  plinthGeo: THREE.BufferGeometry;
  baseTrimGeo: THREE.BufferGeometry;
  shaftGeo: THREE.BufferGeometry;
  hvacGeo: THREE.BufferGeometry;
  capitalGeo: THREE.BufferGeometry;
  abacusGeo: THREE.BufferGeometry;
  plinthH: number;
  shaftStartY: number;
  shaftEndY: number;
  capH: number;
  abacusY: number;
}

/**
 * Generates authentic sculpted multi-part Makkah Masjid al-Haram column geometries:
 * 1. Stepped octagonal Emperador granite plinth pedestal
 * 2. Sculpted brushed-brass scotia & torus base collar
 * 3. Entasis-profiled creamy Makkah marble shaft (cylindrical or octagonal faceted)
 * 4. Iconic circular slotted brass HVAC ventilation diffuser grille wrapping shaft at ~2.5m
 * 5. Carved tiered muqarnas / floral acanthus-palm gilded capital
 * 6. Stepped cruciform-square white marble abacus & arch impost block
 */
export function createHaramColumnGeometries(
  ctx: HaramArchContext,
  spec: HaramColumnSpec
): HaramColumnGeometries {
  const { track, geoCache, isSoftwareGl } = ctx;
  const isOct = spec.shaftShape === 'octagonal';
  const rSeg = isOct ? 8 : (spec.radialSegments ?? (isSoftwareGl ? 12 : 18));
  const octRotY = isOct ? Math.PI / 8 : 0;
  const plinthH = spec.plinthHeight ?? 1.08;
  const plinthR = spec.plinthRadius ?? spec.baseRadius * 1.38;
  const capH = spec.capitalHeight ?? spec.baseRadius * 1.55;
  const abacusH = Math.max(0.28, spec.baseRadius * 0.55);
  const abacusS = spec.abacusSize ?? spec.topRadius * 3.05;

  const baseTrimH = 0.22;
  const shaftStartY = plinthH + baseTrimH * 0.85;
  const abacusCenterY = spec.totalHeight - abacusH * 0.5;
  const capBottomY = spec.totalHeight - abacusH - capH;
  const shaftEndY = capBottomY + 0.05;
  const shaftH = Math.max(1.5, shaftEndY - shaftStartY);

  const getGeo = (subKey: string, factory: () => THREE.BufferGeometry): THREE.BufferGeometry => {
    const k = `hcol:${spec.key}:${spec.shaftShape ?? 'cyl'}:${subKey}`;
    if (!geoCache) return track(factory());
    let geo = geoCache.get(k);
    if (!geo) {
      geo = track(factory());
      geoCache.set(k, geo);
    }
    return geo;
  };

  // 1. Stepped octagonal Emperador dark granite pedestal (footing + beveled dado)
  const plinthGeo = getGeo('plinth', () => {
    const acc = new StaticMergeAccumulator();
    const g1 = new THREE.CylinderGeometry(plinthR * 1.08, plinthR * 1.12, plinthH * 0.26, 8);
    const g2 = new THREE.CylinderGeometry(plinthR * 0.94, plinthR * 1.03, plinthH * 0.62, 8);
    const g3 = new THREE.CylinderGeometry(spec.baseRadius * 1.18, plinthR * 0.94, plinthH * 0.14, 8);
    acc.addPart(g1, ctx.mats.darkGranitePlinthMat, 0, plinthH * 0.13, 0, 0, Math.PI / 8, 0);
    acc.addPart(g2, ctx.mats.darkGranitePlinthMat, 0, plinthH * 0.56, 0, 0, Math.PI / 8, 0);
    acc.addPart(g3, ctx.mats.darkGranitePlinthMat, 0, plinthH * 0.93, 0, 0, Math.PI / 8, 0);
    g1.dispose();
    g2.dispose();
    g3.dispose();
    return acc.buildCachedEntries()[0]?.geo ?? new THREE.BufferGeometry();
  });

  // 2. Brass scotia-torus base & capital neck collar bands
  const baseTrimGeo = getGeo('baseTrim', () => {
    const acc = new StaticMergeAccumulator();
    const lowerRing = new THREE.CylinderGeometry(spec.baseRadius * 1.12, spec.baseRadius * 1.22, baseTrimH, rSeg);
    const torusB = new THREE.TorusGeometry(spec.baseRadius * 1.15, spec.baseRadius * 0.10, 6, rSeg);
    const neckRing = new THREE.TorusGeometry(spec.topRadius * 1.08, spec.topRadius * 0.11, 6, rSeg);
    acc.addPart(lowerRing, ctx.mats.goldMat, 0, plinthH + baseTrimH * 0.42, 0, 0, octRotY, 0);
    acc.addPart(torusB, ctx.mats.goldMat, 0, plinthH + baseTrimH * 0.78, 0, Math.PI / 2, 0, octRotY);
    acc.addPart(neckRing, ctx.mats.goldMat, 0, shaftEndY - 0.16, 0, Math.PI / 2, 0, octRotY);
    lowerRing.dispose();
    torusB.dispose();
    neckRing.dispose();
    return acc.buildCachedEntries()[0]?.geo ?? new THREE.BufferGeometry();
  });

  // 3. Sculpted Makkah cream marble column shaft (cylindrical entasis or chamfered octagonal pier)
  const shaftGeo = getGeo('shaft', () => {
    const pts: THREE.Vector2[] = [];
    const steps = 10;
    const scaleOct = isOct ? 1.06 : 1.0;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = shaftStartY + t * shaftH;
      const baseFlare = Math.exp(-t * 14) * spec.baseRadius * 0.08;
      const entasis = isOct ? 0 : Math.sin(t * Math.PI) * spec.baseRadius * 0.025;
      const neckFlare = Math.exp(-(1 - t) * 18) * spec.topRadius * 0.06;
      const r =
        (THREE.MathUtils.lerp(spec.baseRadius, spec.topRadius, t) + baseFlare + entasis + neckFlare) * scaleOct;
      pts.push(new THREE.Vector2(r, y));
    }
    const geo = new THREE.LatheGeometry(pts, rSeg);
    if (isOct) {
      geo.rotateY(Math.PI / 8);
      geo.computeVertexNormals();
    }
    return geo;
  });

  // 4. Iconic Haram slotted brass HVAC grille & collar bands
  const hvacGeo = getGeo('hvac', () => {
    const acc = new StaticMergeAccumulator();
    const addDiffuserAt = (hy: number, tFrac: number) => {
      const rAtY = (THREE.MathUtils.lerp(spec.baseRadius, spec.topRadius, tFrac) + 0.045) * (isOct ? 1.05 : 1.0);
      const bandH = Math.max(0.42, spec.baseRadius * 0.85);
      const sleeve = new THREE.CylinderGeometry(rAtY, rAtY, bandH, rSeg, 1, true);
      const topTrim = new THREE.TorusGeometry(rAtY + 0.01, 0.032, 6, rSeg);
      const botTrim = new THREE.TorusGeometry(rAtY + 0.01, 0.032, 6, rSeg);
      acc.addPart(sleeve, ctx.mats.columnBrassVentMat, 0, hy, 0, 0, octRotY, 0);
      acc.addPart(topTrim, ctx.mats.goldMat, 0, hy + bandH * 0.5, 0, Math.PI / 2, 0, octRotY);
      acc.addPart(botTrim, ctx.mats.goldMat, 0, hy - bandH * 0.5, 0, Math.PI / 2, 0, octRotY);
      sleeve.dispose();
      topTrim.dispose();
      botTrim.dispose();
    };
    const h1 = spec.hvacHeight ?? Math.min(2.55, shaftStartY + shaftH * 0.22);
    const t1 = THREE.MathUtils.clamp((h1 - shaftStartY) / shaftH, 0.05, 0.9);
    addDiffuserAt(h1, t1);
    if (spec.hasSecondHvac) {
      const t2 = THREE.MathUtils.clamp((spec.hasSecondHvac - shaftStartY) / shaftH, 0.05, 0.95);
      addDiffuserAt(spec.hasSecondHvac, t2);
    }
    return acc.buildCachedEntries()[0]?.geo ?? new THREE.BufferGeometry();
  });

  // 5. Carved Multi-Tier Muqarnas & Floral Palm-Leaf Gilded Capital
  const capitalGeo = getGeo('capital', () => {
    const acc = new StaticMergeAccumulator();
    const profilePts: THREE.Vector2[] = [
      new THREE.Vector2(spec.topRadius * 1.02, capBottomY),
      new THREE.Vector2(spec.topRadius * 1.18, capBottomY + capH * 0.20),
      new THREE.Vector2(spec.topRadius * 1.12, capBottomY + capH * 0.26),
      new THREE.Vector2(spec.topRadius * 1.38, capBottomY + capH * 0.52),
      new THREE.Vector2(spec.topRadius * 1.32, capBottomY + capH * 0.58),
      new THREE.Vector2(spec.topRadius * 1.62, capBottomY + capH * 0.86),
      new THREE.Vector2(spec.topRadius * 1.72, capBottomY + capH * 0.98),
      new THREE.Vector2(spec.topRadius * 1.45, capBottomY + capH),
    ];
    const bell = new THREE.LatheGeometry(profilePts, 8);
    acc.addPart(bell, ctx.mats.goldMat, 0, 0, 0, 0, Math.PI / 8, 0);
    bell.dispose();

    // Sculpted vertical muqarnas corner brackets rising to the square abacus corners
    const cornerFlute = new THREE.BoxGeometry(spec.topRadius * 0.34, capH * 0.72, spec.topRadius * 0.28);
    for (let c = 0; c < 4; c++) {
      const a = (c / 4) * Math.PI * 2 + Math.PI / 4;
      const dist = spec.topRadius * 1.24;
      acc.addPart(
        cornerFlute,
        ctx.mats.goldMat,
        Math.cos(a) * dist,
        capBottomY + capH * 0.56,
        Math.sin(a) * dist,
        0,
        -a,
        -0.28
      );
    }
    cornerFlute.dispose();
    return acc.buildCachedEntries()[0]?.geo ?? new THREE.BufferGeometry();
  });

  // 6. Stepped White Marble Abacus & Arch Impost Block
  const abacusGeo = getGeo('abacus', () => {
    const acc = new StaticMergeAccumulator();
    const lowStep = new THREE.BoxGeometry(abacusS * 0.92, abacusH * 0.45, abacusS * 0.92);
    const topImpost = new THREE.BoxGeometry(abacusS, abacusH * 0.58, abacusS);
    acc.addPart(lowStep, ctx.mats.whiteMarbleMat, 0, abacusCenterY - abacusH * 0.24, 0);
    acc.addPart(topImpost, ctx.mats.whiteMarbleMat, 0, abacusCenterY + abacusH * 0.22, 0);
    lowStep.dispose();
    topImpost.dispose();
    return acc.buildCachedEntries()[0]?.geo ?? new THREE.BufferGeometry();
  });

  return {
    plinthGeo,
    baseTrimGeo,
    shaftGeo,
    hvacGeo,
    capitalGeo,
    abacusGeo,
    plinthH,
    shaftStartY,
    shaftEndY,
    capH,
    abacusY: abacusCenterY,
  };
}

/**
 * Creates a merged 3-tier Haram Brass & Crystal Ring Chandelier geometry pair
 * (brass structure + luminous bulb globes) ready for InstancedMesh batching.
 */
export function createHaramChandelierGeos(
  ctx: HaramArchContext,
  radiusScale = 1
): { brassGeo: THREE.BufferGeometry; glowGeo: THREE.BufferGeometry } {
  const { track, geoCache, mats, isSoftwareGl } = ctx;
  const key = `chand:${radiusScale.toFixed(2)}`;
  const cachedB = geoCache?.get(`${key}:brass`);
  const cachedG = geoCache?.get(`${key}:glow`);
  if (cachedB && cachedG) return { brassGeo: cachedB, glowGeo: cachedG };

  const segs = isSoftwareGl ? 12 : 18;
  const brassAcc = new StaticMergeAccumulator();
  const glowAcc = new StaticMergeAccumulator();

  const s = radiusScale;
  // Suspension rod + upper ceiling canopy rose
  const rod = new THREE.CylinderGeometry(0.04 * s, 0.04 * s, 1.45 * s, 6);
  const canopy = new THREE.CylinderGeometry(0.28 * s, 0.14 * s, 0.18 * s, 10);
  brassAcc.addPart(rod, mats.roofGoldMat, 0, 0.72 * s, 0);
  brassAcc.addPart(canopy, mats.roofGoldMat, 0, 1.38 * s, 0);
  rod.dispose();
  canopy.dispose();

  // Three descending concentric gilded Haram chandelier tiers
  const tiers: Array<[number, number, number]> = [
    [1.05 * s, 0.0, 10],
    [0.68 * s, -0.34 * s, 8],
    [0.34 * s, -0.62 * s, 6],
  ];
  const globeGeo = new THREE.SphereGeometry(0.085 * s, 8, 6);
  const stemGeo = new THREE.CylinderGeometry(0.025 * s, 0.025 * s, 0.22 * s, 5);

  tiers.forEach(([r, yOff, lights]) => {
    const ring = new THREE.TorusGeometry(r, 0.055 * s, 6, segs);
    brassAcc.addPart(ring, mats.roofGoldMat, 0, yOff, 0, Math.PI / 2, 0, 0);
    ring.dispose();

    // Radial spokes connecting ring to central spindle
    const spoke = new THREE.BoxGeometry(r * 2, 0.04 * s, 0.04 * s);
    brassAcc.addPart(spoke, mats.roofGoldMat, 0, yOff, 0, 0, 0, 0);
    brassAcc.addPart(spoke, mats.roofGoldMat, 0, yOff, 0, 0, Math.PI / 2, 0);
    spoke.dispose();

    for (let i = 0; i < lights; i++) {
      const a = (i / lights) * Math.PI * 2;
      const lx = Math.cos(a) * r;
      const lz = Math.sin(a) * r;
      brassAcc.addPart(stemGeo, mats.roofGoldMat, lx, yOff + 0.08 * s, lz);
      glowAcc.addPart(globeGeo, mats.roofLampGlowMat, lx, yOff + 0.20 * s, lz);
    }
  });

  // Central illuminated crystal finial core
  const centerBulb = new THREE.SphereGeometry(0.24 * s, 10, 8);
  glowAcc.addPart(centerBulb, mats.roofLampGlowMat, 0, -0.34 * s, 0);
  const bottomDrop = new THREE.ConeGeometry(0.14 * s, 0.36 * s, 8);
  brassAcc.addPart(bottomDrop, mats.roofGoldMat, 0, -0.82 * s, 0, Math.PI, 0, 0);

  globeGeo.dispose();
  stemGeo.dispose();
  centerBulb.dispose();
  bottomDrop.dispose();

  const brassGeo = track(brassAcc.buildCachedEntries()[0]?.geo ?? new THREE.BufferGeometry());
  const glowGeo = track(glowAcc.buildCachedEntries()[0]?.geo ?? new THREE.BufferGeometry());
  geoCache?.set(`${key}:brass`, brassGeo);
  geoCache?.set(`${key}:glow`, glowGeo);
  return { brassGeo, glowGeo };
}

/**
 * Generates geometry parts for an Ottoman/Abbasid Mataf Riwaq Saucer Dome Bay:
 * square-to-octagonal drum plinth, ribbed white dome shell, ornate underside cupola soffit,
 * and golden crescent finial.
 */
export function createOttomanSaucerDomeGeos(
  ctx: HaramArchContext,
  bayW = 4.6,
  domeR = 2.05
): {
  drumGeo: THREE.BufferGeometry;
  domeGeo: THREE.BufferGeometry;
  soffitGeo: THREE.BufferGeometry;
  finialGeo: THREE.BufferGeometry;
} {
  const { track, geoCache, mats } = ctx;
  const key = `ottomanBay:${bayW.toFixed(2)}:${domeR.toFixed(2)}`;
  const cachedDrum = geoCache?.get(`${key}:drum`);
  if (cachedDrum) {
    return {
      drumGeo: cachedDrum,
      domeGeo: geoCache!.get(`${key}:dome`)!,
      soffitGeo: geoCache!.get(`${key}:soffit`)!,
      finialGeo: geoCache!.get(`${key}:finial`)!,
    };
  }

  const drumGeo = track(
    (() => {
      const acc = new StaticMergeAccumulator();
      const sqBase = new THREE.BoxGeometry(bayW, 0.38, bayW);
      const octDrum = new THREE.CylinderGeometry(domeR * 1.06, domeR * 1.12, 0.56, 8);
      acc.addPart(sqBase, mats.roofStoneMat, 0, 0.19, 0);
      acc.addPart(octDrum, mats.roofStoneMat, 0, 0.62, 0, 0, Math.PI / 8, 0);
      sqBase.dispose();
      octDrum.dispose();
      return acc.buildCachedEntries()[0]?.geo ?? new THREE.BufferGeometry();
    })()
  );

  const domeGeo = track(
    (() => {
      const g = new THREE.SphereGeometry(domeR, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48);
      g.scale(1, 0.72, 1);
      g.translate(0, 0.88, 0);
      return g;
    })()
  );

  const soffitGeo = track(
    (() => {
      const g = new THREE.SphereGeometry(domeR * 0.94, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48);
      g.scale(1, 0.68, 1);
      g.translate(0, -0.02, 0);
      return g;
    })()
  );

  const finialGeo = track(
    (() => {
      const acc = new StaticMergeAccumulator();
      const collar = new THREE.TorusGeometry(domeR * 1.04, 0.07, 5, 16);
      const apexBase = new THREE.CylinderGeometry(0.14, 0.22, 0.14, 12);
      const spire = new THREE.CylinderGeometry(0.03, 0.07, 0.68, 8);
      const orb = new THREE.SphereGeometry(0.11, 8, 6);
      const crescent = new THREE.TorusGeometry(0.15, 0.036, 6, 12, Math.PI * 1.45);
      const topY = 0.88 + domeR * 0.72;
      acc.addPart(collar, mats.roofGoldMat, 0, 0.88, 0, Math.PI / 2, 0, 0);
      acc.addPart(apexBase, mats.roofGoldMat, 0, topY + 0.08, 0);
      acc.addPart(spire, mats.roofGoldMat, 0, topY + 0.44, 0);
      acc.addPart(orb, mats.roofGoldMat, 0, topY + 0.30, 0);
      acc.addPart(crescent, mats.roofGoldMat, 0, topY + 0.84, 0, 0, 0, Math.PI * 0.78);
      collar.dispose();
      apexBase.dispose();
      spire.dispose();
      orb.dispose();
      crescent.dispose();
      return acc.buildCachedEntries()[0]?.geo ?? new THREE.BufferGeometry();
    })()
  );

  geoCache?.set(`${key}:drum`, drumGeo);
  geoCache?.set(`${key}:dome`, domeGeo);
  geoCache?.set(`${key}:soffit`, soffitGeo);
  geoCache?.set(`${key}:finial`, finialGeo);
  return { drumGeo, domeGeo, soffitGeo, finialGeo };
}

/**
 * Builds an authentic Saudi Royal Tri-Arch Portal (used for King Abdulaziz 1,
 * King Fahd 79, and King Abdullah 100 gates) with statically merged material buckets (~7 draw calls vs ~35).
 */
export function buildRoyalHaramPortal(
  ctx: HaramArchContext,
  gate: HaramGateInfo,
  plaqueMat: THREE.Material
): {
  group: THREE.Group;
  jambOffsets: Array<{ offX: number; halfW: number; halfD: number }>;
} {
  const { mats, track, geoCache } = ctx;
  const {
    stoneMat,
    whiteMarbleMat,
    warmGraniteMat,
    goldMat,
    bronzeMat,
    mashrabiyaMat,
    lampGlowMat,
  } = mats;

  const gWrap = new THREE.Group();
  const isRoyalTriArch =
    gate.id === 'gate-1' || gate.id === 'gate-79' || gate.id === 'gate-100';

  if (isRoyalTriArch) {
    const isGate100 = gate.id === 'gate-100';
    const scaleH = isGate100 ? 1.15 : 1.0;

    const acc = new StaticMergeAccumulator();
    const temps: THREE.BufferGeometry[] = [];
    const tmp = <T extends THREE.BufferGeometry>(geo: T): T => {
      temps.push(geo);
      return geo;
    };

    const pGeo = tmp(new THREE.BoxGeometry(2.0, 17.4 * scaleH, 3.0));
    acc.addPart(pGeo, stoneMat, -4.6, 8.7 * scaleH, 0);
    acc.addPart(pGeo, stoneMat, 4.6, 8.7 * scaleH, 0);

    const sidePGeo = tmp(new THREE.BoxGeometry(1.5, 13.8 * scaleH, 2.5));
    acc.addPart(sidePGeo, stoneMat, -8.6, 6.9 * scaleH, -0.2);
    acc.addPart(sidePGeo, stoneMat, 8.6, 6.9 * scaleH, -0.2);

    const plinthGeo = tmp(new THREE.BoxGeometry(2.15, 2.2, 3.15));
    [-4.6, 4.6].forEach((px) => acc.addPart(plinthGeo, warmGraniteMat, px, 1.1, 0));

    const sidePlinthGeo = tmp(new THREE.BoxGeometry(1.65, 2.2, 2.65));
    [-8.6, 8.6].forEach((px) => acc.addPart(sidePlinthGeo, warmGraniteMat, px, 1.1, -0.2));

    const colGeo = tmp(new THREE.CylinderGeometry(0.42, 0.48, 12.2 * scaleH, 10));
    const capGeo = tmp(new THREE.CylinderGeometry(0.68, 0.44, 0.7, 8));
    [-3.55, 3.55].forEach((cx) => {
      acc.addPart(colGeo, whiteMarbleMat, cx, 6.1 * scaleH, 1.32);
      acc.addPart(capGeo, goldMat, cx, 12.4 * scaleH, 1.32);
    });

    acc.addBox(whiteMarbleMat, 12.2, 3.6 * scaleH, 3.2, 0, 17.6 * scaleH, 0);
    acc.addBox(stoneMat, 9.6, 1.5 * scaleH, 2.8, 0, 20.1 * scaleH, 0);
    acc.addBox(goldMat, 12.6, 0.6, 3.35, 0, 19.35 * scaleH, 0);
    acc.addBox(goldMat, 5.8, 0.7 * scaleH, 2.9, 0, 21.15 * scaleH, 0);
    acc.addPart(tmp(new THREE.TorusGeometry(3.55, 0.52, 8, 18, Math.PI)), goldMat, 0, 12.0 * scaleH, 1.25);

    const centralClearH = 5.4;
    const centralSpandrelH = 16.0 * scaleH - centralClearH;
    acc.addBox(stoneMat, 7.4, centralSpandrelH, 2.34, 0, centralClearH + centralSpandrelH / 2, 0);
    acc.addBox(goldMat, 7.46, 0.46, 2.94, 0, centralClearH + 0.2, 0);
    acc.addBox(whiteMarbleMat, 7.3, 1.38, 2.68, 0, centralClearH + 1.1, 0);
    const transomH = 15.6 * scaleH - (centralClearH + 1.75);
    acc.addBox(mashrabiyaMat, 7.1, transomH, 2.48, 0, centralClearH + 1.75 + transomH / 2, 0);

    const sideClearH = 4.9;
    const sideSpandrelH = 13.2 * scaleH - sideClearH;
    const sideTransomH = 13.0 * scaleH - (sideClearH + 1.25);
    const sideLintelGeo = tmp(new THREE.BoxGeometry(3.4, 2.4 * scaleH, 2.6));
    const sideArchGeo = tmp(new THREE.TorusGeometry(1.4, 0.34, 6, 12, Math.PI));
    const sideSpandrelGeo = tmp(new THREE.BoxGeometry(2.6, sideSpandrelH, 1.88));
    const sideDoorTrimGeo = tmp(new THREE.BoxGeometry(2.65, 0.36, 2.36));
    const sideFriezeGeo = tmp(new THREE.BoxGeometry(2.55, 0.96, 2.16));
    const sideTransomGeo = tmp(new THREE.BoxGeometry(2.45, sideTransomH, 2.02));
    [-6.65, 6.65].forEach((sx) => {
      acc.addPart(sideLintelGeo, whiteMarbleMat, sx, 14.2 * scaleH, -0.2);
      acc.addPart(sideArchGeo, goldMat, sx, 9.8 * scaleH, 0.92);
      acc.addPart(sideSpandrelGeo, stoneMat, sx, sideClearH + sideSpandrelH / 2, -0.2);
      acc.addPart(sideDoorTrimGeo, goldMat, sx, sideClearH + 0.16, -0.2);
      acc.addPart(sideFriezeGeo, whiteMarbleMat, sx, sideClearH + 0.81, -0.2);
      acc.addPart(sideTransomGeo, mashrabiyaMat, sx, sideClearH + 1.25 + sideTransomH / 2, -0.2);
    });

    acc.addBox(whiteMarbleMat, 19.2, 0.14, 4.4, 0, 0.06, 0);

    const doorGeo = tmp(new THREE.BoxGeometry(0.26, 5.35, 2.3));
    acc.addPart(doorGeo, bronzeMat, -3.35, 2.675, -1.2);
    acc.addPart(doorGeo, bronzeMat, 3.35, 2.675, -1.2);

    const lampGeo = tmp(new THREE.SphereGeometry(0.42, 8, 8));
    [-4.6, 4.6, -8.6, 8.6].forEach((lx) => {
      acc.addPart(lampGeo, lampGlowMat, lx, 4.9, lx === -8.6 || lx === 8.6 ? 1.25 : 1.68);
    });

    acc.buildIntoGroup(gWrap, track);
    for (let i = 0; i < temps.length; i++) temps[i].dispose();

    // Unique per-gate Arabic/number plaques remain individual meshes
    const plaqueKey = `royalPlaque:${scaleH}`;
    let plaqueGeo = geoCache?.get(plaqueKey);
    if (!plaqueGeo) {
      plaqueGeo = track(new THREE.PlaneGeometry(9.6, 2.6));
      geoCache?.set(plaqueKey, plaqueGeo);
    }
    const plaqueFront = new THREE.Mesh(plaqueGeo, plaqueMat);
    plaqueFront.position.set(0, 17.6 * scaleH, 1.66);
    const plaqueBack = new THREE.Mesh(plaqueGeo, plaqueMat);
    plaqueBack.position.set(0, 17.6 * scaleH, -1.66);
    plaqueBack.rotation.y = Math.PI;
    gWrap.add(plaqueFront, plaqueBack);

    return {
      group: gWrap,
      jambOffsets: [
        { offX: -4.6, halfW: 1.05, halfD: 1.55 },
        { offX: 4.6, halfW: 1.05, halfD: 1.55 },
        { offX: -8.6, halfW: 0.78, halfD: 1.3 },
        { offX: 8.6, halfW: 0.78, halfD: 1.3 },
      ],
    };
  }

  return {
    group: gWrap,
    jambOffsets: gate.isMajor
      ? [
          { offX: -4.4, halfW: 0.92, halfD: 1.32 },
          { offX: 4.4, halfW: 0.92, halfD: 1.32 },
        ]
      : [
          { offX: -2.6, halfW: 0.6, halfD: 0.96 },
          { offX: 2.6, halfW: 0.6, halfD: 0.96 },
        ],
  };
}

/**
 * Generates instanced wooden Haram Mushaf / Quran stand geometries (`woodGeo` + `pageGeo`)
 * featuring mahogany upright side piers, arched crown pediment, two slanted shelves with
 * upright & open Mushaf copies, ready for high-performance InstancedMesh batching.
 */
export function createHaramMushafStandGeos(ctx: HaramArchContext): {
  woodGeo: THREE.BufferGeometry;
  pageGeo: THREE.BufferGeometry;
} {
  const { track, geoCache, mats } = ctx;
  const cachedW = geoCache?.get('mushafStand:wood');
  const cachedP = geoCache?.get('mushafStand:page');
  if (cachedW && cachedP) return { woodGeo: cachedW, pageGeo: cachedP };

  const woodAcc = new StaticMergeAccumulator();
  const pageAcc = new StaticMergeAccumulator();

  const base = new THREE.BoxGeometry(0.96, 0.10, 0.44);
  const sidePost = new THREE.BoxGeometry(0.08, 1.24, 0.36);
  const backPanel = new THREE.BoxGeometry(0.84, 1.08, 0.05);
  const shelf = new THREE.BoxGeometry(0.84, 0.05, 0.34);
  const topArch = new THREE.CylinderGeometry(0.46, 0.46, 0.08, 8, 1, false, -Math.PI * 0.5, Math.PI);
  const mushafCover = new THREE.BoxGeometry(0.06, 0.24, 0.18);
  const mushafPages = new THREE.BoxGeometry(0.048, 0.22, 0.16);
  const openPage = new THREE.BoxGeometry(0.28, 0.035, 0.20);

  woodAcc.addPart(base, mats.mushafWoodMat, 0, 0.05, 0);
  woodAcc.addPart(sidePost, mats.mushafWoodMat, -0.44, 0.67, 0);
  woodAcc.addPart(sidePost, mats.mushafWoodMat, 0.44, 0.67, 0);
  woodAcc.addPart(backPanel, mats.mushafWoodMat, 0, 0.65, -0.14);
  woodAcc.addPart(shelf, mats.mushafWoodMat, 0, 0.44, 0.01);
  woodAcc.addPart(shelf, mats.mushafWoodMat, 0, 0.84, 0.01);
  woodAcc.addPart(shelf, mats.mushafWoodMat, 0, 1.18, 0.02, 0.24, 0, 0);
  woodAcc.addPart(topArch, mats.mushafWoodMat, 0, 1.28, -0.13, Math.PI / 2, 0, 0);

  // Upright Mushaf volumes across lower and middle shelves
  [-0.30, -0.19, -0.08, 0.08, 0.19, 0.30].forEach((bx) => {
    woodAcc.addPart(mushafCover, mats.mushafWoodMat, bx, 0.58, 0.04);
    pageAcc.addPart(mushafPages, mats.mushafPageMat, bx, 0.58, 0.05);
    woodAcc.addPart(mushafCover, mats.mushafWoodMat, bx, 0.98, 0.04);
    pageAcc.addPart(mushafPages, mats.mushafPageMat, bx, 0.98, 0.05);
  });

  // Open Mushaf displayed on slanted lectern top shelf
  woodAcc.addPart(openPage, mats.mushafWoodMat, 0, 1.22, 0.04, 0.24, 0, 0);
  pageAcc.addPart(openPage, mats.mushafPageMat, 0, 1.245, 0.045, 0.24, 0, 0);

  base.dispose();
  sidePost.dispose();
  backPanel.dispose();
  shelf.dispose();
  topArch.dispose();
  mushafCover.dispose();
  mushafPages.dispose();
  openPage.dispose();

  const woodGeo = track(woodAcc.buildCachedEntries()[0]?.geo ?? new THREE.BufferGeometry());
  const pageGeo = track(pageAcc.buildCachedEntries()[0]?.geo ?? new THREE.BufferGeometry());
  geoCache?.set('mushafStand:wood', woodGeo);
  geoCache?.set('mushafStand:page', pageGeo);
  return { woodGeo, pageGeo };
}
