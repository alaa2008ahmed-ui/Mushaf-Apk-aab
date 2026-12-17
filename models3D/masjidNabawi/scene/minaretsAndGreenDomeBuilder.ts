import * as THREE from 'three';
import {
  NABAWI_MINARETS,
  isInsideNabawiFootprint,
} from '../masjidNabawi3DData';
import type { NabawiSceneContext } from './typesAndContext';

export function buildMinaretsAndGreenDome(ctx: NabawiSceneContext): void {
  const {
    root,
    track,
    mergeStaticGeos,
    D,
    wallAabbs,
    circleCols,
    occluderMeshes,
    minaretCrescentGroup,
    buildFinialStemParts,
    buildRibbedDomeLathe,
    mats,
  } = ctx;

  const {
    darkGraniteMat,
    warmStoneMat,
    goldMat,
    nightGoldGlowMat,
    greenDomeRibbedMat,
    greenDomeDrumMat,
    greenDomeWhiteBaseMat,
    whiteMasonryMat,
    ribbedMetallicDomeMat,
    metallicDomeDrumMat,
    minaretStoneMat,
    minaretStoneWarmMat,
    minaretLatticeMat,
    minaretExpChevronMat,
    minaretMamlukChevronMat,
    minaretArchLanternMat,
    minaretDarkVoidMat,
    minaretIronRailMat,
    minaretBrickAccentMat,
  } = mats;

  // =========================================================================
  // THE 10 MINARETS (6 SAUDI EXPANSION + 1 OTTOMAN AL-RA'ISIYYAH + 3 HISTORIC MAMLUK)
  // =========================================================================
  interface MinaretGeoBundle {
    shaftStoneGeo: THREE.BufferGeometry;
    warmStoneGeo: THREE.BufferGeometry;
    dadoGraniteGeo: THREE.BufferGeometry;
    latticeGeo: THREE.BufferGeometry;
    archedPavilionGeo?: THREE.BufferGeometry;
    chevronGeo?: THREE.BufferGeometry;
    darkVoidGeo?: THREE.BufferGeometry;
    ironRailGeo?: THREE.BufferGeometry;
    ottomanSpireGeo?: THREE.BufferGeometry;
    brickAccentGeo?: THREE.BufferGeometry;
    finialGeo: THREE.BufferGeometry;
    crescentY: number;
    crescentRadius: number;
  }

  const pushMuqarnasFlare = (
    parts: THREE.BufferGeometry[],
    yBottom: number,
    rBottom: number,
    rTop: number,
    totalH: number,
    radialSegs: number,
    rotY = 0
  ) => {
    const tiers = 3;
    const tierH = totalH / tiers;
    for (let t = 0; t < tiers; t++) {
      const f0 = t / tiers;
      const f1 = (t + 1) / tiers;
      const rb = THREE.MathUtils.lerp(rBottom, rTop, f0 * 0.85);
      const rt = THREE.MathUtils.lerp(rBottom, rTop, f1);
      const g = new THREE.CylinderGeometry(rt, rb, tierH * 1.04, radialSegs);
      if (rotY !== 0) g.rotateY(rotY);
      g.translate(0, yBottom + (f0 + 0.5 / tiers) * totalH, 0);
      parts.push(g);
    }
  };

  const pushIronRailing = (
    parts: THREE.BufferGeometry[],
    yBase: number,
    r: number,
    segs: number
  ) => {
    const topRing = new THREE.TorusGeometry(r, 0.055, 6, segs);
    topRing.rotateX(Math.PI / 2);
    topRing.translate(0, yBase + 0.95, 0);
    parts.push(topRing);
    const midRing = new THREE.TorusGeometry(r, 0.04, 6, segs);
    midRing.rotateX(Math.PI / 2);
    midRing.translate(0, yBase + 0.48, 0);
    parts.push(midRing);
    const postCount = Math.min(12, segs);
    for (let p = 0; p < postCount; p++) {
      const ang = (p / postCount) * Math.PI * 2;
      const post = new THREE.CylinderGeometry(0.045, 0.045, 0.98, 6);
      post.translate(Math.sin(ang) * r, yBase + 0.49, Math.cos(ang) * r);
      parts.push(post);
    }
  };

  // Style 1: 6 Saudi Expansion Minarets (ref height = 76m)
  const buildExpansionMinaretBundle = (): MinaretGeoBundle => {
    const shaftParts: THREE.BufferGeometry[] = [];
    const warmParts: THREE.BufferGeometry[] = [];
    const dadoParts: THREE.BufferGeometry[] = [];
    const latticeParts: THREE.BufferGeometry[] = [];
    const archParts: THREE.BufferGeometry[] = [];
    const chevParts: THREE.BufferGeometry[] = [];
    const voidParts: THREE.BufferGeometry[] = [];
    const finialParts: THREE.BufferGeometry[] = [];

    // 1. Granite base & tall square Madinah limestone shaft (0 -> 25.5m)
    const dado = new THREE.BoxGeometry(5.15, 3.6, 5.15);
    dado.translate(0, 1.8, 0);
    dadoParts.push(dado);

    const sqShaft = new THREE.BoxGeometry(4.75, 25.5, 4.75);
    sqShaft.translate(0, 12.75, 0);
    shaftParts.push(sqShaft);

    // 2. 1st Balcony: 3-stepped square muqarnas flare + pierced square parapet (25.2 -> 30.1m)
    pushMuqarnasFlare(warmParts, 25.1, 3.35, 4.68, 2.9, 4, Math.PI / 4);
    const balc1Floor = new THREE.BoxGeometry(6.85, 0.45, 6.85);
    balc1Floor.translate(0, 28.1, 0);
    warmParts.push(balc1Floor);
    const balc1Rail = new THREE.CylinderGeometry(4.70, 4.70, 2.05, 4);
    balc1Rail.rotateY(Math.PI / 4);
    balc1Rail.translate(0, 29.15, 0);
    latticeParts.push(balc1Rail);

    // 3. Octagonal Arched Pavilion (30.1 -> 42.8m) with slender marble corner colonnettes
    const octArched = new THREE.CylinderGeometry(2.38, 2.46, 12.6, 8);
    octArched.rotateY(Math.PI / 8);
    octArched.translate(0, 36.4, 0);
    archParts.push(octArched);

    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      const col = new THREE.CylinderGeometry(0.14, 0.16, 12.6, 8);
      col.translate(Math.sin(a) * 2.42, 36.4, Math.cos(a) * 2.42);
      warmParts.push(col);
    }
    const octRing = new THREE.CylinderGeometry(2.58, 2.58, 0.55, 8);
    octRing.rotateY(Math.PI / 8);
    octRing.translate(0, 38.2, 0);
    warmParts.push(octRing);

    // 4. 2nd Balcony: Flared octagonal muqarnas + pierced parapet (42.6 -> 46.7m)
    pushMuqarnasFlare(warmParts, 42.6, 2.38, 3.32, 2.25, 8, Math.PI / 8);
    const balc2Floor = new THREE.CylinderGeometry(3.42, 3.36, 0.42, 8);
    balc2Floor.rotateY(Math.PI / 8);
    balc2Floor.translate(0, 44.95, 0);
    warmParts.push(balc2Floor);
    const balc2Rail = new THREE.CylinderGeometry(3.28, 3.28, 1.85, 8);
    balc2Rail.rotateY(Math.PI / 8);
    balc2Rail.translate(0, 45.95, 0);
    latticeParts.push(balc2Rail);

    // 5. Cylindrical Chevron-Zigzag Carved Tier (46.7 -> 57.6m)
    const chevCyl = new THREE.CylinderGeometry(2.04, 2.12, 10.9, 24);
    chevCyl.translate(0, 52.15, 0);
    chevParts.push(chevCyl);

    // 6. 3rd Balcony: Circular muqarnas + pierced parapet (57.5 -> 61.1m)
    pushMuqarnasFlare(warmParts, 57.4, 2.04, 2.94, 2.05, 16);
    const balc3Floor = new THREE.CylinderGeometry(3.04, 2.98, 0.4, 20);
    balc3Floor.translate(0, 59.55, 0);
    warmParts.push(balc3Floor);
    const balc3Rail = new THREE.CylinderGeometry(2.90, 2.90, 1.65, 20);
    balc3Rail.translate(0, 60.45, 0);
    latticeParts.push(balc3Rail);

    // 7. Upper Open 8-Column Arched Lantern Jawsaq (61.1 -> 67.3m)
    const lanternVoid = new THREE.CylinderGeometry(1.12, 1.18, 5.8, 12);
    lanternVoid.translate(0, 64.0, 0);
    voidParts.push(lanternVoid);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const pil = new THREE.CylinderGeometry(0.16, 0.18, 5.9, 8);
      pil.translate(Math.sin(a) * 1.74, 64.05, Math.cos(a) * 1.74);
      warmParts.push(pil);
    }
    const lanternCap = new THREE.CylinderGeometry(1.94, 1.86, 1.05, 16);
    lanternCap.translate(0, 66.85, 0);
    warmParts.push(lanternCap);

    // 8. 4th Small Balcony + Ribbed Neck (67.3 -> 70.8m)
    pushMuqarnasFlare(warmParts, 67.2, 1.82, 2.38, 1.15, 16);
    const balc4Rail = new THREE.CylinderGeometry(2.32, 2.32, 1.15, 16);
    balc4Rail.translate(0, 68.7, 0);
    latticeParts.push(balc4Rail);
    const neckCyl = new THREE.CylinderGeometry(1.18, 1.32, 1.95, 16);
    neckCyl.translate(0, 69.95, 0);
    warmParts.push(neckCyl);

    // 9. Iconic Cream-Stone Ovoid Teardrop Bulb (Qullah, 70.8 -> 75.8m)
    const qullahProfile = [
      new THREE.Vector2(1.18, 0.0),
      new THREE.Vector2(1.38, 0.25),
      new THREE.Vector2(0.95, 0.85),
      new THREE.Vector2(1.42, 2.15),
      new THREE.Vector2(1.46, 2.95),
      new THREE.Vector2(1.12, 3.85),
      new THREE.Vector2(0.55, 4.60),
      new THREE.Vector2(0.24, 5.05),
      new THREE.Vector2(0.0, 5.15),
    ];
    const qullahGeo = new THREE.LatheGeometry(qullahProfile, 20);
    qullahGeo.translate(0, 70.75, 0);
    warmParts.push(qullahGeo);

    // 10. Golden Finial Stem & Orbs (75.8 -> 79.8m)
    const crescentY = buildFinialStemParts(finialParts, 75.75, 1.05);

    return {
      shaftStoneGeo: track(mergeStaticGeos(shaftParts)),
      warmStoneGeo: track(mergeStaticGeos(warmParts)),
      dadoGraniteGeo: track(mergeStaticGeos(dadoParts)),
      latticeGeo: track(mergeStaticGeos(latticeParts)),
      archedPavilionGeo: track(mergeStaticGeos(archParts)),
      chevronGeo: track(mergeStaticGeos(chevParts)),
      darkVoidGeo: track(mergeStaticGeos(voidParts)),
      finialGeo: track(mergeStaticGeos(finialParts)),
      crescentY,
      crescentRadius: 1.32,
    };
  };

  // Style 2: Historic Mamluk Stone Minarets — Bab al-Salam & Corner Towers (ref = 58m)
  const buildMamlukMinaretBundle = (): MinaretGeoBundle => {
    const shaftParts: THREE.BufferGeometry[] = [];
    const warmParts: THREE.BufferGeometry[] = [];
    const dadoParts: THREE.BufferGeometry[] = [];
    const latticeParts: THREE.BufferGeometry[] = [];
    const archParts: THREE.BufferGeometry[] = [];
    const chevParts: THREE.BufferGeometry[] = [];
    const railParts: THREE.BufferGeometry[] = [];
    const brickParts: THREE.BufferGeometry[] = [];
    const voidParts: THREE.BufferGeometry[] = [];
    const finialParts: THREE.BufferGeometry[] = [];

    const dado = new THREE.BoxGeometry(4.7, 3.0, 4.7);
    dado.translate(0, 1.5, 0);
    dadoParts.push(dado);

    const sqShaft = new THREE.BoxGeometry(4.35, 24.5, 4.35);
    sqShaft.translate(0, 12.25, 0);
    shaftParts.push(sqShaft);

    // Sculpted Projecting Mamluk Bay Balconets on 4 Square Faces
    for (let f = 0; f < 4; f++) {
      const ang = (f * Math.PI) / 2;
      const niche = new THREE.BoxGeometry(0.75, 1.55, 0.42);
      niche.translate(0, 16.4, 2.34);
      niche.rotateY(ang);
      brickParts.push(niche);

      const hood = new THREE.BoxGeometry(1.38, 0.65, 0.56);
      hood.translate(0, 17.5, 2.38);
      hood.rotateY(ang);
      warmParts.push(hood);

      const sill = new THREE.BoxGeometry(1.48, 0.72, 0.64);
      sill.translate(0, 15.25, 2.38);
      sill.rotateY(ang);
      warmParts.push(sill);
    }

    // 1. 1st Square Balcony with rich overhanging muqarnas + pierced parapet (24.4 -> 28.9m)
    pushMuqarnasFlare(warmParts, 24.3, 3.05, 4.25, 2.45, 4, Math.PI / 4);
    const balc1Floor = new THREE.BoxGeometry(6.1, 0.4, 6.1);
    balc1Floor.translate(0, 26.85, 0);
    warmParts.push(balc1Floor);
    const balc1Rail = new THREE.CylinderGeometry(4.17, 4.17, 1.9, 4);
    balc1Rail.rotateY(Math.PI / 4);
    balc1Rail.translate(0, 27.9, 0);
    latticeParts.push(balc1Rail);

    // 2. Iconic Octagonal Burgundy-Terracotta & Cream Chevron Zigzag Tier (28.9 -> 38.0m)
    const octChevron = new THREE.CylinderGeometry(1.98, 2.04, 9.2, 8);
    octChevron.rotateY(Math.PI / 8);
    octChevron.translate(0, 33.4, 0);
    chevParts.push(octChevron);

    // 3. 2nd Balcony: Flared octagonal muqarnas + iron railing (38.0 -> 41.3m)
    pushMuqarnasFlare(warmParts, 37.9, 1.98, 2.84, 2.15, 8, Math.PI / 8);
    const balc2Floor = new THREE.CylinderGeometry(2.92, 2.84, 0.36, 8);
    balc2Floor.rotateY(Math.PI / 8);
    balc2Floor.translate(0, 40.15, 0);
    warmParts.push(balc2Floor);
    pushIronRailing(railParts, 40.3, 2.78, 8);

    // 4. Cylindrical Arched Drum (41.3 -> 47.2m)
    const cylArched = new THREE.CylinderGeometry(1.62, 1.68, 6.1, 16);
    cylArched.translate(0, 44.3, 0);
    archParts.push(cylArched);

    // 5. 3rd Balcony: Circular muqarnas + iron railing (47.2 -> 50.0m)
    pushMuqarnasFlare(warmParts, 47.1, 1.62, 2.42, 1.85, 16);
    const balc3Floor = new THREE.CylinderGeometry(2.48, 2.42, 0.32, 16);
    balc3Floor.translate(0, 49.05, 0);
    warmParts.push(balc3Floor);
    pushIronRailing(railParts, 49.2, 2.36, 16);

    // 6. Upper Open Lantern + Fluted/Ribbed Cream Melon Dome (50.0 -> 56.2m)
    const lanternCore = new THREE.CylinderGeometry(0.86, 0.90, 2.7, 12);
    lanternCore.translate(0, 50.55, 0);
    voidParts.push(lanternCore);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const pil = new THREE.CylinderGeometry(0.12, 0.13, 2.8, 8);
      pil.translate(Math.sin(a) * 1.32, 50.6, Math.cos(a) * 1.32);
      warmParts.push(pil);
    }
    const drumCap = new THREE.CylinderGeometry(1.48, 1.44, 0.45, 16);
    drumCap.translate(0, 52.15, 0);
    warmParts.push(drumCap);

    // Vertical fluted cylindrical crown & rounded top dome
    const flutedBody = new THREE.CylinderGeometry(1.26, 1.34, 2.6, 16);
    flutedBody.translate(0, 53.6, 0);
    warmParts.push(flutedBody);
    for (let r = 0; r < 16; r++) {
      const a = (r / 16) * Math.PI * 2;
      const rib = new THREE.CylinderGeometry(0.11, 0.11, 2.5, 6);
      rib.translate(Math.sin(a) * 1.30, 53.6, Math.cos(a) * 1.30);
      warmParts.push(rib);
    }
    const topCap = new THREE.SphereGeometry(1.26, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
    topCap.scale(1, 0.85, 1);
    topCap.translate(0, 54.85, 0);
    warmParts.push(topCap);

    const crescentY = buildFinialStemParts(finialParts, 55.9, 0.82);

    return {
      shaftStoneGeo: track(mergeStaticGeos(shaftParts)),
      warmStoneGeo: track(mergeStaticGeos(warmParts)),
      dadoGraniteGeo: track(mergeStaticGeos(dadoParts)),
      latticeGeo: track(mergeStaticGeos(latticeParts)),
      archedPavilionGeo: track(mergeStaticGeos(archParts)),
      chevronGeo: track(mergeStaticGeos(chevParts)),
      ironRailGeo: track(mergeStaticGeos(railParts)),
      brickAccentGeo: track(mergeStaticGeos(brickParts)),
      darkVoidGeo: track(mergeStaticGeos(voidParts)),
      finialGeo: track(mergeStaticGeos(finialParts)),
      crescentY,
      crescentRadius: 1.02,
    };
  };

  const expansionMinaretBundle = buildExpansionMinaretBundle();
  const mamlukMinaretBundle = buildMamlukMinaretBundle();

  NABAWI_MINARETS.forEach((spec) => {
    const mGroup = new THREE.Group();
    // +0.025m explicit lift above plazaMesh top (0.09) to eliminate minaret base Z-fighting
    mGroup.position.set(spec.x, 0.115, spec.z);

    let bundle: MinaretGeoBundle;
    let scaleRatio: number;
    if (spec.tier === 'expansion') {
      bundle = expansionMinaretBundle;
      scaleRatio = spec.height / 76;
    } else {
      bundle = mamlukMinaretBundle;
      scaleRatio = spec.height / 58;
    }
    mGroup.scale.setScalar(scaleRatio);

    const shaftMesh = new THREE.Mesh(bundle.shaftStoneGeo, minaretStoneMat);
    mGroup.add(shaftMesh);
    mGroup.add(new THREE.Mesh(bundle.warmStoneGeo, minaretStoneWarmMat));
    mGroup.add(new THREE.Mesh(bundle.dadoGraniteGeo, darkGraniteMat));
    mGroup.add(new THREE.Mesh(bundle.latticeGeo, minaretLatticeMat));
    if (bundle.archedPavilionGeo) {
      mGroup.add(new THREE.Mesh(bundle.archedPavilionGeo, minaretArchLanternMat));
    }

    if (bundle.chevronGeo) {
      mGroup.add(
        new THREE.Mesh(
          bundle.chevronGeo,
          spec.tier === 'expansion' ? minaretExpChevronMat : minaretMamlukChevronMat
        )
      );
    }
    if (bundle.darkVoidGeo) {
      mGroup.add(new THREE.Mesh(bundle.darkVoidGeo, minaretDarkVoidMat));
    }
    if (bundle.ironRailGeo) {
      mGroup.add(new THREE.Mesh(bundle.ironRailGeo, minaretIronRailMat));
    }
    if (bundle.brickAccentGeo) {
      mGroup.add(new THREE.Mesh(bundle.brickAccentGeo, minaretBrickAccentMat));
    }
    mGroup.add(new THREE.Mesh(bundle.finialGeo, nightGoldGlowMat));

    const crescent = new THREE.Mesh(
      track(new THREE.TorusGeometry(bundle.crescentRadius * 1.18, 0.25, 12, 24, Math.PI * 1.5)),
      nightGoldGlowMat
    );
    crescent.position.y = bundle.crescentY;
    crescent.rotation.z = Math.PI * 0.25;
    mGroup.add(crescent);
    minaretCrescentGroup.push(crescent);

    root.add(mGroup);
    occluderMeshes.push(shaftMesh);
    const baseHalfW = (spec.tier === 'expansion' ? 2.60 : 2.38) * scaleRatio;
    wallAabbs.push({
      minX: spec.x - baseHalfW,
      maxX: spec.x + baseHalfW,
      minZ: spec.z - baseHalfW,
      maxZ: spec.z + baseHalfW,
    });
    circleCols.push({ x: spec.x, z: spec.z, r: 2.85 * scaleRatio });
  });

  // =========================================================================
  // THE ICONIC GREEN DOME (القبة الخضراء) + ADJACENT METALLIC DOME & HISTORIC ROOF CUPOLAS
  // =========================================================================
  const greenDomeGroup = new THREE.Group();
  greenDomeGroup.position.set(D.greenDomeX, D.roofHeight, D.greenDomeZ);

  // 1. Whitewashed square masonry base with triple/rosette dark oculus windows (0 -> 4.3m)
  const gdWhiteCube = new THREE.Mesh(
    track(new THREE.BoxGeometry(16.6, 4.3, 16.6)),
    greenDomeWhiteBaseMat
  );
  gdWhiteCube.position.y = 2.15;
  greenDomeGroup.add(gdWhiteCube);

  // 8 Triangular white chamfer corner buttresses transitioning square -> octagon
  const gdChamferParts: THREE.BufferGeometry[] = [];
  for (let c = 0; c < 4; c++) {
    const ang = (c * Math.PI) / 2 + Math.PI / 4;
    const cornerWing = new THREE.CylinderGeometry(0.4, 2.35, 3.9, 4);
    cornerWing.rotateY(Math.PI / 4);
    cornerWing.translate(0, 2.2, 8.95);
    cornerWing.rotateY(ang);
    gdChamferParts.push(cornerWing);
  }
  // White octagonal crown collar cap at top of square base
  const gdWhiteCap = new THREE.CylinderGeometry(8.55, 8.85, 0.55, 8);
  gdWhiteCap.rotateY(Math.PI / 8);
  gdWhiteCap.translate(0, 4.2, 0);
  gdChamferParts.push(gdWhiteCap);
  greenDomeGroup.add(new THREE.Mesh(track(mergeStaticGeos(gdChamferParts)), whiteMasonryMat));

  // 2. Stepped Octagonal & 16-Sided Dark-Green Clerestory Drum (4.3 -> 8.2m)
  const gdDrumParts: THREE.BufferGeometry[] = [];
  const gdOctLower = new THREE.CylinderGeometry(8.2, 8.55, 2.05, 8);
  gdOctLower.rotateY(Math.PI / 8);
  gdOctLower.translate(0, 5.25, 0);
  gdDrumParts.push(gdOctLower);

  const gdOctUpper = new THREE.CylinderGeometry(7.68, 7.98, 1.85, 16);
  gdOctUpper.translate(0, 7.05, 0);
  gdDrumParts.push(gdOctUpper);

  const gdCornice = new THREE.CylinderGeometry(7.74, 7.60, 0.42, 32);
  gdCornice.translate(0, 8.12, 0);
  gdDrumParts.push(gdCornice);

  const gdDrumMesh = new THREE.Mesh(track(mergeStaticGeos(gdDrumParts)), greenDomeDrumMat);
  greenDomeGroup.add(gdDrumMesh);

  // 3. Sculpted Pointed-Ogee 32-Ribbed Olive-Emerald Green Cupola (8.2 -> 19.3m)
  const gdProfile = [
    new THREE.Vector2(7.52, 0.0),
    new THREE.Vector2(7.55, 1.25),
    new THREE.Vector2(7.30, 3.10),
    new THREE.Vector2(6.65, 5.15),
    new THREE.Vector2(5.48, 7.20),
    new THREE.Vector2(3.85, 9.00),
    new THREE.Vector2(1.90, 10.35),
    new THREE.Vector2(0.55, 11.05),
    new THREE.Vector2(0.0, 11.20),
  ];
  const gdCupolaGeo = track(buildRibbedDomeLathe(gdProfile, 96, 32, 0.055));
  const gdCupolaMesh = new THREE.Mesh(gdCupolaGeo, greenDomeRibbedMat);
  gdCupolaMesh.position.y = 8.2;
  greenDomeGroup.add(gdCupolaMesh);

  // 4. Lobed/Fluted Golden-Bronze Lotus Collar + 3-Orb Brass Finial & Crescent (19.1 -> 24.4m)
  const lotusProfile = [
    new THREE.Vector2(1.42, 0.0),
    new THREE.Vector2(1.18, 0.35),
    new THREE.Vector2(0.75, 0.72),
    new THREE.Vector2(0.32, 1.02),
    new THREE.Vector2(0.18, 1.18),
  ];
  const gdLotusGeo = track(buildRibbedDomeLathe(lotusProfile, 36, 12, 0.09));
  const gdLotusMesh = new THREE.Mesh(gdLotusGeo, goldMat);
  gdLotusMesh.position.y = 18.85;
  greenDomeGroup.add(gdLotusMesh);

  const gdFinialParts: THREE.BufferGeometry[] = [];
  const gdCrescentY = buildFinialStemParts(gdFinialParts, 19.95, 0.96);
  greenDomeGroup.add(new THREE.Mesh(track(mergeStaticGeos(gdFinialParts)), nightGoldGlowMat));

  const gdCrescent = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.95, 0.16, 10, 22, Math.PI * 1.48)),
    nightGoldGlowMat
  );
  gdCrescent.position.y = gdCrescentY;
  gdCrescent.rotation.z = Math.PI * 0.25;
  greenDomeGroup.add(gdCrescent);

  root.add(greenDomeGroup);
  occluderMeshes.push(gdWhiteCube, gdDrumMesh, gdCupolaMesh);

  // -------------------------------------------------------------------------
  // ADJACENT LARGE RIBBED METALLIC / COPPER-LEAD DOME (القبة النحاسية/الفضية المضلعة)
  // -------------------------------------------------------------------------
  const heroMetalDomeGroup = new THREE.Group();
  heroMetalDomeGroup.position.set(20.5, D.roofHeight, 54.0);

  const hmdDrum = new THREE.Mesh(
    track(new THREE.BoxGeometry(9.4, 4.1, 9.4)),
    metallicDomeDrumMat
  );
  hmdDrum.position.y = 2.05;
  heroMetalDomeGroup.add(hmdDrum);

  const hmdOctCollar = new THREE.Mesh(
    track(new THREE.CylinderGeometry(4.55, 4.78, 0.85, 8)),
    whiteMasonryMat
  );
  hmdOctCollar.rotation.y = Math.PI / 8;
  hmdOctCollar.position.y = 4.50;
  heroMetalDomeGroup.add(hmdOctCollar);

  const hmdProfile = [
    new THREE.Vector2(4.42, 0.0),
    new THREE.Vector2(4.36, 1.05),
    new THREE.Vector2(3.98, 2.25),
    new THREE.Vector2(3.15, 3.35),
    new THREE.Vector2(1.92, 4.20),
    new THREE.Vector2(0.65, 4.68),
    new THREE.Vector2(0.0, 4.78),
  ];
  const hmdCupolaMesh = new THREE.Mesh(
    track(buildRibbedDomeLathe(hmdProfile, 72, 24, 0.05)),
    ribbedMetallicDomeMat
  );
  hmdCupolaMesh.position.y = 4.90;
  heroMetalDomeGroup.add(hmdCupolaMesh);

  const hmdFinialParts: THREE.BufferGeometry[] = [];
  const hmdCrescentY = buildFinialStemParts(hmdFinialParts, 9.65, 0.56);
  heroMetalDomeGroup.add(new THREE.Mesh(track(mergeStaticGeos(hmdFinialParts)), goldMat));
  const hmdCrescent = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.55, 0.09, 8, 18, Math.PI * 1.48)),
    goldMat
  );
  hmdCrescent.position.y = hmdCrescentY;
  hmdCrescent.rotation.z = Math.PI * 0.25;
  heroMetalDomeGroup.add(hmdCrescent);

  root.add(heroMetalDomeGroup);
  occluderMeshes.push(hmdDrum, hmdCupolaMesh);

  // Small Octagonal Open-Arched Pavilion Cupola adjacent NW of Green Dome
  const smallPavDome = new THREE.Group();
  smallPavDome.position.set(23.5, D.roofHeight, 34.5);
  const spdBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.35, 2.35, 2.35, 8)),
    minaretArchLanternMat
  );
  spdBase.rotation.y = Math.PI / 8;
  spdBase.position.y = 1.18;
  const spdEave = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.85, 2.55, 0.28, 8)),
    whiteMasonryMat
  );
  spdEave.rotation.y = Math.PI / 8;
  spdEave.position.y = 2.45;
  const spdCap = new THREE.Mesh(
    track(new THREE.SphereGeometry(2.35, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    ribbedMetallicDomeMat
  );
  spdCap.scale.set(1, 0.85, 1);
  spdCap.position.y = 2.52;
  const spdFin = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.09, 1.35, 8)), goldMat);
  spdFin.position.y = 5.05;
  smallPavDome.add(spdBase, spdEave, spdCap, spdFin);
  root.add(smallPavDome);

  // Central Elongated Oval Ribbed Silver Cupola west-northwest of Green Dome
  const ovalRoofDome = new THREE.Group();
  ovalRoofDome.position.set(11.5, D.roofHeight, 34.5);
  const ordBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(7.6, 2.15, 4.6)),
    metallicDomeDrumMat
  );
  ordBase.position.y = 1.08;
  const ordEave = new THREE.Mesh(
    track(new THREE.BoxGeometry(8.2, 0.28, 5.1)),
    whiteMasonryMat
  );
  ordEave.position.y = 2.26;
  const ordCap = new THREE.Mesh(
    track(new THREE.SphereGeometry(2.35, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.52)),
    ribbedMetallicDomeMat
  );
  ordCap.scale.set(1.62, 0.82, 0.98);
  ordCap.position.y = 2.34;
  ovalRoofDome.add(ordBase, ordEave, ordCap);
  root.add(ovalRoofDome);

  // Elevated Historic Ottoman Roof Terrace Deck around the Green Dome & Sacred Chamber
  const ottomanTerraceBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(88, 0.34, 32)),
    warmStoneMat
  );
  ottomanTerraceBase.position.set(4, D.roofHeight + 0.17, 43.5);
  root.add(ottomanTerraceBase);

  const ottomanTerraceRim = new THREE.Mesh(
    track(new THREE.BoxGeometry(88.6, 0.42, 0.7)),
    whiteMasonryMat
  );
  ottomanTerraceRim.position.set(4, D.roofHeight + 0.21, 27.5);
  root.add(ottomanTerraceRim);

  const ottomanTerraceY = D.roofHeight + 0.34;

  // Tightly ordered Historic Ottoman Rooftop Ribbed Lead Cupolas cleanly inset away from exterior perimeter walls
  const historicLowCupolaCoords: Array<[number, number]> = [];
  const historicTallCupolaCoords: Array<[number, number]> = [];
  for (let rx = -35; rx <= 42; rx += 7.0) {
    for (let rz = 30.0; rz <= 51.0; rz += 7.0) {
      if (!isInsideNabawiFootprint(rx, rz, -5.0)) continue;
      if (Math.hypot(rx - D.greenDomeX, rz - D.greenDomeZ) < 13.6) continue;
      if (Math.hypot(rx - 20.5, rz - 54.0) < 8.4) continue;
      if (Math.hypot(rx - 23.5, rz - 34.5) < 5.4) continue;
      if (Math.hypot(rx - 11.5, rz - 34.5) < 6.4) continue;
      let nearMinaret = false;
      for (const m of NABAWI_MINARETS) {
        if (Math.hypot(rx - m.x, rz - m.z) < 6.6) {
          nearMinaret = true;
          break;
        }
      }
      if (nearMinaret) continue;
      const gx = Math.round((rx + 35) / 7.0);
      const gz = Math.round((rz - 30.0) / 7.0);
      if ((gx + gz) % 3 === 0 || (gx % 4 === 0 && gz % 2 === 1)) {
        historicTallCupolaCoords.push([rx, rz]);
      } else {
        historicLowCupolaCoords.push([rx, rz]);
      }
    }
  }

  const _domeDummy = new THREE.Object3D();
  if (historicLowCupolaCoords.length > 0) {
    const lowPlinthInst = new THREE.InstancedMesh(
      track(new THREE.BoxGeometry(5.9, 0.38, 5.9)),
      whiteMasonryMat,
      historicLowCupolaCoords.length
    );
    const lowCapInst = new THREE.InstancedMesh(
      track(new THREE.SphereGeometry(2.65, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.48)),
      ribbedMetallicDomeMat,
      historicLowCupolaCoords.length
    );
    historicLowCupolaCoords.forEach(([cx, cz], idx) => {
      _domeDummy.position.set(cx, ottomanTerraceY + 0.19, cz);
      _domeDummy.rotation.set(0, 0, 0);
      _domeDummy.scale.set(1, 1, 1);
      _domeDummy.updateMatrix();
      lowPlinthInst.setMatrixAt(idx, _domeDummy.matrix);

      _domeDummy.position.set(cx, ottomanTerraceY + 0.32, cz);
      _domeDummy.scale.set(1, 0.64, 1);
      _domeDummy.updateMatrix();
      lowCapInst.setMatrixAt(idx, _domeDummy.matrix);
    });
    lowPlinthInst.instanceMatrix.needsUpdate = true;
    lowCapInst.instanceMatrix.needsUpdate = true;
    lowPlinthInst.computeBoundingSphere();
    lowCapInst.computeBoundingSphere();
    root.add(lowPlinthInst, lowCapInst);
  }

  if (historicTallCupolaCoords.length > 0) {
    const tallDrumInst = new THREE.InstancedMesh(
      track(new THREE.CylinderGeometry(2.62, 2.74, 1.48, 8)),
      minaretArchLanternMat,
      historicTallCupolaCoords.length
    );
    const tallCapInst = new THREE.InstancedMesh(
      track(new THREE.SphereGeometry(2.58, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      ribbedMetallicDomeMat,
      historicTallCupolaCoords.length
    );
    const tallFinInst = new THREE.InstancedMesh(
      track(new THREE.CylinderGeometry(0.05, 0.08, 0.85, 6)),
      goldMat,
      historicTallCupolaCoords.length
    );
    historicTallCupolaCoords.forEach(([cx, cz], idx) => {
      _domeDummy.position.set(cx, ottomanTerraceY + 0.74, cz);
      _domeDummy.rotation.set(0, Math.PI / 8, 0);
      _domeDummy.scale.set(1, 1, 1);
      _domeDummy.updateMatrix();
      tallDrumInst.setMatrixAt(idx, _domeDummy.matrix);

      _domeDummy.position.set(cx, ottomanTerraceY + 1.42, cz);
      _domeDummy.rotation.set(0, 0, 0);
      _domeDummy.scale.set(1, 0.86, 1);
      _domeDummy.updateMatrix();
      tallCapInst.setMatrixAt(idx, _domeDummy.matrix);

      _domeDummy.position.set(cx, ottomanTerraceY + 3.92, cz);
      _domeDummy.scale.set(1, 1, 1);
      _domeDummy.updateMatrix();
      tallFinInst.setMatrixAt(idx, _domeDummy.matrix);
    });
    tallDrumInst.instanceMatrix.needsUpdate = true;
    tallCapInst.instanceMatrix.needsUpdate = true;
    tallFinInst.instanceMatrix.needsUpdate = true;
    tallDrumInst.computeBoundingSphere();
    tallCapInst.computeBoundingSphere();
    tallFinInst.computeBoundingSphere();
    root.add(tallDrumInst, tallCapInst, tallFinInst);
  }
}
