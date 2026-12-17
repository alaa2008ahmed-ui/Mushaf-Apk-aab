import * as THREE from 'three';
import { HARAM_DIMENSIONS } from '../masjidHaram3DData';
import {
  resolveCulturalVisitorAttire,
  type AttireSceneZone,
} from '../../shared/characters/unifiedCharacterAttire';
import {
  CrowdArchetype,
  CrowdArena,
  getMasaFloorSlabY,
  KaabaActionRole,
  WalkingCrowdSeed,
} from './typesAndPaths';
import type { HaramSceneContext } from './materialsAndContext';

export function buildCrowdWalkers(ctx: HaramSceneContext): void {
  const {
    root,
    track,
    textures: { charTextures },
    mats: { contactShadowMat },
    layout: { colmanRacks, drinkingFountains },
  } = ctx;

  const { kaabaWidth: kw, kaabaDepth: kd, masaX } = HARAM_DIMENSIONS;

  const SKIN_TONES = [
    0xf5d6bc,
    0xecc3a3,
    0xdba87e,
    0xc88e60,
    0xae7248,
    0x935b38,
    0x764528,
    0x5c341d,
  ];
  const FEMALE_ABAYA_TONES = [
    0x14151a,
    0x17181f,
    0x1a1b22,
    0x1c1d24,
    0x16171d,
    0x1f2029,
  ];
  const FEMALE_SHAYLA_TONES = [
    0x181920,
    0x1b1c24,
    0x1e1f28,
    0x16171d,
    0x20222c,
    0x191a22,
  ];
  const MALE_THOBE_TONES = [
    0xffffff,
    0xfaf6ed,
    0xf2ebd9,
    0xe6dcc8,
    0xd4c4a8,
    0x475569,
    0x1e293b,
  ];
  const MALE_SHIRT_TONES = [
    0xf8fafc,
    0xdbeafe,
    0xe2e8f0,
    0xfef3c7,
    0xd1fae5,
    0x475569,
  ];
  const MALE_TSHIRT_TONES = [
    0x1e3a5f,
    0x3f4f44,
    0x4b5563,
    0x7c2d12,
    0x0f766e,
    0xe2e8f0,
    0xd6d3d1,
  ];
  const MALE_TROUSER_TONES = [0x1e293b, 0x334155, 0x27272a, 0x57534e, 0x44403c];
  const MALE_JEANS_TONES = [0x1d4ed8, 0x1e3a5f, 0x25406b, 0x18181b];
  const MALE_SUIT_TONES = [0x1e293b, 0x27272a, 0x1e3a5f, 0x334155, 0x3b2f2f];
  const MALE_TRACKSUIT_TONES = [0x334155, 0x1e293b, 0x475569, 0x262626, 0x2f3e35];
  const OUTDOOR_SNEAKER_TONES = [0xf1f5f9, 0x334155, 0x1e293b, 0x64748b];
  const OUTDOOR_DRESS_SHOE_TONES = [0x18181b, 0x3f2718, 0x1e293b];
  const TAQIYAH_TONES = [0xf8fafc, 0xefe8d8, 0xdbe1e8, 0xe5dec9];
  const SHEMAGH_TONES = [0xf8fafc, 0xfaf8f5, 0xd68989, 0xc97373];
  const HAIR_TONES = [0x1b1512, 0x2b2019, 0x3a2b20, 0x241a14];
  const ELDERLY_MALE_HAIR_TONES = [0xdbe1e8, 0xe5e7eb, 0xcbd5e1];

  ctx.crowd.palettes = {
    SKIN_TONES,
    FEMALE_ABAYA_TONES,
    FEMALE_SHAYLA_TONES,
    MALE_THOBE_TONES,
    MALE_SHIRT_TONES,
    MALE_TSHIRT_TONES,
    MALE_TROUSER_TONES,
    MALE_JEANS_TONES,
    MALE_SUIT_TONES,
    MALE_TRACKSUIT_TONES,
    TAQIYAH_TONES,
    SHEMAGH_TONES,
    HAIR_TONES,
    ELDERLY_MALE_HAIR_TONES,
  };

  const walkingSeeds: WalkingCrowdSeed[] = [];
  const innerMatafWalkersTarget = 44;
  const matafWalkersTarget = 72;
  const masaWalkersTarget = 40;

  const matafOuterPattern: CrowdArchetype[] = [
    'woman',
    'man',
    'elderly_f',
    'woman',
    'elderly_m',
    'youth_f',
    'man',
    'woman',
    'youth_m',
    'woman',
  ];
  const masaOuterPattern: CrowdArchetype[] = [
    'woman',
    'elderly_f',
    'man',
    'youth_f',
    'woman',
    'elderly_m',
    'woman',
    'youth_f',
  ];

  ctx.crowd.matafOuterPattern = matafOuterPattern;
  let prevWalkSignature = '';

  const makeSeed = (
    arena: CrowdArena,
    archetype: CrowdArchetype,
    lap: number,
    phase: number,
    speed: number,
    idxSalt: number,
    parentSeedIndex = -1,
    childRadialOffset = 0,
    baseX = 0,
    baseY = 0,
    baseZ = 0,
    baseYaw = 0,
    actionRole?: KaabaActionRole,
    waypoints?: Array<[number, number, number]>,
    isIhramOverride?: boolean,
    laneSpread = 0
  ): WalkingCrowdSeed => {
    const isFemale =
      archetype === 'woman' ||
      archetype === 'youth_f' ||
      archetype === 'child_f' ||
      archetype === 'elderly_f';
    const isElderly = archetype === 'elderly_m' || archetype === 'elderly_f';
    const isChild = archetype === 'child_m' || archetype === 'child_f';

    let heightScale = 1.0;
    let widthScale = 1.0;
    if (archetype === 'woman') {
      heightScale = 0.93 + (idxSalt % 3) * 0.015;
      widthScale = 0.94;
    } else if (archetype === 'youth_m') {
      heightScale = 0.89 + (idxSalt % 3) * 0.015;
      widthScale = 0.88;
    } else if (archetype === 'youth_f') {
      heightScale = 0.85 + (idxSalt % 3) * 0.015;
      widthScale = 0.86;
    } else if (isChild) {
      heightScale = 0.64 + (idxSalt % 2) * 0.04;
      widthScale = 0.68;
    } else if (isElderly) {
      heightScale = isFemale ? 0.89 : 0.94;
      widthScale = isFemale ? 0.95 : 0.98;
    } else {
      heightScale = 0.98 + (idxSalt % 4) * 0.02;
      widthScale = 0.98 + (idxSalt % 3) * 0.02;
    }

    const skinHex = SKIN_TONES[idxSalt % SKIN_TONES.length];
    const zone: AttireSceneZone = arena === 'plaza_walk' ? 'haram_plaza' : 'mataf_masa_ritual';
    const isStrictRitualArena = arena !== 'plaza_walk';
    const attire = resolveCulturalVisitorAttire({
      seed: idxSalt * 31 + lap * 7,
      isFemale,
      isChild,
      zone,
      ihramRate:
        isIhramOverride !== undefined ? (isIhramOverride ? 1.0 : 0.0) : undefined,
      isIndoorOrRitualNoShoes: isStrictRitualArena,
      prevSignature: prevWalkSignature,
    });
    prevWalkSignature = attire.signature;

    // For outdoor plazas, compute which footwear they would wear outdoors (always zeroed indoors by crowdPoses)
    const outdoorAttire = isStrictRitualArena
      ? attire
      : resolveCulturalVisitorAttire({
          seed: idxSalt * 31 + lap * 7,
          isFemale,
          isChild,
          zone,
          ihramRate:
            isIhramOverride !== undefined ? (isIhramOverride ? 1.0 : 0.0) : undefined,
          isIndoorOrRitualNoShoes: false,
          prevSignature: undefined,
        });
    const outdoorFootwear = isStrictRitualArena ? 'barefoot' : outdoorAttire.footwear;
    const shoeHex = outdoorAttire.shoeHex;
    const wearingSocks =
      !isStrictRitualArena &&
      !attire.isIhram &&
      !isFemale &&
      (attire.maleOutfit === 'shirt_trousers' ||
        attire.maleOutfit === 'formal_suit' ||
        attire.maleOutfit === 'tracksuit' ||
        attire.maleOutfit === 'turkish_modern' ||
        attire.maleOutfit === 'baju_sarong') &&
      idxSalt % 3 === 0;

    const hijabOrHairHex = isFemale
      ? attire.headgearHex
      : isElderly
        ? ELDERLY_MALE_HAIR_TONES[idxSalt % ELDERLY_MALE_HAIR_TONES.length]
        : HAIR_TONES[idxSalt % HAIR_TONES.length];

    let waypointDists: number[] | undefined;
    let totalPathDist = 0;
    if (waypoints && waypoints.length >= 2) {
      waypointDists = [0];
      for (let wi = 1; wi < waypoints.length; wi++) {
        const segLen = Math.hypot(
          waypoints[wi][0] - waypoints[wi - 1][0],
          waypoints[wi][2] - waypoints[wi - 1][2]
        );
        totalPathDist += Math.max(0.1, segLen);
        waypointDists.push(totalPathDist);
      }
      const closeLen = Math.hypot(
        waypoints[0][0] - waypoints[waypoints.length - 1][0],
        waypoints[0][2] - waypoints[waypoints.length - 1][2]
      );
      totalPathDist += Math.max(0.1, closeLen);
      waypointDists.push(totalPathDist);
    }

    return {
      arena,
      archetype,
      isFemale,
      isElderly,
      isChild,
      isIhram: attire.isIhram,
      hasTaqiyah: attire.hasTaqiyah,
      maleOutfit: attire.maleOutfit,
      maleHeadgear: attire.maleHeadgear,
      femaleStyle: attire.femaleStyle,
      facialHair: attire.facialHair,
      outdoorFootwear,
      shortSleeves: attire.shortSleeves,
      usesGhutra: attire.usesGhutra,
      usesBatikTexture: attire.usesBatikTexture,
      hasKameezSkirt: attire.hasKameezSkirt,
      hasSarongWrap: attire.hasSarongWrap,
      hasDjellabaHood: attire.hasDjellabaHood,
      wearingSocks,
      sockHex: attire.sockHex,
      sarongHex: attire.sarongHex,
      parentSeedIndex,
      childRadialOffset,
      lap,
      phase,
      speed,
      heightScale,
      widthScale,
      strideOffset: idxSalt * 1.13,
      skinHex,
      garmentHex: attire.garmentHex,
      pantsHex: attire.pantsHex,
      shirtOrJacketHex: attire.shirtOrJacketHex,
      shoeHex,
      hijabOrHairHex,
      taqiyahHex: attire.taqiyahHex,
      shemaghHex: attire.usesGhutra ? 0xfaf8f5 : 0xffffff,
      baseX,
      baseY,
      baseZ,
      baseYaw,
      laneSpread,
      actionRole,
      waypoints,
      waypointDists,
      totalPathDist,
    };
  };

  // 1) Tight Inner Kaaba Tawaf Rings
  const innerRingCounts = [10, 11, 11, 12];
  for (let rIdx = 0; rIdx < innerRingCounts.length; rIdx++) {
    const cnt = innerRingCounts[rIdx];
    for (let s = 0; s < cnt; s++) {
      const phase = (s / cnt + rIdx * 0.11) % 1;
      const speed = (0.024 - rIdx * 0.0022) * 0.60;
      const arch: CrowdArchetype =
        rIdx <= 1
          ? (s % 4 === 0 ? 'youth_m' : 'man')
          : matafOuterPattern[(s + rIdx) % matafOuterPattern.length];
      walkingSeeds.push(makeSeed('mataf_inner', arch, rIdx, phase, speed, 700 + rIdx * 20 + s));
    }
  }
  void innerMatafWalkersTarget;

  // 2) Populate Mataf walkers evenly per lane (CCW)
  const matafLaneSlots = [0, 1, 2, 3, 4, 5, 6];
  const matafPerLaneCounts = new Array(7).fill(0);
  const matafTotalAdults = matafWalkersTarget - 7;
  for (let i = 0; i < matafTotalAdults; i++) {
    matafPerLaneCounts[matafLaneSlots[i % 7]]++;
  }
  const matafLaneCursor = new Array(7).fill(0);
  const matafParentCandidates: number[] = [];
  for (let i = 0; i < matafTotalAdults; i++) {
    const lap = matafLaneSlots[i % 7];
    const slotIdx = matafLaneCursor[lap]++;
    const totalInLane = Math.max(1, matafPerLaneCounts[lap]);
    const phase = (slotIdx / totalInLane + lap * 0.137) % 1;
    const speed = (lap < 3 ? 0.0128 - lap * 0.0001 : 0.0124 - (lap - 3) * 0.0002) * 0.60;
    const arch: CrowdArchetype =
      lap < 3
        ? i % 4 === 0
          ? 'woman'
          : i % 3 === 0
            ? 'youth_m'
            : 'man'
        : matafOuterPattern[i % matafOuterPattern.length];
    const seedIdx = walkingSeeds.length;
    walkingSeeds.push(makeSeed('mataf', arch, lap, phase, speed, i + 3));
    if (lap >= 3 && lap <= 5 && (arch === 'man' || arch === 'woman')) {
      matafParentCandidates.push(seedIdx);
    }
  }
  const matafChildCount = matafWalkersTarget - matafTotalAdults;
  for (let c = 0; c < matafChildCount; c++) {
    const pIdx = matafParentCandidates[(c * 3) % Math.max(1, matafParentCandidates.length)] ?? 0;
    const parent = walkingSeeds[pIdx];
    const childArch: CrowdArchetype = c % 2 === 0 ? 'child_m' : 'child_f';
    walkingSeeds.push(
      makeSeed('mataf', childArch, parent.lap, parent.phase, parent.speed, 100 + c, pIdx, 0.48)
    );
  }

  // 3) Populate Al-Mas'a walkers evenly per lane (continuous round-trip Safa <-> Marwah)
  const MASA_SUMMIT_WING_SLOTS: ReadonlyArray<readonly [number, number]> = [
    [masaX - 3.85, 66.25],
    [masaX + 3.85, 66.25],
    [masaX - 2.85, 66.85],
    [masaX + 2.85, 66.85],
    [masaX - 1.95, 67.45],
    [masaX + 1.95, 67.45],
    [masaX - 3.55, 67.45],
    [masaX + 3.55, 67.45],
    [masaX - 2.65, 66.05],
    [masaX + 2.65, 66.05],
    [masaX - 4.85, 66.85],
    [masaX + 4.85, 66.85],
  ];
  const pickMasaSummitSpot = (slotIdx: number, subSalt: number, isMarwah: boolean): [number, number] => {
    const base = MASA_SUMMIT_WING_SLOTS[slotIdx % MASA_SUMMIT_WING_SLOTS.length];
    const subRow = Math.floor(subSalt / MASA_SUMMIT_WING_SLOTS.length) % 3;
    const isLeftWing = base[0] < masaX;
    const dx = (subRow - 1) * 0.45;
    const dz = (((subSalt * 7) % 3) - 1) * 0.24;
    const sx = isLeftWing
      ? THREE.MathUtils.clamp(base[0] + dx, masaX - 6.8, masaX - 1.0)
      : THREE.MathUtils.clamp(base[0] + dx, masaX + 1.0, masaX + 6.8);
    const az = THREE.MathUtils.clamp(base[1] + dz, 65.85, 67.75);
    return [sx, isMarwah ? -az : az];
  };
  const masaLaneSlots = [0, 1, 2, 3, 4, 5, 6];
  const masaPerLaneCounts = new Array(7).fill(0);
  const masaTotalAdults = masaWalkersTarget - 5;
  for (let i = 0; i < masaTotalAdults; i++) {
    masaPerLaneCounts[masaLaneSlots[i % 7]]++;
  }
  const masaLaneCursor = new Array(7).fill(0);
  const masaParentCandidates: number[] = [];
  for (let i = 0; i < masaTotalAdults; i++) {
    const lap = masaLaneSlots[i % 7];
    const slotIdx = masaLaneCursor[lap]++;
    const totalInLane = Math.max(1, masaPerLaneCounts[lap]);
    const halfPhase = (slotIdx / totalInLane + lap * 0.19) % 1;
    const roundTripPhase = lap % 2 === 0 ? halfPhase * 0.5 : 0.5 + halfPhase * 0.5;
    const speed = lap <= 1 ? 0.0156 : lap <= 4 ? 0.0154 : 0.0150;
    const arch: CrowdArchetype =
      lap <= 1
        ? i % 3 === 0
          ? 'youth_m'
          : 'man'
        : lap >= 5
          ? i % 2 === 0
            ? 'elderly_f'
            : 'elderly_m'
          : masaOuterPattern[i % masaOuterPattern.length];
    const seedIdx = walkingSeeds.length;
    const seed = makeSeed('masa', arch, lap, roundTripPhase, speed, 200 + i);
    const [sx, sz] = pickMasaSummitSpot(i, i, false);
    const [mx, mz] = pickMasaSummitSpot(i + 5, i, true);
    seed.evenLap = lap % 2 === 0 ? lap : (lap + 1) % 7;
    seed.oddLap = lap % 2 === 1 ? lap : Math.min(5, lap + 1);
    seed.safaStandX = sx;
    seed.safaStandZ = sz;
    seed.marwahStandX = mx;
    seed.marwahStandZ = mz;
    walkingSeeds.push(seed);
    if (lap >= 2 && lap <= 4 && (arch === 'man' || arch === 'woman')) {
      masaParentCandidates.push(seedIdx);
    }
  }
  const masaChildCount = masaWalkersTarget - masaTotalAdults;
  for (let c = 0; c < masaChildCount; c++) {
    const pIdx = masaParentCandidates[(c * 2) % Math.max(1, masaParentCandidates.length)] ?? walkingSeeds.length - 1;
    const parent = walkingSeeds[pIdx];
    const childArch: CrowdArchetype = c % 2 === 0 ? 'child_f' : 'child_m';
    const childSeed = makeSeed('masa', childArch, parent.lap, parent.phase, parent.speed, 300 + c, pIdx, 0.45);
    childSeed.evenLap = parent.evenLap;
    childSeed.oddLap = parent.oddLap;
    childSeed.safaStandX = parent.safaStandX;
    childSeed.safaStandZ = parent.safaStandZ;
    childSeed.marwahStandX = parent.marwahStandX;
    childSeed.marwahStandZ = parent.marwahStandZ;
    walkingSeeds.push(childSeed);
  }

  // Ground-floor Al-Mas'a walkers populated above; 2nd-floor mosque characters removed.

  // 4) Dense Animated Mu'tamirin Cluster Around the Black Stone + All 4 Kaaba Walls (with strict gender separation)
  const bsTargetX = kw / 2 + 0.05;
  const bsTargetZ = kd / 2 + 0.05;
  const blackStoneClusters: Array<{
    r: number;
    count: number;
    spanMin: number;
    spanMax: number;
    inner: boolean;
    gender: 'male' | 'female';
  }> = [
    // Men's zone (East / NE side of Black Stone corner, touching from front-east)
    { r: 0.63, count: 2, spanMin: -0.08, spanMax: 0.44, inner: true, gender: 'male' },
    { r: 1.08, count: 3, spanMin: -0.12, spanMax: 0.46, inner: false, gender: 'male' },
    { r: 1.56, count: 4, spanMin: -0.14, spanMax: 0.48, inner: false, gender: 'male' },
    { r: 2.04, count: 5, spanMin: -0.16, spanMax: 0.50, inner: false, gender: 'male' },
    // Women's zone (South / SE side of Black Stone corner, separated by clear aisle)
    { r: 0.62, count: 2, spanMin: 1.28, spanMax: 1.82, inner: true, gender: 'female' },
    { r: 1.08, count: 3, spanMin: 1.22, spanMax: 1.82, inner: false, gender: 'female' },
    { r: 1.56, count: 4, spanMin: 1.18, spanMax: 1.84, inner: false, gender: 'female' },
    { r: 2.04, count: 4, spanMin: 1.16, spanMax: 1.84, inner: false, gender: 'female' },
  ];
  const bsMaleArchs: CrowdArchetype[] = ['man', 'youth_m', 'man', 'elderly_m'];
  const bsFemaleArchs: CrowdArchetype[] = ['woman', 'youth_f', 'woman', 'elderly_f'];
  let bsSalt = 900;
  blackStoneClusters.forEach((row, rIdx) => {
    for (let k = 0; k < row.count; k++) {
      const frac = row.count === 1 ? 0.5 : k / (row.count - 1);
      const ang = THREE.MathUtils.lerp(row.spanMin, row.spanMax, frac);
      const jitterR = row.inner ? 0 : ((k % 3) - 1) * 0.05;
      const px = bsTargetX + Math.cos(ang) * (row.r + jitterR);
      const pz = bsTargetZ + Math.sin(ang) * (row.r + jitterR);
      const yaw = Math.atan2(bsTargetX - px, bsTargetZ - pz);
      const arch: CrowdArchetype =
        row.gender === 'male'
          ? bsMaleArchs[(k + rIdx) % bsMaleArchs.length]
          : bsFemaleArchs[(k + rIdx) % bsFemaleArchs.length];
      walkingSeeds.push(
        makeSeed(
          'kaaba_static',
          arch,
          0,
          (bsSalt * 0.173) % 1,
          1,
          bsSalt++,
          -1,
          0,
          px,
          0.06,
          pz,
          yaw,
          row.inner ? 'black_stone_inner' : 'black_stone_queue'
        )
      );
    }
  });

  // Wall supplicants positioned right against Shadharwan edge so hands physically touch Kaaba Kiswah / Hatim,
  // with men (East Multazam & West walls) separated from women (South wall & Hijr Ismail/Hatim)
  const kaabaSideSupplicants: Array<{ x: number; z: number; yaw: number; gender: 'male' | 'female' }> = [
    // East Wall (Al-Multazam) — Men touching Kiswah (x = 3.10 + 0.56 = 3.66)
    { x: 3.66, z: -2.45, yaw: -Math.PI / 2, gender: 'male' },
    { x: 3.67, z: -1.65, yaw: -Math.PI / 2, gender: 'male' },
    { x: 3.66, z: -0.85, yaw: -Math.PI / 2, gender: 'male' },
    { x: 3.67, z: 0.05, yaw: -Math.PI / 2, gender: 'male' },
    { x: 3.66, z: 0.95, yaw: -Math.PI / 2, gender: 'male' },
    { x: 3.67, z: 1.85, yaw: -Math.PI / 2, gender: 'male' },
    { x: 3.66, z: 2.65, yaw: -Math.PI / 2, gender: 'male' },
    // South Wall — Women touching Kiswah (z = 3.60 + 0.535 = 4.135)
    { x: 1.95, z: 4.135, yaw: Math.PI, gender: 'female' },
    { x: 1.15, z: 4.14, yaw: Math.PI, gender: 'female' },
    { x: 0.35, z: 4.135, yaw: Math.PI, gender: 'female' },
    { x: -0.45, z: 4.14, yaw: Math.PI, gender: 'female' },
    { x: -1.25, z: 4.135, yaw: Math.PI, gender: 'female' },
    { x: -2.05, z: 4.14, yaw: Math.PI, gender: 'female' },
    { x: -2.7, z: 4.135, yaw: Math.PI, gender: 'female' },
    // West Wall — Men touching Kiswah (x = -3.10 - 0.56 = -3.66, clear of Yemeni corner)
    { x: -3.66, z: 2.15, yaw: Math.PI / 2, gender: 'male' },
    { x: -3.67, z: 1.15, yaw: Math.PI / 2, gender: 'male' },
    { x: -3.66, z: 0.15, yaw: Math.PI / 2, gender: 'male' },
    { x: -3.67, z: -0.85, yaw: Math.PI / 2, gender: 'male' },
    { x: -3.66, z: -1.85, yaw: Math.PI / 2, gender: 'male' },
    { x: -3.67, z: -2.7, yaw: Math.PI / 2, gender: 'male' },
  ];
  for (let h = 0; h < 6; h++) {
    const hAng = THREE.MathUtils.lerp(-Math.PI * 0.80, -Math.PI * 0.20, h / 5);
    const hx = Math.cos(hAng) * 5.22;
    const hz = -4.45 + Math.sin(hAng) * 5.22;
    const hyaw = Math.atan2(-hx, -4.45 - hz);
    kaabaSideSupplicants.push({ x: hx, z: hz, yaw: hyaw, gender: 'female' });
  }
  kaabaSideSupplicants.forEach(({ x: kx, z: kz, yaw: kyaw, gender }, idx) => {
    const arch: CrowdArchetype =
      gender === 'male'
        ? bsMaleArchs[idx % bsMaleArchs.length]
        : bsFemaleArchs[idx % bsFemaleArchs.length];
    walkingSeeds.push(
      makeSeed(
        'kaaba_static',
        arch,
        0,
        (idx * 0.19) % 1,
        1,
        1050 + idx,
        -1,
        0,
        kx,
        0.06,
        kz,
        kyaw,
        'kaaba_dua'
      )
    );
  });

  // 5) Zamzam-Drinking Pilgrims at ALL Zamzam Coolers & Drinking Fountains
  const getGroundYForStation = (sx: number, sz: number): number => {
    const r = Math.hypot(sx, sz);
    if (r < 42.5) return 0.06;
    if (sx > 58 && sx < 89 && Math.abs(sz) < 82) return getMasaFloorSlabY(sz);
    if (sx < -52 && sx > -79 && sz > -2 && sz < 46) return 0.085;
    if (
      (Math.abs(sx) < 57 && sz < -59 && sz > -103) ||
      (sx < -54 && sx > -77 && sz < -59 && sz > -103) ||
      (Math.abs(sx) < 55 && sz <= -132 && sz >= -155)
    ) {
      return 0.15;
    }
    if (r < 62.5) return 0.08;
    return 0.0;
  };

  let zamSalt = 1200;
  const addStationDrinkers = (sx: number, sz: number, rotY: number, isHeroStation: boolean) => {
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const floorY = getGroundYForStation(sx, sz);
    const yawToStation = rotY + Math.PI;
    const lateralOffsets = isHeroStation
      ? [-0.68]
      : zamSalt % 3 === 0
        ? [-0.52, 0.52]
        : [zamSalt % 2 === 0 ? -0.34 : 0.34];
    lateralOffsets.forEach((ox, slotIdx) => {
      const standDist = 0.84 + slotIdx * 0.05;
      const px = sx + cosR * ox + sinR * standDist;
      const pz = sz - sinR * ox + cosR * standDist;
      const arch = matafOuterPattern[(zamSalt + slotIdx) % matafOuterPattern.length];
      walkingSeeds.push(
        makeSeed(
          'zamzam_drinker',
          arch,
          0,
          ((zamSalt * 0.27 + slotIdx * 0.43) % 1),
          1,
          zamSalt++,
          -1,
          0,
          px,
          floorY,
          pz,
          yawToStation,
          'zamzam'
        )
      );
    });
  };
  colmanRacks.forEach((rack) => {
    const nearHeroZamzam = Math.hypot(rack.x - 33.70, rack.z - 19.86) < 2.8;
    addStationDrinkers(rack.x, rack.z, rack.rotY, nearHeroZamzam);
  });
  drinkingFountains.forEach((f) => {
    const nearHeroZamzam = Math.hypot(f.x - 33.70, f.z - 19.86) < 2.8;
    addStationDrinkers(f.x, f.z, f.rotY, nearHeroZamzam);
  });

  // 6) Abundant Walking Pilgrims & Visitors Across ALL Outer Plazas, Gates & Mosque Corridors
  const plazaWalkLoops: Array<{ pts: Array<[number, number, number]>; count: number; speed: number; spread?: number }> = [
    {
      pts: [
        [-12.5, 0.02, 126],
        [-11.5, 0.02, 96],
        [-11.5, 0.02, 72],
        [-10.8, 0.08, 48],
        [-8.8, 0.08, 48],
        [-8.5, 0.02, 72],
        [-8.5, 0.02, 96],
        [-8.5, 0.02, 126],
      ],
      count: 22,
      speed: 0.011,
      spread: 1.8,
    },
    {
      pts: [
        [-42, 0.02, 104],
        [-10, 0.02, 92],
        [24, 0.02, 98],
        [44, 0.02, 114],
        [10, 0.02, 120],
        [-28, 0.02, 118],
      ],
      count: 26,
      speed: 0.0092,
      spread: 3.4,
    },
    {
      pts: [
        [-10, 0.02, 96],
        [-10, 0.02, 72],
        [26, 0.02, 72],
        [26, 0.02, 96],
      ],
      count: 20,
      speed: 0.0108,
      spread: 1.8,
    },
    {
      pts: [
        [26, 0.02, 114],
        [26, 0.02, 92],
        [26, 0.02, 66],
        [48.5, 0.02, 66],
        [48.5, 0.02, 86],
        [64, 0.02, 98],
        [72, 0.02, 116],
        [46, 0.02, 120],
      ],
      count: 18,
      speed: 0.0105,
      spread: 2.2,
    },
    {
      pts: [
        [-104, 0.02, 22.4],
        [-86, 0.14, 22.4],
        [-48, 0.14, 22.4],
        [-48, 0.14, 25.6],
        [-86, 0.14, 25.6],
        [-104, 0.02, 25.6],
      ],
      count: 16,
      speed: 0.0118,
      spread: 1.1,
    },
    {
      pts: [
        [-94, 0.02, -32],
        [-86, 0.02, 12],
        [-88, 0.02, 54],
        [-104, 0.02, 42],
        [-106, 0.02, -8],
      ],
      count: 20,
      speed: 0.0105,
      spread: 3.0,
    },
    {
      pts: [
        [-2.5, 0.02, -168],
        [-2.5, 0.17, -144],
        [-2.4, 0.17, -118],
        [-2.4, 0.17, -88],
        [-2.2, 0.17, -60],
        [-2.0, 0.06, -35],
        [2.0, 0.06, -35],
        [2.2, 0.17, -60],
        [2.4, 0.17, -88],
        [2.4, 0.17, -118],
        [2.5, 0.17, -144],
        [2.5, 0.02, -168],
      ],
      count: 18,
      speed: 0.0095,
      spread: 0.75,
    },
    {
      pts: [
        [-44, 0.08, -113],
        [0, 0.18, -113],
        [31, 0.08, -113],
        [31, 0.08, -123],
        [0, 0.18, -123],
        [-44, 0.08, -123],
      ],
      count: 20,
      speed: 0.0096,
      spread: 1.8,
    },
    {
      pts: [
        [-50, 0.02, -160],
        [0, 0.02, -160],
        [50, 0.02, -160],
        [46, 0.02, -174],
        [0, 0.02, -176],
        [-46, 0.02, -174],
      ],
      count: 22,
      speed: 0.009,
      spread: 2.8,
    },
    {
      pts: [
        [-98, 0.02, -120],
        [-84, 0.02, -104],
        [-84, 0.02, -48],
        [-98, 0.02, -48],
        [-104, 0.02, -88],
      ],
      count: 16,
      speed: 0.0104,
      spread: 2.0,
    },
    {
      pts: [
        [96, 0.02, -114],
        [94, 0.02, -82],
        [96, 0.02, -46],
        [108, 0.02, -52],
        [108, 0.02, -98],
      ],
      count: 16,
      speed: 0.0108,
      spread: 2.5,
    },
    {
      pts: [
        [108, 0.02, 46],
        [96, 0.02, 28],
        [95, 0.02, -2],
        [96, 0.02, -32],
        [108, 0.02, -42],
        [116, 0.02, 2],
      ],
      count: 22,
      speed: 0.0104,
      spread: 3.0,
    },
    {
      pts: [
        [95, 0.02, 8],
        [96, 0.02, 54],
        [98, 0.02, 92],
        [108, 0.02, 80],
        [108, 0.02, 34],
      ],
      count: 16,
      speed: 0.0112,
      spread: 2.6,
    },
    {
      pts: [
        [-88, 0.02, 108],
        [-64, 0.02, 88],
        [-78, 0.02, 74],
        [-82, 0.02, 52],
        [-96, 0.02, 62],
        [-96, 0.02, 90],
      ],
      count: 18,
      speed: 0.0114,
      spread: 2.0,
    },
  ];
  let plazaSalt = 1600;
  plazaWalkLoops.forEach((loop, loopIdx) => {
    for (let k = 0; k < loop.count; k++) {
      const arch = matafOuterPattern[(plazaSalt + k) % matafOuterPattern.length];
      const phase = (k / loop.count + loopIdx * 0.11 + (k % 5) * 0.019) % 1;
      const spreadMax = loop.spread ?? 1.8;
      const laneSpread = (((k * 7) % 11) / 10 - 0.5) * 2 * spreadMax;
      walkingSeeds.push(
        makeSeed(
          'plaza_walk',
          arch,
          0,
          phase,
          loop.speed * (0.88 + (k % 5) * 0.055),
          plazaSalt++,
          -1,
          0,
          0,
          0,
          0,
          0,
          undefined,
          loop.pts,
          undefined,
          laneSpread
        )
      );
    }
  });

  const totalWalkers = walkingSeeds.length;
  ctx.crowd.walkingSeeds = walkingSeeds;
  ctx.crowd.totalWalkers = totalWalkers;

  const crowdSkinBaseMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: charTextures.skinColorMap,
    })
  );
  const crowdClothBaseMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: charTextures.abayaColorMap,
      bumpMap: charTextures.abayaBumpMap,
      bumpScale: 0.017,
    })
  );
  const crowdIhramBaseMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: charTextures.ihramColorMap,
      bumpMap: charTextures.ihramBumpMap,
      bumpScale: 0.018,
    })
  );
  const crowdHairBaseMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      bumpMap: charTextures.hairBumpMap,
      bumpScale: 0.01,
    })
  );
  const crowdFaceFeatureMat = track(new THREE.MeshLambertMaterial({ color: 0x1a120f }));
  const crowdFaceScleraMat = track(new THREE.MeshLambertMaterial({ color: 0xfafaf8 }));
  const crowdFaceGlintMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const crowdFaceLipMat = track(new THREE.MeshLambertMaterial({ color: 0xb26c60 }));
  const crowdSandalMat = track(new THREE.MeshLambertMaterial({ color: 0x5c3a21 }));
  const caneMat = track(new THREE.MeshLambertMaterial({ color: 0x6b4423 }));

  const crowdGeos = ctx.crowd.geos;
  const crowdLowGeos = ctx.crowd.lowGeos;
  const {
    cHeadGeo,
    cFaceScleraGeo,
    cFaceDetailGeo,
    cFaceGlintGeo,
    cFaceLipsGeo,
    cMaleBeardGeo,
    cLightBeardGeo,
    cMustacheGeo,
    cHairCapGeo,
    cShortHairGeo,
    cTorsoGeo,
    cShirtTorsoGeo,
    cSuitJacketGeo,
    cIzarGeo,
    cThobeGeo,
    cKameezSkirtGeo,
    cSarongWrapGeo,
    cDjellabaHoodGeo,
    cTrouserPelvisGeo,
    cTrouserTubeGeo,
    cSashGeo,
    cCoveredRidaGeo,
    cAbayaGeo,
    cHijabGeo,
    cKhimarGeo,
    cNiqabGeo,
    cArmGeo,
    cUpperSleeveGeo,
    cHandGeo,
    cHandRGeo,
    cLegBareGeo: cLegGeo,
    cSandalGeo,
    cSneakerGeo,
    cDressShoeGeo,
    cFemaleFlatGeo,
    cTaqiyahGeo,
    cSongkokGeo,
    cShemaghGeo,
    cAgalGeo,
    cShadowGeo,
  } = crowdGeos;

  const {
    cHeadGeoLow,
    cTorsoGeoLow,
    cIzarGeoLow,
    cThobeGeoLow,
    cTrouserPelvisGeoLow,
    cAbayaGeoLow,
    cHijabGeoLow,
    cKhimarGeoLow,
    cArmGeoLow,
    cHandGeoLow,
    cLegBareGeoLow: cLegGeoLow,
  } = crowdLowGeos;

  const cCaneGeo = track(new THREE.CylinderGeometry(0.016, 0.013, 0.86, 6));
  const cCupGeo = track(new THREE.CylinderGeometry(0.038, 0.025, 0.095, 8));
  const zamzamCupMat = track(new THREE.MeshLambertMaterial({ color: 0xf8fafc }));
  const crowdAgalMat = track(new THREE.MeshLambertMaterial({ color: 0x111116 }));
  const crowdShoeBaseMat = track(new THREE.MeshLambertMaterial({ color: 0xffffff }));
  const crowdShemaghCheckMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: charTextures.shemaghPatternMap,
      bumpMap: charTextures.abayaBumpMap,
      bumpScale: 0.015,
    })
  );
  const crowdBatikBaseMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: charTextures.batikPatternMap,
      bumpMap: charTextures.abayaBumpMap,
      bumpScale: 0.014,
    })
  );
  const crowdSarongBaseMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: charTextures.sarongPatternMap,
      bumpMap: charTextures.abayaBumpMap,
      bumpScale: 0.015,
    })
  );
  const crowdSongkokBaseMat = track(new THREE.MeshLambertMaterial({ color: 0x18181f }));

  ctx.crowd.skinBaseMat = crowdSkinBaseMat;
  ctx.crowd.clothBaseMat = crowdClothBaseMat;
  ctx.crowd.ihramBaseMat = crowdIhramBaseMat;
  ctx.crowd.hairBaseMat = crowdHairBaseMat;
  ctx.crowd.faceFeatureMat = crowdFaceFeatureMat;
  ctx.crowd.faceScleraMat = crowdFaceScleraMat;
  ctx.crowd.faceGlintMat = crowdFaceGlintMat;
  ctx.crowd.faceLipMat = crowdFaceLipMat;
  ctx.crowd.crowdAgalMat = crowdAgalMat;
  ctx.crowd.caneMat = caneMat;
  ctx.crowd.shemaghCheckMat = crowdShemaghCheckMat;
  ctx.crowd.batikBaseMat = crowdBatikBaseMat;
  ctx.crowd.sarongBaseMat = crowdSarongBaseMat;
  ctx.crowd.songkokBaseMat = crowdSongkokBaseMat;

  const crowdHeadInst = track(new THREE.InstancedMesh(cHeadGeo, crowdSkinBaseMat, totalWalkers));
  const crowdFaceScleraInst = track(new THREE.InstancedMesh(cFaceScleraGeo, crowdFaceScleraMat, totalWalkers));
  const crowdFaceInst = track(new THREE.InstancedMesh(cFaceDetailGeo, crowdFaceFeatureMat, totalWalkers));
  const crowdFaceGlintInst = track(new THREE.InstancedMesh(cFaceGlintGeo, crowdFaceGlintMat, totalWalkers));
  const crowdFaceLipsInst = track(new THREE.InstancedMesh(cFaceLipsGeo, crowdFaceLipMat, totalWalkers));
  const crowdBeardInst = track(new THREE.InstancedMesh(cMaleBeardGeo, crowdHairBaseMat, totalWalkers));
  const crowdLightBeardInst = track(new THREE.InstancedMesh(cLightBeardGeo, crowdHairBaseMat, totalWalkers));
  const crowdMustacheInst = track(new THREE.InstancedMesh(cMustacheGeo, crowdHairBaseMat, totalWalkers));
  const crowdTorsoInst = track(new THREE.InstancedMesh(cTorsoGeo, crowdClothBaseMat, totalWalkers));
  const crowdCoveredRidaInst = track(new THREE.InstancedMesh(cCoveredRidaGeo, crowdIhramBaseMat, totalWalkers));
  const crowdShirtTorsoInst = track(new THREE.InstancedMesh(cShirtTorsoGeo, crowdClothBaseMat, totalWalkers));
  const crowdBatikTorsoInst = track(new THREE.InstancedMesh(cShirtTorsoGeo, crowdBatikBaseMat, totalWalkers));
  const crowdSuitJacketInst = track(new THREE.InstancedMesh(cSuitJacketGeo, crowdClothBaseMat, totalWalkers));
  const crowdIzarInst = track(new THREE.InstancedMesh(cIzarGeo, crowdIhramBaseMat, totalWalkers));
  const crowdThobeInst = track(new THREE.InstancedMesh(cThobeGeo, crowdClothBaseMat, totalWalkers));
  const crowdKameezSkirtInst = track(new THREE.InstancedMesh(cKameezSkirtGeo, crowdClothBaseMat, totalWalkers));
  const crowdSarongWrapInst = track(new THREE.InstancedMesh(cSarongWrapGeo, crowdSarongBaseMat, totalWalkers));
  const crowdDjellabaHoodInst = track(new THREE.InstancedMesh(cDjellabaHoodGeo, crowdClothBaseMat, totalWalkers));
  const crowdTrouserPelvisInst = track(new THREE.InstancedMesh(cTrouserPelvisGeo, crowdClothBaseMat, totalWalkers));
  const crowdTrouserLegLInst = track(new THREE.InstancedMesh(cTrouserTubeGeo, crowdClothBaseMat, totalWalkers));
  const crowdTrouserLegRInst = track(new THREE.InstancedMesh(cTrouserTubeGeo, crowdClothBaseMat, totalWalkers));
  const crowdAbayaInst = track(new THREE.InstancedMesh(cAbayaGeo, crowdClothBaseMat, totalWalkers));
  const crowdHijabInst = track(new THREE.InstancedMesh(cHijabGeo, crowdClothBaseMat, totalWalkers));
  const crowdKhimarInst = track(new THREE.InstancedMesh(cKhimarGeo, crowdClothBaseMat, totalWalkers));
  const crowdNiqabInst = track(new THREE.InstancedMesh(cNiqabGeo, crowdClothBaseMat, totalWalkers));
  const crowdHairInst = track(new THREE.InstancedMesh(cHairCapGeo, crowdHairBaseMat, totalWalkers));
  const crowdShortHairInst = track(new THREE.InstancedMesh(cShortHairGeo, crowdHairBaseMat, totalWalkers));
  const crowdTaqiyahInst = track(new THREE.InstancedMesh(cTaqiyahGeo, crowdClothBaseMat, totalWalkers));
  const crowdSongkokInst = track(new THREE.InstancedMesh(cSongkokGeo, crowdSongkokBaseMat, totalWalkers));
  const crowdShemaghInst = track(new THREE.InstancedMesh(cShemaghGeo, crowdShemaghCheckMat, totalWalkers));
  const crowdGhutraInst = track(new THREE.InstancedMesh(cShemaghGeo, crowdClothBaseMat, totalWalkers));
  const crowdAgalInst = track(new THREE.InstancedMesh(cAgalGeo, crowdAgalMat, totalWalkers));
  const crowdSashInst = track(new THREE.InstancedMesh(cSashGeo, crowdIhramBaseMat, totalWalkers));
  const crowdArmLInst = track(new THREE.InstancedMesh(cArmGeo, crowdClothBaseMat, totalWalkers));
  const crowdArmRInst = track(new THREE.InstancedMesh(cArmGeo, crowdClothBaseMat, totalWalkers));
  const crowdShortSleeveLInst = track(new THREE.InstancedMesh(cUpperSleeveGeo, crowdClothBaseMat, totalWalkers));
  const crowdShortSleeveRInst = track(new THREE.InstancedMesh(cUpperSleeveGeo, crowdClothBaseMat, totalWalkers));
  const crowdBatikShortSleeveLInst = track(new THREE.InstancedMesh(cUpperSleeveGeo, crowdBatikBaseMat, totalWalkers));
  const crowdBatikShortSleeveRInst = track(new THREE.InstancedMesh(cUpperSleeveGeo, crowdBatikBaseMat, totalWalkers));
  const crowdHandLInst = track(new THREE.InstancedMesh(cHandGeo, crowdClothBaseMat, totalWalkers));
  const crowdHandRInst = track(new THREE.InstancedMesh(cHandRGeo, crowdClothBaseMat, totalWalkers));
  const crowdLegLInst = track(new THREE.InstancedMesh(cLegGeo, crowdClothBaseMat, totalWalkers));
  const crowdLegRInst = track(new THREE.InstancedMesh(cLegGeo, crowdClothBaseMat, totalWalkers));
  const crowdSandalLInst = track(new THREE.InstancedMesh(cSandalGeo, crowdSandalMat, totalWalkers));
  const crowdSandalRInst = track(new THREE.InstancedMesh(cSandalGeo, crowdSandalMat, totalWalkers));
  const crowdSneakerLInst = track(new THREE.InstancedMesh(cSneakerGeo, crowdShoeBaseMat, totalWalkers));
  const crowdSneakerRInst = track(new THREE.InstancedMesh(cSneakerGeo, crowdShoeBaseMat, totalWalkers));
  const crowdDressShoeLInst = track(new THREE.InstancedMesh(cDressShoeGeo, crowdShoeBaseMat, totalWalkers));
  const crowdDressShoeRInst = track(new THREE.InstancedMesh(cDressShoeGeo, crowdShoeBaseMat, totalWalkers));
  const crowdFemaleFlatLInst = track(new THREE.InstancedMesh(cFemaleFlatGeo, crowdShoeBaseMat, totalWalkers));
  const crowdFemaleFlatRInst = track(new THREE.InstancedMesh(cFemaleFlatGeo, crowdShoeBaseMat, totalWalkers));
  const crowdCaneInst = track(new THREE.InstancedMesh(cCaneGeo, caneMat, totalWalkers));
  const crowdCupInst = track(new THREE.InstancedMesh(cCupGeo, zamzamCupMat, totalWalkers));

  // Distant Low-LOD Instances (~85% fewer triangles, zero-scaled at init)
  const crowdHeadLowInst = track(new THREE.InstancedMesh(cHeadGeoLow, crowdSkinBaseMat, totalWalkers));
  const crowdTorsoLowInst = track(new THREE.InstancedMesh(cTorsoGeoLow, crowdClothBaseMat, totalWalkers));
  const crowdCoveredRidaLowInst = track(new THREE.InstancedMesh(cCoveredRidaGeo, crowdIhramBaseMat, totalWalkers));
  const crowdIzarLowInst = track(new THREE.InstancedMesh(cIzarGeoLow, crowdIhramBaseMat, totalWalkers));
  const crowdThobeLowInst = track(new THREE.InstancedMesh(cThobeGeoLow, crowdClothBaseMat, totalWalkers));
  const crowdTrouserPelvisLowInst = track(new THREE.InstancedMesh(cTrouserPelvisGeoLow, crowdClothBaseMat, totalWalkers));
  const crowdAbayaLowInst = track(new THREE.InstancedMesh(cAbayaGeoLow, crowdClothBaseMat, totalWalkers));
  const crowdHijabLowInst = track(new THREE.InstancedMesh(cHijabGeoLow, crowdClothBaseMat, totalWalkers));
  const crowdKhimarLowInst = track(new THREE.InstancedMesh(cKhimarGeoLow, crowdClothBaseMat, totalWalkers));
  const crowdArmLLowInst = track(new THREE.InstancedMesh(cArmGeoLow, crowdClothBaseMat, totalWalkers));
  const crowdArmRLowInst = track(new THREE.InstancedMesh(cArmGeoLow, crowdClothBaseMat, totalWalkers));
  const crowdHandLLowInst = track(new THREE.InstancedMesh(cHandGeoLow, crowdClothBaseMat, totalWalkers));
  const crowdHandRLowInst = track(new THREE.InstancedMesh(cHandGeoLow, crowdClothBaseMat, totalWalkers));
  const crowdLegLLowInst = track(new THREE.InstancedMesh(cLegGeoLow, crowdClothBaseMat, totalWalkers));
  const crowdLegRLowInst = track(new THREE.InstancedMesh(cLegGeoLow, crowdClothBaseMat, totalWalkers));
  const crowdShadowInst = track(new THREE.InstancedMesh(cShadowGeo, contactShadowMat, totalWalkers));
  crowdShadowInst.frustumCulled = false;
  crowdShadowInst.castShadow = false;
  crowdShadowInst.receiveShadow = false;
  crowdShadowInst.renderOrder = 1;
  root.add(crowdShadowInst);

  const crowdInstList = [
    crowdHeadInst,
    crowdFaceScleraInst,
    crowdFaceInst,
    crowdFaceGlintInst,
    crowdFaceLipsInst,
    crowdBeardInst,
    crowdLightBeardInst,
    crowdMustacheInst,
    crowdTorsoInst,
    crowdCoveredRidaInst,
    crowdShirtTorsoInst,
    crowdBatikTorsoInst,
    crowdSuitJacketInst,
    crowdIzarInst,
    crowdThobeInst,
    crowdKameezSkirtInst,
    crowdSarongWrapInst,
    crowdDjellabaHoodInst,
    crowdTrouserPelvisInst,
    crowdTrouserLegLInst,
    crowdTrouserLegRInst,
    crowdAbayaInst,
    crowdHijabInst,
    crowdKhimarInst,
    crowdNiqabInst,
    crowdHairInst,
    crowdShortHairInst,
    crowdTaqiyahInst,
    crowdSongkokInst,
    crowdShemaghInst,
    crowdGhutraInst,
    crowdAgalInst,
    crowdSashInst,
    crowdArmLInst,
    crowdArmRInst,
    crowdShortSleeveLInst,
    crowdShortSleeveRInst,
    crowdBatikShortSleeveLInst,
    crowdBatikShortSleeveRInst,
    crowdHandLInst,
    crowdHandRInst,
    crowdLegLInst,
    crowdLegRInst,
    crowdSandalLInst,
    crowdSandalRInst,
    crowdSneakerLInst,
    crowdSneakerRInst,
    crowdDressShoeLInst,
    crowdDressShoeRInst,
    crowdFemaleFlatLInst,
    crowdFemaleFlatRInst,
    crowdCaneInst,
    crowdCupInst,
  ];
  const crowdLowInstList = [
    crowdHeadLowInst,
    crowdTorsoLowInst,
    crowdCoveredRidaLowInst,
    crowdIzarLowInst,
    crowdThobeLowInst,
    crowdTrouserPelvisLowInst,
    crowdAbayaLowInst,
    crowdHijabLowInst,
    crowdKhimarLowInst,
    crowdArmLLowInst,
    crowdArmRLowInst,
    crowdHandLLowInst,
    crowdHandRLowInst,
    crowdLegLLowInst,
    crowdLegRLowInst,
  ];
  const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  crowdInstList.forEach((inst) => {
    inst.frustumCulled = false;
    root.add(inst);
  });
  crowdLowInstList.forEach((inst) => {
    inst.frustumCulled = false;
    for (let k = 0; k < totalWalkers; k++) inst.setMatrixAt(k, _zeroMat);
    inst.instanceMatrix.needsUpdate = true;
    root.add(inst);
  });

  const _tmpColor = new THREE.Color();
  for (let i = 0; i < totalWalkers; i++) {
    const s = walkingSeeds[i];
    _tmpColor.setHex(s.skinHex);
    crowdHeadInst.setColorAt(i, _tmpColor);
    crowdHeadLowInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.skinHex);
    crowdHandLInst.setColorAt(i, _tmpColor);
    crowdHandRInst.setColorAt(i, _tmpColor);
    crowdHandLLowInst.setColorAt(i, _tmpColor);
    crowdHandRLowInst.setColorAt(i, _tmpColor);

    const footHex = s.wearingSocks && s.sockHex !== undefined ? s.sockHex : s.skinHex;
    _tmpColor.setHex(footHex);
    crowdLegLInst.setColorAt(i, _tmpColor);
    crowdLegRInst.setColorAt(i, _tmpColor);

    const usesPantsLow =
      !s.isFemale &&
      !s.isIhram &&
      s.maleOutfit !== 'thobe' &&
      s.maleOutfit !== 'african_kaftan';
    _tmpColor.setHex(usesPantsLow ? s.pantsHex : footHex);
    crowdLegLLowInst.setColorAt(i, _tmpColor);
    crowdLegRLowInst.setColorAt(i, _tmpColor);

    const torsoHex = s.isFemale
      ? s.garmentHex
      : s.isIhram
        ? s.skinHex
        : s.maleOutfit === 'formal_suit'
          ? 0xf8fafc
          : s.shirtOrJacketHex;
    _tmpColor.setHex(torsoHex);
    crowdTorsoInst.setColorAt(i, _tmpColor);
    crowdTorsoLowInst.setColorAt(i, _tmpColor);
    _tmpColor.setHex(0xfdfcf9);
    crowdCoveredRidaInst.setColorAt(i, _tmpColor);
    crowdCoveredRidaLowInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.shirtOrJacketHex);
    crowdShirtTorsoInst.setColorAt(i, _tmpColor);
    crowdBatikTorsoInst.setColorAt(i, _tmpColor);
    crowdSuitJacketInst.setColorAt(i, _tmpColor);
    crowdShortSleeveLInst.setColorAt(i, _tmpColor);
    crowdShortSleeveRInst.setColorAt(i, _tmpColor);
    crowdBatikShortSleeveLInst.setColorAt(i, _tmpColor);
    crowdBatikShortSleeveRInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.pantsHex);
    crowdTrouserPelvisInst.setColorAt(i, _tmpColor);
    crowdTrouserPelvisLowInst.setColorAt(i, _tmpColor);
    crowdTrouserLegLInst.setColorAt(i, _tmpColor);
    crowdTrouserLegRInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.garmentHex);
    crowdIzarInst.setColorAt(i, _tmpColor);
    crowdThobeInst.setColorAt(i, _tmpColor);
    crowdKameezSkirtInst.setColorAt(i, _tmpColor);
    crowdDjellabaHoodInst.setColorAt(i, _tmpColor);
    crowdAbayaInst.setColorAt(i, _tmpColor);
    crowdIzarLowInst.setColorAt(i, _tmpColor);
    crowdThobeLowInst.setColorAt(i, _tmpColor);
    crowdAbayaLowInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.sarongHex ?? s.garmentHex);
    crowdSarongWrapInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.hijabOrHairHex);
    crowdHijabInst.setColorAt(i, _tmpColor);
    crowdKhimarInst.setColorAt(i, _tmpColor);
    crowdHijabLowInst.setColorAt(i, _tmpColor);
    crowdKhimarLowInst.setColorAt(i, _tmpColor);
    _tmpColor.setHex(
      s.femaleStyle === 'female_ihram' || s.femaleStyle === 'female_ihram_niqab'
        ? 0xf8fafc
        : s.femaleStyle === 'abaya_niqab'
          ? s.garmentHex
          : s.hijabOrHairHex
    );
    crowdNiqabInst.setColorAt(i, _tmpColor);
    _tmpColor.setHex(s.hijabOrHairHex);
    crowdHairInst.setColorAt(i, _tmpColor);
    crowdShortHairInst.setColorAt(i, _tmpColor);
    crowdBeardInst.setColorAt(i, _tmpColor);
    crowdLightBeardInst.setColorAt(i, _tmpColor);
    crowdMustacheInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.taqiyahHex);
    crowdTaqiyahInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(0xffffff);
    crowdShemaghInst.setColorAt(i, _tmpColor);
    _tmpColor.setHex(0xfaf8f5);
    crowdGhutraInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.shoeHex);
    crowdSneakerLInst.setColorAt(i, _tmpColor);
    crowdSneakerRInst.setColorAt(i, _tmpColor);
    crowdDressShoeLInst.setColorAt(i, _tmpColor);
    crowdDressShoeRInst.setColorAt(i, _tmpColor);
    crowdFemaleFlatLInst.setColorAt(i, _tmpColor);
    crowdFemaleFlatRInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(0xffffff);
    crowdSashInst.setColorAt(i, _tmpColor);

    const armHex = s.isFemale
      ? s.garmentHex
      : s.isIhram
        ? s.skinHex
        : s.shortSleeves
          ? s.skinHex
          : s.shirtOrJacketHex;
    _tmpColor.setHex(armHex);
    crowdArmLInst.setColorAt(i, _tmpColor);
    crowdArmRInst.setColorAt(i, _tmpColor);
    crowdArmLLowInst.setColorAt(i, _tmpColor);
    crowdArmRLowInst.setColorAt(i, _tmpColor);
  }
  [
    crowdHeadInst,
    crowdBeardInst,
    crowdLightBeardInst,
    crowdMustacheInst,
    crowdLegLInst,
    crowdLegRInst,
    crowdTorsoInst,
    crowdCoveredRidaInst,
    crowdShirtTorsoInst,
    crowdBatikTorsoInst,
    crowdSuitJacketInst,
    crowdIzarInst,
    crowdThobeInst,
    crowdKameezSkirtInst,
    crowdSarongWrapInst,
    crowdDjellabaHoodInst,
    crowdTrouserPelvisInst,
    crowdTrouserLegLInst,
    crowdTrouserLegRInst,
    crowdAbayaInst,
    crowdHijabInst,
    crowdKhimarInst,
    crowdNiqabInst,
    crowdHairInst,
    crowdShortHairInst,
    crowdTaqiyahInst,
    crowdShemaghInst,
    crowdGhutraInst,
    crowdSashInst,
    crowdArmLInst,
    crowdArmRInst,
    crowdShortSleeveLInst,
    crowdShortSleeveRInst,
    crowdBatikShortSleeveLInst,
    crowdBatikShortSleeveRInst,
    crowdHandLInst,
    crowdHandRInst,
    crowdSneakerLInst,
    crowdSneakerRInst,
    crowdDressShoeLInst,
    crowdDressShoeRInst,
    crowdFemaleFlatLInst,
    crowdFemaleFlatRInst,
    ...crowdLowInstList,
  ].forEach((inst) => {
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  });

  ctx.crowd.walkInsts = {
    crowdHeadInst,
    crowdFaceScleraInst,
    crowdFaceInst,
    crowdFaceGlintInst,
    crowdFaceLipsInst,
    crowdBeardInst,
    crowdLightBeardInst,
    crowdMustacheInst,
    crowdTorsoInst,
    crowdCoveredRidaInst,
    crowdShirtTorsoInst,
    crowdBatikTorsoInst,
    crowdSuitJacketInst,
    crowdIzarInst,
    crowdThobeInst,
    crowdKameezSkirtInst,
    crowdSarongWrapInst,
    crowdDjellabaHoodInst,
    crowdTrouserPelvisInst,
    crowdTrouserLegLInst,
    crowdTrouserLegRInst,
    crowdAbayaInst,
    crowdHijabInst,
    crowdKhimarInst,
    crowdNiqabInst,
    crowdHairInst,
    crowdShortHairInst,
    crowdTaqiyahInst,
    crowdSongkokInst,
    crowdShemaghInst,
    crowdGhutraInst,
    crowdAgalInst,
    crowdSashInst,
    crowdArmLInst,
    crowdArmRInst,
    crowdShortSleeveLInst,
    crowdShortSleeveRInst,
    crowdBatikShortSleeveLInst,
    crowdBatikShortSleeveRInst,
    crowdHandLInst,
    crowdHandRInst,
    crowdLegLInst,
    crowdLegRInst,
    crowdSandalLInst,
    crowdSandalRInst,
    crowdSneakerLInst,
    crowdSneakerRInst,
    crowdDressShoeLInst,
    crowdDressShoeRInst,
    crowdFemaleFlatLInst,
    crowdFemaleFlatRInst,
    crowdCaneInst,
    crowdCupInst,
    crowdInstList,
    crowdHeadLowInst,
    crowdTorsoLowInst,
    crowdCoveredRidaLowInst,
    crowdIzarLowInst,
    crowdThobeLowInst,
    crowdTrouserPelvisLowInst,
    crowdAbayaLowInst,
    crowdHijabLowInst,
    crowdKhimarLowInst,
    crowdArmLLowInst,
    crowdArmRLowInst,
    crowdHandLLowInst,
    crowdHandRLowInst,
    crowdLegLLowInst,
    crowdLegRLowInst,
    crowdLowInstList,
    crowdShadowInst,
  };

  ctx.crowd.walkerOffX = new Float32Array(totalWalkers);
  ctx.crowd.walkerOffZ = new Float32Array(totalWalkers);
  ctx.crowd.walkerNomX = new Float32Array(totalWalkers);
  ctx.crowd.walkerNomY = new Float32Array(totalWalkers);
  ctx.crowd.walkerNomZ = new Float32Array(totalWalkers);
  ctx.crowd.walkerNomYaw = new Float32Array(totalWalkers);
  ctx.crowd.walkerSwing = new Float32Array(totalWalkers);
  ctx.crowd.walkerBob = new Float32Array(totalWalkers);
  ctx.crowd.walkerHarwalah = new Uint8Array(totalWalkers);
  ctx.crowd.walkerMovable = new Uint8Array(totalWalkers);
  ctx.crowd.walkerGoingNorth = new Uint8Array(totalWalkers);
  ctx.crowd.walkerMaxExtentZ = new Float32Array(totalWalkers);
  ctx.crowd.walkerSummitSnap = new Float32Array(totalWalkers);
  ctx.crowd.walkerLodState = new Uint8Array(totalWalkers).fill(255);
}
