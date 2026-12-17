import * as THREE from 'three';
import {
  computeCrowdPrayerPhase,
  createEmptySalahPose,
  evaluateUnifiedSalahCycle,
  type PrayerRakahCount,
  type PrayerSyncMode,
} from '../../shared/crowdAndPrayer/unifiedPrayerSystem';
import { createArticulatedPrayerUpperTransforms } from '../../shared/crowdAndPrayer/articulatedPrayerInstancedPool';
import {
  computeSittingJoints,
  computeSleepingJoints,
  createEmptyHumanJoints,
  type SitActivity,
  type SitPostureStyle,
  type SleepPostureStyle,
} from '../../shared/characters/unifiedHumanLocomotionSystem';
import type { CarpetWorshipperSeed, WalkingCrowdSeed } from './typesAndPaths';
import type { HaramSceneContext } from './materialsAndContext';

export function initCrowdPoses(ctx: HaramSceneContext): void {
  const { dummy: _dummy } = ctx;
  const { isInsideHaramInterior } = ctx.terrain;
  const _salahPose = createEmptySalahPose();
  const _humanJoints = createEmptyHumanJoints();
  const _haramPrayerUpper = createArticulatedPrayerUpperTransforms();
  const seatPrayerPool = ctx.crowd.prayerPool;
  const {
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
  } = ctx.crowd.walkInsts;

  const {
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
  } = ctx.crowd.seatInsts;

  const { walkerLodState, seatLodState, totalWalkers, totalSeated } = ctx.crowd;

  const walkerActiveBucket = new Uint8Array(totalWalkers);
  const walkerShadowActive = new Uint8Array(totalWalkers);
  const walkerFaceActive = new Uint8Array(totalWalkers);
  const walkerCupActive = new Uint8Array(totalWalkers);
  const walkerCaneActive = new Uint8Array(totalWalkers);
  let walkHighCount = 0;
  let walkLowCount = 0;
  let walkShadowCount = 0;
  let walkFaceCount = 0;
  let walkCupCount = 0;
  let walkCaneCount = 0;
  let walkHighDirty = false;
  let walkFaceDirty = false;
  let walkLowDirty = false;
  let walkShadowDirty = false;

  const seatActiveBucket = new Uint8Array(totalSeated);
  const seatShadowActive = new Uint8Array(totalSeated);
  const seatFaceActive = new Uint8Array(totalSeated);
  const seatMushafActive = new Uint8Array(totalSeated);
  const seatRehalActive = new Uint8Array(totalSeated);
  let seatHighCount = 0;
  let seatLowCount = 0;
  let seatShadowCount = 0;
  let seatFaceCount = 0;
  let seatMushafCount = 0;
  let seatRehalCount = 0;
  let seatHighDirty = false;
  let seatFaceDirty = false;
  let seatLowDirty = false;
  let seatShadowDirty = false;

  _dummy.position.set(0, -100, 0);
  _dummy.rotation.set(0, 0, 0);
  _dummy.scale.set(0, 0, 0);
  _dummy.updateMatrix();
  const _zeroMat = _dummy.matrix.clone();

  const _zeroEl = _zeroMat.elements;

  const clearInstList = (list: THREE.InstancedMesh[], idx: number) => {
    const base = idx * 16;
    for (let k = 0; k < list.length; k++) {
      (list[k].instanceMatrix.array as Float32Array).set(_zeroEl, base);
    }
  };

  let _pIdx = 0;
  let _pWx = 0;
  let _pWy = 0;
  let _pWz = 0;
  let _pYaw = 0;
  let _pCosY = 1;
  let _pSinY = 0;
  let _pScW = 1;
  let _pScH = 1;
  let _pBob = 0;

  const writeFastMatrix = (
    inst: THREE.InstancedMesh,
    idx: number,
    px: number,
    py: number,
    pz: number,
    rx: number,
    ryOffset: number,
    rz: number,
    scaleX: number,
    scaleY: number,
    scaleZ: number
  ) => {
    const te = inst.instanceMatrix.array as Float32Array;
    const o = idx * 16;
    const c = ryOffset === 0 ? _pCosY : Math.cos(_pYaw + ryOffset);
    const d = ryOffset === 0 ? _pSinY : Math.sin(_pYaw + ryOffset);

    if (rx === 0 && rz === 0) {
      te[o] = c * scaleX;
      te[o + 1] = 0;
      te[o + 2] = -d * scaleX;
      te[o + 3] = 0;

      te[o + 4] = 0;
      te[o + 5] = scaleY;
      te[o + 6] = 0;
      te[o + 7] = 0;

      te[o + 8] = d * scaleZ;
      te[o + 9] = 0;
      te[o + 10] = c * scaleZ;
      te[o + 11] = 0;
    } else {
      const a = rx === 0 ? 1 : Math.cos(rx);
      const b = rx === 0 ? 0 : Math.sin(rx);
      const e = rz === 0 ? 1 : Math.cos(rz);
      const f = rz === 0 ? 0 : Math.sin(rz);
      const ce = c * e;
      const cf = c * f;
      const de = d * e;
      const df = d * f;

      te[o] = (ce + df * b) * scaleX;
      te[o + 1] = a * f * scaleX;
      te[o + 2] = (cf * b - de) * scaleX;
      te[o + 3] = 0;

      te[o + 4] = (de * b - cf) * scaleY;
      te[o + 5] = a * e * scaleY;
      te[o + 6] = (df + ce * b) * scaleY;
      te[o + 7] = 0;

      te[o + 8] = a * d * scaleZ;
      te[o + 9] = -b * scaleZ;
      te[o + 10] = a * c * scaleZ;
      te[o + 11] = 0;
    }

    te[o + 12] = px;
    te[o + 13] = py;
    te[o + 14] = pz;
    te[o + 15] = 1;
  };

  const place = (
    inst: THREE.InstancedMesh,
    lx: number,
    ly: number,
    lz: number,
    rx: number,
    ryOffset: number,
    rz: number,
    sx: number,
    sy: number,
    sz: number
  ) => {
    if (sx <= 0.001 || sy <= 0.001 || sz <= 0.001) {
      (inst.instanceMatrix.array as Float32Array).set(_zeroEl, _pIdx * 16);
      return;
    }
    writeFastMatrix(
      inst,
      _pIdx,
      _pWx + (lx * _pCosY + lz * _pSinY) * _pScW,
      _pWy + ly * _pScH + _pBob * _pScH,
      _pWz + (-lx * _pSinY + lz * _pCosY) * _pScW,
      rx,
      ryOffset,
      rz,
      sx * _pScW,
      sy * _pScH,
      sz * _pScW
    );
  };

  const _pose = {
    hasCustomPose: false,
    leanX: 0,
    headRx: 0,
    headRy: 0,
    armLRx: 0,
    armLRy: 0,
    armLRz: 0.07,
    armRRx: 0,
    armRRy: 0,
    armRRz: -0.07,
    showCup: false,
  };
  ctx.crowd.poseState = _pose;

  const writeWalkerParts = (
    idx: number,
    seed: WalkingCrowdSeed,
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    swing: number,
    bob: number,
    harwalahLean: boolean,
    groundSlopeZ = 0,
    lodMode: 0 | 1 | 2 = 0,
    showFaceDetails = true
  ) => {
    const scH = seed.heightScale;
    const scW = seed.widthScale;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const leanX = _pose.hasCustomPose
      ? _pose.leanX
      : seed.isElderly
        ? 0.14
        : harwalahLean
          ? 0.215
          : 0.036;
    const leanZ = leanX * 0.36;
    // Natural thoracic counter-rotation opposing contralateral leg swing (stabilized head)
    const torsoTwistRy = _pose.hasCustomPose ? 0 : -swing * (harwalahLean ? 0.21 : 0.15);
    const armFwdBias = harwalahLean ? -0.46 : leanX * 0.35;

    const isHiddenOffscreen = wx < -9000 || wy < -50 || lodMode === 2;
    const prevLod = walkerLodState[idx];
    const prevBucket = walkerActiveBucket[idx];
    if (isHiddenOffscreen) {
      if (prevBucket === 1) {
        clearInstList(crowdInstList, idx);
        walkHighCount--;
        walkHighDirty = true;
        if (walkerFaceActive[idx]) {
          walkerFaceActive[idx] = 0;
          walkFaceCount--;
          walkFaceDirty = true;
        }
        if (walkerCupActive[idx]) {
          walkerCupActive[idx] = 0;
          walkCupCount--;
        }
        if (walkerCaneActive[idx]) {
          walkerCaneActive[idx] = 0;
          walkCaneCount--;
        }
      } else if (prevBucket === 2) {
        clearInstList(crowdLowInstList, idx);
        walkLowCount--;
        walkLowDirty = true;
      } else if (prevLod !== 2) {
        clearInstList(crowdInstList, idx);
        clearInstList(crowdLowInstList, idx);
        walkHighDirty = true;
        walkFaceDirty = true;
        walkLowDirty = true;
      }
      if (walkerShadowActive[idx] || prevLod !== 2) {
        (crowdShadowInst.instanceMatrix.array as Float32Array).set(_zeroEl, idx * 16);
        if (walkerShadowActive[idx]) {
          walkerShadowActive[idx] = 0;
          walkShadowCount--;
        }
        walkShadowDirty = true;
      }
      walkerActiveBucket[idx] = 0;
      walkerLodState[idx] = 2;
      return;
    }
    if (lodMode === 1) {
      if (prevBucket === 1) {
        clearInstList(crowdInstList, idx);
        walkHighCount--;
        walkHighDirty = true;
        if (walkerFaceActive[idx]) {
          walkerFaceActive[idx] = 0;
          walkFaceCount--;
          walkFaceDirty = true;
        }
        if (walkerCupActive[idx]) {
          walkerCupActive[idx] = 0;
          walkCupCount--;
        }
        if (walkerCaneActive[idx]) {
          walkerCaneActive[idx] = 0;
          walkCaneCount--;
        }
      }
      if (prevBucket !== 2) {
        walkLowCount++;
        walkerActiveBucket[idx] = 2;
      }
      walkerLodState[idx] = 1;
      walkLowDirty = true;
    } else {
      if (prevBucket === 2) {
        clearInstList(crowdLowInstList, idx);
        walkLowCount--;
        walkLowDirty = true;
      }
      if (prevBucket !== 1) {
        walkHighCount++;
        walkerActiveBucket[idx] = 1;
      }
      walkerLodState[idx] = 0;
      walkHighDirty = true;
    }

    _pIdx = idx;
    _pWx = wx;
    _pWy = wy;
    _pWz = wz;
    _pYaw = yaw;
    _pCosY = cosY;
    _pSinY = sinY;
    _pScW = scW;
    _pScH = scH;
    _pBob = bob;

    const absSlopeZ = Math.abs(groundSlopeZ);
    const slopeAng = groundSlopeZ === 0 ? 0 : Math.atan(groundSlopeZ);
    const shadowRx = slopeAng === 0 ? 0 : -slopeAng * cosY;
    const shadowRz = slopeAng === 0 ? 0 : -slopeAng * sinY;
    writeFastMatrix(
      crowdShadowInst,
      idx,
      wx,
      wy + 0.016 + absSlopeZ * 0.14,
      wz,
      shadowRx,
      0,
      shadowRz,
      0.74 * scW,
      1,
      0.78 * scW
    );
    if (!walkerShadowActive[idx]) {
      walkerShadowActive[idx] = 1;
      walkShadowCount++;
    }
    walkShadowDirty = true;

    const legSwing = seed.isFemale ? swing * 0.14 : swing;
    const armSwing = seed.isFemale ? swing * 0.35 : swing * 0.72;

    const headZ = leanZ * 1.45 + (seed.isFemale ? 0.010 : 0);
    const hRx = _pose.hasCustomPose ? _pose.headRx + leanX * 0.3 : leanX * 0.4;
    const hRy = _pose.hasCustomPose ? _pose.headRy : 0;
    const hs = seed.isChild ? 1.18 : 1;

    const usesTrousers =
      !seed.isFemale &&
      !seed.isIhram &&
      (seed.maleOutfit === 'shirt_trousers' ||
        seed.maleOutfit === 'tshirt_jeans' ||
        seed.maleOutfit === 'formal_suit' ||
        seed.maleOutfit === 'tracksuit' ||
        seed.maleOutfit === 'shalwar_kameez' ||
        seed.maleOutfit === 'batik' ||
        seed.maleOutfit === 'baju_sarong' ||
        seed.maleOutfit === 'turkish_modern');

    if (lodMode === 1) {
      place(crowdHeadLowInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      if (seed.isFemale) {
        crowdTorsoLowInst.setMatrixAt(idx, _zeroMat);
        crowdCoveredRidaLowInst.setMatrixAt(idx, _zeroMat);
        crowdIzarLowInst.setMatrixAt(idx, _zeroMat);
        crowdThobeLowInst.setMatrixAt(idx, _zeroMat);
        crowdTrouserPelvisLowInst.setMatrixAt(idx, _zeroMat);
        place(crowdAbayaLowInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        place(crowdHijabLowInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
        place(crowdKhimarLowInst, 0, 1.345, leanZ * 1.15, leanX * 0.45, 0, 0, 1, 1, 1);
      } else {
        const showIdtibaLow =
          seed.isIhram &&
          (seed.arena === 'mataf' || seed.arena === 'mataf_inner' || seed.arena === 'kaaba_static');
        place(crowdTorsoLowInst, 0, 1.16, leanZ, leanX, 0, 0, 1, 1, 1);
        if (seed.isIhram && !showIdtibaLow) {
          place(crowdCoveredRidaLowInst, 0, 1.16, leanZ, leanX, 0, 0, 1, 1, 1);
        } else {
          crowdCoveredRidaLowInst.setMatrixAt(idx, _zeroMat);
        }
        crowdAbayaLowInst.setMatrixAt(idx, _zeroMat);
        crowdHijabLowInst.setMatrixAt(idx, _zeroMat);
        crowdKhimarLowInst.setMatrixAt(idx, _zeroMat);
        if (seed.isIhram) {
          place(crowdIzarLowInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
          crowdThobeLowInst.setMatrixAt(idx, _zeroMat);
          crowdTrouserPelvisLowInst.setMatrixAt(idx, _zeroMat);
        } else if (usesTrousers) {
          crowdIzarLowInst.setMatrixAt(idx, _zeroMat);
          crowdThobeLowInst.setMatrixAt(idx, _zeroMat);
          place(crowdTrouserPelvisLowInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        } else {
          crowdIzarLowInst.setMatrixAt(idx, _zeroMat);
          place(crowdThobeLowInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
          crowdTrouserPelvisLowInst.setMatrixAt(idx, _zeroMat);
        }
      }

      const wArmX = seed.isFemale ? 0.164 : 0.192;
      const wArmY = seed.isFemale ? 1.348 : 1.375;
      if (_pose.hasCustomPose) {
        place(crowdArmLLowInst, wArmX, wArmY, leanZ, _pose.armLRx, _pose.armLRy, _pose.armLRz, 1, 1, 1);
        place(crowdArmRLowInst, -wArmX, wArmY, leanZ, _pose.armRRx, _pose.armRRy, _pose.armRRz, 1, 1, 1);
        place(crowdHandLLowInst, wArmX, wArmY, leanZ, _pose.armLRx, _pose.armLRy, _pose.armLRz, 1, 1, 1);
        place(crowdHandRLowInst, -wArmX, wArmY, leanZ, _pose.armRRx, _pose.armRRy, _pose.armRRz, 1, 1, 1);
      } else {
        const rightPitch = seed.isElderly ? -0.35 + armSwing * 0.3 : armSwing + armFwdBias;
        place(crowdArmLLowInst, wArmX, wArmY, leanZ, -armSwing + armFwdBias, 0, harwalahLean ? 0.11 : 0.07, 1, 1, 1);
        place(crowdHandLLowInst, wArmX, wArmY, leanZ, -armSwing + armFwdBias, 0, harwalahLean ? 0.11 : 0.07, 1, 1, 1);
        place(crowdArmRLowInst, -wArmX, wArmY, leanZ, rightPitch, 0, harwalahLean ? -0.11 : -0.07, 1, 1, 1);
        place(crowdHandRLowInst, -wArmX, wArmY, leanZ, rightPitch, 0, harwalahLean ? -0.11 : -0.07, 1, 1, 1);
      }

      const legX = seed.isFemale ? 0.072 : 0.092;
      const legS = seed.isFemale ? 0.74 : 1;
      place(crowdLegLLowInst, legX, 0.80, 0, legSwing, 0, 0, legS, 1.0, legS);
      place(crowdLegRLowInst, -legX, 0.80, 0, -legSwing, 0, 0, legS, 1.0, legS);
      return;
    }

    place(crowdHeadInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
    if (showFaceDetails) {
      place(crowdFaceScleraInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      place(crowdFaceInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      place(crowdFaceGlintInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      place(crowdFaceLipsInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      if (!walkerFaceActive[idx]) {
        walkerFaceActive[idx] = 1;
        walkFaceCount++;
      }
      walkFaceDirty = true;
    } else if (walkerFaceActive[idx] || prevLod !== 0) {
      crowdFaceScleraInst.setMatrixAt(idx, _zeroMat);
      crowdFaceInst.setMatrixAt(idx, _zeroMat);
      crowdFaceGlintInst.setMatrixAt(idx, _zeroMat);
      crowdFaceLipsInst.setMatrixAt(idx, _zeroMat);
      if (walkerFaceActive[idx]) {
        walkerFaceActive[idx] = 0;
        walkFaceCount--;
      }
      walkFaceDirty = true;
    }

    const usesBatikTorso = !seed.isFemale && Boolean(seed.usesBatikTexture);
    const usesShirtTorso =
      !seed.isFemale &&
      !usesBatikTorso &&
      (seed.maleOutfit === 'shirt_trousers' ||
        seed.maleOutfit === 'turkish_modern' ||
        seed.maleOutfit === 'baju_sarong' ||
        seed.maleOutfit === 'shalwar_kameez');
    const usesSuitJacket = !seed.isFemale && seed.maleOutfit === 'formal_suit';

    const showIdtiba =
      !seed.isFemale &&
      seed.isIhram &&
      (seed.arena === 'mataf' || seed.arena === 'mataf_inner' || seed.arena === 'kaaba_static');
    if (seed.isFemale) {
      place(crowdTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdCoveredRidaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdShirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdBatikTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdSuitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdDjellabaHoodInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    } else if (usesBatikTorso) {
      place(crowdTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdCoveredRidaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdShirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdBatikTorsoInst, 0, 1.16, leanZ, leanX, torsoTwistRy, 0, 1, 1, 1);
      place(crowdSuitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdDjellabaHoodInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    } else if (usesShirtTorso) {
      place(crowdTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdCoveredRidaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdShirtTorsoInst, 0, 1.16, leanZ, leanX, torsoTwistRy, 0, 1, 1, 1);
      place(crowdBatikTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdSuitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdDjellabaHoodInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    } else if (usesSuitJacket) {
      place(crowdTorsoInst, 0, 1.16, leanZ, leanX, torsoTwistRy, 0, 1, 1, 1);
      place(crowdCoveredRidaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdShirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdBatikTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdSuitJacketInst, 0, 1.16, leanZ, leanX, torsoTwistRy, 0, 1, 1, 1);
      place(crowdDjellabaHoodInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    } else {
      place(crowdTorsoInst, 0, 1.16, leanZ, leanX, torsoTwistRy, 0, 1, 1, 1);
      if (seed.isIhram && !showIdtiba) {
        place(crowdCoveredRidaInst, 0, 1.16, leanZ, leanX, torsoTwistRy, 0, 1, 1, 1);
      } else {
        place(crowdCoveredRidaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
      place(crowdShirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdBatikTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdSuitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      if (seed.hasDjellabaHood) {
        place(crowdDjellabaHoodInst, 0, 1.16, leanZ, leanX, torsoTwistRy, 0, 1, 1, 1);
      } else {
        place(crowdDjellabaHoodInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
    }

    const isInside = seed.arena !== 'plaza_walk' || isInsideHaramInterior(wx, wz);

    if (seed.isFemale) {
      place(crowdIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdKameezSkirtInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdSarongWrapInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      if (!isInside) {
        place(crowdTrouserLegLInst, 0.072, 0.80, 0, legSwing, 0, 0, 0.74, 1.0, 0.74);
        place(crowdTrouserLegRInst, -0.072, 0.80, 0, -legSwing, 0, 0, 0.74, 1.0, 0.74);
      } else {
        place(crowdTrouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTrouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
      place(crowdSashInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdShortHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdTaqiyahInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdSongkokInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdShemaghInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdGhutraInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdAgalInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdBeardInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdLightBeardInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdMustacheInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdAbayaInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
      place(crowdHijabInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      place(crowdKhimarInst, 0, 1.345, leanZ * 1.15, leanX * 0.45, 0, 0, 1, 1, 1);
      const showNiqab =
        (seed.femaleStyle === 'abaya_niqab' || seed.femaleStyle === 'female_ihram_niqab') &&
        !seed.isChild
          ? hs
          : 0;
      place(crowdNiqabInst, 0, 1.56, headZ, hRx, hRy, 0, showNiqab, showNiqab, showNiqab);
    } else {
      place(crowdAbayaInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdHijabInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdKhimarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdNiqabInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);

      if (seed.isIhram) {
        place(crowdIzarInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        place(crowdThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdKameezSkirtInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdSarongWrapInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTrouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTrouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      } else if (usesTrousers) {
        place(crowdIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdThobeInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        const ks = seed.hasKameezSkirt ? 1 : 0;
        const sw = seed.hasSarongWrap ? 1 : 0;
        place(crowdKameezSkirtInst, 0, 0, 0, 0, 0, 0, ks, ks, ks);
        place(crowdSarongWrapInst, 0, 0, 0, 0, 0, 0, sw, sw, sw);
        place(crowdTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        place(crowdTrouserLegLInst, 0.092, 0.80, 0, legSwing, 0, 0, 1, 1, 1);
        place(crowdTrouserLegRInst, -0.092, 0.80, 0, -legSwing, 0, 0, 1, 1, 1);
      } else {
        place(crowdIzarInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdThobeInst, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        place(crowdKameezSkirtInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdSarongWrapInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTrouserPelvisInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTrouserLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTrouserLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }

      if (showIdtiba) {
        place(crowdSashInst, 0, 1.16, leanZ, leanX, 0, 0, 1, 1, 1);
      } else {
        place(crowdSashInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }

      if (seed.maleHeadgear === 'shemagh') {
        place(crowdHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdShortHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTaqiyahInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdSongkokInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdGhutraInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdShemaghInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
        place(crowdAgalInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      } else if (seed.maleHeadgear === 'ghutra') {
        place(crowdHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdShortHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdTaqiyahInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdSongkokInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdShemaghInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdGhutraInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
        place(crowdAgalInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
      } else if (seed.maleHeadgear === 'songkok') {
        place(crowdHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdShortHairInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
        place(crowdTaqiyahInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdSongkokInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
        place(crowdShemaghInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdGhutraInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdAgalInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      } else {
        place(crowdShemaghInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdGhutraInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdAgalInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdSongkokInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (!seed.isIhram || seed.archetype === 'youth_m' || seed.isChild) {
          place(crowdHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
          place(crowdShortHairInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
        } else {
          place(crowdHairInst, 0, 1.56, headZ, hRx, hRy, 0, hs, hs, hs);
          place(crowdShortHairInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        if (seed.hasTaqiyah) {
          place(crowdTaqiyahInst, 0, 1.565, headZ, hRx, hRy, 0, hs, hs, hs);
        } else {
          place(crowdTaqiyahInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
      }

      const fhFull = seed.facialHair === 'full_beard' ? hs : 0;
      const fhLight = seed.facialHair === 'light_beard' ? hs : 0;
      const fhStache = seed.facialHair === 'mustache' ? hs : 0;
      place(crowdBeardInst, 0, 1.56, headZ, hRx, hRy, 0, fhFull, fhFull, fhFull);
      place(crowdLightBeardInst, 0, 1.56, headZ, hRx, hRy, 0, fhLight, fhLight, fhLight);
      place(crowdMustacheInst, 0, 1.56, headZ, hRx, hRy, 0, fhStache, fhStache, fhStache);
    }

    const plainSs = !seed.isFemale && seed.shortSleeves && !usesBatikTorso ? 1 : 0;
    const batikSs = !seed.isFemale && seed.shortSleeves && usesBatikTorso ? 1 : 0;
    const wArmX = seed.isFemale ? 0.164 : 0.192;
    const wArmY = seed.isFemale ? 1.348 : 1.375;
    if (_pose.hasCustomPose) {
      place(crowdArmLInst, wArmX, wArmY, leanZ, _pose.armLRx, _pose.armLRy, _pose.armLRz, 1, 1, 1);
      place(crowdArmRInst, -wArmX, wArmY, leanZ, _pose.armRRx, _pose.armRRy, _pose.armRRz, 1, 1, 1);
      place(crowdShortSleeveLInst, wArmX, wArmY, leanZ, _pose.armLRx, _pose.armLRy, _pose.armLRz, plainSs, plainSs, plainSs);
      place(crowdShortSleeveRInst, -wArmX, wArmY, leanZ, _pose.armRRx, _pose.armRRy, _pose.armRRz, plainSs, plainSs, plainSs);
      place(crowdBatikShortSleeveLInst, wArmX, wArmY, leanZ, _pose.armLRx, _pose.armLRy, _pose.armLRz, batikSs, batikSs, batikSs);
      place(crowdBatikShortSleeveRInst, -wArmX, wArmY, leanZ, _pose.armRRx, _pose.armRRy, _pose.armRRz, batikSs, batikSs, batikSs);
      place(crowdHandLInst, wArmX, wArmY, leanZ, _pose.armLRx, _pose.armLRy, _pose.armLRz, 1, 1, 1);
      place(crowdHandRInst, -wArmX, wArmY, leanZ, _pose.armRRx, _pose.armRRy, _pose.armRRz, 1, 1, 1);
      place(crowdCaneInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      if (walkerCaneActive[idx]) {
        walkerCaneActive[idx] = 0;
        walkCaneCount--;
      }
      if (_pose.showCup) {
        const rx = _pose.armRRx;
        const ry = _pose.armRRy;
        const yHandArm = -0.45 * Math.cos(rx) - 0.055 * Math.sin(rx);
        const zHandArm = -0.45 * Math.sin(rx) + 0.055 * Math.cos(rx);
        const lxCup = -wArmX + zHandArm * Math.sin(ry);
        const lyCup = wArmY + yHandArm + 0.02;
        const lzCup = leanZ + zHandArm * Math.cos(ry);
        place(crowdCupInst, lxCup, lyCup, lzCup, 0.08, 0, 0, 1, 1, 1);
        if (!walkerCupActive[idx]) {
          walkerCupActive[idx] = 1;
          walkCupCount++;
        }
      } else {
        place(crowdCupInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (walkerCupActive[idx]) {
          walkerCupActive[idx] = 0;
          walkCupCount--;
        }
      }
    } else {
      const armSplay = harwalahLean ? 0.11 : 0.07;
      const shOffZ = torsoTwistRy * wArmX;
      place(crowdArmLInst, wArmX, wArmY, leanZ - shOffZ, -armSwing + armFwdBias, torsoTwistRy * 0.5, armSplay, 1, 1, 1);
      place(crowdShortSleeveLInst, wArmX, wArmY, leanZ - shOffZ, -armSwing + armFwdBias, torsoTwistRy * 0.5, armSplay, plainSs, plainSs, plainSs);
      place(crowdBatikShortSleeveLInst, wArmX, wArmY, leanZ - shOffZ, -armSwing + armFwdBias, torsoTwistRy * 0.5, armSplay, batikSs, batikSs, batikSs);
      place(crowdHandLInst, wArmX, wArmY, leanZ - shOffZ, -armSwing + armFwdBias, torsoTwistRy * 0.5, armSplay, 1, 1, 1);
      if (seed.isElderly) {
        place(crowdArmRInst, -wArmX, wArmY, leanZ + shOffZ, -0.35 + armSwing * 0.3, torsoTwistRy * 0.4, -0.06, 1, 1, 1);
        place(crowdShortSleeveRInst, -wArmX, wArmY, leanZ + shOffZ, -0.35 + armSwing * 0.3, torsoTwistRy * 0.4, -0.06, plainSs, plainSs, plainSs);
        place(crowdBatikShortSleeveRInst, -wArmX, wArmY, leanZ + shOffZ, -0.35 + armSwing * 0.3, torsoTwistRy * 0.4, -0.06, batikSs, batikSs, batikSs);
        place(crowdHandRInst, -wArmX, wArmY, leanZ + shOffZ, -0.35 + armSwing * 0.3, torsoTwistRy * 0.4, -0.06, 1, 1, 1);
        place(crowdCaneInst, -0.23, 0.43, 0.19 + armSwing * 0.08, 0.08, 0, 0, 1, 1, 1);
        if (!walkerCaneActive[idx]) {
          walkerCaneActive[idx] = 1;
          walkCaneCount++;
        }
      } else {
        place(crowdArmRInst, -wArmX, wArmY, leanZ + shOffZ, armSwing + armFwdBias, torsoTwistRy * 0.5, -armSplay, 1, 1, 1);
        place(crowdShortSleeveRInst, -wArmX, wArmY, leanZ + shOffZ, armSwing + armFwdBias, torsoTwistRy * 0.5, -armSplay, plainSs, plainSs, plainSs);
        place(crowdBatikShortSleeveRInst, -wArmX, wArmY, leanZ + shOffZ, armSwing + armFwdBias, torsoTwistRy * 0.5, -armSplay, batikSs, batikSs, batikSs);
        place(crowdHandRInst, -wArmX, wArmY, leanZ + shOffZ, armSwing + armFwdBias, torsoTwistRy * 0.5, -armSplay, 1, 1, 1);
        place(crowdCaneInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        if (walkerCaneActive[idx]) {
          walkerCaneActive[idx] = 0;
          walkCaneCount--;
        }
      }
      place(crowdCupInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      if (walkerCupActive[idx]) {
        walkerCupActive[idx] = 0;
        walkCupCount--;
      }
    }

    if (seed.isFemale) {
      if (isInside) {
        // Barefoot or socked ankles/feet showing naturally under abaya
        place(crowdLegLInst, 0.072, 0.80, 0, legSwing, 0, 0, 0.74, 1.0, 0.74);
        place(crowdLegRInst, -0.072, 0.80, 0, -legSwing, 0, 0, 0.74, 1.0, 0.74);
      } else {
        place(crowdLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        place(crowdLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
    } else if (!isInside && usesTrousers && seed.outdoorFootwear !== 'barefoot') {
      place(crowdLegLInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      place(crowdLegRInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    } else {
      // Exposed bare/socked feet both under robes and emerging below trouser cuffs inside Haram
      place(crowdLegLInst, 0.092, 0.80, 0, legSwing, 0, 0, 1, 1.0, 1);
      place(crowdLegRInst, -0.092, 0.80, 0, -legSwing, 0, 0, 1, 1.0, 1);
    }

    const sandalS = !isInside && seed.outdoorFootwear === 'sandal' ? 1 : 0;
    const sneakerS = !isInside && seed.outdoorFootwear === 'sneaker' ? 1 : 0;
    const dressS = !isInside && seed.outdoorFootwear === 'dress_shoe' ? 1 : 0;
    const flatS = !isInside && seed.outdoorFootwear === 'female_flat' ? 0.92 : 0;
    place(crowdSandalLInst, 0.092, 0.80, 0, legSwing, 0, 0, sandalS, sandalS, sandalS);
    place(crowdSandalRInst, -0.092, 0.80, 0, -legSwing, 0, 0, sandalS, sandalS, sandalS);
    place(crowdSneakerLInst, 0.092, 0.80, 0, legSwing, 0, 0, sneakerS, sneakerS, sneakerS);
    place(crowdSneakerRInst, -0.092, 0.80, 0, -legSwing, 0, 0, sneakerS, sneakerS, sneakerS);
    place(crowdDressShoeLInst, 0.092, 0.80, 0, legSwing, 0, 0, dressS, dressS, dressS);
    place(crowdDressShoeRInst, -0.092, 0.80, 0, -legSwing, 0, 0, dressS, dressS, dressS);
    place(crowdFemaleFlatLInst, 0.072, 0.80, 0, legSwing, 0, 0, flatS, flatS, flatS);
    place(crowdFemaleFlatRInst, -0.072, 0.80, 0, -legSwing, 0, 0, flatS, flatS, flatS);
  };

  let _sIsLow = false;
  let _sIsFemale = false;
  let _sUsesShirtTorso = false;
  let _sUsesSuitJacket = false;
  let _sShowHair = 0;
  let _sShowTaqiyah = 0;
  let _sShowShemagh = 0;
  let _sShowFullBeard = 0;
  let _sShowLightBeard = 0;
  let _sShowMustache = 0;
  let _sShowHijab = 0;
  let _sShowNiqab = 0;
  let _sActiveHeadInst = seatHeadInst;
  let _sActiveTorsoInst = seatTorsoInst;
  let _sActiveHijabInst = seatHijabInst;

  let _sShowFaceDetails = true;
  let _sPrevLod = 255;

  const placeSeat = (
    inst: THREE.InstancedMesh,
    lx: number,
    ly: number,
    lz: number,
    rx: number,
    ryOffset: number,
    rz: number,
    sx: number,
    sy: number,
    sz: number
  ) => {
    if (sx <= 0.001 || sy <= 0.001 || sz <= 0.001) {
      (inst.instanceMatrix.array as Float32Array).set(_zeroEl, _pIdx * 16);
      return;
    }
    writeFastMatrix(
      inst,
      _pIdx,
      _pWx + (lx * _pCosY + lz * _pSinY) * _pScW,
      _pWy + ly * _pScH,
      _pWz + (-lx * _pSinY + lz * _pCosY) * _pScW,
      rx,
      ryOffset,
      rz,
      sx * _pScW,
      sy * _pScH,
      sz * _pScW
    );
  };

  const setSeatedSparse = (idx: number, mushafOn: boolean, rehalOn: boolean) => {
    const prevM = seatMushafActive[idx];
    const nextM = mushafOn ? 1 : 0;
    if (prevM !== nextM) {
      seatMushafActive[idx] = nextM;
      seatMushafCount += nextM - prevM;
    }
    const prevR = seatRehalActive[idx];
    const nextR = rehalOn ? 1 : 0;
    if (prevR !== nextR) {
      seatRehalActive[idx] = nextR;
      seatRehalCount += nextR - prevR;
    }
  };

  const placeSeatTorso = (ly: number, lz: number, rx: number, rz: number, hideFemaleTorso = false) => {
    if (_sIsLow) {
      if (_sIsFemale && hideFemaleTorso) {
        _sActiveTorsoInst.setMatrixAt(_pIdx, _zeroMat);
      } else {
        placeSeat(_sActiveTorsoInst, 0, ly, lz, rx, 0, rz, 1, 1, 1);
      }
      return;
    }
    if (_sIsFemale && hideFemaleTorso) {
      placeSeat(seatTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatShirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatSuitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    } else if (_sUsesShirtTorso) {
      placeSeat(seatTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatShirtTorsoInst, 0, ly, lz, rx, 0, rz, 1, 1, 1);
      placeSeat(seatSuitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    } else if (_sUsesSuitJacket) {
      placeSeat(seatTorsoInst, 0, ly, lz, rx, 0, rz, 1, 1, 1);
      placeSeat(seatShirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatSuitJacketInst, 0, ly, lz, rx, 0, rz, 1, 1, 1);
    } else {
      placeSeat(seatTorsoInst, 0, ly, lz, rx, 0, rz, 1, 1, 1);
      placeSeat(seatShirtTorsoInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      placeSeat(seatSuitJacketInst, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    }
  };

  const placeSeatHeadBlock = (hy: number, hz: number, hrx: number, hry: number, hrz: number) => {
    placeSeat(_sActiveHeadInst, 0, hy, hz, hrx, hry, hrz, 1, 1, 1);
    placeSeat(_sActiveHijabInst, 0, hy, hz, hrx, hry, hrz, _sShowHijab, _sShowHijab, _sShowHijab);
    if (_sIsLow) return;
    if (_sShowFaceDetails) {
      placeSeat(seatFaceScleraInst, 0, hy, hz, hrx, hry, hrz, 1, 1, 1);
      placeSeat(seatFaceInst, 0, hy, hz, hrx, hry, hrz, 1, 1, 1);
      placeSeat(seatFaceGlintInst, 0, hy, hz, hrx, hry, hrz, 1, 1, 1);
      placeSeat(seatFaceLipsInst, 0, hy, hz, hrx, hry, hrz, 1, 1, 1);
      if (!seatFaceActive[_pIdx]) {
        seatFaceActive[_pIdx] = 1;
        seatFaceCount++;
      }
      seatFaceDirty = true;
    } else if (seatFaceActive[_pIdx] || _sPrevLod !== 0) {
      seatFaceScleraInst.setMatrixAt(_pIdx, _zeroMat);
      seatFaceInst.setMatrixAt(_pIdx, _zeroMat);
      seatFaceGlintInst.setMatrixAt(_pIdx, _zeroMat);
      seatFaceLipsInst.setMatrixAt(_pIdx, _zeroMat);
      if (seatFaceActive[_pIdx]) {
        seatFaceActive[_pIdx] = 0;
        seatFaceCount--;
      }
      seatFaceDirty = true;
    }
    placeSeat(seatHairInst, 0, hy, hz, hrx, hry, hrz, _sShowHair, _sShowHair, _sShowHair);
    placeSeat(seatTaqiyahInst, 0, hy + 0.004, hz, hrx, hry, hrz, _sShowTaqiyah, _sShowTaqiyah, _sShowTaqiyah);
    placeSeat(seatShemaghInst, 0, hy, hz, hrx, hry, hrz, _sShowShemagh, _sShowShemagh, _sShowShemagh);
    placeSeat(seatAgalInst, 0, hy, hz, hrx, hry, hrz, _sShowShemagh, _sShowShemagh, _sShowShemagh);
    placeSeat(seatBeardInst, 0, hy, hz, hrx, hry, hrz, _sShowFullBeard, _sShowFullBeard, _sShowFullBeard);
    placeSeat(seatLightBeardInst, 0, hy, hz, hrx, hry, hrz, _sShowLightBeard, _sShowLightBeard, _sShowLightBeard);
    placeSeat(seatMustacheInst, 0, hy, hz, hrx, hry, hrz, _sShowMustache, _sShowMustache, _sShowMustache);
    placeSeat(seatNiqabInst, 0, hy, hz, hrx, hry, hrz, _sShowNiqab, _sShowNiqab, _sShowNiqab);
  };

  const writeSeatedWorshipper = (
    idx: number,
    s: CarpetWorshipperSeed,
    simTime: number,
    lodMode: 0 | 1 | 2 = 0,
    showFaceDetails = true
  ) => {
    const isSecondFloor = s.y > 5;
    const hideSecondFloor = isSecondFloor && ctx.roof.currentCutawayMode >= 2;
    const isHidden = hideSecondFloor || lodMode === 2;
    const prevLod = seatLodState[idx];
    const prevBucket = seatActiveBucket[idx];
    if (isHidden) {
      if (prevBucket === 1) {
        clearInstList(seatedInstList, idx);
        seatHighCount--;
        seatHighDirty = true;
        if (seatFaceActive[idx]) {
          seatFaceActive[idx] = 0;
          seatFaceCount--;
          seatFaceDirty = true;
        }
        setSeatedSparse(idx, false, false);
      } else if (prevBucket === 2) {
        clearInstList(seatedLowInstList, idx);
        seatLowCount--;
        seatLowDirty = true;
      } else if (prevLod !== 2) {
        clearInstList(seatedInstList, idx);
        clearInstList(seatedLowInstList, idx);
        seatHighDirty = true;
        seatFaceDirty = true;
        seatLowDirty = true;
      }
      if (seatShadowActive[idx] || prevLod !== 2) {
        (seatShadowInst.instanceMatrix.array as Float32Array).set(_zeroEl, idx * 16);
        if (seatShadowActive[idx]) {
          seatShadowActive[idx] = 0;
          seatShadowCount--;
        }
        seatShadowDirty = true;
      }
      seatPrayerPool?.hideAt(idx);
      seatActiveBucket[idx] = 0;
      seatLodState[idx] = 2;
      return;
    }
    const isLow = lodMode === 1;
    _sPrevLod = prevLod;
    _sShowFaceDetails = showFaceDetails;
    if (isLow) {
      if (prevBucket === 1) {
        clearInstList(seatedInstList, idx);
        seatHighCount--;
        seatHighDirty = true;
        if (seatFaceActive[idx]) {
          seatFaceActive[idx] = 0;
          seatFaceCount--;
          seatFaceDirty = true;
        }
        setSeatedSparse(idx, false, false);
      }
      if (prevBucket !== 2) {
        seatLowCount++;
        seatActiveBucket[idx] = 2;
      }
      seatLodState[idx] = 1;
      seatLowDirty = true;
    } else {
      if (prevBucket === 2) {
        clearInstList(seatedLowInstList, idx);
        seatLowCount--;
        seatLowDirty = true;
      }
      if (prevBucket !== 1) {
        seatHighCount++;
        seatActiveBucket[idx] = 1;
      }
      seatLodState[idx] = 0;
      seatHighDirty = true;
      setSeatedSparse(idx, s.kind === 'quran', s.kind === 'quran' && Boolean(s.hasRehal));
    }

    const activeHeadInst = isLow ? seatHeadLowInst : seatHeadInst;
    const activeTorsoInst = isLow ? seatTorsoLowInst : seatTorsoInst;
    const activeIzarInst = isLow ? seatIzarLowInst : seatIzarInst;
    const activeThobeInst = isLow ? seatThobeLowInst : seatThobeInst;
    const activeThobeLowerInst = isLow ? seatThobeLowerLowInst : seatThobeLowerInst;
    const activeTrouserPelvisInst = isLow ? seatTrouserPelvisLowInst : seatTrouserPelvisInst;
    const activeAbayaInst = isLow ? seatAbayaLowInst : seatAbayaInst;
    const activeAbayaLowerInst = isLow ? seatAbayaLowerLowInst : seatAbayaLowerInst;
    const activeLowerInst = isLow ? seatLowerLowInst : seatLowerInst;
    const activeHijabInst = isLow ? seatHijabLowInst : seatHijabInst;
    const activeKhimarInst = isLow ? seatKhimarLowInst : seatKhimarInst;
    const activeArmLInst = isLow ? seatArmLLowInst : seatArmLInst;
    const activeArmRInst = isLow ? seatArmRLowInst : seatArmRInst;
    const activeHandLInst = isLow ? seatHandLLowInst : seatHandLInst;
    const activeHandRInst = isLow ? seatHandRLowInst : seatHandRInst;
    const activeLegLInst = isLow ? seatLegLLowInst : seatLegLInst;
    const activeLegRInst = isLow ? seatLegRLowInst : seatLegRInst;

    _pIdx = idx;
    _pWx = s.x;
    _pWy = s.y;
    _pWz = s.z;
    _pYaw = s.yaw;
    _pCosY = Math.cos(s.yaw);
    _pSinY = Math.sin(s.yaw);
    _pScH = s.heightScale;
    _pScW = s.widthScale;
    _pBob = 0;

    const usesShemagh = !s.isFemale && s.maleHeadgear === 'shemagh';
    const usesGhutra = !s.isFemale && s.maleHeadgear === 'ghutra';
    const usesSongkok = !s.isFemale && s.maleHeadgear === 'songkok';
    const showHair = !s.isFemale && !usesShemagh && !usesGhutra ? 1 : 0;
    const showTaqiyah = !s.isFemale && s.hasTaqiyah ? 1 : 0;
    const showShemagh = usesShemagh ? 1 : 0;
    const showGhutra = usesGhutra ? 1 : 0;
    const showSongkok = usesSongkok ? 1 : 0;
    const showAgal = usesShemagh || usesGhutra ? 1 : 0;
    const showFullBeard = !s.isFemale && s.facialHair === 'full_beard' ? 1 : 0;
    const showLightBeard = !s.isFemale && s.facialHair === 'light_beard' ? 1 : 0;
    const showMustache = !s.isFemale && s.facialHair === 'mustache' ? 1 : 0;
    const showHijab = s.isFemale ? 1 : 0;
    const showNiqab =
      s.isFemale && (s.femaleStyle === 'abaya_niqab' || s.femaleStyle === 'female_ihram_niqab')
        ? 1
        : 0;
    const usesBatikTorso = !s.isFemale && Boolean(s.usesBatikTexture);
    const usesShirtTorso =
      !s.isFemale &&
      !usesBatikTorso &&
      (s.maleOutfit === 'shirt_trousers' ||
        s.maleOutfit === 'turkish_modern' ||
        s.maleOutfit === 'baju_sarong' ||
        s.maleOutfit === 'shalwar_kameez');
    const usesSuitJacket = !s.isFemale && s.maleOutfit === 'formal_suit';

    _sIsLow = isLow;
    _sIsFemale = s.isFemale;
    _sUsesShirtTorso = usesShirtTorso;
    _sUsesSuitJacket = usesSuitJacket;
    _sShowHair = showHair;
    _sShowTaqiyah = showTaqiyah;
    _sShowShemagh = showShemagh;
    _sShowFullBeard = showFullBeard;
    _sShowLightBeard = showLightBeard;
    _sShowMustache = showMustache;
    _sShowHijab = showHijab;
    _sShowNiqab = showNiqab;
    _sActiveHeadInst = activeHeadInst;
    _sActiveTorsoInst = activeTorsoInst;
    _sActiveHijabInst = activeHijabInst;

    if (!seatShadowActive[idx]) {
      seatShadowActive[idx] = 1;
      seatShadowCount++;
    }
    seatShadowDirty = true;

    activeIzarInst.setMatrixAt(idx, _zeroMat);
    activeThobeInst.setMatrixAt(idx, _zeroMat);
    activeThobeLowerInst.setMatrixAt(idx, _zeroMat);
    activeTrouserPelvisInst.setMatrixAt(idx, _zeroMat);
    activeAbayaInst.setMatrixAt(idx, _zeroMat);
    activeAbayaLowerInst.setMatrixAt(idx, _zeroMat);
    activeLowerInst.setMatrixAt(idx, _zeroMat);
    activeLegLInst.setMatrixAt(idx, _zeroMat);
    activeLegRInst.setMatrixAt(idx, _zeroMat);
    activeArmLInst.setMatrixAt(idx, _zeroMat);
    activeArmRInst.setMatrixAt(idx, _zeroMat);
    activeHandLInst.setMatrixAt(idx, _zeroMat);
    activeHandRInst.setMatrixAt(idx, _zeroMat);
    if (!isLow) {
      seatTrouserLegLInst.setMatrixAt(idx, _zeroMat);
      seatTrouserLegRInst.setMatrixAt(idx, _zeroMat);
      seatShortSleeveLInst.setMatrixAt(idx, _zeroMat);
      seatShortSleeveRInst.setMatrixAt(idx, _zeroMat);
    }

    if (s.kind === 'sleep') {
      if (!isLow) {
        seatMushafCoverInst.setMatrixAt(idx, _zeroMat);
        seatMushafPagesInst.setMatrixAt(idx, _zeroMat);
        seatRehalInst.setMatrixAt(idx, _zeroMat);
      }
      // 60% Sunnah right-side sleeping (right palm tucked beneath right cheek), 40% relaxed supine rest
      const sleepStyle: SleepPostureStyle = idx % 5 < 3 ? 'right_side' : 'supine';
      const variant = (((idx * 37) % 21) / 10 - 1) * 0.7 * s.sleepSide;
      computeSleepingJoints(
        sleepStyle,
        simTime,
        s.phase,
        { isFemale: s.isFemale, variant, supineHandsOnBelly: idx % 2 === 0 },
        _humanJoints
      );
      seatPrayerPool?.writeJointPose(
        idx,
        _pWx,
        _pWy,
        _pWz,
        _pYaw,
        _pScW,
        _pScH,
        _humanJoints,
        _haramPrayerUpper
      );
    } else if (s.kind === 'sit') {
      if (!isLow) {
        seatMushafCoverInst.setMatrixAt(idx, _zeroMat);
        seatMushafPagesInst.setMatrixAt(idx, _zeroMat);
        seatRehalInst.setMatrixAt(idx, _zeroMat);
      }
      // Organic blend of cross-legged (التربع 55%), knees-bent (25%), and relaxed lean-rest (20%)
      const sitMod = idx % 20;
      const sitStyle: SitPostureStyle =
        sitMod < 11 ? 'cross_legged' : sitMod < 16 ? 'knees_bent' : 'lean_rest';
      const sitActivity: SitActivity =
        s.sitVariant === 1 ? 'dua' : s.sitVariant === 2 ? 'tasbeeh' : 'rest';
      const variant = ((idx * 53) % 21) / 10 - 1;
      computeSittingJoints(
        sitStyle,
        sitActivity,
        simTime,
        s.phase,
        { isFemale: s.isFemale, variant },
        _humanJoints
      );
      seatPrayerPool?.writeJointPose(
        idx,
        _pWx,
        _pWy,
        _pWz,
        _pYaw,
        _pScW,
        _pScH,
        _humanJoints,
        _haramPrayerUpper
      );
    } else if (s.kind === 'quran') {
      // Natural mix of cross-legged (التربع 65%) and Iftirash (الافتراش 35%) reading postures
      const isCross = idx % 3 !== 0;
      const sitStyle: SitPostureStyle = isCross ? 'cross_legged' : 'iftirash';
      const sitActivity: SitActivity = s.hasRehal ? 'quran_rehal' : 'quran_hold';
      const variant = ((idx * 29) % 19) / 10 - 0.9;
      computeSittingJoints(
        sitStyle,
        sitActivity,
        simTime,
        s.phase,
        { isFemale: s.isFemale, variant },
        _humanJoints
      );
      seatPrayerPool?.writeJointPose(
        idx,
        _pWx,
        _pWy,
        _pWz,
        _pYaw,
        _pScW,
        _pScH,
        _humanJoints,
        _haramPrayerUpper
      );
      if (!isLow) {
        const reciteBob = Math.sin((simTime + s.phase * 6.2831853) * 1.35) * 0.012;
        const mushafY = s.hasRehal ? 0.22 : (isCross ? 0.46 : 0.56) + reciteBob;
        const mushafZ = s.hasRehal ? (isCross ? 0.44 : 0.36) : isCross ? 0.34 : 0.26;
        const mushafRx = s.hasRehal ? 0.42 : 0.56;
        placeSeat(seatMushafCoverInst, 0, mushafY, mushafZ, mushafRx, 0, 0, 1, 1, 1);
        placeSeat(seatMushafPagesInst, 0, mushafY, mushafZ, mushafRx, 0, 0, 1, 1, 1);
        placeSeat(seatRehalInst, 0, 0, mushafZ, 0, 0, 0, s.hasRehal ? 1 : 0, s.hasRehal ? 1 : 0, s.hasRehal ? 1 : 0);
      }
    } else {
      if (!isLow) {
        seatMushafCoverInst.setMatrixAt(idx, _zeroMat);
        seatMushafPagesInst.setMatrixAt(idx, _zeroMat);
        seatRehalInst.setMatrixAt(idx, _zeroMat);
      }

      const syncMode: PrayerSyncMode = ctx.crowd.prayerSyncMode ?? 'individual';
      const rakahs: PrayerRakahCount =
        syncMode === 'congregational' ? 4 : (idx % 3 === 0 ? 4 : 2);
      const durSec = rakahs === 4 ? 56 : 32;
      const cyc = computeCrowdPrayerPhase(simTime, s.phase, durSec, syncMode);
      const pose = evaluateUnifiedSalahCycle(cyc, rakahs, _salahPose, simTime);

      seatPrayerPool?.writePrayerPose(
        idx,
        _pWx,
        _pWy,
        _pWz,
        _pYaw,
        _pScW,
        _pScH,
        pose,
        _haramPrayerUpper
      );
    }

    writeFastMatrix(
      seatShadowInst,
      idx,
      _haramPrayerUpper.shadowX,
      _pWy + 0.015,
      _haramPrayerUpper.shadowZ,
      0,
      _pYaw,
      0,
      _haramPrayerUpper.shadowScaleX,
      1,
      _haramPrayerUpper.shadowScaleZ
    );

    // Apply exact hierarchical spine & head world matrices to torso, face, hair, headgear & hijab
    const tMat = _haramPrayerUpper.torsoMatrix;
    const hMat = _haramPrayerUpper.headMatrix;
    if (isLow) {
      activeTorsoInst.setMatrixAt(idx, tMat);
      seatCoveredRidaLowInst.setMatrixAt(idx, !s.isFemale && s.isIhram ? tMat : _zeroMat);
    } else if (usesBatikTorso) {
      seatTorsoInst.setMatrixAt(idx, _zeroMat);
      seatCoveredRidaInst.setMatrixAt(idx, _zeroMat);
      seatShirtTorsoInst.setMatrixAt(idx, _zeroMat);
      seatBatikTorsoInst.setMatrixAt(idx, tMat);
      seatSuitJacketInst.setMatrixAt(idx, _zeroMat);
      seatDjellabaHoodInst.setMatrixAt(idx, _zeroMat);
    } else if (usesShirtTorso) {
      seatTorsoInst.setMatrixAt(idx, _zeroMat);
      seatCoveredRidaInst.setMatrixAt(idx, _zeroMat);
      seatShirtTorsoInst.setMatrixAt(idx, tMat);
      seatBatikTorsoInst.setMatrixAt(idx, _zeroMat);
      seatSuitJacketInst.setMatrixAt(idx, _zeroMat);
      seatDjellabaHoodInst.setMatrixAt(idx, _zeroMat);
    } else if (usesSuitJacket) {
      seatTorsoInst.setMatrixAt(idx, tMat);
      seatCoveredRidaInst.setMatrixAt(idx, _zeroMat);
      seatShirtTorsoInst.setMatrixAt(idx, _zeroMat);
      seatBatikTorsoInst.setMatrixAt(idx, _zeroMat);
      seatSuitJacketInst.setMatrixAt(idx, tMat);
      seatDjellabaHoodInst.setMatrixAt(idx, _zeroMat);
    } else {
      seatTorsoInst.setMatrixAt(idx, tMat);
      seatCoveredRidaInst.setMatrixAt(idx, !s.isFemale && s.isIhram ? tMat : _zeroMat);
      seatShirtTorsoInst.setMatrixAt(idx, _zeroMat);
      seatBatikTorsoInst.setMatrixAt(idx, _zeroMat);
      seatSuitJacketInst.setMatrixAt(idx, _zeroMat);
      seatDjellabaHoodInst.setMatrixAt(idx, s.hasDjellabaHood ? tMat : _zeroMat);
    }

    activeHeadInst.setMatrixAt(idx, hMat);
    activeHijabInst.setMatrixAt(idx, showHijab ? hMat : _zeroMat);
    activeKhimarInst.setMatrixAt(idx, showHijab ? _haramPrayerUpper.khimarMatrix : _zeroMat);
    if (!isLow) {
      if (showFaceDetails) {
        seatFaceScleraInst.setMatrixAt(idx, hMat);
        seatFaceInst.setMatrixAt(idx, hMat);
        seatFaceGlintInst.setMatrixAt(idx, hMat);
        seatFaceLipsInst.setMatrixAt(idx, hMat);
        if (!seatFaceActive[idx]) {
          seatFaceActive[idx] = 1;
          seatFaceCount++;
        }
        seatFaceDirty = true;
      } else if (seatFaceActive[idx] || prevLod !== 0) {
        seatFaceScleraInst.setMatrixAt(idx, _zeroMat);
        seatFaceInst.setMatrixAt(idx, _zeroMat);
        seatFaceGlintInst.setMatrixAt(idx, _zeroMat);
        seatFaceLipsInst.setMatrixAt(idx, _zeroMat);
        if (seatFaceActive[idx]) {
          seatFaceActive[idx] = 0;
          seatFaceCount--;
        }
        seatFaceDirty = true;
      }
      seatHairInst.setMatrixAt(idx, showHair ? hMat : _zeroMat);
      seatTaqiyahInst.setMatrixAt(idx, showTaqiyah ? hMat : _zeroMat);
      seatSongkokInst.setMatrixAt(idx, showSongkok ? hMat : _zeroMat);
      seatShemaghInst.setMatrixAt(idx, showShemagh ? hMat : _zeroMat);
      seatGhutraInst.setMatrixAt(idx, showGhutra ? hMat : _zeroMat);
      seatAgalInst.setMatrixAt(idx, showAgal ? hMat : _zeroMat);
      seatBeardInst.setMatrixAt(idx, showFullBeard ? hMat : _zeroMat);
      seatLightBeardInst.setMatrixAt(idx, showLightBeard ? hMat : _zeroMat);
      seatMustacheInst.setMatrixAt(idx, showMustache ? hMat : _zeroMat);
      seatNiqabInst.setMatrixAt(idx, showNiqab ? hMat : _zeroMat);
    }
  };

  const findLastActiveIndexPlus1 = (flags: Uint8Array, targetVal: number, activeCount: number): number => {
    if (activeCount <= 0) return 0;
    for (let i = flags.length - 1; i >= 0; i--) {
      if (flags[i] === targetVal) return i + 1;
    }
    return 0;
  };

  let walkHighEnd = 0;
  let walkFaceEnd = 0;
  let walkCupEnd = 0;
  let walkCaneEnd = 0;
  let walkLowEnd = 0;
  let walkShadowEnd = 0;

  let seatHighEnd = 0;
  let seatFaceEnd = 0;
  let seatMushafEnd = 0;
  let seatRehalEnd = 0;
  let seatLowEnd = 0;
  let seatShadowEnd = 0;

  const flushWalkerUpdates = () => {
    if (walkHighDirty) {
      walkHighEnd = findLastActiveIndexPlus1(walkerActiveBucket, 1, walkHighCount);
      walkCupEnd = findLastActiveIndexPlus1(walkerCupActive, 1, walkCupCount);
      walkCaneEnd = findLastActiveIndexPlus1(walkerCaneActive, 1, walkCaneCount);
    }
    if (walkFaceDirty) {
      walkFaceEnd = findLastActiveIndexPlus1(walkerFaceActive, 1, walkFaceCount);
    }
    if (walkLowDirty) {
      walkLowEnd = findLastActiveIndexPlus1(walkerActiveBucket, 2, walkLowCount);
    }
    if (walkShadowDirty) {
      walkShadowEnd = findLastActiveIndexPlus1(walkerShadowActive, 1, walkShadowCount);
    }

    const hasHigh = walkHighCount > 0;
    const hasFace = walkFaceCount > 0;
    const hasLow = walkLowCount > 0;
    const hasCup = walkCupCount > 0;
    const hasCane = walkCaneCount > 0;
    for (let k = 0; k < crowdInstList.length; k++) {
      const im = crowdInstList[k];
      if (
        im === crowdFaceScleraInst ||
        im === crowdFaceInst ||
        im === crowdFaceGlintInst ||
        im === crowdFaceLipsInst
      ) {
        const wasVis = im.visible;
        im.visible = hasFace;
        im.count = walkFaceEnd;
        if (walkFaceDirty && (hasFace || wasVis)) im.instanceMatrix.needsUpdate = true;
      } else if (im === crowdCupInst) {
        const wasVis = im.visible;
        im.visible = hasCup;
        im.count = walkCupEnd;
        if (walkHighDirty && (hasCup || wasVis)) im.instanceMatrix.needsUpdate = true;
      } else if (im === crowdCaneInst) {
        const wasVis = im.visible;
        im.visible = hasCane;
        im.count = walkCaneEnd;
        if (walkHighDirty && (hasCane || wasVis)) im.instanceMatrix.needsUpdate = true;
      } else {
        const wasVis = im.visible;
        im.visible = hasHigh;
        im.count = walkHighEnd;
        if (walkHighDirty && (hasHigh || wasVis)) im.instanceMatrix.needsUpdate = true;
      }
    }
    for (let k = 0; k < crowdLowInstList.length; k++) {
      const im = crowdLowInstList[k];
      const wasVis = im.visible;
      im.visible = hasLow;
      im.count = walkLowEnd;
      if (walkLowDirty && (hasLow || wasVis)) im.instanceMatrix.needsUpdate = true;
    }
    const hasWalkShadow = walkShadowCount > 0;
    const wasWalkShadowVis = crowdShadowInst.visible;
    crowdShadowInst.visible = hasWalkShadow;
    crowdShadowInst.count = walkShadowEnd;
    if (walkShadowDirty && (hasWalkShadow || wasWalkShadowVis)) {
      crowdShadowInst.instanceMatrix.needsUpdate = true;
    }
    walkHighDirty = false;
    walkFaceDirty = false;
    walkLowDirty = false;
    walkShadowDirty = false;
  };

  const flushSeatedUpdates = () => {
    if (seatHighDirty) {
      seatHighEnd = findLastActiveIndexPlus1(seatActiveBucket, 1, seatHighCount);
      seatMushafEnd = findLastActiveIndexPlus1(seatMushafActive, 1, seatMushafCount);
      seatRehalEnd = findLastActiveIndexPlus1(seatRehalActive, 1, seatRehalCount);
    }
    if (seatFaceDirty) {
      seatFaceEnd = findLastActiveIndexPlus1(seatFaceActive, 1, seatFaceCount);
    }
    if (seatLowDirty) {
      seatLowEnd = findLastActiveIndexPlus1(seatActiveBucket, 2, seatLowCount);
    }
    if (seatShadowDirty) {
      seatShadowEnd = findLastActiveIndexPlus1(seatShadowActive, 1, seatShadowCount);
    }

    const hasHigh = seatHighCount > 0;
    const hasFace = seatFaceCount > 0;
    const hasLow = seatLowCount > 0;
    const hasMushaf = seatMushafCount > 0;
    const hasRehal = seatRehalCount > 0;
    for (let k = 0; k < seatedInstList.length; k++) {
      const im = seatedInstList[k];
      if (
        im === seatFaceScleraInst ||
        im === seatFaceInst ||
        im === seatFaceGlintInst ||
        im === seatFaceLipsInst
      ) {
        const wasVis = im.visible;
        im.visible = hasFace;
        im.count = seatFaceEnd;
        if (seatFaceDirty && (hasFace || wasVis)) im.instanceMatrix.needsUpdate = true;
      } else if (im === seatMushafCoverInst || im === seatMushafPagesInst) {
        const wasVis = im.visible;
        im.visible = hasMushaf;
        im.count = seatMushafEnd;
        if (seatHighDirty && (hasMushaf || wasVis)) im.instanceMatrix.needsUpdate = true;
      } else if (im === seatRehalInst) {
        const wasVis = im.visible;
        im.visible = hasRehal;
        im.count = seatRehalEnd;
        if (seatHighDirty && (hasRehal || wasVis)) im.instanceMatrix.needsUpdate = true;
      } else {
        const wasVis = im.visible;
        im.visible = hasHigh;
        im.count = seatHighEnd;
        if (seatHighDirty && (hasHigh || wasVis)) im.instanceMatrix.needsUpdate = true;
      }
    }
    for (let k = 0; k < seatedLowInstList.length; k++) {
      const im = seatedLowInstList[k];
      const wasVis = im.visible;
      im.visible = hasLow;
      im.count = seatLowEnd;
      if (seatLowDirty && (hasLow || wasVis)) im.instanceMatrix.needsUpdate = true;
    }
    const hasSeatShadow = seatShadowCount > 0;
    const wasSeatShadowVis = seatShadowInst.visible;
    seatShadowInst.visible = hasSeatShadow;
    seatShadowInst.count = seatShadowEnd;
    if (seatShadowDirty && (hasSeatShadow || wasSeatShadowVis)) {
      seatShadowInst.instanceMatrix.needsUpdate = true;
    }
    seatPrayerPool?.flush();
    seatHighDirty = false;
    seatFaceDirty = false;
    seatLowDirty = false;
    seatShadowDirty = false;
  };

  ctx.crowd.writeWalkerParts = writeWalkerParts;
  ctx.crowd.writeSeatedWorshipper = writeSeatedWorshipper;
  ctx.crowd.flushWalkerUpdates = flushWalkerUpdates;
  ctx.crowd.flushSeatedUpdates = flushSeatedUpdates;
}
