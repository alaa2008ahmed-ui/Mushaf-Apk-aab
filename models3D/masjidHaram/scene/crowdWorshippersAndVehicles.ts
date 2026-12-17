import * as THREE from 'three';
import type {
  FemaleOutfitStyle,
  MaleFacialHairStyle,
  MaleHeadgearStyle,
  MaleOutfitStyle,
} from '../../shared/characters/haramCharacters3D';
import {
  CarpetWorshipperSeed,
  ElectricCartAgent,
  mergePartGeometries,
  WheelchairAgent,
} from './typesAndPaths';
import type { HaramSceneContext } from './materialsAndContext';
import { createArticulatedPrayerPool } from '../../shared/crowdAndPrayer/articulatedPrayerInstancedPool';
import { resolveCulturalVisitorAttire } from '../../shared/characters/unifiedCharacterAttire';

interface ElectricCartPassengerSpec {
  isFemale: boolean;
  skinHex: number;
  abayaHex: number;
  hijabOrHairHex: number;
  hasNiqab?: boolean;
}

export function buildCrowdWorshippersAndVehicles(ctx: HaramSceneContext): void {
  const {
    root,
    track,
    textures: { charTextures },
    mats: { goldMat, contactShadowMat },
    layout: {
      colmanRacks,
      drinkingFountains,
      pillarPositions,
      expColCoords,
      minaretPlacements,
    },
    hero: { maqamWorshippers },
  } = ctx;

  const {
    geos: crowdGeos,
    lowGeos: crowdLowGeos,
    skinBaseMat: crowdSkinBaseMat,
    clothBaseMat: crowdClothBaseMat,
    ihramBaseMat: crowdIhramBaseMat,
    hairBaseMat: crowdHairBaseMat,
    faceFeatureMat: crowdFaceFeatureMat,
    faceScleraMat: crowdFaceScleraMat,
    faceGlintMat: crowdFaceGlintMat,
    faceLipMat: crowdFaceLipMat,
    crowdAgalMat,
    caneMat,
    shemaghCheckMat,
    batikBaseMat,
    songkokBaseMat,
    totalWalkers,
    matafOuterPattern,
    walkInsts,
    palettes: {
      SKIN_TONES,
      TAQIYAH_TONES,
      HAIR_TONES,
      ELDERLY_MALE_HAIR_TONES,
    },
  } = ctx.crowd;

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
    cTorsoGeo,
    cShirtTorsoGeo,
    cSuitJacketGeo,
    cIzarGeo,
    cThobeGeo,
    cThobeLowerGeo,
    cDjellabaHoodGeo,
    cTrouserPelvisGeo,
    cTrouserTubeGeo,
    cSashGeo,
    cCoveredRidaGeo,
    cAbayaGeo,
    cAbayaLowerGeo,
    cHijabGeo,
    cKhimarGeo,
    cNiqabGeo,
    cArmGeo,
    cUpperSleeveGeo,
    cHandGeo,
    cHandRGeo,
    cLegBareGeo: cLegGeo,
    cTaqiyahGeo,
    cSongkokGeo,
    cShemaghGeo,
    cAgalGeo,
    cSeatedLowerGeo,
    wcThighGeo,
    wcSeatedCalfGeo,
    wcSeatedArmGeo,
    wcSeatedHandGeo,
    cShadowGeo,
  } = crowdGeos;

  const {
    cHeadGeoLow,
    cTorsoGeoLow,
    cIzarGeoLow,
    cThobeGeoLow,
    cThobeLowerGeoLow,
    cTrouserPelvisGeoLow,
    cAbayaGeoLow,
    cAbayaLowerGeoLow,
    cHijabGeoLow,
    cKhimarGeoLow,
    cArmGeoLow,
    cHandGeoLow,
    cLegBareGeoLow: cLegGeoLow,
    cSeatedLowerGeoLow,
  } = crowdLowGeos;

  // =========================================================================
  // 11C-2. CARPET WORSHIPPERS (SITTING / PRAYING / READING QURAN / SLEEPING ON CARPETS)
  // =========================================================================
  const seatedSeeds: CarpetWorshipperSeed[] = [];
  const MUSHAF_COVER_TONES = [0x064e3b, 0x7c2d12, 0x1e3a8a, 0x065f46];

  const isClearCarpetSpot = (
    wx: number,
    wz: number,
    kind: 'pray' | 'quran' | 'sit' | 'sleep'
  ): boolean => {
    const minZamzam = kind === 'sleep' ? 2.6 : 2.15;
    for (let i = 0; i < colmanRacks.length; i++) {
      if (Math.hypot(wx - colmanRacks[i].x, wz - colmanRacks[i].z) < minZamzam) return false;
    }
    for (let i = 0; i < drinkingFountains.length; i++) {
      if (Math.hypot(wx - drinkingFountains[i].x, wz - drinkingFountains[i].z) < minZamzam) return false;
    }
    const minPillar = kind === 'sleep' ? 2.25 : 1.78;
    for (let i = 0; i < pillarPositions.length; i++) {
      if (Math.hypot(wx - pillarPositions[i][0], wz - pillarPositions[i][1]) < minPillar) return false;
    }
    for (let i = 0; i < expColCoords.length; i++) {
      if (Math.hypot(wx - expColCoords[i][0], wz - expColCoords[i][1]) < minPillar) return false;
    }
    for (let i = 0; i < minaretPlacements.length; i++) {
      const mp = minaretPlacements[i];
      const clearR = mp.tier === 'colossal' ? 3.2 : mp.tier === 'classic' ? 2.6 : 2.1;
      if (Math.hypot(wx - mp.x, wz - mp.z) < clearR) return false;
    }
    if (wx < -42 && wz > 19.6 && wz < 28.4) return false;
    if (wx > 23.5 && wx < 60.5 && wz > 29.0 && wz < 58.5) {
      if (wx >= 36.0 && wz >= 46.5) return false;
      const lineDist = Math.abs((wx - 27.2) * 0.76 - (wz - 32.0) * 0.65);
      if (lineDist < 3.6) return false;
    }

    const myRad = kind === 'sleep' ? 1.15 : 0.62;
    for (let i = 0; i < seatedSeeds.length; i++) {
      const other = seatedSeeds[i];
      const otherRad = other.kind === 'sleep' ? 1.15 : 0.62;
      const minDist = myRad + otherRad;
      const dx = wx - other.x;
      const dz = wz - other.z;
      if (dx * dx + dz * dz < minDist * minDist) return false;
    }
    return true;
  };

  let prevSeatSignature = '';

  const addCarpetWorshipper = (
    kind: 'pray' | 'quran' | 'sit' | 'sleep',
    x: number,
    y: number,
    z: number,
    yaw: number,
    salt: number,
    forceFemale?: boolean,
    skipCollisionCheck = false,
    forceIhram?: boolean
  ) => {
    if (!skipCollisionCheck && !isClearCarpetSpot(x, z, kind)) return;
    const arch = matafOuterPattern[salt % matafOuterPattern.length];
    const isFemale =
      forceFemale !== undefined
        ? forceFemale
        : arch === 'woman' || arch === 'youth_f' || arch === 'elderly_f';
    const isElderly = arch === 'elderly_m' || arch === 'elderly_f';
    const skinHex = SKIN_TONES[salt % SKIN_TONES.length];

    const attire = resolveCulturalVisitorAttire({
      zone: forceIhram === true ? 'mataf_masa_ritual' : 'haram_plaza',
      isFemale,
      isChild: arch === 'child_m' || arch === 'child_f',
      seed: salt,
      isIndoorOrRitualNoShoes: true,
      ihramRate: forceIhram !== undefined ? (forceIhram ? 1.0 : 0.0) : undefined,
      prevSignature: prevSeatSignature,
    });
    prevSeatSignature = attire.signature;

    const hijabOrHairHex = isFemale
      ? attire.headgearHex
      : isElderly
        ? ELDERLY_MALE_HAIR_TONES[salt % ELDERLY_MALE_HAIR_TONES.length]
        : HAIR_TONES[salt % HAIR_TONES.length];

    seatedSeeds.push({
      kind,
      isFemale,
      isElderly,
      isIhram: attire.isIhram,
      hasTaqiyah: attire.maleHeadgear === 'taqiyah',
      maleOutfit: attire.maleOutfit,
      maleHeadgear: attire.maleHeadgear,
      femaleStyle: attire.femaleStyle,
      facialHair: attire.facialHair,
      shortSleeves: attire.shortSleeves,
      usesGhutra: attire.usesGhutra,
      usesBatikTexture: attire.usesBatikTexture,
      hasKameezSkirt: attire.hasKameezSkirt,
      hasSarongWrap: attire.hasSarongWrap,
      hasDjellabaHood: attire.hasDjellabaHood,
      wearingSocks: attire.wearingSocks,
      sockHex: attire.sockHex,
      sarongHex: attire.sarongHex,
      sitVariant: salt % 3,
      sleepSide: salt % 2 === 0 ? 1 : -1,
      x,
      y,
      z,
      yaw,
      phase: ((salt * 0.37) % 1),
      heightScale: isFemale ? 0.93 : 0.98,
      widthScale: isFemale ? 0.94 : 0.99,
      skinHex,
      garmentHex: attire.garmentHex,
      pantsHex: attire.pantsHex,
      shirtOrJacketHex: attire.shirtOrJacketHex,
      hijabOrHairHex,
      taqiyahHex:
        attire.maleHeadgear === 'taqiyah'
          ? attire.headgearHex
          : TAQIYAH_TONES[salt % TAQIYAH_TONES.length],
      shemaghHex: attire.usesGhutra ? 0xfaf8f5 : 0xffffff,
      coverHex: MUSHAF_COVER_TONES[salt % MUSHAF_COVER_TONES.length],
      hasRehal: kind === 'quran' && salt % 2 === 0,
    });
  };

  let seatSalt = 2100;
  const pickRiwaqKind = (idx: number, rowIdx: number, allowSleep: boolean): 'pray' | 'quran' | 'sit' | 'sleep' => {
    const m = (idx * 5 + rowIdx * 3) % 14;
    if (allowSleep && m === 13) return 'sleep';
    if (m <= 4) return 'pray';
    if (m <= 8) return 'quran';
    return 'sit';
  };
  [
    [-1.9, -5.6], [-0.7, -6.2], [0.6, -6.3], [1.8, -5.7], [0.0, -7.4],
  ].forEach(([hx, hz]) => {
    addCarpetWorshipper('pray', hx, 0.12, hz, 0, seatSalt++, false, true, true);
  });

  addCarpetWorshipper('pray', 0, 0.09, 39.3, Math.PI, seatSalt++, false, true, true);
  [-1.5, -0.5, 0.6, 1.6].forEach((mx) => {
    addCarpetWorshipper('pray', mx, 0.09, 40.6, Math.PI, seatSalt++, false, true, true);
  });

  const riwaqRows: Array<{ r: number; count: number; allowSleep: boolean }> = [
    { r: 45.5, count: 68, allowSleep: false },
    { r: 47.4, count: 72, allowSleep: false },
    { r: 49.2, count: 76, allowSleep: true },
    { r: 52.8, count: 80, allowSleep: false },
    { r: 54.6, count: 84, allowSleep: true },
    { r: 56.4, count: 84, allowSleep: false },
    { r: 59.5, count: 84, allowSleep: true },
    { r: 60.9, count: 76, allowSleep: true },
  ];
  riwaqRows.forEach(({ r, count, allowSleep }, rowIdx) => {
    for (let i = 0; i < count; i++) {
      const jitterAng = ((i % 3) - 1) * 0.008;
      const ang = (i / count) * Math.PI * 2 + rowIdx * 0.043 + jitterAng;
      const normAng = Math.atan2(Math.sin(ang), Math.cos(ang));
      if (Math.abs(normAng) < 0.56 || Math.abs(normAng + Math.PI / 2) < 0.48) continue;
      if (ctx.layout.isNearGateAngle(normAng, 0.145, true)) continue;
      const rJitter = ((i + rowIdx) % 3 - 1) * 0.25;
      const wx = Math.cos(normAng) * (r + rJitter);
      const wz = Math.sin(normAng) * (r + rJitter);
      const kind = pickRiwaqKind(i, rowIdx, allowSleep);
      const qiblahYaw = Math.atan2(-wx, -wz);
      const yaw =
        kind === 'sleep'
          ? qiblahYaw + (i % 2 === 0 ? Math.PI * 0.48 : -Math.PI * 0.48)
          : kind === 'sit'
            ? qiblahYaw + ((i % 5) - 2) * 0.12
            : qiblahYaw;
      addCarpetWorshipper(kind, wx, 0.08, wz, yaw, seatSalt++);
    }
  });

  // Ground-floor Riwaq worshippers populated above; 2nd-floor mosque characters removed.

  // Expanded King Fahd West Prayer Wing (x = -82.5..-57.5, clear of gate-79 central aisle z = 19.6..28.4)
  [-81.5, -78.2, -74.8, -71.5, -68.2, -65.0, -61.5, -58.0].forEach((fx, cxIdx) => {
    [2.8, 5.8, 9.2, 12.2, 15.6, 17.8, 30.2, 33.4, 36.6, 39.8, 43.2].forEach((fz, czIdx) => {
      if ((cxIdx + czIdx) % 3 === 1) return;
      const qiblahYaw = Math.atan2(-fx, -fz);
      const roll = (cxIdx * 7 + czIdx * 5) % 12;
      const kind: 'pray' | 'quran' | 'sit' | 'sleep' =
        fx < -76 && roll === 11
          ? 'sleep'
          : roll <= 4
            ? 'pray'
            : roll <= 7
              ? 'quran'
              : 'sit';
      const yaw = kind === 'sleep' ? qiblahYaw + Math.PI * 0.5 : qiblahYaw;
      addCarpetWorshipper(kind, fx, 0.085, fz, yaw, seatSalt++);
    });
  });

  // Expanded King Abdulaziz South Prayer Wing (x = -44..+35, z = 63.5..79.5, clear of gate-1 [-18..-2] and gate-5 [22..30] aisles)
  [-43.5, -39.5, -35.5, -31.5, -27.5, -23.5, 4.5, 8.5, 12.5, 16.5, 33.5].forEach((sx, sxIdx) => {
    [63.5, 67.5, 71.5, 75.5, 79.5].forEach((sz, szIdx) => {
      if ((sxIdx + szIdx) % 2 !== 0) return;
      const qiblahYaw = Math.atan2(-sx, -sz);
      const roll = (sxIdx * 5 + szIdx * 3) % 11;
      const kind: 'pray' | 'quran' | 'sit' | 'sleep' =
        sz > 76 && roll === 10
          ? 'sleep'
          : roll <= 4
            ? 'pray'
            : roll <= 7
              ? 'quran'
              : 'sit';
      const yaw = kind === 'sleep' ? qiblahYaw + Math.PI * 0.45 : qiblahYaw;
      addCarpetWorshipper(kind, sx, 0.085, sz, yaw, seatSalt++);
    });
  });

  const expInnerColX = [-66, -48, -36, -24, -12, 12, 24, 36, 48];
  const expInnerColZ = [-96, -86, -76, -66];
  [-71.5, -60.5, -52.0, -45.0, -40.0, -32.5, -28.0, -20.5, -16.0, -10.5, 10.5, 16.0, 20.5, 28.0, 32.5, 40.0, 45.0, 52.0].forEach(
    (ex, exIdx) => {
      [-98.5, -93.0, -89.0, -82.5, -79.0, -72.5, -69.0, -63.5].forEach((ez, ezIdx) => {
        if ((exIdx + ezIdx) % 2 !== 0) return;
        let nearCol = false;
        for (const px of expInnerColX) {
          for (const pz of expInnerColZ) {
            if (Math.hypot(ex - px, ez - pz) < 2.1) nearCol = true;
          }
        }
        if (nearCol) return;
        const qiblahYaw = Math.atan2(-ex, -ez);
        const roll = (exIdx * 3 + ezIdx * 5) % 13;
        const kind: 'pray' | 'quran' | 'sit' | 'sleep' =
          ez < -95 && roll === 12
            ? 'sleep'
            : roll <= 4
              ? 'pray'
              : roll <= 8
                ? 'quran'
                : 'sit';
        const yaw = kind === 'sleep' ? qiblahYaw + Math.PI * 0.45 : qiblahYaw;
        addCarpetWorshipper(kind, ex, 0.15, ez, yaw, seatSalt++);
      });
    }
  );

  const expCrescentColX = [-36, -24, 24, 36];
  const expCrescentColZ = [-142, -138];
  [-32.5, -27.5, -20.0, -14.5, 14.5, 20.0, 27.5, 32.5].forEach((cx, cxIdx) => {
    [-146.0, -140.5, -135.5].forEach((cz, czIdx) => {
      if ((cxIdx + czIdx) % 2 !== 0) return;
      let nearCol = false;
      for (const px of expCrescentColX) {
        for (const pz of expCrescentColZ) {
          if (Math.hypot(cx - px, cz - pz) < 2.1) nearCol = true;
        }
      }
      if (nearCol) return;
      const qiblahYaw = Math.atan2(-cx, -cz);
      const roll = (cxIdx * 5 + czIdx * 3) % 11;
      const kind: 'pray' | 'quran' | 'sit' | 'sleep' =
        roll === 10 ? 'sleep' : roll <= 4 ? 'pray' : roll <= 7 ? 'quran' : 'sit';
      const yaw = kind === 'sleep' ? qiblahYaw + Math.PI * 0.45 : qiblahYaw;
      addCarpetWorshipper(kind, cx, 0.15, cz, yaw, seatSalt++);
    });
  });

  [
    [40, 43], [44, 44], [49, 44], [53, 45], [56, 48], [41, 49], [46, 51], [52, 51], [56, 53], [43, 55], [50, 55],
    [40, -44], [44, -45], [49, -45], [53, -46], [56, -49], [41, -50], [46, -52], [52, -52], [56, -54], [44, -56], [51, -56],
  ].forEach(([gx, gz], idx) => {
    const qiblahYaw = Math.atan2(-gx, -gz);
    const roll = idx % 7;
    const kind: 'pray' | 'quran' | 'sit' | 'sleep' =
      roll === 6 ? 'sleep' : roll <= 2 ? 'pray' : roll <= 4 ? 'quran' : 'sit';
    const yaw = kind === 'sleep' ? qiblahYaw + Math.PI * 0.5 : qiblahYaw;
    addCarpetWorshipper(kind, gx, 0.085, gz, yaw, seatSalt++);
  });

  const totalSeated = seatedSeeds.length;
  ctx.crowd.seatedSeeds = seatedSeeds;
  ctx.crowd.totalSeated = totalSeated;

  const cMushafCoverGeo = track(
    mergePartGeometries([
      (() => {
        const g = new THREE.BoxGeometry(0.15, 0.014, 0.21);
        g.rotateZ(-0.36);
        g.translate(-0.07, 0.02, 0);
        return g;
      })(),
      (() => {
        const g = new THREE.BoxGeometry(0.15, 0.014, 0.21);
        g.rotateZ(0.36);
        g.translate(0.07, 0.02, 0);
        return g;
      })(),
    ])
  );
  const cMushafPagesGeo = track(
    mergePartGeometries([
      (() => {
        const g = new THREE.BoxGeometry(0.138, 0.02, 0.195);
        g.rotateZ(-0.34);
        g.translate(-0.066, 0.032, 0);
        return g;
      })(),
      (() => {
        const g = new THREE.BoxGeometry(0.138, 0.02, 0.195);
        g.rotateZ(0.34);
        g.translate(0.066, 0.032, 0);
        return g;
      })(),
    ])
  );
  const cRehalGeo = track(
    mergePartGeometries([
      (() => {
        const g = new THREE.BoxGeometry(0.28, 0.018, 0.26);
        g.rotateX(0.68);
        g.translate(0, 0.11, 0);
        return g;
      })(),
      (() => {
        const g = new THREE.BoxGeometry(0.28, 0.018, 0.26);
        g.rotateX(-0.68);
        g.translate(0, 0.11, 0);
        return g;
      })(),
    ])
  );
  const mushafPagesMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.78, metalness: 0.02 })
  );

  const seatShemaghMat = shemaghCheckMat ?? crowdClothBaseMat;
  const seatBatikMat = batikBaseMat ?? crowdClothBaseMat;
  const seatSongkokMat = songkokBaseMat ?? crowdClothBaseMat;

  const seatHeadInst = new THREE.InstancedMesh(cHeadGeo, crowdSkinBaseMat, totalSeated);
  const seatFaceScleraInst = new THREE.InstancedMesh(cFaceScleraGeo, crowdFaceScleraMat, totalSeated);
  const seatFaceInst = new THREE.InstancedMesh(cFaceDetailGeo, crowdFaceFeatureMat, totalSeated);
  const seatFaceGlintInst = new THREE.InstancedMesh(cFaceGlintGeo, crowdFaceGlintMat, totalSeated);
  const seatFaceLipsInst = new THREE.InstancedMesh(cFaceLipsGeo, crowdFaceLipMat, totalSeated);
  const seatBeardInst = new THREE.InstancedMesh(cMaleBeardGeo, crowdHairBaseMat, totalSeated);
  const seatLightBeardInst = new THREE.InstancedMesh(cLightBeardGeo, crowdHairBaseMat, totalSeated);
  const seatMustacheInst = new THREE.InstancedMesh(cMustacheGeo, crowdHairBaseMat, totalSeated);
  const seatTorsoInst = new THREE.InstancedMesh(cTorsoGeo, crowdClothBaseMat, totalSeated);
  const seatCoveredRidaInst = new THREE.InstancedMesh(cCoveredRidaGeo, crowdIhramBaseMat, totalSeated);
  const seatShirtTorsoInst = new THREE.InstancedMesh(cShirtTorsoGeo, crowdClothBaseMat, totalSeated);
  const seatBatikTorsoInst = new THREE.InstancedMesh(cShirtTorsoGeo, seatBatikMat, totalSeated);
  const seatSuitJacketInst = new THREE.InstancedMesh(cSuitJacketGeo, crowdClothBaseMat, totalSeated);
  const seatIzarInst = new THREE.InstancedMesh(cIzarGeo, crowdIhramBaseMat, totalSeated);
  const seatThobeInst = new THREE.InstancedMesh(cThobeGeo, crowdClothBaseMat, totalSeated);
  const seatThobeLowerInst = new THREE.InstancedMesh(cThobeLowerGeo, crowdClothBaseMat, totalSeated);
  const seatDjellabaHoodInst = new THREE.InstancedMesh(cDjellabaHoodGeo, crowdClothBaseMat, totalSeated);
  const seatTrouserPelvisInst = new THREE.InstancedMesh(cTrouserPelvisGeo, crowdClothBaseMat, totalSeated);
  const seatTrouserLegLInst = new THREE.InstancedMesh(cTrouserTubeGeo, crowdClothBaseMat, totalSeated);
  const seatTrouserLegRInst = new THREE.InstancedMesh(cTrouserTubeGeo, crowdClothBaseMat, totalSeated);
  const seatAbayaInst = new THREE.InstancedMesh(cAbayaGeo, crowdClothBaseMat, totalSeated);
  const seatAbayaLowerInst = new THREE.InstancedMesh(cAbayaLowerGeo, crowdClothBaseMat, totalSeated);
  const seatLowerInst = new THREE.InstancedMesh(cSeatedLowerGeo, crowdClothBaseMat, totalSeated);
  const seatHijabInst = new THREE.InstancedMesh(cHijabGeo, crowdClothBaseMat, totalSeated);
  const seatKhimarInst = new THREE.InstancedMesh(cKhimarGeo, crowdClothBaseMat, totalSeated);
  const seatNiqabInst = new THREE.InstancedMesh(cNiqabGeo, crowdClothBaseMat, totalSeated);
  const seatHairInst = new THREE.InstancedMesh(cHairCapGeo, crowdHairBaseMat, totalSeated);
  const seatTaqiyahInst = new THREE.InstancedMesh(cTaqiyahGeo, crowdClothBaseMat, totalSeated);
  const seatSongkokInst = new THREE.InstancedMesh(cSongkokGeo, seatSongkokMat, totalSeated);
  const seatShemaghInst = new THREE.InstancedMesh(cShemaghGeo, seatShemaghMat, totalSeated);
  const seatGhutraInst = new THREE.InstancedMesh(cShemaghGeo, crowdClothBaseMat, totalSeated);
  const seatAgalInst = new THREE.InstancedMesh(cAgalGeo, crowdAgalMat, totalSeated);
  const seatArmLInst = new THREE.InstancedMesh(cArmGeo, crowdClothBaseMat, totalSeated);
  const seatArmRInst = new THREE.InstancedMesh(cArmGeo, crowdClothBaseMat, totalSeated);
  const seatShortSleeveLInst = new THREE.InstancedMesh(cUpperSleeveGeo, crowdClothBaseMat, totalSeated);
  const seatShortSleeveRInst = new THREE.InstancedMesh(cUpperSleeveGeo, crowdClothBaseMat, totalSeated);
  const seatHandLInst = new THREE.InstancedMesh(cHandGeo, crowdClothBaseMat, totalSeated);
  const seatHandRInst = new THREE.InstancedMesh(cHandRGeo, crowdClothBaseMat, totalSeated);
  const seatLegLInst = new THREE.InstancedMesh(cLegGeo, crowdClothBaseMat, totalSeated);
  const seatLegRInst = new THREE.InstancedMesh(cLegGeo, crowdClothBaseMat, totalSeated);
  const seatMushafCoverInst = new THREE.InstancedMesh(cMushafCoverGeo, crowdClothBaseMat, totalSeated);
  const seatMushafPagesInst = new THREE.InstancedMesh(cMushafPagesGeo, mushafPagesMat, totalSeated);
  const seatRehalInst = new THREE.InstancedMesh(cRehalGeo, caneMat, totalSeated);

  const seatedInstList = [
    seatHeadInst,
    seatFaceScleraInst,
    seatFaceInst,
    seatFaceGlintInst,
    seatFaceLipsInst,
    seatBeardInst,
    seatLightBeardInst,
    seatMustacheInst,
    seatTorsoInst,
    seatCoveredRidaInst,
    seatShirtTorsoInst,
    seatBatikTorsoInst,
    seatSuitJacketInst,
    seatIzarInst,
    seatThobeInst,
    seatThobeLowerInst,
    seatDjellabaHoodInst,
    seatTrouserPelvisInst,
    seatTrouserLegLInst,
    seatTrouserLegRInst,
    seatAbayaInst,
    seatAbayaLowerInst,
    seatLowerInst,
    seatHijabInst,
    seatKhimarInst,
    seatNiqabInst,
    seatHairInst,
    seatTaqiyahInst,
    seatSongkokInst,
    seatShemaghInst,
    seatGhutraInst,
    seatAgalInst,
    seatArmLInst,
    seatArmRInst,
    seatShortSleeveLInst,
    seatShortSleeveRInst,
    seatHandLInst,
    seatHandRInst,
    seatLegLInst,
    seatLegRInst,
    seatMushafCoverInst,
    seatMushafPagesInst,
    seatRehalInst,
  ];
  const seatHeadLowInst = new THREE.InstancedMesh(cHeadGeoLow, crowdSkinBaseMat, totalSeated);
  const seatTorsoLowInst = new THREE.InstancedMesh(cTorsoGeoLow, crowdClothBaseMat, totalSeated);
  const seatCoveredRidaLowInst = new THREE.InstancedMesh(cCoveredRidaGeo, crowdIhramBaseMat, totalSeated);
  const seatIzarLowInst = new THREE.InstancedMesh(cIzarGeoLow, crowdIhramBaseMat, totalSeated);
  const seatThobeLowInst = new THREE.InstancedMesh(cThobeGeoLow, crowdClothBaseMat, totalSeated);
  const seatThobeLowerLowInst = new THREE.InstancedMesh(cThobeLowerGeoLow, crowdClothBaseMat, totalSeated);
  const seatTrouserPelvisLowInst = new THREE.InstancedMesh(cTrouserPelvisGeoLow, crowdClothBaseMat, totalSeated);
  const seatAbayaLowInst = new THREE.InstancedMesh(cAbayaGeoLow, crowdClothBaseMat, totalSeated);
  const seatAbayaLowerLowInst = new THREE.InstancedMesh(cAbayaLowerGeoLow, crowdClothBaseMat, totalSeated);
  const seatLowerLowInst = new THREE.InstancedMesh(cSeatedLowerGeoLow, crowdClothBaseMat, totalSeated);
  const seatHijabLowInst = new THREE.InstancedMesh(cHijabGeoLow, crowdClothBaseMat, totalSeated);
  const seatKhimarLowInst = new THREE.InstancedMesh(cKhimarGeoLow, crowdClothBaseMat, totalSeated);
  const seatArmLLowInst = new THREE.InstancedMesh(cArmGeoLow, crowdClothBaseMat, totalSeated);
  const seatArmRLowInst = new THREE.InstancedMesh(cArmGeoLow, crowdClothBaseMat, totalSeated);
  const seatHandLLowInst = new THREE.InstancedMesh(cHandGeoLow, crowdClothBaseMat, totalSeated);
  const seatHandRLowInst = new THREE.InstancedMesh(cHandGeoLow, crowdClothBaseMat, totalSeated);
  const seatLegLLowInst = new THREE.InstancedMesh(cLegGeoLow, crowdClothBaseMat, totalSeated);
  const seatLegRLowInst = new THREE.InstancedMesh(cLegGeoLow, crowdClothBaseMat, totalSeated);

  const seatedLowInstList = [
    seatHeadLowInst,
    seatTorsoLowInst,
    seatCoveredRidaLowInst,
    seatIzarLowInst,
    seatThobeLowInst,
    seatThobeLowerLowInst,
    seatTrouserPelvisLowInst,
    seatAbayaLowInst,
    seatAbayaLowerLowInst,
    seatLowerLowInst,
    seatHijabLowInst,
    seatKhimarLowInst,
    seatArmLLowInst,
    seatArmRLowInst,
    seatHandLLowInst,
    seatHandRLowInst,
    seatLegLLowInst,
    seatLegRLowInst,
  ];

  const seatShadowInst = track(new THREE.InstancedMesh(cShadowGeo, contactShadowMat, totalSeated));
  seatShadowInst.frustumCulled = false;
  seatShadowInst.castShadow = false;
  seatShadowInst.receiveShadow = false;
  seatShadowInst.renderOrder = 1;
  root.add(seatShadowInst);

  const seatPrayerPool = totalSeated > 0
    ? createArticulatedPrayerPool(
        crowdGeos,
        crowdClothBaseMat,
        crowdSkinBaseMat,
        totalSeated,
        track,
        false
      )
    : undefined;
  if (seatPrayerPool) {
    root.add(seatPrayerPool.group);
  }

  seatedInstList.forEach((inst) => {
    track(inst);
    inst.frustumCulled = false;
    root.add(inst);
  });

  const _seatInitDummy = new THREE.Object3D();
  _seatInitDummy.position.set(0, -100, 0);
  _seatInitDummy.scale.set(0, 0, 0);
  _seatInitDummy.updateMatrix();
  seatedLowInstList.forEach((inst) => {
    track(inst);
    inst.frustumCulled = false;
    for (let i = 0; i < totalSeated; i++) {
      inst.setMatrixAt(i, _seatInitDummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    root.add(inst);
  });

  const _tmpColor = new THREE.Color();
  for (let i = 0; i < totalSeated; i++) {
    const s = seatedSeeds[i];
    _tmpColor.setHex(s.skinHex);
    seatHeadInst.setColorAt(i, _tmpColor);
    seatHeadLowInst.setColorAt(i, _tmpColor);

    const footHex =
      s.wearingSocks && s.sockHex !== undefined ? s.sockHex : s.skinHex;
    _tmpColor.setHex(s.skinHex);
    seatHandLInst.setColorAt(i, _tmpColor);
    seatHandRInst.setColorAt(i, _tmpColor);
    seatHandLLowInst.setColorAt(i, _tmpColor);
    seatHandRLowInst.setColorAt(i, _tmpColor);
    _tmpColor.setHex(footHex);
    seatLegLInst.setColorAt(i, _tmpColor);
    seatLegRInst.setColorAt(i, _tmpColor);

    const usesPants =
      !s.isFemale &&
      !s.isIhram &&
      s.maleOutfit !== 'thobe' &&
      s.maleOutfit !== 'african_kaftan';
    _tmpColor.setHex(usesPants ? s.pantsHex : footHex);
    seatLegLLowInst.setColorAt(i, _tmpColor);
    seatLegRLowInst.setColorAt(i, _tmpColor);

    const armHex = s.isFemale
      ? s.garmentHex
      : s.isIhram
        ? s.skinHex
        : s.shortSleeves
          ? s.skinHex
          : s.shirtOrJacketHex;
    _tmpColor.setHex(armHex);
    seatArmLInst.setColorAt(i, _tmpColor);
    seatArmRInst.setColorAt(i, _tmpColor);
    seatArmLLowInst.setColorAt(i, _tmpColor);
    seatArmRLowInst.setColorAt(i, _tmpColor);

    const torsoHex = s.isFemale
      ? s.garmentHex
      : s.isIhram
        ? s.skinHex
        : s.maleOutfit === 'formal_suit'
          ? 0xf8fafc
          : s.shirtOrJacketHex;
    _tmpColor.setHex(torsoHex);
    seatTorsoInst.setColorAt(i, _tmpColor);
    seatTorsoLowInst.setColorAt(i, _tmpColor);
    _tmpColor.setHex(0xfdfcf9);
    seatCoveredRidaInst.setColorAt(i, _tmpColor);
    seatCoveredRidaLowInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.shirtOrJacketHex);
    seatShirtTorsoInst.setColorAt(i, _tmpColor);
    seatBatikTorsoInst.setColorAt(i, _tmpColor);
    seatSuitJacketInst.setColorAt(i, _tmpColor);
    seatShortSleeveLInst.setColorAt(i, _tmpColor);
    seatShortSleeveRInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.pantsHex);
    seatTrouserPelvisInst.setColorAt(i, _tmpColor);
    seatTrouserLegLInst.setColorAt(i, _tmpColor);
    seatTrouserLegRInst.setColorAt(i, _tmpColor);
    seatTrouserPelvisLowInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.garmentHex);
    seatIzarInst.setColorAt(i, _tmpColor);
    seatThobeInst.setColorAt(i, _tmpColor);
    seatThobeLowerInst.setColorAt(i, _tmpColor);
    seatDjellabaHoodInst.setColorAt(i, _tmpColor);
    seatAbayaInst.setColorAt(i, _tmpColor);
    seatAbayaLowerInst.setColorAt(i, _tmpColor);
    seatIzarLowInst.setColorAt(i, _tmpColor);
    seatThobeLowInst.setColorAt(i, _tmpColor);
    seatThobeLowerLowInst.setColorAt(i, _tmpColor);
    seatAbayaLowInst.setColorAt(i, _tmpColor);
    seatAbayaLowerLowInst.setColorAt(i, _tmpColor);

    const lowerWrapHex = s.hasSarongWrap
      ? (s.sarongHex ?? s.garmentHex)
      : usesPants
        ? s.pantsHex
        : s.garmentHex;
    _tmpColor.setHex(lowerWrapHex);
    seatLowerInst.setColorAt(i, _tmpColor);
    seatLowerLowInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.hijabOrHairHex);
    seatHijabInst.setColorAt(i, _tmpColor);
    seatKhimarInst.setColorAt(i, _tmpColor);
    seatHijabLowInst.setColorAt(i, _tmpColor);
    seatKhimarLowInst.setColorAt(i, _tmpColor);
    _tmpColor.setHex(
      s.femaleStyle === 'female_ihram' || s.femaleStyle === 'female_ihram_niqab'
        ? 0xf8fafc
        : s.femaleStyle === 'abaya_niqab'
          ? s.garmentHex
          : s.hijabOrHairHex
    );
    seatNiqabInst.setColorAt(i, _tmpColor);
    _tmpColor.setHex(s.hijabOrHairHex);
    seatHairInst.setColorAt(i, _tmpColor);
    seatBeardInst.setColorAt(i, _tmpColor);
    seatLightBeardInst.setColorAt(i, _tmpColor);
    seatMustacheInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.taqiyahHex);
    seatTaqiyahInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(0xffffff);
    seatSongkokInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(0xffffff);
    seatShemaghInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(0xfaf8f5);
    seatGhutraInst.setColorAt(i, _tmpColor);

    _tmpColor.setHex(s.coverHex);
    seatMushafCoverInst.setColorAt(i, _tmpColor);

    if (seatPrayerPool) {
      const prayerGarmentKind =
        s.isFemale ||
        s.maleOutfit === 'thobe' ||
        s.maleOutfit === 'african_kaftan' ||
        s.maleOutfit === 'baju_sarong'
          ? 'robe'
          : s.isIhram
            ? 'ihram'
            : usesPants
              ? 'trousers'
              : 'robe';
      seatPrayerPool.configureAgent(i, {
        skinColor: s.skinHex,
        upperArmColor: s.isFemale
          ? s.garmentHex
          : s.isIhram
            ? s.skinHex
            : s.shortSleeves
              ? s.skinHex
              : s.shirtOrJacketHex,
        forearmColor: s.isFemale
          ? s.garmentHex
          : s.isIhram
            ? s.skinHex
            : s.shortSleeves
              ? s.skinHex
              : s.shirtOrJacketHex,
        shortSleeveColor: s.shirtOrJacketHex,
        lowerGarmentColor: s.hasSarongWrap
          ? (s.sarongHex ?? s.garmentHex)
          : usesPants
            ? s.pantsHex
            : s.isIhram
              ? 0xfdfcf9
              : s.garmentHex,
        footColor: footHex,
        hasShortSleeve: !s.isFemale && !s.isIhram && Boolean(s.shortSleeves),
        isFemale: s.isFemale,
        garmentKind: prayerGarmentKind,
      });
    }
  }
  [
    seatHeadInst,
    seatBeardInst,
    seatLightBeardInst,
    seatMustacheInst,
    seatLegLInst,
    seatLegRInst,
    seatArmLInst,
    seatArmRInst,
    seatShortSleeveLInst,
    seatShortSleeveRInst,
    seatHandLInst,
    seatHandRInst,
    seatTorsoInst,
    seatCoveredRidaInst,
    seatShirtTorsoInst,
    seatBatikTorsoInst,
    seatSuitJacketInst,
    seatIzarInst,
    seatThobeInst,
    seatThobeLowerInst,
    seatDjellabaHoodInst,
    seatTrouserPelvisInst,
    seatTrouserLegLInst,
    seatTrouserLegRInst,
    seatAbayaInst,
    seatAbayaLowerInst,
    seatLowerInst,
    seatHijabInst,
    seatKhimarInst,
    seatNiqabInst,
    seatHairInst,
    seatTaqiyahInst,
    seatSongkokInst,
    seatShemaghInst,
    seatGhutraInst,
    seatMushafCoverInst,
    ...seatedLowInstList,
  ].forEach((inst) => {
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  });
  seatPrayerPool?.commitColors();
  ctx.crowd.prayerPool = seatPrayerPool;

  ctx.crowd.seatInsts = {
    seatHeadInst,
    seatFaceScleraInst,
    seatFaceInst,
    seatFaceGlintInst,
    seatFaceLipsInst,
    seatBeardInst,
    seatLightBeardInst,
    seatMustacheInst,
    seatTorsoInst,
    seatCoveredRidaInst,
    seatShirtTorsoInst,
    seatBatikTorsoInst,
    seatSuitJacketInst,
    seatIzarInst,
    seatThobeInst,
    seatThobeLowerInst,
    seatDjellabaHoodInst,
    seatTrouserPelvisInst,
    seatTrouserLegLInst,
    seatTrouserLegRInst,
    seatAbayaInst,
    seatAbayaLowerInst,
    seatLowerInst,
    seatHijabInst,
    seatKhimarInst,
    seatNiqabInst,
    seatHairInst,
    seatTaqiyahInst,
    seatSongkokInst,
    seatShemaghInst,
    seatGhutraInst,
    seatAgalInst,
    seatArmLInst,
    seatArmRInst,
    seatShortSleeveLInst,
    seatShortSleeveRInst,
    seatHandLInst,
    seatHandRInst,
    seatLegLInst,
    seatLegRInst,
    seatMushafCoverInst,
    seatMushafPagesInst,
    seatRehalInst,
    seatedInstList,
    seatHeadLowInst,
    seatTorsoLowInst,
    seatCoveredRidaLowInst,
    seatIzarLowInst,
    seatThobeLowInst,
    seatThobeLowerLowInst,
    seatTrouserPelvisLowInst,
    seatAbayaLowInst,
    seatAbayaLowerLowInst,
    seatLowerLowInst,
    seatHijabLowInst,
    seatKhimarLowInst,
    seatArmLLowInst,
    seatArmRLowInst,
    seatHandLLowInst,
    seatHandRLowInst,
    seatLegLLowInst,
    seatLegRLowInst,
    seatedLowInstList,
    seatShadowInst,
  };
  ctx.crowd.seatLodState = new Uint8Array(totalSeated).fill(255);

  // =========================================================================
  // 11D. REALISTIC 3D WHEELCHAIR PILGRIMS + ATTENDANTS (MATAF & AL-MAS'A)
  // =========================================================================
  const wcMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 })
  );
  const wcTireMat = track(new THREE.MeshLambertMaterial({ color: 0x1e293b }));
  const wcCushionMat = track(new THREE.MeshLambertMaterial({ color: 0x26303d }));

  const wcSeatGeo = track(new THREE.BoxGeometry(0.52, 0.07, 0.48));
  const wcBackGeo = track(new THREE.BoxGeometry(0.50, 0.48, 0.06));
  const wcSideBarGeo = track(new THREE.BoxGeometry(0.04, 0.04, 0.56));
  const wcPostGeo = track(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 6));
  const wcArmrestGeo = track(new THREE.BoxGeometry(0.055, 0.04, 0.36));
  const wcFootrestGeo = track(new THREE.BoxGeometry(0.42, 0.035, 0.16));
  const wcBigTireGeo = track(new THREE.TorusGeometry(0.29, 0.032, 8, 18));
  wcBigTireGeo.rotateY(Math.PI / 2);
  const wcHandRimGeo = track(new THREE.TorusGeometry(0.24, 0.014, 6, 16));
  wcHandRimGeo.rotateY(Math.PI / 2);
  const wcSpokeGeo = track(new THREE.CylinderGeometry(0.009, 0.009, 0.54, 4));
  const wcCasterGeo = track(new THREE.TorusGeometry(0.085, 0.022, 6, 12));
  wcCasterGeo.rotateY(Math.PI / 2);

  const agentSkinPool = new Map<number, THREE.MeshLambertMaterial>();
  const getAgentSkinMat = (skinHex: number): THREE.MeshLambertMaterial => {
    let mat = agentSkinPool.get(skinHex);
    if (!mat) {
      mat = track(
        new THREE.MeshLambertMaterial({
          color: skinHex,
          map: charTextures.skinColorMap,
        })
      );
      agentSkinPool.set(skinHex, mat);
    }
    return mat;
  };
  const agentGarmentPool = new Map<string, THREE.MeshLambertMaterial>();
  const getAgentGarmentMat = (colorHex: number, isFemale: boolean, useIhramMap = false): THREE.MeshLambertMaterial => {
    const key = `${colorHex}:${isFemale ? 1 : 0}:${useIhramMap ? 1 : 0}`;
    let mat = agentGarmentPool.get(key);
    if (!mat) {
      mat = track(
        new THREE.MeshLambertMaterial({
          color: colorHex,
          map: useIhramMap ? charTextures.ihramColorMap : charTextures.abayaColorMap,
          bumpMap: isFemale ? charTextures.abayaBumpMap : charTextures.ihramBumpMap,
          bumpScale: useIhramMap ? 0.017 : 0.016,
        })
      );
      agentGarmentPool.set(key, mat);
    }
    return mat;
  };
  const agentHeadwearPool = new Map<string, THREE.MeshLambertMaterial>();
  const getAgentHeadwearMat = (colorHex: number, isFemale: boolean, roughness = 0.80): THREE.MeshLambertMaterial => {
    const key = `${colorHex}:${isFemale ? 1 : 0}:${roughness}`;
    let mat = agentHeadwearPool.get(key);
    if (!mat) {
      mat = track(
        new THREE.MeshLambertMaterial({
          color: colorHex,
          bumpMap: isFemale ? charTextures.abayaBumpMap : charTextures.hairBumpMap,
          bumpScale: isFemale ? 0.012 : 0.01,
        })
      );
      agentHeadwearPool.set(key, mat);
    }
    return mat;
  };

  const createWheelchairAgent = (
    arena: 'mataf' | 'masa',
    lap: number,
    phase: number,
    speed: number,
    isFemaleOccupant: boolean,
    hasAttendant: boolean,
    skinHex: number,
    abayaHex: number,
    hijabOrHairHex: number,
    hasNiqab?: boolean
  ): WheelchairAgent => {
    const group = new THREE.Group();
    root.add(group);
    const wcShadow = new THREE.Mesh(cShadowGeo, contactShadowMat);
    wcShadow.scale.set(0.84, 1, 1.02);
    wcShadow.position.set(0, 0.014, 0.04);
    wcShadow.castShadow = false;
    wcShadow.receiveShadow = false;
    wcShadow.renderOrder = 1;
    group.add(wcShadow);

    const seatMat = wcCushionMat;
    const occSkinMat = getAgentSkinMat(skinHex);
    const occGarmentMat = getAgentGarmentMat(isFemaleOccupant ? abayaHex : 0xfdfcf9, isFemaleOccupant);
    const occHeadwearMat = getAgentHeadwearMat(hijabOrHairHex, isFemaleOccupant);

    const seat = new THREE.Mesh(wcSeatGeo, seatMat);
    seat.position.set(0, 0.48, 0.02);
    const backrest = new THREE.Mesh(wcBackGeo, seatMat);
    backrest.position.set(0, 0.76, -0.22);
    backrest.rotation.x = -0.1;

    [-0.27, 0.27].forEach((sx) => {
      const sideBar = new THREE.Mesh(wcSideBarGeo, wcMetalMat);
      sideBar.position.set(sx, 0.45, 0.04);
      const backPost = new THREE.Mesh(wcPostGeo, wcMetalMat);
      backPost.position.set(sx, 0.76, -0.24);
      const handle = new THREE.Mesh(wcArmrestGeo, wcTireMat);
      handle.scale.set(0.7, 0.85, 0.42);
      handle.position.set(sx, 1.05, -0.31);
      const armrest = new THREE.Mesh(wcArmrestGeo, seatMat);
      armrest.position.set(sx, 0.67, 0.02);
      const caster = new THREE.Mesh(wcCasterGeo, wcTireMat);
      caster.position.set(sx * 0.85, 0.11, 0.30);
      group.add(sideBar, backPost, handle, armrest, caster);
    });

    const footrest = new THREE.Mesh(wcFootrestGeo, wcMetalMat);
    footrest.position.set(0, 0.16, 0.38);
    group.add(seat, backrest, footrest);

    const buildRearWheel = (xPos: number) => {
      const wg = new THREE.Group();
      wg.position.set(xPos, 0.32, -0.10);
      const tire = new THREE.Mesh(wcBigTireGeo, wcTireMat);
      const rim = new THREE.Mesh(wcHandRimGeo, wcMetalMat);
      for (let sp = 0; sp < 3; sp++) {
        const spoke = new THREE.Mesh(wcSpokeGeo, wcMetalMat);
        spoke.rotation.x = (sp * Math.PI) / 3;
        wg.add(spoke);
      }
      wg.add(tire, rim);
      group.add(wg);
      return wg;
    };
    const wheelL = buildRearWheel(0.32);
    const wheelR = buildRearWheel(-0.32);

    const occScale = isFemaleOccupant ? 0.92 : 0.96;
    const occGroup = new THREE.Group();
    occGroup.scale.setScalar(occScale);
    group.add(occGroup);

    const occTorsoMat = isFemaleOccupant
      ? occGarmentMat
      : arena === 'mataf'
        ? occSkinMat
        : occGarmentMat;
    const occTorso = new THREE.Mesh(cTorsoGeo, occTorsoMat);
    occTorso.position.set(0, 0.76, -0.06);
    occTorso.rotation.x = 0.06;
    const occHeadZ = -0.02;
    const occHead = new THREE.Mesh(cHeadGeo, occSkinMat);
    occHead.position.set(0, 1.16, occHeadZ);
    const occSclera = new THREE.Mesh(cFaceScleraGeo, crowdFaceScleraMat);
    occSclera.position.set(0, 1.16, occHeadZ);
    const occFace = new THREE.Mesh(cFaceDetailGeo, crowdFaceFeatureMat);
    occFace.position.set(0, 1.16, occHeadZ);
    const occGlint = new THREE.Mesh(cFaceGlintGeo, crowdFaceGlintMat);
    occGlint.position.set(0, 1.16, occHeadZ);
    const occLips = new THREE.Mesh(cFaceLipsGeo, crowdFaceLipMat);
    occLips.position.set(0, 1.16, occHeadZ);
    occGroup.add(occTorso, occHead, occSclera, occFace, occGlint, occLips);

    if (isFemaleOccupant) {
      const showOccNiqab =
        hasNiqab !== undefined
          ? hasNiqab
          : abayaHex !== 0xfbfbfa && abayaHex !== 0xfdfcf9;
      const occHijab = new THREE.Mesh(cHijabGeo, occHeadwearMat);
      occHijab.position.set(0, 1.16, occHeadZ);
      const occKhimar = new THREE.Mesh(cKhimarGeo, occHeadwearMat);
      occKhimar.position.set(0, 0.945, occHeadZ - 0.005);
      const occSkirt = new THREE.Mesh(cAbayaGeo, occGarmentMat);
      occSkirt.scale.set(1.06, 0.72, 1.16);
      occSkirt.position.set(0, 0.08, 0.16);
      occGroup.add(occHijab, occKhimar, occSkirt);
      if (showOccNiqab) {
        const occNiqab = new THREE.Mesh(cNiqabGeo, occHeadwearMat);
        occNiqab.position.set(0, 1.16, occHeadZ);
        occGroup.add(occNiqab);
      }
    } else {
      const occHair = new THREE.Mesh(cHairCapGeo, occHeadwearMat);
      occHair.position.set(0, 1.16, occHeadZ);
      const occBeardGeo =
        Math.round(phase * 10) % 3 === 0 ? cMaleBeardGeo : cLightBeardGeo;
      const occBeard = new THREE.Mesh(occBeardGeo, occHeadwearMat);
      occBeard.position.set(0, 1.16, occHeadZ);
      occGroup.add(occHair, occBeard);
      if (arena === 'mataf') {
        const occSash = new THREE.Mesh(cSashGeo, occGarmentMat);
        occSash.position.set(0, 0.76, -0.06);
        occSash.rotation.set(0.06, 0, 0);
        occGroup.add(occSash);
      }
      const occWaist = new THREE.Mesh(cIzarGeo, occGarmentMat);
      occWaist.scale.set(1.06, 0.55, 1.1);
      occWaist.position.set(0, 0.22, 0.08);
      occGroup.add(occWaist);

      [-0.11, 0.11].forEach((lx) => {
        const thigh = new THREE.Mesh(wcThighGeo, occSkinMat);
        thigh.position.set(lx, 0.54, 0.14);
        const calf = new THREE.Mesh(wcSeatedCalfGeo, occSkinMat);
        calf.position.set(lx, 0.34, 0.32);
        occGroup.add(thigh, calf);
      });
    }

    const armMat = isFemaleOccupant ? occGarmentMat : occSkinMat;
    const occArmX = isFemaleOccupant ? 0.164 : 0.195;
    const occArmY = isFemaleOccupant ? 0.945 : 0.96;
    const armL = new THREE.Mesh(wcSeatedArmGeo, armMat);
    armL.position.set(occArmX, occArmY, -0.05);
    armL.rotation.x = -0.58;
    const handL = new THREE.Mesh(wcSeatedHandGeo, occSkinMat);
    handL.position.set(occArmX, occArmY, -0.05);
    handL.rotation.x = -0.58;
    const armR = new THREE.Mesh(wcSeatedArmGeo, armMat);
    armR.position.set(-occArmX, occArmY, -0.05);
    armR.rotation.x = -0.58;
    const handR = new THREE.Mesh(wcSeatedHandGeo, occSkinMat);
    handR.position.set(-occArmX, occArmY, -0.05);
    handR.rotation.x = -0.58;
    occGroup.add(armL, handL, armR, handR);

    let attendantLegL: THREE.Mesh | undefined;
    let attendantLegR: THREE.Mesh | undefined;
    if (hasAttendant) {
      const attGroup = new THREE.Group();
      attGroup.position.set(0, 0, -0.78);
      group.add(attGroup);
      const attShadow = new THREE.Mesh(cShadowGeo, contactShadowMat);
      attShadow.scale.set(0.74, 1, 0.78);
      attShadow.position.set(0, 0.014, 0);
      attShadow.castShadow = false;
      attShadow.receiveShadow = false;
      attShadow.renderOrder = 1;
      attGroup.add(attShadow);

      const attSkinMat = getAgentSkinMat(0xc68b5e);
      const attClothMat = getAgentGarmentMat(0xfdfcf9, false, true);
      const attHairMat = getAgentHeadwearMat(0x1e1612, false, 0.85);

      const attTorso = new THREE.Mesh(cTorsoGeo, arena === 'mataf' ? attSkinMat : attClothMat);
      attTorso.position.set(0, 1.16, 0.02);
      attTorso.rotation.x = 0.08;
      if (arena === 'mataf') {
        const attSash = new THREE.Mesh(cSashGeo, attClothMat);
        attSash.position.set(0, 1.16, 0.02);
        attSash.rotation.set(0.08, 0, 0);
        attGroup.add(attSash);
      }
      const attIzar = new THREE.Mesh(cIzarGeo, attClothMat);
      const attHead = new THREE.Mesh(cHeadGeo, attSkinMat);
      attHead.position.set(0, 1.56, 0.04);
      const attSclera = new THREE.Mesh(cFaceScleraGeo, crowdFaceScleraMat);
      attSclera.position.set(0, 1.56, 0.04);
      const attFace = new THREE.Mesh(cFaceDetailGeo, crowdFaceFeatureMat);
      attFace.position.set(0, 1.56, 0.04);
      const attGlint = new THREE.Mesh(cFaceGlintGeo, crowdFaceGlintMat);
      attGlint.position.set(0, 1.56, 0.04);
      const attLips = new THREE.Mesh(cFaceLipsGeo, crowdFaceLipMat);
      attLips.position.set(0, 1.56, 0.04);
      const attBeardGeo =
        Math.round(phase * 10) % 2 === 0 ? cLightBeardGeo : cMustacheGeo;
      const attBeard = new THREE.Mesh(attBeardGeo, attHairMat);
      attBeard.position.set(0, 1.56, 0.04);
      const attHair = new THREE.Mesh(cHairCapGeo, attHairMat);
      attHair.position.set(0, 1.56, 0.04);

      const attArmL = new THREE.Mesh(cArmGeo, attSkinMat);
      attArmL.position.set(0.192, 1.375, 0.03);
      attArmL.rotation.x = -0.92;
      const attHandL = new THREE.Mesh(cHandGeo, attSkinMat);
      attHandL.position.set(0.192, 1.375, 0.03);
      attHandL.rotation.x = -0.92;
      const attArmR = new THREE.Mesh(cArmGeo, attSkinMat);
      attArmR.position.set(-0.192, 1.375, 0.03);
      attArmR.rotation.x = -0.92;
      const attHandR = new THREE.Mesh(cHandRGeo, attSkinMat);
      attHandR.position.set(-0.192, 1.375, 0.03);
      attHandR.rotation.x = -0.92;

      attendantLegL = new THREE.Mesh(cLegGeo, attSkinMat);
      attendantLegL.position.set(0.092, 0.80, 0);
      attendantLegR = new THREE.Mesh(cLegGeo, attSkinMat);
      attendantLegR.position.set(-0.092, 0.80, 0);

      attGroup.add(
        attTorso,
        attIzar,
        attHead,
        attSclera,
        attFace,
        attGlint,
        attLips,
        attBeard,
        attHair,
        attArmL,
        attHandL,
        attArmR,
        attHandR,
        attendantLegL,
        attendantLegR
      );
    }

    return {
      arena,
      lap,
      phase,
      speed,
      hasAttendant,
      group,
      wheelL,
      wheelR,
      attendantLegL,
      attendantLegR,
      armL,
      armR,
      wheelAngle: 0,
    };
  };

  const wheelchairAgents: WheelchairAgent[] = [
    createWheelchairAgent('mataf', 5, 0.92, 0.0120, true, true, 0xd8a378, 0x16171d, 0x181920, true),
    createWheelchairAgent('mataf', 6, 0.42, 0.0118, false, false, 0xc68b5e, 0xfdfcf9, 0xdbe1e8),
    createWheelchairAgent('masa', 0, 0.06, 0.0086, false, true, 0xe8be9e, 0xfdfcf9, 0xdbe1e8),
    createWheelchairAgent('masa', 0, 0.31, 0.0086, true, true, 0xc68b5e, 0x2b3648, 0x3b4859, false),
    createWheelchairAgent('masa', 0, 0.56, 0.0086, true, true, 0xa86f49, 0x3d303c, 0x2f252e, false),
    createWheelchairAgent('masa', 0, 0.81, 0.0086, false, false, 0xd8a378, 0xfdfcf9, 0x2c221e),
  ];
  ctx.crowd.wheelchairAgents = wheelchairAgents;

  // =========================================================================
  // 11E. COMPOSITE 3D ELECTRIC CARTS (AL-MAS'A BIDIRECTIONAL MOBILITY CORRIDOR)
  // =========================================================================
  const cartBodyMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.14 })
  );
  const cartFrameMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.56, metalness: 0.42 })
  );
  const cartEmeraldMat = track(
    new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.36, metalness: 0.18 })
  );
  const cartSeatMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e3a34, roughness: 0.78, metalness: 0.04 })
  );
  const cartGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xcffafe,
      roughness: 0.1,
      metalness: 0.25,
      transparent: true,
      opacity: 0.42,
    })
  );
  const cartHeadlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: new THREE.Color(0xfef3c7),
      emissiveIntensity: 0.95,
      roughness: 0.2,
    })
  );
  const cartTaillightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfca5a5,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.8,
      roughness: 0.25,
    })
  );
  const cartDriverVestMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0f5132, roughness: 0.68, metalness: 0.06 })
  );

  const cartChassisGeo = track(new THREE.BoxGeometry(0.88, 0.12, 2.24));
  const cartFloorGeo = track(new THREE.BoxGeometry(0.96, 0.06, 1.48));
  const cartHoodGeo = track(new THREE.BoxGeometry(0.94, 0.42, 0.62));
  const cartRearDeckGeo = track(new THREE.BoxGeometry(0.94, 0.44, 0.42));
  const cartSideSkirtGeo = track(new THREE.BoxGeometry(0.06, 0.24, 1.38));
  const cartFrontStripeGeo = track(new THREE.BoxGeometry(0.95, 0.11, 0.04));
  const cartSideStripeGeo = track(new THREE.BoxGeometry(0.07, 0.10, 2.08));
  const cartGoldStripeGeo = track(new THREE.BoxGeometry(0.075, 0.035, 2.08));
  const cartHeadlightGeo = track(new THREE.BoxGeometry(0.14, 0.09, 0.04));
  const cartTaillightGeo = track(new THREE.BoxGeometry(0.14, 0.08, 0.04));
  const cartSteeringColGeo = track(new THREE.CylinderGeometry(0.024, 0.028, 0.54, 8));
  const cartSteeringWheelGeo = track(new THREE.TorusGeometry(0.13, 0.018, 6, 14));
  const cartSeatBaseGeo = track(new THREE.BoxGeometry(0.84, 0.10, 0.42));
  const cartSeatBackGeo = track(new THREE.BoxGeometry(0.84, 0.42, 0.08));
  const cartPillarGeo = track(new THREE.CylinderGeometry(0.022, 0.024, 1.18, 8));
  const cartWindshieldGeo = track(new THREE.BoxGeometry(0.84, 0.58, 0.025));
  const cartCanopyGeo = track(new THREE.BoxGeometry(1.02, 0.08, 1.66));
  const cartCanopyTrimGeo = track(new THREE.BoxGeometry(1.04, 0.045, 1.68));
  const cartTireGeo = track(new THREE.CylinderGeometry(0.20, 0.20, 0.13, 14));
  cartTireGeo.rotateZ(Math.PI / 2);
  const cartRimGeo = track(new THREE.CylinderGeometry(0.125, 0.125, 0.136, 12));
  cartRimGeo.rotateZ(Math.PI / 2);
  const cartHubBarGeo = track(new THREE.BoxGeometry(0.142, 0.22, 0.03));

  const createElectricCartAgent = (
    laneHalfOffset: number,
    phase: number,
    speed: number,
    passengers: [ElectricCartPassengerSpec, ElectricCartPassengerSpec, ElectricCartPassengerSpec]
  ): ElectricCartAgent => {
    const group = new THREE.Group();
    root.add(group);
    const cartShadow = new THREE.Mesh(cShadowGeo, contactShadowMat);
    cartShadow.scale.set(1.24, 1, 2.55);
    cartShadow.position.set(0, 0.014, 0);
    cartShadow.castShadow = false;
    cartShadow.receiveShadow = false;
    cartShadow.renderOrder = 1;
    group.add(cartShadow);

    const chassis = new THREE.Mesh(cartChassisGeo, cartFrameMat);
    chassis.position.set(0, 0.24, 0);
    const floorboard = new THREE.Mesh(cartFloorGeo, cartFrameMat);
    floorboard.position.set(0, 0.28, -0.04);
    const hood = new THREE.Mesh(cartHoodGeo, cartBodyMat);
    hood.position.set(0, 0.48, 0.84);
    const rearDeck = new THREE.Mesh(cartRearDeckGeo, cartBodyMat);
    rearDeck.position.set(0, 0.49, -0.94);
    const frontStripe = new THREE.Mesh(cartFrontStripeGeo, cartEmeraldMat);
    frontStripe.position.set(0, 0.52, 1.14);

    group.add(chassis, floorboard, hood, rearDeck, frontStripe);

    [-0.46, 0.46].forEach((sx) => {
      const skirt = new THREE.Mesh(cartSideSkirtGeo, cartBodyMat);
      skirt.position.set(sx, 0.36, 0);
      const emeraldStripe = new THREE.Mesh(cartSideStripeGeo, cartEmeraldMat);
      emeraldStripe.position.set(sx * 1.01, 0.40, -0.02);
      const goldStripe = new THREE.Mesh(cartGoldStripeGeo, goldMat);
      goldStripe.position.set(sx * 1.015, 0.47, -0.02);
      group.add(skirt, emeraldStripe, goldStripe);
    });

    [-0.32, 0.32].forEach((lx) => {
      const headL = new THREE.Mesh(cartHeadlightGeo, cartHeadlightMat);
      headL.position.set(lx, 0.52, 1.15);
      const tailL = new THREE.Mesh(cartTaillightGeo, cartTaillightMat);
      tailL.position.set(lx, 0.54, -1.16);
      group.add(headL, tailL);
    });

    const steerCol = new THREE.Mesh(cartSteeringColGeo, cartFrameMat);
    steerCol.position.set(0.21, 0.72, 0.64);
    steerCol.rotation.x = 0.42;
    const steerWheel = new THREE.Mesh(cartSteeringWheelGeo, cartFrameMat);
    steerWheel.position.set(0.21, 0.94, 0.52);
    steerWheel.rotation.x = Math.PI / 2 - 0.42;
    group.add(steerCol, steerWheel);

    [0.20, -0.52].forEach((sz) => {
      const seatBase = new THREE.Mesh(cartSeatBaseGeo, cartSeatMat);
      seatBase.position.set(0, 0.52, sz);
      const seatBack = new THREE.Mesh(cartSeatBackGeo, cartSeatMat);
      seatBack.position.set(0, 0.75, sz - 0.20);
      seatBack.rotation.x = -0.1;
      group.add(seatBase, seatBack);
    });

    [-0.43, 0.43].forEach((px) => {
      const frontPillar = new THREE.Mesh(cartPillarGeo, wcMetalMat);
      frontPillar.position.set(px, 1.24, 0.62);
      frontPillar.rotation.x = -0.10;
      const rearPillar = new THREE.Mesh(cartPillarGeo, wcMetalMat);
      rearPillar.position.set(px, 1.24, -0.82);
      group.add(frontPillar, rearPillar);
    });

    const windshield = new THREE.Mesh(cartWindshieldGeo, cartGlassMat);
    windshield.position.set(0, 1.26, 0.68);
    windshield.rotation.x = -0.22;
    const canopy = new THREE.Mesh(cartCanopyGeo, cartBodyMat);
    canopy.position.set(0, 1.82, -0.09);
    const canopyTrim = new THREE.Mesh(cartCanopyTrimGeo, cartEmeraldMat);
    canopyTrim.position.set(0, 1.86, -0.09);
    group.add(windshield, canopy, canopyTrim);

    const wheels: THREE.Group[] = [];
    const wheelCoords: Array<[number, number]> = [
      [0.46, 0.76],
      [-0.46, 0.76],
      [0.46, -0.76],
      [-0.46, -0.76],
    ];
    wheelCoords.forEach(([wx, wz]) => {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.20, wz);
      const tire = new THREE.Mesh(cartTireGeo, wcTireMat);
      const rim = new THREE.Mesh(cartRimGeo, wcMetalMat);
      const bar1 = new THREE.Mesh(cartHubBarGeo, cartFrameMat);
      const bar2 = new THREE.Mesh(cartHubBarGeo, cartFrameMat);
      bar2.rotation.x = Math.PI / 2;
      wg.add(tire, rim, bar1, bar2);
      group.add(wg);
      wheels.push(wg);
    });

    const addSeatedFigure = (
      x: number,
      z: number,
      isDriver: boolean,
      spec: ElectricCartPassengerSpec
    ) => {
      const fg = new THREE.Group();
      fg.position.set(x, 0.05, z);
      fg.scale.setScalar(0.86);
      group.add(fg);

      const skinMat = getAgentSkinMat(spec.skinHex);
      const clothMat = getAgentGarmentMat(
        isDriver ? 0xf8fafc : spec.isFemale ? spec.abayaHex : 0xfdfcf9,
        spec.isFemale
      );
      const headWearMat = getAgentHeadwearMat(spec.hijabOrHairHex, spec.isFemale);

      const torso = new THREE.Mesh(cTorsoGeo, isDriver ? cartDriverVestMat : clothMat);
      torso.position.set(0, 0.76, -0.05);
      torso.rotation.x = 0.05;
      const headZ = -0.02;
      const head = new THREE.Mesh(cHeadGeo, skinMat);
      head.position.set(0, 1.16, headZ);
      const sclera = new THREE.Mesh(cFaceScleraGeo, crowdFaceScleraMat);
      sclera.position.set(0, 1.16, headZ);
      const face = new THREE.Mesh(cFaceDetailGeo, crowdFaceFeatureMat);
      face.position.set(0, 1.16, headZ);
      const glint = new THREE.Mesh(cFaceGlintGeo, crowdFaceGlintMat);
      glint.position.set(0, 1.16, headZ);
      const lips = new THREE.Mesh(cFaceLipsGeo, crowdFaceLipMat);
      lips.position.set(0, 1.16, headZ);
      fg.add(torso, head, sclera, face, glint, lips);

      if (spec.isFemale) {
        const showCartNiqab =
          spec.hasNiqab !== undefined
            ? spec.hasNiqab
            : spec.abayaHex !== 0xfbfbfa && spec.abayaHex !== 0xfdfcf9;
        const hijab = new THREE.Mesh(cHijabGeo, headWearMat);
        hijab.position.set(0, 1.16, headZ);
        const khimar = new THREE.Mesh(cKhimarGeo, headWearMat);
        khimar.position.set(0, 0.945, headZ - 0.005);
        const abayaSkirt = new THREE.Mesh(cAbayaGeo, clothMat);
        abayaSkirt.scale.set(1.06, 0.72, 1.16);
        abayaSkirt.position.set(0, 0.08, 0.16);
        fg.add(hijab, khimar, abayaSkirt);
        if (showCartNiqab) {
          const niqab = new THREE.Mesh(cNiqabGeo, headWearMat);
          niqab.position.set(0, 1.16, headZ);
          fg.add(niqab);
        }
      } else {
        const hair = new THREE.Mesh(cHairCapGeo, headWearMat);
        hair.position.set(0, 1.16, headZ);
        const fhMod = Math.abs(Math.round((x + z) * 10)) % 3;
        const beardGeo = isDriver
          ? cLightBeardGeo
          : fhMod === 0
            ? cMaleBeardGeo
            : fhMod === 1
              ? cLightBeardGeo
              : cMustacheGeo;
        const beard = new THREE.Mesh(beardGeo, headWearMat);
        beard.position.set(0, 1.16, headZ);
        fg.add(hair, beard);

        const legMat = isDriver ? clothMat : skinMat;
        [-0.10, 0.10].forEach((lx) => {
          const thigh = new THREE.Mesh(wcThighGeo, legMat);
          thigh.position.set(lx, 0.54, 0.12);
          const calf = new THREE.Mesh(wcSeatedCalfGeo, legMat);
          calf.position.set(lx, 0.34, 0.28);
          fg.add(thigh, calf);
        });
      }

      const armMat = isDriver ? clothMat : spec.isFemale ? clothMat : skinMat;
      const handMat = skinMat;
      const armPitch = isDriver ? -0.95 : -0.45;
      const cartArmX = spec.isFemale ? 0.164 : 0.192;
      const cartArmY = spec.isFemale ? 0.945 : 0.96;
      [-cartArmX, cartArmX].forEach((ax) => {
        const arm = new THREE.Mesh(wcSeatedArmGeo, armMat);
        arm.position.set(ax, cartArmY, -0.04);
        arm.rotation.x = armPitch;
        const hand = new THREE.Mesh(wcSeatedHandGeo, handMat);
        hand.position.set(ax, cartArmY, -0.04);
        hand.rotation.x = armPitch;
        fg.add(arm, hand);
      });
    };

    addSeatedFigure(0.21, 0.20, true, {
      isFemale: false,
      skinHex: 0xc68b5e,
      abayaHex: 0xf8fafc,
      hijabOrHairHex: 0x1e1612,
    });
    addSeatedFigure(-0.20, 0.20, false, passengers[0]);
    addSeatedFigure(0.20, -0.52, false, passengers[1]);
    addSeatedFigure(-0.20, -0.52, false, passengers[2]);

    return {
      laneHalfOffset,
      phase,
      speed,
      group,
      wheels,
      wheelAngle: 0,
    };
  };

  const electricCartAgents: ElectricCartAgent[] = [
    createElectricCartAgent(0.86, 0.18, 0.0118, [
      { isFemale: true, skinHex: 0xd8a378, abayaHex: 0x16171d, hijabOrHairHex: 0x191a22, hasNiqab: true },
      { isFemale: false, skinHex: 0xe8be9e, abayaHex: 0xfdfcf9, hijabOrHairHex: 0xdbe1e8 },
      { isFemale: true, skinHex: 0xa86f49, abayaHex: 0x2c3b36, hijabOrHairHex: 0x3b4859, hasNiqab: false },
    ]),
    createElectricCartAgent(0.86, 0.43, 0.0118, [
      { isFemale: false, skinHex: 0xc68b5e, abayaHex: 0xfdfcf9, hijabOrHairHex: 0x2c221e },
      { isFemale: true, skinHex: 0xd8a378, abayaHex: 0x3b2c32, hijabOrHairHex: 0x5c4b42, hasNiqab: false },
      { isFemale: true, skinHex: 0xe8be9e, abayaHex: 0x17181f, hijabOrHairHex: 0x17181f, hasNiqab: true },
    ]),
    createElectricCartAgent(0.86, 0.68, 0.0118, [
      { isFemale: true, skinHex: 0x8d5837, abayaHex: 0x38342f, hijabOrHairHex: 0x334155, hasNiqab: false },
      { isFemale: false, skinHex: 0xd8a378, abayaHex: 0xfdfcf9, hijabOrHairHex: 0xdbe1e8 },
      { isFemale: false, skinHex: 0xb67b52, abayaHex: 0xfdfcf9, hijabOrHairHex: 0x1c1917 },
    ]),
    createElectricCartAgent(0.86, 0.93, 0.0118, [
      { isFemale: false, skinHex: 0xe8be9e, abayaHex: 0xfdfcf9, hijabOrHairHex: 0xdbe1e8 },
      { isFemale: true, skinHex: 0xc68b5e, abayaHex: 0x14151a, hijabOrHairHex: 0x181920, hasNiqab: true },
      { isFemale: true, skinHex: 0xd8a378, abayaHex: 0x2b3648, hijabOrHairHex: 0x334155, hasNiqab: false },
    ]),
  ];
  ctx.crowd.electricCartAgents = electricCartAgents;

  const maxTrackedAgents =
    totalWalkers +
    totalSeated +
    wheelchairAgents.length * 2 +
    electricCartAgents.length +
    maqamWorshippers.length;
  ctx.crowd.maxTrackedAgents = maxTrackedAgents;
  ctx.crowd.agentX = new Float32Array(maxTrackedAgents);
  ctx.crowd.agentY = new Float32Array(maxTrackedAgents);
  ctx.crowd.agentZ = new Float32Array(maxTrackedAgents);
  ctx.crowd.agentR = new Float32Array(maxTrackedAgents);

  const totalCrowdAgentsAll =
    totalWalkers +
    wheelchairAgents.length * 2 +
    electricCartAgents.length +
    totalSeated +
    maqamWorshippers.length;
  const CROWD_GRID_BUCKETS = 2048;
  ctx.crowd.crowdGridHead = new Int32Array(CROWD_GRID_BUCKETS);
  ctx.crowd.crowdGridNext = new Int32Array(Math.max(1, totalCrowdAgentsAll));
}
